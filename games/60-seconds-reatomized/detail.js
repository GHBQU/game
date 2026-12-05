/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     下载源：从 download.config.js 读取，primary 为主线路，
     alternates 里的备用线路动态生成到提示区。primary 为空或非法时
     页面保持原样（全走 GitHub），不会出现死链。
     ------------------------------------------------------------------ */
  var cfg = window.DOWNLOAD60;
  if (cfg && cfg.primary && /^https?:\/\//i.test(cfg.primary)) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-download-primary]'), function (a) {
      a.href = cfg.primary;
    });
    if (Array.isArray(cfg.alternates) && cfg.alternates.length) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-download-alternates]'), function (holder) {
        holder.textContent = '';
        cfg.alternates.forEach(function (item, i) {
          if (!item || !/^https?:\/\//i.test(item.url)) return;
          if (i > 0) holder.appendChild(document.createTextNode(' · '));
          var a = document.createElement('a');
          a.href = item.url;
          a.textContent = item.label || ('线路 ' + (i + 1));
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
          holder.appendChild(a);
        });
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-download-source]'), function (box) {
      box.hidden = false;
    });
  }
  if (cfg && cfg.releasePage) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-release-page]'), function (a) {
      a.href = cfg.releasePage;
    });
  }

  var status = document.getElementById('copy-status');
  var timer;
  function notify(message) {
    status.textContent = message;
    status.classList.add('visible');
    clearTimeout(timer);
    timer = setTimeout(function () { status.classList.remove('visible'); }, 2400);
  }
  function fallbackCopy(text) {
    var input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    var focused = document.activeElement;
    input.select();
    var ok = document.execCommand('copy');
    input.remove();
    if (focused && focused.focus) focused.focus();
    if (!ok) throw new Error('copy failed');
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (button) {
    button.addEventListener('click', function () {
      var target = document.getElementById(button.getAttribute('data-copy'));
      if (!target) return;
      var text = target.textContent.trim();
      var operation = navigator.clipboard && window.isSecureContext
        ? navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); })
        : Promise.resolve().then(function () { fallbackCopy(text); });
      operation.then(function () { notify('已复制到剪贴板'); }).catch(function () { notify('复制未完成，请选中文字手动复制'); });
    });
  });
}());
