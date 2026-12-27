/* 远望号 · Ship systems, voyage records and clock. Distances and life support are play-scale approximations. */
(function (root) {
  'use strict';
  const P = root.People,
    DAY = 1440,
    YEAR = 525600,
    END = YEAR * 150;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    round = Math.round,
    pad = (n) => String(n).padStart(2, '0');
  const day = (m) => Math.floor((m + 480) / DAY),
    tod = (m) => (((Math.floor(m) + 480) % DAY) + DAY) % DAY;
  function date(m) {
    let d = day(m),
      y = Math.floor(d / 365) + 2186,
      mo = 1;
    d = ((d % 365) + 365) % 365;
    for (const n of [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]) {
      if (d < n) break;
      mo++;
      d -= n;
    }
    return {
      year: y,
      month: mo,
      day: d + 1,
      short: pad(mo) + '.' + pad(d + 1),
      full: y + '.' + pad(mo) + '.' + pad(d + 1),
      time: pad(Math.floor(tod(m) / 60)) + ':' + pad(tod(m) % 60),
    };
  }
  const META = {
    hab: [
      '生活舱',
      'bed',
      'A1',
      -17.6,
      -7.4,
      9,
      '折叠式睡眠舱沿着环形甲板向内延伸。每个铺位都有独立的通风口和一只私人物品柜。',
      '扩建睡眠单元',
      '增加 4 个铺位，改善睡眠质量',
      4,
    ],
    farm: [
      '生态农场',
      'leaf',
      'A2',
      -5.8,
      5.8,
      9,
      '三组水耕床轮作谷物、豆类和蔬菜。中央的梨树来自地球，是这里唯一的木本果树。',
      '光谱种植灯',
      '作物生长加快，增加供氧',
      15,
    ],
    bridge: [
      '舰桥',
      'helm',
      'A3',
      7.4,
      19.6,
      9,
      '领航员用脉冲星校准航向。圆形星图里那颗微蓝的行星，是几代人共同的目的地。',
      '深空干涉仪',
      '每日获得更多科研点',
      6,
    ],
    med: [
      '医疗舱',
      'med',
      'B1',
      -20,
      -7.4,
      4.5,
      '影像扫描环和负压病床共用一套无菌循环。医生也在此照护新生儿和复健中的船员。',
      '精密诊疗台',
      '改善诊疗效率和伤病恢复',
      5,
    ],
    mess: [
      '餐厅',
      'cup',
      'B2',
      -5.8,
      5.8,
      4.5,
      '早班会烤出第一炉面包。厨师把水耕收成和发酵蛋白配成每日三餐，余热用于温水。',
      '余热烘焙炉',
      '减少粮食损耗，改善膳食',
      4,
    ],
    lounge: [
      '观景厅',
      'scope',
      'B3',
      7.4,
      20,
      4.5,
      '这里既是教室，也是图书馆。居民能透过两扇舷窗认星，或翻阅前几代人留下的航行记录。',
      '全息资料室',
      '改善社交氛围和科研效率',
      3,
    ],
    power: [
      '聚变舱',
      'bolt',
      'C1',
      -18.6,
      -7.4,
      0,
      '主反应堆向居住段供电，双涡轮将废热转化为电能。自动控制器会优先维持生命保障。',
      '磁约束线圈',
      '增加发电功率和电池容量',
      4,
    ],
    shop: [
      '工坊',
      'wrench',
      'C2',
      -5.8,
      5.8,
      0,
      '机械臂把回收件和金属粉末重新加工成标准备件。自动维修从这里领取材料。',
      '精密烧结机',
      '提高备件产量，减少磨损',
      7,
    ],
    water: [
      '循环舱',
      'drop',
      'C3',
      7.4,
      18.6,
      0,
      '冷凝水经过膜过滤和消毒重新进入饮用水罐，电解槽与农场共同维持舱内氧气储备。',
      '复合交换膜',
      '提高水回收率与制氧量',
      9,
    ],
  };
  const rooms = Object.fromEntries(
    Object.entries(META).map(([k, [name, icon, code, l, r, z, desc, upgrade, benefit, kw]]) => [
      k,
      { id: k, name, icon, code, l, r, x: (l + r) / 2, z, desc, upgrade, benefit, kw },
    ]),
  );
  const keys = Object.keys(rooms),
    goods = {
      food: ['食物', 'kg', 'food'],
      water: ['淡水', 'L', 'drop'],
      air: ['储氧', '%', 'wind'],
      battery: ['电量', 'kWh', 'bolt'],
      parts: ['备件', '件', 'parts'],
      data: ['科研', '点', 'atom'],
      trust: ['互信', '点', 'heart'],
      health: ['健康', '点', 'med'],
      mood: ['心情', '点', 'smile'],
      integrity: ['设备完好度', '%', 'wrench'],
    };
  const crops = {
    grain: ['矮秆麦', 12, 138, 36, '主食产量高，需水较多。'],
    soy: ['黄豆', 9, 96, 24, '提供植物蛋白，周期适中。'],
    green: ['小白菜', 4, 36, 12, '生长快，能迅速补充新鲜蔬菜。'],
    tuber: ['马铃薯', 8, 97, 47, '高产块茎，适合水量充足的时期。'],
  };
  const policies = {
    ration: [
      '伙食',
      ['节约', '标准', '加餐'],
      ['节约 16% 食物，饱腹感与舒适度降低', '按年龄和用餐人数供应', '增供 12% 食物，改善心情与舒适度'],
    ],
    drive: [
      '供电',
      ['节能', '正常', '增压'],
      ['发电功率降低 18%，磨损减半', '维持设计功率与常规磨损', '提高发电量 24%，反应堆磨损增加 80%'],
    ],
    light: [
      '农场照明',
      ['短日照', '常规', '补光'],
      ['省电 6 kW，作物生长减慢 24%', '按照作物需求调节光谱', '额外使用 8 kW，作物生长加快 29%'],
    ],
    fab: [
      '工坊排产',
      ['回收', '均衡', '科研'],
      ['加制备件，减少科研投入', '兼顾日常维修和技术研发', '集中研发，减产备件'],
    ],
    service: [
      '设备维护',
      ['手动', '自动', '预防'],
      ['需要手动维修，持续磨损会导致停机', '低于 72% 时消耗备件修复', '低于 89% 即保养，维持更高的设备效率'],
    ],
  };
  const tech = {
    crops: ['封闭授粉', 'leaf', 22, 14, '所有种植床产量增加 15%。'],
    recycle: ['分子筛回收', 'drop', 24, 18, '水处理量提高 12%，储水上限提高 600 L。'],
    buffer: ['飞轮储能', 'bolt', 28, 22, '增加 300 kWh 备用电量，固定用电减少 3 kW。'],
    clinic: ['远程会诊', 'med', 34, 22, '诊疗效率提高 18%，减少医疗舱值守压力。'],
    archive: ['口述史馆', 'book', 30, 16, '长者讲述家史，提高全船舒适度与互信。'],
    printer: ['闭环制造', 'parts', 46, 26, '每次维护节省 1 个备件，工坊产量增加 20%。'],
  };
  function create(seed = 42, hard = false) {
    let s = {
      v: 5,
      seed,
      hard,
      people: P.create(seed),
      stocks: { battery: 564, air: 98.4, water: 2460, food: 684, parts: 38, data: 18, trust: 76 },
      rooms: Object.fromEntries(
        keys.map((k, i) => [k, { level: 1, hp: [96, 94, 99, 97, 93, 98, 91, 88, 95][i], job: null }]),
      ),
      farms: [
        { crop: 'grain', progress: 0.81 },
        { crop: 'green', progress: 0.951 },
        { crop: 'soy', progress: 0.389 },
      ],
      policy: { ration: 1, drive: 1, light: 1, fab: 1, service: 1 },
      unlocked: [],
      log: [],
      record: [],
      chapters: [],
      letters: [],
      objects: {},
      serial: 0,
      urgent: [],
      nextEpisode: 240,
      past: [],
      milestone: 0,
      rng: seed | 0,
      issue: 0,
      history: [],
      alert: [],
      tallies: { maintained: 0, hand: 0, resolved: 0, harvest: 0, goals: 0, trained: 0, actions: 0 },
      arrived: false,
      ended: false,
      blossom: false,
      firsts: {},
      remembered: [],
      research: null,
    };
    add(
      s,
      'mission',
      '远望号进入第 69 个航年',
      '距星港 b 还有 150 年。今天，第三代孩子要在观景厅上第一堂领航课。',
      'bridge',
      null,
      0,
      true,
    );
    add(s, 'life', '父亲的果园图', '林砚带着一张旧画来到生态农场，想请林澜帮忙补完记忆里的小路。', 'farm', 1);
    add(s, 'life', '第十七号枝条', '林澜发现祖母的梨树冒出一颗新芽。她想再靠近一点看看。', 'farm', 1);
    snapshot(s);
    return s;
  }
  function random(s) {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
    return s.rng / 4294967296;
  }
  function add(s, type, title, text, room, personId, minute = s.people.now, important = false) {
    const row = { id: ++s.serial, type, title, text, room: room || null, personId: personId ?? null, minute };
    s.log.unshift(row);
    if (s.log.length > 160) s.log.length = 160;
    if (type === 'chapter' || type === 'mission') {
      (s.chapters ??= []).unshift(row);
    }
    if (important) {
      s.record.unshift(row);
      if (s.record.length > 360) s.record.length = 360;
    }
    return row;
  }
  function capture(s, events) {
    for (const e of events || []) {
      const imp = ['birth', 'death', 'adult', 'retirement', 'project', 'family', 'legacy', 'heirloom'].includes(
        e.type,
      );
      if (e.type === 'project' && e.title?.startsWith('心愿达成')) s.tallies.goals++;
      if (e.type === 'pastime') root.Life?.finish(s, e);
      if (e.type === 'action' || e.type === 'mentor' || e.type === 'pastime') s.tallies.actions++;
      if (e.type === 'mentor' || e.title === '练习结束') s.tallies.trained++;
      add(s, e.type, e.title || '居民近况', e.text || '', e.room, e.personId, e.minute ?? s.people.now, imp);
    }
    const lin = P.get(s.people, 1);
    if (lin && (lin.completed > 0 || lin.progress >= 100)) s.blossom = true;
  }
  const level = (s, k) => s.rooms[k].level - 1,
    has = (s, k) => s.unlocked.includes(k);
  function capacity(s) {
    return 32 + 4 * level(s, 'hab');
  }
  function caps(s) {
    return {
      food: 1200 + level(s, 'mess') * 200,
      water: 3200 + (has(s, 'recycle') ? 600 : 0),
      battery: 640 + level(s, 'power') * 120 + (has(s, 'buffer') ? 300 : 0),
      air: 100,
      parts: 180,
      data: 200,
      trust: 100,
    };
  }
  function snapshot(s) {
    const p = P.summary(s.people);
    s.history.push({ minute: s.people.now, count: p.count, mood: p.mood, health: p.health, ...s.stocks });
    if (s.history.length > 40) s.history.shift();
  }
  function rates(s, mean = false) {
    const p = s.people,
      c = p.crew.length || 1,
      b = s.stocks,
      q = s.policy,
      each = mean ? P.averageStaff(p) : P.staff(p),
      a = {},
      kW = {};
    let use = 14 + c * 0.22 - (has(s, 'buffer') ? 3 : 0);
    for (const k of keys) {
      const v = s.rooms[k];
      const factor = v.hp < 8 ? 0.08 : 0.71 + (0.29 * v.hp) / 100;
      const support = Math.min(1.5, each[k] || 0);
      a[k] = factor * (0.9 + support * 0.151) * (v.job?.kind === 'upgrade' ? 0.88 : 1) * (1 + level(s, k) * 0.118);
      kW[k] =
        (rooms[k].kw + (k === 'farm' ? [-6, 0, 8][q.light] : 0)) * (1 - level(s, k) * 0.032) + (v.job ? 1.5 : 0);
      use += kW[k];
    }
    if (s.research) use += 2;
    const supply = 89 * a.power * [0.82, 1, 1.24][q.drive];
    const net = supply - use;
    const power = clamp((supply + Math.min(b.battery * 2, 160)) / Math.max(1, use));
    const delivered = clamp(power * 1.36);
    const lit = clamp((power - 0.35) / 0.65);
    const waterUse = 3.36 * c + 0.2 * c * q.ration,
      foodUse = c * 0.779 * [0.84, 1, 1.12][q.ration] * (1 - 0.035 * level(s, 'mess'));
    const waterGen =
      (waterUse * 0.955 + 30 + level(s, 'water') * 6) * a.water * delivered * (has(s, 'recycle') ? 1.12 : 1) +
      (b.water < 850 ? 14 * delivered * clamp(s.rooms.water.hp / 75) : 0);
    const oxygenGen = (6.93 * a.water + 4.246 * a.farm * lit * [0.85, 1, 1.12][q.light]) * delivered;
    const oxygenUse = 4.49 + 0.123 * c;
    const growth = a.farm * lit * clamp(b.water / 80) * [0.76, 1, 1.29][q.light];
    const harvest =
      s.farms.reduce((n, v) => n + crops[v.crop][2] / crops[v.crop][1], 0) * growth * (has(s, 'crops') ? 1.15 : 1);
    const cropWater = s.farms.reduce((n, v) => n + crops[v.crop][3] / crops[v.crop][1], 0) * growth;
    const parts =
      (0.588 + 0.244 * Math.min(1.86, each.shop || 0)) *
      a.shop *
      lit *
      [1.56, 1, 0.488][q.fab] *
      (has(s, 'printer') ? 1.2 : 1);
    const data =
      (0.162 * (a.bridge + a.lounge) + 0.194 * Math.min(2, (each.lounge || 0) + (each.bridge || 0))) *
      lit *
      [0.44, 1, 1.94][q.fab];
    const difficulty = s.hard ? 1.22 : 1;
    let env = {
      capacity: capacity(s),
      power,
      food: clamp(b.food / Math.max(1, foodUse * 0.36)) * [0.87, 1, 1][q.ration],
      water: clamp(b.water / Math.max(1, waterUse * 0.46)),
      air: clamp(b.air / 32),
      medical: clamp(a.med * delivered * (has(s, 'clinic') ? 1.18 : 1)),
      comfort: clamp(
        (0.17 * a.hab +
          0.16 * a.lounge +
          0.154 * a.mess +
          0.315 +
          (0.182 * b.trust) / 100 +
          0.047 * (q.ration - 1) +
          (has(s, 'archive') ? 0.064 : 0)) *
          clamp(0.35 + 0.65 * power),
      ),
    };
    return {
      use,
      supply,
      net,
      kW,
      eff: a,
      staff: each,
      power,
      growth,
      harvest,
      foodUse,
      waterUse,
      oxygenGen,
      oxygenUse,
      waterGen,
      cropWater,
      parts,
      data,
      env,
      difficulty,
    };
  }
  function apply(s, changes, room) {
    const b = s.stocks,
      max = caps(s),
      del = {};
    for (const [k, v] of Object.entries(changes)) {
      if (k === 'integrity' && s.rooms[room]) {
        s.rooms[room].hp = clamp(s.rooms[room].hp + v, 0, 100);
      } else if (k === 'mood' || k === 'health') del[k] = v;
      else if (k in b) b[k] = clamp(b[k] + v, 0, max[k]);
    }
    if (Object.keys(del).length) for (const p of [...s.people.crew]) capture(s, P.adjust(s.people, p.id, del).events);
  }
  function affordable(s, changes) {
    return !Object.entries(changes).some(
      ([k, v]) => v < 0 && ['parts', 'water', 'battery', 'food', 'air', 'data'].includes(k) && s.stocks[k] < -v,
    );
  }
  function outcome(ok, message) {
    return { ok, message, events: [] };
  }
  function policy(s, k, i) {
    if (!policies[k]?.[1][i]) return outcome(false, '方案无效');
    s.policy[k] = Number(i);
    add(s, 'system', policies[k][0] + '调整为' + policies[k][1][i], policies[k][2][i]);
    return outcome(true, '已采用' + policies[k][1][i] + '方案');
  }
  function sow(s, num, k) {
    const v = s.farms[num];
    if (!v || !crops[k]) return outcome(false, '没有这种种子');
    if (k === v.crop) {
      delete v.next;
      return outcome(true, '已恢复原品种');
    }
    v.next = k;
    const msg = '第 ' + (num + 1) + ' 区将在收获后改种' + crops[k][0];
    add(s, 'farm', '已登记轮作', msg, 'farm');
    return outcome(true, msg);
  }
  function jobs(s, k, kind) {
    const v = s.rooms[k],
      n = v.level;
    if (kind === 'upgrade')
      return {
        parts: 10 + 8 * n,
        data: 4 + 6 * n,
        duration: 180 * n,
        label: rooms[k].upgrade,
        off: n >= 3 ? '已达到最高等级' : v.job ? '设备施工中' : '',
      };
    if (kind === 'repair')
      return {
        parts: Math.max(1, Math.ceil((100 - v.hp) / 9)),
        data: 0,
        duration: round(35 + (100 - v.hp) * 0.48),
        label: '检修设备',
        off: v.job ? '设备施工中' : v.hp >= 99.9 ? '设备完好' : '',
      };
    return null;
  }
  function job(s, k, kind) {
    const r = jobs(s, k, kind);
    if (!r || r.off) return outcome(false, r?.off || '找不到项目');
    const changes = { parts: -r.parts, data: -r.data };
    if (!affordable(s, changes)) return outcome(false, '备件或科研点不足');
    apply(s, changes);
    s.rooms[k].job = { kind, label: r.label, start: s.people.now, end: s.people.now + r.duration };
    add(s, 'work', rooms[k].name + '开工', r.label + '预计需要 ' + r.duration + ' 分钟。', k);
    return outcome(true, '已安排' + r.label);
  }
  function research(s, id) {
    const item = tech[id];
    if (!item || has(s, id) || s.research) return outcome(false, '现在无法开始新的研究');
    const change = { data: -item[2], parts: -item[3] };
    if (!affordable(s, change)) return outcome(false, '科研点或备件不足');
    apply(s, change);
    s.research = { id, start: s.people.now, end: s.people.now + 480 };
    add(s, 'work', '开始研究' + item[0], item[4], 'bridge');
    return outcome(true, '研究已启动，预计需要 8 小时');
  }
  function finish(s, until) {
    for (const k of keys) {
      const r = s.rooms[k],
        j = r.job;
      if (j && until >= j.end) {
        if (j.kind === 'upgrade') r.level++;
        r.hp = 100;
        r.job = null;
        s.tallies.hand++;
        add(
          s,
          'build',
          rooms[k].name + ' · ' + j.label + '完成',
          j.kind === 'upgrade' ? rooms[k].benefit + '。' : '设备已恢复到最佳状态。',
          k,
          null,
          j.end,
          true,
        );
      }
    }
    if (s.research && until >= s.research.end) {
      const j = s.research;
      s.unlocked.push(j.id);
      add(s, 'build', tech[j.id][0] + '投入使用', tech[j.id][4], 'bridge', null, j.end, true);
      s.research = null;
    }
  }
  function balance(s, mins, fast) {
    let r = rates(s, fast),
      dt = mins / DAY,
      b = s.stocks,
      q = s.policy,
      now = s.people.now,
      m = now + mins,
      limit = caps(s);
    const delta = {
      battery: r.net * dt * 24,
      food: -r.foodUse * dt,
      water: (r.waterGen - r.waterUse - r.cropWater) * dt,
      air: (r.oxygenGen - r.oxygenUse) * dt,
      parts: r.parts * dt,
      data: r.data * dt,
    };
    for (const [k, v] of Object.entries(delta)) b[k] = clamp(b[k] + v, 0, limit[k]);
    for (const f of s.farms) {
      f.progress += (r.growth * dt) / crops[f.crop][1];
      if (f.progress >= 1) {
        const item = crops[f.crop],
          amt = round(item[2] * (has(s, 'crops') ? 1.15 : 1)),
          n = Math.min(amt, limit.food - b.food);
        b.food += n;
        s.tallies.harvest++;
        if (!fast || s.tallies.harvest === 1)
          add(
            s,
            'farm',
            item[0] + '收获入库',
            '加工为 ' +
              round(n) +
              ' kg 食物。' +
              (f.next ? '下一批改种' + crops[f.next][0] + '。' : '种植床已自动补种。'),
            'farm',
            null,
            m,
          );
        f.progress -= 1;
        if (f.next) {
          f.crop = f.next;
          delete f.next;
        }
      }
    }
    let wear = 0.19 * r.difficulty * (1 - 0.092 * level(s, 'shop'));
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i],
        a = s.rooms[k];
      let w =
        wear *
        (0.711 + (i % 4) * 0.148) *
        (k === 'power' ? [0.5, 1, 1.8][q.drive] : 1) *
        (k === 'farm' ? [0.87, 1, 1.31][q.light] : 1);
      a.hp = clamp(a.hp - dt * w, 0, 100);
      const pieces = (q.service === 2 ? 2 : 4) - (has(s, 'printer') ? 1 : 0);
      if (q.service && !a.job && a.hp <= (q.service === 2 ? 89 : 72) && b.parts >= pieces) {
        b.parts -= pieces;
        a.hp = clamp(a.hp + (q.service === 2 ? 10.98 : 27.97), 0, 100);
        s.tallies.maintained++;
        if (!fast) add(s, 'repair', rooms[k].name + '例行维护', '工坊使用了 ' + pieces + ' 件备件。', k, null, m);
      }
    }
    const target = clamp(72 + (r.env.comfort - 0.87) * 45 + (has(s, 'archive') ? 7 : 0) + (q.ration - 1) * 6, 0, 100);
    b.trust = clamp(b.trust + (target - b.trust) * (1 - Math.exp(-dt / 26)), 0, 100);
    // Average actual supply over a time step if the last reserve is running out.
    if (b.food === 0) r.env.food = 0;
    if (b.water === 0) r.env.water = 0;
    if (b.air < 32) r.env.air = clamp(b.air / 32);
    if (b.battery < 1) r.env.power = clamp(r.supply / r.use);
    r.env.fast = !!fast;
    return r.env;
  }
  function warnings(s) {
    const b = s.stocks,
      w = [];
    if (b.air < 49) w.push(['water', '储氧不足']);
    if (b.water < 262) w.push(['water', '淡水见底']);
    if (b.food < s.people.crew.length * 2.2) w.push(['farm', '食物不足三天']);
    if (b.battery < 91) w.push(['power', '备用电量偏低']);
    if (b.parts < 5) w.push(['shop', '备件紧缺']);
    for (const k of keys) if (s.rooms[k].hp < 45) w.push([k, rooms[k].name + '需要维修']);
    return w;
  }
  function encounter(id) {
    return (
      (root.Encounters?.episodes || []).find((e) => e.id === id) ||
      (root.Encounters?.milestones || []).find((e) => e.id === id)
    );
  }
  function settle(s, id, index, auto = false) {
    const item = encounter(id),
      i = s.urgent.findIndex((u) => u.id === id);
    if (!item || i < 0) return outcome(false, '这件事已经处理过');
    const choice = item.choices[index];
    if (!choice || !affordable(s, choice.effects)) return outcome(false, '储备不足，请换一种方案');
    apply(s, choice.effects, item.room);
    s.tallies.resolved++;
    const v = s.urgent.splice(i, 1)[0];
    if (!auto || v.main || day(s.people.now) < 30)
      add(
        s,
        v.main ? 'chapter' : 'incident',
        item.title + ' · ' + choice.label,
        (auto ? '值班组代行。' : '') + choice.result,
        item.room,
        null,
        s.people.now,
        v.main || !auto,
      );
    if (!auto && s.people.focus != null)
      P.remember(s.people, s.people.focus, item.title + '。' + choice.result, 'incident');
    return outcome(true, choice.result);
  }
  function autoSettle(s, u) {
    const e = encounter(u.id);
    if (e) settle(s, u.id, e.choices.length - 1, true);
    else s.urgent.splice(s.urgent.indexOf(u), 1);
  }
  function events(s, auto = false) {
    const source = root.Encounters;
    if (!source) return;
    const p = s.people,
      m = p.now,
      d = day(m);
    for (const u of [...s.urgent]) if (auto || (!u.main && u.expires <= m)) autoSettle(s, u);
    function push(e, main) {
      if (!e) return;
      let row = { id: e.id, main, since: m, expires: m + (main ? 9 * YEAR : 1440) };
      s.urgent.push(row);
      s.issue++;
      if (auto) autoSettle(s, row);
      else add(s, 'notice', e.title, e.text, e.room);
    }
    while (s.milestone < source.milestones.length && d >= source.milestones[s.milestone].day)
      push(source.milestones[s.milestone++], true);
    if (m >= s.nextEpisode) {
      let arr = source.episodes.filter((e) => !s.past.includes(e.id) && !s.urgent.some((u) => u.id === e.id));
      let e = arr[Math.floor(random(s) * arr.length)];
      if (e) {
        s.past.push(e.id);
        if (s.past.length > Math.min(9, source.episodes.length - 1)) s.past.shift();
        push(e, false);
      }
      s.nextEpisode =
        m + round((d < 12 ? 1.33 + random(s) * 1.38 : d < 366 ? 7 + random(s) * 8 : 26 + random(s) * 64) * DAY);
    }
  }
  function step(s, n, fast = false, auto = false) {
    if (s.ended || n <= 0) return;
    const p = s.people,
      start = p.now,
      before = day(start);
    const env = balance(s, n, fast);
    const list = fast ? P.skipDays(p, start, 1, env) : P.tick(p, start, start + n, env);
    finish(s, p.now);
    capture(s, list);
    if (day(p.now) !== before) {
      snapshot(s);
      const alert = warnings(s);
      for (const [k, label] of alert)
        if (!s.alert.includes(label)) add(s, 'warning', label, '请检查' + rooms[k].name + '的运行情况。', k);
      s.alert = alert.map((x) => x[1]);
    }
    events(s, auto);
    if (s.letters?.length) root.Life?.deliver(s);
    if (!p.crew.length) {
      s.ended = true;
      add(
        s,
        'mission',
        '最后一盏灯熄灭了',
        '居住段已经无人值守。航行记录留在自动信标中。',
        'bridge',
        null,
        p.now,
        true,
      );
    }
    if (!s.arrived && !s.ended && p.now >= END) {
      s.arrived = true;
      add(
        s,
        'mission',
        '星港 b · 抵达近轨',
        '飞船的影子第一次落在陌生的海面上。' +
          p.crew.length +
          ' 位居民把第 ' +
          p.generation +
          ' 代人的名字刻进了着陆器。',
        'bridge',
        null,
        p.now,
        true,
      );
    }
  }
  function advance(s, minutes, auto = false) {
    let n = Math.floor(minutes);
    while (n > 0 && !s.ended) {
      let dt = Math.min(n, 5, DAY - tod(s.people.now));
      step(s, dt, false, auto);
      n -= dt;
    }
  }
  function skip(s, days, auto = true) {
    let i = 0;
    if (!auto && s.urgent.length) return 0;
    for (; i < days && !s.ended; i++) {
      const arrive = s.arrived;
      step(s, DAY, true, auto);
      if ((!auto && s.urgent.length) || (!arrive && s.arrived)) {
        i++;
        break;
      }
    }
    return i;
  }
  function summary(s) {
    return {
      ...P.summary(s.people),
      now: s.people.now,
      parts: s.stocks.parts,
      water: s.stocks.water,
      food: s.stocks.food,
      air: s.stocks.air,
      battery: s.stocks.battery,
      focus: s.people.focus,
      name: P.get(s.people, s.people.focus)?.name || '无人',
      repairs: s.tallies.maintained,
      harvest: s.tallies.harvest,
      resolved: s.tallies.resolved,
    };
  }
  function exportable(s) {
    return JSON.stringify({ game: 'yuanwang-07', version: 5, saved: new Date().toISOString(), state: s });
  }
  function parse(text) {
    const v = JSON.parse(text);
    if (!v || v.game !== 'yuanwang-07' || v.version !== 5) throw Error('请使用远望号的航行存档');
    const s = v.state,
      p = s?.people;
    const check = (ok) => {
      if (!ok) throw Error('航行存档不完整或数据不一致');
    };
    const list = (a, max = 10000) => Array.isArray(a) && a.length <= max;
    const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
    const finite = (x, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isFinite(x) && x >= lo && x <= hi;
    const integer = (x, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= lo && x <= hi;
    const room = (k) => keys.includes(k);
    const textValue = (x) => typeof x === 'string';
    const validTime = (t, max) =>
      integer(t.start) && integer(t.end) && t.start <= p.now && t.end > p.now && t.end - t.start <= max;
    check(s?.v === 5 && p?.version === 3 && integer(p.now, 0, Number.MAX_SAFE_INTEGER - 1000 * YEAR));
    check(
      list(p.crew, 40) &&
        list(p.archive) &&
        list(p.plans, 40) &&
        list(p.history, 120) &&
        obj(p.env) &&
        obj(s.stocks) &&
        obj(s.policy) &&
        obj(s.rooms) &&
        obj(s.tallies),
    );
    check(typeof s.ended === 'boolean' && typeof s.arrived === 'boolean' && typeof s.hard === 'boolean');
    check(
      ['births', 'deaths', 'nextId', 'generation'].every((k) => integer(p[k])) &&
        ['serial', 'issue', 'milestone', 'nextEpisode'].every((k) => integer(s[k])),
    );
    check(
      ['maintained', 'hand', 'resolved', 'harvest', 'goals', 'trained', 'actions'].every((k) =>
        integer(s.tallies[k]),
      ),
    );
    check(
      list(s.history, 40) &&
        list(s.past, 28) &&
        list(s.alert, 20) &&
        list(s.urgent, 60) &&
        s.urgent.every((x) => encounter(x.id) && integer(x.since) && integer(x.expires)),
    );
    check(list(s.unlocked, 6) && s.unlocked.every((id) => textValue(id) && Object.hasOwn(tech, id)));
    check(!s.research || (Object.hasOwn(tech, s.research.id) && validTime(s.research, 480)));
    for (const k of keys) {
      const a = s.rooms[k];
      check(a && integer(a.level, 1, 3) && finite(a.hp, 0, 100));
      if (a.job) check(['repair', 'upgrade'].includes(a.job.kind) && textValue(a.job.label) && validTime(a.job, 540));
    }
    for (const k of Object.keys(policies)) check(integer(s.policy[k], 0, 2));
    for (const [k, cap] of Object.entries(caps(s))) check(finite(s.stocks[k], 0, cap + 0.001));
    check(
      list(s.farms, 3) &&
        s.farms.length === 3 &&
        s.farms.every(
          (x) =>
            Object.hasOwn(crops, x.crop) && (!x.next || Object.hasOwn(crops, x.next)) && finite(x.progress, 0, 1),
        ),
    );
    const persons = [...p.crew, ...p.archive],
      ids = new Set(persons.map((x) => x.id)),
      live = new Set(p.crew.map((x) => x.id));
    check(
      ids.size === persons.length && p.deaths === p.archive.length && (s.ended ? !p.crew.length : live.has(p.focus)),
    );
    const known = (id) => integer(id, 1) && ids.has(id);
    const group = (a) => list(a) && a.every(known);
    for (const x of persons) {
      check(
        known(x.id) &&
          textValue(x.name) &&
          x.name.length > 0 &&
          room(x.room) &&
          room(x.work) &&
          integer(x.shift, 0, 2) &&
          integer(x.generation, 1) &&
          integer(x.age, 0, 150) &&
          integer(x.birthDay, -365 * 150),
      );
      check(live.has(x.id) ? x.deadAt == null : integer(x.deadAt, 0, p.now));
      check(
        ['health', 'hunger', 'energy', 'mood', 'social', 'progress', 'projectBonus'].every((k) =>
          finite(x[k], 0, 100),
        ),
      );
      check(
        obj(x.skills) &&
          keys.every((k) => finite(x.skills[k], 0, 100)) &&
          list(x.traits) &&
          x.traits.every(textValue),
      );
      check(
        group(x.parents) &&
          group(x.children) &&
          group(x.formerPartners) &&
          obj(x.bonds) &&
          list(x.lastStories) &&
          list(x.signatures) &&
          obj(x.conversations),
      );
      check((!x.partner || live.has(x.partner)) && (!x.mentor || known(x.mentor)));
      check(
        obj(x.project) &&
          room(x.project.room) &&
          textValue(x.project.title) &&
          list(x.project.steps, 4) &&
          x.project.steps.length === 4 &&
          x.project.steps.every(textValue),
      );
      check(
        list(x.diary, 24) &&
          x.diary.every((z) => textValue(z.text) && integer(z.minute)) &&
          list(x.legacy) &&
          x.legacy.every(textValue),
      );
      check(
        list(x.keepsakes, 4) &&
          x.keepsakes.every(
            (a) =>
              known(a.creator) && group(a.holders) && room(a.room) && integer(a.created) && integer(a.generation),
          ),
      );
      if (x.request)
        check(
          known(x.request.targetId) &&
            room(x.request.room) &&
            integer(x.request.minutes, 1, 1440) &&
            integer(x.request.expires),
        );
      if (x.familyPlan) check(group(x.familyPlan.parents) && integer(x.familyPlan.due));
      if (x.story) check(known(x.story.other) && integer(x.story.expires));
      const t = x.task;
      if (!t) continue;
      check(
        live.has(x.id) &&
          room(t.room) &&
          live.has(t.ownerId) &&
          integer(t.since, 0, p.now) &&
          integer(t.until, p.now + 1, p.now + 1440) &&
          textValue(t.label),
      );
      if (t.targetId != null) {
        const partner = P.get(p, t.targetId);
        check(live.has(t.targetId) && partner.task?.targetId === x.id && partner.task?.ownerId === t.ownerId);
      }
      if (t.id === 'pastime')
        check(root.Pastimes?.[t.room]?.some((a) => a.id === t.objectId && integer(t.choiceIndex, 0, 1)));
      if (t.id === 'favor') check(obj(t.promise));
    }
    check(p.plans.every((plan) => group(plan.parents) && integer(plan.due)));
    check(list(s.log, 160) && list(s.record, 360));
    // Early v5 snapshots predate the full chapter ledger, postbox and exploration log.
    s.chapters ??= s.record.filter((x) => x.type === 'mission' || x.type === 'chapter');
    s.letters ??= [];
    s.objects ??= {};
    check(list(s.chapters, 32) && list(s.letters, 120) && obj(s.objects));
    check(
      s.letters.every(
        (x) =>
          known(x.from) &&
          textValue(x.text) &&
          ['ship', 'kin', 'self'].includes(x.to) &&
          integer(x.written) &&
          integer(x.due) &&
          (!x.deliveredTo || known(x.deliveredTo)),
      ),
    );
    check(
      Object.values(s.objects).every(
        (x) => known(x.personId) && integer(x.mask, 0, 3) && integer(x.day) && integer(x.minute),
      ),
    );
    check(
      [s.log, s.record, s.chapters].every((a) =>
        a.every(
          (x) =>
            integer(x.minute) &&
            (!x.room || room(x.room)) &&
            (!x.personId || known(x.personId)) &&
            textValue(x.text) &&
            textValue(x.title),
        ),
      ),
    );
    check(s.history.every((a) => integer(a.minute) && Object.keys(caps(s)).every((k) => finite(a[k]))));
    rates(s);
    P.summary(p);
    for (const x of p.crew) P.info(p, x.id);
    return s;
  }
  root.Voyage = {
    DAY,
    YEAR,
    END,
    day,
    tod,
    date,
    rooms,
    keys,
    goods,
    crops,
    policies,
    tech,
    create,
    add,
    capture,
    capacity,
    caps,
    rates,
    policy,
    sow,
    jobs,
    job,
    research,
    warnings,
    encounter,
    settle,
    advance,
    skip,
    summary,
    exportable,
    parse,
    has,
    level,
    apply,
    affordable,
    clamp,
  };
})(globalThis);
