/* COPYRIGHT-NOTICE-XIAOYU-ARCADE
 * 版权所有 © 2026 小宇游戏厅（GHBQU）。保留所有权利。
 * 本文件受 LICENSE 约束：未经书面许可，不得复制、镜像、重新部署、
 * 修改、改编或再发布（包括借助 AI 工具进行的修改）。
 * 门禁与账号判定以服务端为准；改动前端代码不会改变服务端裁决。
 * -------------------------------------------------------------------------- */
/* ==========================================================================
   小宇游戏厅逻辑
   --------------------------------------------------------------------------
   发现 / 游戏库 / 排行榜 / 社区 / 我的，安装队列、运行计时、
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
      released: '2026-10-18', developer: '小宇游戏厅',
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
        '浏览器里直接跑 3D，安装后从本机加载赛道和赛车。'
      ],
      features: [
        { t: '20 条赛道', d: '公路、雪原、浮岛，每条都有自己的捷径。' },
        { t: '最多 8 人联机', d: '局域网优先，云端兜底。' },
        { t: '漂移与滑翔', d: '加速槽、空中姿态，手感偏街机。' }
      ],
      released: '2026-08-09', developer: '小宇游戏厅',
      engine: 'WebGL', badge: '多人联机', badgeKind: ''
    },
    {
      id: 'cloudline', title: '云端航空 · 飞行模拟器', en: 'CLOUDLINE AVIATION · FLIGHT SIMULATOR',
      cat: 'story', platform: 'web',
      cover: 'assets/covers/cloudline.svg', url: 'games/cloudline/',
      accent: '#4fd1ff', line: '飞行 · 模拟', players: '单人',
      tags: ['3D 飞行', '自由探索', '模拟驾驶', '航司经营'],
      short: '从云港起飞，驾驶 8 种飞机往返 16 座机场，挑战侧风着陆和夜间进近。',
      para: [
        '第一架飞机是塞斯纳 172。沿跑道加速，轻轻抬起机头，云港的航站楼就落在了身后。',
        '在地图上选好出发地和目的地，调一调风力和时间。去蓝湾练一次侧风着陆，或等到天黑，跟着仪表和跑道灯飞回云港。',
        '执飞职业航班可以赚取工资、积累经验。用第一笔积蓄添一架支线客机，设计机身涂装，再挑一座机场开办自己的航空公司。'
      ],
      features: [
        { t: '16 座机场', d: '在 120 × 120 公里的地图上规划航线，飞越海湾、沙漠和雪山。' },
        { t: '8 种机型', d: '从单发教练机到超音速客机，练习掌握不同的起飞和着陆速度。' },
        { t: '5 项挑战', d: '练习夜航、短跑道降落和紧急迫降，落地后查看着陆评分。' }
      ],
      released: '2026-12-28', developer: '小宇游戏厅',
      engine: 'Three.js · WebGL', badge: '新上架', badgeKind: 'gold'
    },
    {
      id: 'yuanwang', title: '远望号', en: 'YUANWANG · 07',
      cat: 'life', platform: 'web',
      cover: 'assets/covers/yuanwang.svg', url: 'games/yuanwang/',
      accent: '#ffcb79', line: '太空 · 生活模拟', players: '单人',
      tags: ['世代飞船', '生活模拟', '舱室经营', '2D 剖面'],
      short: '从一棵祖传的梨树开始，陪伴几代居民飞往 150 年后的星港 b。',
      para: [
        '2186 年元旦，林澜在生态农场发现了一个花芽。父亲带着一张旧画走进来，想请她帮忙画完祖母果园里的那条小路。',
        '你可以陪他们坐一会儿，也可以换到另一位居民身边。去舰桥听脉冲信号，去工坊修理机械臂，或在观景厅翻一本写满批注的旧书。',
        '远望号还要飞行 150 年。照料农场和生命保障系统，培养接班人，把今天写下的信留到抵达时再打开。'
      ],
      features: [
        { t: '九个舱室', d: '放大三层甲板，跟随居民工作、聚餐和休息，探索 18 件互动对象。' },
        { t: '家庭与世代', d: '从 24 位居民开始，结交朋友、培养学徒、养育孩子，翻阅家谱和时光信箱。' },
        { t: '远航值班', d: '调整水耕轮作与配给，决定如何应对 18 个航程节点和 28 类舱内事件。' }
      ],
      released: '2026-12-27', developer: '小宇游戏厅',
      engine: 'HTML5 · Canvas 2D', badge: '新上架', badgeKind: 'gold'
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
      released: '2026-06-21', developer: '小宇游戏厅',
      engine: 'HTML5 · Canvas', badge: '', badgeKind: ''
    },
    {
      id: 'void-survivors', title: '深空幸存者', en: 'VOID SURVIVORS',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/orbit.webp', url: 'games/void-survivors/',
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
      released: '2026-09-27', developer: '小宇游戏厅',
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
      released: '2026-05-30', developer: '小宇游戏厅 × 小朋友',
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
      released: '2026-07-12', developer: 'wyc & DeepSeek',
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
      released: '2026-04-16', developer: '小宇游戏厅',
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
      released: '2026-02-08', developer: '原团队 / 镜像',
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
      released: '2026-03-22', developer: '原团队 / 镜像',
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
      released: '2026-01-14', developer: '小宇游戏厅',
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
      released: '2025-12-02', developer: 'wyc & DeepSeek',
      engine: 'HTML5 · Canvas', badge: '经典存档', badgeKind: ''
    },
    {
      id: '60-seconds-web', title: '60 秒！重制版', instant: true, en: '60 SECONDS! REATOMIZED · WEB',
      cat: 'survival', platform: 'web',
      cover: 'assets/covers/60-seconds.svg', url: 'games/60-seconds-reatomized/web/',
      accent: '#eaa552', line: '生存 · 网页即玩', players: '单人',
      tags: ['末日生存', '避难所', '浏览器即玩', '策略'],
      short: '六十秒搜集物资，一家人躲进避难所。可以直接玩，也可以先缓存到本机。',
      para: [
        '警报响起的六十秒里，你只能带走有限的物资：罐头、水、收音机，或者孩子的玩具。门关上的那一刻，日子才真正开始。',
        '避难所里的每一天都要分配食物、应对访客与疾病。换日子时会黑屏报出第几天，和原版一样。',
        '在浏览器中直接游玩，进度独立保存在当前设备。'
      ],
      features: [
        { t: '六十秒的取舍', d: '物资有限，带什么、丢什么，每次都不同。' },
        { t: '避难所日常', d: '分配口粮、应对事件与外出探险。' },
        { t: '打开即玩', d: '在浏览器里继续上次的避难所生活。' }
      ],
      released: '2026-12-21', developer: 'wyc',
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
    installed: {}, // 仅以浏览器中完整的游戏资源包为准，忽略旧版安装时间戳。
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
  function heatOf(g) {
    return playSec(g.id) * 2 + (installed(g.id) ? 900 : 0) + (isFav(g.id) ? 400 : 0) + (GAMES.length - g.order) * 12;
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
    'cloudline': ['首航', '常驻机库', '一小时机长'],
    'yuanwang': ['登上远望号', '家在星海', '一小时航程'],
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
    { id: 'collector.all', title: '整店入库', desc: '安装全部 ' + GAMES.length + ' 款可缓存的游戏', icon: 'i-trophy',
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
  var workerURL = new URL('sw.js', location.href).href;
  var webOnly = true;
  try { webOnly = !window.isSecureContext || !navigator.serviceWorker || !window.caches; } catch (_) {}
  var cacheUnavailable = false;
  var connecting = null;
  var statusVersion = 0;

  function formatBytes(bytes) {
    return bytes < 1000000 ? Math.ceil(bytes / 1000) + ' KB' : (bytes / 1000000).toFixed(2) + ' MB';
  }

  async function connectWorker() {
    var service = navigator.serviceWorker;
    // 已受控的页面断网重开时不需要重新下载脚本。
    if (service.controller && service.controller.scriptURL === workerURL) return service.controller;
    var reg = await service.register(workerURL, { updateViaCache: 'none' });
    if (reg.active && reg.active.state === 'activated') return reg.active;
    var worker = reg.installing || reg.waiting || reg.active;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        worker.removeEventListener('statechange', finish);
        reject(new Error('timeout'));
      }, 45000);
      function finish() {
        if (worker.state === 'activated') resolve(worker);
        else if (worker.state === 'redundant') reject(new Error('unavailable'));
        else return;
        clearTimeout(timer);
        worker.removeEventListener('statechange', finish);
      }
      worker.addEventListener('statechange', finish);
      finish();
    });
  }

  function getWorker() {
    if (!connecting) connecting = connectWorker().finally(function () { connecting = null; });
    return connecting;
  }

  function cacheCommand(worker, type, id, progress) {
    return new Promise(function (resolve, reject) {
      var channel = new MessageChannel();
      var timer = setTimeout(function () {
        channel.port1.close(); reject(new Error('timeout'));
      }, type === 'install' ? 130000 : 15000);
      channel.port1.onmessage = function (event) {
        var data = event.data;
        if (!data.done) { if (progress) progress(data); return; }
        clearTimeout(timer);
        channel.port1.close();
        if (data.error) reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.postMessage({ type: type, id: id }, [channel.port2]);
    });
  }

  async function syncCache() {
    if (webOnly) return;
    var version = ++statusVersion;
    try {
      var catalog = await cacheCommand(await getWorker(), 'status');
      if (version !== statusVersion) return;
      var changed = cacheUnavailable;
      cacheUnavailable = false;
      GAMES.forEach(function (app) {
        var info = catalog[app.id];
        if (!info) return;
        if (installed(app.id) !== info.installed ||
            (app.bytes !== info.size && (currentRoute.view === 'app' || currentRoute.view === 'downloads'))) changed = true;
        var partial = !info.installed && info.bytes || 0;
        if ((app.partial || 0) !== partial) changed = true;
        app.partial = partial;
        if (info.installed) state.installed[app.id] = true;
        else delete state.installed[app.id];
        app.bytes = info.size;
        app.size = formatBytes(info.size);
      });
      if (changed) render();
    } catch (_) {
      if (version !== statusVersion) return;
      cacheUnavailable = true;
      if (currentRoute.view === 'app') render();
    }
  }

  async function startInstall(app) {
    if (!app || webOnly || installed(app.id) || queued(app.id)) return;
    var q = { id: app.id, pct: app.partial ? Math.floor(app.partial * 100 / app.bytes) : 0, bytes: app.partial || 0 };
    queue.push(q);
    if (currentRoute.view === 'app' || currentRoute.view === 'downloads') render();
    else { paintStatus(); paintBadge(); paintButtons(); }
    try {
      var worker = await getWorker();
      q.worker = worker;
      function progress(data) {
        q.bytes = data.bytes;
        app.bytes = data.total;
        app.size = formatBytes(data.total);
        q.pct = Math.min(99, Math.floor(data.bytes / data.total * 100));
        paintStatus(); paintQueueDom();
        if (!app.instant) paintButtons();
      }
      // 每批都重新向 worker 申请未完成的文件。即使关闭页面，已写入的文件仍可复用。
      var batch;
      do {
        if (q.cancelled) {
          if (q.cancelled === 'pause') throw new Error('paused');
          if (app.instant) await cacheCommand(worker, 'remove', app.id);
          throw new Error('cancelled');
        }
        batch = await cacheCommand(worker, 'install', app.id, progress);
      } while (batch && batch.more);
      app.partial = 0;
      ++statusVersion;
      state.installed[app.id] = true;
      pushFeed('install', app.id);
      toast('ach', app.instant ? '缓存完成' : '安装完成', app.title, '游戏资源已保存在本机浏览器。', 'i-check');
      checkGlobal();
    } catch (error) {
      if (error.message === 'paused') toast('info', '已暂停缓存', app.title, '可以在下载管理中继续。', 'i-download');
      else if (error.message === 'cancelled') toast('info', '已取消安装', app.title, '', 'i-close');
      else {
        var reason = error.message === 'quota' ? '浏览器空间不足，释放空间后重试。' :
          error.message === 'busy' ? '另一个页面正在安装这款游戏。' :
          '请检查网络和浏览器存储权限，或在游戏详情页直接在线打开。';
        if (app.instant && error.message !== 'quota' && error.message !== 'busy') reason = '请检查网络和存储权限。已经缓存的文件会保留，可稍后继续。';
        toast('info', app.instant ? '缓存未完成' : '安装未完成', app.title, reason, 'i-download');
      }
    } finally {
      queue.splice(queue.indexOf(q), 1);
      render();
      syncCache();
    }
  }

  function cancelInstall(id, action) {
    var q = queued(id);
    if (!q || q.cancelled) return;
    q.cancelled = action || 'cancel';
    if (q.worker) cacheCommand(q.worker, q.cancelled, id).catch(syncCache);
  }

  async function uninstall(id) {
    if (!BY_ID[id] || (!installed(id) && !BY_ID[id].partial) || queued(id)) return;
    try {
      await cacheCommand(await getWorker(), 'remove', id);
      ++statusVersion;
      delete state.installed[id];
      BY_ID[id].partial = 0;
      render();
      toast('info', '已清除本机缓存', BY_ID[id].title, '存档与游玩时长已保留。', 'i-trash');
    } catch (_) {
      toast('info', '卸载未完成', BY_ID[id].title, '请刷新后重试。', 'i-trash');
      syncCache();
    }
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

  function handlePlay(id) {
    var app = BY_ID[id];
    if (!app) return;
    if (run && run.id === id) { stopRun(); return; }
    if (queued(id) && !app.instant) { location.hash = '#/downloads'; return; }
    if (!installed(id) && !app.instant && !webOnly) { startInstall(app); return; }
    if (!gateOk()) { needGate(); return; }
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
    if (q && !app.instant) return ['btn-blue', 'i-download', '安装中 ' + Math.floor(q.pct) + '%'];
    if (installed(app.id) || app.instant) return ['btn-play', 'i-play', '开始游戏'];
    if (webOnly) return ['btn-play', 'i-play', '在线游玩'];
    return ['btn-blue', 'i-download', '安装游戏'];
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
      nodes[i].classList.remove('btn-quiet', 'btn-blue', 'btn-play');
      nodes[i].classList.add(p[0]);
      nodes[i].innerHTML = ico(p[1]) + '<span>' + p[2] + '</span>';
    }
    paintHoursAll();
  }
  function paintHoursAll() {
    var nodes = document.querySelectorAll('[data-hours]');
    for (var i = 0; i < nodes.length; i++) {
      var id = nodes[i].getAttribute('data-hours');
      nodes[i].textContent = (installed(id) || state.last[id]) ? fmtPlay(playSec(id)) : (nodes[i].hasAttribute('data-app-hours') ? '—' : '');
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
      timer.textContent = queue.length > 1 ? '还有 ' + (queue.length - 1) + ' 个下载中' : '';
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
    var meter = document.querySelector('[data-cache-progress]');
    if (meter) {
      var current = queued(meter.getAttribute('data-cache-progress'));
      if (current) meter.textContent = '缓存中 ' + current.pct + '%';
    }
    var rows = document.querySelectorAll('[data-dl-pct]');
    for (var i = 0; i < rows.length; i++) {
      var id = rows[i].getAttribute('data-dl-pct');
      var q = queued(id);
      if (!q) continue;
      rows[i].textContent = Math.floor(q.pct) + '%';
      var bytes = document.querySelector('[data-dl-bytes="' + id + '"]');
      if (bytes) bytes.textContent = downloadSize(q);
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
    var view = { app: 'library', search: 'store', queue: 'store', ach: 'profile' }[r.view] || r.view;

    document.querySelectorAll('.cbar-nav a[data-route]').forEach(function (link) {
      if (link.dataset.route === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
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
    // 旧的下载版详情书签仍可进入网页版。
    if (seg[0] === 'app' && seg[1] === '60-seconds') seg[1] = '60-seconds-web';
    var params;
    try { params = new URLSearchParams(parts[1] || ''); } catch (e) { params = new URLSearchParams(); }
    return { view: seg[0] || 'store', id: seg[1] || '', params: params };
  }

  /* ------------------------------------------------------------------
     11. 片头 / 标签
     ------------------------------------------------------------------ */
  function tagList(tags) {
    return tags.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');
  }
  function capsule(g, withPlay) {
    var meta = g.line + ' · ' + g.players;
    return '<article class="cap-wrap">' +
      '<a class="caps" href="#/app/' + g.id + '">' +
        '<span class="cap-image"><img src="' + g.cover + '" alt="" loading="lazy" width="640" height="360"></span>' +
        '<strong>' + esc(g.title) + '</strong><span class="cap-sub">' + esc(meta) + '</span>' +
      '</a>' +
      '<button type="button" class="fav" data-fav="' + g.id + '" aria-pressed="' + isFav(g.id) + '" aria-label="收藏' + esc(g.title) + '">' + ico('i-heart') + '</button>' +
      (withPlay ? '<div class="lib-line">' + primaryBtn(g) + '<span data-hours="' + g.id + '">' + (installed(g.id) ? fmtPlay(playSec(g.id)) : '') + '</span></div>' : '') +
      '</article>';
  }

  /* ------------------------------------------------------------------
     12. 发现
     ------------------------------------------------------------------ */
  var FEATURES = [
    { id: 'cloudline', title: '云端航空', intro: '从云港起飞，穿过云海，在雪岭高原降落。' },
    { id: 'yuanwang', intro: '照料一棵来自地球的梨树，陪几代居民抵达星港 b。' },
    { id: 'void-survivors', intro: '穿越星云与弹幕，在无尽深空中突出重围。' },
    { id: 'emberwatch', intro: '提灯走进暮影森林，守到黎明的第一束光。' },
    { id: 'super-kart-8', intro: '飞驰在二十条赛道上，用最后一个弯道反超。' },
    { id: 'starfield-farm', intro: '种下第一颗种子，慢慢建起自己的农庄。' }
  ];
  var heroIndex = 0;
  var storeCategory = 'all';

  function storeGames() {
    var first = ['cloudline', 'yuanwang', 'super-kart-8', 'emberwatch', 'starfield-farm', 'maze-echo', '60-seconds-web', 'paper-hero', 'void-survivors', 'night-survivors'];
    var list = first.map(function (id) { return BY_ID[id]; })
      .concat(GAMES.filter(function (g) { return first.indexOf(g.id) < 0; }));
    return list.filter(function (g) { return storeCategory === 'all' || g.cat === storeCategory; })
      .map(function (g) { return capsule(g); }).join('');
  }

  function storeView() {
    var slides = FEATURES.map(function (feature, i) {
      var g = BY_ID[feature.id];
      return '<div class="hero-slide" data-feature="' + g.id + '"' + (i === heroIndex ? '' : ' inert') + '>' +
        '<img src="' + g.cover + '" alt="" draggable="false" ' + (i === heroIndex ? 'fetchpriority="high"' : 'loading="lazy"') + '>' +
        '<div class="hero-copy">' +
          '<div class="hero-label">' + ico('i-spark') + '今日精选</div>' +
          '<h1>' + esc(feature.title || g.title) + '</h1>' +
          '<p>' + esc(feature.intro) + '</p>' +
          '<div class="hero-actions">' + primaryBtn(g) +
          '<a href="#/app/' + g.id + '">查看详情' + ico('i-chev') + '</a></div>' +
        '</div></div>';
    }).join('');
    var dots = FEATURES.map(function (item, i) {
      return '<button type="button" data-goto="' + i + '" aria-pressed="' + (i === heroIndex) + '" aria-label="切换到' + esc(BY_ID[item.id].title) + '"></button>';
    }).join('');
    var filters = [{ id: 'all', name: '全部' }].concat(CATS).map(function (c) {
      var label = esc(c.name.slice(0, 2)) + '<span>' + esc(c.name.slice(2)) + '</span>';
      return '<button type="button" class="chip" data-category="' + c.id + '" aria-label="' + esc(c.name) + '" aria-pressed="' + (storeCategory === c.id) + '">' + label + '</button>';
    }).join('');
    return '<section class="hero" id="hero" aria-label="今日精选" aria-roledescription="轮播图">' +
      '<div class="hero-slides" aria-live="polite">' + slides + '</div>' +
      '<div class="hero-dots">' + dots + '</div>' +
      '<div class="hero-arrows"><button type="button" data-hero="prev" aria-label="上一款">' + ico('i-back') + '</button>' +
      '<button type="button" data-hero="next" aria-label="下一款">' + ico('i-chev') + '</button></div>' +
      '</section>' +
      '<section class="catalog" aria-labelledby="catalog-title">' +
      '<div class="catalog-head"><h2 id="catalog-title">探索游戏</h2>' +
      '<div class="genres" role="group" aria-label="游戏分类">' + filters + '</div></div>' +
      '<div id="catalog-grid" class="grid-store" aria-live="polite">' + storeGames() + '</div></section>' +
      '<nav class="browse-links" aria-label="更多游戏入口">' +
      '<a href="#/queue">' + ico('i-shuffle') + '探索队列</a>' +
      '<a href="#/search?sort=new">' + ico('i-clock') + '新上架</a>' +
      '<a href="#/search?sort=hot">' + ico('i-flame') + '热门游戏</a>' +
      '<a href="#/library?filter=fav">' + ico('i-heart') + '我的收藏</a>' +
      '<a href="#/ach">' + ico('i-trophy') + '成就</a></nav>';
  }

  function setSlide(i) {
    var hero = document.getElementById('hero');
    if (!hero) return;
    heroIndex = (i + FEATURES.length) % FEATURES.length;
    hero.querySelectorAll('.hero-slide').forEach(function (el, index) {
      el.toggleAttribute('inert', index !== heroIndex);
    });
    hero.querySelectorAll('[data-goto]').forEach(function (el, index) {
      el.setAttribute('aria-pressed', String(index === heroIndex));
    });
  }

  function bindStore(hero) {
    var startX, startY;
    hero.addEventListener('touchstart', function (e) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });
    hero.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) setSlide(heroIndex + (dx < 0 ? 1 : -1));
    }, { passive: true });
    document.querySelector('.genres').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-category]');
      if (!btn) return;
      storeCategory = btn.dataset.category;
      this.querySelectorAll('button').forEach(function (el) { el.setAttribute('aria-pressed', String(btn === el)); });
      document.getElementById('catalog-grid').innerHTML = storeGames();
    });
  }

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

  function searchKey(text) {
    return String(text || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  }

  function matchesGame(g, key) {
    return searchKey([g.title, g.en, g.line, g.short, g.tags.join(' '), CAT_NAME[g.cat]].join(' ')).indexOf(key) >= 0;
  }

  function libFiltered() {
    var f = state.prefs.filter, q = searchKey(state.prefs.q);
    return GAMES.filter(function (g) {
      if (f === 'installed' && !installed(g.id)) return false;
      if (f === 'fav' && !isFav(g.id)) return false;
      if (f === 'web' && g.platform !== 'web') return false;
      return matchesGame(g, q);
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
      '<div class="lh-copy">' +
      '<span class="eyebrow" id="lh-eyebrow">' + (installed(app.id) ? '库中作品' : app.instant ? '网页即玩' : '未安装') + ' · ' + esc(CAT_NAME[app.cat]) + '</span>' +
      '<h2 id="lh-title">' + esc(app.title) + '</h2>' +
      '<p id="lh-desc">' + esc(app.short) + '</p>' +
      '<div class="lh-actions">' +
      '<button type="button" class="btn ' + p[0] + ' btn-lg" id="lh-play" data-play="' + app.id + '">' + ico(p[1]) + '<span>' + p[2] + '</span></button>' +
      '<a class="btn btn-ghost btn-lg" href="#/app/' + app.id + '" id="lh-detail">游戏详情</a>' +
      '<button type="button" class="btn btn-quiet btn-lg btn-icon" data-fav="' + app.id + '" aria-pressed="' + (isFav(app.id) ? 'true' : 'false') + '" aria-label="收藏">' + ico('i-heart') + '</button>' +
      '</div>' +
      '<div class="lh-stats"><span>游玩时长 <b data-app-hours="1" data-hours="' + app.id + '">' + (installed(app.id) ? fmtPlay(playSec(app.id)) : '未安装') + '</b></span>' +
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
        '<span>' + (on ? fmtPlay(playSec(g.id)) : g.instant ? '网页即玩' : '未安装') + '</span></span>' +
        '<span class="ri-dot' + (on ? ' on' : '') + '"></span></button>';
    }).join('');

    var cards = list.map(function (g) { return capsule(g, true); }).join('');

    var empty = '<div class="empty">' + ico('i-search') +
      '<h3>' + (state.prefs.q ? '没有找到匹配的作品' : '这个筛选下还没有作品') + '</h3>' +
      '<p>' + (state.prefs.filter === 'installed' ? '安装后，游戏就会出现在这里。' : state.prefs.filter === 'fav' ? '点击游戏旁的心形按钮，收藏会保存在当前浏览器。' : '换个关键词，或者清除筛选再看看。') + '</p>' +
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
    if (eye) eye.textContent = (installed(g.id) ? '库中作品' : g.instant ? '网页即玩' : '未安装') + ' · ' + CAT_NAME[g.cat];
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
      stats.innerHTML = '<span>游玩时长 <b data-app-hours="1" data-hours="' + g.id + '">' + (installed(g.id) ? fmtPlay(playSec(g.id)) : '未安装') + '</b></span>' +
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
    { pos: '50% 50%', filter: 'none', label: '主视觉', cap: '主题插画' },
    { pos: '22% 32%', filter: 'saturate(1.2) contrast(1.04)', label: '场景 · 一', cap: '插画局部' },
    { pos: '78% 62%', filter: 'hue-rotate(-8deg) brightness(.95)', label: '场景 · 二', cap: '插画局部' },
    { pos: '50% 18%', filter: 'saturate(.85) brightness(1.08)', label: '场景 · 三', cap: '插画局部' }
  ];

  function cacheButton(g) {
    if (!g.instant || webOnly) return '';
    var task = queued(g.id);
    if (task) return '<a class="btn" href="#/downloads">' + ico('i-download') +
      '<span data-cache-progress="' + g.id + '">缓存中 ' + task.pct + '%</span></a>';
    if (installed(g.id)) return '<a class="btn" href="#/downloads">' + ico('i-check') + '已缓存</a>';
    return '<button class="btn" type="button" data-cache="' + g.id + '"' +
      (!g.bytes && !cacheUnavailable ? ' disabled' : '') + '>' + ico('i-download') +
      (g.partial ? '继续缓存' : '缓存到本机') + '</button>';
  }

  function appView(id) {
    var g = BY_ID[id];
    if (!g) {
      return '<div class="empty">' + ico('i-search') + '<h3>找不到这款作品</h3><p>它可能已经下架，或者链接有误。</p><a class="btn btn-ghost" href="#/library">返回游戏库</a></div>';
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

    var reqRows = [['系统', '任意现代浏览器'], ['引擎', g.engine], ['存储', webOnly ? '网页即玩' : g.instant ? '可选本机缓存' : '安装到当前浏览器'], ['联机', g.players === '单人' ? '单人作品' : '局域网优先，云端兜底']];

    var sameRows = same.map(function (x) {
      return '<a class="mini" href="#/app/' + x.id + '"><img src="' + x.cover + '" alt="" loading="lazy">' +
        '<div><strong>' + esc(x.title) + '</strong><span>' + esc(CAT_NAME[x.cat]) + ' · ' + esc(x.players) + '</span></div></a>';
    }).join('');

    var features = g.features.map(function (f) {
      return '<div class="feature"><strong>' + esc(f.t) + '</strong><span>' + esc(f.d) + '</span></div>';
    }).join('');

    var lockNote = '<div class="price-line"><span>游玩权限</span><span data-lock-note>登录并填写邀请码</span></div>';

    return '<div class="app">' +
      '<nav class="crumbs"><a href="#/store">发现</a>' + ico('i-chev') + '<a href="#/library">游戏库</a>' + ico('i-chev') + '<span>' + esc(g.title) + '</span></nav>' +

      '<section class="app-hero">' +
      '<div class="panel media">' +
      '<div class="media-main"><img id="media-img" src="' + g.cover + '" alt="' + esc(g.title) + ' 主题插画" style="object-position:' + MEDIA[0].pos + '">' +
      '<div class="media-cap" id="media-cap">' + esc(MEDIA[0].cap) + '</div></div>' +
      '<div class="media-strip">' + thumbs + '</div>' +
      '</div>' +

      '<div class="app-hero-inner">' +

      '<div class="app-hero-copy">' +
      '<span class="eyebrow">' + esc(CAT_NAME[g.cat]) + (g.instant || webOnly ? ' · 网页即玩' : ' · 网页游戏') + '</span>' +
      '<h1>' + esc(g.title) + '</h1>' +
      '<div class="sub">' + esc(g.en) + '</div>' +
      '<p class="game-intro">' + esc(g.short) + '</p>' +
      '<div class="hero-tags">' + tagList(g.tags) + '</div>' +
      '</div>' +
      '<div class="app-hero-side">' +
      '<div class="price-line"><span>' + esc(g.players) + '</span><span class="price-free">免费开玩</span></div>' +
      '<button type="button" class="btn ' + p[0] + ' btn-lg" data-play="' + g.id + '">' + ico(p[1]) + '<span>' + p[2] + '</span></button>' +
      cacheButton(g) +
      '<button type="button" class="btn btn-ghost" data-fav="' + g.id + '" aria-pressed="' + (isFav(g.id) ? 'true' : 'false') + '">' + ico('i-heart') + '<span>' + (isFav(g.id) ? '已收藏' : '加入收藏') + '</span></button>' +
      lockNote +
      (webOnly ? '' : '<div class="price-line"><span>本机缓存</span><span' + (installed(g.id) ? ' class="available">已安装 · ' : '>') +
        (g.partial && !queued(g.id) ? formatBytes(g.partial) + ' / ' : '') + esc(g.size || (cacheUnavailable ? '暂不可用' : '正在检查…')) +
        (g.instant ? ' · 音频需联网' : '') + '</span></div>') +
      '<a class="btn btn-quiet" href="' + g.url + '" target="_blank" rel="noopener">' + ico('i-external') + '在浏览器中打开</a>' +
      '</div></div></section>' +

      '<div class="app-grid">' +
      '<div>' +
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
      '<div><dt>体积</dt><dd>' + esc(g.size || '—') + '</dd></div>' +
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
      '<div class="stat-row"><dt>状态</dt><dd>' + (queued(g.id) ? '安装中' : installed(g.id) ? '已安装' : g.partial ? '缓存已暂停' : g.instant ? '网页即玩' : '未安装') + '</dd></div>' +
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
    var items = state.feed.filter(function (f) { return BY_ID[f.app]; }).slice(0, 12);
    if (!items.length) {
      return '<div class="empty">' + ico('i-chat') +
        '<h3>还没有动态</h3><p>安装或启动一款作品后，这里会记下最近发生的事。</p>' +
        '<a class="btn btn-ghost" href="#/store">去发现游戏</a></div>';
    }
    return '<div class="feed">' + items.map(function (f) {
      var g = BY_ID[f.app];
      if (!g) return '';
      var icon = f.type === 'install' ? 'i-download' : f.type === 'play' ? 'i-play' : f.type === 'fav' ? 'i-heart' : 'i-trophy';
      var title, text;
      if (f.type === 'install') { title = '安装了《' + g.title + '》'; text = '游戏资源已缓存到本机。'; }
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
      { t: '《60 秒！重制版》网页版', d: '用六十秒收集物资，带家人进入避难所。游戏进度单独保存在当前浏览器。' },
      { t: '游戏进度与收藏', d: '登录后，支持云存档的游戏会同步进度。收藏、游玩时长和成就保存在当前浏览器中。' }
    ];
    return '<div class="comm">' +
      '<div>' +
      '<section class="section">' +
      '<div class="section-head"><h2>最近动态</h2>' +
      '<a class="more" href="#/library">返回游戏库' + ico('i-arrow') + '</a></div>' +
      feedView() +
      '</section>' +
      '<section class="section">' +
      '<div class="section-head"><h2>游戏厅公告</h2></div>' +
      news.map(function (n) { return '<div class="news"><h3>' + esc(n.t) + '</h3><p>' + esc(n.d) + '</p></div>'; }).join('') +
      '</section>' +
      '<section class="section">' +
      '<div class="section-head"><h2>游戏推荐</h2>' +
      '<a class="more" href="#/library">打开游戏库' + ico('i-arrow') + '</a></div>' +
      '<div class="shelf">' + sortedGames(GAMES.slice(0, 6)).map(function (g) { return capsule(g); }).join('') + '</div>' +
      '</section>' +
      '</div>' +
      '<aside>' +
      '<div class="panel">' +
      '<h3>游戏概览</h3>' +
      '<dl>' +
      '<div class="stat-row"><dt>作品</dt><dd>' + GAMES.length + ' 款</dd></div>' +
      '<div class="stat-row"><dt>账号</dt><dd>' + esc(userName() || '未登录') + '</dd></div>' +
      '</dl></div>' +
      '<div class="panel">' +
      '<h3>作品署名</h3>' +
      '<p class="note">IP, PLEASE / IPO, PLEASE 为原团队镜像；暗夜幸存者由 wyc &amp; DeepSeek 开发；纸片勇者为儿童手绘，代码由 WorkBuddy 完成。</p>' +
      '<button type="button" class="btn btn-quiet btn-block" data-credits>查看完整说明</button>' +
      '</div>' +
      '</aside></div>';
  }

  /* ------------------------------------------------------------------
     16. 个人
     ------------------------------------------------------------------ */
  function profileView() {
    var name = userName() || '访客';
    var achCount = allAchievements().filter(function (a) { return achEarned(a.id); }).length;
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
      '<div class="p-meta">' + installedCount() + ' 款已安装 / ' + GAMES.length + ' 款在库</div>' +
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
      '<div class="panel"><h3>已解锁成就<a href="#/ach" class="more">查看全部</a></h3><div class="ach-list">' + achGrid + '</div></div>' +
      '<div class="panel"><h3>你的游戏库<span>' + GAMES.length + ' 款</span></h3>' +
      '<div class="mini-list">' + sortedGames(GAMES.slice(0, 4)).map(function (g) {
        return '<a class="mini" href="#/app/' + g.id + '"><img src="' + g.cover + '" alt="" loading="lazy">' +
          '<div><strong>' + esc(g.title) + '</strong><span>' + (installed(g.id) ? '已安装 · ' + fmtPlay(playSec(g.id)) : g.instant ? '网页即玩' : '未安装') + '</span></div></a>';
      }).join('') + '</div>' +
      '<a class="btn btn-quiet btn-block" style="margin-top:10px" href="#/library">打开游戏库</a></div>' +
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
        : '<p class="note">还没有收藏。点击游戏旁的心形按钮即可收藏。</p>') +
      '</div>' +
      '</aside></div>';
  }

  /* ------------------------------------------------------------------
     17. 下载
     ------------------------------------------------------------------ */
  function downloadSize(q) {
    var size = BY_ID[q.id].size;
    return size ? formatBytes(q.bytes) + ' / ' + size : '正在准备…';
  }
  function downloadsView() {
    var active = queue.map(function (q) {
      var g = BY_ID[q.id];
      return '<div class="dl-row">' +
        '<img class="dl-art" src="' + g.cover + '" alt="">' +
        '<div class="dl-copy"><strong>' + esc(g.title) + '</strong>' +
        '<span data-dl-bytes="' + g.id + '">' + downloadSize(q) + '</span>' +
        '<div class="progress"><i data-dl-fill="' + g.id + '" style="width:' + q.pct.toFixed(1) + '%"></i></div></div>' +
        '<div class="dl-right"><b data-dl-pct="' + g.id + '">' + Math.floor(q.pct) + '%</b>' +
        (g.instant ? '<button type="button" class="btn" data-pause="' + g.id + '">暂停</button>' : '') +
        '<button type="button" class="btn btn-quiet" data-cancel="' + g.id + '">取消</button></div></div>';
    }).join('');

    var paused = GAMES.filter(function (g) { return g.partial && !queued(g.id) && !installed(g.id); }).map(function (g) {
      return '<div class="dl-row"><img class="dl-art" src="' + g.cover + '" alt="">' +
        '<div class="dl-copy"><strong>' + esc(g.title) + '</strong><span>' + formatBytes(g.partial) + ' / ' + esc(g.size) + '</span></div>' +
        '<div class="dl-right">' + cacheButton(g) + '<button type="button" class="btn btn-quiet" data-uninstall="' + g.id + '">清除</button></div></div>';
    }).join('');
    var installedList = GAMES.filter(function (g) { return installed(g.id); });
    var totalBytes = installedList.reduce(function (total, g) { return total + (g.bytes || 0); }, 0);
    var doneRows = installedList.map(function (g) {
      return '<div class="dl-row">' +
        '<img class="dl-art" src="' + g.cover + '" alt="">' +
        '<div class="dl-copy"><strong>' + esc(g.title) + '</strong>' +
        '<span>' + esc(g.size || '—') + ' · ' + (state.last[g.id] ? fmtPlay(playSec(g.id)) + ' · ' + fmtAgo(state.last[g.id]) + '启动' : '尚未游玩') + '</span></div>' +
        '<div class="dl-right">' + primaryBtn(g) +
        '<button type="button" class="btn btn-quiet btn-icon" data-uninstall="' + g.id + '" aria-label="卸载">' + ico('i-trash') + '</button></div></div>';
    }).join('');

    return '<section class="section">' +
      '<div class="section-head"><h2>下载与安装</h2>' +
      '<span class="count">' + queue.length + ' 个进行中 · ' + installedList.length + ' 个已安装' + (totalBytes ? ' · ' + formatBytes(totalBytes) : '') + '</span></div>' +
      (active ? '<div class="panel"><h3>正在下载</h3>' + active + '</div>' : '') +
      (paused ? '<div class="panel"><h3>未完成</h3>' + paused + '</div>' : '') +
      '<div class="panel"><h3>已安装</h3>' +
      (doneRows || ('<div class="empty" style="padding:26px 12px">' + ico('i-download') +
        '<h3>还没有安装游戏</h3><p>从游戏库挑选一款喜欢的游戏。</p>' +
        '<a class="btn btn-play" href="#/library">浏览游戏库</a></div>')) +
      '</div>' +
      '<p class="note">' + (webOnly ? '当前浏览器不支持本地安装，可直接在线游玩。' : '游戏资源保存在当前浏览器。卸载会清除对应缓存，保留存档和游玩时长。登录验证、云同步和联机仍需联网。') + '</p>' +
      '<div class="section-head" style="margin-top:26px"><h2>更多游戏</h2>' +
      '<a class="more" href="#/library">打开游戏库' + ico('i-arrow') + '</a></div>' +
      '<div class="shelf">' + GAMES.filter(function (g) { return !installed(g.id); }).slice(0, 6).map(function (g) { return capsule(g); }).join('') + '</div>' +
      '</section>';
  }

  /* ------------------------------------------------------------------
     17.6 搜索结果 / 新鲜推荐
     ------------------------------------------------------------------ */
  function searchList(r) {
    var cat = r.params.get('cat') || 'all';
    if (!CATS.some(function (c) { return c.id === cat; })) cat = 'all';
    var q = (r.params.get('q') || '').trim();
    var sort = r.params.get('sort') || 'new';
    var list = GAMES.filter(function (g) {
      if (cat !== 'all' && g.cat !== cat) return false;
      return matchesGame(g, searchKey(q));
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
        ? '<div class="grid-store">' + d.list.map(function (g, i) { return capsule(g); }).join('') + '</div>'
        : '<div class="empty">' + ico('i-search') + '<h3>没有找到匹配的作品</h3><p>换个关键词，或按类型浏览游戏。</p>' +
          '<a class="btn btn-ghost" href="#/store">返回首页</a></div>') +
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
      return '<div class="queue"><div class="queue-head"><div><h1>队列走完了</h1><p>所有游戏都看过了，可以再来一轮。</p></div></div>' +
        '<div class="empty">' + ico('i-check') + '<h3>已看完 ' + list.length + ' 款作品</h3><p>队列会重新洗牌，也可以直接返回首页。</p>' +
        '<div style="display:flex;gap:8px;justify-content:center"><button type="button" class="btn btn-ghost" data-queue-restart>再来一轮</button>' +
        '<a class="btn btn-play" href="#/store">发现游戏</a></div></div></div>';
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

    if (r.view === 'search') {
      var gs2 = document.getElementById('global-search');
      if (gs2 && document.activeElement !== gs2) gs2.value = r.params.get('q') || '';
    }
    if (r.view !== 'search' && r.view !== 'library' && search) {
      search.value = '';
      if (document.activeElement === search) search.blur();
    }
    paintChrome();
    paintButtons();
    paintQueueDom();

    bindView(r);
    document.title = pageTitle(r);
  }

  function pageTitle(r) {
    if (r.view === 'app' && BY_ID[r.id]) return BY_ID[r.id].title + ' · 小宇游戏厅';
    if (r.view === 'library') return '游戏库 · 小宇游戏厅';
    if (r.view === 'community') return '社区 · 小宇游戏厅';
    if (r.view === 'profile') return '我的 · 小宇游戏厅';
    if (r.view === 'downloads') return '下载 · 小宇游戏厅';
    if (r.view === 'search') return '搜索 · 小宇游戏厅';
    if (r.view === 'queue') return '探索队列 · 小宇游戏厅';
    if (r.view === 'rank') return '排行榜 · 小宇游戏厅';
    if (r.view === 'ach') return '成就 · 小宇游戏厅';
    return '小宇游戏厅';
  }

  function bindView(r) {
    // 库左栏悬停预览
    var railItems = document.querySelectorAll('.rail-item[data-preview]');
    for (var i = 0; i < railItems.length; i++) {
      railItems[i].addEventListener('mouseenter', function () { previewRail(this.getAttribute('data-preview')); });
      railItems[i].addEventListener('focus', function () { previewRail(this.getAttribute('data-preview')); });
    }
    // 库内搜索：只筛左栏
    var railSearch = document.getElementById('rail-search');
    if (railSearch) {
      railSearch.addEventListener('input', function () {
        var q = searchKey(this.value);
        var items = document.querySelectorAll('.rail-item');
        for (var k = 0; k < items.length; k++) {
          var g = BY_ID[items[k].getAttribute('data-preview')];
          items[k].hidden = !matchesGame(g, q);
        }
      });
    }
    var hero = document.getElementById('hero');
    if (hero) bindStore(hero);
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

    var cacheBtn = closest(t, '[data-cache]');
    if (cacheBtn) { e.preventDefault(); startInstall(BY_ID[cacheBtn.getAttribute('data-cache')]); return; }
    var pauseBtn = closest(t, '[data-pause]');
    if (pauseBtn) { cancelInstall(pauseBtn.getAttribute('data-pause'), 'pause'); return; }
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
    if (sug) { clearTimeout(searchTimer); hideSuggest(); location.hash = '#/app/' + sug.getAttribute('data-suggest'); return; }

    var cancelBtn = closest(t, '[data-cancel]');
    if (cancelBtn) { cancelInstall(cancelBtn.getAttribute('data-cancel')); render(); return; }

    var unBtn = closest(t, '[data-uninstall]');
    if (unBtn) { uninstall(unBtn.getAttribute('data-uninstall')); return; }

    if (closest(t, '[data-account]')) {
      var ab = document.getElementById('ab-main');
      if (ab) ab.click();
      return;
    }

    if (closest(t, '[data-credits]')) { openCredits(); return; }

    // 左栏 → 详情
    var openApp = closest(t, '[data-open-app]');
    if (openApp) {
      location.hash = '#/app/' + openApp.getAttribute('data-open-app');
      return;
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
      if (nodes[k].classList.contains('btn') && !nodes[k].classList.contains('btn-icon')) {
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
    img.style.transformOrigin = MEDIA[i].pos;
    img.style.transform = i ? 'scale(1.55)' : 'none';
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
    q = searchKey(q);
    if (!q) { hideSuggest(); return; }
    var hits = GAMES.filter(function (g) {
      return matchesGame(g, q);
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
    items[suggestIndex].scrollIntoView({ block: 'nearest' });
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
        var pick = this.value.trim() && (suggestIndex >= 0 ? items[suggestIndex] : items[0]);
        if (pick) {
          e.preventDefault();
          clearTimeout(searchTimer);
          hideSuggest();
          location.hash = '#/app/' + pick.getAttribute('data-suggest');
        }
        return;
      }
      if (e.key === 'Escape') {
        clearTimeout(searchTimer);
        hideSuggest();
        this.value = ''; state.prefs.q = ''; savePrefs();
        if (currentRoute.view === 'library') { syncLibUrl(); render(); }
        else if (currentRoute.view === 'search') location.hash = '#/store';
      }
    });
    search.addEventListener('blur', function () {
      setTimeout(function () { if (document.activeElement !== search) hideSuggest(); }, 160);
    });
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
  window.addEventListener('hashchange', function () {
    clearTimeout(searchTimer);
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
      note.textContent = gateOk() ? '可以开始游戏' : '登录并填写邀请码';
      note.style.color = gateOk() ? 'var(--success)' : '';
    }
  }, 3000);

  window.addEventListener('pagehide', function () { if (run) save(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && run) save(); });

  /* ---------------- 启动 ---------------- */
  render();
  if (!webOnly) {
    navigator.serviceWorker.addEventListener('message', function (event) {
      if (event.data && event.data.type === 'xy-cache-changed') syncCache();
    });
    navigator.serviceWorker.addEventListener('controllerchange', syncCache);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) syncCache(); });
    syncCache();
  }
})();
