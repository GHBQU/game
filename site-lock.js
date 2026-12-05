/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * --------------------------------------------------------------------------
 * 站点来源锁：本页只在官方域名下运行。
 *
 * 这是「门槛」不是「安全」——懂行的人删掉这段脚本就能让页面继续显示，
 * 但服务端 /api/gate 会校验 Origin，搬站后拿不到账号、云存档、也过不了门禁。
 * 两层配合才有用：前端挡住随手搬站，服务端挡住认真改代码的人。
 */
(function () {
  'use strict';

  var ALLOWED = [
    'xn--29s3l.xn--0iv.gay',   // 小宇.是.gay（punycode）
    '小宇.是.gay',              // 少数浏览器给 Unicode 形式
    'ghbqu.github.io',          // GitHub Pages 默认域名
    'localhost', '127.0.0.1'    // 本地预览
  ];

  var host = (location.hostname || '').toLowerCase();
  var ok = ALLOWED.indexOf(host) >= 0;

  window.__SITE_OK = ok;

  if (!ok) {
    /* 非官方域名：不隐藏页面（留个说明），但让游戏/账号脚本停止工作。
       服务端同时会拒绝这个来源的接口调用。 */
    document.addEventListener('DOMContentLoaded', function () {
      var bar = document.createElement('div');
      bar.setAttribute('role', 'alert');
      bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;' +
        'background:#7a2b2b;color:#fff;font:14px/1.6 -apple-system,BlinkMacSystemFont,' +
        '"PingFang SC",sans-serif;padding:12px 18px;text-align:center';
      bar.textContent = '此页面为小宇游戏厅官方站点内容，未经授权不得转载或重新部署。请访问官方域名。';
      document.body.insertBefore(bar, document.body.firstChild);
    });
    /* 阻止后续脚本通过正常方式初始化：打一个哨兵，arcade.js 会检查它。 */
    window.__SITE_BLOCKED = true;
  }
}());
