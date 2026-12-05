#!/usr/bin/env node
/* 给所有页面插入 site-lock.js 引入（幂等）。
 * 在页面第一个 <script> 之前插入，保证锁先生效。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TAG = '<script src="__PREFIX__site-lock.js"></script>\n';
let changed = 0;

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'dist') continue;
    const p = path.join(dir, name);
    let st;
    try { st = fs.statSync(p); } catch (e) { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (name === 'index.html' || name === 'classic.html') out.push(p);
  }
}

const pages = [];
walk(ROOT, pages);

for (const file of pages) {
  let src = fs.readFileSync(file, 'utf8');
  if (src.indexOf('site-lock.js') >= 0) { console.log('KEEP  ' + path.relative(ROOT, file)); continue; }
  const rel = path.relative(ROOT, file);
  const depth = rel.split(path.sep).length - 1;
  const prefix = '../'.repeat(depth);
  const tag = TAG.replace('__PREFIX__', prefix);
  const m = /\s*<script\b/i.exec(src);
  if (!m) { console.log('SKIP  ' + rel + ' (无 script)'); continue; }
  const at = m.index + m[0].length - m[0].trimStart().length;
  src = src.slice(0, at) + tag + src.slice(at);
  fs.writeFileSync(file, src, 'utf8');
  console.log('ADD   ' + rel + '  prefix=' + prefix);
  changed++;
}
console.log('done, ' + changed + ' page(s) updated');
