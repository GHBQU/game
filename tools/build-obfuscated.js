#!/usr/bin/env node
/* 发布版构建：把核心前端脚本压缩/混淆到 dist/。
 * 源文件保持可读（你要维护、要和 AI 协作），发布时把 dist/ 部署到 GitHub Pages。
 *
 * 用法：
 *   node tools/build-obfuscated.js                       # 无依赖也能跑（基础压缩）
 *   npm i -D terser javascript-obfuscator && node ...    # 装了则做完整混淆
 *
 * 注意：混淆只是提高门槛，不是安全防护。
 * 真正的安全来自 server/ 的服务端判定，那份代码永远不下发到浏览器。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const ENTRIES = [
  'arcade.js', 'arcade-progress.js', 'holidays.js',
  'assets/steam.js', 'assets/account-ui.js',
];

let terser = null, JavaScriptObfuscator = null;
try { terser = require('terser'); } catch (e) {}
try { JavaScriptObfuscator = require('javascript-obfuscator').JavaScriptObfuscator; } catch (e) {}

async function build() {
  /* 不用正则做"伪压缩"：那会破坏正则字面量、字符串里的 // 和空格，
     产出语法正确但语义错误的代码。要么用真工具，要么干脆不产出。 */
  if (!terser || !JavaScriptObfuscator) {
    console.error('缺少依赖。请先运行： npm i -D terser javascript-obfuscator');
    process.exit(1);
  }
  console.log('mode: full (terser + javascript-obfuscator)');
  fs.mkdirSync(OUT, { recursive: true });
  for (const rel of ENTRIES) {
    const srcPath = path.join(ROOT, rel);
    if (!fs.existsSync(srcPath)) { console.log('SKIP  ' + rel); continue; }
    const code = fs.readFileSync(srcPath, 'utf8');
    const min = await terser.minify(code, {
      compress: { drop_console: false, passes: 2 },
      mangle: true,
      format: { comments: /COPYRIGHT-NOTICE-XIAOYU-ARCADE/ },
    });
    if (min.error) throw min.error;
    const out = JavaScriptObfuscator.obfuscate(min.code, {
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
    console.log('OK    ' + rel + '  ' + code.length + ' -> ' + out.length + ' bytes');
  }
  console.log('done -> dist/');
}
build().catch((e) => { console.error(e); process.exit(1); });
