/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* ==========================================================================
   小宇游戏厅 · 客户端逻辑
   --------------------------------------------------------------------------
   一个 Steam 式的前端外壳：商店 / 库 / 社区 / 我，安装队列、运行计时、
   成就与游玩数据全部落在浏览器本地。账号、邀请码与开放时段仍由 arcade.js
   判定，任何「开始游戏」都会先过那道门禁。
   ========================================================================== */
(function () {
  'use strict';

  /* 站点来源锁：非官方域名下不初始化客户端（配合 arcade.js / 服务端 Origin 校验）。 */
  if (window.__SITE_BLOCKED) return;

  var Arcade = window.Arcade || null;

  /* ------------------------------------------------------------------
     1. 作品目录
     ------------------------------------------------------------------ */
  var GAMES = [
    {
      id: '60-seconds', title: '60 秒！重制版', en: '60 SECONDS! REATOMIZED',
      cat: 'survival', platform: 'download', access: 'public',
      cover: 'assets/covers/60-seconds.svg', url: 'games/60-seconds-reatomized/',
      accent: '#eaa552', line: '末日生存 · 资源管理', players: '单人',
      tags: ['末日生存', '避难所', 'UOS ARM64', '策略'],
      short: '六十秒搜集物资，一家人躲进避难所。每一个决定，都关乎下一天。',
      para: [
        '警报响起的六十秒里，你只能带走有限的物资：罐头、水、收音机，或者孩子的玩具。门关上的那一刻，日子才真正开始。',
        '避难所里的每一天都要分配食物、修补门板、应付访客与疾病。你以为撑过今天就好，但明天总会提出新的问题。',
        '这是面向 UOS ARM64 的 Android 兼容运行包，需要系统里有 Android 应用环境；它不是原生 Linux 版本，也还没有在 UOS 实机上验证。'
      ],
      features: [
        { t: '六十秒的取舍', d: '物资有限，带什么、丢什么，每次都不同。' },
        { t: '避难所日常', d: '分配口粮、修门、应对访客与事件。' },
        { t: '兼容运行包', d: '原 Android APK 打包为 UOS ARM64 运行环境。' }
      ],
      released: '2026-11-02', developer: '原权利团队 / 小宇游戏厅打包', size: '1.4 GB',
      engine: 'Android 兼容运行环境', badge: '新收录', badgeKind: 'green'
    },
    {
      id: 'emberwatch', title: '余烬守望', en: 'EMBERWATCH',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/emberwatch.svg', url: 'games/emberwatch/',
      accent: '#dd7f41', line: '生存 · 远征', players: '单人',
      tags: ['像素远征', '技能构筑', '割草', '单局制'],
      short: '提灯进入暮影森林，搭配技能抵御怪潮，守到黎明的第一束光。',
      para: [
        '暮影森林没有白天。你提着一盏灯往里走，怪潮从树林的缝隙里涌出来，一波比一波密。',
        '每撑过一段，你会拿到一次技能选择：更快的手、更远的火光、或者一圈能把怪物推开的余烬。构筑怎么搭，决定你能走多远。',
        '一局 12、20 或 30 分钟，失败也不亏——图鉴和远征记录会留着你见过的东西。'
      ],
      features: [
        { t: '技能构筑', d: '每次升级三选一，叠出属于自己的打怪方式。' },
        { t: '三档远征', d: '12 / 20 / 30 分钟，随时起身。' },
        { t: '怪物图鉴', d: '打过的怪会记进图鉴，越打越全。' }
      ],
      released: '2026-10-18', developer: '小宇游戏厅', size: '24.6 MB',
      engine: 'HTML5 · Canvas', badge: '编辑精选', badgeKind: 'gold'
    },
    {
      id: 'super-kart-8', title: '超级卡丁车 8', en: 'SUPER KART 8',
      cat: 'racing', platform: 'web',
      cover: 'assets/covers/super-kart-8.svg', url: 'games/super-kart-8/',
      accent: '#e0657e', line: '竞速 · 对战', players: '1–8 人',
      tags: ['3D 竞速', '多人联机', '漂移', '20 条赛道'],
      short: '在二十条赛道上漂移、滑翔，用最后一个弯道完成绝地反超。',
      para: [
        '二十条赛道，从海边公路到云端浮岛。漂移攒加速，斜坡起飞，最后一个弯道永远留给敢晚刹车的人。',
        '一个人跑计时，也可以开房间叫上最多八个人。联机优先走局域网里的那块板子，板子不在线才绕到云端。',
        '浏览器里直接跑 3D，不用下载，也不用等更新。'
      ],
      features: [
        { t: '20 条赛道', d: '公路、雪原、浮岛，每条都有自己的捷径。' },
        { t: '最多 8 人联机', d: '局域网优先，云端兜底。' },
        { t: '漂移与滑翔', d: '加速槽、空中姿态，手感偏街机。' }
      ],
      released: '2026-08-09', developer: '小宇游戏厅', size: '18.2 MB',
      engine: 'WebGL', badge: '多人联机', badgeKind: ''
    },
    {
      id: 'starfield-farm', title: '星野农庄', en: 'STARFIELD FARM',
      cat: 'life', platform: 'web',
      cover: 'assets/covers/starfield-farm.svg', url: 'games/starfield-farm/',
      accent: '#93b67b', line: '生活 · 种田', players: '单人',
      tags: ['自由种田', '农场生活', '像素', '慢节奏'],
      short: '把星星种回土里。从一片旧农场出发，慢慢过上自己喜欢的生活。',
      para: [
        '你接手了一片荒了很久的农场。第一天只有一把锄头、三颗种子，和一块看不清边界的地。',
        '翻土、播种、浇水、等雨。作物有自己的脾气，季节有自己的安排，没人催你快点。',
        '想种什么就种什么，想把地分成几块就分成几块。这里没有任务清单，只有日子。'
      ],
      features: [
        { t: '自由布局', d: '地块怎么划、作物怎么排，全凭喜好。' },
        { t: '季节与天气', d: '雨、晴、霜，都会影响收成。' },
        { t: '没有进度条', d: '想玩多久就玩多久，不设目标。' }
      ],
      released: '2026-06-21', developer: '小宇游戏厅', size: '12.8 MB',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'void-survivors', title: '深空幸存者', en: 'VOID SURVIVORS',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/void-survivors.svg', url: 'games/void-survivors/',
      accent: '#8b95df', line: '生存 · Roguelite', players: '单人',
      tags: ['太空割草', '永久强化', '11 种武器', 'Roguelite'],
      short: '穿越星云与密集弹幕，解锁十一种武器，让每次陨落都成为新的起点。',
      para: [
        '飞船在星云里穿行，弹幕像雨一样落下来。你要做的只有两件事：活着，和变得更强。',
        '十一种武器各有自己的弹道，升级路线互相咬合。死了不要紧，带回的资源会变成下一次的起点。',
        '每局十几分钟，适合在碎片时间里再冲一次。'
      ],
      features: [
        { t: '11 种武器', d: '每种都有独立的升级树与手感。' },
        { t: '永久强化', d: '陨落带回的资源会留下来。' },
        { t: '密集弹幕', d: '在缝隙里穿行，擦弹也算本事。' }
      ],
      released: '2026-09-27', developer: '小宇游戏厅', size: '21.4 MB',
      engine: 'HTML5 · Canvas', badge: '今日精选', badgeKind: 'gold'
    },
    {
      id: 'paper-hero', title: '纸片勇者', en: 'PAPER HERO',
      cat: 'adventure', platform: 'web',
      cover: 'assets/covers/paper-hero.svg', url: 'games/paper-hero/',
      accent: '#e5b763', line: '冒险 · 闯关', players: '1–4 人',
      tags: ['手绘闯关', '多人联机', '横版', '纸艺'],
      short: '手绘纸片角色跳进红肠王国。叫上朋友，一起跨过悬崖、打败首领。',
      para: [
        '角色是小朋友手绘的，剪下来、贴起来，就成了会跳会跑的小人。红肠王国里的东西也都是纸做的。',
        '一个人能通关，四个人更好玩：有人负责跳，有人负责推，有人专门在最后一秒掉下去。',
        '联机优先走局域网那块板子，板子不在线就绕到云端。'
      ],
      features: [
        { t: '儿童手绘', d: '角色与纸艺包装都来自真实的手绘。' },
        { t: '1–4 人联机', d: '同一个房间协议，局域网与云端都能进。' },
        { t: '横版闯关', d: '悬崖、机关、首领，节奏轻快。' }
      ],
      released: '2026-05-30', developer: '小宇游戏厅 × 小朋友', size: '16.9 MB',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'night-survivors', title: '暗夜幸存者', en: 'NIGHT SURVIVORS',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/night-survivors.svg', url: 'games/night-survivors/',
      accent: '#66b4a9', line: '生存 · 射击', players: '单人',
      tags: ['生存射击', '随机升级', '割草', '联机'],
      short: '敌人从四面涌来。移动、射击、三选一升级，在黑夜里多活一秒。',
      para: [
        '黑夜没有尽头，敌人从四面涌来。你要做的只是移动、射击，然后在三个选项里挑一个。',
        '升级会改变整局的走向：多一发子弹、快一点射速，或者让子弹拐弯。每一次选择都在赌。',
        '想一个人熬，也可以连上房间跟别人一起熬。'
      ],
      features: [
        { t: '三选一升级', d: '每次升级都是一次取舍。' },
        { t: '怪潮推进', d: '越往后越密，压力一直加。' },
        { t: '独立进度', d: '与初代分开存档，互不影响。' }
      ],
      released: '2026-07-12', developer: 'wyc & DeepSeek', size: '14.2 MB',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'maze-echo', title: '迷渊回响', en: 'MAZE ECHO',
      cat: 'adventure', platform: 'web',
      cover: 'assets/covers/maze-echo.svg', url: 'games/maze-echo/',
      accent: '#9d95c7', line: '冒险 · 解谜', players: '单人',
      tags: ['3D 迷宫', '机关探索', '符文', '解谜'],
      short: '深入会移动的迷宫，寻找符文、破解机关，揭开封印之下的秘密。',
      para: [
        '迷宫会移动。你刚记住的路，下一次回头就不一样了。唯一不变的是墙上的符文。',
        '符文是钥匙，也是提示。把它们按顺序点亮，封印会往下退一层，更深的地方露出来。',
        '没有战斗，只有观察和试错。走错了就再走一遍。'
      ],
      features: [
        { t: '移动迷宫', d: '结构会变，记忆不太管用。' },
        { t: '符文机关', d: '按顺序点亮，才有下一步。' },
        { t: '3D 探索', d: '第一人称，适合戴耳机。' }
      ],
      released: '2026-04-16', developer: '小宇游戏厅', size: '19.7 MB',
      engine: 'WebGL', badge: '', badgeKind: ''
    },
    {
      id: 'ip-please', title: 'IP, PLEASE', en: 'IP, PLEASE',
      cat: 'story', platform: 'web',
      cover: 'assets/covers/ip-please.svg', url: 'games/ip-please/',
      accent: '#c1a67e', line: '剧情 · 模拟', players: '单人',
      tags: ['像素剧情', '证件审查', '多结局', '中 / EN'],
      short: '坐上东八区检查站的审查席，辨别每一份证件，写下自己的结局。',
      para: [
        '你是检查站里那个盖章的人。每一份递进来的证件，都要在几秒钟里判断真假。',
        '规则每天都在变。今天多一条，明天改一行，你得记住，也得决定要不要照做。',
        '结局由你写。中英双语，原团队开发的静态镜像，MIT 许可。'
      ],
      features: [
        { t: '证件审查', d: '对照规则找矛盾，每天都不一样。' },
        { t: '多结局', d: '你的每一次盖章都在往某个方向走。' },
        { t: '双语', d: '中文 / English 随时切换。' }
      ],
      released: '2026-02-08', developer: '原团队 / 镜像', size: '8.4 MB',
      engine: 'HTML5 · Canvas', badge: '经典', badgeKind: ''
    },
    {
      id: 'ipo-please', title: '请出示资金证明', en: 'IPO, PLEASE',
      cat: 'story', platform: 'web',
      cover: 'assets/covers/ipo-please.svg', url: 'games/ipo-please/',
      accent: '#b5aa75', line: '剧情 · 模拟', players: '单人',
      tags: ['剧情续作', '资金审查', '荒诞', '中 / EN'],
      short: '旧规一条不少，新规每天加一条。检查站的下一场荒诞故事开始了。',
      para: [
        '检查站还是那个检查站，只是这次要看的是资金证明。',
        '旧规一条没少，新规每天加一条。你手里那本规则册子，越来越厚了。',
        '荒诞感来自熟悉：每一条新规，你都好像在哪见过。'
      ],
      features: [
        { t: '续作剧情', d: '承接检查站的世界观，换个窗口看。' },
        { t: '规则叠加', d: '旧规新规一起压过来。' },
        { t: '双语', d: '中文 / English 随时切换。' }
      ],
      released: '2026-03-22', developer: '原团队 / 镜像', size: '9.1 MB',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'starfield-story', title: '星野物语', en: 'STARFIELD STORY',
      cat: 'life', platform: 'web',
      cover: 'assets/covers/starfield-story.svg', url: 'games/starfield-story/',
      accent: '#7ea9c4', line: '生活 · 沙盒', players: '单人',
      tags: ['像素沙盒', '自由探索', '种田', '战斗'],
      short: '种田、探索、战斗、安家。在没有既定路线的像素世界里自由生活。',
      para: [
        '这里没有主线。你想种田就种田，想往地图边上走就一直走。',
        '白天种地，晚上出门；打不过就跑，跑不掉就换个方向再来。',
        '安家这件事，游戏不催你，但你会自己想有个地方放东西。'
      ],
      features: [
        { t: '无主线', d: '想去哪就去哪，没有任务栏。' },
        { t: '种田与战斗', d: '两种节奏，随时切换。' },
        { t: '像素世界', d: '地图边上有东西，自己去看。' }
      ],
      released: '2026-01-14', developer: '小宇游戏厅', size: '23.5 MB',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'night-survivors-classic', title: '暗夜幸存者 · 初代', en: 'NIGHT SURVIVORS CLASSIC',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/night-survivors-classic.svg', url: 'games/night-survivors-classic/',
      accent: '#9d99b7', line: '生存 · 经典', players: '单人',
      tags: ['轻量经典', '独立进度', '射击', '怀旧'],
      short: '回到最初的夜晚。更轻量的版本，保留第一代的界面与生存手感。',
      para: [
        '这是最初那一版。界面更旧，节奏更慢，怪也没那么多。',
        '存档与新版分开，进度互不影响。想找回第一代的手感，就从这个门进去。',
        '轻量、能跑、不花哨——它本来就是这样。'
      ],
      features: [
        { t: '初代手感', d: '界面与数值都保留原来的样子。' },
        { t: '独立存档', d: '与新版分开，互不覆盖。' },
        { t: '轻量', d: '老设备也能跑。' }
      ],
      released: '2025-12-02', developer: 'wyc & DeepSeek', size: '6.8 MB',
      engine: 'HTML5 · Canvas', badge: '经典存档', badgeKind: ''
    },
    {
      id: '60-seconds-web', title: '60 秒！重制版 · 网页版', en: '60 SECONDS! REATOMIZED · WEB',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/60-seconds.svg', url: 'games/60-seconds-reatomized/web/',
      accent: '#eaa552', line: '生存 · 网页即玩', players: '单人',
      tags: ['末日生存', '避难所', '浏览器即玩', '策略'],
      short: '六十秒搜集物资，一家人躲进避难所。网页版打开即玩，不用安装。',
      para: [
        '警报响起的六十秒里，你只能带走有限的物资：罐头、水、收音机，或者孩子的玩具。门关上的那一刻，日子才真正开始。',
        '避难所里的每一天都要分配食物、应对访客与疾病。换日子时会黑屏报出第几天，和原版一样。',
        '这是从原游戏资源移植的网页版，浏览器直接运行；UOS ARM64 兼容运行包仍保留在下载专区。'
      ],
      features: [
        { t: '六十秒的取舍', d: '物资有限，带什么、丢什么，每次都不同。' },
        { t: '避难所日常', d: '分配口粮、应对事件与外出探险。' },
        { t: '打开即玩', d: '无需安装，存档跟着账号走。' }
      ],
      released: '2026-12-21', developer: 'wyc', size: '浏览器即玩',
      engine: 'HTML5 · WebGL', badge: '网页版', badgeKind: 'green'
    }
  ];

  var CATS = [
    { id: 'survival', name: '生存挑战', icon: 'i-flame' },
    { id: 'adventure', name: '冒险闯关', icon: 'i-compass' },
    { id: 'racing', name: '竞速对战', icon: 'i-flag' },
    { id: 'story', name: '剧情模拟', icon: 'i-book' },
    { id: 'life', name: '休闲生活', icon: 'i-leaf' }
  ];
  var CAT_NAME = {};
  CATS.forEach(function (c) { CAT_NAME[c.id] = c.name; });

  var BY_ID = {};
  GAMES.forEach(function (g, i) { g.order = i; BY_ID[g.id] = g; });

  /* ------------------------------------------------------------------
     2. 本地状态
     ------------------------------------------------------------------ */
  var K = {
    installed: 'xy.client.installed.v1',
    play: 'xy.client.playtime.v1',
    last: 'xy.client.last.v1',
    ach: 'xy.client.ach.v1',
    feed: 'xy.client.feed.v1',
    prefs: 'xy.client.prefs.v1',
    fav: 'xiaoyu-arcade-favorites-v1',
    recent: 'xiaoyu-arcade-recent-v1'
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var state = {
    installed: read(K.installed, {}),
    play: read(K.play, {}),
    last: read(K.last, {}),
    ach: read(K.ach, {}),
    feed: read(K.feed, []),
    fav: read(K.fav, []).filter(function (id) { return BY_ID[id]; }),
    recent: read(K.recent, []).filter(function (id) { return BY_ID[id]; }),
    prefs: read(K.prefs, { sort: 'recent', filter: 'all', q: '' })
  };
  if (!Array.isArray(state.fav)) state.fav = [];
  if (!Array.isArray(state.recent)) state.recent = [];
  if (!Array.isArray(state.feed)) state.feed = [];

  function save() {
    write(K.installed, state.installed);
    write(K.play, state.play);
    write(K.last, state.last);
    write(K.ach, state.ach);
    write(K.feed, state.feed);
    write(K.recent, state.recent);
    write(K.fav, state.fav);
  }
  function savePrefs() { write(K.prefs, state.prefs); }

  /* ------------------------------------------------------------------
     3. 小工具
     ------------------------------------------------------------------ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function ico(name, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + name + '"/></svg>';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }
  function fmtPlay(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    if (!sec) return '未游玩';
    if (sec < 60) return sec + ' 秒';
    if (sec < 3600) return Math.round(sec / 60) + ' 分钟';
    return (sec / 3600).toFixed(1) + ' 小时';
  }
  function fmtDate(iso) {
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    return parseInt(p[0], 10) + ' 年 ' + parseInt(p[1], 10) + ' 月 ' + parseInt(p[2], 10) + ' 日';
  }
  function fmtAgo(ts) {
    var diff = Math.max(0, Date.now() - ts);
    if (diff < 60e3) return '刚刚';
    if (diff < 3600e3) return Math.round(diff / 60e3) + ' 分钟前';
    if (diff < 86400e3) return Math.round(diff / 3600e3) + ' 小时前';
    if (diff < 172800e3) return '昨天';
    var d = new Date(ts);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function isFav(id) { return state.fav.indexOf(id) >= 0; }
  function reasonOf(g, i) {
    if (run && run.id === g.id) return '运行中';
    if (installed(g.id)) return '库中 · ' + fmtPlay(playSec(g.id));
    if (isFav(g.id)) return '已收藏，随时开玩';
    var days = (Date.now() - Date.parse(g.released)) / 86400000;
    if (days < 90) return '新上架，正在变热';
    if (i < 4) return '很多人玩';
    return '编辑推荐';
  }
  function heatOf(g) {
    return playSec(g.id) * 2 + (installed(g.id) ? 900 : 0) + (isFav(g.id) ? 400 : 0) + (12 - g.order) * 12;
  }
  function playSec(id) { return state.play[id] || 0; }
  function installed(id) { return !!state.installed[id]; }
  function queued(id) {
    for (var i = 0; i < queue.length; i++) if (queue[i].id === id) return queue[i];
    return null;
  }
  function installedCount() { return Object.keys(state.installed).filter(function (id) { return BY_ID[id]; }).length; }
  function totalPlay() {
    return Object.keys(state.play).reduce(function (sum, id) { return sum + (BY_ID[id] ? state.play[id] : 0); }, 0);
  }

  /* ------------------------------------------------------------------
     4. 成就
     ------------------------------------------------------------------ */
  var ACH_TITLES = {
    survival: ['熬过第一夜', '守住黎明', '一小时幸存者'],
    adventure: ['踏出第一步', '机关的答案', '一小时旅人'],
    racing: ['第一个弯道', '冲过终点线', '一小时车手'],
    story: ['第一份证件', '写下结局', '一小时值班'],
    life: ['第一把种子', '丰收的黄昏', '一小时生活']
  };
  var ACH_ICON = { survival: 'i-flame', adventure: 'i-compass', racing: 'i-flag', story: 'i-book', life: 'i-leaf' };

  var ACH_BY_ID = {
    '60-seconds': ['六十秒的取舍', '避难所第一天', '一小时守望'],
    'emberwatch': ['提灯入林', '守住黎明', '一小时远征'],
    'super-kart-8': ['第一个弯道', '冲过终点线', '一小时车手'],
    'starfield-farm': ['第一把种子', '丰收的黄昏', '一小时农庄'],
    'void-survivors': ['第一次陨落', '十一把武器', '一小时深空'],
    'paper-hero': ['跳出第一步', '纸做的首领', '一小时勇者'],
    'night-survivors': ['第一个夜晚', '三选一的赌', '一小时幸存'],
    'maze-echo': ['点亮第一枚符文', '封印之下', '一小时迷宫'],
    'ip-please': ['第一份证件', '一个结局', '一小时值班'],
    'ipo-please': ['资金证明', '规则又厚了一页', '一小时审查'],
    'starfield-story': ['落脚的地方', '地图边缘', '一小时生活'],
    'night-survivors-classic': ['回到最初的夜', '旧界面', '一小时怀旧'],
    '60-seconds-web': ['躲进避难所', '活过第二天', '一小时守望']
  };

  function achievementsOf(g) {
    var t = ACH_BY_ID[g.id] || ACH_TITLES[g.cat] || ACH_TITLES.survival;
    return [
      { id: g.id + '.launch', title: t[0], desc: '第一次启动《' + g.title + '》', icon: 'i-play' },
      { id: g.id + '.fav', title: t[1], desc: '把它收进收藏，留个位置', icon: 'i-heart' },
      { id: g.id + '.hour', title: t[2], desc: '在这款作品里累计游玩 1 小时', icon: ACH_ICON[g.cat] || 'i-clock' }
    ];
  }
  function achEarned(id) { return !!state.ach[id]; }

  var GLOBAL_ACH = [
    { id: 'collector.first', title: '第一桶金', desc: '安装第一款作品', icon: 'i-download',
      test: function () { return installedCount() >= 1; } },
    { id: 'collector.three', title: '三件套', desc: '库中同时有 3 款已安装作品', icon: 'i-grid',
      test: function () { return installedCount() >= 3; } },
    { id: 'collector.all', title: '整店入库', desc: '把 13 款作品全部装进库', icon: 'i-trophy',
      test: function () { return installedCount() >= GAMES.length; } },
    { id: 'explorer', title: '环球旅行', desc: '体验过 6 款不同作品', icon: 'i-compass',
      test: function () { return Object.keys(state.play).filter(function (id) { return BY_ID[id] && state.play[id] > 0; }).length >= 6; } },
    { id: 'fav.five', title: '五星收藏家', desc: '收藏 5 款作品', icon: 'i-heart',
      test: function () { return state.fav.length >= 5; } },
    { id: 'hour.total', title: '时间去哪了', desc: '累计游玩 10 小时', icon: 'i-clock',
      test: function () { return totalPlay() >= 36000; } }
  ];

  function unlock(id, silent) {
    if (!id || state.ach[id]) return false;
    state.ach[id] = Date.now();
    save();
    if (!silent) {
      var meta = achMeta(id);
      toast('ach', '成就已解锁', meta ? meta.title : id, meta ? meta.desc : '', 'i-trophy');
    }
    return true;
  }
  function achMeta(id) {
    for (var i = 0; i < GLOBAL_ACH.length; i++) if (GLOBAL_ACH[i].id === id) return GLOBAL_ACH[i];
    var gid = id.split('.')[0], g = BY_ID[gid];
    if (!g) return null;
    var list = achievementsOf(g);
    for (var j = 0; j < list.length; j++) if (list[j].id === id) return list[j];
    return null;
  }
  function checkGlobal() {
    GLOBAL_ACH.forEach(function (a) { if (!state.ach[a.id] && a.test()) unlock(a.id); });
  }

  /* ------------------------------------------------------------------
     5. 动态（社区）                                                    
     ------------------------------------------------------------------ */
  function pushFeed(type, appId, extra) {
    state.feed.unshift({ type: type, app: appId, at: Date.now(), extra: extra || '' });
    state.feed = state.feed.slice(0, 24);
    save();
  }

  /* ------------------------------------------------------------------
     6. 安装队列
     ------------------------------------------------------------------ */
  var queue = [];
  var queueTimer = null;

  function startInstall(app, silent) {
    if (!app || installed(app.id) || queued(app.id)) return;
    queue.push({ id: app.id, pct: 0 });
    if (!silent) toast('info', '开始安装', app.title, '下载完成后即可开始游戏。', 'i-download');
    paintStatus(); paintBadge(); paintButtons();
    if (!queueTimer) queueTimer = setInterval(tickQueue, 220);
  }

  function tickQueue() {
    if (!queue.length) { clearInterval(queueTimer); queueTimer = null; return; }
    var done = [];
    queue.forEach(function (q) {
      var app = BY_ID[q.id];
      var step = (app.platform === 'download' ? 1.5 : 6.5) * (0.6 + Math.random() * 0.85);
      q.pct = Math.min(100, q.pct + step);
      if (q.pct >= 100) done.push(q);
    });
    if (done.length) {
      done.forEach(function (q) {
        state.installed[q.id] = Date.now();
        queue.splice(queue.indexOf(q), 1);
        var app = BY_ID[q.id];
        pushFeed('install', q.id);
        toast('ach', '安装完成', app.title, '已加入库，随时可以开始游戏。', 'i-check');
      });
      save();
      checkGlobal();
      render();
      return;
    }
    paintStatus(); paintQueueDom(); paintButtons();
  }

  function cancelInstall(id) {
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].id === id) {
        queue.splice(i, 1);
        toast('info', '已取消安装', BY_ID[id] ? BY_ID[id].title : id, '', 'i-close');
        paintStatus(); paintBadge(); paintButtons(); paintQueueDom();
        return;
      }
    }
  }
  function uninstall(id) {
    delete state.installed[id];
    save(); render();
    toast('info', '已从库中移除', BY_ID[id] ? BY_ID[id].title : id, '存档与游玩时长会保留。', 'i-trash');
  }

  /* ------------------------------------------------------------------
     7. 运行
     ------------------------------------------------------------------ */
  var run = null;
  var runTimer = null;

  function gateOk() {
    if (!Arcade) return false;
    try { return Arcade.status().ok; } catch (e) { return false; }
  }
  function needGate() {
    var btn = document.getElementById('ab-main');
    if (btn) btn.click();
  }
  function canEnter(app) {
    return app.access === 'public' || gateOk();
  }

  function handlePlay(id) {
    var app = BY_ID[id];
    if (!app) return;
    if (run && run.id === id) { stopRun(); return; }
    if (!installed(id)) { startInstall(app); return; }
    if (!canEnter(app)) { needGate(); return; }
    if (run) stopRun(true);

    openPlayer(app);
    state.last[id] = Date.now();
    addRecent(id);
    pushFeed('play', id);
    unlock(id + '.launch');
    checkGlobal();
    save();
    paintStatus(); paintButtons(); paintDock();
    if (!runTimer) runTimer = setInterval(tickRun, 1000);
  }

  function addRecent(id) {
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 12);
    write(K.recent, state.recent);
  }

  function tickRun() {
    if (!run) { clearInterval(runTimer); runTimer = null; return; }
    run.seconds += 1;
    state.play[run.id] = (state.play[run.id] || 0) + 1;
    if (run.seconds % 2 === 0) save();
    var t = document.getElementById('ss-timer');
    if (t) t.textContent = fmtClock(run.seconds);
    var pt = document.getElementById('pl-time');
    if (pt) pt.textContent = fmtClock(run.seconds);
    if (run.seconds % 5 === 0) paintHours(run.id);
    if (state.play[run.id] >= 3600) unlock(run.id + '.hour', true);
  }

  function stopRun(auto) {
    if (!run) return;
    var app = BY_ID[run.id];
    var sec = run.seconds;
    closePlayer();
    run = null;
    save();
    paintStatus(); paintButtons();
    if (!auto) toast('info', '已停止运行', app ? app.title : '', '本次 ' + fmtPlay(sec) + '，游玩时长已记录。', 'i-stop');
    checkGlobal();
    render();
  }

  /* ------------------------------------------------------------------
     8. 画面状态
     ------------------------------------------------------------------ */
  function primaryLabel(app) {
    if (run && run.id === app.id) return ['btn-quiet', 'i-stop', '停止'];
    var q = queued(app.id);
    if (q) return ['btn-blue', 'i-download', '安装中 ' + Math.floor(q.pct) + '%'];
    if (installed(app.id)) return ['btn-play', 'i-play', '开始游戏'];
    return ['btn-blue', 'i-download', '安装'];
  }
  function primaryBtn(app, extraCls) {
    var p = primaryLabel(app);
    return '<button type="button" class="btn ' + p[0] + (extraCls ? ' ' + extraCls : '') + '" data-play="' + app.id + '">' +
      ico(p[1]) + '<span>' + p[2] + '</span></button>';
  }
  function paintButtons() {
    var nodes = document.querySelectorAll('[data-play]');
    for (var i = 0; i < nodes.length; i++) {
      var app = BY_ID[nodes[i].getAttribute('data-play')];
      if (!app) continue;
      var p = primaryLabel(app);
      nodes[i].className = 'btn ' + p[0] + (nodes[i].getAttribute('data-slim') === '1' ? ' slim' : '');
      nodes[i].innerHTML = ico(p[1]) + '<span>' + p[2] + '</span>';
    }
    paintHoursAll();
  }
  function paintHoursAll() {
    var nodes = document.querySelectorAll('[data-hours]');
    for (var i = 0; i < nodes.length; i++) {
      var id = nodes[i].getAttribute('data-hours');
      nodes[i].textContent = installed(id) ? fmtPlay(playSec(id)) : (nodes[i].hasAttribute('data-app-hours') ? '未安装' : '');
    }
  }
  function paintHours(id) {
    var nodes = document.querySelectorAll('[data-hours="' + id + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = fmtPlay(playSec(id));
  }

  function paintStatus() {
    var bar = document.getElementById('statusstrip');
    var txt = document.getElementById('ss-text');
    var timer = document.getElementById('ss-timer');
    var stop = document.getElementById('ss-stop');
    if (!bar) return;
    if (run) {
      bar.hidden = false;
      txt.textContent = '运行中 · ' + BY_ID[run.id].title;
      timer.textContent = fmtClock(run.seconds);
      stop.hidden = false;
    } else if (queue.length) {
      bar.hidden = false;
      var q = queue[0];
      txt.textContent = '正在下载 · ' + BY_ID[q.id].title + ' · ' + Math.floor(q.pct) + '%';
      timer.textContent = queue.length > 1 ? '还有 ' + (queue.length - 1) + ' 个排队' : '';
      stop.hidden = true;
    } else {
      bar.hidden = true;
      stop.hidden = true;
    }
    paintDock();
  }

  function paintBadge() {
    var badge = document.getElementById('downloads-badge');
    if (!badge) return;
    var n = queue.length;
    badge.hidden = n === 0;
    badge.textContent = String(n);
  }

  function paintQueueDom() {
    var rows = document.querySelectorAll('[data-dl-pct]');
    for (var i = 0; i < rows.length; i++) {
      var id = rows[i].getAttribute('data-dl-pct');
      var q = queued(id);
      if (!q) continue;
      rows[i].textContent = Math.floor(q.pct) + '%';
      var fill = document.querySelector('[data-dl-fill="' + id + '"]');
      if (fill) fill.style.width = q.pct.toFixed(1) + '%';
    }
  }

  function paintDock() {
    var dock = document.getElementById('dock');
    if (!dock) return;
    if (!run && !queue.length) { dock.hidden = true; return; }
    dock.hidden = false;
  }

  /* ------------------------------------------------------------------
     9. 角色 / 门禁状态
     ------------------------------------------------------------------ */
  function userName() {
    try {
      var u = Arcade && Arcade.current();
      return u && u.name ? u.name : '';
    } catch (e) { return ''; }
  }
  function paintChrome() {
    var name = userName();
    var av = document.getElementById('ab-avatar');
    if (av) av.textContent = name ? name.slice(0, 1).toUpperCase() : '?';
    paintNav();
    paintBadge();
    paintStatus();
  }
  function paintNav() {
    var r = currentRoute;
    var view = r.view === 'app' ? 'library' : (['search', 'queue', 'rank', 'ach'].indexOf(r.view) >= 0 ? 'store' : r.view);
    var links = document.querySelectorAll('.cbar-nav a[data-route]');
    for (var i = 0; i < links.length; i++) {
      links[i].classList.toggle('active', links[i].getAttribute('data-route') === view);
    }
  }

  /* ------------------------------------------------------------------
     10. 路由
     ------------------------------------------------------------------ */
  var currentRoute = { view: 'store', id: '', params: new URLSearchParams() };

  function parseHash() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if (!raw) raw = 'store';
    var parts = raw.split('?');
    var seg = parts[0].split('/').filter(Boolean);
    var params;
    try { params = new URLSearchParams(parts[1] || ''); } catch (e) { params = new URLSearchParams(); }
    return { view: seg[0] || 'store', id: seg[1] || '', params: params };
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ------------------------------------------------------------------
     11. 片头 / 标签
     ------------------------------------------------------------------ */
  function tagList(tags) {
    return tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
  }
  function capsule(app, kind, reason) {
    var badge = app.badge
      ? '<span class="badge ' + (app.badgeKind || '') + '">' + esc(app.badge) + '</span>'
      : (installed(app.id) ? '<span class="badge green">已安装</span>' : '<span class="badge">' + esc(CAT_NAME[app.cat]) + '</span>');
    var inner = '<div class="caps' + (kind ? ' ' + kind : '') + '" role="link" tabindex="0" data-open="' + app.id + '" aria-label="' + esc(app.title) + '">' +
      '<img src="' + app.cover + '" alt="" loading="lazy" width="640" height="360">' +
      '<div class="cap-top">' + badge + '</div>' +
      '<button type="button" class="fav" data-fav="' + app.id + '" aria-pressed="' + (isFav(app.id) ? 'true' : 'false') + '" aria-label="收藏' + esc(app.title) + '">' + ico('i-heart') + '</button>' +
      (kind === 'tall'
        ? '<div class="cap-actions"><button type="button" class="btn btn-play slim" data-slim="1" data-play="' + app.id + '">' + ico('i-play') + '<span>开始游戏</span></button></div>'
        : '') +
      '<div class="cap-body"><div class="cap-title">' + esc(app.title) + '</div>' +
      '<div class="cap-sub">' + esc(app.line) + '<span class="meta-sep">·</span>' + esc(app.players) + '</div></div>' +
      '</div>';
    if (kind !== 'wide') return inner;
    var note = installed(app.id) ? fmtPlay(playSec(app.id)) : (app.platform === 'download' ? '免费下载' : '免费开玩');
    return '<div class="cap-wrap">' + inner +
      '<div class="cap-name"><strong>' + esc(app.title) + '</strong><em>' + esc(note) + '</em></div>' +
      (reason ? '<div class="cap-reason">' + esc(reason) + '</div>' : '') + '</div>';
  }

  /* ------------------------------------------------------------------
     12. 商店
     ------------------------------------------------------------------ */
  var HERO_IDS = ['60-seconds', 'void-survivors', 'super-kart-8'];
  var heroIndex = 0;
  var heroTimer = null;

  function storeView() {
    var heroes = HERO_IDS.map(function (id) { return BY_ID[id]; });
    var picks = GAMES.filter(function (g) { return g.platform === 'web'; }).slice(0, 6);
    var hot = [BY_ID['super-kart-8'], BY_ID['emberwatch'], BY_ID['void-survivors'], BY_ID['paper-hero'], BY_ID['night-survivors'], BY_ID['maze-echo']];
    var fresh = GAMES.slice().sort(function (a, b) { return a.released < b.released ? 1 : -1; }).slice(0, 6);

    var slides = heroes.map(function (g, i) {
      return '<div class="hero-slide' + (i === 0 ? ' on' : '') + '" data-slide="' + i + '">' +
        '<img src="' + g.cover + '" alt="" ' + (i === 0 ? 'fetchpriority="high"' : 'loading="lazy"') + '>' +
        '<div class="veil"></div>' +
        '<div class="hero-copy">' +
        '<span class="eyebrow">' + (i === 0 ? '本期推荐 · UOS 下载' : '本期推荐 · 网页即玩') + '</span>' +
        '<h1>' + esc(g.title) + '<small>' + esc(g.en) + '</small></h1>' +
        '<p>' + esc(g.short) + '</p>' +
        '<div class="hero-tags">' + tagList(g.tags.slice(0, 3)) + '</div>' +
        '<div class="hero-actions">' +
        primaryBtn(g, 'btn-lg') +
        '<button type="button" class="btn btn-ghost btn-lg" data-open="' + g.id + '">查看详情</button>' +
        '<span class="price-free">' + (g.platform === 'download' ? '免费下载' : '免费开玩') + '</span>' +
        '</div></div></div>';
    }).join('');

    var dots = heroes.map(function (g, i) {
      return '<button type="button" data-goto="' + i + '" class="' + (i === 0 ? 'on' : '') + '" aria-label="切换到' + esc(g.title) + '"></button>';
    }).join('');

    var sidePicks = ['paper-hero', 'starfield-farm', 'ip-please'].map(function (id) {
      var g = BY_ID[id];
      return '<a class="mini" href="#/app/' + g.id + '"><img src="' + g.cover + '" alt="" loading="lazy">' +
        '<div><strong>' + esc(g.title) + '</strong><span>' + esc(g.line) + ' · ' + fmtPlay(playSec(g.id)) + '</span></div></a>';
    }).join('');

    var catChips = CATS.map(function (c) {
      return '<a class="chip" href="#/search?cat=' + c.id + '">' + ico(c.icon) + esc(c.name) + '</a>';
    }).join('');

    var pickShelf = picks.map(function (g, i) { return capsule(g, 'wide', reasonOf(g, i)); }).join('');
    var hotShelf = hot.map(function (g, i) { return capsule(g, 'wide', reasonOf(g, i)); }).join('');
    var freshShelf = fresh.map(function (g) { return capsule(g, 'tall'); }).join('');

    return '<div class="store-page">' +
      '<section class="store-hero">' +
      '<div class="hero" id="hero">' + slides +
      '<button type="button" class="hero-arrow prev" data-hero="prev" aria-label="上一张">' + ico('i-chev') + '</button>' +
      '<button type="button" class="hero-arrow next" data-hero="next" aria-label="下一张">' + ico('i-chev') + '</button>' +
      '<div class="hero-dots">' + dots + '</div>' +
      '</div>' +
      '<aside class="hero-side">' +
      '<div class="side-title">今日推荐<span>' + GAMES.length + ' 款</span></div>' +
      sidePicks +
      '<div class="mini-promo"><strong>这是一个网页客户端</strong>' +
      '<p>安装、运行、游玩时长与成就都在这个窗口里。账号与开放时段规则和以前一样。</p>' +
      '<a href="#/community">看看最近的动态</a></div>' +
      '</aside>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>按类型浏览<em>GENRES</em></h2></div>' +
      '<div class="cat-row">' + catChips + '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>为你推荐<em>RECOMMENDED</em></h2>' +
      '<a class="more" href="#/library">全部作品' + ico('i-arrow') + '</a></div>' +
      '<div class="grid-store">' + pickShelf + '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>正在被玩<em>POPULAR</em></h2>' +
      '<a class="more" href="#/library?filter=installed">我的库' + ico('i-arrow') + '</a></div>' +
      '<div class="grid-store">' + hotShelf + '</div>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>新入库<em>NEW RELEASES</em></h2>' +
      '<a class="more" href="#/store">更多' + ico('i-arrow') + '</a></div>' +
      '<div class="shelf">' + freshShelf + '</div>' +
      '</section>' +
      '</div>';
  }

  function setSlide(i) {
    var hero = document.getElementById('hero');
    if (!hero) return;
    var slides = hero.querySelectorAll('.hero-slide');
    var dots = hero.querySelectorAll('.hero-dots button');
    if (!slides.length) return;
    heroIndex = (i + slides.length) % slides.length;
    for (var k = 0; k < slides.length; k++) {
      slides[k].classList.toggle('on', k === heroIndex);
      if (dots[k]) dots[k].classList.toggle('on', k === heroIndex);
    }
  }
  function startHero() {
    stopHero();
    if (!document.getElementById('hero')) return;
    heroTimer = setInterval(function () { setSlide(heroIndex + 1); }, 6500);
  }
  function stopHero() { if (heroTimer) { clearInterval(heroTimer); heroTimer = null; } }

  /* ------------------------------------------------------------------
     13. 库
     ------------------------------------------------------------------ */
  function sortedGames(list) {
    var mode = state.prefs.sort;
    var out = list.slice();
    out.sort(function (a, b) {
      if (mode === 'name') return a.title.localeCompare(b.title, 'zh-CN');
      if (mode === 'hours') return playSec(b.id) - playSec(a.id);
      if (mode === 'recent') {
        var la = state.last[a.id] || 0, lb = state.last[b.id] || 0;
        if (la !== lb) return lb - la;
        return a.order - b.order;
      }
      return a.order - b.order;
    });
    return out;
  }

  function libFiltered() {
    var f = state.prefs.filter, q = (state.prefs.q || '').trim().toLowerCase();
    return GAMES.filter(function (g) {
      if (f === 'installed' && !installed(g.id)) return false;
      if (f === 'fav' && !isFav(g.id)) return false;
      if (f === 'web' && g.platform !== 'web') return false;
      if (q) {
        var hay = [g.title, g.en, g.line, g.short, g.tags.join(' '), CAT_NAME[g.cat]].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function pickedHero() {
    var latest = null, ts = 0;
    Object.keys(state.last).forEach(function (id) {
      if (BY_ID[id] && state.last[id] > ts) { ts = state.last[id]; latest = BY_ID[id]; }
    });
    if (latest) return latest;
    if (state.recent.length && BY_ID[state.recent[0]]) return BY_ID[state.recent[0]];
    return BY_ID['emberwatch'];
  }

  function libHero(app) {
    var p = primaryLabel(app);
    return '<div class="lib-hero" id="lib-hero">' +
      '<img class="lh-art" id="lh-art" src="' + app.cover + '" alt="">' +
      '<div class="lh-veil"></div>' +
      '<div class="lh-copy">' +
      '<span class="eyebrow" id="lh-eyebrow">' + (installed(app.id) ? '库中作品' : '未安装') + ' · ' + esc(CAT_NAME[app.cat]) + '</span>' +
      '<h2 id="lh-title">' + esc(app.title) + '</h2>' +
      '<p id="lh-desc">' + esc(app.short) + '</p>' +
      '<div class="lh-actions">' +
      '<button type="button" class="btn ' + p[0] + ' btn-lg" id="lh-play" data-play="' + app.id + '">' + ico(p[1]) + '<span>' + p[2] + '</span></button>' +
      '<a class="btn btn-ghost btn-lg" href="#/app/' + app.id + '" id="lh-detail">游戏详情</a>' +
      '<button type="button" class="btn btn-quiet btn-lg btn-icon" data-fav="' + app.id + '" aria-pressed="' + (isFav(app.id) ? 'true' : 'false') + '" aria-label="收藏">' + ico('i-heart') + '</button>' +
      '</div>' +
      '<div class="lh-stats"><span>游玩时长 <b data-hours="' + app.id + '">' + (installed(app.id) ? fmtPlay(playSec(app.id)) : '未安装') + '</b></span>' +
      '<span>最近游玩 <b>' + (state.last[app.id] ? fmtAgo(state.last[app.id]) : '从未') + '</b></span>' +
      '<span>成就 <b>' + achievementsOf(app).filter(function (a) { return achEarned(a.id); }).length + ' / 3</b></span></div>' +
      '</div></div>';
  }

  function libUrl() {
    var p = [];
    if (state.prefs.q) p.push('q=' + encodeURIComponent(state.prefs.q));
    if (state.prefs.filter !== 'all') p.push('filter=' + state.prefs.filter);
    return '#/library' + (p.length ? '?' + p.join('&') : '');
  }
  function syncLibUrl() {
    try { history.replaceState(null, '', location.pathname + location.search + libUrl()); } catch (e) {}
  }

  function libraryView() {
    var list = sortedGames(libFiltered());
    var hero = pickedHero();
    var rail = sortedGames(GAMES.slice()).map(function (g) {
      var on = installed(g.id);
      return '<button type="button" class="rail-item' + (g.id === hero.id ? ' on' : '') + '" data-preview="' + g.id + '" data-open-app="' + g.id + '">' +
        '<img src="' + g.cover + '" alt="" loading="lazy">' +
        '<span class="ri-copy"><strong>' + esc(g.title) + '</strong>' +
        '<span>' + (on ? fmtPlay(playSec(g.id)) : '未安装') + '</span></span>' +
        '<span class="ri-dot' + (on ? ' on' : '') + '"></span></button>';
    }).join('');

    var cards = list.map(function (g) {
      return '<article class="lib-card">' +
        '<div class="caps" role="link" tabindex="0" data-open="' + g.id + '" aria-label="' + esc(g.title) + '">' +
        '<img src="' + g.cover + '" alt="" loading="lazy">' +
        '<div class="cap-top">' + (installed(g.id) ? '<span class="badge green">已安装</span>' : '<span class="badge">未安装</span>') + '</div>' +
        '<button type="button" class="fav" data-fav="' + g.id + '" aria-pressed="' + (isFav(g.id) ? 'true' : 'false') + '" aria-label="收藏' + esc(g.title) + '">' + ico('i-heart') + '</button>' +
        '<div class="cap-actions"><button type="button" class="btn btn-play slim" data-slim="1" data-play="' + g.id + '">' + ico('i-play') + '<span>开始游戏</span></button></div>' +
        '<div class="cap-body"><div class="cap-title">' + esc(g.title) + '</div>' +
        '<div class="cap-sub">' + esc(CAT_NAME[g.cat]) + '<span class="meta-sep">·</span>' + esc(g.players) + '</div></div>' +
        '</div>' +
        '<div class="lib-line"><span class="dot' + (installed(g.id) ? '' : ' idle') + '"></span>' +
        '<span>' + (installed(g.id) ? '已安装' : queued(g.id) ? '安装中' : '未安装') + '</span>' +
        '<span class="sp" data-hours="' + g.id + '">' + (installed(g.id) ? fmtPlay(playSec(g.id)) : '') + '</span></div>' +
        '</article>';
    }).join('');

    var empty = '<div class="empty">' + ico('i-search') +
      '<h3>' + (state.prefs.q ? '没有找到匹配的作品' : '这个筛选下还没有作品') + '</h3>' +
      '<p>' + (state.prefs.filter === 'installed' ? '先安装一款作品，它会出现在这里。' : state.prefs.filter === 'fav' ? '点封面上的心形按钮，收藏会留在这个浏览器里。' : '换个关键词，或者清除筛选再看看。') + '</p>' +
      '<button type="button" class="btn btn-ghost" data-reset-filters>清除筛选</button></div>';

    var counts = {
      all: GAMES.length,
      installed: installedCount(),
      fav: state.fav.length
    };

    return '<div class="lib">' +
      '<aside class="lib-rail">' +
      '<div class="rail-head">' +
      '<div class="rail-search">' + ico('i-search') + '<input id="rail-search" type="search" placeholder="在库中搜索" autocomplete="off" aria-label="在库中搜索"></div>' +
      '<div class="rail-filters" role="group" aria-label="库筛选">' +
      '<button type="button" data-filter="all" class="' + (state.prefs.filter === 'all' ? 'on' : '') + '">全部 ' + counts.all + '</button>' +
      '<button type="button" data-filter="installed" class="' + (state.prefs.filter === 'installed' ? 'on' : '') + '">已安装 ' + counts.installed + '</button>' +
      '<button type="button" data-filter="fav" class="' + (state.prefs.filter === 'fav' ? 'on' : '') + '">收藏 ' + counts.fav + '</button>' +
      '</div></div>' +
      '<div class="rail-list" id="rail-list"><div class="rail-group">你的作品 · ' + GAMES.length + '</div>' + rail + '</div>' +
      '<div class="rail-foot"><button type="button" class="btn btn-quiet" data-random style="flex:1">' + ico('i-shuffle') + '随机一款</button>' +
      '<a class="btn btn-quiet btn-icon" href="#/downloads" aria-label="下载管理">' + ico('i-download') + '</a></div>' +
      '</aside>' +

      '<div class="lib-main">' + libHero(hero) +
      '<div class="lib-tools">' +
      '<span class="count">' + (state.prefs.q ? '搜索“' + esc(state.prefs.q) + '” · ' : '') + list.length + ' 款作品</span>' +
      '<span class="spacer"></span>' +
      '<label class="sr-only" for="lib-sort">排序</label>' +
      '<select class="sel" id="lib-sort">' +
      '<option value="recent"' + (state.prefs.sort === 'recent' ? ' selected' : '') + '>最近游玩</option>' +
      '<option value="name"' + (state.prefs.sort === 'name' ? ' selected' : '') + '>名称</option>' +
      '<option value="hours"' + (state.prefs.sort === 'hours' ? ' selected' : '') + '>游玩时长</option>' +
      '</select></div>' +
      (list.length ? '<div class="grid-tall" id="lib-grid">' + cards + '</div>' : empty) +
      '</div></div>';
  }

  function previewRail(id) {
    var g = BY_ID[id];
    if (!g) return;
    var hero = document.getElementById('lib-hero');
    if (!hero) return;
    var art = document.getElementById('lh-art');
    if (art) art.src = g.cover;
    var eye = document.getElementById('lh-eyebrow');
    if (eye) eye.textContent = (installed(g.id) ? '库中作品' : '未安装') + ' · ' + CAT_NAME[g.cat];
    var title = document.getElementById('lh-title');
    if (title) title.textContent = g.title;
    var desc = document.getElementById('lh-desc');
    if (desc) desc.textContent = g.short;
    var btn = document.getElementById('lh-play');
    if (btn) {
      var p = primaryLabel(g);
      btn.className = 'btn ' + p[0] + ' btn-lg';
      btn.setAttribute('data-play', g.id);
      btn.innerHTML = ico(p[1]) + '<span>' + p[2] + '</span>';
    }
    var detail = document.getElementById('lh-detail');
    if (detail) detail.href = '#/app/' + g.id;
    var fav = hero.querySelector('[data-fav]');
    if (fav) {
      fav.setAttribute('data-fav', g.id);
      fav.setAttribute('aria-pressed', isFav(g.id) ? 'true' : 'false');
    }
    var stats = hero.querySelector('.lh-stats');
    if (stats) {
      stats.innerHTML = '<span>游玩时长 <b data-hours="' + g.id + '">' + (installed(g.id) ? fmtPlay(playSec(g.id)) : '未安装') + '</b></span>' +
        '<span>最近游玩 <b>' + (state.last[g.id] ? fmtAgo(state.last[g.id]) : '从未') + '</b></span>' +
        '<span>成就 <b>' + achievementsOf(g).filter(function (a) { return achEarned(a.id); }).length + ' / 3</b></span>';
    }
    var items = document.querySelectorAll('.rail-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('on', items[i].getAttribute('data-preview') === g.id);
    }
  }

  /* ------------------------------------------------------------------
     14. 详情页
     ------------------------------------------------------------------ */
  var MEDIA = [
    { pos: '50% 50%', filter: 'none', label: '主视觉', cap: '原创主题插画（不是游戏截图）' },
    { pos: '22% 32%', filter: 'saturate(1.2) contrast(1.04)', label: '场景 · 一', cap: '同一张插画的局部取景' },
    { pos: '78% 62%', filter: 'hue-rotate(-8deg) brightness(.95)', label: '场景 · 二', cap: '同一张插画的局部取景' },
    { pos: '50% 18%', filter: 'saturate(.85) brightness(1.08)', label: '场景 · 三', cap: '同一张插画的局部取景' }
  ];

  function appView(id) {
    var g = BY_ID[id];
    if (!g) {
      return '<div class="empty">' + ico('i-search') + '<h3>找不到这款作品</h3><p>它可能已经下架，或者链接有误。</p><a class="btn btn-ghost" href="#/library">回到库</a></div>';
    }
    var p = primaryLabel(g);
    var achs = achievementsOf(g);
    var got = achs.filter(function (a) { return achEarned(a.id); }).length;
    var same = GAMES.filter(function (x) { return x.cat === g.cat && x.id !== g.id; }).slice(0, 4);
    if (same.length < 4) same = same.concat(GAMES.filter(function (x) { return x.id !== g.id && same.indexOf(x) < 0; }).slice(0, 4 - same.length));

    var thumbs = MEDIA.map(function (m, i) {
      return '<button type="button" data-media="' + i + '" class="' + (i === 0 ? 'on' : '') + '" aria-label="' + esc(m.label) + '">' +
        '<img src="' + g.cover + '" alt="" style="object-position:' + m.pos + ';filter:' + m.filter + '"></button>';
    }).join('');

    var achRows = achs.map(function (a) {
      var at = state.ach[a.id];
      return '<div class="ach-row' + (at ? ' got' : '') + '">' +
        '<span class="ach-icon">' + ico(a.icon) + '</span>' +
        '<span class="ach-copy"><strong>' + esc(a.title) + '</strong><span>' + esc(a.desc) + '</span>' +
        (at ? '<span class="got-at">' + fmtAgo(at) + '解锁</span>' : '') + '</span></div>';
    }).join('');

    var reqRows = g.platform === 'download'
      ? [['系统', 'UOS ARM64'], ['运行环境', '需要 Android 应用环境'], ['磁盘', g.size], ['验证', '尚未在 UOS 实机验证']]
      : [['系统', '任意现代浏览器'], ['引擎', g.engine], ['磁盘', '无需安装，首次运行会缓存'], ['联机', g.players === '单人' ? '单人作品' : '局域网优先，云端兜底']];

    var sameRows = same.map(function (x) {
      return '<a class="mini" href="#/app/' + x.id + '"><img src="' + x.cover + '" alt="" loading="lazy">' +
        '<div><strong>' + esc(x.title) + '</strong><span>' + esc(CAT_NAME[x.cat]) + ' · ' + esc(x.players) + '</span></div></a>';
    }).join('');

    var features = g.features.map(function (f) {
      return '<div class="feature"><strong>' + esc(f.t) + '</strong><span>' + esc(f.d) + '</span></div>';
    }).join('');

    var lockNote = g.access === 'public'
      ? '<div class="price-line"><span>游玩权限</span><span style="color:#9fd45c">公开可读</span></div>'
      : '<div class="price-line"><span>游玩权限</span><span data-lock-note>需要登录 + 邀请码</span></div>';

    return '<div class="app">' +
      '<nav class="crumbs"><a href="#/store">商店</a>' + ico('i-chev') + '<a href="#/library">库</a>' + ico('i-chev') + '<span>' + esc(g.title) + '</span></nav>' +

      '<section class="app-hero">' +
      '<div class="app-hero-art" style="background-image:url(\'' + g.cover + '\')" aria-hidden="true"></div>' +
      '<div class="app-hero-veil"></div>' +
      '<div class="app-hero-inner">' +

      '<div class="app-hero-copy">' +
      '<span class="eyebrow">' + esc(CAT_NAME[g.cat]) + ' · ' + esc(g.platform === 'download' ? 'UOS ARM64 下载' : '网页即玩') + '</span>' +
      '<h1>' + esc(g.title) + '</h1>' +
      '<div class="sub">' + esc(g.en) + '</div>' +
      '<div class="hero-tags">' + tagList(g.tags) + '</div>' +
      '</div>' +
      '<div class="app-hero-side">' +
      '<div class="price-line"><span>' + esc(g.players) + '</span><span class="price-free">' + (g.platform === 'download' ? '免费下载' : '免费开玩') + '</span></div>' +
      '<button type="button" class="btn ' + p[0] + ' btn-lg" data-play="' + g.id + '">' + ico(p[1]) + '<span>' + p[2] + '</span></button>' +
      '<button type="button" class="btn btn-ghost" data-fav="' + g.id + '" aria-pressed="' + (isFav(g.id) ? 'true' : 'false') + '">' + ico('i-heart') + '<span>' + (isFav(g.id) ? '已收藏' : '加入收藏') + '</span></button>' +
      lockNote +
      (installed(g.id) ? '<div class="price-line"><span>库状态</span><span style="color:#9fd45c">已安装</span></div>' : '') +
      '<a class="btn btn-quiet" href="' + g.url + '" target="_blank" rel="noopener">' + ico('i-external') + '在浏览器中打开</a>' +
      '</div></div></section>' +

      '<div class="app-grid">' +
      '<div>' +
      '<div class="panel media">' +
      '<div class="media-main"><img id="media-img" src="' + g.cover + '" alt="' + esc(g.title) + ' 主题插画" style="object-position:' + MEDIA[0].pos + '">' +
      '<div class="media-cap" id="media-cap">' + esc(MEDIA[0].cap) + '</div></div>' +
      '<div class="media-strip">' + thumbs + '<span class="media-note">四张都是同一张原创插画的取景，不是游戏截图。</span></div>' +
      '</div>' +

      '<div class="panel about">' +
      '<h2>关于这款作品</h2>' +
      '<div class="about-sub">' + esc(g.en) + ' · ' + fmtDate(g.released) + ' 入库</div>' +
      g.para.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
      '<div class="feature-list">' + features + '</div>' +
      '</div>' +

      '<div class="panel">' +
      '<h3>玩法标签<span>' + esc(g.line) + '</span></h3>' +
      '<div class="hero-tags">' + tagList(g.tags) + '</div>' +
      '<div class="req" style="margin-top:12px">' +
      '<div><dt>开发商</dt><dd>' + esc(g.developer) + '</dd></div>' +
      '<div><dt>发行</dt><dd>小宇游戏厅</dd></div>' +
      '<div><dt>入库</dt><dd>' + fmtDate(g.released) + '</dd></div>' +
      '<div><dt>体积</dt><dd>' + esc(g.size) + '</dd></div>' +
      '<div><dt>引擎</dt><dd>' + esc(g.engine) + '</dd></div>' +
      '</div></div>' +
      '</div>' +

      '<aside class="side-sticky">' +
      '<div class="panel">' +
      '<h3>游玩数据</h3>' +
      '<dl>' +
      '<div class="stat-row"><dt>总时长</dt><dd data-hours="' + g.id + '" data-app-hours="1">' + (installed(g.id) ? fmtPlay(playSec(g.id)) : '—') + '</dd></div>' +
      '<div class="stat-row"><dt>最近游玩</dt><dd>' + (state.last[g.id] ? fmtAgo(state.last[g.id]) : '从未') + '</dd></div>' +
      '<div class="stat-row"><dt>成就</dt><dd>' + got + ' / ' + achs.length + '</dd></div>' +
      '<div class="stat-row"><dt>状态</dt><dd>' + (queued(g.id) ? '安装中' : installed(g.id) ? '已安装' : '未安装') + '</dd></div>' +
      '</dl></div>' +

      '<div class="panel">' +
      '<h3>成就<span>' + got + ' / ' + achs.length + '</span></h3>' +
      '<div class="progress"><i style="width:' + (achs.length ? got / achs.length * 100 : 0) + '%"></i></div>' +
      '<div style="margin-top:6px">' + achRows + '</div>' +
      '</div>' +

      '<div class="panel">' +
      '<h3>运行信息</h3>' +
      '<dl class="req">' + reqRows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '</div>' +

      (sameRows ? '<div class="panel"><h3>同类作品</h3>' + sameRows + '</div>' : '') +
      '</aside></div></div>';
  }

  /* ------------------------------------------------------------------
     15. 社区
     ------------------------------------------------------------------ */
  function feedView() {
    var items = state.feed.slice(0, 12);
    if (!items.length) {
      return '<div class="empty">' + ico('i-chat') +
        '<h3>还没有动态</h3><p>安装或启动一款作品后，这里会记下最近发生的事。</p>' +
        '<a class="btn btn-ghost" href="#/store">去商店看看</a></div>';
    }
    return '<div class="feed">' + items.map(function (f) {
      var g = BY_ID[f.app];
      if (!g) return '';
      var icon = f.type === 'install' ? 'i-download' : f.type === 'play' ? 'i-play' : f.type === 'fav' ? 'i-heart' : 'i-trophy';
      var title, text;
      if (f.type === 'install') { title = '安装了《' + g.title + '》'; text = '已加入库，' + ico('i-check') + ' 可以随时启动。'; }
      else if (f.type === 'play') { title = '启动了《' + g.title + '》'; text = '游玩时长会一直累计，停止后自动记下这一次。'; }
      else if (f.type === 'fav') { title = '收藏了《' + g.title + '》'; text = '收藏保存在这个浏览器里，和经典列表共用。'; }
      else { title = f.extra || '解锁了一个成就'; text = '《' + g.title + '》 · ' + (achMeta(f.extra) ? achMeta(f.extra).desc : ''); }
      return '<div class="feed-item"><span class="fi-icon">' + ico(icon) + '</span>' +
        '<div class="fi-copy"><strong>' + esc(title) + '</strong><p>' + text + '</p>' +
        '<time>' + fmtAgo(f.at) + '</time></div></div>';
    }).join('') + '</div>';
  }

  function communityView() {
    var news = [
      { t: '客户端改版：商店、库与运行队列', d: '这一个版本把游戏厅做成了客户端的样子：左侧库列表、胶囊封面、安装队列、运行时长与成就。原来的列表页仍然保留在「经典列表」。' },
      { t: '账号、邀请码与开放时段没有变', d: '门禁仍然由 arcade.js 判定，云存档也还是原来的接口。换了个外壳，规则一条没少。' },
      { t: '封面仍是原创主题插画', d: '库里的所有封面与横幅都是插画，不是游戏截图。详情页的「场景」是同一张插画的局部取景。' }
    ];
    return '<div class="comm">' +
      '<div>' +
      '<section class="section">' +
      '<div class="section-head"><h2>最近动态<em>ACTIVITY</em></h2>' +
      '<a class="more" href="#/library">回到库' + ico('i-arrow') + '</a></div>' +
      feedView() +
      '</section>' +
      '<section class="section">' +
      '<div class="section-head"><h2>更新日志<em>UPDATES</em></h2></div>' +
      news.map(function (n) { return '<div class="news"><h3>' + esc(n.t) + '</h3><p>' + esc(n.d) + '</p></div>'; }).join('') +
      '</section>' +
      '<section class="section">' +
      '<div class="section-head"><h2>库里在发生什么<em>IN LIBRARY</em></h2>' +
      '<a class="more" href="#/library">打开库' + ico('i-arrow') + '</a></div>' +
      '<div class="shelf">' + sortedGames(GAMES.slice(0, 6)).map(function (g) { return capsule(g, 'wide'); }).join('') + '</div>' +
      '</section>' +
      '</div>' +
      '<aside>' +
      '<div class="panel">' +
      '<h3>这个客户端</h3>' +
      '<dl>' +
      '<div class="stat-row"><dt>作品</dt><dd>' + GAMES.length + ' 款</dd></div>' +
      '<div class="stat-row"><dt>网页即玩</dt><dd>' + GAMES.filter(function (g) { return g.platform === 'web'; }).length + ' 款</dd></div>' +
      '<div class="stat-row"><dt>下载专区</dt><dd>' + GAMES.filter(function (g) { return g.platform === 'download'; }).length + ' 款</dd></div>' +
      '<div class="stat-row"><dt>账号</dt><dd>' + (userName() || '未登录') + '</dd></div>' +
      '</dl></div>' +
      '<div class="panel">' +
      '<h3>作品署名</h3>' +
      '<p style="font-size:11.5px;color:#8fa8ba;line-height:1.7;margin-bottom:10px">IP, PLEASE / IPO, PLEASE 为原团队镜像；暗夜幸存者由 wyc &amp; DeepSeek 开发；纸片勇者为儿童手绘，代码由 WorkBuddy 完成。</p>' +
      '<button type="button" class="btn btn-quiet btn-block" data-credits>查看完整说明</button>' +
      '</div>' +
      '</aside></div>';
  }

  /* ------------------------------------------------------------------
     16. 个人
     ------------------------------------------------------------------ */
  function profileView() {
    var name = userName() || '访客';
    var achCount = Object.keys(state.ach).length;
    var hours = totalPlay() / 3600;
    var level = 1 + Math.floor(hours / 5) + Math.floor(achCount / 3);
    var st = null;
    try { st = Arcade ? Arcade.status() : null; } catch (e) {}

    var recent = sortedGames(GAMES.filter(function (g) { return state.last[g.id]; })).slice(0, 5);
    var recentRows = recent.length
      ? recent.map(function (g) {
        return '<a class="mini" href="#/app/' + g.id + '"><img src="' + g.cover + '" alt="" loading="lazy">' +
          '<div><strong>' + esc(g.title) + '</strong><span>' + fmtAgo(state.last[g.id]) + ' · ' + fmtPlay(playSec(g.id)) + '</span></div></a>';
      }).join('')
      : '<div class="empty" style="padding:22px 12px">' + ico('i-clock') + '<h3>还没有游玩记录</h3><p>启动第一款作品后，这里会留下时间。</p><a class="btn btn-ghost" href="#/library">去库里挑一款</a></div>';

    var achAll = [];
    GLOBAL_ACH.forEach(function (a) { achAll.push(a); });
    GAMES.forEach(function (g) { achAll = achAll.concat(achievementsOf(g)); });
    var gotList = achAll.filter(function (a) { return achEarned(a.id); }).slice(0, 9);
    var achGrid = gotList.length
      ? gotList.map(function (a) {
        return '<div class="ach-row got"><span class="ach-icon">' + ico(a.icon) + '</span>' +
          '<span class="ach-copy"><strong>' + esc(a.title) + '</strong><span>' + esc(a.desc) + '</span></span></div>';
      }).join('')
      : '<div class="empty" style="padding:22px 12px">' + ico('i-trophy') + '<h3>还没有解锁成就</h3><p>安装、启动、收藏或玩满一小时，都会有记录。</p></div>';

    var authRows = st
      ? [['登录', st.user ? st.user.name : '未登录'],
         ['权限', st.user ? (st.user.invited ? '已激活邀请码' : '待填邀请码') : '—'],
         ['当前', st.ok ? '可游玩 · ' + st.cls.reason : st.code === 'time' ? '不在开放时段' : st.code === 'invite' ? '待填邀请码' : '未登录'],
         ['下次开放', st.next ? (Arcade.formatNext ? Arcade.formatNext(st.next) : '') : (st.ok ? '现在就能玩' : '—')]]
      : [['登录', '账号脚本未加载']];

    return '<div class="profile-head">' +
      '<div class="profile-avatar">' + esc(name.slice(0, 1).toUpperCase()) + '</div>' +
      '<div><h1>' + esc(name) + '</h1>' +
      '<div class="p-meta">小宇游戏厅 · 客户端档案 · ' + installedCount() + ' 款已安装 / ' + GAMES.length + ' 款在库</div>' +
      '<div class="p-level">' + ico('i-trophy') + '等级 ' + level + '</div></div>' +
      '</div>' +

      '<div class="profile-stats">' +
      '<div class="pstat"><b>' + installedCount() + '</b><span>已安装作品</span></div>' +
      '<div class="pstat"><b>' + (hours >= 1 ? hours.toFixed(1) : totalPlay() >= 60 ? Math.round(totalPlay() / 60) : totalPlay()) + '</b><span>总时长（' + (hours >= 1 ? '小时' : totalPlay() >= 60 ? '分钟' : '秒') + '）</span></div>' +
      '<div class="pstat"><b>' + achCount + '</b><span>解锁成就</span></div>' +
      '<div class="pstat"><b>' + state.fav.length + '</b><span>收藏</span></div>' +
      '</div>' +

      '<div class="app-grid">' +
      '<div>' +
      '<div class="panel"><h3>最近游玩<span>' + recent.length + ' 款</span></h3><div class="mini-list">' + recentRows + '</div></div>' +
      '<div class="panel"><h3>已解锁成就<span>' + achCount + ' 个</span></h3><div class="ach-list">' + achGrid + '</div></div>' +
      '<div class="panel"><h3>你的库<span>' + GAMES.length + ' 款</span></h3>' +
      '<div class="mini-list">' + sortedGames(GAMES.slice(0, 4)).map(function (g) {
        return '<a class="mini" href="#/app/' + g.id + '"><img src="' + g.cover + '" alt="" loading="lazy">' +
          '<div><strong>' + esc(g.title) + '</strong><span>' + (installed(g.id) ? '已安装 · ' + fmtPlay(playSec(g.id)) : '未安装') + '</span></div></a>';
      }).join('') + '</div>' +
      '<a class="btn btn-quiet btn-block" style="margin-top:10px" href="#/library">打开库</a></div>' +
      '</div>' +
      '<aside class="side-sticky">' +
      '<div class="panel"><h3>账号与门禁</h3><dl>' + authRows.map(function (r) {
        return '<div class="stat-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      '<div style="display:flex;gap:6px;margin-top:12px">' +
      '<button type="button" class="btn btn-blue btn-block" data-account>' + (st && st.user ? '账号设置' : '登录 / 注册') + '</button>' +
      '</div></div>' +
      '<div class="panel"><h3>库中收藏<span>' + state.fav.length + ' 款</span></h3>' +
      (state.fav.length
        ? state.fav.slice(0, 4).map(function (id) {
          var g = BY_ID[id];
          return '<a class="mini" href="#/app/' + g.id + '"><img src="' + g.cover + '" alt="" loading="lazy"><div><strong>' + esc(g.title) + '</strong><span>' + esc(CAT_NAME[g.cat]) + '</span></div></a>';
        }).join('')
        : '<p style="font-size:11.5px;color:#8fa8ba">还没有收藏。在任意封面上点心形按钮就能加进来。</p>') +
      '</div>' +
      '</aside></div>';
  }

  /* ------------------------------------------------------------------
     17. 下载
     ------------------------------------------------------------------ */
  function downloadsView() {
    var active = queue.map(function (q) {
      var g = BY_ID[q.id];
      return '<div class="dl-row">' +
        '<img class="dl-art" src="' + g.cover + '" alt="">' +
        '<div class="dl-copy"><strong>' + esc(g.title) + '</strong>' +
        '<span>' + esc(g.size) + ' · ' + (g.platform === 'download' ? '兼容运行包' : '网页作品缓存') + '</span>' +
        '<div class="progress"><i data-dl-fill="' + g.id + '" style="width:' + q.pct.toFixed(1) + '%"></i></div></div>' +
        '<div class="dl-right"><b data-dl-pct="' + g.id + '">' + Math.floor(q.pct) + '%</b>' +
        '<button type="button" class="btn btn-quiet" data-cancel="' + g.id + '">取消</button></div></div>';
    }).join('');

    var installedList = GAMES.filter(function (g) { return installed(g.id); });
    var doneRows = installedList.map(function (g) {
      return '<div class="dl-row">' +
        '<img class="dl-art" src="' + g.cover + '" alt="">' +
        '<div class="dl-copy"><strong>' + esc(g.title) + '</strong>' +
        '<span>' + esc(g.size) + ' · ' + fmtPlay(playSec(g.id)) + ' · ' + (state.last[g.id] ? fmtAgo(state.last[g.id]) + '启动' : '还没启动过') + '</span></div>' +
        '<div class="dl-right">' + primaryBtn(g) +
        '<button type="button" class="btn btn-quiet btn-icon" data-uninstall="' + g.id + '" aria-label="卸载">' + ico('i-trash') + '</button></div></div>';
    }).join('');

    return '<section class="section">' +
      '<div class="section-head"><h2>下载与安装<em>DOWNLOADS</em></h2>' +
      '<span class="count" style="font-size:11.5px;color:#7f97a9">' + queue.length + ' 个进行中 · ' + installedList.length + ' 个已安装</span></div>' +
      (active ? '<div class="panel" style="padding:8px 12px"><h3 style="margin-bottom:6px">正在下载</h3>' + active + '</div>' : '') +
      '<div class="panel" style="padding:8px 12px;margin-top:12px"><h3 style="margin-bottom:6px">已安装</h3>' +
      (doneRows || ('<div class="empty" style="padding:26px 12px">' + ico('i-download') +
        '<h3>库里还没有已安装的作品</h3><p>网页作品几秒就能装好，下载专区会久一点。</p>' +
        '<a class="btn btn-play" href="#/library">去库里安装</a></div>')) +
      '</div>' +
      '<p style="font-size:11.5px;color:#7d94a6;margin-top:12px;line-height:1.7">网页作品的「安装」是把资源预取到浏览器缓存，几十秒就完成；《60 秒！重制版》是 UOS ARM64 兼容运行包，体积大得多。卸载只删库记录，存档与游玩时长会保留。</p>' +
      '<div class="section-head" style="margin-top:26px"><h2>还没装的作品<em>AVAILABLE</em></h2>' +
      '<a class="more" href="#/library">打开库' + ico('i-arrow') + '</a></div>' +
      '<div class="shelf">' + GAMES.filter(function (g) { return !installed(g.id); }).slice(0, 6).map(function (g) { return capsule(g, 'wide'); }).join('') + '</div>' +
      '</section>';
  }


  /* ------------------------------------------------------------------
     17.5 商店子导航
     ------------------------------------------------------------------ */
  var SUBNAV_ROUTES = ['store', 'search', 'queue', 'rank', 'ach'];

  function subnavView(r) {
    var v = r.view;
    var sort = r.params.get('sort') || 'new';
    var activeStore = (v === 'store');
    var html = '<div class="sn-inner">' +
      '<a class="sn-tab' + (activeStore ? ' active' : '') + '" href="#/store">您的商店</a>' +
      '<div class="sn-tab sn-drop' + (v === 'search' && r.params.get('sort') ? ' active' : '') + '" tabindex="0">新鲜推荐<span class="caret"></span>' +
      '<div class="sn-menu">' +
      '<a href="#/search?sort=new">新品<small>按上架日期</small></a>' +
      '<a href="#/search?sort=hot">热门<small>按库里的热度</small></a>' +
      '<a href="#/search?sort=all">全部作品<small>目录顺序</small></a>' +
      '</div></div>' +
      '<div class="sn-tab sn-drop' + (v === 'search' && r.params.get('cat') ? ' active' : '') + '" tabindex="0">类别<span class="caret"></span>' +
      '<div class="sn-menu sn-menu-wide">' + CATS.map(function (c) {
        return '<a href="#/search?cat=' + c.id + '">' + esc(c.name) + '<small>' + GAMES.filter(function (g) { return g.cat === c.id; }).length + ' 款</small></a>';
      }).join('') + '</div></div>' +
      '<a class="sn-tab" href="#/library?filter=fav">收藏夹<span class="n">' + state.fav.length + '</span></a>' +
      '<a class="sn-tab' + (v === 'queue' ? ' active' : '') + '" href="#/queue">探索队列</a>' +
      '<a class="sn-tab' + (v === 'rank' ? ' active' : '') + '" href="#/rank">排行榜</a>' +
      '<a class="sn-tab' + (v === 'ach' ? ' active' : '') + '" href="#/ach">成就</a>' +
      '<div class="sn-right"><span class="sn-note">' + GAMES.length + ' 款作品 · ' + installedCount() + ' 款已安装</span></div>' +
      '</div>';
    return html;
  }

  function renderSubnav(r) {
    var node = document.getElementById('subnav');
    if (!node) return;
    var show = SUBNAV_ROUTES.indexOf(r.view) >= 0;
    node.hidden = !show;
    if (show) node.innerHTML = subnavView(r);
  }

  /* ------------------------------------------------------------------
     17.6 搜索结果 / 新鲜推荐
     ------------------------------------------------------------------ */
  function searchList(r) {
    var cat = r.params.get('cat') || 'all';
    var q = (r.params.get('q') || '').trim();
    var sort = r.params.get('sort') || 'new';
    var list = GAMES.filter(function (g) {
      if (cat !== 'all' && g.cat !== cat) return false;
      if (q) {
        var hay = [g.title, g.en, g.line, g.short, g.tags.join(' '), CAT_NAME[g.cat]].join(' ').toLowerCase();
        if (hay.indexOf(q.toLowerCase()) < 0) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (sort === 'hot') return heatOf(b) - heatOf(a);
      if (sort === 'all') return a.order - b.order;
      return a.released < b.released ? 1 : -1;
    });
    return { list: list, cat: cat, q: q, sort: sort };
  }

  function searchView(r) {
    var d = searchList(r);
    var title = d.q ? '搜索“' + esc(d.q) + '”' : d.cat !== 'all' ? esc(CAT_NAME[d.cat]) : d.sort === 'hot' ? '热门作品' : d.sort === 'all' ? '全部作品' : '新品上架';
    var sorts = [['new', '新品'], ['hot', '热门'], ['all', '全部']];
    return '<div class="search-page">' +
      '<div class="search-head"><h1>' + title + '<small>' + d.list.length + ' 款</small></h1>' +
      '<div class="rank-tabs">' + sorts.map(function (x) {
        return '<a class="chip' + (x[0] === d.sort ? ' active' : '') + '" href="#/search?sort=' + x[0] +
          (d.cat !== 'all' ? '&cat=' + d.cat : '') + (d.q ? '&q=' + encodeURIComponent(d.q) : '') + '">' + x[1] + '</a>';
      }).join('') + '</div></div>' +
      (d.list.length
        ? '<div class="grid-store">' + d.list.map(function (g, i) { return capsule(g, 'wide', reasonOf(g, i)); }).join('') + '</div>'
        : '<div class="empty">' + ico('i-search') + '<h3>没有找到匹配的作品</h3><p>换个关键词，或者去您的商店看看。</p>' +
          '<a class="btn btn-ghost" href="#/store">回到商店</a></div>') +
      '</div>';
  }

  /* ------------------------------------------------------------------
     17.7 探索队列
     ------------------------------------------------------------------ */
  var qOrder = null, qIndex = 0;

  function queueGames() {
    if (!qOrder) {
      qOrder = GAMES.map(function (g) { return g.id; });
      for (var i = qOrder.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = qOrder[i]; qOrder[i] = qOrder[j]; qOrder[j] = t;
      }
    }
    return qOrder.map(function (id) { return BY_ID[id]; });
  }

  function queueView() {
    var list = queueGames();
    if (qIndex >= list.length) {
      return '<div class="queue"><div class="queue-head"><div><h1>队列走完了</h1><p>十二款都看过了。想再看一遍，或者从商店里挑一款。</p></div></div>' +
        '<div class="empty">' + ico('i-check') + '<h3>已看完 ' + list.length + ' 款作品</h3><p>队列会重新洗牌，也可以直接去商店。</p>' +
        '<div style="display:flex;gap:8px;justify-content:center"><button type="button" class="btn btn-ghost" data-queue-restart>再来一轮</button>' +
        '<a class="btn btn-play" href="#/store">去商店</a></div></div></div>';
    }
    var g = list[qIndex];
    var next = list.slice(qIndex + 1, qIndex + 5);
    var p = primaryLabel(g);
    return '<div class="queue">' +
      '<div class="queue-head"><div><h1>探索队列</h1><p>一次一款，看完了就下一个。装不装都随你。</p></div>' +
      '<span class="queue-step">' + (qIndex + 1) + ' / ' + list.length + '</span></div>' +
      '<div class="queue-bar"><i style="width:' + ((qIndex + 1) / list.length * 100) + '%"></i></div>' +
      '<div class="queue-card">' +
      '<div class="queue-art"><img src="' + g.cover + '" alt="' + esc(g.title) + ' 主题插画"></div>' +
      '<div class="queue-copy">' +
      '<span class="eyebrow">' + esc(CAT_NAME[g.cat]) + ' · ' + esc(g.players) + '</span>' +
      '<h2>' + esc(g.title) + '</h2><div class="q-en">' + esc(g.en) + '</div>' +
      '<p>' + esc(g.short) + '</p>' +
      '<div class="q-meta">' + tagList(g.tags.slice(0, 4)) + '</div>' +
      '<div class="queue-actions">' +
      '<button type="button" class="btn ' + p[0] + '" data-play="' + g.id + '">' + ico(p[1]) + '<span>' + p[2] + '</span></button>' +
      '<button type="button" class="btn btn-ghost" data-fav="' + g.id + '" aria-pressed="' + (isFav(g.id) ? 'true' : 'false') + '">' + ico('i-heart') + '<span>' + (isFav(g.id) ? '已收藏' : '加入收藏') + '</span></button>' +
      '<a class="btn btn-quiet" href="#/app/' + g.id + '">游戏详情</a>' +
      '</div>' +
      '<div class="q-skip"><button type="button" class="q-skip-btn" data-queue-next>跳过这一个 →</button>' +
      '<span>还剩 ' + (list.length - qIndex - 1) + ' 款</span></div>' +
      '</div></div>' +
      (next.length ? '<div class="queue-side">' + next.map(function (x, i) {
        return '<button type="button" class="queue-mini" data-queue-jump="' + (qIndex + 1 + i) + '"><img src="' + x.cover + '" alt=""><span>' + esc(x.title) + '</span></button>';
      }).join('') + '</div>' : '') +
      '</div>';
  }

  /* ------------------------------------------------------------------
     17.8 排行榜
     ------------------------------------------------------------------ */
  function rankView(r) {
    var tab = r.params.get('tab') === 'new' ? 'new' : 'hours';
    var list = GAMES.slice();
    if (tab === 'new') list.sort(function (a, b) { return a.released < b.released ? 1 : -1; });
    else list.sort(function (a, b) { return (playSec(b.id) - playSec(a.id)) || (a.order - b.order); });
    var rows = list.map(function (g, i) {
      var val = tab === 'new' ? fmtDate(g.released) : (playSec(g.id) ? fmtPlay(playSec(g.id)) : '—');
      var sub = CAT_NAME[g.cat] + ' · ' + g.players + (installed(g.id) ? ' · 已安装' : '');
      return '<a class="rank-row' + (i < 3 ? ' top' : '') + '" href="#/app/' + g.id + '">' +
        '<span class="rank-no">' + pad2(i + 1) + '</span>' +
        '<img src="' + g.cover + '" alt="">' +
        '<span class="rank-copy"><strong>' + esc(g.title) + '</strong><span>' + esc(sub) + '</span></span>' +
        '<span class="rank-val">' + esc(val) + '<em>' + (tab === 'new' ? '入库' : '总时长') + '</em></span></a>';
    }).join('');
    return '<div class="rank">' +
      '<div class="queue-head"><div><h1>排行榜</h1><p>按你在这个浏览器里的游玩时长排；没有时长就按目录顺序。</p></div>' +
      '<div class="rank-tabs">' +
      '<a class="chip' + (tab === 'hours' ? ' active' : '') + '" href="#/rank">游玩时长</a>' +
      '<a class="chip' + (tab === 'new' ? ' active' : '') + '" href="#/rank?tab=new">最近入库</a>' +
      '</div></div>' + rows + '</div>';
  }

  /* ------------------------------------------------------------------
     17.9 成就页
     ------------------------------------------------------------------ */
  function allAchievements() {
    var out = [];
    GLOBAL_ACH.forEach(function (a) {
      out.push({ id: a.id, title: a.title, desc: a.desc, icon: a.icon, game: '全局成就' });
    });
    GAMES.forEach(function (g) {
      achievementsOf(g).forEach(function (a) {
        out.push({ id: a.id, title: a.title, desc: a.desc, icon: a.icon, game: g.title, appId: g.id });
      });
    });
    return out;
  }

  function achView(r) {
    var f = r.params.get('f') || 'all';
    var all = allAchievements();
    var got = all.filter(function (a) { return achEarned(a.id); });
    var list = f === 'got' ? got : f === 'todo' ? all.filter(function (a) { return !achEarned(a.id); }) : all;
    var pct = all.length ? got.length / all.length * 100 : 0;
    return '<div class="ach-page">' +
      '<div class="queue-head"><div><h1>成就</h1><p>每款作品三个，加上六个全局成就。这里只是本机记录。</p></div>' +
      '<div class="rank-tabs">' +
      '<a class="chip' + (f === 'all' ? ' active' : '') + '" href="#/ach">全部 ' + all.length + '</a>' +
      '<a class="chip' + (f === 'got' ? ' active' : '') + '" href="#/ach?f=got">已解锁 ' + got.length + '</a>' +
      '<a class="chip' + (f === 'todo' ? ' active' : '') + '" href="#/ach?f=todo">未解锁 ' + (all.length - got.length) + '</a>' +
      '</div></div>' +
      '<div class="ach-summary"><span class="as-num">' + got.length + '<small> / ' + all.length + '</small></span>' +
      '<div class="as-copy"><strong>已解锁 ' + Math.round(pct) + '%</strong><span>安装、启动、收藏、玩满一小时，都会留下记录。</span>' +
      '<div class="progress" style="margin-top:8px"><i style="width:' + pct.toFixed(1) + '%"></i></div></div></div>' +
      '<div class="ach-grid">' + list.map(function (a) {
        var at = state.ach[a.id];
        return '<div class="ach-card' + (at ? '' : ' locked') + '">' +
          '<span class="ach-icon">' + ico(a.icon) + '</span>' +
          '<span class="ac-copy"><strong>' + esc(a.title) + '</strong><span>' + esc(a.desc) + '</span>' +
          '<em>' + esc(a.game) + (at ? ' · ' + fmtAgo(at) + '解锁' : ' · 未解锁') + '</em></span></div>';
      }).join('') + '</div></div>';
  }

  /* ------------------------------------------------------------------
     17.10 窗口内游玩
     ------------------------------------------------------------------ */
  var playerEl = document.getElementById('player');
  var playerFrame = document.getElementById('pl-frame');

  function openPlayer(app) {
    if (!playerEl || !playerFrame) {
      try { window.open(app.url, 'xy-run-' + app.id); } catch (e) {}
      return;
    }
    playerFrame.src = app.url;
    playerEl.hidden = false;
    playerEl.classList.remove('rotated');
    var t = document.getElementById('pl-title');
    if (t) t.textContent = app.title + ' · 运行中';
    var tm = document.getElementById('pl-time');
    if (tm) tm.textContent = '00:00:00';
    document.documentElement.style.overflow = 'hidden';
    run = { id: app.id, started: Date.now(), seconds: 0, mode: 'overlay' };
  }

  function closePlayer() {
    if (!playerEl || playerEl.hidden) return;
    playerEl.hidden = true;
    playerEl.classList.remove('rotated');
    if (playerFrame) playerFrame.src = 'about:blank';
    document.documentElement.style.overflow = '';
  }

  /* ------------------------------------------------------------------
     18. 通知
     ------------------------------------------------------------------ */
  function toast(kind, title, text, sub, icon) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var node = document.createElement('div');
    node.className = 'toast' + (kind === 'ach' ? ' ach' : '');
    node.innerHTML = '<span class="t-icon">' + ico(icon || 'i-trophy') + '</span>' +
      '<span class="t-copy"><em>' + esc(title) + '</em><strong>' + esc(text) + '</strong>' +
      (sub ? '<p>' + esc(sub) + '</p>' : '') + '</span>';
    box.appendChild(node);
    setTimeout(function () {
      node.classList.add('out');
      setTimeout(function () { node.remove(); }, 240);
    }, 3600);
  }

  /* ------------------------------------------------------------------
     19. 渲染
     ------------------------------------------------------------------ */
  var viewRoot = document.getElementById('view-root');

  function render() {
    if (!viewRoot) return;
    currentRoute = parseHash();
    stopHero();

    var r = currentRoute, html;
    if (r.view === 'app') html = appView(r.id);
    else if (r.view === 'search') html = searchView(r);
    else if (r.view === 'queue') html = queueView(r);
    else if (r.view === 'rank') html = rankView(r);
    else if (r.view === 'ach') html = achView(r);
    else if (r.view === 'library') {
      var pf = r.params.get('filter'), pq = r.params.get('q');
      state.prefs.filter = (pf && ['all', 'installed', 'fav', 'web'].indexOf(pf) >= 0) ? pf : state.prefs.filter || 'all';
      state.prefs.q = pq != null ? pq : '';
      savePrefs();
      var gs = document.getElementById('global-search');
      if (gs && document.activeElement !== gs) gs.value = state.prefs.q;
      html = libraryView();
    }
    else if (r.view === 'community') html = communityView();
    else if (r.view === 'profile') html = profileView();
    else if (r.view === 'downloads') html = downloadsView();
    else html = storeView();

    viewRoot.innerHTML = html;
    viewRoot.classList.toggle('is-app', r.view === 'app');
    renderSubnav(r);
    if (r.view === 'search') {
      var gs2 = document.getElementById('global-search');
      if (gs2 && document.activeElement !== gs2) gs2.value = r.params.get('q') || '';
    }
    paintChrome();
    paintButtons();
    paintQueueDom();

    if (r.view === 'store' || !r.view) startHero();
    bindView(r);
    document.title = pageTitle(r);
  }

  function pageTitle(r) {
    if (r.view === 'app' && BY_ID[r.id]) return BY_ID[r.id].title + ' · 小宇游戏厅';
    if (r.view === 'library') return '库 · 小宇游戏厅';
    if (r.view === 'community') return '社区 · 小宇游戏厅';
    if (r.view === 'profile') return '我 · 小宇游戏厅';
    if (r.view === 'downloads') return '下载 · 小宇游戏厅';
    if (r.view === 'search') return '搜索 · 小宇游戏厅';
    if (r.view === 'queue') return '探索队列 · 小宇游戏厅';
    if (r.view === 'rank') return '排行榜 · 小宇游戏厅';
    if (r.view === 'ach') return '成就 · 小宇游戏厅';
    return '小宇游戏厅 · 客户端';
  }

  function bindView(r) {
    // 库左栏悬停预览（Steam 式）
    var railItems = document.querySelectorAll('.rail-item[data-preview]');
    for (var i = 0; i < railItems.length; i++) {
      railItems[i].addEventListener('mouseenter', function () { previewRail(this.getAttribute('data-preview')); });
      railItems[i].addEventListener('focus', function () { previewRail(this.getAttribute('data-preview')); });
    }
    // 库内搜索：只筛左栏
    var railSearch = document.getElementById('rail-search');
    if (railSearch) {
      railSearch.addEventListener('input', function () {
        var q = this.value.trim().toLowerCase();
        var items = document.querySelectorAll('.rail-item');
        for (var k = 0; k < items.length; k++) {
          var g = BY_ID[items[k].getAttribute('data-preview')];
          var hay = (g.title + ' ' + g.en + ' ' + g.line).toLowerCase();
          items[k].hidden = !!q && hay.indexOf(q) < 0;
        }
      });
    }
    // 轮播鼠标悬停暂停
    var hero = document.getElementById('hero');
    if (hero) {
      hero.addEventListener('mouseenter', stopHero);
      hero.addEventListener('mouseleave', startHero);
    }
    // 排序
    var sort = document.getElementById('lib-sort');
    if (sort) {
      sort.addEventListener('change', function () {
        state.prefs.sort = this.value; savePrefs(); render();
      });
    }
  }

  /* ------------------------------------------------------------------
     20. 事件
     ------------------------------------------------------------------ */
  function closest(el, sel) {
    while (el && el !== document) {
      if (el.matches && el.matches(sel)) return el;
      el = el.parentElement;
    }
    return null;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;

    var playBtn = closest(t, '[data-play]');
    if (playBtn) { e.preventDefault(); handlePlay(playBtn.getAttribute('data-play')); return; }

    var favBtn = closest(t, '[data-fav]');
    if (favBtn) {
      e.preventDefault(); e.stopPropagation();
      var id = favBtn.getAttribute('data-fav');
      toggleFav(id);
      return;
    }

    var heroBtn = closest(t, '[data-hero]');
    if (heroBtn) { e.preventDefault(); setSlide(heroIndex + (heroBtn.getAttribute('data-hero') === 'next' ? 1 : -1)); return; }

    var dot = closest(t, '[data-goto]');
    if (dot) { e.preventDefault(); setSlide(parseInt(dot.getAttribute('data-goto'), 10)); return; }

    var mediaBtn = closest(t, '[data-media]');
    if (mediaBtn) { e.preventDefault(); switchMedia(parseInt(mediaBtn.getAttribute('data-media'), 10)); return; }

    var filterBtn = closest(t, '[data-filter]');
    if (filterBtn) {
      e.preventDefault();
      state.prefs.filter = filterBtn.getAttribute('data-filter');
      savePrefs(); syncLibUrl(); render();
      return;
    }

    if (closest(t, '[data-reset-filters]')) {
      state.prefs.filter = 'all'; state.prefs.q = ''; savePrefs();
      var gs = document.getElementById('global-search'); if (gs) gs.value = '';
      syncLibUrl(); render(); return;
    }

    if (closest(t, '[data-random]')) {
      var pool = libFiltered();
      if (!pool.length) pool = GAMES;
      var g = pool[Math.floor(Math.random() * pool.length)];
      location.hash = '#/app/' + g.id;
      return;
    }

    if (closest(t, '[data-queue-next]')) { qIndex += 1; render(); window.scrollTo(0, 0); return; }
    var jump = closest(t, '[data-queue-jump]');
    if (jump) { qIndex = parseInt(jump.getAttribute('data-queue-jump'), 10); render(); window.scrollTo(0, 0); return; }
    if (closest(t, '[data-queue-restart]')) { qOrder = null; qIndex = 0; render(); return; }

    var sug = closest(t, '[data-suggest]');
    if (sug) { hideSuggest(); location.hash = '#/app/' + sug.getAttribute('data-suggest'); return; }

    var cancelBtn = closest(t, '[data-cancel]');
    if (cancelBtn) { cancelInstall(cancelBtn.getAttribute('data-cancel')); return; }

    var unBtn = closest(t, '[data-uninstall]');
    if (unBtn) { uninstall(unBtn.getAttribute('data-uninstall')); return; }

    if (closest(t, '[data-account]')) {
      var ab = document.getElementById('ab-main');
      if (ab) ab.click();
      return;
    }

    if (closest(t, '[data-credits]')) { openCredits(); return; }

    // 卡片 / 左栏 → 详情
    var openBtn = closest(t, '[data-open]');
    if (openBtn && !closest(t, 'button')) {
      location.hash = '#/app/' + openBtn.getAttribute('data-open');
      return;
    }
    var openApp = closest(t, '[data-open-app]');
    if (openApp) {
      location.hash = '#/app/' + openApp.getAttribute('data-open-app');
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      var card = document.activeElement;
      if (card && card.getAttribute && card.getAttribute('data-open')) {
        e.preventDefault();
        location.hash = '#/app/' + card.getAttribute('data-open');
      }
    }
  });

  function toggleFav(id) {
    var g = BY_ID[id];
    if (!g) return;
    var i = state.fav.indexOf(id);
    if (i < 0) {
      state.fav.push(id);
      unlock(id + '.fav');
      pushFeed('fav', id);
      toast('info', '已加入收藏', g.title, '收藏保存在这个浏览器里。', 'i-heart');
    } else {
      state.fav.splice(i, 1);
      toast('info', '已取消收藏', g.title, '', 'i-heart');
    }
    save();
    checkGlobal();
    // 就地更新所有同 id 的心形，避免整页重绘
    var nodes = document.querySelectorAll('[data-fav="' + id + '"]');
    for (var k = 0; k < nodes.length; k++) {
      nodes[k].setAttribute('aria-pressed', isFav(id) ? 'true' : 'false');
      if (nodes[k].classList.contains('btn')) {
        nodes[k].innerHTML = ico('i-heart') + '<span>' + (isFav(id) ? '已收藏' : '加入收藏') + '</span>';
      }
    }
    if (currentRoute.view === 'profile' || currentRoute.view === 'library') render();
  }

  function switchMedia(i) {
    var img = document.getElementById('media-img');
    var cap = document.getElementById('media-cap');
    if (!img || !MEDIA[i]) return;
    img.style.objectPosition = MEDIA[i].pos;
    img.style.filter = MEDIA[i].filter;
    if (cap) cap.textContent = MEDIA[i].cap;
    var btns = document.querySelectorAll('[data-media]');
    for (var k = 0; k < btns.length; k++) btns[k].classList.toggle('on', k === i);
  }

  /* ---------------- 页头搜索 + 联想 ---------------- */
  var search = document.getElementById('global-search');
  var suggestEl = document.getElementById('suggest');
  var suggestIndex = -1;

  function hideSuggest() {
    if (suggestEl) suggestEl.hidden = true;
    suggestIndex = -1;
    if (search) search.setAttribute('aria-expanded', 'false');
  }

  function showSuggest(q) {
    if (!suggestEl) return;
    q = String(q || '').trim().toLowerCase();
    if (!q) { hideSuggest(); return; }
    var hits = GAMES.filter(function (g) {
      var hay = [g.title, g.en, g.line, g.tags.join(' '), CAT_NAME[g.cat]].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    }).slice(0, 6);
    suggestEl.innerHTML = hits.length
      ? hits.map(function (g) {
        return '<button type="button" class="suggest-item" role="option" data-suggest="' + g.id + '">' +
          '<img src="' + g.cover + '" alt=""><span><strong>' + esc(g.title) + '</strong>' +
          '<em>' + esc(CAT_NAME[g.cat]) + ' · ' + esc(g.players) + '</em></span></button>';
      }).join('')
      : '<div class="suggest-empty">没有匹配的作品</div>';
    suggestEl.hidden = false;
    suggestIndex = -1;
    if (search) search.setAttribute('aria-expanded', 'true');
  }

  function moveSuggest(step) {
    if (!suggestEl || suggestEl.hidden) return false;
    var items = suggestEl.querySelectorAll('.suggest-item');
    if (!items.length) return false;
    suggestIndex = (suggestIndex + step + items.length) % items.length;
    for (var i = 0; i < items.length; i++) items[i].classList.toggle('on', i === suggestIndex);
    var cur = items[suggestIndex];
    if (cur && cur.getAttribute('data-suggest')) {
      // 只做高亮，回车再生效
    }
    return true;
  }

  if (search) {
    var searchTimer;
    search.addEventListener('input', function () {
      var v = this.value;
      showSuggest(v);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        var q = v.trim();
        state.prefs.q = q; savePrefs();
        if (q) location.hash = '#/search?q=' + encodeURIComponent(q);
        else if (currentRoute.view === 'search') location.hash = '#/store';
      }, 320);
    });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { if (moveSuggest(1)) { e.preventDefault(); } return; }
      if (e.key === 'ArrowUp') { if (moveSuggest(-1)) { e.preventDefault(); } return; }
      if (e.key === 'Enter') {
        var items = suggestEl ? suggestEl.querySelectorAll('.suggest-item') : [];
        var pick = suggestIndex >= 0 ? items[suggestIndex] : items[0];
        if (pick) {
          e.preventDefault();
          hideSuggest();
          location.hash = '#/app/' + pick.getAttribute('data-suggest');
        }
        return;
      }
      if (e.key === 'Escape') {
        hideSuggest();
        this.value = ''; state.prefs.q = ''; savePrefs();
        if (currentRoute.view === 'library') { syncLibUrl(); render(); }
      }
    });
    search.addEventListener('blur', function () { setTimeout(hideSuggest, 160); });
  }

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if (tag && (/INPUT|TEXTAREA|SELECT/.test(tag) || e.target.isContentEditable)) return;
    if (e.key === '/' && search) { e.preventDefault(); search.focus(); search.select(); }
    if (e.key === 'Escape') {
      closeCredits();
      if (run) stopRun();
    }
  });

  /* ---------------- 署名弹层 ---------------- */
  var sheet = document.getElementById('credits-sheet');
  function openCredits() { if (sheet) { sheet.hidden = false; var b = sheet.querySelector('[data-close-sheet]'); if (b) b.focus(); } }
  function closeCredits() { if (sheet && !sheet.hidden) sheet.hidden = true; }
  if (sheet) {
    sheet.addEventListener('click', function (e) {
      if (e.target === sheet || closest(e.target, '[data-close-sheet]')) closeCredits();
    });
  }
  var creditsBtn = document.getElementById('show-credits');
  if (creditsBtn) creditsBtn.addEventListener('click', openCredits);

  /* ---------------- 窗口内游玩 ---------------- */
  var plClose = document.getElementById('pl-close');
  if (plClose) plClose.addEventListener('click', function () { stopRun(); });
  var plOpen = document.getElementById('pl-open');
  if (plOpen) plOpen.addEventListener('click', function () {
    if (run && BY_ID[run.id]) window.open(BY_ID[run.id].url, '_blank');
  });
  var plRotate = document.getElementById('pl-rotate');
  if (plRotate) plRotate.addEventListener('click', function () {
    if (!playerEl) return;
    playerEl.classList.toggle('rotated');
    plRotate.textContent = playerEl.classList.contains('rotated') ? '竖屏' : '横屏';
  });

  /* ---------------- 下载入口 / 停止 ---------------- */
  var dlBtn = document.getElementById('downloads-btn');
  if (dlBtn) dlBtn.addEventListener('click', function () { location.hash = '#/downloads'; });
  var stopBtn = document.getElementById('ss-stop');
  if (stopBtn) stopBtn.addEventListener('click', function () { stopRun(); });

  /* ---------------- 路由与历史 ---------------- */
  var histBack = document.getElementById('nav-back');
  var histFwd = document.getElementById('nav-fwd');
  var navStack = [(location.hash || '#/store')];
  var navIdx = 0;
  var popping = false;

  function paintHist() {
    if (histBack) histBack.disabled = navIdx <= 0;
    if (histFwd) histFwd.disabled = navIdx >= navStack.length - 1;
  }
  function recordNav() {
    var h = location.hash || '#/store';
    if (popping) {
      var j = navStack.lastIndexOf(h);
      if (j >= 0) navIdx = j;
    } else {
      navStack = navStack.slice(0, navIdx + 1);
      navStack.push(h);
      navIdx = navStack.length - 1;
    }
    paintHist();
  }
  window.addEventListener('popstate', function () {
    popping = true;
    setTimeout(function () { popping = false; }, 0);
  });
  if (histBack) histBack.addEventListener('click', function () { history.back(); });
  if (histFwd) histFwd.addEventListener('click', function () { history.forward(); });
  paintHist();

  window.addEventListener('hashchange', function () {
    recordNav();
    hideSuggest();
    render();
    window.scrollTo(0, 0);
  });

  /* ---------------- 账号状态变化 ---------------- */
  // account-ui.js 每 15 秒刷新一次门禁状态；这里同步头像与页脚文案。
  setInterval(function () {
    var av = document.getElementById('ab-avatar');
    var name = userName();
    if (av) av.textContent = name ? name.slice(0, 1).toUpperCase() : '?';
    var note = document.querySelector('[data-lock-note]');
    if (note && currentRoute.view === 'app') {
      note.textContent = gateOk() ? '可以开始游戏' : '需要登录 + 邀请码';
      note.style.color = gateOk() ? '#9fd45c' : '';
    }
  }, 3000);

  window.addEventListener('pagehide', function () { if (run) save(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && run) save(); });

  /* ---------------- 启动 ---------------- */
  render();
  // 首次进入的提示
  if (!installedCount() && !state.feed.length) {
    setTimeout(function () {
      toast('info', '欢迎来到客户端', '从库里安装第一款作品', '网页作品几秒就能装好，下载专区会久一点。', 'i-download');
    }, 900);
  }
})();
