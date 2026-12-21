# 包内依据与网页实现对照

本表针对 `original/app.bin`，输入 SHA-256 见[资源清单](../assets/MANIFEST.md)。范围是单机经典模式的可玩原型。**一致**仅指该行列明的字段、分支或素材来源。**[推断]** 表示无法从包内静态记录唯一确定的执行细节。**网页补充**表示浏览器专用的操作或提示。实测结果及复现种子见[工作记录](REPORT.md)。

## 如何核对出处

- 图名和 `#数字` 分别表示画布名和节点 PathID。按图名查 [graphs.json](../data/graphs.json) 的 `source`、`id` 与 `nodes`，原条目位于包内 `assets/bin/Data/<source>`。画布的 `id` 与单个节点的 PathID 分开记录。`links` 每行依次是输出端口、目标 PathID、输入端口。解析后的字段见 [events.json](../data/events.json) 同名节点。可用 `python3 scripts/graph.py RescueTime RebuildEnd EndingDirector` 追踪连接。
- 变量按原名查 [variables.json](../data/variables.json)，每项保留来源、PathID、字段偏移和两份序列化值。`value` 为网页初值，配置图可在开局重设它。难度、生成列表、物品、速度、目标与地点见 [gameplay.json](../data/gameplay.json)。
- [metadata.json](../data/metadata.json) 给出 `Managed/Metadata/global-metadata.dat` 和 `lib/arm64-v8a/libil2cpp.so` 的哈希、元数据版本 31、ARM64 注册表位置与计数。核对范围为 `Assembly-CSharp-firstpass.dll` 和 `Assembly-CSharp.dll`，见 [types.json](../data/types.json)、[enums.json](../data/enums.json)、[constants.json](../data/constants.json)。静态读取未运行包内原生程序。

## 结局与条件

| 判定 | 包内出处及条件 | 网页的处理和边界 |
|---|---|---|
| 军方营救 | `RescueTime`（`a53250c28c5fe284abc2bbc09da7b0eb`）#44 的 Yes 到 #34，#49 输入 3。No 走 #93 → #57 → #53，再次排期 9 天。 | 一致。进入真正的营救事件并肯定才写 `CurrentEndingIndex=3`。拒绝不写索引。 |
| 双胞胎重建 | `RebuildEnd`（`2b036849fc7bf9942ba1f599e0fa1c02`）#82 的 Yes 到 #94，#73 输入 4。No 走 #66 → #4 → #100，延后 9 天。 | 一致。答应时写 `CurrentEndingIndex=4`，拒绝后有机会再来。 |
| 两条胜利的分流 | `EndingDirector`（`1ce576b0afcd26c4b8cacd226da7279e`）#67 → #47 的值表为 1–6。值 3 和 4 分别进 #29 与 #41。`SetProperEndgame`（`151281d8102756e459222f08fd50131e`）#643 的 won 为真，#310、#329、#291 之后走各自分支。军方经过 #274、#623、#504、#166，重建经过 #384、#503、#139、#234、#358。 | 一致。`Game.next` 在当天事件报告后执行分流图，按两项函数参数判别胜利，显示对应结局图和包内文案。其余四个索引对应的主线未实现。 |
| 无人留守被赶走 | `Function_ExpeditionAbsenceBehavior`（`2e4ade6fe5294c84ab10c2d3f661ad99`）#104、#15、#16、#33、#50 统计留守者。无人时 #20、#41、#23、#101 使用 `AbsenceTroubleStartChance` 和 `AbsenceTroubleChanceIncrease`（均为 20）及离开天数判定。#99、#8、#61 检查挂锁。保护走 #52，失守走 #102。`CharacterReturned` #282 → #347 → #162，`Function_ExecuteEndingAbsence` #33 → #61，最终 #72 失败。 | 一致。返程判定时无人留守且风险命中，有完好的留舱挂锁时消耗它，否则设置 `IsAbsence` 并执行失败图。#61 在五个图案间等权选择。角色自身未能归来的分支另计。 |
| 家长均无法照料 | `Function_EndgameConditionCheck`（`sharedassets5.assets`，画布 686）父亲 #2233、#1655、#1661 → #2454，母亲 #2586、#2097、#1868 → #2029。两组条件由 #1437 合并，经 #2601、#2239、#2252 和 #2259 → #1756 → #2266 结束。 | 一致。两位家长各自未入局、死亡或 Gone 时可结算，孩子活着也会触发。正常外出不等于 Gone。缺水只是进入该路径的原因之一。 |
| 掠夺者 | `EndgameDirector` #18、#49、#50、#54 检查末期倒计时并安排 `InvasionAssault`。后者 #729 的四个物品端口和未选择端口分开，未选择进入 #770。失守路径含 #214、#485、#775 → #265。另有 `FakeRescueTime` #5 的假营救分支，#134 的 45% 端口经 #245、#284 走到 #146。 | 一致。只有执行到失败节点才结算，选择放弃并非每次都会失败。两种受袭失败在本机记录中合并为一类。未实现宠物出面保护的分支。 |
| 单次拾荒成败 | `ScavengeEvent` #38 将 `WasScavengeFailed` 送到 #14。真值走 #17，假值走 #10，分别指定失败和成功标题。 | 标题分流一致。**[推断]** 根据家长条件和撤离区域定义，计时结束时只统计已入舱者及舱门范围内的操控角色。无成人入舱判失败，有成人则核灾难继续生存。单次拾荒按 `Menu/Main/menu_game_scavenge_descr` 英文说明直接结算。 |

## 开局与收集

| 项目 | 依据 | 实现与差异 |
|---|---|---|
| 三档计时 | `sharedassets37.assets` 的 GameSetup 728，主体相对偏移 1048、1152、1256 及各自后 4 字节。DifficultyLevel 723、725、724。 | 一致。探索 20 / 10 / 0 秒，正式拾荒均为 60 秒。探索中可以移动，网页允许按空格提前开始。 |
| 速度与手位 | 同文件 ThirdPersonController 1256、1247 主体偏移 40、52。`level2` 的 HandsController 3268 偏移 0。 | 一致。Ted、Dolores 正式速度参数为 7.15、7.2，探索均为 4。手位容量为 4。**[推断]** 网页直接按秒积分，未模拟原角色加速度。 |
| 物品与人物 | GameSetup 728 偏移 192、616 两张表各 35 条。从预制件、ScavengeItemController 到 ScavengeItem 的对应 ID 见 `gameplay.items`，末尾前 28 字节为手位消耗。例如 Son 为 `7f51ed664de42924a9730b16f7c7c0c4` 的 #1。 | 一致。列表含食物和水各 8 份。去掉当前操控者，房屋内 34 个可拾取对象。Ted、女儿、手提箱各 3 格，Dolores、儿子、Axe、FirstAid、Rifle 各 2 格，其余各 1 格。 |
| 房屋和寻路 | `level2`、`sharedassets2.assets`，见 [house.json](../data/house.json) 与 [navigation.json](../data/navigation.json)。可辨认 8 个房间、14 处门槛网格、113 个生成点（含起点）、136 个盒碰撞体。 | **[推断]** 原主角起点和舱门作为坐标锚点。按物品模板和间距打分放置。取 34 个固定障碍和房间矩形做碰撞，0.2 单位网格寻路加视线裁剪。拾取半径 1.52、舱门半径 1.58，依据为顶视图中的人物与标记大小。放回原生成点，不模拟可推动家具、破坏、跌倒和刚体。 |
| 避难所开局分支 | `ConfigurationEvent` #141 → #5，存活模式 #13 → #22。`Function_ConfigAddPeopleToShelter` #30 → #232、#55、#283。`Function_ConfigAddItemsToShelter` #174 → #53 或 #188。 | 一致。核灾难带入已存物品，#161、#210 在简单档各加 2 份食物和水，#39、#237 在中等档各加 1 份，困难不固定追加。还执行 `Function_IntroductionAddExtraItems`，有手提箱时再执行 `Function_IntroductionAddSuitcaseItems`。 |
| 存活初始范围 | `Menu/Main/Difficulty/{Easy,Medium,Hard}/{FamilyMembers,FoodSupply,WaterSupply}` 及上述人员、物资图。#158、#90、#118 指定随机物品数的两个端点。 | 界面范围一致。家人 4 / 2–4 / 2 人，食物和水各 6–8 / 4–6 / 2–3 份。**[推断]** 整数随机节点上界按不含端点处理，依据为菜单中 6–8 对应节点参数 6、9。装备抽取次数为 10–12 / 6–8 / 3–4，按可用列表无放回选取。 |
| 首日日报 | `Function_IntroductionPrintSurvivorsAssessment` #309 按人数分支，#86 指向 `dad_son_mom` 组合。`Function_IntroductionPrintStockAssessment` #25、#132、#49、#122 对应食物 ≤3、水 ≤4、低库存 ≤8、高库存 ≥15。 | 一致。读取图中的人物组合、物资判断和原文键，按返回顺序排列日报。 |

## 日记、行动与状态

| 项目 | 依据 | 实现与差异 |
|---|---|---|
| 物资分配 | `constants.json` 类型索引 6162，`RG.SecondsRemaster.Survival.SecondsRationingManager.SERVING_SIZE` 为 0.25。 | 一致。每位在家者每天可领一份汤和一份水，每份从库存扣 ¼。**[推断]** 分配、物品选择和外出装备先共享预留量，日终统一执行，以免重复使用。急救包可以治疗，在本实现中使用后损坏。 |
| 口渴 | `ThirstDeathTimeoutMax` 为 5（`e1bc069da8b43934194a626cb6886b77` 的 #1，偏移 56）。`Function_UpdateThirst` #33 递减、#47 重设。`Function_CheckVitals` #235 → #5 判断小于 1，#120 → #2、#6 加 Dead 与 DeadThirsty。 | 一致。普通留守角色连续五次日结未获得水会死亡，喝水可重设倒计时。特殊状态按图中例外处理。 |
| 其他需求 | `Function_ConfigInitializeCharacterNeedLevels`、`Function_ConfigSetDifficultyValues`、`NeedsDirector` 以及 `Function_UpdateHunger`、`UpdateEnergy`、`UpdateFatigue`、`UpdateSanity`、`UpdateHealth` 和 `Function_CheckVitals`。 | **[推断]** 读取每人的阈值并按图更新。网页以每人的计数器切换全局值。进食恢复、健康下降叠加、疾病、受伤和精神异常的计时及展示采用 `HungerIncreaseMed`、`SickHealthDropMin/Max`、`HurtHealthDropMin/Max` 等参数近似。 |
| 主线排期 | `Function_ConfigScheduleStorylines` #36、#38 的 `StorylineStartMin/Max` 为 7 和 15，输入 #24 的 `RescueRadio` 和 #20 的 `RebuildCall`。 | 初始参数一致。**[推断]** 相对第 1 天计算延迟，排期区间包含两端，冲突时顺延。#27 的猫故事未开启。 |
| 营救与重建任务 | `RescueRadio` #24 使用收音机后进 #124，三条等权路线通往 `RescueMission11/21/31`。其后有 `12/22/32/Harmonica` 分支。`RescueMission13` #60 选代表，#13 可引入假营救，#142 排真正营救。`RebuildCall` #169 以各 25% 安排 Meet、Rescue1、Rescue2 或 Sharing，接续 Place、Location 或 Heal，再到 Fun、Roach 或 School。 | 分支端口与权重一致。读取各事件自己的要求、消耗、目标更新和重排节点。两条线可同时推进，答应任一真实最终事件即结束。 |
| 事件调度与解释 | `graphs.json` 收入 205 张图，`events.json` 有 149 张解码图，清单由 `scripts/gameplay.py` 维护。`DeckDirector`、`Function_ConfigScheduleEvents` 提供调度线索。 | **[推断]** 先取到期事件，每天最多一项。没有到期安排时，从第 2 天起有 16% 留空，其余从筛过库存与角色条件的日常牌堆抽取。该比例为网页节奏选择。使用 xorshift32 保存随机状态，无法重放原生随机序列。 |
| 选择与反馈 | `OnPrepare`、`OnAction`、`OnReport` 以及 `DisplayYesNo`、`SRDisplayChooseItem`、`DisplayChooseCharacterV2` 和相应结果端口。 | 按源图连接处理 22 个主线、36 个常规、6 个特殊抉择。**[推断]** 以留守角色、可用整件物品及预留状态过滤按钮。无有效选择时可拒绝。部分关系、演出、成就、统计和额外故事的函数未执行，未涵盖每张图的全部组合。 |
| 外出和归来 | `level5` 的 RemasterItemsSlotsController 2636，偏移 0 为 4，76 指向 Suitcase，140 指向 Special。各 ExpeditionEvent 引用 `ExpeditionTimeMin/Max`。`OnEvaluateCharacterReturn` #28、#51、#4、#48、#8、#45、#33、#49。`Function_ExpeditionEvaluateCharacterReturn` #13 → #40 → #69 → #39 对比随机值与精力、健康、理智的平均值加奖励。 | 四个装备槽和归来计算节点一致。**[推断]** 先准备一天，次日派一人，普通装备一件，有手提箱共四格。外出 4–7 天，空舱时自动前进到归来日。出发资格按可用角色、疲劳、病伤与当日安排判断。 |
| 目的地与文案 | `sharedassets5.assets` 的 DefaultDestinations 698，偏移 52 的数目为 36。第 24 条（608）要求 Daughter 与 Special，最后一条标记为教程。类型 6136 的重新激活阈值常量为 2。`gameplay.destinations` 列出 35 条记录和各自的 ExpeditionEvent，例如 `ExpeditionBackyard` #6、#9、#34 将描述、历史和地点函数传入 #10。 | 要求、文本键和历史端口一致。**[推断]** 出发时按可选地点等权抽取，普通角色访问 34 个地点，特殊女儿走专属地点。剩余不多于 2 个时重新开放锁定地点。原生方法没有提供可读的抽取顺序。 |
| 携带品效果与损坏 | `CharacterReturned` #320 调用 `MarkItemsToDestroyOnExpedition`，后者 #20、#16、#27 按 `ExpeditionInventoryDamageChance` 比较。#120、#149、#390 运行目的地、装备回报及损坏。`Function_ExpeditionItems` #28、#115、#118、#124、#44、#32、#35 各接一张效果图。`Function_ExpeditionBreakItems` #44 及 `Function_ExpeditionPrintDamagedItems` #64 按物品分流。 | 源图执行次序与判损参数一致。**[推断]** 只记录完好、损坏、丢失三个结果。出行装备图标、奖励品候选和原生耐久值细节有所简化。 |
| 归来后的伤病 | `CharacterReturned` #328 → #34 → #79。`Function_ExpeditionTryToScheduleInjury` #90、#96 排除已出现过受伤事件或带急救包的情况。#92 按难度分流，中等 #55 为 25%，困难 #16 为 50%，简单跳过。#84 按家人转到 #71、#18、#47。 | 资格、端口与概率一致。可安排 `ExpeditionInjury2/3/4`。**[推断]** 事件一经展示便视为已发生，重叠安排采用公共队列。 |

## 画面、文本与离线运行

| 范围 | 原包证据 | 网页实现 |
|---|---|---|
| 美术与音频 | [assets.json](../data/assets.json) 和 [MANIFEST.md](../assets/MANIFEST.md) 逐文件列名、来源、规格与 ID。PNG 来自 Unity 图集、纹理或原始场景和动作，WAV 来自包内 FMOD Bank。 | 来源一致。1,779 张高分辨率图集切片、583 张贴图、3 张离线渲染图、184 段 WAV、5 个字体文件、4 份许可。网页仅播放所用音轨和部分事件音效，混音、循环、音量与同时播放上限为网页设置。 |
| 主菜单与避难所 | [scenes.json](../data/scenes.json) 的 `level37`、`level5`、四个角色预制件及槽位，见 [layout.json](../data/layout.json)。 | **[推断]** 以提取的锚点、比例和层级组合街道、路牌、电视、家庭和物资。按 16∶9 重排按钮、日记和中文行距。状态表情、头发、病伤叠层与页签切换近似。 |
| 住宅与人物动作 | `Scenes/House.png` 由 `level2` 的 468 个网格部件与原材质贴图渲染。`Scenes/Dad.png` 和 `Scenes/Mom.png` 使用原始蒙皮网格及动作片段，见 [motion.json](../data/motion.json) 和资源清单。 | **[推断]** 取正交顶视图，人物待机、跑动、抓取、放下各八个方向。拾取物用原 Common 图标。光照、投影与播放采样经过离线转换。未使用重绘或占位美术。 |
| 本地化和字体 | [localization.json](../data/localization.json) 取自 `4db426765f02f43e9bae62db03747a31` 的 I2Languages #1，共 3,447 键、12 种语言。中文 TMP 图集在 `a9c7442ed169c467e9235a1a626a24fb`，#3 和 #2。 | 事件原文键与物品名来源一致，运行时采用简体中文。**[推断]** TMP 距离场按 50% 边界转字形，部分富文本格式简化。缺少的字符由浏览器字体回退。`e3265ab4bf004d28a9537516768c1c75` 的空尺寸 `Font Texture` 未导出，见报告。 |
| 操作与存储 | 键盘、鼠标、窗口和文件访问由浏览器提供。 | **网页补充**。操作说明、提示、结局分类、统计、暂停、全屏、静音和本机续玩由网页提供。只保存一个进行中的游戏，最多保留 100 条结局。浏览器禁用文件页存储或改变文件路径时不保证跨次续玩。无账号、联网、同步、云存档或平台成就。 |
| 范围外的内容 | `EndingDirector` 的其他索引、猫狗事件、挑战模式和各类元进度。 | 不提供这些玩法的入口。资源清单中存在这些文件不表示相关玩法已经实现。 |

## 代码与复核

[事件解释器](../src/events.mjs) 解析值、条件和控制端口。[游戏状态](../src/game.mjs) 管理日程、库存、角色与结算。[住宅](../src/house.mjs) 处理寻路、手位和计时。[主模块](../src/main.mjs) 连接可视界面、键鼠输入与存档。离线入口内联同一份模块代码，`src/tables.js` 是运行所需 JSON 的快照。用 `python3 scripts/offline.py --check` 比较快照和源文件。
