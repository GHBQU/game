#!/usr/bin/env node
/* 发布版构建：生成完整可部署的 dist/ 站点。
 *  1. 复制整站到 dist/
 *  2. 把核心前端脚本压缩 + 混淆后覆盖 dist/ 里的同名文件
 *  3. 源码目录保持可读，便于维护与协作
 *
 * 用法：
 *   npm i -D terser javascript-obfuscator   # 首次
 *   node tools/build-obfuscated.js
 *
 * 部署：构建同时同步 docs/，GitHub Pages 目录选 /docs。
 * 混淆只是提高搬站改代码的成本；真正的安全是 server/ 的服务端判定与 Origin 白名单。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const ENTRIES = [
  'arcade.js', 'arcade-progress.js', 'arcade-game.js', 'holidays.js',
  'site-lock.js', 'assets/steam.js', 'assets/account-ui.js', 'assets/library.js',
  'games/60-seconds-reatomized/detail.js',
  'games/60-seconds-reatomized/download.config.js',
];
/* 只发布浏览器需要的东西：后端源码、工具、文档不进 Pages，
   既减小体积，也避免把服务端/板子代码暴露到公开站点。 */
const PUB_DIRS = new Set(['assets', 'games']);
const PUB_ROOT_FILES = new Set([
  'CNAME', '.nojekyll', 'LICENSE', 'index.html', 'classic.html',
  'site-lock.js', 'arcade.js', 'arcade-progress.js', 'arcade-game.js', 'holidays.js',
]);

let terser = null, obfuscate = null;
try { terser = require('terser'); } catch (e) {}
try {
  /* javascript-obfuscator 5.x 把模块导出成函数，obfuscate 是它的方法；
     旧版则用 .JavaScriptObfuscator.obfuscate。两种都兼容。 */
  const mod = require('javascript-obfuscator');
  if (typeof mod.obfuscate === 'function') obfuscate = mod.obfuscate;
  else if (mod.JavaScriptObfuscator && typeof mod.JavaScriptObfuscator.obfuscate === 'function') {
    obfuscate = mod.JavaScriptObfuscator.obfuscate;
  }
} catch (e) {}

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (name === 'node_modules' || name === '.git') continue;
    const s = path.join(src, name), d = path.join(dest, name);
    let st;
    try { st = fs.statSync(s); } catch (e) { continue; }
    if (st.isDirectory()) copyTree(s, d);
    else fs.copyFileSync(s, d);
  }
}

function copySite() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of PUB_DIRS) {
    const s = path.join(ROOT, name), d = path.join(OUT, name);
    if (fs.existsSync(s)) copyTree(s, d);
  }
  for (const name of PUB_ROOT_FILES) {
    const s = path.join(ROOT, name);
    if (fs.existsSync(s)) fs.copyFileSync(s, path.join(OUT, name));
  }
}

async function obfuscateFile(rel) {
  const srcPath = path.join(ROOT, rel);
  if (!fs.existsSync(srcPath)) return false;
  const code = fs.readFileSync(srcPath, 'utf8');
  const min = await terser.minify(code, {
    compress: { drop_console: false, passes: 2 },
    mangle: true,
    format: { comments: /COPYRIGHT-NOTICE-XIAOYU-ARCADE/ },
  });
  if (min.error) throw min.error;
  const out = obfuscate(min.code, {
    compact: true,
    controlFlowFlattening: false,
    stringArray: true,
    stringArrayThreshold: 0.75,
    renameGlobals: false,
    identifierNamesGenerator: 'hexadecimal',
    rotateStringArray: true,
    selfDefending: false,
    transformObjectKeys: false,
    unicodeEscapeSequence: false,
  }).getObfuscatedCode();
  const dest = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, out, 'utf8');
  console.log('OBF   ' + rel + '  ' + code.length + ' -> ' + out.length + ' bytes');
  return true;
}

async function build() {
  if (!terser || !obfuscate) {
    console.error('缺少依赖。请先运行： npm i -D terser javascript-obfuscator');
    process.exit(1);
  }
  console.log('1/3 复制站点 -> dist/');
  /* 不用 rmSync 整目录删除（会触发批量删除保护，且误删风险高）。
     直接覆盖写入；构建产物是 gitignore 的，留点旧文件无害。 */
  copySite();
  console.log('2/3 混淆核心脚本');
  for (const rel of ENTRIES) {
    await obfuscateFile(rel);
  }
  copyTree(OUT, path.join(ROOT, 'docs'));
  console.log('3/3 完成 -> dist/ + docs/');
  console.log('GitHub Pages 使用 main 分支的 /docs；dist/ 同时保留为独立部署产物。');
}
build().catch((e) => { console.error(e); process.exit(1); });
