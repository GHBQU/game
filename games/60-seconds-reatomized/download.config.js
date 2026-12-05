/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* ==========================================================================
   60 秒！重制版 —— 下载源配置

   换下载线路只改这一个文件，改完刷新页面即可，不用动 index.html。

   primary   : 主下载按钮指向的地址。
   alternates: 备用线路列表，主线路不通时用户可手动切换。
   releasePage: Release 页面地址。

   2026-12-05 实测（对 191.3 MiB 的 tar.gz 发 Range 请求）：
     ghfast.top   206，支持断点续传，约 600 KB/s  <- 当前主线路
     gh-proxy.com 206，支持断点续传，约 355 KB/s  <- 备用
     ghproxy.net / gh.llkk.cc / github.moeyy.xyz  超时，不用

   这些都是公共镜像：不注册、不装软件，只是把同一个文件换一台服务器供给。
   文件本身没变，SHA256 仍是 9deaaa2d3ff220e52a139b8b56cdf480804619d9c2846326118e34ded4ba826d

   以后如果你有了自己的国内云存储，把 primary 换成桶地址，
   alternates 里保留 GitHub 原链即可，其他文件都不用动。
   ========================================================================== */
window.DOWNLOAD60 = {
  primary: 'https://ghfast.top/https://github.com/GHBQU/game/releases/download/60-seconds-uos-arm64-v1/60-seconds-uos-arm64-compat.tar.gz',
  alternates: [
    { label: '备用镜像', url: 'https://gh-proxy.com/https://github.com/GHBQU/game/releases/download/60-seconds-uos-arm64-v1/60-seconds-uos-arm64-compat.tar.gz' },
    { label: 'GitHub 原链', url: 'https://github.com/GHBQU/game/releases/download/60-seconds-uos-arm64-v1/60-seconds-uos-arm64-compat.tar.gz' }
  ],
  releasePage: 'https://github.com/GHBQU/game/releases/tag/60-seconds-uos-arm64-v1'
};
