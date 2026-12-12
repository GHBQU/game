/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* 游戏启动顺序：先恢复账号云存档，再按页面声明的顺序执行游戏脚本。 */
(function () {
  'use strict';

  var state = window.ArcadeGame = { status: 'waiting', ready: null };
  var message = null;
  function domReady() {
    return new Promise(function (resolve) {
      if (document.readyState !== 'loading') { resolve(); return; }
      document.addEventListener('DOMContentLoaded', resolve, { once: true });
    });
  }
  function showMessage(text, failed) {
    if (!message) {
      message = document.createElement('div');
      message.setAttribute('role', 'status');
      message.setAttribute('aria-live', 'polite');
      message.style.cssText = 'position:fixed;inset:0;z-index:2147483646;display:flex;' +
        'align-items:center;justify-content:center;gap:12px;background:#12171f;color:#fff;' +
        'font:15px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
      document.body.appendChild(message);
    }
    message.textContent = text;
    if (failed) {
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = '重试';
      retry.style.cssText = 'padding:8px 16px;cursor:pointer;font:inherit';
      retry.addEventListener('click', function () { location.reload(); });
      message.appendChild(retry);
    }
  }
  function execute(template) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var src = template.getAttribute('data-src');
      if (template.nonce) script.nonce = template.nonce;
      if (src) {
        script.async = false;
        script.onload = resolve;
        script.onerror = function () { reject(new Error('游戏资源加载失败：' + src)); };
        script.src = src;
      } else {
        script.textContent = template.textContent;
      }
      // 使用真正的经典脚本节点，保留跨文件的全局 const / let 和原有执行顺序。
      document.body.appendChild(script);
      if (!src) resolve();
    });
  }

  state.ready = domReady().then(function () {
    if (window.__SITE_BLOCKED) { state.status = 'blocked'; return; }
    showMessage('正在读取云存档…');
    if (!window.ArcadeProgress || !window.ArcadeProgress.ready) {
      throw new Error('云存档组件加载失败');
    }
    return window.ArcadeProgress.ready.then(function () {
      state.status = 'loading';
      var queue = Promise.resolve();
      var scripts = document.querySelectorAll('script[type="text/arcade-game"]');
      for (var i = 0; i < scripts.length; i++) {
        (function (template) { queue = queue.then(function () { return execute(template); }); })(scripts[i]);
      }
      return queue.then(function () {
        state.status = 'ready';
        window.dispatchEvent(new CustomEvent('arcade:game-ready'));
        if (message) message.remove();
      });
    });
  }).catch(function (error) {
    state.status = 'error';
    showMessage(error.message || '游戏加载失败', true);
    if (window.console) console.error(error);
  });
}());
