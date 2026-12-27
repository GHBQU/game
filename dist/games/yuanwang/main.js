/* 远望号 · Local runtime, input, calendar, save slots and synthetic vessel ambience. */
'use strict';
class HullAudio {
  start() {
    if (!this.ctx) {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) throw Error('浏览器不支持环境音');
      const c = (this.ctx = new AudioEngine()),
        out = (this.output = c.createGain());
      out.gain.value = 0;
      out.connect(c.destination);
      const length = 9 * c.sampleRate,
        noise = c.createBuffer(2, length, c.sampleRate);
      for (let z = 0; z < 2; z++) {
        const ch = noise.getChannelData(z);
        for (let i = 0; i < length; i++) ch[i] = (Math.random() * 2 - 1) * 0.64;
      }
      for (const [frequency, vol, q] of [
        [87, 0.8, 1.8],
        [335, 0.145, 0.67],
        [1460, 0.024, 0.3],
      ]) {
        const src = c.createBufferSource(),
          f = c.createBiquadFilter(),
          g = c.createGain();
        src.buffer = noise;
        src.loop = true;
        f.type = 'bandpass';
        f.frequency.value = frequency;
        f.Q.value = q;
        g.gain.value = vol;
        src.connect(f);
        f.connect(g);
        g.connect(out);
        src.start(0, Math.random() * 7);
      }
      for (const hz of [47.7, 48.03, 95.6]) {
        const o = c.createOscillator(),
          g = c.createGain();
        o.frequency.value = hz;
        g.gain.value = hz > 90 ? 0.009 : 0.021;
        o.connect(g);
        g.connect(out);
        o.start();
      }
    }
    this.ctx.resume().catch(() => {});
    this.volume(true);
  }
  volume(on) {
    if (this.ctx) this.output.gain.setTargetAtTime(on ? 0.67 : 0, this.ctx.currentTime, 0.14);
  }
  click() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const n = c.currentTime,
      osc = c.createOscillator(),
      a = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(845, n);
    osc.frequency.exponentialRampToValueAtTime(355, n + 0.043);
    a.gain.setValueAtTime(0.025, n);
    a.gain.exponentialRampToValueAtTime(0.0001, n + 0.048);
    osc.connect(a);
    a.connect(this.output);
    osc.start();
    osc.stop(n + 0.05);
  }
}
class ShipGame {
  constructor() {
    this.V = Voyage;
    this.P = People;
    this.prefix = 'ywsim.v5.';
    this.local = true;
    this.stack = [];
    this.view = null;
    this.modal = null;
    this.jump = null;
    this.speed = 1;
    this.lastSpeed = 1;
    this.sound = false;
    this.audio = new HullAudio();
    this.frac = 0;
    this.ready = false;
    this.pulse = 0;
    this.needsPaint = true;
    this.nextFrame = 0;
    this.held = false;
    this.prefs = {
      labels: true,
      reduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      delegate: true,
      pauseEvent: true,
    };
    try {
      localStorage.setItem(this.prefix + 'test', 'ok');
      localStorage.removeItem(this.prefix + 'test');
      const opts = JSON.parse(localStorage.getItem(this.prefix + 'options') || '{}');
      for (const k of Object.keys(this.prefs)) if (typeof opts[k] === 'boolean') this.prefs[k] = opts[k];
    } catch {
      this.local = false;
    }
    let cached = this.read('auto');
    try {
      if (cached) this.s = Voyage.parse(cached);
    } catch {
      this.badSave = true;
    }
    if (!this.s) this.s = Voyage.create(42);
    else this.restored = true;
    if (this.s.ended || (this.restored && this.s.urgent.length && this.prefs.pauseEvent)) this.speed = 0;
    D.init();
    this.applyPrefs();
    D.hud(this);
    this.world = new World({
      state: () => this.s,
      prefs: () => this.prefs,
      panel: () => !!this.view,
      modal: () => !!this.modal,
      freeze: () => !!this.modal || !!this.jump || document.hidden,
      speed: () => this.speed,
      selectedRoom: () => (this.view?.name === 'room' ? this.view.id : null),
      selectedPerson: () => (['person', 'social'].includes(this.view?.name) ? +this.view.id : this.s.people.focus),
      person: (id) => this.open('person', { id }),
      room: (id) => this.open('room', { id }),
      blank: () => {
        if (this.view) this.close();
      },
    });
    this.bind();
  }
  async boot() {
    const { $ } = D;
    try {
      await Promise.all([this.world.load(), document.fonts.ready]);
      this.world.resize();
      this.world.draw(0.033);
      this.ready = true;
      $('loader').hidden = true;
      this.last = performance.now();
      this.lastSave = this.last;
      this.uiTime = this.last;
      requestAnimationFrame((t) => this.tick(t));
      if (this.badSave) D.toast('自动存档无法读取，已保留原记录。可从存档菜单读取其他进度。', false);
      else if (this.restored) D.toast('已接续 ' + D.stamp(this.s.people.now) + ' 的航行');
      else if (!this.local) D.toast('当前浏览器无法自动保存，请在存档菜单导出文件。', false);
    } catch (err) {
      console.error(err);
      $('loader').innerHTML =
        '<b>未能打开游戏</b><span>' +
        D.e(err.message) +
        '</span><small>请使用完整的离线游戏文件。</small>' +
        D.btn('retry', '重新加载', {}, 'primary');
    }
  }
  read(key) {
    try {
      return localStorage.getItem(this.prefix + key);
    } catch {
      return null;
    }
  }
  write(key, val) {
    try {
      localStorage.setItem(this.prefix + key, val);
      this.local = true;
      return true;
    } catch {
      if (this.local) D.toast('浏览器保存空间不足，请导出存档文件。', false);
      this.local = false;
      return false;
    }
  }
  slotInfo(k) {
    const txt = this.read(k);
    if (!txt) return null;
    try {
      const a = JSON.parse(txt).state.people;
      return { name: People.get(a, a.focus)?.name || '无人', now: a.now, n: a.crew.length, gen: a.generation };
    } catch {
      return { error: true };
    }
  }
  save(k = 'auto') {
    if (k === 'auto' && (this.badSave || !this.ready || this.jump)) return false;
    const ok = this.write(k, Voyage.exportable(this.s));
    if (ok) {
      const b = document.querySelector('.tools [data-a="saves"]');
      b.classList.add('saved');
      clearTimeout(this.saveFlash);
      this.saveFlash = setTimeout(() => b.classList.remove('saved'), 1350);
    }
    return ok;
  }
  load(s) {
    this.modal = null;
    this.s = s;
    this.badSave = false;
    this.frac = 0;
    this.speed = 0;
    this.jump = null;
    this.lastSpeed = 1;
    this.stack = [];
    this.view = null;
    this.world.reset();
    D.modal(this);
    this.refresh(true);
    this.save();
    this.last = performance.now();
  }
  export() {
    const blob = new Blob([Voyage.exportable(this.s)], { type: 'application/json' }),
      a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download =
      '远望号-' +
      Voyage.date(this.s.people.now).full +
      '-' +
      Voyage.date(this.s.people.now).time.replace(':', '') +
      '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    D.toast('已生成 JSON 航行存档');
  }
  async import(file) {
    if (!file) return;
    try {
      if (file.size > 12 * 1024 * 1024) throw Error('文件过大，请选择远望号导出的存档');
      const s = Voyage.parse(await file.text());
      this.confirm(
        '导入航行记录',
        `载入 ${D.stamp(s.people.now)} 的进度，将替换当前航程与自动存档。手动存档保留。`,
        () => {
          this.load(s);
          D.toast('存档已导入，当前已暂停');
        },
        '导入',
      );
    } catch (err) {
      D.toast('无法读取文件，请选择有效的远望号 JSON 存档。', false);
    }
  }
  applyPrefs() {
    document.documentElement.classList.toggle('reduced', !!this.prefs.reduce);
    this.needsPaint = true;
  }
  toggle(id) {
    if (id === 'sound') {
      try {
        if (!this.sound) this.audio.start();
        else this.audio.volume(false);
        this.sound = !this.sound;
        D.toast(this.sound ? '环境音已开启' : '环境音已关闭');
      } catch {
        D.toast('当前设备无法开启环境音', false);
      }
    } else if (Object.hasOwn(this.prefs, id)) {
      this.prefs[id] = !this.prefs[id];
      this.write('options', JSON.stringify(this.prefs));
      this.applyPrefs();
    }
    if (this.modal) {
      this.modal.keep = true;
      D.modal(this);
    }
    this.refresh();
  }
  setSpeed(n) {
    if (this.s.ended) return;
    if (n > 0) this.lastSpeed = n;
    this.speed = n;
    this.needsPaint = true;
    this.last = performance.now();
    D.hud(this);
  }
  refresh(reset = false) {
    D.hud(this);
    D.drawer(this, reset);
    this.needsPaint = true;
    this.uiTime = performance.now();
  }
  center() {
    const v = this.view,
      p = this.s.people;
    if (v?.name === 'room') this.world.examine(v.id);
    else if (v && ['person', 'social'].includes(v.name) && D.alive(People.get(p, +v.id)))
      this.world.examine(People.get(p, +v.id).room, +v.id);
    else if (v && this.world.sideMode) {
      this.world.lock = null;
      this.world.aim(Math.max(0.74, (innerWidth - this.world.offset()) / innerWidth), 0, 0, this.world.offset());
    } else this.world.overview();
  }
  open(name, opts = {}, root = false) {
    if (this.modal) this.dismiss();
    if (root) this.stack = [];
    else if (this.view && (name !== this.view.name || opts.id != this.view.id)) {
      this.view.scroll = D.$('drawerContent').scrollTop;
      this.stack.push(this.view);
      if (this.stack.length > 18) this.stack.shift();
    }
    if (name === 'person' && opts.id == null) opts.id = this.s.people.focus;
    this.view = { name, ...opts };
    this.refresh(true);
    this.center();
  }
  close() {
    this.stack = [];
    this.view = null;
    this.world.overview();
    this.refresh();
  }
  back() {
    if (this.modal) {
      this.dismiss();
      return;
    }
    if (this.stack.length) {
      this.view = this.stack.pop();
      this.refresh(true);
      this.center();
    } else this.close();
  }
  popup(kind, data = {}) {
    D.hideTip();
    this.modal = { ...data, kind };
    D.modal(this);
    this.needsPaint = true;
  }
  dismiss() {
    if (this.jump) {
      this.jump.stop = true;
      return;
    }
    this.modal = null;
    this.last = performance.now();
    D.modal(this);
    this.needsPaint = true;
  }
  confirm(title, msg, handler, okLabel) {
    const last = this.modal;
    this.popup('confirm', { title, msg, handler, okLabel, last });
  }
  result(r, { close = false, top = false, silent = false } = {}) {
    if (!r) return;
    if (r.ok && close && this.modal) this.dismiss();
    if (!silent || !r.ok) D.toast(r.message, r.ok);
    if (!r.ok) return;
    Voyage.capture(this.s, r.events);
    if (top && this.view) this.view.scroll = 0;
    this.refresh(top);
    this.save();
  }
  afterAdvance(old, short = false) {
    const s = this.s,
      p = s.people,
      arrived = !old.arrived && s.arrived;
    if (s.ended || arrived) {
      this.speed = 0;
      this.refresh();
      this.save();
      this.popup('summary', { arrived, before: old.q });
      return;
    }
    if (old.issues < s.issue && s.urgent.length && this.prefs.pauseEvent) {
      this.setSpeed(0);
      this.refresh();
      D.toast('收到新的船内事件，时间已暂停');
    } else if (old.q.focus !== p.focus && p.focus) {
      D.toast('现在跟随' + People.get(p, p.focus).name + '。上一位居民的故事已收入纪念册。');
    } else if (
      !short &&
      s.log[0]?.id !== old.serial &&
      [
        'project',
        'action',
        'birth',
        'death',
        'mentor',
        'build',
        'family',
        'heirloom',
        'bond',
        'legacy',
        'letter',
        'pastime',
      ].includes(s.log[0]?.type)
    )
      D.toast(s.log[0].title);
  }
  old() {
    return { q: Voyage.summary(this.s), issues: this.s.issue, arrived: this.s.arrived, serial: this.s.serial };
  }
  runMinutes(mins, show = true) {
    const s = this.s;
    if (s.ended || this.jump || mins <= 0) return;
    if (this.modal) this.dismiss();
    const b = this.old();
    Voyage.advance(s, mins, false);
    this.frac = 0;
    this.world.reset();
    this.refresh();
    this.center();
    this.save();
    this.afterAdvance(b, true);
    if (show && !this.modal) {
      const a = s.log.find((x) => x.id > b.serial && !['notice', 'repair', 'warning'].includes(x.type));
      D.toast(a ? a.text || a.title : '已推进 ' + D.shortTime(mins));
    }
  }
  jumpBy(n) {
    if (this.s.ended || this.jump) return;
    const V = Voyage,
      s = this.s;
    let mins = n === 'end' ? Math.max(0, V.END - s.people.now) : Number(n);
    if (!s.arrived) mins = Math.min(mins, V.END - s.people.now);
    if (mins <= 0) return;
    if (mins < 1440) {
      this.runMinutes(mins);
      return;
    }
    if (!this.prefs.delegate && s.urgent.length) {
      this.popup('incident', { id: s.urgent[0].id });
      return;
    }
    const saved = this.save('undo'),
      before = V.summary(s),
      was = s.arrived;
    const start = () => {
      this.jump = { stop: false, goal: s.people.now + mins, before, was, auto: this.prefs.delegate };
      this.popup('progress');
      requestAnimationFrame(() => this.jumpFrame());
    };
    if (!saved && mins >= 365 * 1440)
      this.confirm(
        '未能保留回退记录',
        '本机暂时无法写入推进前存档。建议先导出当前航行记录。仍要继续推进吗？',
        start,
        '继续推进',
      );
    else start();
  }
  jumpFrame() {
    if (!this.jump) return;
    const V = Voyage,
      s = this.s,
      p = s.people,
      j = this.jump,
      start = performance.now();
    let stop = false;
    try {
      while (!j.stop && p.now < j.goal && !s.ended && performance.now() - start < 36) {
        const remain = j.goal - p.now;
        let n = Math.min(120, Math.floor(remain / 1440));
        if (n) {
          const advanced = V.skip(s, n, j.auto);
          if (advanced < n || (!j.auto && s.urgent.length) || (!j.was && s.arrived)) {
            stop = true;
            break;
          }
        } else {
          V.advance(s, remain, j.auto);
          break;
        }
      }
    } catch (err) {
      console.error(err);
      this.jump = null;
      this.dismiss();
      this.speed = 0;
      this.world.reset();
      this.refresh();
      D.toast('推进中断，可以读取推进前记录。', false);
      return;
    }
    D.text('jumpYear', V.date(p.now).full);
    D.text('jumpText', `第 ${p.generation} 代　·　${p.crew.length} 位居民　·　${p.births} 人出生`);
    D.$('jumpBar').value = (p.now - j.before.now) / (j.goal - j.before.now);
    if (!stop && !j.stop && p.now < j.goal && !s.ended) {
      requestAnimationFrame(() => this.jumpFrame());
      return;
    }
    this.jump = null;
    this.frac = 0;
    this.speed = 0;
    this.dismiss();
    this.world.reset();
    this.close();
    this.save();
    this.popup('summary', {
      before: j.before,
      arrived: !j.was && s.arrived,
      stopped: j.stop,
      interrupted: stop && !s.arrived && s.urgent.length > 0,
    });
  }
  tick(now) {
    const V = Voyage;
    requestAnimationFrame((t) => this.tick(t));
    if (!this.ready) return;
    const dt = Math.min(0.33, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (document.hidden || this.jump) return;
    if (!this.modal && this.speed && !this.s.ended) {
      this.frac += dt * this.speed * 2;
      const n = Math.floor(this.frac);
      if (n > 0) {
        this.frac -= n;
        const old = this.old();
        V.advance(this.s, n);
        this.afterAdvance(old);
        if ((now - this.uiTime >= 350 || old.serial !== this.s.serial) && !this.held) this.refresh();
      }
    }
    if (now - this.lastSave > 30000 && !this.modal) {
      this.lastSave = now;
      this.save();
    }
    if (
      (this.needsPaint || this.world.moving || this.world.dirty || (this.speed && !this.modal)) &&
      now - this.nextFrame >= (this.prefs.reduce && !this.world.moving ? 65 : 20)
    ) {
      const duration = Math.min(0.105, Math.max(0.001, (now - this.nextFrame) / 1000));
      this.nextFrame = now;
      this.world.draw(duration);
      this.needsPaint = false;
    }
  }
  bind() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]');
      if (!b || b.disabled || (this.jump && b.dataset.a !== 'stop')) return;
      if (this.sound) this.audio.click();
      this.handle(b.dataset.a, b.dataset);
    });
    document.addEventListener('pointerdown', () => {
      this.held = true;
    });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => (this.held = false));
    D.$('overlay').addEventListener('click', (e) => {
      if (e.target === D.$('overlay') && !this.jump) this.dismiss();
    });
    document.addEventListener('input', (e) => {
      if (e.target.id === 'crewSearch' && this.view) {
        this.view.q = e.target.value;
        this.view.max = 32;
        this.refresh();
      }
    });
    document.addEventListener('change', (e) => {
      if (e.target.id === 'rosterFilter' && this.view) {
        this.view.filter = e.target.value;
        this.view.max = 32;
        this.refresh();
      }
      if (e.target.id === 'importFile') {
        this.import(e.target.files?.[0]);
        e.target.value = '';
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (!this.ready || ev.isComposing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if (k === 'escape') {
        ev.preventDefault();
        this.back();
        return;
      }
      if (ev.target.matches('input,select,textarea')) {
        if (k === 'enter' && ev.target.id === 'editName') this.handle('applyName', this.modal);
        return;
      }
      if (this.modal || this.jump) return;
      const a = {
        ' ': 'pause',
        1: 'speed1',
        2: 'speed4',
        3: 'speed16',
        '+': 'zoomIn',
        '=': 'zoomIn',
        '-': 'zoomOut',
        h: 'overview',
        l: 'labels',
        m: 'sound',
        t: 'time',
        s: 'saves',
        c: 'crew',
        j: 'log',
        '?': 'settings',
      }[k];
      if (!a) return;
      ev.preventDefault();
      if (ev.repeat && a !== 'zoomIn' && a !== 'zoomOut') return;
      if (a.startsWith('speed')) this.setSpeed(+a.slice(5));
      else if (a === 'pause') this.handle('pause');
      else this.handle(a, {});
    });
    window.addEventListener('resize', () => {
      if (this.view) this.center();
      this.needsPaint = true;
    });
    document.addEventListener('fullscreenchange', () => {
      if (this.modal?.kind === 'settings') D.modal(this);
    });
    window.addEventListener('blur', () => {
      this.held = false;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.save();
        this.audio.volume(false);
      } else {
        this.last = performance.now();
        this.needsPaint = true;
        if (this.sound) this.audio.volume(true);
      }
    });
    window.addEventListener('pagehide', () => this.save());
  }
}

ShipGame.prototype.handle = function (a, o = {}) {
  const { s, view: v, modal: m } = this,
    p = s.people,
    P = People,
    V = Voyage,
    { id, key, tab, other } = o,
    { $, toast } = D,
    actor = +id || p.focus;
  switch (a) {
    case 'retry':
      location.reload();
      break;
    case 'overview':
      this.close();
      break;
    case 'zoomIn':
    case 'zoomOut':
      this.world.zoomButton(a === 'zoomIn');
      break;
    case 'sound':
    case 'labels':
      this.toggle(a);
      break;
    case 'toggle':
      this.toggle(id);
      break;
    case 'speed':
      this.setSpeed(+id);
      break;
    case 'pause':
      this.setSpeed(this.speed ? 0 : this.lastSpeed);
      this.refresh();
      break;
    case 'close':
      this.close();
      break;
    case 'back':
      this.back();
      break;
    case 'dismiss':
      if (m?.last) {
        this.modal = m.last;
        D.modal(this);
      } else this.dismiss();
      break;
    case 'confirm':
      if (m?.kind === 'confirm') {
        this.dismiss();
        m.handler();
      }
      break;
    case 'tab':
      if (v) {
        v.tab = id;
        v.scroll = 0;
        v.max = 32;
        v.q = '';
        v.filter = 'all';
        this.refresh(true);
      }
      break;
    case 'more':
      if (v) {
        v.max = (v.max || 32) + 32;
        this.refresh();
      }
      break;
    case 'crew':
    case 'rooms':
    case 'stocks':
    case 'log':
    case 'tech':
    case 'voyage': {
      if (v?.name === a && !m && !tab && !id) this.close();
      else this.open(a, { tab }, !tab);
      break;
    }
    case 'resource':
      this.open('stocks', { id, tab: 'balances' }, true);
      break;
    case 'graphs':
      v.expanded = !v.expanded;
      v.id = null;
      this.refresh();
      break;
    case 'wish':
      this.open('person', { id: p.focus, tab: 'life' }, true);
      break;
    case 'person':
      this.open('person', { id: actor, tab: tab || 'life' }, !id);
      break;
    case 'room':
      this.open('room', { id, tab });
      break;
    case 'social':
      this.open('social', { id: +o.owner, other: +id });
      break;
    case 'locate':
      this.center();
      break;
    case 'follow':
      this.result(P.follow(p, actor));
      this.center();
      break;
    case 'choose':
      this.result(P.choose(p, actor, key));
      break;
    case 'act': {
      const to = other == null ? undefined : V.keys.includes(other) ? other : +other;
      const r = P.act(p, actor, key, to);
      this.result(r, { top: true });
      if (r.ok) {
        if (v?.name === 'room') this.open('person', { id: actor });
        else {
          if (v?.name === 'person' && !['life', 'skills'].includes(v.tab)) {
            v.tab = 'life';
            this.refresh(true);
          }
          this.center();
        }
      }
      break;
    }
    case 'complete':
      this.runMinutes(Math.max(0, +o.end - p.now));
      break;
    case 'object':
      this.popup('object', { id, owner: +o.owner || p.focus });
      break;
    case 'begin': {
      const actor = +o.owner,
        r = Life.begin(s, id, +key, actor);
      this.result(r, { close: true });
      if (r.ok) {
        this.open('person', { id: actor, tab: 'life' });
        this.center();
      }
      break;
    }
    case 'family':
      this.open('family', { id: actor });
      break;
    case 'kin':
      this.view.id = actor;
      this.view.scroll = 0;
      this.refresh(true);
      break;
    case 'post':
      this.open('post', { id: actor });
      break;
    case 'letter':
      this.popup('letter', { id: actor });
      break;
    case 'seal':
      this.result(Life.write(s, actor, $('recipient').value, +$('delivery').value, $('letterText').value), {
        close: true,
        top: true,
      });
      break;
    case 'cancelAct':
      this.result(Life.cancel(s, actor));
      this.center();
      break;
    case 'assign':
      this.popup('assign', { id: actor, room: o.room });
      break;
    case 'applyAssign': {
      const q = People.get(p, actor),
        work = $('jobRoom').value,
        shift = +$('jobShift').value;
      const changed = q.work !== work || q.shift !== shift;
      const result = P.assign(p, actor, work, shift);
      if (changed && result.ok) V.add(s, 'work', q.name + '调整班次', result.message, work, actor);
      this.result(result, { close: true });
      this.center();
      break;
    }
    case 'applyName':
      this.result(P.rename(p, actor, $('editName').value), { close: true });
      break;
    case 'applyNote':
      this.result(P.remember(p, actor, $('writeNote').value.trim()), { close: true });
      break;
    case 'seed':
    case 'staff':
    case 'write':
    case 'rename':
    case 'incident':
      this.popup(a, { id });
      break;
    case 'job':
      this.result(V.job(s, id, key), { top: true });
      break;
    case 'sow':
      this.result(V.sow(s, +id, key), { close: true });
      break;
    case 'policy':
      this.result(V.policy(s, id, +key));
      break;
    case 'research':
      this.result(V.research(s, id), { top: true });
      break;
    case 'settle': {
      const before = this.old();
      this.result(V.settle(s, id, +key), { close: true });
      this.afterAdvance(before, true);
      break;
    }
    case 'time':
      if (s.ended) {
        this.popup('saves');
        break;
      }
      this.popup('time');
      break;
    case 'jump':
      this.jumpBy(id);
      break;
    case 'stop':
      if (this.jump) this.jump.stop = true;
      break;
    case 'resume':
      this.dismiss();
      this.setSpeed(this.lastSpeed || 1);
      break;
    case 'saves':
    case 'settings':
    case 'restart':
      this.popup(a);
      break;
    case 'settingTab':
      this.popup('settings', { tab: id });
      break;
    case 'fullscreen': {
      const promise = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      promise?.catch(() => toast('浏览器暂时无法切换全屏。', false));
      break;
    }
    case 'save': {
      const store = () => {
        const ok = this.save(id);
        this.popup('saves');
        toast(ok ? '已写入' + D.saveNames[id] : '存档失败，请导出文件。', ok);
      };
      if (this.read(id))
        this.confirm('覆盖存档', '确定用现在的航程覆盖「' + D.saveNames[id] + '」吗？', store, '覆盖');
      else store();
      break;
    }
    case 'restore':
      try {
        const loaded = V.parse(this.read(id));
        this.confirm(
          '读取' + D.saveNames[id],
          `将回到 ${D.stamp(loaded.people.now)}。当前未保存的进度会被替换。`,
          () => {
            this.load(loaded);
            toast('已读取进度，当前已暂停');
          },
          '读取',
        );
      } catch {
        toast('这份存档暂时无法读取。', false);
      }
      break;
    case 'export':
      this.export();
      break;
    case 'import':
      $('importFile').click();
      break;
    case 'new':
      this.load(V.create(Math.floor(Math.random() * 2147483646) + 1, !!+id));
      this.setSpeed(1);
      toast('新航程已开始');
      break;
  }
};
window.ark = new ShipGame();
window.ark.boot();
