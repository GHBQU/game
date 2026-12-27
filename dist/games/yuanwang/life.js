/* 远望号 · Interactive fittings, kinship records and the long-distance post. */
(function (g) {
  'use strict';
  const V = Voyage,
    P = People,
    R = V.rooms,
    {
      ic,
      $,
      e,
      int,
      fmt,
      pct,
      signed,
      shortTime,
      stamp,
      crewnames,
      alive,
      bar,
      tag,
      row,
      two,
      attrs,
      btn,
      icon,
      tabs,
      stats,
      empty,
      face,
    } = D;
  // Local coordinates in the same orthographic projection as the hull. Each mark
  // also has a floor coordinate, so the resident walks up to the actual object.
  const marks = {
    bunk: [-15.108, 1.05, -15.15],
    locker: [-8.1, 2.13, -8.7],
    greens: [-3.46, 2.49, -3.83],
    pear: [0.56, 3.6, 0.39],
    globe: [13.5, 2.46, 12.47],
    console: [16.81, 2.1, 16.02],
    bedside: [-17.86, 1.4, -17.59],
    scanner: [-13.7, 2.12, -12.93],
    table: [-3.43, 1.14, -3.15],
    hatch: [0.03, 2.12, 0.82],
    shelf: [8.55, 2.48, 9.27],
    window: [16.68, 2.41, 16.17],
    turbine: [-16.38, 1.91, -15.36],
    core: [-13, 2.24, -12.01],
    tools: [-3.57, 2.57, -3.95],
    arm: [0.52, 2.45, 1.41],
    tank: [9.575, 1.86, 10.21],
    filter: [13, 2.08, 13.75],
  };
  const objects = Object.fromEntries(
    Object.entries(g.Pastimes).flatMap(([room, list]) => list.map((x) => [x.id, { ...x, room, point: marks[x.id] }])),
  );
  function status(s, id, q) {
    const a = objects[id];
    if (!a || !alive(q)) return '当前无法参与';
    const use = s.people.crew.find((p) => p.task?.objectId === id);
    if (use) return use.name + '正在使用';
    if (s.objects?.[id]?.day === V.day(s.people.now)) return '今天已体验，明天再来';
    if (q.task) return '先完成或取消当前安排';
    if (q.age < a.age) return '需要年满 ' + a.age + ' 岁';
    if (s.rooms[a.room].hp < 8) return '请先修复舱内设备';
    return '';
  }
  const result = (ok, message) => ({ ok, message, events: [] });
  function begin(s, id, cid, person) {
    const a = objects[id],
      c = a?.choices[cid],
      p = s.people,
      q = P.get(p, person),
      off = status(s, id, q);
    if (off || !c) return result(false, off || '找不到这项活动');
    if (!V.affordable(s, c.ship)) return result(false, '可用储备不足，请选择另一项活动。');
    const r = P.pastime(p, q.id, a.room, a.id, +cid);
    if (r.ok) {
      const amounts = Object.fromEntries(Object.entries(c.ship).filter(([, x]) => x < 0));
      V.apply(s, amounts, a.room);
    }
    return r;
  }
  function cancel(s, id) {
    const t = P.get(s.people, id)?.task,
      a = objects[t?.objectId],
      c = a?.choices[t?.choiceIndex];
    const r = P.cancel(s.people, id);
    if (r.ok && c) {
      V.apply(
        s,
        Object.fromEntries(
          Object.entries(c.ship)
            .filter(([, x]) => x < 0)
            .map(([k, x]) => [k, -x]),
        ),
        a.room,
      );
    }
    return r;
  }
  function finish(s, x) {
    const a = objects[x.item],
      c = a?.choices[x.choice];
    if (!c) return;
    V.apply(s, Object.fromEntries(Object.entries(c.ship).filter(([, n]) => n > 0)), a.room);
    const obj = (s.objects ??= {});
    const prev = obj[x.item] || {};
    obj[x.item] = {
      day: V.day(x.minute),
      minute: x.minute,
      personId: x.personId,
      mask: (prev.mask || 0) | (1 << x.choice),
      total: (prev.total || 0) + 1,
    };
  }
  function actions(game, k, id) {
    const s = game.s,
      q = P.get(s.people, id),
      a = g.Pastimes[k];
    if (!a) return '';
    return `<div class="objectGrid">${a
      .map((x) => {
        const o = s.objects?.[x.id],
          off = status(s, x.id, q),
          count = (o?.mask & 1 ? 1 : 0) + (o?.mask & 2 ? 1 : 0);
        return `<button class="objectCard" data-a="object" data-id="${x.id}" data-owner="${id}"><span class="spread"><b>${ic('spark', 14, off ? 'muted' : 'gold')} ${x.object}</b>${count ? `<small class="num">${count} / 2</small>` : ''}</span><span>${e(x.title)}</span><small class="${off ? 'soft' : 'cool'}">${e(off || x.minutes + ' 分钟')}</small></button>`;
      })
      .join('')}</div>`;
  }
  function explore(game, who) {
    const s = game.s,
      p = s.people,
      q = P.get(p, who || p.focus);
    if (!q || !alive(q)) return empty('暂无可参与的居民');
    let count = 0;
    for (const x of Object.values(s.objects || {})) count += (x.mask & 1 ? 1 : 0) + (x.mask & 2 ? 1 : 0);
    let out = `<p class="intro">跟随${e(q.name)}探索舱里的物品。每天每件物品能体验一次，做过的事会写进个人日记。</p><section class="box emph"><div class="spread"><b class="gold">全船探索记录</b><strong class="num gold">${count} / 36</strong></div>${bar((count / 36) * 100)}</section>`;
    const ids = [q.room, ...V.keys.filter((k) => k !== q.room)];
    for (const k of ids)
      out +=
        row(
          R[k].name + (q.room === k ? ' · 所在舱室' : ''),
          btn('room', '前往查看 ' + ic('right', 13), { id: k }, 'tiny plain'),
        ) + actions(game, k, q.id);
    return out;
  }
  function object(game, m) {
    const s = game.s,
      p = s.people,
      q = P.get(p, m.owner || p.focus),
      a = objects[m.id];
    if (!a || !q) return null;
    const off = status(s, m.id, q),
      room = R[a.room],
      history = s.objects?.[a.id];
    let out = `<div class="context">${ic(room.icon, 16)} ${room.name}<em></em>${a.object} · ${a.minutes} 分钟</div><p class="narrative">${e(a.desc)}</p><div class="mini-id">${face(q, 'mini')}<span><b>${e(q.name)}</b><p>${e(q.role)} · ${q.age} 岁</p></span></div>`;
    if (off) out += `<p class="hint">${ic('time', 15)} ${e(off)}</p>`;
    out += a.choices
      .map((c, i) => {
        const cost = V.affordable(s, c.ship),
          changes = Object.entries(c.needs).map(([k, n]) => [D.needs[k][0], n, '']);
        if (c.skill) changes.push([P.skills[a.room], c.skill, '', true]);
        for (const [k, x] of Object.entries(c.ship))
          changes.push([V.goods[k][0], x, V.goods[k][1] === '点' ? '' : V.goods[k][1]]);
        return `<button class="choice response" data-a="begin" data-id="${a.id}" data-key="${i}" data-owner="${q.id}" ${off || !cost ? 'disabled' : ''}><span><b>${e(c.label)} ${(history?.mask || 0) & (1 << i) ? ic('check', 15, 'cool') : ''}</b><span class="effects">${changes.map(([title, n, u, approx]) => `<small class="${n < 0 ? 'bad' : 'cool'}">${title} ${approx ? '最多 ' : ''}${signed(n)}${u}</small>`).join('')}${!cost ? '<small class="bad">物资不足</small>' : ''}</span></span>${ic(off || !cost ? 'lock' : 'right', 16)}</button>`;
      })
      .join('');
    out += `<p class="note">每件物品每天可体验一次。技能越熟练，提升越少。${history ? `<br>最近一次　${crewnames(p, [history.personId])} · ${stamp(history.minute)}` : ''}</p>`;
    return [a.title, 'spark', out];
  }
  function family(game, v) {
    const s = game.s,
      p = s.people,
      q = P.get(p, +v.id || p.focus);
    if (!q) return D.allPeople(game, {});
    const d = P.info(p, q.id),
      total = [...p.crew, ...p.archive];
    const ids = (values) => [...new Set(values)].map((id) => P.get(p, id)).filter(Boolean);
    const parents = ids(q.parents),
      grand = ids(parents.flatMap((x) => x.parents)),
      partner = ids([q.partner, ...q.formerPartners]),
      children = ids(q.children),
      young = ids(children.flatMap((x) => x.children)),
      siblings = total.filter((x) => x !== q && x.parents.some((id) => q.parents.includes(id)));
    function tile(z, rel, selected = false) {
      const past = !alive(z);
      return `<button class="kin ${past ? 'past' : ''} ${selected ? 'selected' : ''}" data-a="${selected ? 'person' : 'kin'}" data-id="${z.id}">${face(z, 'mini')}<span><b>${e(z.name)}</b><small>${e(rel)} · ${past ? '已故' : z.age + ' 岁'}</small></span></button>`;
    }
    const relation = (z, def) => d.relations.find((x) => x.id === z.id)?.relation || def;
    function group(list, title) {
      return !list.length ? '' : `<div class="kinrow">${list.map((z) => tile(z, relation(z, title))).join('')}</div>`;
    }
    const diagram = [
      group(grand, '祖辈'),
      group(parents, '父母'),
      `<div class="kinrow kncenter">${tile(q, '本人', true)}${partner.map((z) => tile(z, q.partner === z.id ? '伴侣' : '曾为伴侣')).join('')}</div>`,
      group(children, '孩子'),
      group(young, '孙辈'),
    ]
      .filter(Boolean)
      .join('<div class="branchline"><i></i></div>');
    const family = [...new Set([q, ...parents, ...grand, ...partner, ...children, ...young, ...siblings])],
      allBorn = family.map((x) => x.birthDay);
    let out = `<div class="spread"><h4>${e(q.name)}的家谱</h4>${tag('第 ' + q.generation + ' 代', 'gold')}</div><p class="intro">点击亲属切换家谱中心，点击金框人物打开档案。灰色头像表示已经离世。</p><div class="pedigree">${diagram}</div>`;
    if (siblings.length) out += row('兄弟姐妹') + group(siblings, '手足');
    if (family.length === 1)
      out += `<p class="hint">${ic('family', 16)}<span>尚未登记直系亲属。结为伴侣或迎来孩子时，家谱会随之更新。</span></p>`;
    else
      out +=
        row('家庭记录', `${family.length} 人 · ${family.filter(alive).length} 人在船`) +
        `<div class="timeline">` +
        family
          .sort((a, b) => a.birthDay - b.birthDay)
          .map(
            (z) =>
              `<article><small class="num">${V.date(z.birthDay * V.DAY - 480).full}${alive(z) ? '' : ' — ' + V.date(z.deadAt).full}</small><p>${e(z.name)} · 第 ${z.generation} 代 · ${e(z.role)}</p></article>`,
          )
          .join('') +
        '</div>';
    const lines = (s.letters || []).filter((x) => x.from === q.id || x.deliveredTo === q.id);
    if (lines.length) out += row('家书') + lines.map((x) => envelope(s, x)).join('');
    out += two(
      btn('person', ic('person', 15) + ' 查看档案', { id: q.id }),
      btn('post', ic('journal', 15) + ' 时光信箱', { id: q.id }),
    );
    return ['家庭与世代', 'family', '', out];
  }
  // A letter always has a recipient, even after the original household is gone.
  function successor(p, author) {
    const search = [...author.children],
      seen = new Set([author.id]);
    while (search.length) {
      const id = search.shift();
      if (seen.has(id)) continue;
      seen.add(id);
      const x = P.get(p, id);
      if (!x) continue;
      if (alive(x)) return x;
      search.push(...x.children);
    }
    return p.crew.slice().sort((a, b) => b.generation - a.generation || b.age - a.age || a.id - b.id)[0];
  }
  function write(s, id, to, after, message) {
    const p = s.people,
      a = P.get(p, id),
      text = String(message || '').trim();
    if (!alive(a)) return result(false, '请从在船居民的日记里写信。');
    if (!text || Array.from(text).length > 260) return result(false, '写下想说的话，最多 260 个字。');
    if (!['self', 'kin', 'ship'].includes(to) || ![1, 5, 20, 50, 100, 0].includes(+after))
      return result(false, '请选择收信人和投递时间。');
    const due = +after === 0 ? V.END : p.now + Number(after) * V.YEAR;
    if (due <= p.now) return result(false, '请选择未来的时间。');
    const mail = (s.letters ??= []);
    if (mail.length >= 120) return result(false, '时光信箱最多保存 120 封信。');
    const x = { id: mail.length + 1, written: p.now, due, from: a.id, to, text, deliveredTo: null, received: null };
    mail.unshift(x);
    P.remember(p, a.id, '写了一封信。等到 ' + V.date(due).year + ' 年，请替我打开。', 'letter');
    V.add(s, 'letter', a.name + '寄出了一封信', '信件会在 ' + V.date(due).full + ' 打开。', 'lounge', id);
    return result(true, '信已封好，将在 ' + V.date(due).full + ' 投递。');
  }
  function deliver(s) {
    const p = s.people;
    for (const x of s.letters) {
      if (x.received != null || x.due > p.now) continue;
      const author = P.get(p, x.from);
      if (!author || !p.crew.length) continue;
      const q =
        x.to === 'ship' ? P.get(p, p.focus) : x.to === 'self' && alive(author) ? author : successor(p, author);
      if (!q) continue;
      x.received = p.now;
      x.deliveredTo = q.id;
      const who = x.to === 'ship' ? '全船居民' : q.name;
      const label = '来自 ' + V.date(x.written).year + ' 年的信';
      const news = author.name + '留给' + who + '的信到了。';
      P.remember(p, q.id, news + '“' + x.text + '”', 'letter');
      V.add(s, 'letter', label, news, 'lounge', q.id, p.now, true);
    }
  }
  function envelope(s, x) {
    const p = s.people,
      a = P.get(p, x.from),
      b = P.get(p, x.deliveredTo),
      arrived = x.received != null,
      who = x.to === 'ship' ? '全船居民' : b?.name || { self: '未来的自己', kin: '下一代' }[x.to];
    return `<section class="box ${arrived ? 'emph' : ''} letter"><div class="spread"><h4>${ic(arrived ? 'book' : 'lock', 16, arrived ? 'gold' : 'soft')}${e(a?.name)} → ${e(who)}</h4></div><small class="num">${V.date(x.written).full}　→　${V.date(x.due).full}</small>${arrived ? `<p>${e(x.text)}</p>` : `<p>信已封存，等到 ${V.date(x.due).year} 年再打开。</p>`}</section>`;
  }
  function post(game, v) {
    const s = game.s,
      p = s.people,
      q = P.get(p, +v.id || p.focus),
      mail = s.letters || [],
      sealed = mail.filter((x) => x.received == null),
      opened = mail.filter((x) => x.received != null);
    const who = alive(q) ? q : P.get(p, p.focus);
    let out = `<p class="intro">把今天的事写给未来的自己、家人或全船居民。寄信人离世后，家书会先送到后代手中。没有在世后代时，由船上新一代接收。</p>`;
    if (who)
      out += btn('letter', ic('edit', 16) + ' 以' + e(who.name) + '的名义写信', { id: who.id }, 'wide primary');
    if (opened.length)
      out +=
        row('已送达', opened.length + ' 封') +
        opened
          .slice()
          .sort((a, b) => b.received - a.received)
          .map((x) => envelope(s, x))
          .join('');
    if (sealed.length)
      out +=
        row('封存中', sealed.length + ' 封') +
        sealed
          .slice()
          .sort((a, b) => a.due - b.due)
          .map((x) => envelope(s, x))
          .join('');
    if (!mail.length) out += empty('还没有信件', '这只信箱将随飞船一起抵达星港 b。', 'journal');
    return ['时光信箱', 'journal', '', out];
  }
  function letter(game, m) {
    const s = game.s,
      p = s.people,
      q = P.get(p, +m.id);
    if (!alive(q)) return null;
    return [
      '写给未来',
      'journal',
      `<div class="mini-id">${face(q, 'mini')}<span><b>${e(q.name)}</b><p>${stamp(p.now)}</p></span></div><div class="pair fieldrow"><label class="field">收信人<select id="recipient"><option value="kin">下一代</option><option value="self">未来的自己</option><option value="ship">全船居民</option></select></label><label class="field">打开信件的时间<select id="delivery">${[1, 5, 20, 50, 100].map((n) => `<option value="${n}">${n} 年后</option>`).join('')}${!s.arrived ? '<option value="0">抵达星港 b 时</option>' : ''}</select></label></div><label class="field">信的内容<textarea id="letterText" maxlength="260" rows="6" placeholder="当你读到这里时，舷窗外是什么样子？"></textarea></label><p class="note">信件只保存在这份游戏存档里。封存后要到投递日才能打开。</p>` +
        btn('seal', '封存信件', { id: q.id }, 'wide primary'),
    ];
  }
  g.Life = {
    marks,
    objects,
    status,
    begin,
    cancel,
    finish,
    actions,
    explore,
    object,
    family,
    post,
    letter,
    write,
    deliver,
  };
})(globalThis);
