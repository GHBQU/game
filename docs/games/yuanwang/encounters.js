// 《远望号》全船事件。每组最后一项也可由日历推进时的值班组执行。
globalThis.Encounters = {
  milestones: [
    {
      id: 'between-shifts',
      day: 2,
      room: 'water',
      title: '交班时的水声',
      text: '每逢交班，循环舱地板下就响起一阵水声。掀开盖板，夹层里竟积了两百多升水。漏水恰好跨过三班的抄表时刻，单看谁的账都对得上。',
      choices: [
        {
          label: '换阀，回收冲洗用水',
          result: '新阀合上了。抽回来的水过滤后，补进了清洗水箱。',
          effects: { parts: -6, water: 160, integrity: 9 },
        },
        {
          label: '重演交班，全量净化',
          result: '两台泵同时启动的那几秒，压力曲线上冒出一个尖峰。净化机也跑完了整批积水。',
          effects: { battery: -95, water: 220, data: 7 },
        },
        {
          label: '封住支管，三班共用一张表',
          result: '那排水嘴暂时停用。交班时，两班人一起在读数下签了字。',
          effects: { integrity: -5, trust: 2 },
        },
      ],
    },
    {
      id: 'a-question-at-sea',
      day: 8,
      room: 'lounge',
      title: '寄往海边的铁盒',
      text: '档案柜里有只铁盒，挂着一张过期六十八年的船票。盒里是启航那年一群孩子写给后人的问题。有张小纸条只问了一句，“等到了那边，替我听听，浪打在什么上面？”',
      choices: [
        {
          label: '用投影和水槽上一堂海洋课',
          result: '灯影落在水槽底。每换一种岸，大家就重新听一遍浪声。',
          effects: { parts: -4, battery: -75, data: 9, mood: 3 },
        },
        {
          label: '办一桌海边的晚饭',
          result: '厨房照旧船票背面的菜单做了饭。席间，大家猜起了海水的味道。',
          effects: { food: -26, water: -90, trust: 4, mood: 6 },
        },
        {
          label: '把铁盒传一圈',
          result: '铁盒回到柜里时，多了一叠折好的纸。有人问，深海里的夜晚有多长。',
          effects: { mood: 2 },
        },
      ],
    },
    {
      id: 'false-colour',
      day: 35,
      room: 'bridge',
      title: '蓝色从哪里来',
      text: '孩子们每天经过的那张星港 b 海报，蓝得像一颗玻璃珠。新领航员查了图像底稿，发现海的颜色是启航前的画师挑的。今夜，望远镜正好能避开母星的眩光。',
      choices: [
        {
          label: '调暗公共照明，观测整夜',
          result: '新光谱上出现了水汽的迹象。云层下面有没有海，还看不清。',
          effects: { battery: -145, data: 12, mood: -2 },
        },
        {
          label: '制一幅带观测依据的新图',
          result: '每层颜色都能揭开，底下写着依据和疑点。新图旁常有人停步争论。',
          effects: { parts: -3, data: -4, trust: 6, mood: 3 },
        },
        {
          label: '注明画师和创作年份',
          result: '海报下面添了“想象图”三个字。有人头一回知道，海也可能是别的颜色。',
          effects: { trust: 2, mood: -2 },
        },
      ],
    },
    {
      id: 'place-of-birth',
      day: 180,
      room: 'hab',
      title: '出生地一栏',
      text: '半年一次的名册核对卡在了出生地。旧表只能填地球上的城市，船上出生的孩子一直沿用家人的地址。同住一舱的姐弟，一个随父，一个随母，名册上竟隔着半个地球。',
      choices: [
        {
          label: '重编名册，保留两代住址',
          result: '每份新记录都能查到出生舱段和家人留下的地名。旧档案终于也能按船上地址检索。',
          effects: { data: -6, trust: 7, mood: 3 },
        },
        {
          label: '给各家印一张迁徙图',
          result: '地球上的细线最后都汇在一艘船上。有人循着图去敲邻居的门，原来两家曾在同一条街。',
          effects: { parts: -3, battery: -60, mood: 6, trust: 3 },
        },
        {
          label: '让本人手写出生地',
          result: '名册边上多了许多笔迹。写得最多的三个字是“远望号”。',
          effects: { trust: 2 },
        },
      ],
    },
    {
      id: 'year-end-table',
      day: 365,
      room: 'mess',
      title: '新年第一桌',
      text: '新年第一餐，厨房找出一张启航时的长桌图。照图坐，掌舵的人总在正中，值夜的人要等热菜凉透才能来。餐桌已经拼好，第一锅水刚开。',
      choices: [
        {
          label: '按班次开三回热席',
          result: '同一道菜端了三回。最后一席散时，早班的人已来帮忙收桌。',
          effects: { food: -38, battery: -80, trust: 6, mood: 6 },
        },
        {
          label: '改做能送到岗上的年菜',
          result: '一只只保温盒扣进新做的送餐架。各舱隔着通话器，听见了同一声开饭。',
          effects: { parts: -5, food: -18, integrity: 7, mood: 4 },
        },
        {
          label: '把第一盘留给夜班',
          result: '夜班先来夹了菜。等他们吃完回岗，长桌中央的位子也换了人。',
          effects: { mood: 2, trust: 2 },
        },
      ],
    },
    {
      id: 'three-year-hum',
      day: 1095,
      room: 'power',
      title: '听惯了的低鸣',
      text: '三年前留下的录音里，聚变舱的低鸣比今天低了半个音。机组一直在许可范围内，轴承座上的漆却磨出了一弯新月。下一次停机检修要等很久。',
      choices: [
        {
          label: '切换备用机，换整套支座',
          result: '备用机撑过了检修。拆下来的支座有一道发亮的磨痕，正好对上那弯月牙。',
          effects: { parts: -10, battery: -90, integrity: 16, mood: 3 },
        },
        {
          label: '装振动计，逐档调速',
          result: '在两档转速之间找到了共振区。新曲线贴进了每一本值班手册。',
          effects: { parts: -4, data: 10, integrity: 6 },
        },
        {
          label: '降载运行，轮班听检',
          result: '转速降下来，声音沉了下去。夜里巡检的脚步又多了一趟。',
          effects: { integrity: -4, mood: -2 },
        },
      ],
    },
    {
      id: 'small-cohort',
      day: 2555,
      room: 'med',
      title: '涂掉姓名以后',
      text: '医疗舱攒够了七年的睡眠记录。公开报告或许能让大家同意改夜班，可在这艘小船上，只凭年龄和工种，就能认出图里那个常常整夜醒着的人。',
      choices: [
        {
          label: '只发表跨班次的汇总',
          result: '图表少了许多细节，却足以排出一轮更宽松的夜班。几位浅眠的人终于睡到了闹钟响。',
          effects: { data: -6, health: 2, trust: 5 },
        },
        {
          label: '请自愿者另做睡眠试验',
          result: '新床垫下装上了测量带。志愿者亲手勾选了愿意公开的项目。',
          effects: { parts: -5, battery: -80, data: 11, health: 1 },
        },
        {
          label: '把记录单独送还本人',
          result: '每个人都收到一封只有自己能拆的信。会议上，几位船员主动讲起了夜班。',
          effects: { trust: 2, mood: 2 },
        },
      ],
    },
    {
      id: 'scent-of-wheat',
      day: 4380,
      room: 'farm',
      title: '长得太矮的麦子',
      text: '农场连续十二年把最适合矮架的麦子留下来。如今每一株都挨不着顶灯，可老面包师翻开笔记，说以前的面粉揉到一半，整间厨房就能闻到麦香。',
      choices: [
        {
          label: '腾一排架试种旧品种',
          result: '这季少收了一排口粮。烤第一炉试验面包时，门外有人循着香味找来了。',
          effects: { food: -46, water: -155, data: 11, mood: 5 },
        },
        {
          label: '给高秆麦改装升降灯',
          result: '灯架沿着新轨道升高了。两种麦子可以挨着长，农场也多出了一层育苗空间。',
          effects: { parts: -9, battery: -75, integrity: 13, data: 6 },
        },
        {
          label: '保留矮麦，复核历年收成',
          result: '每季的株高和出粉量记进了同一张表。麦香那一栏，只能请人凭记忆打分。',
          effects: { data: 2, mood: -2 },
        },
      ],
    },
    {
      id: 'master-gauge',
      day: 7300,
      room: 'shop',
      title: '零号量规',
      text: '新做的接头在工坊严丝合缝，到了循环舱却拧不进去。二十年来，两边一直拿上一次的成品作样。封存的零号量规还在，启封就得破坏原来的保护壳。',
      choices: [
        {
          label: '开封复校，重做各舱量规',
          result: '九只新量规排在同一个盒里。新接头换到哪一舱都能拧到底。',
          effects: { parts: -9, integrity: 15, trust: 4 },
        },
        {
          label: '用光学台重测全部接头',
          result: '光带扫过磨损的螺纹。工坊找到了误差最早混进来的那批零件，还救回一盒退货。',
          effects: { battery: -115, parts: 5, data: 9 },
        },
        {
          label: '按舱分箱，逐件试配',
          result: '两边先领到了合用的接头。工作台被周转箱占了一半，临时借件得等一等。',
          effects: { integrity: -4, mood: -2 },
        },
      ],
    },
    {
      id: 'centenary',
      day: 11680,
      room: 'mess',
      title: '百岁的蛋糕模',
      text: '远望号满一百岁了。启航菜单把这一天留给了鲜奶油蛋糕，船上连一头奶牛也没有。厨房倒是找到了当年的圆模，内壁刻满了一道道分蛋糕的短线。',
      choices: [
        {
          label: '用豆乳和果酱做足一百份',
          result: '有人连吃三块，有人把自己那份冻了起来。切到最后，模子上的每一道线都用上了。',
          effects: { food: -42, water: -135, mood: 6, trust: 6 },
        },
        {
          label: '办一次全船配方赛',
          result: '搅拌机转了整整一班。最像奶油的那一碗，配方写在了百年前的菜单背面。',
          effects: { food: -23, battery: -105, data: 9, mood: 4 },
        },
        {
          label: '用圆模蒸今天的主食',
          result: '一个热气腾腾的圆盘上了桌。大家轮流给船许愿，最后一个愿望是再来一盘。',
          effects: { mood: 3 },
        },
      ],
    },
    {
      id: 'quiet-quarter',
      day: 16425,
      room: 'hab',
      title: '一个人待一会儿',
      text: '生活舱翻修，拆开两层旧隔板，露出一间图纸上早已消失的小屋。门闩在里头。候补床位的家庭想搬进去，另外十几个人联名请求，把它留给想独处的人。',
      choices: [
        {
          label: '做成人人能预约的静室',
          result: '新风管接通了。第一位使用者只预约了十分钟，进去坐着，听完了自己的呼吸。',
          effects: { parts: -6, air: -2, mood: 6, health: 2 },
        },
        {
          label: '扩大家庭铺位，另加隔音帘',
          result: '铺位旁腾出了摆书桌的地方。走廊上拉起厚帘，晚班回来的人也能安静地坐会儿。',
          effects: { parts: -10, integrity: 12, trust: 5 },
        },
        {
          label: '先当更衣间，轮流使用',
          result: '门闩重新上了油。借用的木牌挂在门外，双方都还留着最初的申请。',
          effects: { mood: 2, trust: -2 },
        },
      ],
    },
    {
      id: 'shield-inventory',
      day: 21900,
      room: 'water',
      title: '藏在墙里的水',
      text: '一张六十年前的清单把同一箱水记了两次。循环舱算它是后备水，值夜人却一直靠它挡住舱壁外的辐射。翻修已经拆到了墙根，这次只能给它定一个去处。',
      choices: [
        {
          label: '改铺旧料屏蔽层，收回水箱',
          result: '压实的旧防护板通过了检测。水箱里的存水重新净化后，正式并入了供水管路。',
          effects: { parts: -10, battery: -110, water: 350, integrity: 9 },
        },
        {
          label: '补满夹层，重绘防护图',
          result: '水面升过最后一条焊缝。新图上，最适合临时避险的地方多了两处。',
          effects: { water: -240, data: 8, health: 3, trust: 3 },
        },
        {
          label: '原地保留，划掉后备水一栏',
          result: '这箱水从未流进日用管线。两份账终于合上，墙后的铺位照旧有人安睡。',
          effects: { trust: 2 },
        },
      ],
    },
    {
      id: 'two-seventy-fives',
      day: 27375,
      room: 'lounge',
      title: '把纸对折',
      text: '有人取出一张标着“2186 年起，余程一百五十年”的航历。沿今天的日期对折，两端恰好碰在一起。纸的前半面密密麻麻挤着各家的大事，后半面只印了预定抵达日。',
      choices: [
        {
          label: '把前半卷做成口述年表',
          result: '不同的声音填上了年表的空隙。同一场停电，听起来竟像三个不同的夜晚。',
          effects: { battery: -95, data: 9, trust: 4 },
        },
        {
          label: '备好茶点，一起画长卷',
          result: '整卷纸绕着观景厅铺开。大家画下了七十五年后想见到的事，有人只画了一盘新鲜的鱼。',
          effects: { parts: -4, food: -17, mood: 6, trust: 4 },
        },
        {
          label: '把今天的事填进折痕',
          result: '折痕旁添了一行小字，“今天轮到我洗杯子。你们还用这种带把的杯子吗？”',
          effects: { mood: 2 },
        },
      ],
    },
    {
      id: 'unbroken-garden',
      day: 32850,
      room: 'farm',
      title: '两座花园的预算',
      text: '离预计抵达还有六十年。农场收到两张要求占用同一排灯架的申请。一张要为将来的密闭驻地试种高产主粮，另一张要给依然住在远望号上的人留个能散步的花园。',
      choices: [
        {
          label: '试种驻地口粮',
          result: '一轮试种结束，采收筐比计划重了不少。驻地食谱上终于能填进实测的分量。',
          effects: { water: -280, battery: -125, food: 70, data: 11 },
        },
        {
          label: '在花架间留条步道',
          result: '折叠花架撑了起来。来散步的人踩着一小段弯路，头一回在船上拐弯时看不见尽头。',
          effects: { parts: -7, food: -34, mood: 6, health: 2 },
        },
        {
          label: '维持菜架，午休时开放参观',
          result: '午后多了一批来看豆荚的人。两份试验申请一起排到了下轮预算里。',
          effects: { mood: 2, trust: -2 },
        },
      ],
    },
    {
      id: 'braking-rehearsal',
      day: 40150,
      room: 'power',
      title: '减速前的排演',
      text: '距目标还有四十年，减速程序第一次接上了实船的配电盘。演算到了最吃紧的那一刻，生活舱的照明和农场的夜间保温同时变红。值班组请求一次带负载的排演。',
      choices: [
        {
          label: '用储能阵列实测峰值',
          result: '储能表一路向下。两舱错开十几秒启动，最后一轮试验时再没有跳出红灯。',
          effects: { battery: -155, data: 12, integrity: 7 },
        },
        {
          label: '给两舱各接一条备用线',
          result: '两盏指示灯分到了不同的母线上。排演时，走廊里的人只看见灯光轻轻一晃。',
          effects: { parts: -12, data: -5, integrity: 17, trust: 6 },
        },
        {
          label: '先排演熄灯后的交班',
          result: '借着地脚灯，三班人都走完了交接路线。最后一队在拐角处耽搁了几分钟。',
          effects: { data: 2, mood: -2 },
        },
      ],
    },
    {
      id: 'uneven-ground',
      day: 45625,
      room: 'med',
      title: '一小段不平的路',
      text: '再过二十五年，或许就有人要离船勘察。医疗舱翻遍步态档案，才发现大家走了一辈子的路都一样平。训练场的一块翘边地板，已经绊倒了三个人。',
      choices: [
        {
          label: '建一条可调坡度的训练道',
          result: '活动踏板模拟出坡地和松软的岸。扶手旁排起长队，最先上去的人又回来走了一遍。',
          effects: { parts: -9, battery: -95, health: 3, data: 9 },
        },
        {
          label: '先整修全船地面和扶手',
          result: '翘边被压平，拐角添了扶手。推着餐车的人发现，杯里的水终于不再洒出来。',
          effects: { parts: -7, integrity: 13, trust: 5, health: 1 },
        },
        {
          label: '围住翘边，开一堂平衡课',
          result: '大家沿着一条旧缆绳练习落脚。最难的一段，是松开邻居的手。',
          effects: { health: 1, integrity: -4 },
        },
      ],
    },
    {
      id: 'empty-bay',
      day: 51100,
      room: 'shop',
      title: '探测器的空位',
      text: '预计十年后抵达。先遣探测器做完最后一次称重，还能带上一个小盒子。测绘组想多装一台侧视相机，领航员更想要独立信标，哪一件都得现做。',
      choices: [
        {
          label: '装相机，练习双目测绘',
          result: '两组镜头对准工坊地面，一粒螺帽也在地形图上鼓了起来。',
          effects: { parts: -8, battery: -85, data: 12, mood: 3 },
        },
        {
          label: '造两只信标，一只留船',
          result: '探测器和工坊各留一只。测试时，隔着几层舱壁也能循着信号找回工具箱。',
          effects: { parts: -10, data: -4, integrity: 13, trust: 7 },
        },
        {
          label: '留出余量，重做平衡试验',
          result: '空位封好，探测器转得很稳。测绘组在清单上圈出了现有相机的盲区。',
          effects: { data: 3, mood: -2 },
        },
      ],
    },
    {
      id: 'what-the-waves-meet',
      day: 54400,
      room: 'bridge',
      title: '浪打在什么上面',
      text: '离预计抵达已不足一年。舰桥收到一只系着旧船票的铁盒。两百多年前写下的那个问题，至今没人能答。星港 b 的亮斑正在云隙间移动，今晚只够做一轮精密观测。',
      choices: [
        {
          label: '追踪亮斑，寻找海岸线',
          result: '反光随角度变暗，又在远处亮起。领航员圈出几片值得再看的区域，岸线仍待确认。',
          effects: { battery: -150, data: 12, trust: 3 },
        },
        {
          label: '把实时影像接到每一舱',
          result: '光点从一个屏角移到另一个屏角。各舱陆续报来自己的计时，连餐厅也交了一份。',
          effects: { parts: -6, battery: -95, mood: 6, trust: 8, data: 3 },
        },
        {
          label: '照例观测，转交下一班',
          result: '交班簿里夹进那张泛黄的纸。接班人另写了一行，“如果没有岸，就听听风。”',
          effects: { trust: 2, mood: 2 },
        },
      ],
    },
  ],

  episodes: [
    {
      id: 'thin-bulkhead',
      room: 'hab',
      title: '薄墙两边',
      text: '隔板一边的人刚下夜班，另一边的人在背诵交班口令。墙里的通风管把每个字都送到枕头边。两人一起找到值班室，手里各拿一份作息表。',
      choices: [
        {
          label: '换装消声风口',
          result: '风量没变。隔壁的人喊到第三遍，睡铺上也没人翻身。',
          effects: { parts: -5, integrity: 9, health: 1 },
        },
        {
          label: '召集邻铺重排安静时段',
          result: '一圈人调了三轮闹钟，终于为睡觉的人腾出两个完整的时段。',
          effects: { mood: -2, trust: 3 },
        },
      ],
    },
    {
      id: 'harvest-on-the-floor',
      room: 'farm',
      title: '压弯的菜架',
      text: '这一茬结得太沉，最下面一层菜架已经压弯。果实离预定采收还有几天，整排抬起又要挪开正在供水的管线。厨房的人推着空车等在门边。',
      choices: [
        {
          label: '加撑杆，保住整季收成',
          result: '托架稳住了。成熟的果实分批入库，厨房连推车都多借了一辆。',
          effects: { parts: -6, water: -120, food: 65, integrity: 7 },
        },
        {
          label: '提前采收，做成酸甜小菜',
          result: '偏青的果子切成薄片，脆得能听见响。那排菜架卸了重，弯处还得修。',
          effects: { food: 28, integrity: -6, mood: 3 },
        },
        {
          label: '卸去下层，就地扶正',
          result: '几筐未熟的果实送去堆肥。腾出的横梁正好补牢了架脚。',
          effects: { integrity: 4, mood: -2 },
        },
      ],
    },
    {
      id: 'clock-vote',
      room: 'bridge',
      title: '多出来的半秒',
      text: '舰桥的两只钟差了半秒。对吃饭的人无关紧要，对一张要曝光整夜的星图却太宽了。附近几颗脉冲星都能用来校时，只是天线今晚另有安排。',
      choices: [
        {
          label: '调天线，请脉冲星校时',
          result: '一列列脉冲落在同一条线上。新星图的边角也能分清两颗挨得很近的星。',
          effects: { battery: -100, data: 10 },
        },
        {
          label: '启用一只新基准钟',
          result: '新钟接进母线。两只旧钟并排放在维修台上，供学员追查偏差。',
          effects: { parts: -6, integrity: 10, data: 4 },
        },
        {
          label: '保留时差，暂做短曝光',
          result: '长曝光项目让出了位置。值班员给每一帧短片补上了时差。',
          effects: { data: 2, mood: -2 },
        },
      ],
    },
    {
      id: 'two-lengths-of-handrail',
      room: 'med',
      title: '扶手够不到的地方',
      text: '康复训练用的扶手，坐下时总差一掌才能够到。几位船员干脆提前站起来等候。医疗舱借到一套新支架，工坊却说同样的料够给三个拐角加装握把。',
      choices: [
        {
          label: '装一套可调扶手',
          result: '在椅子上坐稳以后，伸手就能握住扶手。训练排班多容下了一组人。',
          effects: { parts: -5, health: 2, integrity: 8 },
        },
        {
          label: '给公共走道加握把',
          result: '从诊室到餐厅，沿路都能歇脚。常要搀扶家人的人给工坊送来一大壶茶。',
          effects: { parts: -4, trust: 4, mood: 3 },
        },
        {
          label: '挪动座椅，两人结伴训练',
          result: '椅子换了方向。搭档们约好了出门的时刻，有人提早半班来等。',
          effects: { health: 1, mood: -2 },
        },
      ],
    },
    {
      id: 'unclaimed-trays',
      room: 'mess',
      title: '多出来的几盘饭',
      text: '餐厅打烊，传送带上还有几盘没动过的饭。厨房按登记人数做，出勤表也没有缺席。问了一圈才知道，换班的人担心赶不上饭点，在两班都报了名。',
      choices: [
        {
          label: '做保温柜，凭餐牌取饭',
          result: '换班的人把餐牌插进柜门，回程还能领到自己的热饭。',
          effects: { parts: -4, battery: -55, integrity: 8, trust: 4 },
        },
        {
          label: '清点退餐，试订弹性份额',
          result: '厨房拿到了几班真实的用餐人数。试做的小份餐也有人抢着要。',
          effects: { food: -16, data: 5, mood: 3 },
        },
        {
          label: '设一栏迟到留餐',
          result: '留餐单上多了一个取餐时刻。下一班打烊前，最后一只盘子也空了。',
          effects: { trust: 2 },
        },
      ],
    },
    {
      id: 'missing-reel',
      room: 'lounge',
      title: '胶片少了三分钟',
      text: '观景厅放一部地球上的老纪录片。渡船刚离开码头，画面就跳到了对岸。缺掉的三分钟藏在一卷受损的备份里，今晚大家最想看的，恰恰是船走到江心的样子。',
      choices: [
        {
          label: '开修复台重扫备份',
          result: '河心升起一阵白雾。雾散时，船头有人伸手捞起了自己的帽子。',
          effects: { battery: -85, parts: -2, data: 5, mood: 5 },
        },
        {
          label: '请观众接着讲这三分钟',
          result: '有人说江里翻起了大鱼，也有人坚持渡船只是抛了锚。两种讲法都赢了掌声。',
          effects: { mood: 2 },
        },
      ],
    },
    {
      id: 'load-queue',
      room: 'power',
      title: '两张用电单',
      text: '两张用电单在同一分钟递到。工坊想烧一炉陶瓷套管，农场想给成熟区补光。聚变舱只批得出一份峰值功率，除非从储能里再拨一笔。',
      choices: [
        {
          label: '先烧套管，补光缩短一半',
          result: '出炉的套管逐个过了量规。成熟区少亮了几个小时，收成轻了一筐。',
          effects: { food: -20, parts: 7 },
        },
        {
          label: '动用储能，两边开工',
          result: '窑炉冷却时，农场也推来头一批果实。电池组留下一段陡峭的放电记录。',
          effects: { battery: -145, parts: 5, food: 38 },
        },
        {
          label: '分时供电，两边各等半班',
          result: '炉子改在夜里点火。两份交班表上都挤进了一行加班记录。',
          effects: { mood: -2, trust: 2 },
        },
      ],
    },
    {
      id: 'drawer-returns',
      room: 'shop',
      title: '退件抽屉',
      text: '退件抽屉又满了。好些零件只磨掉了一个角，按章得整件回炉。学徒把同一型号排成几组，说拆开重配，兴许能凑出几套能用的备件。',
      choices: [
        {
          label: '开检验台，逐组翻修',
          result: '检验台筛掉了两处暗伤。其余组件盖上验收章，回到了备件柜。',
          effects: { battery: -105, parts: 8, data: 4 },
        },
        {
          label: '留作拆装教具',
          result: '学徒们在旧件上拆坏几颗螺丝，找出了一个容易装反的卡扣。',
          effects: { data: 3, integrity: -4 },
        },
      ],
    },
    {
      id: 'laundry-vote',
      room: 'water',
      title: '热水排到明天',
      text: '公共洗衣槽里泡着一批满是油味的工装，下一批是家家送来的被单。按平日的热水份额，今天只够彻底洗净一批。有人已经把换洗的枕套借给了邻居。',
      choices: [
        {
          label: '加开一轮热洗',
          result: '被单和工装分开洗净。换岗时，烘干架前站满了等着收衣服的人。',
          effects: { water: -210, battery: -70, health: 1, mood: 5 },
        },
        {
          label: '接入余热，加装过滤层',
          result: '热水多撑了一轮。滤层卸下时，油污留在了最外面那一层。',
          effects: { parts: -6, integrity: 10, water: 85 },
        },
        {
          label: '工装先洗，逐户借换被单',
          result: '工装赶上了下一班。被单兜了一圈，有两家今晚要睡在不熟悉的花色里。',
          effects: { mood: -2, trust: 2 },
        },
      ],
    },
    {
      id: 'borrowed-wall',
      room: 'hab',
      title: '墙上那条铅笔线',
      text: '两家人原先说好，把相邻铺位之间的隔板挪开一点，方便一起照看孩子。如今一家想搬回去，另一家已经贴着新墙做了书架。地板上还留着旧界线。',
      choices: [
        {
          label: '沿原线装一扇折门',
          result: '门合起来，各家都有了自己的墙。门打开，孩子还可以坐在同一片地毯上。',
          effects: { parts: -6, trust: 5, integrity: 6 },
        },
        {
          label: '把书架移进公共走廊',
          result: '书架换了地方，隔板回到了铅笔线上。原本能伸手拿到的书，如今得出门借了。',
          effects: { trust: 2, mood: -2 },
        },
      ],
    },
    {
      id: 'dark-row',
      room: 'farm',
      title: '熄灯的一排',
      text: '早班来时，一排菜床的顶灯还黑着。旁边那排叶子全朝暗处倾过去，恰好遮住了检修口。成熟的叶菜可以先摘，幼苗却挨不起几次搬动。',
      choices: [
        {
          label: '架侧灯，整排换线',
          result: '侧灯把叶影投到舱壁上，接线盒终于露了出来。灯亮后，换气表的指针也往回走了。',
          effects: { parts: -7, battery: -65, air: 3, integrity: 13 },
        },
        {
          label: '提前收菜，让出检修口',
          result: '收割车多跑了一趟。灯修好了，少了大半排叶子，供氧得先动用储备。',
          effects: { food: 42, air: -2, integrity: 5 },
        },
        {
          label: '移开幼苗，轮换邻排灯具',
          result: '幼苗在过道里挤了一晚。两排灯各亮半班，坏掉的灯座暂时空着。',
          effects: { integrity: -5 },
        },
      ],
    },
    {
      id: 'frosted-optics',
      room: 'bridge',
      title: '星星拖着尾巴',
      text: '几颗基准星忽然都拖着短尾巴，方向完全相同。另一侧的镜头看得很清楚。外置检测片上蒙着薄霜，从地球带来的旧手册只写了四个字，“等霜退尽”。',
      choices: [
        {
          label: '开镜筒加热环，记录退霜',
          result: '星点慢慢收圆。值班组写下不同温度下的等待时间，夹进旧手册。',
          effects: { battery: -90, data: 8, integrity: 6 },
        },
        {
          label: '调备用镜头，交叉复测',
          result: '两边的星点重新叠合。备用镜头用了整班，轴座要提前送检。',
          effects: { data: 3, integrity: -4 },
        },
      ],
    },
    {
      id: 'dinner-bell',
      room: 'med',
      title: '呼叫铃响的时候',
      text: '晚饭一开，医疗舱的呼叫铃就响起来。卧床的人隔着门能闻见饭香，却总是全船最后吃上饭的。护士试过提前送餐，推车又会堵住换班的过道。',
      choices: [
        {
          label: '装窄餐台，单独留热食',
          result: '带轮的小桌刚好能推到床边。送餐人第一回坐下来，陪病人把汤喝完了。',
          effects: { parts: -4, food: -15, health: 2, mood: 4 },
        },
        {
          label: '腾出换班通道，改送餐顺序',
          result: '病房先吃上了饭。换班的队伍绕过餐厅，有人到岗时碗还没来得及放下。',
          effects: { trust: 3, mood: -2 },
        },
      ],
    },
    {
      id: 'empty-jars',
      room: 'mess',
      title: '罐底的一圈糖',
      text: '水果罐头刚分完，几个空罐底下还黏着厚厚一圈糖。厨房说够给下一批面包上色，农场却带了车来，急着拿干净的罐子装这季收下来的豆子。',
      choices: [
        {
          label: '洗出糖浆，赶烤一炉面包',
          result: '豆子等到了干净的罐子。刚烤好的面包外壳很薄，咬一口就掉一桌金黄的碎屑。',
          effects: { water: -95, food: -18, mood: 5 },
        },
        {
          label: '热洗封罐，先保住豆子',
          result: '干豆赶在回潮前全部入库。厨房把热洗机的余热用来烘干罐盖。',
          effects: { battery: -75, food: 35 },
        },
        {
          label: '用周转箱临时分装',
          result: '豆子装进带盖的箱子，空罐慢慢洗。厨房少了一块能转身的地方。',
          effects: { integrity: -4 },
        },
      ],
    },
    {
      id: 'familiar-errors',
      room: 'lounge',
      title: '考试只考意外',
      text: '这批学员把疏散路线背得一字不差。老师拿纸遮住图上一扇门，问门打不开该怎么走，教室里便安静了。今天恰好能借到一次全船演练的时段。',
      choices: [
        {
          label: '做一次绕行演练',
          result: '一辆餐车卡住了备用出口。大家挪走车，又试了一遍，这次连担架也顺利通过。',
          effects: { air: -2, battery: -65, data: 7, trust: 5 },
        },
        {
          label: '做能扣掉舱段的教学模型',
          result: '模型上少了两块，学员却摆出了三条能走的路。轮到老师时，他们又扣掉一块。',
          effects: { parts: -4, data: 6, mood: 3 },
        },
        {
          label: '沿路步行，给拐角作记号',
          result: '沿途添了几枚粉笔箭头。学员发现，从坐着的高度看，有一个箭头会被门把挡住。',
          effects: { data: 2 },
        },
      ],
    },
    {
      id: 'battery-winter',
      room: 'power',
      title: '发凉的电池柜',
      text: '电池柜里最靠外的一组总比邻居凉，充满后却最早掉出队列。库里有一套备用温控板，拆下的旧电池也能留给只在停电时才点亮的引路灯。',
      choices: [
        {
          label: '更新温控，恢复整组放电',
          result: '温差消了下去。搁置的那组储能重新并回日用电网，柜门上亮满了绿灯。',
          effects: { parts: -7, battery: 115, integrity: 9 },
        },
        {
          label: '拆出单元，更新引路灯',
          result: '小电池沿着应急通道排开。大柜子少了一组，灯却一直亮到了走廊尽头。',
          effects: { integrity: -6, trust: 4, parts: 2 },
        },
        {
          label: '留在柜内，单独记放电曲线',
          result: '异常的那组暂时离线。值班员记下了每次温差拉开的时刻。',
          effects: { integrity: -4, data: 2 },
        },
      ],
    },
    {
      id: 'lights-out-bench',
      room: 'shop',
      title: '打烊后的工作台',
      text: '有人想在打烊后借工作台，修两副眼镜和一只轮子不转的玩具。排队的生产单已经压到了下周。管理员捏着钥匙，担心开一次门，就得天天陪人加班。',
      choices: [
        {
          label: '划出一张居民维修台',
          result: '新台钳安在靠门的一端。修好眼镜的人没走，又帮忙把玩具轮子装正了。',
          effects: { parts: -5, trust: 5, mood: 4 },
        },
        {
          label: '拿出一班做集中修理',
          result: '生产单往后挪了半页。天亮时，领回的物件里还多了三只总也扣不紧的饭盒。',
          effects: { battery: -55, integrity: -4, mood: 6 },
        },
        {
          label: '外借手工具，轮流看管',
          result: '工具盒从宿舍这头传到那头。最后一位借用人送回来一张缺件清单。',
          effects: { mood: 2, integrity: -4 },
        },
      ],
    },
    {
      id: 'ceiling-rain',
      room: 'water',
      title: '天花板下的雨',
      text: '一到换气时分，循环舱门口就落一阵小雨。有人拿盆接了整班，水快漫到盆沿。冷凝槽的坡度变浅了，爬进去垫高槽尾，得先停半边抽风机。',
      choices: [
        {
          label: '停风垫高槽尾，疏通回水',
          result: '通风恢复时，槽里的水顺着新坡度回到了储罐。门口的地板终于干了。',
          effects: { air: -3, parts: -3, water: 190, integrity: 10 },
        },
        {
          label: '加开除湿机收集冷凝水',
          result: '集水桶一只接一只灌满。值班员找到了湿度升得最快的那段管线。',
          effects: { battery: -115, water: 245, data: 4 },
        },
        {
          label: '铺防滑垫，轮班倒接水盆',
          result: '雨还在下，路过的人已知道该迈过哪一道水迹。',
          effects: { mood: -2 },
        },
      ],
    },
    {
      id: 'private-minute',
      room: 'hab',
      title: '睡前广播',
      text: '生活舱的报时器会在熄灯前念出第二天的值班名单。有人盼着那一分钟，好知道明早能和谁碰面。另一些人说，正在休养的邻居请了几天假，整条走廊都听得出来。',
      choices: [
        {
          label: '改为床头单独提醒',
          result: '名单只在各自的床头亮起。走廊静下来以后，邻铺的人改用敲门来约早餐。',
          effects: { parts: -5, trust: 6, health: 1 },
        },
        {
          label: '只播报次日的公共活动',
          result: '熄灯前一分钟，大家听说餐厅要教人捏面团。第二天，案板边多了几双手。',
          effects: { mood: 2 },
        },
      ],
    },
    {
      id: 'garden-breath',
      room: 'farm',
      title: '给谁留这排光',
      text: '一块备用灯板从检修台回来了。叶菜区能用它多收一批鲜菜，供氧区也在等它补足光照。两排架子只隔一道过道，插头却生在相反的两端。',
      choices: [
        {
          label: '接到供氧区，延长光照',
          result: '灯下的叶片舒展开来。供氧表稳稳回升，换气站提前结束了补气。',
          effects: { battery: -85, air: 5 },
        },
        {
          label: '补给叶菜区，赶一批鲜菜',
          result: '一筐筐青菜送进了冷库。晚餐多了道脆生生的拌菜。',
          effects: { water: -170, food: 46, mood: 3 },
        },
        {
          label: '按原计划轮流借用',
          result: '两边各领了半段灯时。交接时，值班员顺手把松脱的挂钩一并紧好了。',
          effects: { integrity: 4 },
        },
      ],
    },
    {
      id: 'dust-crossing',
      room: 'bridge',
      title: '迎风面上的小点',
      text: '船首的两片计数板在短时间内都多出一串小点。前方可能横着一缕稀薄的尘带。收起外伸的观测臂最省心，测绘组却等了许久才等到这次观测角度。',
      choices: [
        {
          label: '收臂，换上新计数板',
          result: '旧板上的痕迹在显微镜下排成两束。观测臂安稳进了护罩，测绘组空等了一班。',
          effects: { parts: -4, integrity: 9, data: 5, mood: -2 },
        },
        {
          label: '转动护板，保留观测窗口',
          result: '护板追着尘带转过一小段弧。观测按时完成，边缘留下了几道浅痕。',
          effects: { battery: -110, integrity: -5, data: 12 },
        },
        {
          label: '全数收拢，靠内置仪表值守',
          result: '几阵细小的撞击过后，计数逐渐回落。原定的观测窗口已经过去。',
          effects: { mood: -2 },
        },
      ],
    },
    {
      id: 'long-wait',
      room: 'med',
      title: '挂号纸的背面',
      text: '几张被揉皱的挂号纸落在候诊椅下，背面都写着“来不及了”。看诊赶上交班，有人宁愿把旧伤留到下一轮。医疗舱打算试开一班夜诊，先得给白班腾出人手。',
      choices: [
        {
          label: '调出巡诊车，到岗前接诊',
          result: '一班下来，巡诊车绕了全船一圈。那些写着“来不及了”的人也交回了挂号纸。',
          effects: { parts: -6, battery: -60, health: 3, trust: 4 },
        },
        {
          label: '拿一晚的加餐换轮休支援',
          result: '有人接过登记板，有人送来夜宵。夜诊结束时，白班医生刚好睡醒。',
          effects: { food: -18, health: 2, mood: 3 },
        },
        {
          label: '为交班者保留前后两个号',
          result: '值班员赶上了看诊。原来拿到头两个号的人得再等等。',
          effects: { health: 1, trust: -2 },
        },
      ],
    },
    {
      id: 'household-measure',
      room: 'mess',
      title: '一勺有多少',
      text: '三班厨房用的勺子看起来一模一样，盛满却相差两口。有人连着称了几天餐盘，才来问夜班是不是一直领得少。领餐台前的人越聚越多。',
      choices: [
        {
          label: '换成等量勺，补发点心',
          result: '三把勺子盛出的饭一样重。夜班收到一盒点心，盒盖上写着少掉的那几口。',
          effects: { food: -19, parts: -3, trust: 7, mood: 3 },
        },
        {
          label: '重算各班份量，公开抽称',
          result: '表格贴到取餐台边，盘子由排队的人随手挑。厨房找到了一把磨得最薄的勺子。',
          effects: { data: -3, trust: 5, integrity: 5 },
        },
        {
          label: '三班共用一把，登记余量',
          result: '一把勺子跟着交班簿走。分量终于齐了，之前少领的几口仍有人惦记。',
          effects: { trust: -2 },
        },
      ],
    },
    {
      id: 'a-slow-debate',
      room: 'lounge',
      title: '迟到一班的反对票',
      text: '观景厅刚表决完这季公共时段的用途，夜班的反对票才送到。按墙上那只钟，投票已经结束。可轮到他们吃饭时，得票最多的活动也已经散场了。',
      choices: [
        {
          label: '加开一场，分担两班费用',
          result: '第二场的灯一直亮到夜班交完岗。有人把写在投票纸背面的意见带上了台。',
          effects: { battery: -75, food: -16, mood: 5, trust: 5 },
        },
        {
          label: '按三班人数重分公共时段',
          result: '夜班拿到一段完整的空闲。原先连在一起的节目拆成两场，几位常客只赶上半场。',
          effects: { trust: 4, mood: -3 },
        },
        {
          label: '本轮照旧，下轮提前收票',
          result: '门边多了一个早开的投票箱。今晚，夜班仍只能听同事转述。',
          effects: { trust: -2 },
        },
      ],
    },
    {
      id: 'heat-return',
      room: 'power',
      title: '余热往哪儿送',
      text: '一次检修提前结束，余热回路空出一段时间。循环舱攒下了待处理的浓水，工坊的干燥箱也堆满了潮湿的原料。切换阀只能把这股热送往一处。',
      choices: [
        {
          label: '送去蒸馏，收回清水',
          result: '浓水罐低下去一截，回水口吐出一道清亮的细流。拆下的滤芯也到了更换的时候。',
          effects: { parts: -3, water: 255 },
        },
        {
          label: '送去烘料，压制备件',
          result: '干燥箱里的粉料重新变得松散。压机赶在交班前吐出一排新坯。',
          effects: { battery: -75, parts: 6 },
        },
        {
          label: '就地保温，让机组缓慢降温',
          result: '机壳两侧的温差逐渐缩小。这一次，紧固件没再发出那串细碎的响声。',
          effects: { integrity: 4 },
        },
      ],
    },
    {
      id: 'two-rings',
      room: 'shop',
      title: '两枚旧垫圈',
      text: '两位准备共同生活的船员带来两枚退役垫圈，想把它们磨成指环。工坊的私人订单按人头轮候，可两人下次同时休息已经是很久以后了。',
      choices: [
        {
          label: '增开自助工位，一起赶工',
          result: '两枚指环各留了一道原来的磨痕。排在前面的人也趁机做完了自己的活。',
          effects: { parts: -4, battery: -55, mood: 5, trust: 4 },
        },
        {
          label: '准许排队的人自愿换号',
          result: '有人把号码递了过去，收到两张手写的请柬。桌边又加了两把椅子。',
          effects: { mood: 2 },
        },
      ],
    },
    {
      id: 'breathing-room',
      room: 'water',
      title: '气泡占了管道',
      text: '循环舱的流量计一跳一跳，透明管段里有气泡挤成一团。备用回路能撑过这班，再久就要占用制氧机的冷却水。值班组想趁两条回路还都能用时处理。',
      choices: [
        {
          label: '冲洗全线，更换排气阀',
          result: '一串气泡从高处排尽，流量计稳住了。制氧机也恢复了满负荷运转。',
          effects: { water: -165, parts: -4, air: 4, integrity: 11 },
        },
        {
          label: '开脱气泵，记录回路压力',
          result: '细泡慢慢散开。泵停以后，压力曲线指向了一个常被忽略的弯头。',
          effects: { battery: -100, data: 7, air: 2 },
        },
        {
          label: '分段停泵，等气泡自行上浮',
          result: '等到最后一团气泡浮起，整班人已把阀门开合了好几遍。',
          effects: { integrity: -4, mood: -2 },
        },
      ],
    },
    {
      id: 'one-way-letter',
      room: 'lounge',
      title: '寄给地球的空白',
      text: '本轮发往地球的信件还剩一小段容量。想占用这段空白的有两份稿子，一份是船上新添的日常用语，另一份是各家录下的晚安。谁也说不准那边会有谁在听。',
      choices: [
        {
          label: '加开一段发射，把两份发完',
          result: '发射灯熄灭前，最后一声晚安接在“交班饭”的解释后面，一起上了路。',
          effects: { battery: -135, trust: 5, mood: 5 },
        },
        {
          label: '选词表，附上用词场景',
          result: '“靠窗班”和“第二个早晨”各配了一小段对话。没寄出的晚安留在舱内播放。',
          effects: { data: 5, trust: -3 },
        },
        {
          label: '每家留一句晚安',
          result: '有人说得很慢，有人把全家的声音挤进了一口气里。词表暂且等下一轮。',
          effects: { mood: 2 },
        },
      ],
    },
  ],
};
