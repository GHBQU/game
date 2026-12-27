/* 世代船 · 居民与家谱
 * Plain script, deterministic across save/load. The only persistent state is s.
 * A ship day is 1,440 minutes and a year 365 days, with 08:00 as the origin.
 */
(function (global) {
  'use strict';

  const rooms = Object.freeze({
    hab: '生活舱',
    farm: '生态农场',
    bridge: '舰桥',
    med: '医疗舱',
    mess: '餐厅',
    lounge: '观景厅',
    power: '聚变舱',
    shop: '工坊',
    water: '循环舱',
  });
  const jobs = Object.freeze({
    hab: '生活管理员',
    farm: '生态农艺师',
    bridge: '领航员',
    med: '医师',
    mess: '厨师',
    lounge: '教师',
    power: '动力工程师',
    shop: '机械师',
    water: '环控工程师',
  });
  const skills = Object.freeze({
    hab: '生活照护',
    farm: '作物栽培',
    bridge: '星际导航',
    med: '医疗护理',
    mess: '膳食烹饪',
    lounge: '知识传授',
    power: '能源管理',
    shop: '机械维修',
    water: '环境控制',
  });
  const shifts = Object.freeze(['早班', '中班', '夜班']);
  const roomIDs = Object.keys(rooms);
  const needs = ['mood', 'health', 'energy', 'hunger', 'social'];
  const phase = ['构想', '尝试', '打磨', '收尾', '实现'];
  const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
  const round = (v) => Math.round(v * 1000) / 1000;
  const bounded = (v) => round(clamp(v));
  const dayOf = (m) => Math.floor((m + 480) / 1440);
  const minuteOf = (m) => (m + 480) % 1440;
  const midnight = (day) => day * 1440 - 480;
  const pad = (n) => String(n).padStart(2, '0');
  const hhmm = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const works = (p) => p && p.deadAt == null && p.age >= 18 && p.age < 68;
  const alive = (p) => p && p.deadAt == null;
  const validRoom = (id) => roomIDs.includes(id);
  const result = (ok, message, events = []) => ({ ok, message, events });
  const missing = () => result(false, '这位居民已不在船上。');
  function seedFrom(seed) {
    if (Number.isFinite(seed)) return seed >>> 0;
    let v = 2166136261;
    for (const c of String(seed ?? 'ark-01')) v = Math.imul(v ^ c.codePointAt(0), 16777619);
    return v >>> 0;
  }
  function rand(s) {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
    return s.rng / 4294967296;
  }
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
  const int = (s, lo, hi) => lo + Math.floor(rand(s) * (hi + 1 - lo));
  function mix(a, b, c = 0) {
    // Stable details (duty, personal thoughts) must not consume the simulation RNG.
    let h = Math.imul(a + 27, 0x9e3779b1) ^ Math.imul(b + 53, 0x85ebca6b) ^ Math.imul(c + 17, 0x27d4eb2f);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function environment(s, raw = {}) {
    raw = raw || {};
    const env = {};
    for (const key of ['food', 'water', 'air', 'power', 'medical', 'comfort']) {
      env[key] = Number.isFinite(raw[key]) ? clamp(raw[key], 0, 1) : 1;
    }
    if (Number.isFinite(raw.capacity)) s.capacity = clamp(Math.floor(raw.capacity), 1, 256);
    env.capacity = s.capacity;
    env.safe = Math.min(env.food, env.water, env.air, env.power);
    // Hourly loss during sustained outages. Normal meter fluctuations are benign.
    env.exposure =
      Math.max(0, 0.66 - env.air) ** 2 * 16 +
      Math.max(0, 0.5 - env.water) ** 2 * 5.3 +
      Math.max(0, 0.33 - env.power) ** 2 * 2.8;
    env.load = Math.max(0, 0.94 - env.comfort) * 15 + Math.max(0, 0.8 - env.safe) * 28;
    // Routine care can relieve strain. It cannot substitute for missing air,
    // drinking water or rations during a prolonged shipwide outage.
    env.clinical = env.medical * Math.min(1, env.air / 0.6, env.water / 0.45, env.power / 0.3, env.food / 0.5);
    env.nutrition = Math.max(0, 0.55 - env.food) / 0.55;
    return env;
  }

  // Name, sex, age, assignment, shift, aptitudes, secondary skill, life story,
  // personal project title, four concrete milestones, achievement and private thought.
  const starters = [
    [
      '林澜',
      'F',
      29,
      'farm',
      0,
      '细心 / 念旧',
      'water',
      '父亲把祖母留下的三枚梨核缝进旧工装。只有一枚发了芽。林澜照看它七年了。',
      '让祖母的梨树开花',
      '翻找祖母的果园笔记|给新生的短枝挂上编号|在观察窗前等一轮晨光|把第一朵梨花画给父亲',
      '第一朵梨花只开了三天，花的影子留在了全船的餐盘上。',
      '十七号枝条的芽鳞松了。这一次，会是花芽吗？',
    ],
    [
      '季航',
      'M',
      31,
      'bridge',
      0,
      '沉着 / 浪漫',
      'lounge',
      '出生那天，舰桥恰好调整航向。父母给他取的名字，后来也成了他的工作。',
      '为孩子们做一张会动的星图',
      '挑出窗外能看见的亮星|标出五百年前的星位|拼接一整年的观测记录|请孩子们试着找北极星',
      '演示结束了，孩子们还在地板上找几百年前的北斗。',
      '孩子问我，星座的线是谁画上去的。',
    ],
    [
      '陈默',
      'M',
      42,
      'shop',
      0,
      '手巧 / 寡言',
      'power',
      '女儿第一次画他时，画了六只手，每只手里都有工具。那张画一直贴在车床背面。',
      '修好女儿小时候的八音盒',
      '在废料盒里找旧发条|锉平弯掉的齿尖|按记忆调回原来的音高|把钥匙放进礼物盒',
      '女儿转了两圈钥匙，说原来自己一直记得这段声音。',
      '或许她已经大得不需要玩具了。但我还是想把它修好。',
    ],
    [
      '程遥',
      'F',
      39,
      'med',
      0,
      '果断 / 体贴',
      'hab',
      '她记得每位船员打针时会看向哪里。除了体检表，她还保留了一本身高簿。',
      '给每个孩子留下一页成长年表',
      '借来最早的育儿日记|补齐遗漏的身高记录|请家人写一段寄语|把年表装订在一起',
      '孩子们挤在医务台前，用铅笔把今天的身高添了上去。',
      '小禾又长高了一厘米，该把检查台的脚踏向下调一格。',
    ],
    [
      '白朔',
      'M',
      34,
      'power',
      0,
      '沉着 / 爱乐',
      'shop',
      '他能从地板的震动辨认设备工况。听惯了低鸣，到了安静的地方反倒睡不着。',
      '给女儿做一盏会呼吸的夜灯',
      '找一只退役的仪表盘|给灯罩磨出柔和的边缘|试出不刺眼的亮度|把灯装到小床边',
      '灯亮起来的时候，白桃说舱里多了一颗会睡觉的星星。',
      '桃桃怕熄灯。能不能让星星在她的床边停一会儿？',
    ],
    [
      '叶筝',
      'F',
      26,
      'water',
      0,
      '好奇 / 敏锐',
      'farm',
      '从没在地面生活过。她爱听雨，却只在家中留存的录音里听过。',
      '还原一场屋檐下的雨',
      '整理家里的旧录音|从管道里采集不同水声|用空罐试出屋檐的回响|请老人分辨哪里的雨最像',
      '观景厅里响起雨声。一位老人说，差一点就闻到了泥土。',
      '雨停以后，地面真的会有一种特殊的气味吗？',
    ],
    [
      '杜安',
      'M',
      51,
      'mess',
      0,
      '开朗 / 节俭',
      'farm',
      '曾随母亲抄下整整一本菜谱。现在多半配料已难凑齐，他总有新的替代办法。',
      '把失传的节日汤端上桌',
      '辨认菜谱上洇开的两行字|去农场看看当季香草|请晚班的人尝一小碗|为三班人各留一锅',
      '餐厅里没人说话，直到最后一勺热汤被分完。',
      '今天的汤，得给下夜班的人多留一碗。',
    ],
    [
      '乔宁',
      'F',
      44,
      'lounge',
      0,
      '耐心 / 健谈',
      'bridge',
      '她教的第一届学生已经轮值舰桥。每学年开始，她都会收一封寄给未来的信。',
      '办一次跨越三代的班会',
      '补全第一届学生的名册|找出旧课桌上的刻痕|邀请退休船员重上讲台|拆开写给今天的信',
      '第一届学生念到自己的旧信，笑了很久，又拿起一张新纸。',
      '下一堂课，让孩子们来出题吧。',
    ],
    [
      '顾原',
      'M',
      22,
      'hab',
      0,
      '勤快 / 怕冷',
      'shop',
      '刚接管生活舱的公共物品。他给每样失物编号，已经帮七个人找回了东西。',
      '帮一副旧手套找到主人',
      '拍下磨损的指尖|查看缝线上的旧舱号|挨个问问退休船员|给手套缝回散开的线头',
      '主人认出了缝在腕口的小鲸鱼。那是她母亲当年的针脚。',
      '一只手套的拇指磨得厉害。以前的主人做什么工作呢？',
    ],
    [
      '罗珊',
      'F',
      33,
      'farm',
      1,
      '果断 / 爱鸟',
      'mess',
      '她与儿子用废纸折鸟。如今农场门口飞着一小群，从灰色到嫩绿。',
      '在叶片上方挂一群候鸟',
      '翻阅旧大陆的迁徙图|折出三种飞行姿态|给纸鸟标注迁徙月份|请小禾选一个起点',
      '门一开，气流掠过纸鸟，像是整群都要出发了。',
      '小禾问鸟为什么知道回家。我让他再想一天。',
    ],
    [
      '沈川',
      'M',
      36,
      'shop',
      1,
      '手巧 / 细心',
      'hab',
      '从拆装父亲的机械表开始学修理。表修好了，他却再没从工坊离开。',
      '教会儿子读旧式机械表',
      '清理表盘上的划痕|把一小时分成六十格|做一副能拆开的纸指针|让小禾亲手调准时间',
      '小禾站在工坊门口，看了整整一分钟的秒针。',
      '电子钟跳过去的那一秒，在表盘上是走过去的。',
    ],
    [
      '方岚',
      'F',
      47,
      'bridge',
      1,
      '沉着 / 好胜',
      'power',
      '看过上千次目标星的图像，最喜欢的仍是第一次接班时那张满是噪点的黑白照片。',
      '为舰桥留下一册航向手记',
      '复写第一次接班的记录|请早班校对星名|标出几次关键转向|留一页给未来的领航员',
      '最后一页还是空的。她在页脚写下，也欢迎画一幅画。',
      '再过一代人，这颗星就不只是屏幕上的一个亮点了。',
    ],
    [
      '江屿',
      'M',
      27,
      'water',
      1,
      '开朗 / 好奇',
      'med',
      '小时候住在最靠近管路的铺位。他相信船上的水去过所有地方。',
      '画出一滴水的一天',
      '从早班第一杯水画起|沿着回水管核对舱号|给农场的支路上色|把图贴在取水口旁',
      '有人在取水口的图上添了一行字，明天见。',
      '早晨喝下的这一口，前几天可能还在梨树上。',
    ],
    [
      '韩迦',
      'F',
      23,
      'mess',
      1,
      '机灵 / 开朗',
      'lounge',
      '在学校的烹饪课上发现自己爱听锅底的响声。她把第一把勺子挂在柜门内侧。',
      '开一家只营业一晚的小食铺',
      '设计三种一口点心|征集晚班的口味|用废纸做一张价目表|以一句笑话换一份点心',
      '那一晚谁也没花钱。整间餐厅都在交换听过的笑话。',
      '如果点心捏成星星的样子，肯定能先清盘。',
    ],
    [
      '温恺',
      'M',
      39,
      'power',
      1,
      '谨慎 / 专注',
      'bridge',
      '他收藏着退役的仪表指针，年份都写在背面。最旧的一枚还能追溯到祖父当班的年代。',
      '给退役仪表做一面陈列墙',
      '按服役年份排好指针|补录每台设备的旧编号|寻找签过名的检修员|给最后一排留下空位',
      '孩子们猜错了每枚指针的用途，却猜中了最老的那一枚。',
      '这枚针，比曾经盯着它的人活得还要久。',
    ],
    [
      '许言',
      'F',
      22,
      'med',
      1,
      '体贴 / 敏锐',
      'lounge',
      '刚独立接班不久。孩子们认识她，因为每张体检单的背面都有一只小动物。',
      '画一本不让孩子害怕的体检书',
      '让孩子选出故事的主角|给听诊器画两只耳朵|把体检台画成一艘小艇|请第一个读者签名',
      '拿到书的孩子抱着它，在候诊椅上多坐了十分钟。',
      '下一只画什么？孩子们已经看腻那条小鱼了。',
    ],
    [
      '贺青',
      'M',
      55,
      'bridge',
      2,
      '耐心 / 念旧',
      'lounge',
      '数十年的夜班让他熟悉所有仪器的暗光。他至今记得带他第一次交班的那个人。',
      '录下最后一代手动领航课',
      '整理旧航图的图例|录制一次完整的交班|请年轻领航员追问细节|把录音送进公共档案',
      '回放里还收进了一声哈欠。他决定不剪掉它。',
      '有些交班的习惯，手册里从来没写过。',
    ],
    [
      '李夏',
      'F',
      37,
      'power',
      2,
      '坚韧 / 手巧',
      'shop',
      '她和伴侣上不同的班。两人把想跟对方说的话夹在女儿的图画中间。',
      '拼出三个人都在场的相册',
      '借出公共相机|留一张早班下工的照片|留一张夜班开工的照片|请白桃把两张照片拼起来',
      '白桃把自己画在了两张照片的接缝里，两只手各牵一边。',
      '今天交班早两分钟的话，还能赶上桃桃刷牙。',
    ],
    [
      '赵淮',
      'M',
      46,
      'water',
      2,
      '可靠 / 寡言',
      'farm',
      '在旧地球图册中，他总先翻到有云的那几页。扉页夹着女儿辈学生送的画。',
      '做一本翻动就会下雨的画册',
      '画出第一小片云|试着让云影慢慢变浓|添上远处的屋檐|把最后一页留给彩虹',
      '翻得快一点，雨就落得急。孩子们试了很多遍。',
      '今天看到的冷凝水，像那本图册里的积雨云。',
    ],
    [
      '苏棠',
      'F',
      53,
      'med',
      2,
      '温和 / 细心',
      'hab',
      '她保留着许多新生儿的小小脚印。现在其中几个人已经和她一起坐在交班会上。',
      '把第一枚脚印还给长大的人',
      '给旧纸张贴上护角|按出生年份分好信封|请同事帮忙核对名字|趁交班前亲手交给他们',
      '有人把脚印和现在的手掌比了比，终于相信自己也曾那么小。',
      '一双脚长成能走遍飞船的样子，要多久呢？',
    ],
    [
      '林砚',
      'M',
      73,
      'lounge',
      0,
      '博闻 / 念旧',
      'bridge',
      '退休前负责导航。年轻时他把母亲讲的果园画了三遍，直到女儿出生才觉得像了。',
      '给女儿画出祖母的果园',
      '翻出母亲从前写的信|凭记忆定下小路的方向|把第三株梨树挪近一点|在画背签下三代人的名字',
      '画上的小路通向一扇舱门。女儿看见时，轻轻笑了。',
      '那条小路是朝东还是朝西？母亲说起过。',
    ],
    [
      '陈乐',
      'F',
      14,
      'lounge',
      0,
      '好奇 / 直率',
      'shop',
      '上课喜欢坐在窗边。放学以后，她常绕路经过父亲的工坊，假装只是路过。',
      '独立完成第一件机械作品',
      '在课本背面画设计图|请父亲检查尺寸|给模型装上能转动的轮子|在展示课上演示它',
      '演示时一只轮子掉了。她当场安回去，赢得了第二轮掌声。',
      '下一次，我想让爸爸站在旁边看我做。',
    ],
    [
      '沈小禾',
      'M',
      8,
      'lounge',
      0,
      '机灵 / 敏锐',
      'farm',
      '喜欢把飞船画成一只长了九个胃的巨鲸。每个胃里都住着他认识的人。',
      '画一张不会迷路的飞船地图',
      '从自己的床铺画起|把两部升降梯涂成不同颜色|给每个舱室画一个小人|请白桃试着按图找路',
      '白桃一路找到了餐厅，还把点心画进了地图。',
      '飞船肚子里有九间屋子。鲸鱼也有吗？',
    ],
    [
      '白桃',
      'F',
      4,
      'hab',
      0,
      '爱笑 / 好奇',
      'mess',
      '喜欢橙色。每次醒来，她都会看看前一晚画在手背上的小太阳还在不在。',
      '找齐飞船里的七种颜色',
      '找到一件橙色的衣服|指给爸爸看绿色的叶子|在夜灯旁边找蓝色|把彩虹画到纸上',
      '她把橙色画了两遍，说今天的彩虹应该长一点。',
      '我能把太阳带到床上吗？',
    ],
  ];

  const otherProjects = {
    hab: [
      '给生活舱添一处安静角落',
      '征集大家的睡眠习惯|修好两块旧吸音板|试挂一面厚帘子|请刚下夜班的人试睡',
      '夜班的人醒来时，第一次没问走廊上发生了什么。',
      '有些人总是最后一个关灯，我想让他们也能睡好。',
    ],
    farm: [
      '办一场收获日的晚餐',
      '为每株作物做标签|请孩子们挑选餐桌上的颜色|和厨师一起拟定菜单|把第一盘新叶端到桌上',
      '每一盘新叶旁都插着一块小牌，写着照料它的人。',
      '哪怕只有一小片新鲜叶子，也值得摆一张好看的餐桌。',
    ],
    bridge: [
      '为下一代记录窗外的星空',
      '确定观景窗的朝向|标注能看见的亮星|叠上出航时留下的星图|绘出百年后的天际线',
      '两张星图叠在一起，才看得出家已经走了多远。',
      '将来有人想念这里时，至少还有一张星图。',
    ],
    med: [
      '把医疗舱变得更亲切',
      '听听候诊时的不安|换一幅温暖的窗景|给靠椅做个软垫|把孩子的画贴上去',
      '一张歪歪扭扭的笑脸，成了医疗舱最受欢迎的标记。',
      '检查完不想马上离开，或许就是个好开始。',
    ],
    mess: [
      '找回档案里的一道点心',
      '对照从前的食谱|请农场挑选合适的食材|记下第一炉的口感|留一份给夜班的人',
      '盘子送回来时里面多了一张纸条，上面写着再来一份。',
      '食谱写着适量。当年写下它的人，大概常常试吃。',
    ],
    lounge: [
      '保存一段普通人的船上生活',
      '借一支档案录音笔|采访三个班次的船员|选出最想留下的片段|给录音编一个馆藏号',
      '收录得最长的那一段，是一家人在一起吃早饭的声音。',
      '航海日志里，有没有地方可以写下今天的早餐？',
    ],
    power: [
      '给值班室添一面小钟',
      '量好值班室的墙面|整理能再用的旧零件|在表盘上刻出换班时间|请三班人一起校时',
      '钟面上走过三种颜色，接班的人也有了共同的时间。',
      '有一面老式的钟，等交班的时候总会安心一点。',
    ],
    shop: [
      '用旧部件拼一艘小飞船',
      '找几块有意思的边角料|拼出舱室的轮廓|给小窗装上能亮的灯|请学生找出自己住的地方',
      '最后一盏小灯亮起，所有人都找到了自己的位置。',
      '废料箱里，躺着一艘还没有拼好的船。',
    ],
    water: [
      '让循环舱也有一面风景',
      '观察冷凝水留下的纹路|选一面空着的舱壁|用玻璃珠拼出一条河|在河的尽头添一片海',
      '透过观察窗看去，水珠正沿着那条河缓缓向前。',
      '我想让那面空墙也有一点水的颜色。',
    ],
    nursery: [
      '做一本能摸到星星的书',
      '挑一张柔软的纸|请大人帮忙剪出圆形|贴上一层发亮的碎片|给家人看自己的星空',
      '书页太厚，合也合不上。小小的手把它抱了一整天。',
      '星星摸起来，会不会像我的被子一样软？',
    ],
    student: [
      '在不同舱室度过一堂课',
      '写下最想问的三个问题|跟随值班员走一圈|试着完成一项观察记录|把见闻讲给同学听',
      '讲到最喜欢的那一段时，连老师都举手问了一个问题。',
      '明天能不能去另一个舱室上课？',
    ],
    elder: [
      '把旧手艺教给年轻人',
      '找出第一次接班的笔记|把最难的一步画下来|请年轻人独自试一次|在交接页上写下两个人的名字',
      '手印旁边多了另一个手印。这本笔记总算有了去处。',
      '记性越来越差了，趁现在把这些都写下来吧。',
    ],
    stars: [
      '给一个陌生的星群取名字',
      '在窗前挑出七颗亮星|把星星连成看得懂的样子|征集三代人的名字|在公共星图边挂上投票结果',
      '新星座的名字没有写进导航仪，却传遍了整艘船。',
      '如果能给星座重新取名，我要用船上的东西。',
    ],
    crafts: [
      '缝一床许多人的被子',
      '收集旧衣上的小布块|按深浅排好颜色|把缝线藏在背面|找一个新家安放它',
      '旧制服的口袋留在被子一角，里面藏着一封手写的信。',
      '这些旧衣服，拼在一起也许会很暖和。',
    ],
    memory: [
      '装好一只给后人的时间盒',
      '找一件普通的生活用品|请朋友留下今天的字迹|写下一个百年后的问题|把时间盒封存在观景厅',
      '盒盖上只写了一个年份。有人开始算要等多少个生日。',
      '百年之后，他们会怎么猜我们今天的生活？',
    ],
    walk: [
      '找一条走遍飞船的散步路线',
      '记下各层最安静的时刻|沿着观景窗慢慢走完一圈|请朋友试试这条路线|把脚步标在公共舱图上',
      '贴在舱图上的小脚印，后来又多了一串更小的。',
      '从这里到观景窗有多少步？下次要数清楚。',
    ],
  };
  const guestRooms = {
    nursery: 'hab',
    student: 'lounge',
    elder: 'lounge',
    stars: 'lounge',
    crafts: 'hab',
    memory: 'lounge',
    walk: 'lounge',
  };
  const hobbyKeys = ['stars', 'crafts', 'memory', 'walk'];
  const ageProject = (p) => (p.age < 6 ? 'nursery' : p.age < 18 ? 'student' : p.age >= 68 ? 'elder' : p.work);
  function newProject(p, key, progress = 0) {
    const data = key === 'original' ? starters[p.id - 1].slice(8) : otherProjects[key];
    p.project = {
      key,
      room: key === 'original' ? starters[p.id - 1][3] : guestRooms[key] || key,
      title: data[0],
      steps: data[1].split('|'),
      ending: data[2],
      thought: data[3],
    };
    p.progress = progress;
  }
  function continueProject(p) {
    const key = ageProject(p);
    const hobby = hobbyKeys[mix(p.id, p.completed) % hobbyKeys.length];
    newProject(p, p.project.key === key ? hobby : key);
  }
  function get(s, id) {
    id = Number(id);
    if (!id) return null;
    for (const p of s.crew) if (p.id === id) return p;
    for (const p of s.archive) if (p.id === id) return p;
    return null;
  }
  function journal(p, minute, text, type = 'daily') {
    p.diary.unshift({ minute, text, type });
    if (p.diary.length > 24) p.diary.length = 24;
  }
  function emit(events, s, p, type, title, text, room) {
    const e = { type, title, text, personId: p.id, room: room || p.room, minute: s.now };
    events.push(e);
    if (['birth', 'death', 'retirement', 'adult', 'family'].includes(type)) {
      s.history.push(e);
      if (s.history.length > 120) s.history.splice(0, s.history.length - 120);
    }
    return e;
  }
  function setBond(p, q, value) {
    const v = bounded(value);
    p.bonds[q.id] = v;
    q.bonds[p.id] = v;
  }
  function affinity(p, q) {
    return p.bonds[q.id] ?? 17 + (mix(Math.min(p.id, q.id), Math.max(p.id, q.id)) % 12);
  }
  function bond(p, q, delta) {
    setBond(p, q, affinity(p, q) + delta);
  }
  function familyTie(s, p, q) {
    if (p.partner === q.id) return '伴侣';
    if (p.parents.includes(q.id)) return q.sex === 'F' ? '母亲' : '父亲';
    if (q.parents.includes(p.id)) return q.sex === 'F' ? '女儿' : '儿子';
    if (p.parents.some((id) => q.parents.includes(id))) {
      const older = q.birthDay < p.birthDay;
      return q.sex === 'F' ? (older ? '姐姐' : '妹妹') : older ? '哥哥' : '弟弟';
    }
    if (p.parents.some((id) => get(s, id)?.parents.includes(q.id))) return q.sex === 'F' ? '祖母' : '祖父';
    if (q.parents.some((id) => get(s, id)?.parents.includes(p.id))) return q.sex === 'F' ? '孙女' : '孙子';
    return '';
  }
  function closeKin(s, p, q) {
    if (p.id === q.id) return true;
    // Biological and adoptive families use the same boundaries.
    const ancestors = (a) => {
      const ids = new Set([a.id]);
      let level = a.parents;
      for (let n = 0; n < 3 && level.length; n++) {
        const next = [];
        for (const id of level)
          if (!ids.has(id)) {
            ids.add(id);
            next.push(...(get(s, id)?.parents || []));
          }
        level = next;
      }
      return ids;
    };
    const a = ancestors(p);
    for (const id of ancestors(q)) if (a.has(id)) return true;
    return false;
  }
  function relationView(s, p, q) {
    const score = Math.round(affinity(p, q));
    const family = familyTie(s, p, q);
    const relation =
      family ||
      (p.mentor === q.id
        ? '导师'
        : q.mentor === p.id
          ? '学徒'
          : p.formerPartners.includes(q.id)
            ? '故伴'
            : score >= 83
              ? '挚友'
              : score >= 55
                ? '朋友'
                : p.work === q.work && works(p) && works(q)
                  ? '同事'
                  : score >= 32
                    ? '熟人'
                    : '邻居');
    return { id: q.id, name: q.name, relation, score, alive: alive(q), family: !!family };
  }
  function relations(s, p) {
    const list = [];
    for (const q of s.crew) if (q !== p) list.push(relationView(s, p, q));
    for (const q of s.archive)
      if (q !== p && (q.id in p.bonds || familyTie(s, p, q))) {
        if (familyTie(s, p, q) || p.mentor === q.id || p.formerPartners.includes(q.id) || affinity(p, q) >= 72)
          list.push(relationView(s, p, q));
      }
    return list.sort(
      (a, b) =>
        Number(b.family) - Number(a.family) || Number(b.alive) - Number(a.alive) || b.score - a.score || a.id - b.id,
    );
  }

  const initialFamily = [
    [1, 21],
    [22, 4, 3],
    [23, 10, 11],
    [24, 18, 5],
  ];
  const initialMentors = [
    [1, 10],
    [2, 17],
    [6, 19],
    [9, 3],
    [11, 3],
    [14, 7],
    [16, 20],
    [22, 8],
    [23, 8],
  ];
  const initialBonds = [
    [1, 2, 58],
    [1, 6, 62],
    [1, 8, 54],
    [1, 10, 76],
    [1, 23, 51],
    [2, 12, 68],
    [2, 5, 51],
    [3, 9, 61],
    [3, 11, 74],
    [4, 16, 69],
    [4, 20, 74],
    [5, 15, 68],
    [6, 13, 67],
    [6, 19, 73],
    [7, 8, 64],
    [7, 14, 76],
    [7, 24, 42],
    [8, 21, 65],
    [8, 22, 77],
    [8, 23, 75],
    [9, 13, 46],
    [9, 24, 56],
    [10, 6, 44],
    [12, 17, 69],
    [12, 4, 51],
    [13, 19, 63],
    [14, 16, 55],
    [15, 18, 64],
    [16, 20, 74],
    [17, 21, 67],
    [19, 20, 43],
    [20, 21, 51],
    [21, 22, 41],
    [22, 23, 57],
    [23, 24, 52],
  ];
  const givenNames = [
    '江月',
    '明川',
    '知遥',
    '禾',
    '嘉树',
    '临风',
    '方圆',
    '悠宁',
    '一诺',
    '年',
    '望舒',
    '弦',
    '栩',
    '以安',
    '泉',
    '青衍',
    '晨飞',
    '又夏',
    '宸',
    '云舟',
    '秋桐',
    '沐星',
    '时宜',
    '曦',
    '青岚',
    '观南',
    '雨航',
    '景行',
    '昭宁',
    '玥',
    '航',
    '乔木',
    '居白',
    '夏辰',
    '言初',
    '初晴',
    '星河',
    '允和',
    '信',
    '知秋',
    '南乔',
    '易安',
    '松',
    '怀青',
    '洲',
    '启明',
    '天禾',
    '晓澄',
    '桐',
    '沅',
    '清越',
    '玉衡',
    '明净',
    '云笙',
    '竹',
    '远山',
    '小满',
    '满',
    '子安',
    '牧',
    '可心',
    '堇',
    '霁',
    '思齐',
    '霖',
    '迎秋',
    '晏',
    '容',
    '淇',
    '子明',
    '春和',
    '长宁',
  ];
  const traits1 = ['沉着', '耐心', '开朗', '细心', '好奇', '坚韧', '温和', '专注', '体贴', '机灵'];
  const traits2 = ['爱乐', '念旧', '健谈', '手巧', '怕冷', '敏锐', '寡言', '浪漫', '好胜', '节俭'];
  const backgrounds = [
    '喜欢在换班时看人群穿过舱门。',
    '总在经过农场时数一遍新长出的叶子。',
    '最熟悉的声音，是夜里循环泵的低鸣。',
    '能闭着眼睛指出每间舱室的位置。',
    '舱窗上的星星是记忆里最早的风景。',
    '第一次画画，画的是舱门边的两排灯。',
  ];
  function uniqueName(s, surname) {
    const used = new Set(s.crew.concat(s.archive).map((p) => p.name));
    const offset = int(s, 0, givenNames.length - 1);
    for (let i = 0; i < givenNames.length; i++) {
      const name = surname + givenNames[(offset + i) % givenNames.length];
      if (!used.has(name)) return name;
    }
    for (const a of givenNames)
      for (const b of givenNames) {
        const name = surname + a[0] + b[0];
        if (!used.has(name)) return name;
      }
    return surname + '新' + s.nextId;
  }
  function resident(s, row, parents = []) {
    const newborn = !row;
    const id = s.nextId++;
    const primary = newborn ? 'hab' : row[3];
    const day = dayOf(s.now);
    const age = newborn ? 0 : row[2];
    const generation = newborn ? Math.max(...parents.map((p) => p.generation)) + 1 : id === 21 ? 1 : age < 18 ? 3 : 2;
    const guardian = newborn ? pick(s, parents) : null;
    const name = newborn ? uniqueName(s, Array.from(guardian.name)[0]) : row[0];
    const birthDay = newborn ? day : -365 * age - int(s, 0, 364);
    const role = age >= 68 ? '退休船员' : age < 6 ? '幼童' : age < 18 ? '学生' : jobs[primary];
    const talents = {};
    for (const key of roomIDs) talents[key] = newborn ? 0 : int(s, 6, 25);
    if (!newborn) {
      talents[primary] =
        age < 6 ? 8 : age < 18 ? int(s, 22, 40) : clamp(int(s, 54, 70) + Math.floor((age - 18) * 0.52), 0, 93);
      talents[row[6]] = age < 18 ? age + 5 : int(s, 32, 52);
      if (age >= 68) talents[row[6]] = 94;
      if (id === 1) talents.farm = 81;
    }
    const moodBase = int(s, 70, 84);
    const p = {
      id,
      name,
      sex: newborn ? (rand(s) < 0.5 ? 'F' : 'M') : row[1],
      age,
      birthDay,
      generation,
      role,
      work: primary,
      shift: newborn ? 0 : row[4],
      room: primary,
      activity: '',
      pose: 'stand',
      onDuty: false,
      health: int(s, 89, 99) - Math.max(0, age - 60) * 0.5,
      energy: int(s, 74, 94),
      hunger: int(s, 69, 92),
      social: int(s, 54, 85),
      mood: moodBase + int(s, -4, 9),
      moodBase,
      traits: newborn
        ? [pick(s, traits1), mix(id, day, s.seed) % 3 === 0 ? guardian.traits[1] : pick(s, traits2)]
        : row[5].split(' / '),
      skills: talents,
      parents: parents.map((q) => q.id),
      children: [],
      partner: null,
      formerPartners: [],
      mentor: null,
      bonds: {},
      task: null,
      deadAt: null,
      diary: [],
      legacy: [],
      projectBonus: 0,
      completed: 0,
      request: null,
      familyPlan: null,
      bio: newborn
        ? '出生在航行第 ' +
          (Math.floor(day / 365) + 69) +
          ' 年，由' +
          parents.map((q) => q.name).join('和') +
          '抚养。'
        : row[7],
      origin: newborn ? pick(s, backgrounds) : '',
      nextFavor: day + int(s, 2, 8),
      naturalEnd: birthDay + int(s, 79 * 365, 97 * 365),
      illness: null,
      nextHealthCheck: day + int(s, 50, 620),
      lastBaby: -5000,
      griefUntil: 0,
      kind: 'idle',
      next: 0,
      signatures: [],
      personalDays: 0,
      lastPromotion: day,
      manualUntil: 0,
      keepsakes: [],
      conversations: {},
      story: null,
      storyDay: null,
      lastStories: [],
      echo: null,
      nextStory: day + 3,
    };
    if (!newborn && p.shift === 2) {
      p.energy = int(s, 30, 51);
      p.hunger = int(s, 66, 86);
    }
    newProject(p, newborn ? 'nursery' : 'original', newborn ? 0 : id === 1 ? 28 : int(s, 5, 43));
    journal(p, s.now, newborn ? '在医疗舱的晨灯下第一次睁开眼睛。' : p.project.thought, newborn ? 'birth' : 'memory');
    return p;
  }

  // Daily itineraries are persistent only as times and destinations. Descriptions and
  // the visible schedule can always be rebuilt from the day and the resident's id.
  const dutyText = {
    hab: [
      '核对公共储物柜',
      '更换铺位上的织物',
      '清点洗漱用品',
      '修补走廊里的隔音帘',
      '回收旧工装',
      '检查夜灯和呼叫铃',
    ],
    farm: [
      '查看梨树的新芽',
      '记录叶片的颜色',
      '清点今日收成',
      '检查栽培架照明',
      '采摘晚餐用的新叶',
      '给新叶挂上日期牌',
    ],
    bridge: [
      '核对目标星的方位',
      '复查惯性导航读数',
      '标记远处的亮星',
      '比对两次观测图像',
      '抄录交班数据',
      '检查天线的指向',
    ],
    med: ['整理体检记录', '为船员做例行检查', '复核药柜余量', '护理留观的船员', '核对下一班的预约', '巡视康复床位'],
    mess: ['备好当班的热餐', '烘烤新一批面包', '清洗回收的餐具', '分装下一班的点心', '记录食材消耗', '清点冷藏柜'],
    lounge: [
      '讲解古老的星座',
      '和学生校对舱图',
      '整理船史档案',
      '带读地球来信',
      '为明天的课程备课',
      '批改学生的观察日志',
    ],
    power: [
      '检查聚变堆的读数',
      '复核全船配电负载',
      '核对冷却回路温差',
      '记录聚变堆出力',
      '查看线圈监测数据',
      '对照上班次的电力曲线',
    ],
    shop: ['修整备用门锁', '调校机械臂', '检查舱门密封圈', '组装替换件', '给工具逐件编号', '复核零件尺寸'],
    water: [
      '记录净水循环量',
      '检查回收水的浊度',
      '核对冷凝水液位',
      '查看气体交换读数',
      '检查过滤器压差',
      '巡视循环水泵',
    ],
  };
  const poses = {
    hab: 'work',
    farm: 'tend',
    bridge: 'work',
    med: 'work',
    mess: 'work',
    lounge: 'read',
    power: 'repair',
    shop: 'repair',
    water: 'work',
  };
  const pastimes = [
    ['farm', '在梨树下歇一会儿', 'stand'],
    ['lounge', '看星图上缓慢的光点', 'read'],
    ['hab', '整理床边的旧照片', 'sit'],
    ['mess', '和同桌的人闲聊', 'talk'],
    ['lounge', '给下一代写一封信', 'read'],
    ['hab', '修补自己的衣袖', 'sit'],
    ['lounge', '听船史馆里的旧录音', 'sit'],
    ['farm', '看叶尖的水珠落下来', 'stand'],
    ['hab', '翻阅家里的旧书', 'read'],
  ];
  const opening = {
    10: ['farm', '给小禾折一只纸鸟', 'stand'],
    11: ['shop', '给儿子修一只旧表', 'repair'],
    12: ['bridge', '翻看早年的星空照片', 'read'],
    13: ['water', '画循环管线的草图', 'read'],
    14: ['mess', '试吃杜安的新点心', 'eat'],
    15: ['power', '整理退役仪表', 'work'],
    16: ['med', '给体检簿画插图', 'read'],
    17: ['bridge', '帮早班认一颗暗星', 'talk'],
    18: ['hab', '在下夜班后补眠', 'sleep'],
    19: ['water', '收拾夜班的记录本', 'read'],
    20: ['med', '整理旧脚印的信封', 'read'],
    21: ['farm', '在梨树旁画果园', 'read'],
  };
  // Stagger the first shift's departures so the ship is already in motion at 08:00.
  const openingEnds = {
    10: 523,
    11: 501,
    12: 516,
    13: 489,
    14: 484,
    15: 532,
    16: 508,
    17: 493,
    18: 528,
    19: 514,
    20: 503,
    21: 557,
  };
  const at = (room, label, pose, kind = 'free') => ({ room, label, pose, kind });
  function activity(p, d, kind, n) {
    const h = mix(p.id, d, n);
    switch (kind) {
      case 'duty': {
        const choices = dutyText[p.work];
        const label = d === 0 && p.id === 1 && n < 5 ? choices[0] : choices[h % choices.length];
        return at(p.work, label, poses[p.work], 'duty');
      }
      case 'sleep':
        return at('hab', p.age < 3 ? '在保育床里安睡' : '在铺位上熟睡', 'sleep', 'sleep');
      case 'nap':
        return at('hab', '午休片刻', 'sleep', 'sleep');
      case 'wash':
        return at('hab', h % 2 ? '洗漱整理床铺' : '收拾个人柜', 'stand', 'wash');
      case 'morning':
        return at('mess', p.age < 3 ? '和家人一起进食' : '吃一份热早餐', 'eat', 'meal');
      case 'snack':
        return at('mess', '轮休，吃些点心', 'eat', 'meal');
      case 'meal':
        return at('mess', h % 2 ? '和同桌一起用餐' : '慢慢吃一份热餐', 'eat', 'meal');
      case 'social':
        return at(
          h % 2 ? 'lounge' : 'mess',
          ['和朋友说起旧事', '听人讲今天的见闻', '聊一聊下一班的事'][h % 3],
          'talk',
          'social',
        );
      case 'family':
        return at('hab', p.age < 6 ? '和家人一起看图画' : '和家人分享今天的事', 'talk', 'social');
      case 'exercise':
        return at(h % 3 ? 'hab' : 'med', p.age >= 68 ? '做舒缓的伸展' : '做抗阻训练', 'exercise', 'exercise');
      case 'study':
        return at('lounge', p.age < 18 ? '在窗边上课' : '温习岗位手册', 'read', 'study');
      case 'school':
        return at('lounge', p.age < 13 ? '听一堂船史课' : '和同学讨论观测记录', 'read', 'school');
      case 'tour':
        return at(['farm', 'lounge', 'mess', 'med'][h % 4], '在老师带领下参观', 'stand', 'school');
      case 'play':
        return at(
          p.age < 3 ? 'hab' : h % 2 ? 'hab' : 'lounge',
          p.age < 3 ? '听照护员轻声说话' : '和朋友拼图',
          'sit',
          'social',
        );
      case 'project':
        return at(
          p.project.room,
          p.progress >= 100 ? '整理心愿完成的纪念' : p.project.steps[Math.floor(p.progress / 25)],
          p.age < 18 ? 'read' : poses[p.project.room] || 'work',
          'project',
        );
      case 'opening': {
        const [room, label, pose] = opening[p.id];
        return at(
          room,
          label,
          pose,
          pose === 'sleep' ? 'sleep' : pose === 'eat' ? 'meal' : pose === 'talk' ? 'social' : 'free',
        );
      }
      case 'care':
        return at('med', '在医疗舱休养', 'sit', 'care');
      case 'food':
        return at('mess', '补充一份便餐', 'eat', 'meal');
      case 'quiet':
        return at('hab', p.age < 6 ? '听睡前故事' : '在床头读几页书', 'read', 'free');
      default: {
        if (p.age < 6) return at('hab', h % 2 ? '给图画涂颜色' : '和家人一起搭积木', 'sit', 'social');
        const [room, label, pose] = pastimes[h % pastimes.length];
        return at(room, label, pose, pose === 'talk' ? 'social' : 'free');
      }
    }
  }
  const schedules = new WeakMap();
  function planFor(p, d) {
    const previous = schedules.get(p);
    if (
      previous &&
      previous.day === d &&
      previous.work === p.work &&
      previous.shift === p.shift &&
      previous.age === p.age &&
      previous.project === p.project &&
      previous.phase === Math.floor(p.progress / 25)
    )
      return previous.list;
    const list = [];
    const offset = ((mix(p.id, d) % 7) - 3) * 5;
    const breakOffset = ((mix(p.id, d, 57) % 11) - 5) * 8;
    let start = 0;
    function until(end, kind) {
      if (end <= start) return;
      const data = activity(p, d, kind, list.length);
      list.push({ ...data, start, end });
      start = end;
    }
    if (p.age < 6) {
      until(405 + offset, 'sleep');
      until(455 + offset, 'morning');
      until(575 + offset, 'play');
      until(680 + offset, p.age < 3 ? 'nap' : 'free');
      until(740 + offset, 'meal');
      until(860 + offset, 'nap');
      until(970 + offset, 'play');
      until(1015 + offset, 'snack');
      until(1080 + offset, 'family');
      until(1130 + offset, 'meal');
      until(1200 + offset, 'quiet');
      until(1440, 'sleep');
    } else if (p.age < 18) {
      until(390 + offset, 'sleep');
      until(425 + offset, 'wash');
      until(465, 'morning');
      until(575, 'study');
      until(600, 'social');
      until(700, 'school');
      until(750, 'meal');
      until(845, 'tour');
      until(945, 'school');
      until(1010 + offset, 'project');
      until(1085 + offset, 'free');
      until(1130 + offset, 'meal');
      until(1200 + offset, 'family');
      until(1280 + offset, 'quiet');
      until(1440, 'sleep');
    } else if (p.age >= 68) {
      until(360 + offset, 'sleep');
      until(390 + offset, 'wash');
      until(435 + offset, 'morning');
      until(565 + offset, d === 0 && opening[p.id] ? 'opening' : 'project');
      until(655 + offset, 'social');
      until(700 + offset, 'exercise');
      until(745 + offset, 'meal');
      until(795 + offset, 'nap');
      until(935 + offset, 'study');
      until(1040 + offset, 'free');
      until(1110 + offset, 'meal');
      until(1200 + offset, 'social');
      until(1300 + offset, 'quiet');
      until(1440, 'sleep');
    } else if (p.shift === 0) {
      until(287 + offset, 'sleep');
      until(318 + offset, 'wash');
      until(360, 'morning');
      until(440 + offset, 'duty');
      until(575 + breakOffset, 'duty');
      until(610 + breakOffset, 'snack');
      until(730 + offset, 'duty');
      until(840, 'duty');
      until(880 + offset, 'meal');
      until(952 + offset, 'project');
      until(1005 + offset, 'exercise');
      until(1080 + offset, 'free');
      until(1125 + offset, 'meal');
      until(1205 + offset, p.children.length ? 'family' : 'social');
      until(1260 + offset, 'quiet');
      until(1440, 'sleep');
    } else if (p.shift === 1) {
      if (d === 0 && opening[p.id]) {
        until(410 + offset, 'sleep');
        until(455 + offset, 'morning');
        until(openingEnds[p.id], 'opening');
      } else {
        until(462 + offset, 'sleep');
        until(492 + offset, 'wash');
        until(535 + offset, 'morning');
      }
      until(590 + offset, 'exercise');
      until(685 + offset, 'project');
      until(780 + offset, p.children.length ? 'family' : 'free');
      until(820 + offset, 'meal');
      until(840, 'wash');
      until(949 + offset, 'duty');
      until(1075 + breakOffset, 'duty');
      until(1110 + breakOffset, 'meal');
      until(1227 + offset, 'duty');
      until(1320, 'duty');
      until(1370 + offset, 'social');
      until(1420 + offset, 'quiet');
      until(1440, 'sleep');
    } else {
      until(110 + breakOffset, 'duty');
      until(145 + breakOffset, 'meal');
      until(250 + offset, 'duty');
      until(360, 'duty');
      until(405 + offset, 'morning');
      until(445 + offset, 'social');
      until(
        d === 0 && opening[p.id] ? openingEnds[p.id] : 515 + offset,
        d === 0 && opening[p.id] ? 'opening' : 'free',
      );
      until(990 + offset, 'sleep');
      until(1035 + offset, 'meal');
      until(1090 + offset, 'exercise');
      until(1170 + offset, 'project');
      until(1255 + offset, p.children.length ? 'family' : 'social');
      until(1300 + offset, 'meal');
      until(1320, 'wash');
      until(1440, 'duty');
    }
    schedules.set(p, {
      day: d,
      work: p.work,
      shift: p.shift,
      age: p.age,
      project: p.project,
      phase: Math.floor(p.progress / 25),
      list,
    });
    return list;
  }
  function taskKind(id) {
    if (id === 'work') return 'duty';
    if (id === 'rest') return 'sleep';
    if (id === 'meal' || id === 'share') return 'meal';
    if (id === 'doctor') return 'care';
    if (id === 'train' || id === 'learn' || id === 'mentor') return 'study';
    if (id === 'relax' || id === 'visit' || id === 'pastime') return 'free';
    if (id === 'project' || id === 'exercise') return id;
    return 'social';
  }
  function refresh(s, p) {
    if (!alive(p)) return;
    const d = dayOf(s.now);
    const time = minuteOf(s.now);
    let row = planFor(p, d).find((slot) => time < slot.end);
    let next = midnight(d) + row.end;
    if (p.task) {
      row = { ...p.task, kind: taskKind(p.task.id) };
      next = p.task.until;
    } else if (row.kind !== 'sleep') {
      if (p.health < 33 || (p.illness && p.illness.until > s.now && p.illness.severe && row.kind === 'duty')) {
        const nourishment = s.env.food > 0.08 && (p.hunger < 25 || row.kind === 'meal');
        row = nourishment ? at('med', '在病床边吃一份营养餐', 'eat', 'meal') : activity(p, d, 'care', 1);
        next = Math.min(next, s.now + (nourishment ? 40 : 75));
      } else if (p.energy < 11 && row.kind !== 'meal') {
        row = activity(p, d, 'nap', 1);
        next = Math.min(next, s.now + 120);
      } else if (p.hunger < 18 && row.kind !== 'meal' && s.env.food > 0.08) {
        row = activity(p, d, 'food', 1);
        next = Math.min(next, s.now + 35);
      } else if (p.social < 23 && row.kind === 'free') {
        row = activity(p, d, 'social', 1);
      }
    }
    p.room = row.room;
    p.activity = row.label;
    p.pose = row.pose;
    p.kind = row.kind;
    p.onDuty = row.kind === 'duty' && works(p) && p.work === row.room;
    p.next = next;
  }
  function scheduleView(s, p) {
    if (!alive(p)) return [];
    const d = dayOf(s.now);
    const time = minuteOf(s.now);
    const slots = [];
    function add(row, start, end, special = false) {
      if (end <= start) return;
      let visible = row;
      if (time >= start && time < end && !special) visible = { room: p.room, label: p.activity };
      slots.push({
        start,
        end,
        time: hhmm(start) + '–' + hhmm(end),
        room: visible.room,
        label: visible.label,
        active: time >= start && time < end,
        order: special,
      });
    }
    const begin = p.task ? Math.max(0, p.task.since - midnight(d)) : Infinity;
    const end = p.task ? Math.min(1440, p.task.until - midnight(d)) : Infinity;
    let inserted = false;
    for (const row of planFor(p, d)) {
      if (!p.task || row.end <= begin || row.start >= end) add(row, row.start, row.end);
      else {
        add(row, row.start, begin);
        if (!inserted) {
          add(p.task, begin, end, true);
          inserted = true;
        }
        add(row, end, row.end);
      }
    }
    return slots;
  }

  const roomVisits = {
    hab: '我在铺位边的舷号牌上，辨认出几笔前人留下的字。',
    farm: '这一小段路上，鞋底竟然沾到了一点泥土。',
    bridge: '从这里看出去，很难相信我们正以那么快的速度前进。',
    med: '量身高的刻度上留下了许多名字，最矮的那一条快看不清了。',
    mess: '空盘子碰在一起的声音，让人知道又到了换班的时候。',
    lounge: '坐得够久，星星看上去就像是停住了。',
    power: '把手放在栏杆上，能感觉到整座舱室在低声呼吸。',
    shop: '零件抽屉按尺寸排成一面墙，有些标签是手写的。',
    water: '顺着观察窗上的水珠，我看完了一整次循环。',
  };

  // Brief diary entries stay specific to the person's life, with a recent-history
  // filter so a long skip does not fill a page with the same sentence.
  const workNotes = {
    farm: [
      '今天换班时，接班的人先摸了摸叶子，再去看仪表。这个习惯像我。',
      '有一片叶子的影子投在表格上。我顺着影子描了一圈。',
      '下层栽培架刚好和小朋友的眼睛一样高。他们总能比我先发现新芽。',
      '今天的收获筐比昨天轻了一点。把空出来的角落留给了几枝香草。',
      '一只用旧了的水壶，现在成了门旁最小的花盆。',
    ],
    bridge: [
      '值班表上记录的航向和昨天一样。我还是往窗外多看了一会儿。',
      '今天有个孩子来问终点在哪里。我关掉一盏灯，指给他看。',
      '抄录星位时，才意识到我们一直朝着同一个方向醒来。',
      '玻璃上有一道很浅的指印。擦掉以后，那一小片星空清楚了许多。',
      '班次交接得很顺。多出来的几分钟，够我们互相问一句今天过得怎样。',
    ],
    med: [
      '有人在体检单背面写下了晚餐菜单。至少胃口已经回来了。',
      '候诊椅上的抱枕又被摆成一排。来过的小朋友里，有个格外爱整齐的。',
      '今天告别一位病人时，对方先问我记不记得吃饭。',
      '新添的身高记录里，有一条是小朋友踮着脚量出来的。',
      '有人给医疗舱送了一片压平的树叶。我把它夹在了记录本里。',
    ],
    power: [
      '配电切换时餐厅的灯没有闪。平平常常的一秒，正是我们想要的。',
      '值班室的杯子早就凉了。我盯着负载曲线，忘了自己倒过水。',
      '今天终于把三张叠在一起的旧标签分开了。最下面一张比我还老。',
      '自动记录很完整。我还是手写了一遍，好让下一班看得清楚。',
      '听着地板下的低鸣，很容易忘记外面其实安静得很。',
    ],
    water: [
      '回水管的声音轻了些。有人认真问我，是不是水也睡着了。',
      '值班员把最后一点冷凝水称作今天的露珠。我很喜欢这个名字。',
      '核对读数时，想起小时候第一次拧开水龙头，那时总觉得水来得容易。',
      '今天沿着回收管走了一圈，在尽头遇到了一个来取水的老朋友。',
      '交班前把自己那只杯子洗了两遍。第二遍只是想看清杯底的字。',
    ],
    shop: [
      '今天修的门关上时没出一点声。我来回试了三次。',
      '最顺手的工具被人借走，我才发现自己还藏着另一把差不多的。',
      '在工具盒里发现一颗磨得发亮的螺帽，正好能用在一件旧东西上。',
      '新做的把手比旧的短了一点。孩子们说，现在也够得到了。',
      '给抽屉里的零件重新贴好标签，剩下的最后一格写着“还不知道”。',
    ],
    mess: [
      '最后一个吃完饭的人把桌子擦得很干净。碗旁边留下一张小小的笑脸。',
      '烤盘推出来那一刻，队伍里有三个人同时往前挪了一步。',
      '早班爱喝热汤，夜班喜欢带走一点心。记住这些，比背菜单有用。',
      '从农场送来的香草不多。我把它分成三小份，留给三个班。',
      '今天没有剩菜。把最后一只碗放回柜子时，心里挺高兴。',
    ],
    hab: [
      '收拾失物柜时，终于给一只孤零零的袜子找到了另一只。',
      '旧床帘上的针脚细得很。接手这里的人，比我想象中更有耐心。',
      '公共架上有一沓折得很整齐的旧纸。最上面那张被叠成了小鸟。',
      '把一只夜灯调暗了些。睡在下铺的人轻声道了谢。',
      '清点到最后一格，发现前一班给我留着一小包热茶。',
    ],
    lounge: [
      '今天让学生们画家的样子。十张纸上有九扇舱门，还有一片叶子。',
      '总有人把书签留在借过的书里。那些停下来的页码让我很好奇。',
      '把第一堂课留给提问。半节课过去，我的黑板已经不够用了。',
      '今天的旧照片展有人认出了自己，站在画框前笑了好一阵。',
      '沿着玻璃慢慢走过去，窗外的亮星像是依次亮了起来。',
    ],
  };
  const studentNotes = [
    '今天学了“潮汐”。没有见过海，我只好先在杯子里试了一下。',
    '背完了九间舱室的名字。我最喜欢能听见水声的那一间。',
    '老师说，在地面上往上看，天空不一定是黑的。',
    '今天把课本里的星座图倒过来看，忽然看见一只张着嘴的鲸。',
    '我想知道，第一批来这里上学的人坐的也是这张桌子吗？',
    '在舱图上找到了两条去餐厅的路。我选了绕远但能看见梨树的那一条。',
  ];
  const elderNotes = [
    '有人把旧交班本送来让我认一个签名。没想到那是我年轻时写的字。',
    '今天醒得很早，差点忘记自己已经不用上班了。',
    '旧相册里又多了一张新照片。我往后翻了翻，空着的地方还有很多。',
    '在走廊上遇见从前的学生。他给我看了自己带的第一个学生的名字。',
    '把一张椅子移到窗边，现在多出来的时间有地方坐了。',
  ];
  function dailyNote(s, p, d) {
    const h = mix(p.id, d, s.seed);
    const topics = p.age < 18 ? studentNotes : p.age >= 68 ? elderNotes : workNotes[p.work];
    let line = '';
    if (p.griefUntil > s.now && h % 2 === 0) line = '想到那位离开的亲人，今天在走廊里多站了一会儿。';
    if (!line && h % 5 === 0 && p.partner) {
      const q = get(s, p.partner);
      if (alive(q))
        line =
          q.shift === p.shift
            ? '和' + q.name + '在同一张桌子上吃完一顿饭。这是我今天最喜欢的时刻。'
            : '和' + q.name + '轮不同的班。我把要说的话写在了杯垫背面。';
    }
    if (!line && h % 7 === 1 && p.children.length) {
      const q = get(s, p.children[h % p.children.length]);
      if (alive(q))
        line =
          q.age < 6
            ? q.name + '今天又学会了一个新动作。想把每一天都记下来。'
            : q.age < 18
              ? q.name + '把今天的作业带来给我看。上面有个问题，我也答不上来。'
              : '今天在走廊上碰见' + q.name + '。明明已经能独当一面了，我还是想叮嘱一句早点休息。';
    }
    if (!line && h % 8 === 2 && p.keepsakes?.length) {
      const item = p.keepsakes[h % p.keepsakes.length];
      line =
        '擦干净了“' +
        item.name +
        '”上的灰。' +
        (item.creator === p.id
          ? '做它时留下的那点小毛病，还在原来的地方。'
          : '我顺着落款又念了一遍最早那位主人的名字。');
    }
    if (!line && h % 4 === 0) line = roomVisits[roomIDs[(h >>> 8) % roomIDs.length]];
    if (line && p.diary.slice(0, 6).some((item) => item.text === line)) line = '';
    if (!line) {
      let index = (h >>> 4) % topics.length;
      for (let n = 0; n < topics.length; n++) {
        line = topics[index];
        if (!p.diary.slice(0, Math.min(topics.length - 1, 4)).some((item) => item.text === line)) break;
        index = (index + 1) % topics.length;
      }
    }
    journal(p, s.now, line, 'daily');
  }

  const favors = [
    ['hab', '掉了一粒扣子', '帮对方把一件旧工装缝好', '帮忙缝补', 35, '这件衣服又能穿过一个轮班季了。'],
    [
      'farm',
      '一份绿色的礼物',
      '一起挑几片落叶，做成送给孩子的书签',
      '制作书签',
      45,
      '书签夹进了新借的书里，还有一点叶子的香味。',
    ],
    [
      'bridge',
      '认一颗星',
      '一起在星图上找到上学时看过的那颗星',
      '一起找星',
      40,
      '抬头的时候，我们同时指向了同一个地方。',
    ],
    [
      'med',
      '等一份检查结果',
      '陪着对方等体检报告，聊一会儿家常',
      '陪同等候',
      40,
      '说着说着，叫号铃就响了。今天的等候短了许多。',
    ],
    [
      'mess',
      '家常菜的味道',
      '尝尝对方刚做的点心，给一句真心的意见',
      '一起试吃',
      30,
      '边角烤得有点焦，恰好是最受欢迎的地方。',
    ],
    [
      'lounge',
      '信里的空白',
      '陪对方写完一封寄给后代的长信',
      '一起写信',
      55,
      '留下了一张没写的信纸，给未来的人回信。',
    ],
    ['shop', '坏掉的相框', '一起修好一只装着家人照片的相框', '修好相框', 50, '照片终于重新立在了床头。'],
    [
      'water',
      '水声采样',
      '在循环舱安静地听一会儿，帮忙找出最像雨的声音',
      '寻找雨声',
      40,
      '第三个观察窗旁的声音，听起来最像雨。',
    ],
  ];
  function offer(s, p, q, index) {
    const f =
      index === -1
        ? [
            'farm',
            '父亲的果园图',
            '陪父亲在梨树旁坐一会儿，帮他补完记忆中的小路',
            '陪父亲画画',
            45,
            '父亲说，那条路的尽头还有一间小屋。我替他把灯点上了。',
          ]
        : favors[index];
    p.request = {
      title: f[1],
      desc:
        index === -1 ? '父亲林砚带来了果园的旧画，想请你帮他补完记忆中的小路。' : q.name + '发来邀请。' + f[2] + '。',
      label: f[3],
      targetId: q.id,
      room: f[0],
      minutes: f[4],
      expires: s.now + int(s, 36, 72) * 60,
      ending: f[5],
    };
    p.nextFavor = dayOf(s.now) + int(s, 5, 11);
  }
  function newFavor(s, p) {
    let target = null,
      best = -1;
    for (const q of s.crew) {
      if (q === p || q.age < 6) continue;
      const ranking = affinity(p, q) * 0.4 + rand(s) * 62;
      if (ranking > best) {
        best = ranking;
        target = q;
      }
    }
    if (target) offer(s, p, target, int(s, 0, favors.length - 1));
    else p.nextFavor = dayOf(s.now) + 5;
  }
  function create(seed) {
    const s = {
      version: 3,
      seed: seedFrom(seed),
      rng: seedFrom(seed),
      now: 0,
      focus: 1,
      crew: [],
      archive: [],
      generation: 3,
      births: 0,
      deaths: 0,
      nextId: 1,
      capacity: 32,
      history: [],
      nextReview: 32,
      plans: [],
      nextUnion: 150,
      nextMentor: 21,
      lastPlanDay: -585,
      lastBornDay: -1400,
      env: null,
    };
    s.env = environment(s);
    for (const row of starters) s.crew.push(resident(s, row));
    for (const [child, ...parents] of initialFamily) {
      const p = get(s, child);
      p.parents = parents;
      for (const pid of parents) {
        const q = get(s, pid);
        q.children.push(child);
        q.lastBaby = Math.max(q.lastBaby, p.birthDay);
        setBond(p, q, int(s, 79, 96));
      }
      if (parents.length === 2) {
        const a = get(s, parents[0]),
          b = get(s, parents[1]);
        a.partner = b.id;
        b.partner = a.id;
        setBond(a, b, int(s, 80, 93));
      }
    }
    for (const [a, b] of initialMentors) {
      const p = get(s, a),
        q = get(s, b);
      p.mentor = b;
      setBond(p, q, int(s, 61, 72));
    }
    for (const [a, b, v] of initialBonds) setBond(get(s, a), get(s, b), v);
    for (const p of s.crew) {
      refresh(s, p);
      offerStory(s, p, true);
    }
    offer(s, get(s, 1), get(s, 21), -1);
    for (const [a, b, f] of [
      [2, 17, 2],
      [4, 22, 3],
      [6, 13, 7],
      [7, 14, 4],
      [9, 3, 6],
      [12, 2, 5],
      [16, 20, 0],
      [22, 8, 1],
    ])
      offer(s, get(s, a), get(s, b), f);
    return s;
  }

  function condition(s, p) {
    if (!alive(p)) return '已故';
    if (p.health < 20) return '需要急救';
    if (p.illness && p.illness.until > s.now) return p.illness.name;
    if (p.health < 54) return '身体虚弱';
    if (p.hunger < 24) return '饥饿';
    if (p.energy < 24) return '疲惫';
    if (p.griefUntil > s.now) return '思念亲友';
    if (p.social < 28) return '孤单';
    if (p.mood < 36) return '情绪低落';
    if (p.energy > 84 && p.health > 88 && p.mood > 75) return '精力充沛';
    return '状态平稳';
  }
  function thought(s, p) {
    if (!alive(p)) return p.diary.find((item) => item.type !== 'death')?.text || p.bio;
    if (p.task?.targetId) {
      const q = get(s, p.task.targetId);
      if (q) return '这段时间留给' + q.name + '。别的事情等一下再做。';
    }
    if (p.task?.id === 'project')
      return p.progress >= 100 ? p.project.ending : '接下来，' + p.project.steps[Math.floor(p.progress / 25)] + '。';
    if (p.health < 33) return '站起来有点吃力。我想先去医疗舱坐一会儿。';
    if (p.hunger < 24) return '上一次吃东西是什么时候？我饿得有点发晕。';
    if (p.energy < 22) return '要是现在能把枕头翻到凉的那一面就好了。';
    if (p.illness) return '今天有点不舒服，手里的事得慢慢做。';
    if (p.griefUntil > s.now) return '刚才经过那扇门，差点又像从前一样打了声招呼。';
    if (p.social < 32) return '吃下一顿饭时，我想找个人坐在旁边。';
    if (p.familyPlan)
      return '从今天算起，再过 ' + Math.max(0, p.familyPlan.due - dayOf(s.now)) + ' 天就要见到孩子了。';
    if (p.progress >= 100) return p.project.ending;
    if (s.now < 120 && p.id === 1) return p.project.thought;
    const h = mix(p.id, dayOf(s.now), Math.floor(minuteOf(s.now) / 150));
    if (p.pose === 'sleep') return '……';
    if (h % 5 === 1 && p.request)
      return '还记得和' + get(s, p.request.targetId)?.name + '说好的事。得找个彼此都有空的时间。';
    if (h % 5 === 2 && p.age >= 6) {
      const item = p.keepsakes?.[0];
      if (item && item.creator !== p.id)
        return '看见“' + item.name + '”，总会想起' + get(s, item.creator).name + '。';
      return roomVisits[p.room];
    }
    if (h % 5 === 3 && p.mentor && alive(get(s, p.mentor)))
      return get(s, p.mentor).name + '教我的那一步，今天想自己再试一遍。';
    if (h % 5 === 4 && p.children.length) {
      const q = get(s, p.children[h % p.children.length]);
      if (alive(q)) return '今天想和' + q.name + '一起吃顿热饭。';
    }
    return p.project.thought;
  }
  function info(s, id) {
    const p = get(s, id);
    if (!p) return null;
    const stage = Math.min(4, Math.floor(p.progress / 25));
    const skillList = roomIDs
      .map((room) => ({ room, name: skills[room], value: Math.round(p.skills[room]) }))
      .sort((a, b) => b.value - a.value);
    let bio = p.bio + (p.age >= 6 ? p.origin : '');
    if (p.id > 24 && p.age >= 18) {
      const familyJob = get(s, p.parents[0])?.work;
      if (p.age >= 68) bio += '退休以后，仍有人带着旧笔记来找他。'.replace('他', p.sex === 'F' ? '她' : '他');
      else if (familyJob === p.work) bio += '接过了家人曾经戴过的' + rooms[p.work] + '值班牌。';
      else bio += '如今在' + rooms[p.work] + '值守，习惯把每次交班都记下来。';
    }
    return {
      id: p.id,
      name: p.name,
      bio,
      thought: thought(s, p),
      objective: p.project.title,
      progress: Math.floor(p.progress),
      projectDesc: stage === 4 ? p.project.ending : p.project.steps[stage],
      projectStage: phase[stage],
      projectBonus: p.projectBonus,
      projectRoom: p.project.room,
      traits: [...p.traits],
      skills: skillList,
      relations: relations(s, p),
      diary: p.diary.slice(),
      schedule: scheduleView(s, p),
      current: p.activity,
      condition: condition(s, p),
      generation: p.generation,
      legacy: [...p.legacy],
      story: activeStory(s, p),
      keepsakes: (p.keepsakes || []).map((item) => ({ ...item, holders: [...item.holders] })),
      request: p.request && p.request.expires > s.now ? { ...p.request } : null,
      canAssign: works(p),
      familyPlan: p.familyPlan ? { parents: [...p.familyPlan.parents], due: p.familyPlan.due } : null,
    };
  }
  function performance(p) {
    return (
      (0.56 + 0.0064 * p.skills[p.work]) *
      (0.72 + 0.0028 * p.mood) *
      (0.63 + 0.0037 * p.health) *
      (p.energy < 35 ? 0.7 + (0.3 * p.energy) / 35 : 1) *
      (p.hunger < 30 ? 0.75 + p.hunger / 120 : 1) *
      (p.illness?.severe ? 0.68 : 1) *
      (1 + p.projectBonus * 0.01) *
      (p.traits.includes('专注') ? 1.05 : 1)
    );
  }
  function staff(s, average = false) {
    const out = { hab: 0, farm: 0, bridge: 0, med: 0, mess: 0, lounge: 0, power: 0, shop: 0, water: 0 };
    for (const p of s.crew) {
      if (!works(p) || (!average && (!p.onDuty || p.room !== p.work))) continue;
      if (average && p.health < 33) continue;
      out[p.work] += performance(p) * (average ? 445 / 1440 : 1);
    }
    for (const key of roomIDs) out[key] = round(out[key]);
    return out;
  }
  function averageStaff(s) {
    return staff(s, true);
  }
  function summary(s) {
    const out = {
      count: s.crew.length,
      workers: 0,
      children: 0,
      retired: 0,
      generation: s.generation,
      births: s.births,
      deaths: s.deaths,
    };
    for (const key of needs) out[key] = 0;
    for (const p of s.crew) {
      if (works(p)) out.workers++;
      else if (p.age < 18) out.children++;
      else out.retired++;
      for (const key of needs) out[key] += p[key];
    }
    for (const key of needs) out[key] = Math.round(out[key] / (s.crew.length || 1));
    return out;
  }

  // Objects retain their origin across generations. A recipient can learn from a
  // particular object only once, even if it later returns to their household.
  const originalKeepsakes = [
    '装着梨花的压花册',
    '手绘活动星图',
    '修好的八音盒',
    '孩子们的身高簿',
    '小小的星光夜灯',
    '檐下雨声录音',
    '节日汤的手写菜谱',
    '三代人的班会合照',
    '腕口绣鲸鱼的手套',
    '一串纸候鸟',
    '旧式机械表',
    '留着空白页的航向手记',
    '一滴水的旅行图',
    '小食铺菜单',
    '最早的仪表指针',
    '孩子的体检绘本',
    '夜班领航课录音',
    '拼起来的全家福',
    '翻页云雨画册',
    '第一张小脚印',
    '祖母的果园图',
    '第一辆模型车',
    '九间舱室的地图',
    '八种颜色的彩虹画',
  ];
  const keepsakeByKey = {
    hab: '安静角落的门牌',
    farm: '收获日的菜单',
    bridge: '百年星图',
    med: '一张候诊室的画',
    mess: '手写点心配方',
    lounge: '船上生活录音',
    power: '交班钟的刻度盘',
    shop: '带灯的飞船模型',
    water: '一幅小河拼画',
    nursery: '星星触摸书',
    student: '课外观察笔记',
    elder: '两个人签名的笔记',
    stars: '新星座的草图',
    crafts: '百家布的小样',
    memory: '时间盒的副钥匙',
    walk: '用脚步画的航线',
  };
  function createKeepsake(s, p) {
    p.keepsakes ||= [];
    if (p.keepsakes.length >= 4 || p.keepsakes.some((k) => k.creator === p.id)) return;
    const name = p.project.key === 'original' ? originalKeepsakes[p.id - 1] : keepsakeByKey[p.project.key];
    if (!name) return;
    const object = {
      name,
      creator: p.id,
      generation: p.generation,
      created: s.now,
      room: p.project.room,
      holders: [p.id],
    };
    p.keepsakes.push(object);
    journal(p, s.now, '我把“' + name + '”收好了。将来可以亲手交给想记住这件事的人。', 'legacy');
  }
  function transferable(p, q) {
    return p.keepsakes?.find((item) => !item.holders.includes(q.id)) || null;
  }
  function transfer(s, p, q, item, byHand) {
    const index = p.keepsakes?.indexOf(item) ?? -1;
    if (index < 0 || item.holders.includes(q.id)) return '';
    const prior = get(s, item.creator);
    const memorial = {
      name: item.name,
      creator: item.creator,
      generation: item.generation,
      created: item.created,
      room: item.room,
      holders: [...item.holders, q.id],
    };
    p.keepsakes.splice(index, 1);
    q.keepsakes ||= [];
    q.keepsakes.push(memorial);
    const gain = improve(q, item.room, q.age < 6 ? 1.5 : 3.8);
    const text =
      q.name +
      '接过了' +
      p.name +
      '的“' +
      item.name +
      '”。' +
      (gain >= 0.1 ? skills[item.room] + '提高 ' + gain.toFixed(1) + '。' : '');
    addMemory(q, '珍藏 · ' + item.name);
    const source = prior && prior !== p ? '最早的落款是第 ' + item.generation + ' 代的' + prior.name + '。' : '';
    journal(
      q,
      s.now,
      (byHand ? p.name + '亲手交给我' : '我继承了' + p.name + '留下的') + '“' + item.name + '”。' + source,
      'legacy',
    );
    if (byHand) {
      journal(p, s.now, '把“' + item.name + '”交给了' + q.name + '。它的故事又往后走了一段。', 'legacy');
      bond(p, q, 11);
      p.mood = bounded(p.mood + 6);
      q.mood = bounded(q.mood + 8);
    }
    return text;
  }
  function passKeepsakes(s, p, events) {
    if (!p.keepsakes?.length || !s.crew.length) return;
    const selected = new Set();
    for (const item of [...p.keepsakes]) {
      let who = null,
        best = -Infinity;
      for (const q of s.crew) {
        if (item.holders.includes(q.id) || (q.keepsakes?.length ?? 0) >= 4) continue;
        const rank =
          (p.children.includes(q.id) ? 180 : familyTie(s, p, q) ? 65 : q.mentor === p.id ? 60 : 0) +
          (q.generation > p.generation ? 55 : 0) +
          (q.work === item.room ? 14 : 0) +
          affinity(p, q) +
          (q.age < 50 ? 16 : 0) -
          (selected.has(q.id) ? 130 : 0) -
          (q.keepsakes?.length ?? 0) * 9;
        if (rank > best) {
          who = q;
          best = rank;
        }
      }
      if (!who) continue;
      const text = transfer(s, p, who, item, false);
      if (text) {
        selected.add(who.id);
        if (who.id === s.focus || p.id === s.focus || item.holders.length >= 3)
          emit(events, s, who, 'legacy', '一份传家物', text, 'hab');
      }
    }
  }

  // Repeated conversations remember what was discussed, even after a JSON reload.
  const personalReplies = [
    ['父亲从前把梨切成八瓣，轮到他时总说自己吃过了。', '我给每根枝条都编了号。最有希望的，其实是最矮的那根。'],
    ['在仪表上，家乡和目的地只隔着一条细线。', '有时候我把屏幕亮度调低一点，为了看见窗外最暗的星。'],
    ['小时候陈乐喜欢把螺帽一颗颗套在手指上。', '有些东西已经没有备件了。要是坏了，我就照着旧的再做一个。'],
    ['我喜欢听孩子们争论，谁又长高了一点点。', '当上医生以后，我最想听的一句话是，今天没什么事。'],
    ['夜灯得照亮床边，也得给做梦的地方留一点黑。', '我们仨上一次凑在一起吃晚饭，已经是上次轮休的事了。'],
    ['水碰到旧铁皮，会发出一种特别接近雨的声音。', '最近有个孩子问我，云是不是水回家时的样子。'],
    ['我母亲的菜谱从来不写火候，只写闻到香味就好。', '大家说今天的汤比上一次好。其实我只是把碗温热了。'],
    ['我问孩子们，什么是地平线。有人给我画了一扇舱门。', '教过的学生回来当客座老师，是我最喜欢的日子。'],
    ['失物抽屉里有三只手套，竟然全是左手的。', '有人把我缝错颜色的补丁留下了。他说这样容易认。'],
    ['纸鸟会跟着风动。小禾说，农场也有自己的秋天。', '今天数过了，门口的纸鸟比去年多整整一排。'],
    ['我小时候把父亲的表拆开过一次，花了三天才装回去。', '钟上的一秒钟，原来要靠这么多小东西一起走。'],
    ['第一天当班，我把目标星的名字念错了。直到今天我都记得。', '一张航图要经过多少双手，才能画到尽头？'],
    ['这会儿从杯子里喝下去的，也许就是昨天落在窗上的那滴。', '整幅图里，最难画的是杯子到嘴巴的这一小段。'],
    ['有人拿同一个笑话换了两份点心，不过第二遍还是挺好笑的。', '我把小时候用的勺子留着。偶尔拿出来，觉得它真小。'],
    ['最老的指针背面刻着一个日期，是我祖父上船那一年。', '我听见机器停稳的那一刻，才敢把心也放下来。'],
    ['小朋友怕听诊器凉，我先把它在手心里焐一会儿。', '诊室里多了一张小动物的画。是孩子们送给我的。'],
    ['我第一次接夜班时，师傅让我先坐十分钟，听听这里的声音。', '以前教我的那个人，每次交班都比我早到一点。'],
    ['女儿画我，永远是穿着工装的样子。', '今天我把茶泡淡了一点，想试试能不能早点睡着。'],
    ['积雨云的底下是平的。第一次看到图册时，我还以为画错了。', '换班以后，我最想做的就是找个窗边的位置坐着。'],
    ['有个小脚印后来长得比我的手还大。', '以前总有人睡不着，半夜过来问我能不能聊一会儿。'],
    ['我母亲说，果园里有条窄路，穿过第三排树就能看见家。', '林澜第一次学画画，给每棵树都画上了门。'],
    ['父亲总说做错了可以拆开重来。考试的时候就没这么容易了。', '我想让车轮转整整十圈，差一点就做到了。'],
    ['你知道哪扇舱门最像鲸鱼的嘴吗？', '我在地图上画了一块点心，大家就都能找到餐厅了。'],
    ['太阳要在灯关掉之前回到床上。', '我喜欢橙色。比昨天还要喜欢一点。'],
  ];
  const smallTalk = [
    '今天走过升降梯时，听见有人在里面哼歌。到现在还记得那一小段。',
    '我们小时候，最喜欢比谁先认出另一班人的脚步声。',
    '你有没有想过，百年以后的孩子会怎么称呼今天的我们？',
    '我有时会把窗外最暗的那颗星认作家。',
    '餐厅的桌角有个小小的刻痕。我上学的时候就有了。',
    '我想留一张今天的普通照片。以后肯定有人想知道我们怎么过日子。',
    '换班的那几分钟，走廊里能听见好几种口音。',
    '昨天我梦见一扇打开以后，外面没有下一间舱室的门。',
  ];
  function conversation(s, p, q) {
    p.conversations ||= {};
    q.conversations ||= {};
    const n = Math.max(p.conversations[q.id] || 0, q.conversations[p.id] || 0);
    p.conversations[q.id] = n + 1;
    q.conversations[p.id] = n + 1;
    if (q.age < 3) return '听完后，' + q.name + '抓住了我的一根手指。';
    let reply = '';
    const founding = personalReplies[q.id - 1];
    if (q.age < 6) reply = n % 2 ? '再讲一遍，好不好？' : '故事里的星星，也会在晚上睡觉吗？';
    else if (n === 0) reply = q.progress >= 100 ? q.project.ending : q.project.thought;
    else if (n <= 2 && founding && q.project.key === 'original') reply = founding[n - 1];
    else if (n % 5 === 2 && q.keepsakes?.length)
      reply = '你看这件“' + q.keepsakes[0].name + '”，以前就有人替我收得好好的。';
    else if (n % 4 === 0 && q.familyPlan) reply = '孩子快来了，我们还没想好取什么名字。';
    else if (n % 3 === 1 && q.age >= 18) reply = roomVisits[q.work];
    else if (n % 4 === 3 && q.age < 18) reply = '你小时候也想过，有一天会走到飞船的尽头吗？';
    else reply = smallTalk[(mix(p.id, q.id) + n) % smallTalk.length];
    return q.name + '说，“' + reply + '”';
  }

  // Each entry is authored around one character. A response changes their own
  // skills, energy, project or bonds. The last line reaches the diary days later.
  // Format: title, scene, room, other person, option A, option B.
  const firstDecisions = [
    [
      '第十七号枝条',
      '梨树上有一枚比昨天更鼓的芽。父亲发来一句话，“这次能等到花开吗？”',
      'farm',
      21,
      [
        '现在就告诉父亲',
        { bond: 8, mood: 5, energy: -4 },
        '我把放大的照片送给父亲。他在屏幕那头好久没出声。',
        '父亲送来一张新画。果园的第三棵树上，多了一个淡白的小点。',
      ],
      [
        '独自再守一晚',
        { project: 16, energy: -9 },
        '今晚我在栽培架旁留下了一把折椅。想等自己有把握了，再去告诉他。',
        '凌晨两点，芽鳞之间露出一线白色。我把准确的时刻写在祖母的笔记里。',
      ],
    ],
    [
      '星图上少了一条线',
      '陈乐说，课本里的星座连线与她在窗前看到的不一样。她在纸上重新画了一套。',
      'bridge',
      22,
      [
        '借她一晚星图',
        { bond: 8, social: 6, energy: -4 },
        '我们把导航屏调到观测页，由陈乐来连线。',
        '她给新星座起名“小扳手”。我一眼就认出了那个形状。',
      ],
      [
        '帮她查旧坐标',
        { skill: 4, project: 6, energy: -7 },
        '我找到了两百年前的底图，和她逐颗核对。',
        '旧星图和新图叠在一起，最远的两颗星几乎没有移动。',
      ],
    ],
    [
      '一颗多余的齿轮',
      '女儿在工具抽屉里看到了八音盒的零件。原本想给她一个惊喜，现在她也想动手。',
      'shop',
      22,
      [
        '让她来装最后一颗',
        { bond: 9, social: 5, project: -4 },
        '我们又拆下两只齿轮，因为她想看清它们怎么转。',
        '陈乐把装配图画在我的便签本上，旁边多了一个小小的对勾。',
      ],
      [
        '保留礼物的秘密',
        { project: 15, social: -4 },
        '我把零件收进布袋，告诉她这是一个还不能打开的秘密。',
        '布袋上贴了一张她留的纸条，写着“我可以等”。',
      ],
    ],
    [
      '身高簿的最后一页',
      '许言想把孩子们的身高簿放到观景厅展出。最后一页还留着一些家长写给孩子的悄悄话。',
      'med',
      16,
      [
        '只展出身高线',
        { skill: 4, mood: 5, energy: -4 },
        '我做了一份只保留刻度的副本。那些话继续留在家庭的信封里。',
        '几个孩子把自己的手掌按在刻度旁，互相猜谁长得最快。',
      ],
      [
        '逐家邀请写新寄语',
        { project: 14, bond: 5, energy: -9 },
        '我和许言挨家送去空白卡片，让每个人自己决定写些什么。',
        '有人寄回一句话，“慢一点长大，饭可以再添一碗。”',
      ],
    ],
    [
      '灯光该是什么颜色',
      '白桃说夜灯要像太阳。她妈妈下夜班后却更喜欢不刺眼的灯光。',
      'power',
      24,
      [
        '给灯加两个档位',
        { project: 14, energy: -8 },
        '我给灯罩做了两片能滑动的挡板。亮一点和暗一点，现在都能选。',
        '女儿把白天和晚上的两档，改名成了爸爸和妈妈。',
      ],
      [
        '让白桃画个灯罩',
        { bond: 9, mood: 5, energy: -4 },
        '我铺开一张纸，看着她把太阳画得比图纸还大。',
        '灯亮起来，天花板上映出了一个有五根手指的太阳。',
      ],
    ],
    [
      '一段不完美的雨声',
      '雨声录音的中间，混进了江屿在管道旁打喷嚏的声音。重新录一次要等到下一班。',
      'water',
      13,
      [
        '留下这一声',
        { bond: 8, mood: 5, project: -3 },
        '我给这段录音起名“有人躲雨的屋檐”。',
        '江屿听见自己打喷嚏，在旁边补录了一句“当心着凉”。',
      ],
      [
        '换班后再录一遍',
        { skill: 4, project: 7, energy: -7 },
        '我留到走廊里只剩下水声，按下了录音键。',
        '第二次的水声更轻。林砚说，像是春天刚开始下的小雨。',
      ],
    ],
    [
      '最后一只空碗',
      '韩迦想用母亲留下的汤谱试一道新菜。旧笔记里那行“最后加一点”已经看不清了。',
      'mess',
      14,
      [
        '让她凭口味补上',
        { bond: 7, mood: 6, energy: -3 },
        '我把最后一只碗推给她。今晚的味道由她决定。',
        '她补上的那一行是“最后加一点耐心”。',
      ],
      [
        '试着还原原味',
        { project: 13, skill: 3, energy: -8 },
        '我试了几种闻起来最熟悉的香草，再把份量写清。',
        '下夜班的人端着碗问我，是不是把旧餐厅又搬了回来。',
      ],
    ],
    [
      '一封没有署名的信',
      '校友来信只写了一句“我还记得第一堂课”。信封里还夹着一张歪歪扭扭的星图。',
      'lounge',
      17,
      [
        '请老同事一起猜',
        { bond: 7, social: 6, energy: -4 },
        '贺青刚打开那张图，就笑得停不下来。',
        '他找来当年的值班记录。那堂课上，原来有三个未来的领航员。',
      ],
      [
        '把信读给新生听',
        { project: 12, mood: 5, energy: -6 },
        '我没有追问是谁写的。今天的学生接过了这封信。',
        '新生把同一张星图传了一圈，每个人都在角落画了一颗星。',
      ],
    ],
    [
      '补丁的颜色',
      '有位船员坚持要把制服上那块显眼的蓝布留下。仓库里现在已经有同色的布料了。',
      'hab',
      3,
      [
        '把蓝布缝牢',
        { skill: 4, mood: 5, energy: -4 },
        '我顺着旧针脚重新缝了一圈，没把蓝布藏起来。',
        '走廊上远远就认得那块蓝色。原来这是他喜欢这件制服的原因。',
      ],
      [
        '请人教我绣舱号',
        { bond: 8, project: 7, energy: -7 },
        '陈默从抽屉里拿出一枚旧袖标，给我讲每一针的方向。',
        '他给我留下了第一根针。针脚有点歪，仍然是我的第一枚袖标。',
      ],
    ],
    [
      '纸鸟往哪儿飞',
      '小禾说，纸鸟每次都朝着门外，好像只想离开。他想让其中一只飞回家。',
      'farm',
      23,
      [
        '把一只鸟转过来',
        { bond: 9, mood: 5, energy: -3 },
        '我们把最小的那只调转了方向。现在它正朝着我们飞。',
        '小禾在回头的纸鸟上写了一行字，“它知道路”。',
      ],
      [
        '画完整的迁徙路线',
        { project: 14, skill: 3, energy: -8 },
        '我们找出旧地图，在每一段飞行后面补上了回程。',
        '地图的起点和终点落在了一起。儿子在那个地方画了一扇门。',
      ],
    ],
    [
      '一分钟有多长',
      '小禾问，如果秒针走完一圈，我们的船能走出多远。桌上还躺着没修好的旧表。',
      'shop',
      23,
      [
        '一起数六十下',
        { bond: 9, social: 4, energy: -3 },
        '我放下工具，和他并排站在舷窗前数秒。',
        '今天他把一分钟分成了六段，每段正好够说一句话。',
      ],
      [
        '先让秒针转起来',
        { project: 16, energy: -8 },
        '我答应把答案留到秒针转起来以后。今晚得再磨一枚齿尖。',
        '秒针终于没有在十二点卡住。我给小禾留了一段完整的录像。',
      ],
    ],
    [
      '第一张航图',
      '季航在手记里发现一张方向标画反的旧航图。那正是我第一次独立接班留下的。',
      'bridge',
      2,
      [
        '保留原图写上批注',
        { bond: 7, project: 8, energy: -4 },
        '我把那天犯过的错一条条写了上去。',
        '季航回信说，这页比标准图更能让他记住方向。',
      ],
      [
        '重新绘制一份',
        { skill: 5, project: 5, energy: -8 },
        '我按今天的读数重画了那张图，旧图装回自己的信封。',
        '两张图相隔二十多年，新的那张，线条稳了许多。',
      ],
    ],
    [
      '杯子以外的旅程',
      '叶筝问，图上的水滴到达杯口以后，下一站应该画在哪里。',
      'water',
      6,
      [
        '请她添上一笔',
        { bond: 8, mood: 5, project: -3 },
        '我把笔递给她。她在杯边画了一片用舌头接雨的叶子。',
        '图下面多了几片小叶子，署名是几个刚学会写字的孩子。',
      ],
      [
        '单独画一张支线图',
        { skill: 4, project: 9, energy: -8 },
        '我取出另一张纸，从杯子旁边画出了一个人的轮廓。',
        '两张图刚好能拼在一起。去取水的人停下来看了很久。',
      ],
    ],
    [
      '一个笑话换两份',
      '杜安提议让夜里不方便离岗的人也能吃到小食。可是，送到舱里就听不到他们讲笑话了。',
      'mess',
      7,
      [
        '带着盒子去送餐',
        { bond: 8, social: 7, energy: -7 },
        '我带着最后几个小盒子走了一圈。回来的路上，自己也笑了好几次。',
        '夜班的领航员送来一页纸，写着“先欠你三个笑话”。',
      ],
      [
        '在盒盖里留张纸条',
        { project: 13, mood: 4, energy: -4 },
        '我写下“吃完请把笑话装回来”，塞进了每一只盒盖。',
        '回收的盒子里有一张画。看懂以后，我笑了一整顿晚饭。',
      ],
    ],
    [
      '指针背面的名字',
      '白朔认出了退役指针上刻着的旧姓。那位船员已经不在了，他的家人却还住在隔壁。',
      'power',
      5,
      [
        '先去拜访家人',
        { bond: 8, social: 5, energy: -5 },
        '白朔陪我敲开了那扇门。主人给我们讲了两次停电和一顿冷晚饭。',
        '他们送来一幅旧照片。那根指针终于有了自己的故事。',
      ],
      [
        '留一个空的说明栏',
        { project: 12, mood: 4, energy: -3 },
        '我没有替别人写下回忆，只在说明栏里放了一支铅笔。',
        '第二天，说明栏里多了一行笔迹，“这是我父亲的第一班岗”。',
      ],
    ],
    [
      '一只画歪的兔子',
      '孩子们说体检书里的兔子耳朵太长，听起来应该能听见整艘船的心跳。',
      'med',
      20,
      [
        '把耳朵画得更长',
        { project: 12, mood: 6, energy: -4 },
        '我索性把耳朵画过了书页的边缘，下一页还能继续看到。',
        '有个孩子把书贴到胸口，说兔子真的听见了。',
      ],
      [
        '请苏棠来讲心跳',
        { bond: 8, skill: 4, energy: -7 },
        '苏棠教大家数自己的心跳。兔子成了今天的助教。',
        '听完课的孩子们跑了一圈，又回来问为什么兔子这次听见的更快。',
      ],
    ],
    [
      '交班录音里的哈欠',
      '季航听完第一段录音，建议把前面十分钟的沉默剪掉。我却记得当年师傅就是这样陪着我。',
      'bridge',
      2,
      [
        '保留十分钟的安静',
        { project: 12, mood: 5, energy: -4 },
        '我留下了整整十分钟的舱室声，连最后那声哈欠也在。',
        '年轻人回信说，那十分钟让他第一次听清楚了舰桥的底噪。',
      ],
      [
        '再录一段口述说明',
        { bond: 7, skill: 4, energy: -7 },
        '我拉着季航录了第二个版本，一边听，一边解释在等什么。',
        '新版本里两个人说话的声音，像极了我年轻时候的夜班。',
      ],
    ],
    [
      '三个人的照片',
      '白朔难得赶上一次早早交班。相机就在门外，可白桃刚刚睡着。',
      'hab',
      5,
      [
        '拍一张安静的合影',
        { bond: 8, project: 7, energy: -4 },
        '我们轻轻把相机搁在床边。照片里的孩子睡得很香。',
        '白桃看到照片说，原来睡着的时候，爸爸妈妈也在。',
      ],
      [
        '陪家人多睡一会儿',
        { energy: 14, mood: 5, project: -4 },
        '我关掉相机，拉上窗帘。今天我们只把这个早晨留给自己。',
        '相册里空着一格。白朔在下面写道，这天大家都睡了个好觉。',
      ],
    ],
    [
      '一朵云的影子',
      '叶筝拿来一段雨声录音，说可以配在翻页画册上。可当年那本图册完全没有声音。',
      'water',
      6,
      [
        '和她试一遍声音',
        { bond: 8, social: 5, energy: -5 },
        '我们把录音放在桌角，从第一页开始慢慢翻。',
        '声音刚好在最后一页停下。连彩虹出现的时机都对了。',
      ],
      [
        '留一页安静的云',
        { project: 13, mood: 4, energy: -3 },
        '我在最后一页画了一朵很小的白云。想象里的雨也可以没有声音。',
        '学生们翻到最后一页时，真的安静了一会儿。',
      ],
    ],
    [
      '没有领走的信封',
      '给一位成年船员准备的脚印一直没人来取。许言建议，在信封背面画一幅小小的提示。',
      'med',
      16,
      [
        '让她添一幅画',
        { bond: 7, mood: 6, energy: -3 },
        '我找来两支颜色不同的笔。那个信封上，第一次长出一双脚。',
        '信封被人领走了。桌上留了一张今天的鞋印，几乎占满一整页。',
      ],
      [
        '写下当年的故事',
        { project: 14, energy: -6 },
        '我把那天值夜班的记忆写了下来。第一声啼哭时，恰好有人推门。',
        '来取信的人说，母亲讲的版本里，推门的人其实是他父亲。',
      ],
    ],
    [
      '果园的尽头',
      '女儿问起画上那条消失的小路。我记得母亲说过尽头有间小屋，却不记得屋顶的颜色了。',
      'farm',
      1,
      [
        '让林澜补上颜色',
        { bond: 9, mood: 5, energy: -3 },
        '女儿选了和农场舱门一样的颜色。这样，我们都认得回家的路。',
        '画上的小路现在通向一扇舱门。女儿把它贴在梨树旁边。',
      ],
      [
        '给屋顶留一点空白',
        { project: 12, mood: 4, energy: -3 },
        '我在屋顶上留了一块没涂的纸。有些记忆本来就是白色的。',
        '林澜说，那一块空白看上去很像落在屋顶的雪。',
      ],
    ],
    [
      '车轮总是偏向一边',
      '父亲在门口等我开口求助。我差一点就能自己找出小车跑偏的原因。',
      'shop',
      3,
      [
        '请他只提示一步',
        { bond: 8, skill: 4, energy: -4 },
        '父亲没碰我的车，只让我低下头，从车轮一样高的地方看。',
        '我发现一只轮子高了一点。父亲看见直线的车辙，悄悄竖起了拇指。',
      ],
      [
        '自己再试五次',
        { project: 16, energy: -8 },
        '我在地板上画了五条起跑线。第四次的时候，它终于走直了。',
        '父亲把那四条车辙拍了下来。他说失败的三次也要一起留着。',
      ],
    ],
    [
      '地图上空出的地方',
      '白桃说，地图上忘了画她放玩具的小篮子。可是把篮子画上去，就挡住了升降梯。',
      'lounge',
      24,
      [
        '请她自己画个小标记',
        { bond: 9, mood: 5, energy: -3 },
        '她在角落画了一个很小的太阳。现在谁都知道玩具放在哪里。',
        '白桃把地图带到托育角，教别人怎样找到那个小太阳。',
      ],
      [
        '为玩具另画一层',
        { project: 14, energy: -5 },
        '我翻到背面，画了一张专门给小朋友用的地图。',
        '现在地图的背面比正面更受欢迎了。',
      ],
    ],
    [
      '第八种颜色',
      '爸爸说彩虹只有七种颜色。可是我还有一支没用过的橙色笔。',
      'hab',
      5,
      [
        '再加一条橙色',
        { project: 14, mood: 5, energy: -3 },
        '我的彩虹比爸爸的多一条。我们一起数了两遍。',
        '爸爸把这张彩虹放在了夜灯下面。',
      ],
      [
        '把橙色笔递给爸爸',
        { bond: 10, social: 6, energy: -3 },
        '我请爸爸画一颗太阳。太阳比所有的颜色都大。',
        '爸爸把太阳剪下来，贴在了我的床头。',
      ],
    ],
  ];

  // Subsequent scenes are tied to family, a current assignment, health, or age.
  // A cue uses {other} for a living participant selected once when the story starts.
  const laterDecisions = {
    sleep: [
      '一盏忘记关的灯',
      '熄灯以后，{other}还在窗前写东西。明天我得很早起床。',
      'hab',
      0,
      [
        '留下来陪一会儿',
        { bond: 7, social: 9, energy: -8 },
        '我们把小灯调暗了一档，聊到第二次报时。',
        '早晨打开柜子，里面有张折好的纸条。“昨晚，谢谢。”',
      ],
      [
        '道声晚安再回床上',
        { energy: 14, mood: 3, social: -3 },
        '我指了指自己的铺位，把剩下的安静留给了对方。',
        '今天醒得比闹钟早，甚至来得及慢慢喝完一杯温水。',
      ],
    ],
    rest: [
      '难得的空当',
      '值班表上忽然多出一段空白。{other}约我去观景厅，我也有点想回自己的床铺。',
      'lounge',
      0,
      [
        '一起去看星光',
        { bond: 7, mood: 9, energy: -6 },
        '我们并排坐在窗边，给最暗的那颗星取了一个新名字。',
        '后来我独自路过窗边，还是能找到那颗星。',
      ],
      [
        '留给一次长午睡',
        { energy: 16, health: 2, social: -4 },
        '我把闹钟调迟了一点。醒来的时候，舱里的灯光刚好变暖。',
        '多睡的那一会儿，让我在交班时也有心情开个玩笑。',
      ],
    ],
    family: [
      '一张褪色的合照',
      '{other}翻出一张旧照片。角落里有个人我们都不认得，背面的字也快看不清了。',
      'hab',
      0,
      [
        '和家人挨个辨认',
        { bond: 9, social: 7, energy: -5 },
        '我们问遍了几位老人，靠一枚小小的袖标认出了照片里的人。',
        '我把名字写在照片背面。这次最好用不容易褪色的笔。',
      ],
      [
        '把它画成一幅新画',
        { project: 12, mood: 6, energy: -6 },
        '不清楚的地方我就空着，留下一个可以继续讲故事的位置。',
        '今天有人来认出了那位船员，顺手替我补上了一只旧工具箱。',
      ],
    ],
    mentor: [
      '轮到我来回答',
      '{other}把一本磨损的旧手册放在我面前，翻到曾经最难学会的那一页。',
      'lounge',
      0,
      [
        '把这一步讲回去',
        { bond: 8, skill: 3, energy: -5 },
        '我照着自己的理解把过程讲了一遍。在最后一步，我们都笑了。',
        '原来当年老师也在同一页犯过错。旁边那处浅浅的擦痕就是证据。',
      ],
      [
        '补上自己的做法',
        { project: 11, skill: 4, energy: -8 },
        '我在空白处画了一个新图例，把绕远路的那一步标了出来。',
        '手册被人借走了。借阅卡上多了一个年轻的名字。',
      ],
    ],
    grief: [
      '空着的座位',
      '餐厅里那把椅子还空着。{other}端着一杯热水，问我想不想说点什么。',
      'mess',
      0,
      [
        '讲讲从前的事',
        { bond: 8, mood: 10, social: 6 },
        '我只记得一件很小的事。那天有人把最后一块面包悄悄留给了我。',
        '同一张桌边，今天又多放了一小块面包。',
      ],
      [
        '安静地坐一会儿',
        { energy: 9, mood: 8 },
        '热水慢慢变温。我们一直坐到餐厅的灯换了颜色。',
        '桌边空下来的位置，今天没有那么刺眼了。',
      ],
    ],
    heirloom: [
      '旧物的新位置',
      '{other}看见我从柜里取出一件纪念物，问起它最早是谁的。',
      'hab',
      0,
      [
        '讲完所有的名字',
        { bond: 9, social: 6, energy: -5 },
        '我们一代一代地念起那些名字。有几个人，原来我从没见过。',
        '最早那位主人的名字，被写在了盒子最醒目的位置。',
      ],
      [
        '为它做一张来历卡',
        { project: 12, skill: 3, energy: -6 },
        '我在卡片上画出它走过的每一个舱室。',
        '卡片底下还空着几行，将来应该会有人接着写。',
      ],
    ],
    book: [
      '从前的课本',
      '{other}在旧课本里夹了一张纸，纸上的小人和我画的几乎一样。',
      'lounge',
      0,
      [
        '一起把故事画完',
        { bond: 9, social: 7, energy: -4 },
        '我们一个画窗外，一个画窗里，纸上的人终于有了家。',
        '隔壁班的人也添了一笔。今天的窗外多出一颗彗星。',
      ],
      [
        '再添一页新故事',
        { project: 15, energy: -6 },
        '我翻到下一页，画了两个人从同一扇舱门出发。',
        '老师请我站到前面，讲一讲他们后来去了哪里。',
      ],
    ],
    class: [
      '第一张值班表',
      '{other}拿来一张空白值班表，问我最想跟谁上第一班岗。',
      'lounge',
      0,
      [
        '去看看家人的工作',
        { bond: 8, skill: 3, energy: -4 },
        '第一次见到家人工作的样子。原来他们也有需要问别人的时候。',
        '我在值班表下面写了几个问题，等下一次轮到我再问。',
      ],
      [
        '选一间陌生的舱室',
        { skill: 6, project: 8, energy: -8 },
        '我选了从来没有走进去过的那扇门。里面的人先请我坐下。',
        '今天学会的那句交班用语，我到晚饭时还记得。',
      ],
    ],
    child: [
      '一张星星贴纸',
      '只剩一颗会发光的星星。{other}说，我可以决定把它贴在哪里。',
      'hab',
      0,
      [
        '贴在两张床中间',
        { bond: 9, social: 6 },
        '现在两个人都能看见星星。',
        '熄灯后，小小的一点亮光还留在我们中间。',
      ],
      [
        '贴在自己的画上',
        { project: 14, mood: 6 },
        '画里的夜晚终于有了一颗真的星星。',
        '我把画举得很高，星星真的飞起来了。',
      ],
    ],
    elder: [
      '听我慢慢说',
      '{other}带来一支录音笔，想知道我第一天上班时最担心什么。',
      'lounge',
      0,
      [
        '讲一件出过的糗事',
        { bond: 8, social: 8, energy: -4 },
        '我讲到自己的第一件制服穿反了。录音里，两个人笑了很久。',
        '那段笑声没有被剪掉。年轻人说，听了以后没那么怕第一天了。',
      ],
      [
        '留下一份交班清单',
        { skill: 4, project: 10, energy: -6 },
        '我慢慢列出五项最容易忘的事。第一项是记得吃饭。',
        '今天有人拿着那张清单，回来提醒我该吃午饭了。',
      ],
    ],
    hab: [
      '旧床帘',
      '{other}希望留住一面打了好几个补丁的床帘。换下来以后，可以继续拿它做什么？',
      'hab',
      0,
      [
        '给每人缝一个小袋',
        { bond: 7, social: 8, energy: -7 },
        '旧帘子被裁成几个大小不一的布袋。每一只都有一块不同的补丁。',
        '我看见有人把布袋挂在床头，里面装着两张家人的照片。',
      ],
      [
        '试做一块隔音垫',
        { skill: 5, project: 6, energy: -6 },
        '折几次，里面再塞一点旧衣的内衬。门板合上的声音轻了许多。',
        '有人问我，隔壁那扇门什么时候也能安上同样的软垫。',
      ],
    ],
    farm: [
      '收获前的小叶子',
      '{other}指着栽培架边的小叶子，说它的形状很像一颗心。再过一班，就到了收获的日子。',
      'farm',
      0,
      [
        '压进两人的书签',
        { bond: 8, mood: 6, energy: -3 },
        '我们各做了一枚书签，凑在一起时正好是一片完整的叶子。',
        '翻书的时候闻到了一点很淡的青草味。',
      ],
      [
        '把它画进观察手册',
        { skill: 4, project: 10, energy: -6 },
        '我留了半页纸，只为画清楚那几道淡淡的叶脉。',
        '来上课的孩子们很快在手册里认出了心形的叶子。',
      ],
    ],
    bridge: [
      '观景窗的倒影',
      '{other}说，夜里看过去，玻璃上有一颗星总跟着自己移动。',
      'bridge',
      0,
      [
        '带对方找出光源',
        { bond: 8, skill: 3, energy: -5 },
        '原来那颗星是领口的一枚反光扣。我们把它叫作随身携带的星星。',
        '今天走廊里多了几颗会走动的星星。',
      ],
      [
        '把倒影画在星图上',
        { project: 12, mood: 5, energy: -5 },
        '我在私人的星图上加了一个不属于任何星座的小点。',
        '有人问起那颗星的坐标。我指了指自己的胸口。',
      ],
    ],
    med: [
      '体检单背面',
      '一位刚离开诊室的孩子把一张画塞进了登记册。{other}认得画上的那个大人。',
      'med',
      0,
      [
        '一起把画送到本人手里',
        { bond: 8, social: 7, energy: -5 },
        '接过画的人端详了很久，说自己的头发明明没有这么少。',
        '第二天，诊室里多了一张画。画上的大人长出了头发。',
      ],
      [
        '把它贴到候诊区',
        { project: 11, mood: 7, energy: -3 },
        '我问过孩子的意思，把画贴在了座椅旁边。',
        '今天等候的人，已经有人学着在单子的背面画画。',
      ],
    ],
    mess: [
      '一张小菜单',
      '{other}说，如果能把餐厅开成一家真正的小店，今天的第一道菜应该叫什么？',
      'mess',
      0,
      [
        '请大家来取名字',
        { bond: 7, social: 9, energy: -5 },
        '一张纸传完两张桌子，菜名已经比做法长了三行。',
        '票数最高的名字是“趁热吃”。我把它写在了菜单头一行。',
      ],
      [
        '用家里的旧称呼',
        { project: 12, mood: 6, energy: -3 },
        '我写下一句家里人才懂的叫法，旁边补上两行小字。',
        '晚饭时，有人读出了那个名字。好像许多年没听见过的家乡话。',
      ],
    ],
    lounge: [
      '同一个问题',
      '几个学生把同一个问题投了三次。{other}笑着问，是该先回答，还是先让他们猜一猜。',
      'lounge',
      0,
      [
        '邀请大家各说一个答案',
        { bond: 6, social: 8, energy: -5 },
        '起初只有一个学生举手。过了半节课，连窗边看书的人也加入了。',
        '白板上留着九个答案。有人说，最喜欢的是第十个还没写出来的。',
      ],
      [
        '先演示一次',
        { skill: 5, project: 7, energy: -7 },
        '我找来一只杯子和两张纸，把最难说明的地方演给他们看。',
        '第二天，有个孩子用自己的办法又演了一次。',
      ],
    ],
    power: [
      '机器的节奏',
      '{other}说，值班室里的低鸣很适合用来打拍子。我们发现每隔一会儿，节奏就会变一点。',
      'power',
      0,
      [
        '把节奏记在纸上',
        { skill: 5, project: 6, energy: -5 },
        '我在每个变化的地方做了一个小记号，发现它和换班的时刻刚好重合。',
        '新来的值班员照着那张纸，第一次听出了负载的变化。',
      ],
      [
        '和同伴敲一段节拍',
        { bond: 9, mood: 6, energy: -4 },
        '手指轻敲桌面，低鸣声刚好落在空出来的拍子里。',
        '经过值班室的时候，有人在门外悄悄敲了两下。',
      ],
    ],
    shop: [
      '扳手柄上的凹槽',
      '{other}发现我惯用的扳手磨出一个小小的凹槽。换一个新柄并不难。',
      'shop',
      0,
      [
        '把旧柄留给学徒',
        { bond: 8, mood: 5, energy: -4 },
        '我把手柄放进学习用的零件盒。凹槽刚好能说明手指放在哪里。',
        '学徒第一次拿起那支工具，手指就落在了熟悉的位置。',
      ],
      [
        '照着手型修一把新柄',
        { skill: 5, project: 8, energy: -7 },
        '这回我先握了一块软泥，再照着留下的形状修边。',
        '今天用了一整班，掌心那块常常发红的地方终于没有疼。',
      ],
    ],
    water: [
      '一只起雾的观察窗',
      '{other}在观察窗的雾气上画了一个小太阳。几分钟以后，它慢慢变成了一条河。',
      'water',
      0,
      [
        '一起把河画完',
        { bond: 8, mood: 6, energy: -4 },
        '我们在玻璃上添了两座桥。水珠绕过桥洞，走到了最下面。',
        '有人经过那面窗，给桥上加了一位打伞的人。',
      ],
      [
        '记下水珠落下的时间',
        { skill: 5, project: 7, energy: -6 },
        '我给几颗水珠编号，等它们沿着同一条线流下去。',
        '下班时我才发现，手册里除了读数，还多画了一条小河。',
      ],
    ],
  };

  const storyData = (p, ref) => (ref.key === 'opening' ? firstDecisions[p.id - 1] : laterDecisions[ref.key]);
  // Only materialize an unseen story when its resident is inspected. A year jump
  // can pass thousands of unobserved offers. Their windows still advance daily.
  function storyRef(s, p) {
    if (!alive(p)) return null;
    if (p.story && p.story.expires > s.now && alive(get(s, p.story.other))) return p.story;
    if (p.storyDay == null || midnight(p.storyDay) + 2880 <= s.now || p.age < 3) return null;
    return offerStory(s, p, false, p.storyDay);
  }
  function activeStory(s, p) {
    const ref = storyRef(s, p);
    if (!ref) return null;
    const data = storyData(p, ref),
      q = get(s, ref.other);
    const personName = (line) => {
      let text = line.replaceAll('{other}', q.name);
      if (ref.key === 'opening') {
        const original = starters[q.id - 1]?.[0];
        if (original && original !== q.name) text = text.replaceAll(original, q.name);
      }
      return text;
    };
    const text = personName(data[1]);
    const effects = {
      mood: '心情',
      social: '社交',
      energy: '体力',
      health: '健康',
      skill: skills[data[2]],
      project: '心愿',
      bond: '亲密度',
    };
    const choices = data.slice(4).map(([label, buff], index) => {
      const values = [];
      for (const [attr, v] of Object.entries(buff)) {
        const key = attr === 'project' && p.progress >= 100 ? 'mood' : attr;
        const value = key === attr ? v : Math.sign(v) * Math.ceil(Math.abs(v) / 2);
        const exists = values.find((item) => item.key === key);
        if (exists) exists.value += value;
        else values.push({ key, value });
      }
      const desc = values.map(({ key, value }) => effects[key] + ' ' + (value > 0 ? '+' : '') + value).join(' · ');
      return { id: ref.id + '-' + index, label: personName(label), desc };
    });
    return { id: ref.id, title: data[0], text, room: data[2], expires: ref.expires, choices, targetId: q.id };
  }
  function stories(s, id) {
    const p = get(s, id),
      story = activeStory(s, p);
    return story ? [story] : [];
  }
  function offerStory(s, p, first = false, d = dayOf(s.now)) {
    let key = 'opening',
      other = null;
    if (first && firstDecisions[p.id - 1]) other = get(s, firstDecisions[p.id - 1][3]);
    if (!alive(other)) {
      const family = [p.partner, ...p.parents, ...p.children].map((id) => get(s, id)).filter(alive);
      const mentor = get(s, p.mentor);
      const ongoing = works(p) ? p.work : 'rest';
      const candidates =
        p.age < 6
          ? ['child']
          : p.age < 18
            ? ['book', 'class']
            : p.age >= 68
              ? ['elder', 'rest', 'sleep']
              : [ongoing, 'rest', 'sleep'];
      if (p.age >= 6 && family.length) candidates.push('family');
      if (p.age >= 6 && alive(mentor) && p.age < 68) candidates.push('mentor');
      if (p.age >= 6 && p.keepsakes?.length) candidates.push('heirloom');
      const filtered = candidates.filter((k) => !p.lastStories?.includes(k));
      const pool = filtered.length ? filtered : candidates;
      key =
        p.griefUntil > s.now && p.age >= 6 && !p.lastStories?.includes('grief')
          ? 'grief'
          : pool[mix(p.id, d) % pool.length];
      if (key === 'family') other = family[mix(p.id, d, 4) % family.length];
      else if (key === 'mentor') other = mentor;
      else if (key === 'child' || key === 'class') other = family.find((q) => q.age >= 18);
      if (!other) {
        let best = -1;
        for (const q of s.crew) {
          if (p === q || q.age < 6 || (q.age < 18 && ['class', 'child'].includes(key))) continue;
          const score = affinity(p, q) * 0.55 + (mix(p.id, q.id, d) % 54);
          if (score > best) {
            other = q;
            best = score;
          }
        }
      }
    }
    if (!alive(other)) return null;
    const uid = 's' + p.id + 'd' + d + 'k' + key + 'p' + other.id;
    const ref = { key, id: uid, other: other.id, expires: first ? s.now + 4320 : midnight(d) + 2880 };
    if (first) {
      p.story = ref;
      p.nextStory = d + 4 + (mix(p.id, d, 13) % 5);
    }
    return ref;
  }
  function choose(s, id, choiceId) {
    const p = get(s, id),
      story = activeStory(s, p);
    if (!story) return result(false, '这段小事已经过去了。');
    const index = story.choices.findIndex((c) => c.id === choiceId);
    if (index === -1) return result(false, '请选择眼前这件事的一个答复。');
    const events = [],
      ref = storyRef(s, p),
      data = storyData(p, ref),
      q = get(s, ref.other);
    const [label, buff, reaction, echo] = data[4 + index];
    const completed = p.progress >= 100;

    for (const [key, amount] of Object.entries(buff)) {
      const v = key === 'project' && completed ? Math.sign(amount) * Math.ceil(Math.abs(amount) / 2) : amount;
      if (key === 'skill') p.skills[story.room] = bounded(p.skills[story.room] + v);
      else if (key === 'bond') {
        bond(p, q, v);
        q.mood = bounded(q.mood + 3);
      } else if (key === 'project' && !completed) fulfill(s, p, v, events, false);
      else {
        const bar = key === 'project' ? 'mood' : key;
        p[bar] = bounded(p[bar] + v);
      }
    }
    const note = reaction.replaceAll('{other}', q.name);
    journal(p, s.now, note, 'story');
    if (buff.bond) journal(q, s.now, '和' + p.name + '一起留下了“' + story.title + '”的记忆。', 'story');
    p.lastStories = [ref.key, ...(p.lastStories || [])].slice(0, 3);
    p.echo = {
      day: dayOf(s.now) + 1 + (mix(p.id, s.now, 8) % 2),
      text: echo.replaceAll('{other}', q.name),
      title: story.title,
      room: story.room,
    };
    p.story = null;
    p.storyDay = null;
    emit(events, s, p, 'story', story.title + ' · ' + label, note, story.room);
    return result(true, note, events);
  }
  function updateStories(s, p, d, events) {
    if (p.echo && p.echo.day <= d) {
      journal(p, s.now, p.echo.text, 'story');
      emit(events, s, p, 'story', p.echo.title + ' · 后来', p.echo.text, p.echo.room);
      p.echo = null;
    }
    if (p.story && p.story.expires <= s.now) p.story = null;
    if (p.age >= 3 && d >= (p.nextStory ?? 0)) {
      p.storyDay = d;
      p.nextStory = d + 4 + (mix(p.id, d, 13) % 5);
    }
  }

  function canFamily(s, p, q) {
    if (!q || p.partner !== q.id || q.partner !== p.id) return '需要两人先成为伴侣。';
    if (p.familyPlan || q.familyPlan) return '已经登记了育儿计划。';
    if (Math.min(p.age, q.age) < 22 || Math.max(p.age, q.age) > 60) return '共同照护者须在 22 至 60 岁之间。';
    if (p.health < 58 || q.health < 58) return '等两人的健康都恢复到 58 以上。';
    if (Math.min(p.mood, q.mood) < 50 || affinity(p, q) < 80) return '需要双方心情达到 50，亲密度达到 80。';
    if (Math.max(p.lastBaby, q.lastBaby) + 730 > dayOf(s.now)) return '等家里最小的孩子满两岁。';
    if (s.crew.length + s.plans.length >= s.capacity) return '船上没有空余铺位。';
    if (s.env.safe < 0.66 || s.env.medical < 0.5) return '先恢复生命保障和医疗条件。';
    return '';
  }
  function canPartner(s, p, q) {
    if (p.age < 20 || q.age < 20) return '双方都需要年满 20 岁。';
    if (p.partner || q.partner) return '已有伴侣。';
    if (Math.abs(p.age - q.age) > 24) return '两人的生活阶段相距太远。';
    if (closeKin(s, p, q)) return '家人之间不能缔结伴侣关系。';
    if (affinity(p, q) < 72) return '亲密度达到 72 后，双方才愿意认真考虑。';
    if (Math.min(p.mood, q.mood) < 42) return '等两人都有心情谈这件事。';
    if (p.griefUntil > s.now || q.griefUntil > s.now) return '先给彼此一些时间处理失去亲人的悲伤。';
    return '';
  }
  function lessonRoom(teacher, student) {
    const preferred = teacher.age >= 68 ? null : teacher.work;
    if (preferred && teacher.skills[preferred] >= 40 && teacher.skills[preferred] - student.skills[preferred] >= 6)
      return preferred;
    let best = null,
      delta = 5.9;
    for (const key of roomIDs) {
      const gain = teacher.skills[key] - student.skills[key];
      if (teacher.skills[key] >= 40 && gain > delta) {
        best = key;
        delta = gain;
      }
    }
    return best;
  }
  function actions(s, id, otherId) {
    const p = get(s, id),
      q = otherId != null ? get(s, otherId) : null;
    if (!alive(p) || (otherId != null && (!alive(q) || q === p))) return [];
    const out = [];
    const busy = p.task ? '先完成或取消当前安排。' : q?.task ? q.name + '正在执行另一项安排。' : '';
    function add(id, label, desc, minutes, room, reason = '', pose = 'stand', extras = {}) {
      const why = busy || reason || '';
      out.push({ id, label, desc, minutes, room, disabled: !!why, reason: why, pose, ...extras });
    }
    const tired = p.health < 30 ? '请先去医疗舱休养。' : p.energy < 14 ? '先休息一下，恢复体力。' : '';
    if (!q) {
      if (p.request && p.request.expires > s.now) {
        const req = p.request,
          guest = get(s, req.targetId);
        const why = !alive(guest)
          ? '现在无法赴约。'
          : guest.task
            ? guest.name + '正在忙。'
            : guest.pose === 'sleep'
              ? guest.name + '正在睡觉，醒来后再约。'
              : '';
        add('favor', req.label, req.desc + ' 完成后亲密度提高 12。', req.minutes, req.room, why, 'talk', {
          targetId: req.targetId,
        });
      }
      if (p.age >= 3) {
        const completed = p.progress >= 100;
        const stage = p.project.steps[Math.floor(p.progress / 25)] || '';
        add(
          'project',
          completed ? '开始新心愿' : '推进心愿',
          completed ? '把完成的心愿收入纪念册，开始新计划。' : stage + '。提高心愿进度，完成后永久提升工作效率。',
          p.age < 6 ? 35 : p.age < 18 ? 60 : 90,
          p.project.room,
          tired,
          p.age < 18 ? 'read' : poses[p.project.room],
        );
      }
      if (works(p)) {
        add('work', '专心工作', '在' + rooms[p.work] + '值守，提高岗位熟练度。', 120, p.work, tired, poses[p.work]);
        add(
          'train',
          '岗位训练',
          '练习' + skills[p.work] + '，提高岗位技能。训练期间不计入值班人力。',
          90,
          p.work,
          tired,
          'read',
        );
      } else if (p.age >= 6) {
        add(
          'train',
          p.age >= 68 ? '整理经验' : '自主学习',
          '梳理课堂笔记，积累知识与技能。',
          60,
          'lounge',
          tired,
          'read',
        );
      }
      add(
        'meal',
        p.age < 3 ? '安排喂养' : '去吃饭',
        '用一份热餐补充饱腹度。实际恢复取决于食物和饮水供应。',
        35,
        'mess',
        s.env.food <= 0.04 ? '餐厅暂时没有可用的食物。' : '',
        'eat',
      );
      add('rest', '回舱休息', '安静睡一会儿，恢复约 25 点体力。', 120, 'hab', '', 'sleep');
      if (p.age >= 6)
        add(
          'exercise',
          '锻炼身体',
          '进行轻量运动，消耗体力，改善健康和心情。',
          45,
          'hab',
          p.health < 55 ? '身体还不适合运动。' : p.energy < 28 ? '体力达到 28 后再锻炼。' : '',
          'exercise',
        );
      add('relax', p.age < 6 ? '听故事' : '看星空', '在观景窗边安静坐一会儿，放松心情。', 50, 'lounge', '', 'sit');
      add(
        'doctor',
        '接受检查',
        '检查并处理不适。医疗条件良好时，可缩短康复时间。',
        55,
        'med',
        s.env.medical < 0.05 ? '医疗设备暂不可用。' : '',
        'sit',
      );
      return out;
    }
    const small = Math.min(p.age, q.age) < 6;
    const quiet = q.pose === 'sleep' ? q.name + '正在睡觉，醒来后再约。' : '';
    add(
      'chat',
      small ? '讲个故事' : '聊聊近况',
      small ? '讲一个熟悉的故事，增加安全感和亲密度。' : '彼此听听今天的见闻。社交和亲密度提高。',
      35,
      small ? 'hab' : 'lounge',
      quiet,
      'talk',
    );
    add(
      'share',
      '一起用餐',
      '分享一份热餐，补充双方的饱腹度。亲密度提高 8。',
      45,
      'mess',
      quiet || (s.env.food < 0.1 ? '先补足餐厅的食物。' : ''),
      'eat',
    );
    add(
      'support',
      '陪伴一会儿',
      '留下来陪' + q.name + '，缓解低落和孤独，亲密度提高 6。',
      50,
      q.health < 45 ? 'med' : 'hab',
      quiet,
      'talk',
    );
    const memento = transferable(p, q);
    if (memento && q.age >= 6) {
      add(
        'gift',
        '托付纪念物',
        '把“' + memento.name + '”交给' + q.name + '，传下' + skills[memento.room] + '的经验。',
        50,
        'lounge',
        quiet ||
          ((q.keepsakes?.length ?? 0) >= 4
            ? '对方的纪念柜已满。'
            : affinity(p, q) < 50
              ? '亲密度达到 50 后可托付。'
              : ''),
        'talk',
      );
    }
    if (p.age >= 18 && q.age >= 6) {
      const room = lessonRoom(p, q);
      add(
        'mentor',
        '传授经验',
        room
          ? '教' + q.name + '练习' + skills[room] + '，成为对方的导师。'
          : '需要有一项技能达到 40，且比对方高 6 点。',
        90,
        room || p.work,
        quiet || tired || (!room ? '目前没有足够的技能差距。' : ''),
        'talk',
        { skill: room },
      );
    }
    if (q.age >= 18 && p.age >= 6) {
      const room = lessonRoom(q, p);
      add(
        'learn',
        '请教技能',
        room
          ? '跟随' + q.name + '练习' + skills[room] + '，提升技能并结为师徒。'
          : '需要对方有一项技能达到 40，且比你高 6 点。',
        90,
        room || q.work,
        quiet || tired || (!room ? '对方暂时没有合适的技能可以传授。' : ''),
        'read',
        { skill: room },
      );
    }
    if (p.age >= 20 && q.age >= 20 && !familyTie(s, p, q) && !p.partner && !q.partner && !closeKin(s, p, q)) {
      add(
        'partner',
        '结为伴侣',
        '谈谈对未来的打算。双方亲密度达到 72 后可以共同生活。',
        90,
        'lounge',
        quiet || canPartner(s, p, q),
        'talk',
      );
    }
    if (p.partner === q.id) {
      add(
        'family',
        '登记育儿计划',
        '向船上育儿中心申请共同抚养孩子，约九个月后迎接新成员。',
        90,
        'med',
        quiet || canFamily(s, p, q),
        'talk',
      );
    }
    return out;
  }

  function act(s, id, actionId, targetId) {
    const p = get(s, id);
    if (!alive(p)) return missing();
    if (p.task) return result(false, '先完成或取消当前安排。');
    let desc,
      q = null;
    if (actionId === 'visit') {
      if (!validRoom(targetId)) return result(false, '找不到这个舱室。');
      desc = { id: 'visit', label: '在' + rooms[targetId] + '停留', room: targetId, pose: 'stand', minutes: 45 };
    } else {
      const directedTraining = actionId === 'train' && validRoom(targetId);
      const guest = actionId === 'favor' || directedTraining ? undefined : targetId;
      desc = actions(s, id, guest).find((item) => item.id === actionId);
      if (!desc) return result(false, '这项安排目前不可用。');
      if (desc.disabled) return result(false, desc.reason);
      if (directedTraining) {
        desc.room = targetId;
        desc.label = '练习' + skills[targetId];
      }
      if ((desc.targetId ?? guest) != null) q = get(s, desc.targetId ?? guest);
    }
    if (q && (!alive(q) || q.task)) return result(false, '对方暂时没有空。');
    if (actionId === 'project' && p.progress >= 100) {
      continueProject(p);
      desc.room = p.project.room;
      desc.pose = p.age < 18 ? 'read' : poses[desc.room];
      desc.label = '推进心愿';
    }
    const label = actionId === 'project' ? p.project.steps[Math.floor(p.progress / 25)] : desc.label;
    const task = {
      id: actionId,
      label,
      since: s.now,
      until: s.now + desc.minutes,
      room: desc.room,
      targetId: q?.id ?? null,
      ownerId: p.id,
      pose: desc.pose,
    };
    if (desc.skill) task.skill = desc.skill;
    if (actionId === 'favor') task.promise = { ...p.request };
    p.task = task;
    refresh(s, p);
    if (q) {
      const guestPose = actionId === 'learn' ? 'talk' : actionId === 'mentor' ? 'read' : task.pose;
      q.task = { ...task, label: '和' + p.name + desc.label, targetId: p.id, pose: guestPose };
      refresh(s, q);
    }
    return result(true, p.name + '已安排' + desc.label + '，用时 ' + desc.minutes + ' 分钟。');
  }
  // Reserve one object until its owner's visit ends. The ship system handles costs.
  function pastime(s, id, room, objectId, choiceIndex) {
    const p = get(s, id),
      item = global.Pastimes?.[room]?.find((x) => x.id === objectId);
    if (!alive(p) || !item || !item.choices[choiceIndex]) return result(false, '这项活动暂时不可用。');
    if (p.task) return result(false, '先完成或取消当前安排。');
    if (p.age < item.age) return result(false, '适合 ' + item.age + ' 岁及以上的居民。');
    const label = item.choices[choiceIndex].label;
    p.task = {
      id: 'pastime',
      label,
      room,
      pose: item.pose,
      since: s.now,
      until: s.now + item.minutes,
      ownerId: p.id,
      targetId: null,
      objectId,
      choiceIndex,
    };
    refresh(s, p);
    return result(true, p.name + '将去' + rooms[room] + '，' + label + '。');
  }
  function release(s, p) {
    const task = p.task;
    if (!task) return;
    const other = get(s, task.targetId);
    p.task = null;
    if (other?.task && other.task.ownerId === task.ownerId && other.task.since === task.since) {
      other.task = null;
      refresh(s, other);
    }
    refresh(s, p);
  }
  function cancel(s, id) {
    const p = get(s, id);
    if (!alive(p)) return missing();
    if (!p.task) return result(false, '没有需要取消的安排。');
    release(s, p);
    return result(true, p.name + '恢复了原来的日程。');
  }
  function follow(s, id) {
    const p = get(s, id);
    if (!alive(p)) return missing();
    s.focus = p.id;
    return result(true, '正在跟随' + p.name + '。');
  }
  function assign(s, id, room, shift) {
    const p = get(s, id);
    if (!alive(p)) return missing();
    if (!works(p)) return result(false, '只有 18 至 67 岁的居民可以独立值班。');
    room = room ?? p.work;
    shift = shift == null ? p.shift : Number(shift);
    if (!validRoom(room) || !Number.isInteger(shift) || shift < 0 || shift > 2)
      return result(false, '请选择有效的岗位和班次。');
    if (p.task?.id === 'work') return result(false, '请先完成或取消这段专心工作。');
    if (p.work === room && p.shift === shift) return result(true, '已经在这个岗位和班次。');
    const previous = p.work;
    p.work = room;
    p.shift = shift;
    p.role = jobs[room];
    p.manualUntil = dayOf(s.now) + 365 * 10;
    const label = rooms[room] + ' · ' + shifts[shift];
    journal(
      p,
      s.now,
      (previous === room ? '新班次' : '换岗第一天') + '，今天起在' + rooms[room] + '上' + shifts[shift] + '。',
      'job',
    );
    refresh(s, p);
    return result(true, p.name + '已调至' + label + '。');
  }
  function rename(s, id, name) {
    const p = get(s, id);
    if (!alive(p)) return missing();
    if (typeof name !== 'string') return result(false, '请输入名字。');
    name = name.trim().replace(/ +/g, ' ');
    if (!name || Array.from(name).length > 12 || !/^[\p{L}\p{M}\p{N}·. -]+$/u.test(name) || !/[\p{L}]/u.test(name))
      return result(false, '名字需要含有文字，最多 12 个字符。');
    if (s.crew.concat(s.archive).some((q) => q !== p && q.name === name))
      return result(false, '请换一个没有重名的名字。');
    if (p.name === name) return result(true, '名字没有变化。');
    const old = p.name;
    p.name = name;
    for (const q of s.crew) {
      if (q.bio.includes(old)) q.bio = q.bio.replaceAll(old, name);
      if (q.project.key === 'original') {
        for (const key of ['thought', 'ending', 'title']) q.project[key] = q.project[key].replaceAll(old, name);
        q.project.steps = q.project.steps.map((step) => step.replaceAll(old, name));
        schedules.delete(q);
      }
    }
    for (const q of s.crew) {
      if (q.request?.targetId === p.id) q.request.desc = q.request.desc.replace(old, name);
      if (q.task?.targetId === p.id) {
        q.task.label = q.task.label.replace(old, name);
        refresh(s, q);
      }
    }
    journal(p, s.now, '从今天起，我叫' + name + '。以前的署名是' + old + '。', 'name');
    return result(true, '已将' + old + '改名为' + name + '。');
  }
  function adjust(s, id, deltas, note) {
    const p = get(s, id),
      events = [];
    if (!alive(p)) return missing();
    for (const key of needs) if (Number.isFinite(deltas?.[key])) p[key] = bounded(p[key] + deltas[key]);
    if (note) journal(p, s.now, String(note).slice(0, 180), 'incident');
    if (p.health <= 0) die(s, p, events, '事故');
    else refresh(s, p);
    return result(true, '状态已更新。', events);
  }
  function remember(s, id, text, type = 'note') {
    const p = get(s, id);
    if (!p) return missing();
    if (!String(text || '').trim()) return result(false, '没有可记录的内容。');
    journal(p, s.now, String(text).slice(0, 180), type);
    return result(true, '已写入个人日志。');
  }

  function improve(p, room, amount) {
    const before = p.skills[room];
    if (p.traits.includes('机灵') || (p.traits.includes('好奇') && room !== p.work)) amount *= 1.13;
    if (p.traits.includes('手巧') && (room === 'shop' || room === 'hab')) amount *= 1.15;
    p.skills[room] = bounded(before + amount * (1 - before / 125));
    return round(p.skills[room] - before);
  }
  function addMemory(p, text) {
    p.legacy.unshift(text);
    if (p.legacy.length > 14) p.legacy.length = 14;
  }
  function fulfill(s, p, amount, events, directed) {
    if (p.progress >= 100) return false;
    const previous = Math.floor(p.progress / 25);
    p.progress = bounded(p.progress + amount);
    if (p.progress < 100) {
      if (directed || Math.floor(p.progress / 25) !== previous) {
        journal(
          p,
          s.now,
          '今天花了些时间' +
            p.project.steps[previous] +
            '。' +
            (Math.floor(p.progress / 25) !== previous
              ? '接下来该' + p.project.steps[Math.floor(p.progress / 25)] + '了。'
              : ''),
          'project',
        );
      }
      return false;
    }
    p.completed++;
    p.projectBonus = clamp(p.projectBonus + 2, 0, 10);
    p.mood = bounded(p.mood + 13);
    p.personalDays = 0;
    addMemory(p, p.project.title);
    createKeepsake(s, p);
    journal(p, s.now, p.project.ending, 'project');
    if (directed || p.completed === 1 || p.id === s.focus) {
      emit(
        events,
        s,
        p,
        'project',
        '心愿达成 · ' + p.name,
        p.project.title + '。' + p.project.ending,
        p.project.room,
      );
    }
    return true;
  }
  function complete(s, p, events, env) {
    const t = p.task;
    if (!t || t.ownerId !== p.id) return;
    const q = get(s, t.targetId);
    let text = '',
      title = '',
      type = 'action',
      special = false;
    switch (t.id) {
      case 'project': {
        const amount = 15 + Math.floor(p.skills[p.project.room] / 18) + (p.traits.includes('细心') ? 2 : 0);
        special = fulfill(s, p, amount, events, true);
        p.mood = bounded(p.mood + 5);
        improve(p, p.project.room, 1.4);
        title = '心愿有了进展';
        text = p.project.title + '，完成度 ' + Math.floor(p.progress) + '%。';
        type = 'project';
        break;
      }
      case 'work': {
        const gain = improve(p, p.work, 1.9);
        title = '值守结束';
        text = '完成两小时值守，' + skills[p.work] + '提高了 ' + gain.toFixed(1) + '。';
        break;
      }
      case 'meal':
        p.hunger = bounded(p.hunger + 9 * env.food);
        p.mood = bounded(p.mood + 3 * env.food);
        text = env.food > 0.8 ? '吃完热餐，连最后一点汤汁也没剩下。' : '今天的份量不多，饭后还有些饿。';
        break;
      case 'rest':
        p.energy = bounded(p.energy + 9 * env.comfort + 3);
        p.health = bounded(p.health + 1.2 * env.comfort * env.clinical);
        text = '睡了一阵。醒来再听见通风声，觉得心里很踏实。';
        break;
      case 'exercise':
        p.health = bounded(p.health + 3.5 * env.clinical);
        p.energy = bounded(p.energy - 5);
        p.mood = bounded(p.mood + 6);
        text = '做完最后一组练习，手臂发酸，可心情轻松多了。';
        break;
      case 'relax':
        p.mood = bounded(p.mood + 10);
        p.social = bounded(p.social + 4);
        text = p.age < 6 ? '故事讲完了，还想再听一遍。' : '坐在窗前看星光，心里的事慢慢静了下来。';
        break;
      case 'train': {
        const gain = improve(p, t.room, 6);
        title = '练习结束';
        text = '练习了' + skills[t.room] + '，技能提高 ' + gain.toFixed(1) + '。';
        break;
      }
      case 'doctor': {
        const gain = env.clinical * (p.illness ? 16 : 10);
        p.health = bounded(p.health + gain);
        p.mood = bounded(p.mood + 4);
        if (p.illness && env.clinical >= 0.48) p.illness = null;
        title = '检查结束';
        text = p.health < 45 ? '医生建议继续休养，先别忙着回去工作。' : '检查结束，拿到了新的健康记录。';
        break;
      }
      case 'visit':
        text = roomVisits[t.room];
        break;
      case 'pastime': {
        const item = global.Pastimes?.[t.room]?.find((x) => x.id === t.objectId),
          c = item?.choices[t.choiceIndex];
        if (!c) {
          text = roomVisits[t.room];
          break;
        }
        for (const [k, n] of Object.entries(c.needs)) if (needs.includes(k)) p[k] = bounded(p[k] + n);
        if (c.skill > 0) improve(p, t.room, c.skill);
        title = p.name + ' · ' + item.object;
        text = c.note;
        journal(p, s.now, text, 'pastime');
        const e = emit(events, s, p, 'pastime', title, text, t.room);
        e.item = item.id;
        e.choice = t.choiceIndex;
        special = true;
        break;
      }
      case 'chat': {
        const spoken = conversation(s, p, q);
        p.social = bounded(p.social + 12);
        q.social = bounded(q.social + 12);
        p.mood = bounded(p.mood + 4);
        q.mood = bounded(q.mood + 4);
        const delta = 7 + (p.traits.includes('健谈') ? 2 : 0);
        bond(p, q, delta);
        type = 'bond';
        title = p.name + '与' + q.name + '的谈话';
        text = spoken;
        journal(q, s.now, p.name + '肯坐下来听我讲完今天的事。', 'bond');
        break;
      }
      case 'share':
        bond(p, q, 8);
        type = 'bond';
        title = '一起用餐';
        for (const r of [p, q]) {
          r.mood = bounded(r.mood + 5);
          r.social = bounded(r.social + 9);
        }
        text = '和' + q.name + '一起吃饭。下次还给彼此留个座。';
        journal(q, s.now, '这顿饭有' + p.name + '坐在对面，比平常热闹。', 'bond');
        break;
      case 'support':
        bond(p, q, 6);
        type = 'bond';
        title = '陪伴';
        q.mood = bounded(q.mood + 15);
        q.social = bounded(q.social + 15);
        p.social = bounded(p.social + 6);
        if (q.griefUntil > s.now) q.griefUntil = Math.max(s.now, q.griefUntil - 1440 * 6);
        text = '在' + q.name + '身边坐了很久。有些事不必急着说出来。';
        journal(q, s.now, '有' + p.name + '在身边，今天没那么难熬。', 'bond');
        break;
      case 'favor':
        bond(p, q, 12);
        type = 'bond';
        title = '约定完成 · ' + t.promise.title;
        p.request = null;
        for (const r of [p, q]) {
          r.mood = bounded(r.mood + 9);
          r.social = bounded(r.social + 12);
        }
        text = t.promise.ending;
        journal(q, s.now, '和' + p.name + '一起' + t.promise.label + '。' + text, 'bond');
        break;
      case 'gift': {
        const item = transferable(p, q);
        type = 'legacy';
        title = '纪念物交接';
        text = item ? transfer(s, p, q, item, true) : '这件纪念物已经有了新的去处。';
        special = true;
        emit(events, s, p, type, title, text, t.room);
        break;
      }
      case 'mentor':
      case 'learn': {
        const teacher = t.id === 'mentor' ? p : q,
          learner = teacher === p ? q : p;
        const lesson = t.skill;
        const gain = improve(learner, lesson, 6 + teacher.skills[lesson] * 0.035);
        learner.mentor = teacher.id;
        bond(p, q, 7);
        teacher.mood = bounded(teacher.mood + 6);
        learner.mood = bounded(learner.mood + 5);
        type = 'mentor';
        title = '师徒交接';
        text = teacher.name + '教' + learner.name + '练习' + skills[lesson] + '，技能提高 ' + gain.toFixed(1) + '。';
        journal(q, s.now, text, type);
        break;
      }
      case 'partner': {
        const obstacle = canPartner(s, p, q);
        if (obstacle) {
          text = obstacle;
          title = '暂缓约定';
          break;
        }
        unite(s, p, q, events);
        special = true;
        break;
      }
      case 'family': {
        const obstacle = canFamily(s, p, q);
        if (obstacle) {
          text = obstacle;
          title = '暂缓育儿计划';
          break;
        }
        startPlan(s, [p, q], events, true);
        special = true;
        break;
      }
    }
    if (!special) {
      if (t.id !== 'project') journal(p, s.now, text, type);
      emit(events, s, p, type, title || p.name + ' · ' + t.label, text, t.room);
    }
    release(s, p);
  }

  function unite(s, p, q, events) {
    p.partner = q.id;
    q.partner = p.id;
    setBond(p, q, Math.max(84, affinity(p, q) + 7));
    for (const r of [p, q]) {
      const other = r === p ? q : p;
      r.mood = bounded(r.mood + 12);
      journal(r, s.now, '和' + other.name + '约好，从今往后一起过日子。', 'family');
      addMemory(r, '与' + other.name + '结为伴侣');
    }
    emit(events, s, p, 'family', '新的家庭', p.name + '和' + q.name + '决定共同生活。', 'lounge');
  }
  function startPlan(s, parents, events, manual = false) {
    const d = dayOf(s.now),
      due = d + int(s, 264, 281);
    const plan = { parents: parents.map((p) => p.id), due, manual };
    s.plans.push(plan);
    s.lastPlanDay = d;
    for (const p of parents) {
      p.familyPlan = { parents: [...plan.parents], due };
      journal(p, s.now, '今天登记了育儿计划。还有约九个月，得给小床腾个位置。', 'family');
    }
    const label = parents.map((p) => p.name).join('和');
    emit(events, s, parents[0], 'family', '育儿计划获准', label + '将在约九个月后迎来孩子。', 'med');
  }
  function birth(s, plan, events, env) {
    const parents = plan.parents.map((id) => get(s, id)).filter(alive);
    if (!parents.length || env.air < 0.25 || s.crew.length >= s.capacity) {
      plan.due = dayOf(s.now) + 30;
      for (const p of parents) if (p.familyPlan) p.familyPlan.due = plan.due;
      return false;
    }
    const child = resident(s, null, parents);
    child.health = bounded(child.health - (1 - env.medical) * 16);
    s.crew.push(child);
    s.births++;
    s.lastBornDay = dayOf(s.now);
    s.generation = Math.max(s.generation, child.generation);
    for (const p of parents) {
      p.familyPlan = null;
      p.lastBaby = dayOf(s.now);
      for (const id of p.children) {
        const sib = get(s, id);
        if (alive(sib)) setBond(sib, child, 65);
      }
      p.children.push(child.id);
      p.mood = bounded(p.mood + 12);
      setBond(p, child, int(s, 84, 96));
      journal(p, s.now, '今天迎来了' + child.name + '。我把名字一笔一画写进家里的纪念册。', 'birth');
      addMemory(p, '迎来' + child.name);
    }
    refresh(s, child);
    emit(
      events,
      s,
      child,
      'birth',
      '第 ' + child.generation + ' 代 · ' + child.name + '出生',
      parents.map((p) => p.name).join('和') + '迎来了孩子。船上现有 ' + s.crew.length + ' 位居民。',
      'med',
    );
    return true;
  }
  function die(s, p, events, cause) {
    if (!alive(p)) return;
    const position = s.crew.indexOf(p);
    if (position < 0) return;
    refresh(s, p);
    const location = p.room;
    if (p.task) release(s, p);
    p.deadAt = s.now;
    p.health = 0;
    p.onDuty = false;
    p.pose = 'sleep';
    p.activity = '已故';
    p.request = null;
    p.familyPlan = null;
    p.illness = null;
    p.story = null;
    p.echo = null;
    s.crew.splice(position, 1);
    s.archive.push(p);
    s.deaths++;
    const letter = cause === '年老' ? '安静地走完了一生。' : '因' + cause + '离世。';
    journal(p, s.now, p.name + '在 ' + p.age + ' 岁时' + letter, 'death');
    emit(
      events,
      s,
      p,
      'death',
      '悼念 ' + p.name,
      p.age + ' 岁的' + p.name + letter + (p.legacy.length ? '纪念册里留下了“' + p.legacy[0] + '”。' : ''),
      location,
    );
    passKeepsakes(s, p, events);
    let successor = null,
      best = -1;
    for (const q of s.crew) {
      const close = familyTie(s, p, q),
        score = affinity(p, q);
      if (close || score >= 70 || q.mentor === p.id) {
        q.mood = bounded(q.mood - (close ? 18 : 9));
        q.griefUntil = s.now + 1440 * (close ? 42 : 18);
        journal(q, s.now, '今天告别了' + p.name + '。见面时说过的话，还在耳边。', 'death');
      }
      if (q.partner === p.id) {
        q.partner = null;
        q.formerPartners.push(p.id);
        p.formerPartners.push(q.id);
      }
      if (q.mentor === p.id) q.mentor = null;
      if (q.request?.targetId === p.id) q.request = null;
      if (q.story?.other === p.id) {
        q.story = null;
        q.nextStory = dayOf(s.now) + 2;
      }
      const rank = (p.children.includes(q.id) ? 200 : close ? 110 : 0) + score + (works(q) ? 50 : 0);
      if (rank > best) {
        best = rank;
        successor = q;
      }
    }
    p.partner = null;
    if (s.focus === p.id) s.focus = successor?.id ?? null;
    for (let i = s.plans.length - 1; i >= 0; i--) {
      const plan = s.plans[i];
      if (!plan.parents.includes(p.id)) continue;
      plan.parents = plan.parents.filter((id) => id !== p.id);
      if (!plan.parents.length) s.plans.splice(i, 1);
      else
        for (const id of plan.parents) {
          const q = get(s, id);
          if (alive(q) && q.familyPlan) q.familyPlan.parents = [...plan.parents];
        }
    }
    // Death records are complete profiles; the binding graph points only to numeric IDs.
    p.diary = p.diary.slice(0, 10);
  }

  const demand = {
    hab: 1,
    farm: 2.4,
    bridge: 2.5,
    med: 2.6,
    mess: 1.7,
    lounge: 1.1,
    power: 3,
    shop: 1.9,
    water: 2.6,
  };
  function vacancies(s, except) {
    const counts = {};
    for (const key of roomIDs) counts[key] = [0, 0, 0];
    for (const p of s.crew) if (p !== except && works(p)) counts[p.work][p.shift]++;
    return counts;
  }
  function selectPosition(s, p) {
    const counts = vacancies(s, p);
    let best = -Infinity,
      work = 'hab',
      shift = 0;
    for (const key of roomIDs) {
      const [a, b, c] = counts[key],
        n = a + b + c;
      const score = (demand[key] / (1 + n)) * 5 + (n === 0 ? 9 : 0) + p.skills[key] * 0.036 + rand(s) * 0.7;
      if (score > best) {
        best = score;
        work = key;
        const weights = [a + rand(s) * 0.25, b + 0.19 + rand(s) * 0.3, c + 0.5 + rand(s) * 0.38];
        shift = weights.indexOf(Math.min(...weights));
      }
    }
    return { work, shift };
  }
  function fillVacancy(s, room, day) {
    const counts = vacancies(s);
    if (counts[room].some(Boolean)) return;
    let best = null,
      score = -1;
    for (const p of s.crew) {
      if (!works(p) || p.manualUntil > day || p.task || counts[p.work].reduce((x, y) => x + y, 0) < 2) continue;
      const weight = (counts[p.work].reduce((x, y) => x + y, 0) / demand[p.work]) * 10 + p.skills[room] * 0.5;
      if (weight > score) {
        score = weight;
        best = p;
      }
    }
    if (best) {
      best.work = room;
      best.shift = 0;
      best.role = jobs[room];
      best.skills[room] = Math.max(38, best.skills[room]);
      journal(best, s.now, '轮到我接过' + rooms[room] + '的值班牌了。', 'job');
      refresh(s, best);
    }
  }
  function birthday(s, p, d, events) {
    const age = Math.floor((d - p.birthDay) / 365);
    if (age === p.age) return;
    p.age = age;
    if (age === 6) {
      p.role = '学生';
      p.work = 'lounge';
      if (p.project.key === 'nursery') newProject(p, 'student');
      for (const id of p.parents) {
        const parent = get(s, id);
        if (parent) improve(p, parent.work, 9);
      }
      journal(p, s.now, '第一天上学。老师让我坐在靠近窗户的地方。', 'school');
      emit(events, s, p, 'school', '第一堂课', p.name + '满六岁了，今天去观景厅上学。', 'lounge');
    } else if (age === 18) {
      const job = selectPosition(s, p);
      p.work = job.work;
      p.shift = job.shift;
      p.role = jobs[p.work];
      p.skills[p.work] = Math.max(p.skills[p.work], int(s, 43, 59));
      p.lastPromotion = d;
      if (p.project.key === 'student' || p.project.key === 'nursery') newProject(p, p.work);
      addMemory(p, '成为' + p.role);
      journal(p, s.now, '今天独立接过值班牌。第一班在' + rooms[p.work] + '。', 'adult');
      emit(
        events,
        s,
        p,
        'adult',
        '成年 · ' + p.name,
        p.name + '开始在' + rooms[p.work] + '担任' + p.role + '，上' + shifts[p.shift] + '。',
        p.work,
      );
    } else if (age === 68) {
      const former = p.work;
      if (p.task?.id === 'work') release(s, p);
      p.role = '退休船员';
      p.work = 'lounge';
      p.shift = 0;
      addMemory(p, '从' + rooms[former] + '退休');
      journal(p, s.now, '今天最后一次签了交班表。明天起，我愿意带带年轻人。', 'retirement');
      emit(
        events,
        s,
        p,
        'retirement',
        '交出值班牌',
        p.name + '从' + rooms[former] + '退休，今后仍可以带学生。',
        former,
      );
      fillVacancy(s, former, d);
    } else if (age === 1 || age % 10 === 0 || p.id === s.focus) {
      journal(p, s.now, '今天满 ' + age + ' 岁。又在船上走过了完整的一年。', 'birthday');
    }
    refresh(s, p);
  }
  function socialReview(s, d, env, events) {
    const live = s.crew;
    if (!live.length) return;
    // Acquaintances who share work or routines gradually form bonds. Established
    // households and close friends are remembered even after occupations change.
    for (const p of live) {
      if (p.age < 5) continue;
      const q = pick(s, live);
      if (q === p || q.age < 5) continue;
      const close = p.partner === q.id || p.parents.includes(q.id) || p.children.includes(q.id);
      const knows = affinity(p, q);
      const common = p.work === q.work || p.shift === q.shift;
      if (close || common || knows >= 48) {
        const diff = env.safe < 0.45 ? -0.4 : common ? 1.7 : 0.8;
        const max = close ? 98 : common ? 85 : 76;
        if (knows < max || diff < 0) bond(p, q, diff);
      } else if (knows > 30) bond(p, q, -0.45);
    }
    if (d >= s.nextUnion) {
      s.nextUnion = d + int(s, 285, 565);
      const eligible = live.filter(
        (p) => p.age >= 22 && p.age < 61 && !p.partner && !p.task && p.mood >= 50 && p.griefUntil < s.now,
      );
      let best = -1,
        pair = null;
      for (let i = 0; i < eligible.length; i++)
        for (let j = i + 1; j < eligible.length; j++) {
          const p = eligible[i],
            q = eligible[j],
            gap = Math.abs(p.age - q.age);
          if (gap > 14 || closeKin(s, p, q)) continue;
          const score = affinity(p, q) - gap * 1.5 + rand(s) * 18;
          if (score > best) {
            best = score;
            pair = [p, q];
          }
        }
      if (pair && best >= 38) unite(s, pair[0], pair[1], events);
    }
    if (d >= s.nextMentor) {
      s.nextMentor = d + int(s, 85, 165);
      for (const p of live) {
        if (p.age < 7 || p.age >= 32 || (p.mentor && alive(get(s, p.mentor)))) continue;
        let mentor = null,
          score = -1;
        for (const q of live) {
          if (q.age < p.age + 8 || q.age < 22 || q.age > 83 || q === p) continue;
          const ranking = q.skills[p.work] + affinity(p, q) * 0.38 + rand(s) * 12;
          if (ranking > score) {
            score = ranking;
            mentor = q;
          }
        }
        if (mentor) {
          p.mentor = mentor.id;
          bond(p, mentor, 9);
          journal(p, s.now, mentor.name + '答应带我学习。第一课是记住上次出错的地方。', 'mentor');
          journal(mentor, s.now, '接下了带' + p.name + '学习的任务。', 'mentor');
          if (p.id === s.focus || mentor.id === s.focus)
            emit(events, s, p, 'mentor', '新导师', mentor.name + '开始指导' + p.name + '。', p.work);
        }
      }
    }
    if (env.safe < 0.7 || env.medical < 0.55 || env.comfort < 0.42 || live.length + s.plans.length >= s.capacity)
      return;
    // As families age, the nursery prioritizes keeping several school cohorts aboard.
    // A single consenting guardian can also raise a child with the ship's nursery.
    const expected = Math.max(2, Math.round(s.capacity * 0.9));
    const pending = live.length + s.plans.length;
    const minors = live.filter((p) => p.age < 18).length + s.plans.length;
    const targetMinors = Math.max(3, Math.ceil((expected * 18) / 81));
    let spacing = Math.ceil((365 * 83) / expected);
    if (pending < expected - 4) spacing = Math.max(430, Math.floor(spacing * 0.57));
    else if (pending < expected - 1) spacing = Math.floor(spacing * 0.82);
    if (minors < targetMinors - 2) spacing = Math.min(spacing, 560);
    if (pending >= expected && minors >= targetMinors) spacing = Math.ceil(spacing * 1.32);
    if (d - s.lastPlanDay < spacing) return;
    const suitable = live.filter(
      (p) =>
        p.age >= 22 &&
        p.age <= 60 &&
        !p.familyPlan &&
        p.health >= 58 &&
        p.mood >= 50 &&
        p.lastBaby <= d - 730 &&
        !p.task,
    );
    let parents = null,
      best = -Infinity;
    for (const p of suitable) {
      const q = get(s, p.partner);
      const joint = alive(q) && suitable.includes(q) && !canFamily(s, p, q);
      if (!joint && p.partner) continue;
      const score = (joint ? 16 : 0) - Math.abs(p.age - 31) * 0.53 - p.children.length * 8 + rand(s) * 9;
      if (score > best) {
        best = score;
        parents = joint ? [p, q] : [p];
      }
    }
    if (parents) startPlan(s, parents, events);
  }
  const illnesses = ['睡眠紊乱', '腰背劳损', '短暂眩晕', '肩颈不适', '肠胃不适'];
  function medicalReview(s, p, d, events, env) {
    if (p.illness && p.illness.until <= s.now) {
      journal(p, s.now, p.illness.name + '已经缓解，终于可以照常过日子了。', 'recovery');
      p.illness = null;
    }
    if (d < p.nextHealthCheck || p.illness) return;
    p.nextHealthCheck = d + int(s, 320, 940);
    if (rand(s) > 0.29 + (p.age >= 68 ? 0.2 : 0) + Math.max(0, 0.84 - env.medical) * 0.52) return;
    const severe = rand(s) < 0.13;
    const name = p.age < 6 ? '身体不适' : pick(s, illnesses);
    p.illness = { name, severe, until: s.now + 1440 * int(s, severe ? 4 : 2, severe ? 11 : 5) };
    p.health = bounded(p.health - (severe ? 18 : 8));
    p.mood = bounded(p.mood - 5);
    journal(p, s.now, '今天有些' + name + '，想早点结束手里的事。', 'illness');
    if (p.id === s.focus || severe)
      emit(events, s, p, 'illness', '需要休养', p.name + '出现' + name + '，可以安排医疗检查。', 'med');
  }
  function dayBoundary(s, events, env) {
    const d = dayOf(s.now);
    for (let i = s.crew.length - 1; i >= 0; i--) {
      const p = s.crew[i];
      if (d >= p.birthDay + (p.age + 1) * 365) birthday(s, p, d, events);
      if (d >= p.naturalEnd || p.health <= 0) {
        const role = works(p) ? p.work : null;
        die(s, p, events, d >= p.naturalEnd ? '年老' : failureCause(env));
        if (role) fillVacancy(s, role, d);
        continue;
      }
      if (p.illness || d >= p.nextHealthCheck) medicalReview(s, p, d, events, env);
      if (p.story || p.echo || d >= p.nextStory) updateStories(s, p, d, events);
      if (p.request && p.request.expires <= s.now && p.task?.id !== 'favor') p.request = null;
      if (p.age >= 6 && !p.request && d >= p.nextFavor) newFavor(s, p);
      if (p.age >= 3) {
        if (p.progress >= 100) {
          p.personalDays++;
          if (p.personalDays >= 365) {
            continueProject(p);
            p.personalDays = 0;
          }
        } else if ((d + p.id * 13) % 7 === 0 && p.health > 55 && p.energy > 10 && p.mood > 40) {
          fulfill(s, p, (p.completed ? 0.12 : 1.6) * (p.traits.includes('耐心') ? 1.14 : 1), events, false);
        }
      }
      if ((d + p.id * 7) % 30 === 0) {
        if (works(p)) {
          if (p.skills[p.work] < 94) improve(p, p.work, 0.56);
          if (p.mentor && alive(get(s, p.mentor)) && p.skills[p.work] < 82) improve(p, p.work, 0.19);
        } else if (p.age >= 6 && p.age < 18) {
          improve(p, pick(s, roomIDs), 1.4);
          const mentor = get(s, p.mentor);
          if (alive(mentor)) improve(p, mentor.work, 0.45);
        }
      }
      const writes = d < 3 ? (p.id + d) % 2 === 0 : (d + p.id) % (d < 24 ? 6 : 23) === 0;
      if (writes && p.age >= 6 && (!p.diary.length || s.now - p.diary[0].minute > (d < 3 ? 480 : 4320)))
        dailyNote(s, p, d);
    }
    for (let i = s.plans.length - 1; i >= 0; i--)
      if (s.plans[i].due <= d && birth(s, s.plans[i], events, env)) s.plans.splice(i, 1);
    if (d >= s.nextReview) {
      s.nextReview = d + 60;
      socialReview(s, d, env, events);
    }
  }

  const failureCause = (env) =>
    env.air < 0.6
      ? '供氧不足'
      : env.water < 0.4
        ? '缺水'
        : env.food < 0.55
          ? '长期营养不足'
          : env.power < 0.2
            ? '舱内失温'
            : '健康状况恶化';
  function moodTarget(p, env, minute) {
    return (
      p.moodBase +
      (p.social - 65) * 0.14 +
      (p.health - 85) * 0.15 +
      (p.hunger - 65) * 0.08 +
      (p.energy - 65) * 0.1 +
      (p.partner ? 2 : 0) +
      p.projectBonus * 0.4 -
      env.load -
      (p.griefUntil > minute ? 13 : 0) -
      (p.illness ? 5 : 0)
    );
  }
  function minuteNeeds(p, env, now) {
    const asleep = p.kind === 'sleep',
      eating = p.kind === 'meal',
      social = p.kind === 'social';
    const exertion = p.kind === 'exercise',
      care = p.kind === 'care';
    const recovery = (0.68 + 0.32 * env.comfort) * (0.7 + 0.3 * env.power);
    const resilience = p.traits.includes('坚韧') ? 0.9 : 1;
    p.energy = clamp(
      p.energy +
        (asleep ? 0.126 * recovery : care ? 0.035 : (exertion ? -0.105 : p.onDuty ? -0.059 : -0.044) * resilience),
    );
    const portions = env.food * (0.65 + 0.35 * env.water);
    const digest = 0.64 + 0.5 * (1 - p.hunger / 100);
    p.hunger = clamp(p.hunger + (eating ? 0.66 * portions * digest : asleep ? -0.029 : -0.058));
    const sociability = p.traits.includes('寡言') ? 0.68 : p.traits.includes('开朗') ? 1.16 : 1;
    const company = (social ? 0.155 : eating ? 0.039 : 0) * (0.29 + 0.96 * (1 - p.social / 100));
    const isolation = (social || eating ? 0 : asleep ? 0.003 : 0.016) * sociability;
    p.social = clamp(p.social + company - isolation);
    const starvation = Math.max(
      p.hunger < 5 ? 0.47 : p.hunger < 15 ? 0.11 : 0,
      p.hunger < 44 ? env.nutrition * 0.47 : 0,
    );
    const fatigue = p.energy < 4 ? 0.28 : p.energy < 12 ? 0.1 : 0;
    const baseHeal = care ? 2.4 : asleep ? 0.13 : exertion ? 0.11 : 0.008;
    const recoveryRate =
      (starvation > 0 || env.exposure > 0.08 ? Math.min(0.025, baseHeal) : baseHeal) * env.clinical;
    const target = 98 - Math.max(0, p.age - 48) * 0.38 - (p.illness ? 8 : 0);
    const penalty = env.exposure + starvation + fatigue + (p.illness && env.medical < 0.15 ? 0.11 : 0);
    p.health = clamp(p.health + ((p.health < target ? recoveryRate : 0) - penalty) / 60);
    const targetMood = moodTarget(p, env, now);
    p.mood = clamp(p.mood + (targetMood - p.mood) * 0.00113 + (social ? 0.006 : exertion ? 0.012 : 0));
  }
  function conversations(s) {
    const d = dayOf(s.now),
      hour = Math.floor(minuteOf(s.now) / 60);
    const table = {};
    for (const p of s.crew) {
      if (p.task || p.age < 4 || p.pose === 'sleep') continue;
      const q = table[p.room];
      if (!q) {
        table[p.room] = p;
        continue;
      }
      if (p.kind !== 'social' && q.kind !== 'social' && p.kind !== 'meal' && q.kind !== 'meal') continue;
      const h = mix(p.id + q.id * 239, d, hour);
      if (h % 4 === 0 && Math.min(p.mood, q.mood) < 36) {
        bond(p, q, -1.8);
        if (p.id === s.focus || q.id === s.focus) {
          journal(p, s.now, '和' + q.name + '拌了两句嘴。也许我们都该休息一下。', 'friction');
          journal(q, s.now, '没忍住对' + p.name + '说了重话。', 'friction');
        }
      } else {
        if (affinity(p, q) < 82) bond(p, q, 0.28);
        p.social = clamp(p.social + 1.6);
        q.social = clamp(q.social + 1.6);
        if (h % 7 === 0) {
          journal(
            p,
            s.now,
            '在' + rooms[p.room] + '遇到' + q.name + '。' + q.name + '说，“' + q.project.thought + '”',
            'bond',
          );
          journal(q, s.now, '和' + p.name + '在' + rooms[p.room] + '说了会儿话。', 'bond');
        }
      }
      table[p.room] = null;
    }
  }
  function advance(s, end, env, events) {
    while (s.now < end) {
      s.now++;
      const t = s.now;
      for (let i = s.crew.length - 1; i >= 0; i--) {
        const p = s.crew[i];
        minuteNeeds(p, env, t);
        if (p.health <= 0) die(s, p, events, failureCause(env));
      }
      // Both participants accrue needs before the completion effects are applied once.
      for (const p of s.crew) if (p.task?.ownerId === p.id && p.task.until <= t) complete(s, p, events, env);
      if (minuteOf(t) === 0) dayBoundary(s, events, env);
      for (const p of s.crew) {
        if (p.request && p.request.expires <= t && p.task?.id !== 'favor') p.request = null;
        if (p.next <= t || (t % 30 === 0 && !p.task && (p.health < 33 || p.energy < 11 || p.hunger < 18)))
          refresh(s, p);
      }
      if (t % 120 === 0) conversations(s);
    }
  }
  function tick(s, fromMinute, toMinute, raw) {
    const events = [];
    const end = Math.floor(Number(toMinute));
    if (!Number.isSafeInteger(end) || end <= s.now) return events;
    const env = environment(s, raw);
    s.env = env;
    advance(s, end, env, events);
    return events;
  }
  function dailyNeeds(s, p, env, d) {
    // Long time jumps sample the same local hour after a typical rotation. Health
    // damage is integrated in 24h intervals, while sleep and meals approach their
    // expected equilibrium. Full-resolution orders always complete before this step.
    const spread = mix(p.id, d, s.seed);
    const timing = p.age < 6 ? 3 : p.age < 18 ? 4 : p.age >= 68 ? 5 : p.shift;
    const energy = env.energyCycle[timing];
    const targetEnergy = clamp(energy + ((spread & 15) - 7) * 0.57 - (1 - env.power) * 20 - (1 - env.comfort) * 12);
    p.energy = bounded(p.energy + (targetEnergy - p.energy) * 0.83);
    const meal = ((spread >>> 4) & 31) - 15;
    const targetHunger = clamp(76 + meal - (1 - env.food) * 58 - (1 - env.water) * 16);
    if (env.food < 0.55) p.hunger = bounded(p.hunger - 68 * (1 - env.food / 0.62));
    else p.hunger = bounded(p.hunger + (targetHunger - p.hunger) * 0.81);
    const socialTarget = 66 + ((spread >>> 9) & 15) - (1 - env.comfort) * 23 + (p.partner ? 5 : 0);
    p.social = bounded(p.social + (socialTarget - p.social) * 0.36);
    const target = 97 - Math.max(0, p.age - 48) * 0.38 - (p.illness ? 8 : 0);
    const starvation = Math.max(p.hunger < 6 ? 10 : p.hunger < 16 ? 3 : 0, p.hunger < 44 ? env.nutrition * 10 : 0);
    const penalty = env.exposure * 24 + starvation + (p.illness && env.medical < 0.15 ? 2.5 : 0);
    const capacity = (starvation > 0 || env.exposure > 0.08 ? 0.45 : 1.9) * env.clinical;
    const heal = p.health < target ? Math.min(target - p.health, capacity) : 0;
    p.health = bounded(p.health + heal - penalty);
    const mood = moodTarget(p, env, s.now) + ((spread >>> 15) & 7) - 2.5;
    p.mood = bounded(p.mood + (mood - p.mood) * 0.76);
  }
  function skipDays(s, fromMinute, days, raw) {
    const events = [];
    if (!Number.isFinite(days) || days < 1) return events;
    const env = environment(s, raw);
    s.env = env;
    const count = Math.floor(days),
      end = s.now + count * 1440;
    if (!Number.isSafeInteger(end)) return events;
    // Keep short calendar jumps congruent with the close-up simulation. For an
    // emergency, run the first hours in detail so active treatments still matter.
    if (count <= 2 && !raw?.fast) {
      advance(s, end, env, events);
      return events;
    }
    const initial = s.now;
    const overlap = s.crew.some((p) => p.task) || (!raw?.fast && (env.exposure > 0 || env.food < 0.38));
    if (overlap) advance(s, initial + 1440, env, events);
    const hour = minuteOf(s.now) / 60;
    const wake = [4.78, 7.7, 16.5, 6.75, 6.5, 6],
      active = [16.22, 15.97, 16.08, 13.25, 14.83, 15.67];
    const energyCycle = wake.map((time, k) => {
      const h = (hour - time + 24) % 24;
      const expenditure = k >= 3 ? 2.9 : 3.12;
      const used = Math.min(h, active[k]) * expenditure;
      const recovery = h > active[k] ? (used * (h - active[k])) / (24 - active[k]) : 0;
      return 97 - used + recovery;
    });
    const dailyEnv = { ...env, energyCycle };
    while (s.now < end && s.crew.length) {
      const day = dayOf(s.now) + 1,
        next = midnight(day),
        sample = s.now + 1440;
      for (const p of s.crew) dailyNeeds(s, p, dailyEnv, day);
      s.now = next;
      dayBoundary(s, events, env);
      s.now = sample;
    }
    s.now = end;
    for (const p of s.crew) {
      if (p.request && p.request.expires <= s.now) p.request = null;
      refresh(s, p);
    }
    return events;
  }

  global.People = Object.freeze({
    jobs,
    rooms,
    shifts,
    skills,
    create,
    get,
    info,
    actions,
    act,
    pastime,
    cancel,
    follow,
    assign,
    rename,
    adjust,
    remember,
    tick,
    skipDays,
    staff,
    averageStaff,
    summary,
    stories,
    choose,
  });
})(globalThis);
