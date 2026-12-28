# 游戏厅 · 小宇.GAY


[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

小宇游戏厅收录十四款网页游戏，支持搜索、分类、收藏与游玩记录。主页面使用原生 HTML、CSS 和 JavaScript，无需打包即可本地预览。账号、进度与联机服务使用 Cloudflare Worker，详见 `server/`。经典目录保留在 `classic.html`。

## 收录内容

| 类型 | 游戏 | 说明 |
|---|------|------|
| 剧情 / 模拟 | [云端航空 · 飞行模拟器](games/cloudline/) | 3D 飞行、16 座机场、8 种机型与航司经营 |
| 剧情 / 模拟 | IP, PLEASE、IPO, PLEASE | 像素剧情、检查站模拟 |
| 生存挑战 | 暗夜幸存者、暗夜幸存者初代、深空幸存者、余烬守望 | 射击、生存、太空 Roguelite、像素远征 |
| 生存挑战 | 60 秒！重制版 · 网页版 | 从原游戏资源移植的网页版，打开即玩，无需安装 |
| 冒险闯关 | 纸片勇者、迷渊回响 | 手绘横版闯关、3D 迷宫与机关 |
| 竞速对战 | 超级卡丁车 8 | 浏览器 3D 竞速，20 赛道 / 最多 8 人联机 |
| 休闲生活 | [远望号](games/yuanwang/) | 世代飞船上的家庭生活、生态农场和 150 年的航程 |
| 休闲生活 | 星野物语、星野农庄 | 像素沙盒、自由农庄生活 |

《60 秒！重制版》入口位于 `games/60-seconds-reatomized/web/`。原有详情页地址会跳转到网页版。

### 联机在哪跑

联机优先走**局域网里的那块 ESP32**，板子不在线才退回 **Cloudflare Worker + Durable Object**：

| 顺序 | 地址 | 什么时候用 |
|---|---|---|
| 1 | `ws://<板子IP>/ws` | 同源打开页面（整站模式），或带 `?ws=` / `?server=` |
| 2 | `wss://board.ghbqu.dpdns.org/ws` | 在公网（4G/别处 WiFi），板子经隧道可达 |
| 3 | `wss://paper-hero.ghbqu.dpdns.org/ws` | 板子没通电、或隧道断了 |

联机后端使用同一个房间协议；网页存档固定走统一 Cloudflare Worker，与联机后端分开选择。
第二档是板子主动出站连 Cloudflare 中继，家里不需要公网 IP、也不需要电脑常开。
局域网这一档的实测延迟：空载 RTT 1–4ms，单条消息转发中位 1.14ms、p95 2.46ms，
八人房广播一轮 2.0ms —— 比绕公网低一个数量级。板子怎么烧、怎么传文件见 `esp32/README.md`。

云端这一档（板子不在时）：

1. 房间 WebSocket 在纸片勇者那个 Worker（`paper-hero.ghbqu.dpdns.org`）里；
   账号和存档在另一个 Worker（`arcade.ghbqu.dpdns.org`，源码在 `server/`）里。
2. 纸片勇者的固定地址写在 `games/paper-hero/js/cloud.js`；
   暗夜幸存者直接连同一个 Worker。
3. 本机 `tools/net_server.py` + 快速隧道只作为可选兜底，Cloudflare 正常时完全用不到。
4. Cloudflare 也不可用时，纸片勇者会退回旧的隧道地址；暗夜幸存者会提示联机服务离线。

## 游戏厅界面

主导航包含发现、游戏库、排行榜、社区和我的。所有视图均使用哈希路由，可以分享链接，也支持浏览器前进和后退。

- **发现**页提供精选游戏、分类筛选，以及探索队列、新上架、热门游戏、收藏和成就入口。
- **搜索**：页头搜索带联想下拉（缩略图 + 类型，↑↓ 选择，回车进入），也可以直接进搜索结果页，按新品 / 热门 / 全部排序。
- **探索队列**：一次一款，封面 + 简介 + 标签，可以安装、收藏、看详情或跳过，底部预告接下来的四款。
- **排行榜**：按本机游玩时长排，也可以切成最近入库；前三名以蓝色标记。
- **成就**：48 个成就的总览（14 款 × 3 + 6 个全局），带解锁进度和「全部 / 已解锁 / 未解锁」筛选。
- **库**：左侧是作品列表（题图 + 状态 + 时长，悬停即预览），右侧是当前作品预览和封面网格，可按「全部 / 已安装 / 收藏」筛选、按最近游玩 / 名称 / 时长排序。
- **详情**：玩法标签、媒体取景条、关于这款作品、玩法特性、游玩数据、成就进度、运行信息与同类作品。
- **社区**：安装 / 启动 / 收藏 / 解锁成就都会记进动态，另有更新日志与作品署名。
- **我**：等级、已安装数、总时长、成就数、收藏数，最近游玩与已解锁成就，账号与门禁状态。
- **下载**：安装队列的进度、取消，已安装作品的启动与卸载。

操作逻辑按客户端的习惯来：

- 选择**安装游戏**，再点**开始游戏**。在游戏窗口的顶部可以退出。《60 秒！重制版》可以直接开始游戏，也可以在详情页选择**缓存到本机**。缓存完成后会出现在游戏库的「已安装」列表。
- 游玩是嵌在客户端里跑的：顶部一条运行栏（游戏名、计时、横屏、在浏览器打开、退出），游戏在 iframe 里运行，不再开新标签页。也可点顶部的「在浏览器打开」。
- 运行时长按秒累计，2 秒落盘一次，停止 / 切页 / 关闭页面都会保存；关闭游戏页也会自动停止计时。
- 成就分两种：每款作品三个（首次启动、收藏、累计 1 小时，名字按作品单独取），以及全局成就（首装、三件套、整店入库、体验 6 款、收藏 5 款、累计 10 小时）。
- 切换作品时会先把上一款停掉、把时长落盘，不会把两次游玩算混。
- 游戏详情页的画廊提供主题插画和三种局部取景。
- 收藏与最近浏览沿用旧键名（`xiaoyu-arcade-favorites-v1` / `xiaoyu-arcade-recent-v1`），与经典列表互通。
- 账号、邀请码、开放时段与游戏页守卫仍由 `arcade.js` 判定：点「开始游戏」前先过门禁，没过就弹原来的那个窗。
- 页脚的「经典列表」可切换到原有目录页，收录相同的十四款网页游戏。

本机状态：`xy.client.playtime.v1`（累计秒数）、`xy.client.last.v1`（最近启动）、
`xy.client.ach.v1`（成就）、`xy.client.feed.v1`（动态）、`xy.client.prefs.v1`（排序与筛选）。

### 本机安装

在 HTTPS 或 localhost 下首次打开游戏厅，Service Worker 会缓存公共页面、封面和共享脚本。选择**安装游戏**后，浏览器才会下载该游戏的页面、脚本、图片和字体。进度按已校验并写入 Cache Storage 的资源字节数计算。下载管理页显示各游戏资源的大小，不含共享文件和浏览器存储开销。

- 安装后优先读取当前浏览器的缓存。登录验证、云同步和联机仍需要网络。
- 《60 秒！重制版》的网页资源约 518 MB，音频仍需联网。点击缓存后请保持页面打开。下载管理中可暂停、继续或取消，断网或关闭页面后可继续下载缺失的文件。未完成时仍能在线游玩。
- 取消会清理本次下载，卸载只删除对应游戏的资源包，保留存档、收藏和游玩记录。
- 页面重新打开时会检查缓存是否完整。旧版安装记录不能代替游戏文件。清除站点数据、浏览器回收缓存或更换浏览器后，需要重新安装。
- 修改静态资源后运行 `node tools/cache-manifest.js` 更新本地预览清单。发布时运行 `npm run build`，构建程序会为源码和发布文件分别生成清单。普通包使用 SHA-256 校验，在激活新版 Service Worker 前更新。《60 秒》按 Git 文件标识校验，资源版本变化后需手动重新缓存，避免自动下载大文件。

## 结构

```
.
├── index.html                    # 游戏厅主页面
├── classic.html                  # 经典目录页
├── sw.js                         # 本地安装、缓存读取与版本更新
├── cache-manifest.js             # 自动生成的静态资源清单
├── assets/                       # 客户端样式、目录数据与交互、账号界面、原创封面
│   ├── steam.css                 #   游戏厅布局、响应式样式与弹窗
│   ├── steam.js                  #   14 款作品数据、路由、安装 / 运行 / 成就
│   ├── arcade.css / library.js   #   旧版目录页用的样式与筛选
├── arcade.js                     # 账号、邀请码、防沉迷时间窗、游戏页守卫（账号走服务端）
├── arcade-progress.js            # 云存档、账号隔离缓存、离线补传和版本冲突
├── arcade-game.js                # 云档读取后按顺序启动游戏
├── holidays.js                   # 法定节假日 / 调休上班日 / 寒暑假数据
├── server/                       # 统一账号与进度服务（Cloudflare Worker）
│   ├── src/index.js              #   账号 + 按游戏存的进度，Durable Object
│   ├── wrangler.toml
│   └── README.md
├── CNAME                         # 自定义域名 小宇.是.gay
├── .nojekyll                     # 关闭 Jekyll 处理
├── esp32/                        # 用 ESP32 自己当服务器（见 esp32/README.md）
│   ├── main.py                   #   WiFi + HTTP 服务 + 静态文件
│   ├── arcade_core.py            #   账号逻辑（MicroPython / CPython 通用）
│   └── README.md
├── tools/
│   ├── board-sim.py              # 板子模拟器（PC 上跑，路由与板子一致）
│   └── mock-server.py            # 纯接口模拟（不含静态文件）
└── games/
    ├── cloudline/                # 云端航空 · 飞行模拟器，Three.js 与游戏逻辑内嵌于页面
    ├── yuanwang/                 # 远望号，三层九舱的 2D 世代飞船
    ├── ip-please/                # IP, PLEASE（MIT，镜像自 ctnyanya）
    │   ├── index.html
    │   ├── assets.js  en.js  i18n.js  gfx.js  sfx.js
    │   ├── docs.js    data.js  booth.js  events.js  screens.js  main.js
    │   └── LICENSE
    ├── night-survivors/
    │   └── index.html            # 暗夜幸存者（单文件，v2 约 270 KB）
    ├── void-survivors/
    │   └── index.html            # 深空幸存者（单文件，太空割草）
    ├── paper-hero/               # 纸片勇者
    ├── super-kart-8/             # 超级卡丁车 8，资源按相对路径加载
    └── 60-seconds-reatomized/    # 《60 秒！重制版》网页版入口
        └── web/                  # 60 秒网页版（浏览器直接游玩，独立入口）
```

## 两种跑法

| | 账号存哪 | 进度存哪 | 谁提供页面 | 需要常开什么 |
|---|---|---|---|---|
| **GitHub Pages**（小宇.是.gay） | `arcade.ghbqu.dpdns.org` | 同一台服务器 | GitHub | 无（Cloudflare 免费额度） |
| **自己的 ESP32** | 统一云账号才可使用云存档；板子账号仍在 flash | Cloudflare Worker；离线时缓存本机 | 板子 | 板子 + 路由器；云同步需要联网 |

同一份 `index.html` 两边通用：`<meta name="arcade-api" content="https://arcade.ghbqu.dpdns.org">` 决定走哪台后端。ESP32 发站时会把这个 meta 改写成 `same-origin`，前端自动改调板子的 `/api/*`。详见 [esp32/README.md](esp32/README.md)。

> ESP32 方案只能局域网访问。想让公网访客用，必须有公网 IP + 端口映射，或一台常开的设备做隧道 —— 板子自己跑不了 cloudflared/ngrok 这类 Go 二进制。

## 账号与门禁

进游戏要过三道门：**已登录 → 填过邀请码 → 当前在开放时段**，任何一道没过都会弹窗说明原因。

**门禁判定由服务端裁决**：`server/src/index.js` 的 `GET /api/gate` 统一判定登录、邀请码和防沉迷时间窗，
日历数据在 `server/src/calendar.js`（改节假日时它和根目录 `holidays.js` 两处都要改）。
前端 `arcade.js` 只缓存并展示服务端结果（60 秒刷新一次），服务端连不上时才退回本地判定，避免锁死用户。
所以改前端代码绕不过服务端这道门；要真正放行，得让 Worker 点头。
部署时记得 `cd server && npx wrangler deploy`，否则前端调的还是旧版接口。

### 账号

- 注册需要账号名 + 密码，邀请码可选。
- 账号存在统一账号服务器（`server/`，Cloudflare Worker + Durable Object），**浏览器里只留一个令牌**。
  密码用 `PBKDF2-SHA256`（随机盐，12000 轮）存摘要，明文既不落库也不落代码。
- 换设备、换浏览器、清缓存都不影响：同一个账号登回来，进度跟着回来。
- 浏览器 `localStorage` 里只有 `arcade.session.v1`（令牌 + 名字 + 邀请码状态，30 天有效）。

**一个账号，所有游戏通用。** 首页、纸片勇者、农场、暗夜幸存者……用的是同一套登录态，
不用在每个游戏里再注册一遍。

> 旧版浏览器账号（`arcade.accounts.v1`）会在第一次打开时自动搬到服务器，密码不变；
> 搬完后要重新登录一次，登录框会自动把原来的账号名填好。

### 邀请码

邀请码**不在源码里存明文**，`arcade.js` 顶部只有摘要表 `INVITE_DIGESTS`：

- 校验：先把输入去掉所有空白字符，再算 `sha256('arcade-invite-v1|' + 输入)`，与摘要表比对。
- 表里第二条是无 `crypto.subtle`（非 https / 老浏览器）时的兜底算法摘要。
- 界面上的输入框只有一个「请输入邀请码」占位符，不透露任何格式线索。

换邀请码：算出新摘要替换掉表里对应那条。

```js
// 在浏览器控制台里算（需 https 或 localhost）
crypto.subtle.digest('SHA-256', new TextEncoder().encode('arcade-invite-v1|' + 新邀请码))
  .then(b => console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')));
```

> 前端那份摘要只做即时反馈、挡「翻源码直接抄」。真正的判定在服务端
> （`server/src/index.js` 的 `INVITE_DIGESTS`），改邀请码要同时改两处。

### 云存档

其中 13 款网页游戏及星野农庄经典版使用 `https://arcade.ghbqu.dpdns.org` 的
Cloudflare Worker + Durable Object 保存进度，继续使用游戏厅的统一账号。
游戏原始数据保留在 `localStorage`，按账号隔离的离线快照与冲突备份保存在 IndexedDB；
存档后端不再跟随 `?api=` 或遗留的板子地址切换。
《60 秒！重制版》网页版单独保存进度，未接入统一云存档。

- 进入游戏先等待云档读取，再执行游戏代码，避免新建空档抢先覆盖已有进度。
- 原有本机存档在云端无存档时自动导入。之后按账号、游戏与 Worker 地址隔离缓存。
- 写存档后约 1.5 秒上传；断网会保留待上传状态，重新联网或再次打开后补传。
- 多设备写入使用原子版本比较；遇到冲突先持久保存本机备份，再恢复云端。
- 大型快照使用 IndexedDB，避免重复占用 localStorage 导致农庄存档失败。切换账号前必须
  成功保存原账号的离线快照；空间不足时会提示并停止加载，保留原档。游客与名为 Guest 的账号也独立隔离。
- 删掉最后一个存档键也会同步空快照；服务端删除保留版本，阻止离线旧设备复活旧档。
- 游戏退出时先执行游戏自己的存档，再尽力上传。浏览器强制关闭可能中断网络请求，
  未上传的数据仍留在本机，待此浏览器再次打开补传。
- 云档无法访问时允许离线游玩；登录失效会提示回游戏厅重新登录。
- 游客与每个账号的缓存独立；游客进度保留在本机游客缓存，不自动并入登录账号。

| 游戏 | 云端保存内容 / 恢复节点 |
|---|---|
| 暗夜幸存者 | 金币、天赋、角色、成就和最佳纪录；与经典版分开 |
| 暗夜幸存者初代 | 最佳成绩 |
| 深空幸存者 | 升级、角色、图鉴、最佳成绩及原有设置 |
| 余烬守望 | 当前远征、日志、图鉴与原有设置；定时及离开页面时存档 |
| 纸片勇者 | 档案列表、当前档案和每个档案的关卡进度；排除密码及离线会话 |
| 迷渊回响 | 解锁层数和最佳成绩；设备画质、静音保持本机 |
| 星野物语 | 原有完整游戏存档与设置；沿用手动、定时及换日存档 |
| 云端航空 · 飞行模拟器 | 机长档案、机队、航司、技能、涂装、教程及挑战记录（键 `cloudline_save_v2`） |
| 远望号 | 自动和手动存档、跨日推进前记录、时光信箱、家谱与偏好设置（前缀 `ywsim.v5.`） |
| 星野农庄 / 经典版 | 两版完整模拟存档及迁移标记；同一份云快照包含两版，互不覆盖 |
| IP, PLEASE / IPO, PLEASE | 语言与每日结算存档；从下一天继续 |
| 超级卡丁车 8 | 昵称、选车与比赛设置、按赛制区分的赛道纪录、杯赛纪录；杯赛从未完成的那一场重开 |

生存游戏的局外成长、迷宫纪录和剧情的每日结算仍沿用各游戏原有存档节点，
不会把正在进行的战斗或比赛物理状态保存成任意时刻的快照。

新游戏的加载模板如下。游戏代码使用惰性脚本，由 `arcade-game.js` 在云档准备好后依次执行：

```html
<script src="../../arcade-progress.js"
        data-game="new-game" data-keys="new-game.save.v1"></script>
<script type="text/arcade-game" data-src="game.js"></script>
<script src="../../arcade-game.js"></script>
```

动态档案可用 `data-prefix`，敏感键用 `data-exclude` 排除。游戏的 DOM 启动逻辑应检查
`document.readyState`，因为代码执行时 DOM 已经准备好。
开发调试可在云存档脚本显式设置 `data-api="http://127.0.0.1:8787"`。

`ArcadeProgress.ready` 等待初始读取；`saveNow()` 手动上传；`onChange(fn)` 监听同步状态。
冲突覆盖前的本机备份按账号隔离，可用 `ArcadeProgress.backup()` 查看，
确认后调用 `ArcadeProgress.restoreBackup()` 恢复。网络恢复前请保留原浏览器数据。

读取使用 `GET /api/progress?game=starfield-farm`，令牌通过 `Authorization: Bearer …` 传递；
保存使用 `POST /api/progress`，请求体为 `{game, data:{v:1,keys:{…}}, base}`。
单游戏存档上限 8 MiB，按 UTF-8 字节计算；一个账号最多 80 个游戏。
服务端将大型地图存档分成 64 KiB 的数据块，并在同一事务内写入版本与全部数据块；
兼容原有直接保存的旧档。离线状态与版本另存小记录，避免大型缓存写满时丢失待上传标记。
首次升级会将旧 localStorage 账号缓存迁入 IndexedDB，成功后才释放旧副本；不支持 IndexedDB
的浏览器仍使用 localStorage。若已使用过的数据库不可访问，则提示恢复存储后重试，避免误读为空档。

### 防沉迷时间窗

| 日子类型 | 可玩时段 |
|---|---|
| 法定节假日 / 寒暑假 / 周末 | 全天 |
| 上学日（含调休上班日） | `00:00–07:00`、`16:30–24:00` |
| 上学日的周一 / 周五 | 追加 `15:15–16:30` |
| 上学日的周二 | 追加 `15:15–17:30` |

判定优先级：**调休上班日 > 法定节假日 > 寒暑假 > 周末 > 工作日**。显式的调休上班日会盖过寒暑假区间，否则寒假里的「调休」永远不起作用。

规则写在 `arcade.js` 的 `windows()` 里，改那一处就能调。寒暑假区间在 `holidays.js` 的 `vacations`，各地校历不同，按自己学校改。

### 更新节假日

每年 11 月前后国务院会公布下一年安排，把新年度追加到 `holidays.js` 的 `years` 里即可。目前内置 **2026、2027** 两年（来源：国办发明电〔2025〕7号、2026-11-05 通知）。

某一年没有数据时，该年只按周末 / 寒暑假判断，工作日一律算上学日。

### 游戏页守卫

两个游戏的 `index.html` 顶部都注入了：

```html
<script src="../../holidays.js"></script>
<script>window.ARCADE_GUARD = true;</script>
<script src="../../arcade.js"></script>
```

未授权时直接访问游戏 URL 会被弹回 `/?locked=<原因>`，主页据此打开对应弹窗。新增游戏时记得也加上这三行。

## 本地预览

```bash
python3 -m http.server 8899
# 打开 http://127.0.0.1:8899/
```

直接双击 `index.html` 也能打开主页，但两个游戏建议走 http（部分浏览器对 `file://` 有额外限制）。

## 版权与授权

本站原创界面、游戏、插画与代码版权归小宇游戏厅（GHBQU）所有，**保留所有权利**。
未经书面许可，不得复制、镜像、重新部署到其它域名，或修改、改编、再发布——
包括借助 AI 工具进行的修改。详见仓库根目录 [LICENSE](LICENSE)。

第三方内容按各自许可使用：`games/ip-please/` 为 MIT 许可的镜像，见该目录 LICENSE；
《60 秒！重制版》相关权利归原权利人。

门禁判定（登录 / 邀请码 / 防沉迷时间窗）由 `server/` 的 Cloudflare Worker 服务端裁决，
前端只负责展示结果。需要授权请联系 GitHub 账号 GHBQU。

## 收录说明

| # | 游戏 | 类型 | 来源 | 许可 |
|---|------|------|------|------|
| 01 | IP, PLEASE · 请出示你的 IP | 剧情 / 模拟 / 像素 | [ctnyanya](https://github.com/ip-please/ip-please.github.io) | MIT |
| 02 | 暗夜幸存者 · Night Survivors | 生存 / Roguelite | wyc & DeepSeek | — |
| 04 | 超级卡丁车 8 · Super Kart 8 | 竞速 / 3D / 联机 | 本仓库 | 原创程序化生成 |

`IP, PLEASE` 为原仓库的静态镜像，仅保留运行时所需文件（去掉了 `media/`、`tools/` 与文档），并在页面左上角加了一个返回游戏厅的入口。当前同步到上游 `8a591a73`（2026-11-13，标题页与片尾加了传送门：续作、GitHub、B 站），游戏代码未做任何改动。原始版权与 MIT 许可见 `games/ip-please/LICENSE`。

## 新增游戏

1. 在 `games/` 下建目录，并准备相对路径可访问的 `index.html`。
2. 为游戏添加一张 16∶9 的自包含插画封面。
3. 在 `assets/steam.js` 和 `classic.html` 的目录中添加名称、描述、类型、分类、平台和搜索关键词。
4. 网页游戏沿用原有账号门禁。
5. 运行 `npm test` 和 `npm run build`，将源码与 `docs/`、`dist/` 发布文件一起提交；合并到 `main` 会触发 Pages 部署。

## 部署

分两块，互相独立：

**页面（GitHub Pages）**：分支 `main`，目录选 **`/docs`**（与当前线上设置一致）。

**站点来源锁**：`site-lock.js` 在每个页面最先加载，只在官方域名下运行：
`xn--29s3l.xn--0iv.gay`（小宇.是.gay）、`ghbqu.github.io`、`localhost` / `127.0.0.1`（本地预览）。
非官方域名会显示提示并停止账号/门禁/客户端脚本；服务端 `/api/gate` 同时校验 `Origin` 头，
搬站后连接口都调不通。要加域名就改 `site-lock.js` 的 `ALLOWED` 和
`server/src/index.js` 的 `ALLOWED_ORIGINS`（或设 `env.ALLOWED_ORIGINS`）。

**发布混淆版前端**：源码保持可读便于维护，发布时生成完整可部署的 `dist/`：
```bash
npm i -D terser javascript-obfuscator   # 首次
node tools/add-site-lock.js             # 确保所有页面已加 site-lock.js（幂等）
npm run build                         # 复制整站 + 混淆核心脚本 -> dist/ 和 docs/
```
GitHub Pages 保持 `main` 分支的 `/docs`；`dist/` 可用于独立部署。两份产物由同一次构建生成。
混淆只是提高搬站者改代码的成本，不是安全防护；真正生效的是服务端门禁和 Origin 白名单。

**账号与进度（Cloudflare Worker）**：源码在 `server/`，见 [server/README.md](server/README.md)。

```bash
cd server
npx wrangler deploy        # 部署到 arcade.ghbqu.dpdns.org
```

改完 `server/src/index.js` 记得重新 `deploy`，否则前端调的还是旧版本。

## 许可证

本项目采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 许可协议（SPDX: `LicenseRef-MITNC-1.0`）。

