#!/bin/sh
# 一次性完成：插 site-lock 到所有页面 -> 构建混淆版 -> 验证 -> 提交
# 用法：sh tools/finalize.sh
set -e
cd "$(dirname "$0")/.."

echo "=== 1. 插入 site-lock.js 到所有页面 ==="
node tools/add-site-lock.js

echo "=== 2. 构建混淆发布版 dist/ ==="
node tools/build-obfuscated.js

echo "=== 3. 语法验证 ==="
for f in arcade.js arcade-progress.js arcade-game.js holidays.js site-lock.js assets/steam.js \
         assets/account-ui.js assets/library.js server/src/index.js server/src/calendar.js \
         dist/arcade.js dist/site-lock.js dist/assets/steam.js; do
  node --check "$f" && echo "OK $f"
done

echo "=== 4. 确认 dist 关键文件 ==="
test -f dist/CNAME && echo "OK dist/CNAME"
test -f dist/site-lock.js && echo "OK dist/site-lock.js"
test -f dist/.nojekyll && echo "OK dist/.nojekyll" || echo "NOTE dist/.nojekyll 缺失（可手动复制）"

echo "=== 5. 提交 ==="
git add -A
git commit -m "站点来源锁与混淆发布版：只允许官方域名运行

- 新增 site-lock.js：前端只允许官方域名/本地预览运行
- 服务端 /api/* 加 Origin 白名单，搬站后调不通账号与门禁接口
- arcade.js / arcade-progress.js / steam.js 检查来源锁哨兵
- 构建脚本升级：生成完整可部署的 dist/（整站 + 混淆核心脚本）
- README 更新来源锁与 dist 部署说明"
echo "=== DONE ==="
