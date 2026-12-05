#!/usr/bin/env node
/* 给核心脚本插入统一版权头（幂等：已有标记则不重复插入）。
 * 用法：node tools/add-copyright-header.js
 * 想保护新文件时，把它加进下面的 FILES 数组再跑一次即可。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILES = [
  'arcade.js', 'arcade-progress.js', 'holidays.js',
  'assets/steam.js', 'assets/account-ui.js', 'assets/library.js',
  'server/src/index.js', 'server/src/calendar.js',
  'games/60-seconds-reatomized/detail.js',
  'games/60-seconds-reatomized/download.config.js',
];

const MARK = 'COPYRIGHT-NOTICE-XIAOYU-ARCADE';
const HEADER = `/* ${MARK}
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
`;

let changed = 0;
for (const rel of FILES) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { console.log('SKIP  ' + rel + ' (不存在)'); continue; }
  const src = fs.readFileSync(file, 'utf8');
  if (src.indexOf(MARK) >= 0) { console.log('KEEP  ' + rel); continue; }
  fs.writeFileSync(file, HEADER + src, 'utf8');
  console.log('ADD   ' + rel);
  changed++;
}
console.log('done, ' + changed + ' file(s) updated');
