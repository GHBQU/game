/* 远望号 · Shipboard panels. All resident and saved text is rendered as plain text. */
'use strict';
const D = (() => {
  const V = Voyage,
    P = People,
    R = V.rooms,
    ic = ico,
    $ = (id) => document.getElementById(id);
  const e = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const int = (n) => Math.round(n),
    fmt = (n, d = 1) => Number(n).toFixed(d).replace(/\.0+$/, ''),
    abs = Math.abs;
  const pct = (x) => Math.min(100, Math.max(0, Number(x) || 0)),
    signed = (n, dp = 1) => (n > 0 ? '+' : '') + fmt(n, dp);
  const shortTime = (m) =>
    m >= 1440
      ? Math.floor(m / 1440) + ' 天' + (m % 1440 >= 60 ? ' ' + Math.floor((m % 1440) / 60) + ' 小时' : '')
      : m >= 60
        ? Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分' : '')
        : Math.max(0, m) + ' 分钟';
  const stamp = (m) => {
    const d = V.date(m);
    return d.full + ' · ' + d.time;
  };
  const crewnames = (p, ids) => ids.map((id) => e(P.get(p, id)?.name || '未署名')).join(' → ');
  const alive = (p) => p && p.deadAt == null;
  const bar = (v, tone = 'gold') => `<span class="meter ${tone}"><i style="width:${pct(v)}%"></i></span>`;
  const tag = (x, t = '') => `<span class="tag ${t}">${x}</span>`;
  const row = (title, sub = '') =>
    `<div class="subhead"><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const two = (a, b) => `<div class="pair">${a}${b}</div>`;
  const attrs = (o = {}) =>
    Object.entries(o)
      .map(([k, v]) => (v === undefined || v === null ? '' : ` data-${k}="${e(v)}"`))
      .join('');
  const btn = (a, label, o = {}, style = '', off = '', tip = '') =>
    `<button class="btn ${style}" data-a="${a}"${attrs(o)}${tip || off ? ' data-tip="' + e(off || tip) + '"' : ''}${off ? ' disabled' : ''}>${label}</button>`;
  const icon = (a, name, caption, o = {}) =>
    `<button class="icon-btn" data-a="${a}"${attrs(o)} data-tip="${e(caption)}" aria-label="${e(caption)}">${ic(name, 18)}</button>`;
  const tabs = (items, sel, action = 'tab') =>
    `<div class="tabs">${items.map(([k, l]) => `<button data-a="${action}" data-id="${k}" class="${k === sel ? 'active' : ''}" aria-pressed="${k === sel}">${l}</button>`).join('')}</div>`;
  const stats = (items) =>
    `<div class="quick">${items.map(([title, value, t = '']) => `<div><small>${title}</small><strong class="${t}">${value}</strong></div>`).join('')}</div>`;
  const empty = (title, text = '', name = 'book') =>
    `<div class="empty">${ic(name, 28)}<b>${title}</b>${text ? `<p>${text}</p>` : ''}</div>`;
  const face = (p, cls = '') =>
    `<canvas class="portrait ${cls}" width="200" height="200" data-face="${p.id}" aria-label="${e(p.name)}的肖像"></canvas>`;
  const needs = {
    health: ['健康', 'heart', '#fc8c85'],
    energy: ['体力', 'bolt', '#ffce79'],
    hunger: ['饱腹', 'food', '#a8dc90'],
    mood: ['心情', 'smile', '#7cdcca'],
    social: ['社交', 'msg', '#91c8f3'],
  };
  const aicons = {
    project: 'diamond',
    work: 'tools',
    train: 'book',
    meal: 'cup',
    rest: 'bed',
    exercise: 'bolt',
    relax: 'scope',
    doctor: 'med',
    favor: 'heart',
    chat: 'msg',
    share: 'cup',
    support: 'heart',
    mentor: 'book',
    learn: 'flask',
    partner: 'heart',
    family: 'family',
    gift: 'gift',
  };
  const nav = [
    ['crew', 'crew', '居民'],
    ['rooms', 'rooms', '舱室'],
    ['stocks', 'chest', '物资'],
    ['tech', 'atom', '科研'],
    ['log', 'journal', '日志'],
  ];
  const statusNames = { 0: '暂停', 1: '正常速度', 4: '四倍速', 16: '十六倍速' };
  const faces = new WeakMap();
  function paint(canvas, p) {
    if (!p) return;
    const key = [p.id, p.age, p.work, p.sex, p.name].join('/');
    if (faces.get(canvas) === key) return;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    Humans.portrait(c, p, 0, 0, canvas.width);
    faces.set(canvas, key);
  }
  function paintAll(el, people) {
    for (const c of el.querySelectorAll('canvas[data-face]')) paint(c, P.get(people, +c.dataset.face));
  }
  function patch(old, fresh) {
    if (old.nodeType !== fresh.nodeType || old.nodeName !== fresh.nodeName) {
      old.replaceWith(fresh);
      return;
    }
    if (old.nodeType === 3) {
      if (old.data !== fresh.data) old.data = fresh.data;
      return;
    }
    if (old.nodeType !== 1) return;
    if (old.namespaceURI === 'http://www.w3.org/2000/svg') {
      if (!old.isEqualNode(fresh)) old.replaceWith(fresh);
      return;
    }
    for (const a of Array.from(old.attributes)) if (!fresh.hasAttribute(a.name)) old.removeAttribute(a.name);
    for (const a of fresh.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
    if (!['CANVAS', 'INPUT', 'TEXTAREA', 'SELECT'].includes(old.tagName)) patchList(old, fresh);
  }
  function patchList(old, fresh) {
    const nodes = Array.from(fresh.childNodes);
    for (let i = 0; i < nodes.length; i++) {
      const target = old.childNodes[i];
      if (!target) old.appendChild(nodes[i]);
      else patch(target, nodes[i]);
    }
    while (old.childNodes.length > nodes.length) old.lastChild.remove();
  }
  const memo = new WeakMap();
  function html(el, value, live = false) {
    if (typeof el === 'string') el = $(el);
    if (memo.get(el) === value) return;
    memo.set(el, value);
    if (!live || !el.firstChild) el.innerHTML = value;
    else {
      const t = document.createElement('template');
      t.innerHTML = value;
      patchList(el, t.content);
    }
  }
  function text(id, txt) {
    if ($(id).textContent !== String(txt)) $(id).textContent = txt;
  }
  function showTip(b) {
    if (!b || !b.dataset.tip) return;
    const el = $('toolTip'),
      r = b.getBoundingClientRect();
    el.textContent = b.dataset.tip;
    el.hidden = false;
    let w = el.offsetWidth,
      h = el.offsetHeight;
    el.style.left = V.clamp((r.left + r.right - w) * 0.5, 8, innerWidth - w - 8) + 'px';
    el.style.top = (r.top > h + 18 ? r.top - h - 9 : Math.min(innerHeight - h - 8, r.bottom + 9)) + 'px';
  }
  const hideTip = () => {
    $('toolTip').hidden = true;
  };
  let toastTimer;
  function toast(msg, good = true) {
    if (!msg) return;
    const t = $('toast');
    t.hidden = false;
    t.innerHTML = ic(good ? 'check' : 'alert', 18, good ? '' : 'bad') + `<span>${e(msg)}</span>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(
      () => {
        t.hidden = true;
      },
      Math.max(2350, Math.min(msg.length * 111, 6400)),
    );
  }
  function init() {
    for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = ic(el.dataset.icon);
    document.querySelector('.bootMark').innerHTML = document.querySelector('.insignia').outerHTML;
    html(
      'dock',
      nav
        .map(
          ([id, i, t]) =>
            `<button data-a="${id}">${ic(i, 24)}<span>${t}</span>${id === 'log' ? '<i class="notify" hidden></i>' : ''}</button>`,
        )
        .join(''),
    );
    html(
      'playback',
      [
        [0, 'pause', ''],
        [1, 'play', '1×'],
        [4, 'next', '4×'],
        [16, 'faster', '16×'],
      ]
        .map(
          ([id, i, t], n) =>
            `<button data-a="speed" data-id="${id}" data-tip="${statusNames[id]} · ${n || '空格'}" aria-label="${statusNames[id]}">${ic(i, 16)}${t ? `<span>${t}</span>` : ''}</button>`,
        )
        .join('') +
        '<button data-a="time" data-tip="推进时间 · T" aria-label="推进时间">' +
        ic('skip', 18) +
        '</button>',
    );
    let timer;
    document.addEventListener('pointerover', (ev) => {
      if (ev.pointerType === 'touch') return;
      const b = ev.target.closest('[data-tip]');
      if (!b || b.contains(ev.relatedTarget)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (b.isConnected && b.matches(':hover')) showTip(b);
      }, 410);
    });
    document.addEventListener('pointerout', (ev) => {
      const b = ev.target.closest('[data-tip]');
      if (b && !b.contains(ev.relatedTarget)) {
        clearTimeout(timer);
        hideTip();
      }
    });
    document.addEventListener(
      'click',
      () => {
        clearTimeout(timer);
        hideTip();
      },
      true,
    );
    document.addEventListener('scroll', hideTip, true);
    window.addEventListener('blur', hideTip);
  }
  function hud(game) {
    const { s, prefs, speed, view } = game,
      p = s.people,
      b = s.stocks,
      caps = V.caps(s),
      f = P.get(p, p.focus),
      d = V.date(p.now),
      n = V.day(p.now),
      left = Math.ceil(Math.max(0, V.END - p.now) / V.YEAR),
      warn = V.warnings(s);
    const data = [
      ['crew', 'crew', '居民', p.crew.length, '/ ' + V.capacity(s), '#8edacc', '居民名册与家庭档案'],
      [
        'battery',
        'bolt',
        '电量',
        int((b.battery / caps.battery) * 100),
        '%',
        '#ffcc74',
        `${fmt(b.battery)} / ${caps.battery} kWh`,
      ],
      ['air', 'wind', '储氧', fmt(b.air), '%', '#92ccee', '氧气储备占安全满储量的比例'],
      ['water', 'drop', '淡水', int(b.water), 'L', '#7dbff2', `可用水量 ${fmt(b.water)} / ${caps.water} L`],
      ['food', 'food', '食物', int(b.food), 'kg', '#b7da8e', `储粮 ${fmt(b.food)} / ${caps.food} kg`],
      ['parts', 'parts', '备件', Math.floor(b.parts), '件', '#d4c3ae', `库存 ${fmt(b.parts)} / ${caps.parts} 件`],
    ];
    html(
      'resources',
      data
        .map(
          ([id, i, t, v, u, c, tip]) =>
            `<button data-a="${id === 'crew' ? 'crew' : 'resource'}" data-id="${id}" data-tip="${e(tip)}" class="stat ${b[id] < { battery: 91, air: 49, water: 262, food: p.crew.length * 2.2, parts: 5 }[id] ? 'low' : ''}" style="--tone:${c}">${ic(i, 24)}<span><small>${t}</small><b>${v}<em>${u}</em></b></span></button>`,
        )
        .join(''),
      true,
    );
    html('sound', ic(game.sound ? 'volume' : 'mute'));
    $('sound').setAttribute('aria-label', game.sound ? '关闭环境音' : '开启环境音');
    $('labelBtn').classList.toggle('on', prefs.labels);
    $('labelBtn').setAttribute('aria-pressed', prefs.labels);
    $('personCard').hidden = $('wish').hidden = !f;
    if (f) {
      paint($('hudFace'), f);
      text('hdName', f.name);
      text('hdRole', f.role);
      text('hdTask', f.activity);
      $('hdTask').parentNode.classList.toggle('task', !!f.task);
      html(
        'vitals',
        ['health', 'energy', 'mood']
          .map(
            (k) =>
              `<span data-tip="${needs[k][0]} ${int(f[k])} / 100"><i style="color:${needs[k][2]}">${ic(needs[k][1], 15)}</i>${int(f[k])}</span>`,
          )
          .join(''),
        true,
      );
      text('wishCaption', f.progress >= 100 ? '心愿已完成' : '个人心愿');
      text('wishTitle', f.project.title);
      $('wishLine').style.width = pct(f.progress) + '%';
      $('wish').dataset.tip = f.name + ' · ' + Math.floor(f.progress) + '%\n点击查看生活与个人心愿';
    }
    html('flightText', `航行第 <span>${69 + Math.floor(n / 365)}</span> 年`);
    html('destText', s.arrived ? '已抵达星港 b' : `距星港 b 还有 <span>${left}</span> 年`);
    html('dayIcon', ic(V.tod(p.now) >= 360 && V.tod(p.now) < 1140 ? 'sun' : 'moon', 23));
    text('nowTime', d.time);
    text('nowDate', d.full);
    text('dayNum', s.ended ? '航行结束' : speed === 0 ? '已暂停' : `第 ${n + 1} 天`);
    for (const b of $('playback').querySelectorAll('[data-id]')) {
      const on = speed === +b.dataset.id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
      b.disabled = s.ended;
    }
    const v =
      {
        person: 'crew',
        social: 'crew',
        family: 'crew',
        room: 'rooms',
        resource: 'stocks',
        voyage: 'log',
        post: 'log',
      }[view?.name] || view?.name;
    for (const b of $('dock').querySelectorAll('[data-a]')) b.classList.toggle('active', v === b.dataset.a);
    $('dock').querySelector('.notify').hidden = !(s.urgent.length || warn.length);
    let alerts = '';
    if (s.urgent.length) {
      const one = V.encounter(s.urgent[0].id);
      alerts += `<button data-a="incident" data-id="${one.id}">${ic('bell', 17)}<span>${e(one.title)}</span>${s.urgent.length > 1 ? `<i>${s.urgent.length}</i>` : ''}${ic('right', 15)}</button>`;
    }
    if (warn.length)
      alerts += `<button data-a="log" data-tab="events">${ic('alert', 16, 'bad')}<span>${e(warn[0][1])}</span>${warn.length > 1 ? `<i>${warn.length}</i>` : ''}${ic('right', 14)}</button>`;
    html('announcements', alerts, true);
  }
  return {
    V,
    P,
    R,
    ic,
    $,
    e,
    int,
    fmt,
    abs,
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
    needs,
    aicons,
    nav,
    paintAll,
    html,
    text,
    toast,
    init,
    hud,
    hideTip,
  };
})();

Object.assign(
  D,
  (() => {
    const {
      V,
      P,
      R,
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
      needs,
      aicons,
      paintAll,
      html,
    } = D;
    function personRow(p, q, sub = '', right = '', action = 'person', obj = {}) {
      if (!q) return '';
      const gone = !alive(q);
      return `<button class="item resident ${gone ? 'past' : ''}" data-a="${action}" data-id="${q.id}"${attrs(obj)}>${face(q, 'mini')}<span class="grow"><b>${e(q.name)} ${p.focus === q.id ? ic('focus', 14, 'gold') : ''}<small>${e(q.age)} 岁 · ${e(q.role)}</small></b><small>${sub || (gone ? '离世于 ' + V.date(q.deadAt).full : e(R[q.room]?.name) + ' · ' + e(q.activity))}</small></span>${right || (q.task ? tag('安排中', 'gold') : q.health < 62 ? tag('需照护', 'bad') : q.onDuty ? tag('值班', 'cool') : '')}${ic('right', 15, 'muted')}</button>`;
    }
    function allPeople(game, v) {
      const s = game.s,
        p = s.people,
        t = v.tab || 'list',
        d = P.summary(p),
        past = t === 'past',
        id = v.filter || 'all',
        query = v.q?.trim().toLowerCase() || '';
      const arr = (past ? p.archive.slice().reverse() : p.crew).filter(
        (q) =>
          [q.name, q.role, R[q.room]?.name, R[q.work]?.name, '第' + q.generation + '代']
            .join(' ')
            .toLowerCase()
            .includes(query) &&
          (past ||
            id === 'all' ||
            (id === 'duty' && q.onDuty) ||
            (id === 'child' && q.age < 18) ||
            (id === 'old' && q.age >= 68) ||
            (id === 'care' && Math.min(q.health, q.energy, q.hunger, q.mood, q.social) < 45) ||
            (id === 'story' && P.stories(p, q.id).length)),
      );
      const max = v.max || 32;
      let list = arr
        .slice(0, max)
        .map((q) => personRow(p, q, '', id === 'story' && !past ? tag('有心事', 'gold') : ''))
        .join('');
      return [
        '居民名册',
        'crew',
        tabs(
          [
            ['list', `在船 ${d.count}`],
            ['past', `纪念册 ${p.archive.length}`],
          ],
          t,
        ),
        stats(
          past
            ? [
                ['已历世代', d.generation],
                ['新生儿', d.births],
                ['已离世', d.deaths],
              ]
            : [
                ['工作年龄', d.workers],
                ['未成年', d.children],
                ['退休', d.retired],
                ['平均心情', int(d.mood), 'cool'],
              ],
        ) +
          `<div class="filter"><label class="search">${ic('search', 16)}<input id="crewSearch" type="search" value="${e(v.q)}" placeholder="搜索姓名、岗位或舱室" aria-label="搜索居民"></label>${
            past
              ? ''
              : `<select aria-label="筛选居民" id="rosterFilter">${Object.entries({
                  all: '全部',
                  duty: '值班中',
                  child: '未成年',
                  old: '退休',
                  care: '需照护',
                  story: '有心事',
                })
                  .map(([k, label]) => `<option value="${k}" ${id === k ? 'selected' : ''}>${label}</option>`)
                  .join('')}</select>`
          }</div>` +
          (list
            ? `<div class="list">${list}</div>`
            : empty(
                past && !p.archive.length ? '纪念册还是空的' : '没有匹配的居民',
                past && !p.archive.length
                  ? '以后可以在这里回顾离世居民的生平，追溯他们留下的亲人与物品。'
                  : '试试其他名字或清除筛选。',
                'crew',
              )) +
          (arr.length > max ? btn('more', '再看 ' + Math.min(arr.length - max, 32) + ' 人', {}, 'wide') : ''),
      ];
    }
    function action(a, p, other, compact = false) {
      if (!a) return '';
      const opt = { id: p.id, key: a.id, other };
      const tip = a.reason || a.desc;
      if (compact)
        return btn(
          'act',
          `${ic(aicons[a.id], 17)}<span>${e(a.label)}</span><small>${a.minutes} 分</small>`,
          opt,
          'activity',
          a.disabled ? a.reason : '',
          tip,
        );
      return `<button class="option${a.disabled ? ' unavailable' : ''}" data-a="act"${attrs(opt)} ${a.disabled ? 'disabled' : ''}><span class="opticon">${ic(aicons[a.id], 18)}</span><span class="grow"><b>${e(a.label)} <small>${a.minutes} 分钟</small></b><small>${e(tip)}</small></span>${ic(a.disabled ? 'lock' : 'right', 15, 'muted')}</button>`;
    }
    function queue(p, q) {
      if (!q?.task) return '';
      const t = q.task;
      return `<section class="box emph ongoing"><div class="spread"><span class="eyebrow">${ic('time', 15)} 进行中</span><small>${e(R[t.room]?.name)} · 剩余 ${shortTime(t.until - p.now)}</small></div><h4>${e(t.label)}</h4>${bar(((p.now - t.since) / (t.until - t.since)) * 100)}<div class="buttons">${btn('cancelAct', '取消安排', { id: q.id }, 'plain')}${btn('complete', ic('skip', 16) + ' 推进至完成', { end: t.until, id: q.id }, 'primary')}</div></section>`;
    }
    function personSummary(p, q, d) {
      const past = !alive(q),
        on = q.id === p.focus;
      return (
        `<div class="identity ${past ? 'past' : ''}">${face(q)}<div class="grow"><div class="spread"><b>${e(q.name)}</b>${past ? tag('纪念', '') : on ? btn('locate', ic('focus', 14) + ' 正在跟随', { id: q.id }, 'tiny marked') : btn('follow', ic('focus', 14) + ' 跟随', { id: q.id }, 'tiny')}</div><div class="summary">${q.age} 岁 · 第 ${q.generation} 代 · ${e(q.role)}</div><div class="tags">${d.traits.map((t) => tag(e(t))).join('')}${past ? '' : tag(e(d.condition), q.health < 50 ? 'bad' : 'cool')}</div></div></div>` +
        (past
          ? `<div class="context">${ic('book', 15)} ${V.date(q.birthDay * 1440 - 480).full} — ${V.date(q.deadAt).full}</div>`
          : `<button class="context" data-a="room" data-id="${q.room}">${ic(R[q.room].icon, 16)} ${e(R[q.room].name)}<em></em><span class="grow">${e(q.activity)}</span>${ic('right', 15)}</button>`)
      );
    }
    function needsBars(q) {
      return `<div class="vitals">${Object.entries(needs)
        .map(
          ([k, [t, i, c]]) =>
            `<div style="--tone:${c}"><span>${ic(i, 14)} ${t}</span><b class="num${q[k] < 24 ? ' bad' : ''}">${int(q[k])}</b>${bar(q[k], 'custom')}</div>`,
        )
        .join('')}</div>`;
    }
    function story(p, q, d) {
      const a = d.story;
      if (!a) return '';
      return `<section class="box story"><div class="spread"><span class="eyebrow">${ic('msg', 15)} 居民故事</span><small>还剩 ${shortTime(a.expires - p.now)}</small></div><h4>${e(a.title)}</h4><p>${e(a.text)}</p>${a.choices.map((c) => `<button class="choice" data-a="choose" data-id="${q.id}" data-key="${e(c.id)}"><span><b>${e(c.label)}</b><small>${e(c.desc)}</small></span>${ic('right', 15)}</button>`).join('')}</section>`;
    }
    function goal(p, q, d, actions) {
      const a = actions.find((k) => k.id === 'project');
      return `<section class="box emph goal"><div class="spread"><span class="eyebrow">${ic('diamond', 16)} 个人心愿 · ${e(d.projectStage)}</span><strong class="num gold">${int(d.progress)}%</strong></div><h4>${e(d.objective)}</h4>${bar(d.progress)}<p>${e(d.projectDesc)}</p>${a && !q.task ? btn('act', ic(a.disabled ? 'lock' : 'diamond', 16) + e(a.label) + ' · ' + a.minutes + ' 分钟', { id: q.id, key: 'project' }, 'wide marked', a.disabled ? a.reason : '', a.desc) + (a.disabled ? `<small class="bad">${e(a.reason)}</small>` : '') : ''}</section>`;
    }
    function favor(p, q, d, actions) {
      const a = actions.find((k) => k.id === 'favor');
      if (!d.request || !a || q.task?.id === 'favor') return '';
      return `<section class="box"><div class="spread"><span class="eyebrow cool">${ic('heart', 15)} 邀约</span><small>还剩 ${shortTime(d.request.expires - p.now)}</small></div><h4>${e(d.request.title)}</h4><p>${e(d.request.desc)}</p>${btn('act', e(a.label) + ' · ' + a.minutes + ' 分钟', { key: 'favor', id: q.id }, 'wide', a.reason, a.desc)}${a.reason ? `<small>${e(a.reason)}</small>` : ''}</section>`;
    }
    function social(game, v) {
      const p = game.s.people,
        q = P.get(p, +v.id),
        target = P.get(p, +v.other);
      if (!q || !target) return allPeople(game, {});
      const d = P.info(p, q.id),
        rel = d.relations.find((a) => a.id === target.id),
        acts = P.actions(p, q.id, target.id);
      return [
        '相处时光',
        'heart',
        '',
        `<div class="together"><div>${face(q)}<b>${e(q.name)}</b></div><div>${ic('heart', 22, 'gold')}<strong class="gold num">${rel?.score ?? 0}</strong><small>${e(rel?.relation || '相识')}</small></div><div>${face(target)}<b>${e(target.name)}</b></div></div>${btn('person', `查看${e(target.name)}的档案 ${ic('right', 14)}`, { id: target.id }, 'wide plain')}` +
          queue(p, q) +
          (target.task && target.task.ownerId !== q.task?.ownerId ? queue(p, target) : '') +
          (acts.length
            ? row('一起做点什么', '亲密度最高为 100') + acts.map((a) => action(a, q, target.id)).join('')
            : empty('这段记忆已收入纪念册', '可以在个人日志里回顾彼此的故事。')),
      ];
    }
    function person(game, v) {
      const { s } = game,
        p = s.people,
        q = P.get(p, +v.id);
      if (!q) return allPeople(game, {});
      const d = P.info(p, q.id),
        past = !alive(q),
        t = past && v.tab !== 'relations' ? 'diary' : v.tab || 'life';
      const menu = past
        ? [
            ['diary', '生平'],
            ['relations', '亲友'],
          ]
        : [
            ['life', '生活'],
            ['relations', '关系'],
            ['schedule', '日程'],
            ['skills', '技能'],
            ['diary', '日记'],
          ];
      let body = personSummary(p, q, d);
      if (t === 'life') {
        const acts = P.actions(p, q.id);
        body += needsBars(q) + queue(p, q) + story(p, q, d) + goal(p, q, d, acts) + favor(p, q, d, acts);
        body +=
          row('日常行动', q.task ? '安排结束后可选择' : '选择后立即开始') +
          `<div class="actiongrid">${acts
            .filter((x) => !['favor', 'project'].includes(x.id))
            .map((a) => action(a, q, undefined, true))
            .join('')}</div>`;
        body +=
          btn('tab', ic('crew', 16) + ' 找人聊聊', { id: 'relations' }, 'wide') +
          `<blockquote>${e(d.thought)}</blockquote>`;
      } else if (t === 'relations') {
        if (d.familyPlan)
          body += `<section class="box emph"><h4>${ic('family', 16)} 育儿计划</h4><p>${crewnames(p, d.familyPlan.parents).replace('→', '和')}将在 ${V.date(d.familyPlan.due * 1440 - 480).full} 左右迎来孩子。</p></section>`;
        const family = d.relations.filter((r) => r.family),
          friends = d.relations.filter((r) => !r.family);
        body += btn('family', ic('family', 16) + ' 查看' + e(q.name) + '的家谱', { id: q.id }, 'wide marked');
        body += `<p class="intro">${past ? '这份名册保留了家庭和朋友的记忆。' : '选择一位居民，邀请对方聊天、用餐或交流技能。亲密度达到 72 的合适对象可以结为伴侣。'}</p>`;
        for (const [title, rel] of [
          ['家庭', family],
          ['朋友与邻居', friends],
        ]) {
          if (!rel.length) continue;
          body +=
            row(title, `${rel.length} 人`) +
            `<div class="list">` +
            rel
              .map((a) => {
                const r = P.get(p, a.id);
                return personRow(
                  p,
                  r,
                  `${e(a.relation)} · ${a.alive ? e(R[r?.room]?.name) : '已故'}`,
                  `<span class="bond">${ic('heart', 13)} <b class="num">${int(a.score)}</b></span>`,
                  !past && a.alive ? 'social' : 'person',
                  !past && a.alive ? { owner: q.id } : {},
                );
              })
              .join('') +
            '</div>';
        }
        if (!d.relations.length) body += empty('暂时没有亲友记录');
      } else if (t === 'schedule') {
        body += queue(p, q);
        if (d.canAssign)
          body += `<section class="box"><div class="spread"><div><small>当前岗位</small><h4>${e(R[q.work].name)} · ${e(P.shifts[q.shift])}</h4></div>${btn('assign', '调整排班', { id: q.id }, 'tiny')}</div></section>`;
        body +=
          row('今日安排', V.date(p.now).time) +
          `<div class="schedule">${d.schedule.map((z) => `<button class="${z.active ? 'current' : ''}" data-a="room" data-id="${z.room}"><span class="num">${e(z.time)}</span><i></i><span>${e(z.label)}<small>${e(R[z.room]?.name)}</small></span></button>`).join('')}</div>`;
      } else if (t === 'skills') {
        body +=
          queue(p, q) +
          row('岗位技能', `心愿效率加成 +${d.projectBonus}%`) +
          `<p class="intro">训练可以提升指定技能。也可以向更熟练的邻居请教，或把手艺教给年轻人。</p>`;
        const train = P.actions(p, q.id).find((a) => a.id === 'train');
        body += `<div class="list">${d.skills.map((z) => `<div class="item skill">${ic(R[z.room].icon, 20, z.room === q.work ? 'gold' : 'soft')}<div class="grow"><div class="spread"><b>${e(z.name)} ${z.room === q.work && d.canAssign ? tag('主职', 'gold') : ''}</b><span class="num">${int(z.value)}</span></div>${bar(z.value, z.room === q.work ? 'gold' : 'cool')}</div>${train ? btn('act', '训练', { id: q.id, key: 'train', other: z.room }, 'tiny', train.reason, '练习' + z.name + ' · ' + train.minutes + ' 分钟') : ''}</div>`).join('')}</div>`;
        if (d.canAssign) body += btn('assign', ic('edit', 15) + ' 调整岗位和班次', { id: q.id }, 'wide');
      } else {
        body += `<p class="intro">${e(d.bio)}</p>`;
        if (!past)
          body += two(
            btn('rename', ic('edit', 15) + ' 更改姓名', { id: q.id }),
            btn('write', ic('journal', 15) + ' 写日记', { id: q.id }),
          );
        body += two(
          btn('family', ic('family', 15) + ' 家庭谱系', { id: q.id }),
          btn('post', ic('journal', 15) + ' 时光信箱', { id: q.id }),
        );
        if (d.keepsakes.length)
          body +=
            row('纪念柜', `${d.keepsakes.length} / 4`) +
            d.keepsakes
              .map(
                (o) =>
                  `<section class="box emph"><h4>${ic('gift', 17)} ${e(o.name)}</h4><p>${V.date(o.created).full} · 第 ${o.generation} 代</p><small>${crewnames(p, o.holders)}</small></section>`,
              )
              .join('');
        if (d.legacy.length)
          body +=
            row('人生足迹') +
            `<div class="memories">${d.legacy.map((x) => `<p>${ic('spark', 14, 'gold')} ${e(x)}</p>`).join('')}</div>`;
        body +=
          row('个人日记', `${d.diary.length} 条`) +
          `<div class="timeline">${d.diary.map((x) => `<article><small class="num">${stamp(x.minute)}</small><p>${e(x.text)}</p></article>`).join('') || empty('还没有写过日记')}</div>`;
      }
      return [past ? '纪念档案' : '居民档案', past ? 'book' : 'person', tabs(menu, t), body];
    }
    return { allPeople, personRow, person, social, queue };
  })(),
);

Object.assign(
  D,
  (() => {
    const {
      V,
      P,
      R,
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
      needs,
      personRow,
      paintAll,
      html,
    } = D;
    const cost = (parts, data) =>
      `${ic('parts', 14)} ${parts} 备件${data ? '　' + ic('atom', 14) + ' ' + data + ' 科研' : ''}`;
    const num = (n, unit) => `<span class="num">${n}</span>${unit ? ` <small>${e(unit)}</small>` : ''}`;
    function jobprogress(s, j, label, q) {
      const done = pct((100 * (s.people.now - j.start)) / (j.end - j.start));
      return `<section class="box emph"><div class="spread"><span class="eyebrow">${ic('tools', 15)} ${e(label)}</span><span class="gold num">${int(done)}%</span></div>${bar(done)}<div class="spread"><small>还需 ${shortTime(j.end - s.people.now)}</small>${btn('complete', ic('skip', 14) + ' 推进至完工', { end: j.end, key: q }, 'tiny marked')}</div></section>`;
    }
    function rooms(game, v) {
      const s = game.s,
        p = s.people,
        r = V.rates(s);
      const tab = v.tab || 'overview',
        nav = tabs(
          [
            ['overview', '舱室总览'],
            ['explore', '生活探索'],
          ],
          tab,
        );
      if (tab === 'explore') return ['舱室与生活', 'rooms', nav, Life.explore(game, p.focus)];
      let out = stats([
        ['当前发电', fmt(r.supply) + ' kW', 'cool'],
        ['负荷', fmt(r.use) + ' kW'],
        ['值班', p.crew.filter((x) => x.onDuty).length + ' 人'],
      ]);
      for (const [i, t] of ['居住与导航', '公共服务', '工程与保障'].entries()) {
        out +=
          row('ABC'[i] + ' 层 · ' + t) +
          `<div class="list">` +
          V.keys
            .slice(i * 3, i * 3 + 3)
            .map((k) => {
              const q = R[k],
                a = s.rooms[k],
                n = p.crew.filter((x) => x.room === k).length;
              return `<button class="item roomrow" data-a="room" data-id="${k}"><div class="roomicon">${ic(q.icon, 22)}</div><div class="grow"><b>${q.name} <small class="num">LV.${a.level}</small></b><small>${a.job ? e(a.job.label) + '进行中' : n + ' 人 · ' + fmt(r.kW[k]) + ' kW'}</small></div><div class="hp"><span class="num ${a.hp < 45 ? 'bad' : ''}">${int(a.hp)}%</span>${bar(a.hp, a.hp < 45 ? 'bad' : 'cool')}</div>${ic('right', 15, 'muted')}</button>`;
            })
            .join('') +
          `</div>`;
      }
      return ['舱室与生活', 'rooms', nav, out];
    }
    function room(game, v) {
      const { s } = game,
        p = s.people,
        k = v.id,
        a = s.rooms[k],
        q = R[k],
        r = V.rates(s),
        f = P.get(p, p.focus),
        avg = V.rates(s, true),
        on = p.crew.filter((x) => x.room === k),
        workers = p.crew.filter((x) => x.work === k && x.age >= 18 && x.age < 68),
        tab = v.tab || 'manage';
      let out =
        `<div class="roomhead"><div class="roomicon">${ic(q.icon, 25)}</div><div><b>${q.code} · ${q.name}</b><small>${a.job ? '施工中' : a.hp < 8 ? '设备停机' : a.hp < 45 ? '需要检修' : '运行正常'} · ${fmt(r.kW[k])} kW</small></div>${tag('LV. ' + a.level, 'gold')}</div>` +
        stats([
          ['完好度', fmt(a.hp) + '%', a.hp < 45 ? 'bad' : 'cool'],
          ['工作效率', int(r.eff[k] * 100) + '%'],
          ['在舱人数', on.length + ' 人'],
        ]);
      if (tab === 'manage') {
        const perf = {
          hab: `全船有 ${V.capacity(s)} 个铺位，已入住 ${p.crew.length} 人。`,
          farm: `预计收成 ${fmt(avg.harvest)} kg / 天，种植用水 ${fmt(avg.cropWater)} L / 天。`,
          bridge: `舰桥与观景厅预计每天获得 ${fmt(avg.data, 2)} 科研点。`,
          med: `当前医疗保障 ${int(r.env.medical * 100)}%，全船平均健康 ${int(P.summary(p).health)}。`,
          mess: `每天约供应 ${fmt(avg.foodUse)} kg 食物。现有库存可用 ${fmt(s.stocks.food / avg.foodUse)} 天。`,
          lounge: `全船平均心情 ${int(P.summary(p).mood)}，互信 ${int(s.stocks.trust)}。`,
          power: `发电 ${fmt(r.supply)} kW，当前电力余量 ${signed(r.net)} kW。`,
          shop: `每天预计生产 ${fmt(avg.parts, 2)} 件备件，已自动维护 ${s.tallies.maintained} 次。`,
          water: `每天预计处理 ${fmt(avg.waterGen)} L 水。与农场共同制氧 ${fmt(avg.oxygenGen)}% 储量。`,
        }[k];
        out += `<p class="intro">${q.desc}</p><p class="hint">${ic('trend', 16)} <span>${e(perf)}</span></p>`;
        if (f)
          out +=
            row(
              '和' + e(f.name) + '一起探索',
              btn('rooms', '全部物品 ' + ic('right', 13), { tab: 'explore' }, 'tiny plain'),
            ) + Life.actions(game, k, f.id);
        if (f)
          out += btn(
            'act',
            ic('pin', 16) + ` 让${e(f.name)}来这里 · 45 分钟`,
            { id: f.id, key: 'visit', other: k },
            'wide',
            f.task ? '请先完成或取消当前安排。' : '',
          );
        if (a.job) out += jobprogress(s, a.job, a.job.label, k);
        out += row('设备维护', `${V.policies.service[1][s.policy.service]}维护`);
        for (const kind of ['repair', 'upgrade']) {
          const j = V.jobs(s, k, kind),
            max = kind === 'upgrade' && a.level === 3,
            off = j.off || (j.parts > s.stocks.parts || j.data > s.stocks.data ? '储备不足' : '');
          out += `<section class="box"><div class="spread"><h4>${ic(kind === 'repair' ? 'wrench' : 'up', 16)} ${j.label}</h4><small>${max ? '最高等级' : shortTime(j.duration)}</small></div><p>${kind === 'repair' ? '恢复设备完好度至 100%。' : q.benefit + '。'}</p>${max ? '' : `<div class="spread"><span class="price">${cost(j.parts, j.data)}</span>${btn('job', off || (kind === 'upgrade' ? '升级至 LV. ' + (a.level + 1) : '开始检修'), { id: k, key: kind }, 'tiny marked', off)}</div>`}</section>`;
        }
        out += btn('stocks', ic('settings', 15) + ' 分配资源与维护策略', { tab: 'policy' }, 'wide plain');
      } else if (tab === 'farm') {
        out += `<p class="intro">播种和收获由农艺师自动安排。选择新品种后，本轮成熟的作物会先入库，再开始轮作。</p>`;
        out += s.farms
          .map((f, i) => {
            const [name, days, kg, water] = V.crops[f.crop],
              remain = ((1 - f.progress) * days) / avg.growth;
            return `<section class="box bed"><div class="spread"><h4>${ic('leaf', 17, 'cool')} ${i + 1} 区 · ${name}</h4><strong class="num cool">${Math.floor(f.progress * 100)}%</strong></div>${bar(f.progress * 100, 'cool')}<p>${isFinite(remain) ? (remain < 1 ? '约 ' + Math.max(1, Math.ceil(remain * 24)) + ' 小时' : '约 ' + fmt(remain) + ' 天') + ' 后收获' : '生长暂停'} · 预计 ${int(kg * (V.has(s, 'crops') ? 1.15 : 1))} kg</p><div class="spread"><span class="soft">下一轮　<b>${V.crops[f.next || f.crop][0]}</b></span>${btn('seed', '选择品种', { id: i }, 'tiny')}</div></section>`;
          })
          .join('');
        out += `<p class="intro">${s.blossom ? '梨树开花了。现在，经过农场的人都会停下来看一眼。' : '三组菜床中央是林家从地球带来的梨树。'}累计收获 ${s.tallies.harvest} 批。</p>`;
      } else {
        out +=
          row('此刻在舱内', on.length + ' 人') +
          (on.length
            ? `<div class="list">${on.map((z) => personRow(p, z)).join('')}</div>`
            : empty('这里暂时没有人', '基础设备仍由自动系统运行。', 'person'));
        out +=
          row('固定岗位', workers.length + ' 人') +
          (workers.length
            ? `<div class="list">${workers.map((z) => personRow(p, z, `${P.shifts[z.shift]} · ${e(P.skills[k])} ${int(z.skills[k])}`, tag('排班'), 'assign')).join('')}</div>`
            : empty('暂无固定岗位人员', '可从居民档案的日程页安排人员。', 'time')) +
          btn('staff', '从其他舱室调入', { id: k }, 'wide');
      }
      return [
        q.name,
        q.icon,
        tabs([['manage', '设备'], ...(k === 'farm' ? [['farm', '水耕床']] : []), ['team', '人员与排班']], tab),
        out,
      ];
    }
    function graph(s, k, max) {
      const list = s.history.map((x) => x[k]).concat(s.stocks[k]);
      if (list.length < 3) return '';
      const w = 318,
        h = 45;
      const points = list.map((n, i) => [
        fmt((i * w) / (list.length - 1)),
        fmt(4 + (h - 8) * (1 - V.clamp(n / max))),
      ]);
      return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="最近 ${list.length - 1} 次库存记录"><path d="M0 ${h}L${points.join(' L')}L${w} ${h}Z" stroke="none" fill="currentColor" opacity=".09"/><path d="M${points.join(' L')}" fill="none" stroke-width="1.7" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`;
    }
    function stocks(game, v) {
      const { s } = game,
        r = V.rates(s),
        avg = V.rates(s, true),
        t = v.tab || 'balances',
        b = s.stocks,
        caps = V.caps(s);
      let out = '';
      if (t === 'policy') {
        out += `<p class="intro">调整后立即生效。人员排班、供电与设备状况都会影响实际产量。</p>`;
        for (const [k, [title, options, descs]] of Object.entries(V.policies)) {
          let n = s.policy[k];
          out += `<section class="box"><h4>${title}</h4><div class="segments">${options.map((opt, i) => `<button data-a="policy" data-id="${k}" data-key="${i}" aria-pressed="${i === n}" class="${i === n ? 'selected' : ''}">${opt}</button>`).join('')}</div><p>${descs[n]}。</p></section>`;
        }
      } else {
        const data = {
          battery: [r.net, 'kW', `发电 ${fmt(r.supply)} kW，负荷 ${fmt(r.use)} kW`, 'power'],
          air: [
            avg.oxygenGen - avg.oxygenUse,
            '% / 天',
            `制氧 ${fmt(avg.oxygenGen)}%，消耗 ${fmt(avg.oxygenUse)}%`,
            'water',
          ],
          water: [
            avg.waterGen - avg.waterUse - avg.cropWater,
            'L / 天',
            `处理 ${fmt(avg.waterGen)} L，生活与种植消耗 ${fmt(avg.waterUse + avg.cropWater)} L`,
            'water',
          ],
          food: [
            avg.harvest - avg.foodUse,
            'kg / 天',
            `折算日均收获 ${fmt(avg.harvest)} kg，供应 ${fmt(avg.foodUse)} kg`,
            'farm',
          ],
          parts: [avg.parts, '件 / 天', '产量未扣除设备维护和工程用料', 'shop'],
          data: [avg.data, '点 / 天', '可用于舱室升级与长期研究', 'bridge'],
          trust: [null, '', '影响舒适度，受到伙食和公共设施影响', 'lounge'],
        };
        out += `<p class="intro">电量显示即时功率，其余为日均估算。收成按批入库，超出容量的物资不再储存。${s.history.length > 1 ? '曲线显示最近 ' + s.history.length + ' 次库存记录。' : ''}</p>`;
        for (const [k, [val, unit, desc, room]] of Object.entries(data)) {
          const [title, u, i] = V.goods[k],
            color = b[k] / caps[k] < 0.15 ? 'bad' : k === 'battery' ? 'gold' : 'cool';
          out += `<section class="box inventory" id="stock-${k}"><div class="spread"><h4>${ic(i, 17, color)} ${title}</h4><span class="count">${num(fmt(b[k]))} <small> / ${caps[k]} ${u}</small></span></div>${bar((b[k] / caps[k]) * 100, color)}${v.id === k || v.expanded ? graph(s, k, caps[k]) : ''}<p>${desc}</p><div class="spread"><span class="rate ${val < 0 ? 'bad' : 'cool'}">${val === null ? '' : signed(val, 2) + ' ' + unit}</span>${btn(k === 'data' ? 'tech' : 'room', (k === 'data' ? '科研项目' : R[room].name) + ic('right', 14), { id: room }, 'tiny plain')}</div></section>`;
        }
        if (s.history.length > 1)
          out += btn('graphs', ic('trend', 15) + (v.expanded ? ' 收起历史曲线' : ' 展开历史曲线'), {}, 'wide');
      }
      return [
        '物资与配给',
        'chest',
        tabs(
          [
            ['balances', '库存与收支'],
            ['policy', '运行策略'],
          ],
          t,
        ),
        out,
      ];
    }
    function tech(game) {
      const s = game.s,
        b = s.stocks,
        caps = V.caps(s),
        r = V.rates(s, true);
      let out = stats([
        ['科研点', fmt(b.data) + ' / ' + caps.data, 'gold'],
        ['备件', Math.floor(b.parts) + ' 件'],
        ['预计每日', signed(r.data, 2) + ' 点', 'cool'],
      ]);
      out += `<p class="intro">每项研究需要 8 小时，由舰桥统筹。成果持续到航行结束，同一时间只能开展一项研究。</p>`;
      if (s.research) out += jobprogress(s, s.research, V.tech[s.research.id][0], 'tech');
      out += row('研究项目', `${s.unlocked.length} / ${Object.keys(V.tech).length} 已完成`);
      for (const [k, [label, i, data, parts, desc]] of Object.entries(V.tech)) {
        const done = V.has(s, k),
          busy = s.research?.id === k,
          off = done
            ? '已投入使用'
            : busy
              ? '研究中'
              : s.research
                ? '等待空闲'
                : data > b.data || parts > b.parts
                  ? '储备不足'
                  : '';
        out += `<section class="box research"><div class="spread"><h4>${ic(i, 18, done ? 'cool' : 'gold')} ${label}</h4>${done ? tag(ic('check', 14) + ' 已应用', 'cool') : ''}</div><p>${desc}</p>${done ? '' : `<div class="spread"><span class="price">${cost(parts, data)}</span>${btn('research', off || '开始研究', { id: k }, 'tiny marked', off)}</div>`}</section>`;
      }
      out += btn('stocks', '调整工坊排产 ' + ic('right', 15), { tab: 'policy' }, 'wide');
      return ['科学研究', 'atom', '', out];
    }
    return { rooms, room, stocks, tech, jobprogress };
  })(),
);

Object.assign(
  D,
  (() => {
    const {
      V,
      P,
      R,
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
      paintAll,
      html,
    } = D;
    const eventIcons = {
      pastime: 'spark',
      letter: 'journal',
      mission: 'helm',
      project: 'diamond',
      chapter: 'flag',
      incident: 'bell',
      notice: 'bell',
      warning: 'alert',
      death: 'book',
      birth: 'spark',
      family: 'family',
      story: 'msg',
      system: 'settings',
      work: 'tools',
      build: 'wrench',
      farm: 'leaf',
      illness: 'med',
      heirloom: 'gift',
      mentor: 'book',
    };
    function log(game, v) {
      const { s } = game,
        p = s.people,
        t = v.tab || (s.urgent.length ? 'events' : 'recent'),
        max = v.max || 32;
      let list = '';
      if (t === 'events') {
        const warns = V.warnings(s);
        for (const [k, title] of warns)
          list += `<button class="option" data-a="room" data-id="${k}">${ic('alert', 18, 'bad')}<span class="grow"><b>${e(title)}</b><small>查看${R[k].name}</small></span>${ic('right', 16)}</button>`;
        for (const q of s.urgent) {
          const a = V.encounter(q.id);
          list += `<button class="option" data-a="incident" data-id="${a.id}">${ic(q.main ? 'flag' : 'bell', 18, 'gold')}<span class="grow"><b>${e(a.title)}</b><small>${R[a.room].name} · ${q.main ? '航行里程碑' : shortTime(q.expires - p.now) + ' 后值班组代行'}</small></span>${ic('right', 16)}</button>`;
        }
        if (!list)
          list += empty(
            '值班台暂无待办',
            '新的舱室事件与航行里程碑会出现在这里。每位居民的私事可以在个人档案中查看。',
            'bell',
          );
        list +=
          row('居民身边的事') +
          `<div class="list">` +
          p.crew
            .map((q) => {
              const a = P.stories(p, q.id)[0];
              return a ? D.personRow(p, q, e(a.title), tag('待回应', 'gold')) : '';
            })
            .join('') +
          '</div>';
        if (!p.crew.some((x) => P.stories(p, x.id).length))
          list += empty('此刻大家各忙各的', '等一段时间再来看看。', 'msg');
      } else {
        const records =
          t === 'record'
            ? s.record
            : t === 'chapters'
              ? s.chapters || s.record.filter((x) => ['mission', 'chapter'].includes(x.type))
              : s.log;
        if (t === 'record')
          list += `<p class="intro">记录家庭、成年、退休、心愿和工程等重要时刻。居民生平永久保存在纪念册中。</p>`;
        list += `<div class="journal">${
          records
            .slice(0, max)
            .map((x) => {
              const q = x.personId && P.get(p, x.personId),
                r = R[x.room],
                key = x.type === 'letter' ? 'post' : q ? 'person' : r ? 'room' : '',
                el = key ? 'button' : 'article';
              return `<${el} ${key ? `data-a="${key}" data-id="${q ? q.id : r.id}"` : ''} class="entry"><div class="entrymark">${ic(eventIcons[x.type] || 'journal', 16, x.type === 'warning' ? 'bad' : '')}</div><div class="grow"><div class="spread"><small class="num">${stamp(x.minute)}</small><small>${q ? e(q.name) : r?.name || ''}</small></div><b>${e(x.title)}</b><p>${e(x.text)}</p></div></${el}>`;
            })
            .join('') || empty('这里还没有记录')
        }</div>`;
        if (records.length > max) list += btn('more', '更早的记录 ' + ic('down', 14), {}, 'wide');
      }
      if (t === 'chapters' || t === 'recent')
        list =
          btn(
            'post',
            ic('journal', 15) + ' 时光信箱' + ((s.letters || []).some((x) => x.received != null) ? ' · 有来信' : ''),
            {},
            'wide marked',
          ) + list;
      return [
        '航行日志',
        'journal',
        tabs(
          [
            ['recent', '最近'],
            ['events', '待办' + (s.urgent.length ? ' ' + s.urgent.length : '')],
            ['record', '大事记'],
            ['chapters', '航程'],
          ],
          t,
        ),
        list,
      ];
    }
    function voyage(game) {
      const { s } = game,
        p = s.people,
        q = V.summary(s),
        n = p.now / V.YEAR,
        covered = V.clamp((68 + n) / 218) * 100,
        remain = Math.ceil(Math.max(0, V.END - p.now) / 1440),
        next = Encounters.milestones[s.milestone];
      const desc = s.ended
        ? '自动信标正在重复最后一份航行记录。'
        : s.arrived
          ? '几代人共同抵达了星港 b。可以留在近轨，继续照料船上的生活。'
          : '远望号离开地球时，谁也没有亲眼见过目的地。几代人将在这段航程里出生、生活、相遇，再把值班牌交给后来的人。';
      let out = `<section class="voyage"><div class="routeplot"><i></i><div class="line"></div><span style="left:${V.clamp(covered, 4, 96)}%">${ic('helm', 22)}</span><b></b></div><div class="spread"><small>地球 · 2118</small><small>星港 b · 2336</small></div><h4>${s.ended ? '航行中止' : s.arrived ? '已抵达星港 b' : '距离目的地还有 ' + (remain >= 365 ? Math.ceil(remain / 365) + ' 年' : remain + ' 天')}</h4><p>${desc}</p></section>`;
      out += stats([
        ['航行进度', fmt(covered) + '%', 'gold'],
        ['最高世代', '第 ' + q.generation + ' 代'],
        ['现有居民', q.count + ' 人'],
      ]);
      if (!s.ended) out += btn('time', ic('skip', 17) + ' 推进时间', {}, 'wide primary');
      out +=
        row('世代记录', `自 2186.01.01 起`) +
        `<dl class="facts">` +
        [
          ['出生', p.births + ' 人'],
          ['离世', p.deaths + ' 人'],
          ['达成心愿', s.tallies.goals + ' 次'],
          ['收成入库', s.tallies.harvest + ' 批'],
          ['自动维护', s.tallies.maintained + ' 次'],
          ['事件处理', s.tallies.resolved + ' 次'],
          ['航行里程碑', `${s.milestone} / ${Encounters.milestones.length}`],
        ]
          .map(([l, a]) => `<div><dt>${l}</dt><dd>${a}</dd></div>`)
          .join('') +
        '</dl>';
      if (next && !s.ended)
        out += `<p class="hint">${ic('flag', 16)}下一次航行里程碑预计在 ${V.date(next.day * V.DAY - 480).full}。</p>`;
      out += two(btn('log', '查看航程', { tab: 'chapters' }), btn('crew', '打开纪念册', { tab: 'past' }));
      return ['星际航程', 'orbit', '', out];
    }
    function drawer(game, reset = false) {
      const v = game.view,
        el = $('drawer'),
        scrim = $('scrim');
      $('app').classList.toggle('panel', !!v);
      if (!v) {
        el.hidden = scrim.hidden = true;
        return;
      }
      el.hidden = scrim.hidden = false;
      const renderers = {
        family: Life.family,
        post: Life.post,
        person: D.person,
        social: D.social,
        crew: D.allPeople,
        room: D.room,
        rooms: D.rooms,
        stocks: D.stocks,
        tech: D.tech,
        log,
        voyage,
      };
      const [title, i, tab, content] = renderers[v.name](game, v),
        top = $('drawerTop'),
        body = $('drawerContent');
      html(
        top,
        `<header>${game.stack.length ? icon('back', 'back', '返回') : ic(i, 21, 'gold')}<h2>${e(title)}</h2><div class="spacer"></div><button class="compactClock" data-a="pause" aria-label="${game.speed ? '暂停' : '继续'}">${ic(game.speed ? 'pause' : 'play', 13)} <span class="num">${V.date(game.s.people.now).time}</span></button>${icon('time', 'time', '推进时间 · T')}${icon('close', 'close', '关闭 · Esc')}</header>${tab}`,
        !reset,
      );
      html(body, content, !reset);
      paintAll(body, game.s.people);
      if (reset) {
        body.scrollTop = v.scroll || 0;
        if (v.name === 'stocks' && v.id && !v.scroll) {
          const spot = $('stock-' + v.id);
          if (spot) body.scrollTop = spot.offsetTop - body.offsetTop - 10;
        }
      }
    }
    function effectText(changes) {
      return Object.entries(changes)
        .map(
          ([k, v]) =>
            `<small class="${v < 0 ? 'bad' : 'cool'}">${e(V.goods[k]?.[0] || k)} ${signed(v)}${V.goods[k]?.[1] === '点' ? '' : V.goods[k]?.[1] || ''}</small>`,
        )
        .join('');
    }
    function incident(game, id) {
      const s = game.s,
        u = s.urgent.find((x) => x.id === id);
      if (!u) return null;
      let a = V.encounter(id);
      return [
        a.title,
        u.main ? 'flag' : 'bell',
        `<div class="context">${ic(R[a.room].icon, 16)}${R[a.room].name}<em></em>${u.main ? '航行里程碑' : '值班组将在 ' + shortTime(u.expires - s.people.now) + ' 后代行'}</div><p class="narrative">${e(a.text)}</p>${a.choices
          .map((c, i) => {
            let ok = V.affordable(s, c.effects);
            return `<button class="choice response" data-a="settle" data-id="${a.id}" data-key="${i}" ${ok ? '' : 'disabled'}><span><b>${e(c.label)}</b><span class="effects">${effectText(c.effects)}${ok ? '' : '<small class="bad">储备不足</small>'}</span></span>${ic(ok ? 'right' : 'lock', 17)}</button>`;
          })
          .join(
            '',
          )}<p class="note">各项变化受当前库存和容量上限影响。${u.main ? '这项决定会留在航程记录中。' : '超时后值班组将采用最后一项方案。'}</p>`,
      ];
    }
    return { log, voyage, drawer, incident };
  })(),
);

Object.assign(
  D,
  (() => {
    const {
      V,
      P,
      R,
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
      paintAll,
      html,
    } = D;
    const toggle = (key, label, on, note = '') =>
      `<button class="switchline" data-a="toggle" data-id="${key}" role="switch" aria-checked="${!!on}"><span class="grow"><b>${e(label)}</b>${note ? `<small>${e(note)}</small>` : ''}</span><i class="switch ${on ? 'on' : ''}"></i></button>`;
    const timeOpts = [
      [60, '1 小时'],
      [360, '6 小时'],
      [1440, '1 天'],
      [10080, '7 天'],
      [43200, '30 天'],
      [525600, '1 年'],
      [5256000, '10 年'],
      [13140000, '25 年'],
    ];
    const saveNames = { auto: '自动保存', slot1: '手动存档 1', slot2: '手动存档 2', undo: '推进前记录' };
    function countdown(game) {
      const s = game.s,
        p = s.people,
        f = P.get(p, p.focus),
        until = f?.task?.until;
      return [
        '推进时间',
        'skip',
        `<div class="context">${ic('time', 17)} <span class="num">${stamp(p.now)}</span><em></em>第 ${p.generation} 代</div>${until ? btn('complete', e(f.task.label) + ' · 至 ' + V.date(until).time, { id: f.id, end: until }, 'wide marked') : ''}<div class="jumpgrid">${timeOpts.map(([mins, name]) => btn('jump', name, { id: mins })).join('')}</div>${s.arrived ? '' : btn('jump', ic('orbit', 18) + ' 航行至星港 b · ' + V.date(V.END).year + ' 年', { id: 'end' }, 'wide marked')}${toggle('delegate', '由值班组处理事件', game.prefs.delegate, '开启后，跨日推进时由值班组采用最后一项方案。关闭后，遇到事件就停下。')}<p class="note">跨日推进按每日平均值估算，个人故事和邀约可能过期。${game.local ? '推进前自动保留一份回退记录。' : '浏览器未开放本地存储，请先导出当前存档。'}</p>`,
      ];
    }
    function saves(game) {
      let out = '';
      for (const [k, title] of Object.entries(saveNames)) {
        const slot = game.slotInfo(k),
          manual = k.startsWith('slot');
        let content =
          slot && !slot.error
            ? `${e(slot.name)} · ${slot.n} 人 · 第 ${slot.gen} 代<br><span class="num">${stamp(slot.now)}</span>`
            : slot?.error
              ? '存档无法读取'
              : '尚无记录';
        out += `<section class="box saveslot"><div><h4>${title}</h4><small>${content}</small></div><div class="buttons">${manual ? btn('save', '保存', { id: k }, 'tiny marked', game.local ? '' : '请使用文件导出') : ''}${btn('restore', '读取', { id: k }, 'tiny', !slot || slot.error ? '没有可用的存档' : '')}</div></section>`;
      }
      out +=
        two(btn('export', ic('download', 16) + ' 导出存档'), btn('import', ic('upload', 16) + ' 导入存档')) +
        `<p class="note">${game.local ? '每 30 秒和离开页面时自动保存。此版本接入游戏厅账号存档，日记和家书也会随进度同步。' : '本页无法使用本地存储。'}移动游戏文件或更换设备前，请导出 JSON 存档。</p>`;
      return ['航行存档', 'save', out];
    }
    function settings(game, t) {
      const p = game.prefs;
      let out = tabs(
        [
          ['prefs', '设置'],
          ['guide', '玩法'],
          ['keys', '快捷键'],
        ],
        t,
        'settingTab',
      );
      if (t === 'guide')
        out += `<section class="guide"><h4>从一棵梨树开始</h4><p>点击左上角的心愿，替林澜回复父亲。选择「推进心愿」，再点「推进至完成」，或看着她在农场工作。每次完成心愿都会留下一件可以传给下一代的纪念物。</p><h4>跟随居民生活</h4><p>点击人物或底部的居民名册，查看档案。选择「跟随」可切换主角。通过「关系」邀请亲友聊天、用餐、传授技能、结为伴侣或登记育儿计划。</p><h4>看看身边的物件</h4><p>进入舱室，点亮起的小菱形，或在「舱室」的「生活探索」里选择物件。每天每件物品可以体验一次。在日记或航行日志里打开时光信箱，给下一代留一封信。</p><h4>让飞船长期运转</h4><p>点击舱名查看设备、升级或排班。食物按批收获。备件可用于检修，也会被自动维护消耗。在物资页检查收支，调整照明、配餐和工坊排产。</p><h4>航行与接班</h4><p>点击右下角时间选择快进。留意值班台的新事件。居民会成长、退休和离世，系统会优先跟随亲人。右上角可查看历程与抵达时间。</p><h4>关于模拟</h4><p>船历每年 365 天，无闰日。长时段按天估算。人物行为和对话由本地规则与原创故事驱动。人口、育儿和生命保障为游戏化设定。</p></section>`;
      else if (t === 'keys')
        out += `<dl class="facts keys">${[
          ['暂停或继续', '空格'],
          ['1× / 4× / 16×', '1 / 2 / 3'],
          ['推进时间', 'T'],
          ['返回全船', 'H'],
          ['放大和缩小', '+ / −'],
          ['显示舱名', 'L'],
          ['环境音', 'M'],
          ['居民名册', 'C'],
          ['航行日志', 'J'],
          ['保存与读取', 'S'],
          ['返回或关闭', 'Esc'],
        ]
          .map(([a, b]) => `<div><dt>${a}</dt><dd><kbd>${b}</kbd></dd></div>`)
          .join(
            '',
          )}</dl><p class="note">拖动画面移动视角。滚轮或双指捏合可缩放，点击空白处关闭面板。游戏切到后台时暂停。</p>`;
      else
        out +=
          toggle('sound', '环境音', game.sound, '风道、动力舱和控制器的声音') +
          toggle('labels', '显示舱室名称', p.labels) +
          toggle('reduce', '减少动态效果', p.reduce, '立即切换视角并简化环境动画') +
          toggle('pauseEvent', '发生船内事件时暂停', p.pauseEvent, '不影响主动推进时间时的值班组设置') +
          toggle('delegate', '跨日推进时委托值班组', p.delegate) +
          `<div class="buttons settingsActions">${btn('saves', ic('save', 16) + ' 存档管理')}${document.fullscreenEnabled ? btn('fullscreen', ic('expand', 16) + (document.fullscreenElement ? ' 退出全屏' : ' 全屏')) : ''}</div>` +
          btn('restart', ic('replay', 16) + ' 开始新航程', {}, 'wide plain') +
          `<p class="note center">远望号 · YUANWANG 07　/　${game.s.hard ? '高磨损航程' : '标准航程'}　·　1.0</p>`;
      return ['设置与玩法', 'settings', out];
    }
    function summarize(game, m) {
      const { s } = game,
        p = s.people,
        q = V.summary(s),
        v = m.before,
        arrived = m.arrived,
        ended = s.ended,
        gap = q.now - v.now,
        years = Math.floor(gap / V.YEAR),
        days = Math.floor(gap / V.DAY) - years * 365,
        title = ended
          ? '最后一盏灯'
          : arrived
            ? '抵达星港 b'
            : m.interrupted
              ? '值班台有新消息'
              : m.stopped
                ? '已停止推进'
                : '这段时间里';
      const duration =
        (years ? years + ' 年 ' : '') + (days ? days + ' 天' : '') + (gap % 1440 ? ' ' + shortTime(gap % 1440) : '');
      let out = `<div class="context">${ic(ended ? 'signal' : arrived ? 'orbit' : 'time', 17)} ${stamp(q.now)}</div>`;
      if (arrived || ended)
        out += `<p class="narrative">${ended ? '居住段最后一位居民已经离世。自动信标仍在广播他们的记录。' : '远望号第一次把影子投向星港 b 的海面。经过六十八年远航和这段一百五十年的接力，舷窗外的蓝色终于有了名字。'}</p>`;
      if (gap) out += row('经过 ' + duration, '最高第 ' + q.generation + ' 代');
      out += stats([
        ['船内居民', q.count + ' 人'],
        ['出生', q.births - v.births + ' 人', 'cool'],
        ['离世', q.deaths - v.deaths + ' 人'],
      ]);
      if (gap) {
        out +=
          `<dl class="facts">` +
          [
            ['收获', q.harvest - v.harvest + ' 批'],
            ['例行维护', q.repairs - v.repairs + ' 次'],
            ['值班组处理事件', q.resolved - v.resolved + ' 次'],
            ['平均健康', int(v.health) + ' → ' + int(q.health)],
            ['平均心情', int(v.mood) + ' → ' + int(q.mood)],
          ]
            .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
            .join('') +
          '</dl>';
      }
      if (v.focus !== q.focus && !s.ended)
        out += `<p class="hint">${ic('crew', 17)}<span>${e(v.name)}的故事已收入纪念册。现在跟随${e(q.name)}。</span></p>`;
      const w = V.warnings(s);
      if (w.length) out += `<p class="hint bad">${ic('alert', 16)} ${w.map((a) => e(a[1])).join('、')}</p>`;
      const mail = (s.letters || []).filter((x) => x.received != null && x.received > v.now);
      if (mail.length)
        out += btn('post', ic('journal', 15) + ' 收到 ' + mail.length + ' 封跨越岁月的信', {}, 'wide marked');
      if (s.urgent.length)
        out += btn(
          'incident',
          ic('bell', 16) + ' 处理「' + e(V.encounter(s.urgent[0].id).title) + '」',
          { id: s.urgent[0].id },
          'wide marked',
        );
      out += two(
        btn('log', '航行记录', { tab: arrived ? 'chapters' : 'record' }),
        ended
          ? btn('saves', '读取存档', {}, 'primary')
          : btn('resume', arrived ? '继续近轨生活' : '回到飞船', {}, 'primary'),
      );
      return [title, ended ? 'signal' : arrived ? 'orbit' : 'time', out];
    }
    function content(game, m) {
      const { s } = game,
        p = s.people,
        q = P.get(p, +m.id),
        name = e(q?.name);
      switch (m.kind) {
        case 'object':
          return Life.object(game, m);
        case 'letter':
          return Life.letter(game, m);
        case 'time':
          return countdown(game);
        case 'saves':
          return saves(game);
        case 'settings':
          return settings(game, m.tab || 'prefs');
        case 'incident':
          return D.incident(game, m.id);
        case 'summary':
          return summarize(game, m);
        case 'progress':
          return [
            '正在推进船历',
            'orbit',
            `<div class="jumping"><strong class="num" id="jumpYear">${V.date(p.now).year}</strong><span id="jumpText">居民交班中</span><progress id="jumpBar" max="1" value="0"></progress></div>${btn('stop', '停在这里', {}, 'wide')}`,
          ];
        case 'confirm':
          return [
            m.title,
            'alert',
            `<p class="narrative">${e(m.msg)}</p>` +
              two(btn('dismiss', '取消'), btn('confirm', e(m.okLabel || '确定'), {}, 'primary')),
          ];
        case 'restart':
          return [
            '新的远航',
            'helm',
            `<p class="narrative">新航程从 2186 年 1 月 1 日开始，将替换当前进度和自动存档。已保存的手动存档会保留。</p>${btn('saves', ic('save', 17) + ' 先保存当前进度', {}, 'wide plain')}` +
              two(btn('new', '标准航程', { id: 0 }, 'primary'), btn('new', '高磨损航程', { id: 1 })) +
              `<p class="note">高磨损模式下设备的常规磨损增加 22%。两种模式都采用新的随机种子。</p>`,
          ];
        case 'seed': {
          const f = s.farms[m.id];
          return [
            '第 ' + (+m.id + 1) + ' 区 · 下一轮作物',
            'leaf',
            Object.entries(V.crops)
              .map(
                ([k, [title, days, kg, water, desc]]) =>
                  `<button class="option" data-a="sow" data-id="${m.id}" data-key="${k}">${ic(k === (f.next || f.crop) ? 'check' : 'leaf', 18, 'cool')}<span class="grow"><b>${title} ${k === f.crop ? tag('本轮', '') : ''}</b><small>${days} 天 · ${int(kg * (V.has(s, 'crops') ? 1.15 : 1))} kg · 用水 ${water} L</small><small>${desc}</small></span>${ic('right', 16)}</button>`,
              )
              .join('') + `<p class="note">按标准生长速度计算。选择本轮作物可取消轮作。</p>`,
          ];
        }
        case 'assign':
          return [
            '岗位与班次',
            'time',
            `<div class="mini-id">${face(q, 'mini')}<span><b>${name}</b><p>${e(q.role)} · ${P.shifts[q.shift]}</p></span></div><label class="field">岗位<select id="jobRoom">${V.keys.map((k) => `<option value="${k}" ${k === (m.room || q.work) ? 'selected' : ''}>${R[k].name} · ${P.jobs[k]}　技能 ${int(q.skills[k])}</option>`).join('')}</select></label><label class="field">班次<select id="jobShift">${P.shifts.map((a, i) => `<option value="${i}" ${i === q.shift ? 'selected' : ''}>${a}　${['06:00 – 14:00', '14:00 – 22:00', '22:00 – 06:00'][i]}</option>`).join('')}</select></label><p class="note">调整后立即排班。正在进行的个人安排结束后，居民将回到新的日程中。</p>` +
              btn('applyAssign', '确定排班', { id: q.id }, 'wide primary'),
          ];
        case 'staff':
          return [
            '调入' + R[m.id].name,
            'crew',
            `<p class="intro">选择要调整岗位的居民。按${P.skills[m.id]}技能从高到低排列。</p><div class="list">${
              p.crew
                .filter((r) => r.age >= 18 && r.age < 68 && r.work !== m.id)
                .sort((a, b) => b.skills[m.id] - a.skills[m.id])
                .map((r) =>
                  D.personRow(
                    p,
                    r,
                    `${P.shifts[r.shift]} · ${e(R[r.work].name)}`,
                    tag('技能 ' + int(r.skills[m.id])),
                    'assign',
                    { room: m.id },
                  ),
                )
                .join('') || empty('暂无可调入的居民')
            }</div>`,
          ];
        case 'rename':
          return [
            '更改姓名',
            'edit',
            `<label class="field">居民姓名<input type="text" id="editName" autocomplete="off" maxlength="24" value="${name}"></label><p class="note">名字至多 12 个字符。过去的日记会保留原来的署名。</p>` +
              btn('applyName', '确认更名', { id: m.id }, 'wide primary'),
          ];
        case 'write':
          return [
            '为' + name + '写日记',
            'journal',
            `<label class="field">${stamp(p.now)}<textarea rows="5" id="writeNote" maxlength="180" placeholder="想把什么留给以后的自己？"></textarea></label><p class="note">最多 180 个字符。日记会保留最近 24 条记录。</p>` +
              btn('applyNote', '写入日记', { id: m.id }, 'wide primary'),
          ];
        default:
          return null;
      }
    }
    function modal(game) {
      const m = game.modal,
        overlay = $('overlay'),
        dlg = $('modal');
      $('toast').hidden = true;
      if (!m) {
        overlay.hidden = true;
        document.querySelectorAll('#app > [inert]').forEach((el) => (el.inert = false));
        return;
      }
      const data = content(game, m);
      if (!data) {
        game.modal = null;
        modal(game);
        return;
      }
      const [title, i, body] = data;
      const old = dlg.querySelector('.modalbody');
      const y = old?.scrollTop || 0;
      for (const el of document.querySelectorAll('#stage,#top,#hud,#missionbar,#announcements,#maptools,#drawer'))
        el.inert = true;
      overlay.hidden = false;
      dlg.innerHTML = `<header>${ic(i, 21, 'gold')}<h2 id="modalTitle">${e(title)}</h2><div class="spacer"></div>${m.kind === 'progress' ? '' : icon('dismiss', 'close', '关闭 · Esc')}</header><div class="modalbody">${body}</div>`;
      paintAll(dlg, game.s.people);
      if (m.keep) dlg.querySelector('.modalbody').scrollTop = y;
      const target = dlg.querySelector('textarea,input[type="text"]') || dlg.querySelector('button:not([disabled])');
      if (target) target.focus({ preventScroll: true });
      if (target?.id === 'editName') target.select();
    }
    return { modal, saveNames };
  })(),
);
