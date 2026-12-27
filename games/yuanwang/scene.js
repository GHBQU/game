/* 2D cutaway stage. Statically lit compartments and sprites share the same metre-based projection. */
(function (g) {
  'use strict';
  const V = Voyage,
    R = V.rooms,
    rad = Math.PI / 180,
    ct = Math.cos(rad * 10),
    st = Math.sin(rad * 10),
    tau = Math.PI * 2;
  const { sin, cos, abs, min, max, round, exp, ceil, floor, hypot } = Math,
    clamp = V.clamp;
  const positions = {
    hab: [-15.65, -10.6, -12.39, -16.61, -9.2, -13.38],
    farm: [-0.79, 3.87, -3.47, 1.55, -4.61, 4.94, -1.97],
    bridge: [10.91, 16.04, 18.21, 8.28, 12.86, 14.28],
    med: [-16.28, -10.18, -18.54, -12.82, -8.27, -14.91],
    mess: [0.62, 3.86, -3.95, -1.93, 2.04, -0.73, 5.08],
    lounge: [16.31, 11.92, 14.51, 9.33, 18.65, 10.64],
    power: [-14.79, -9.08, -17.22, -11.73, -13.44, -8.06],
    shop: [-1.48, 3.69, -4.34, 0.78, 2.21, -2.78],
    water: [12.35, 16.73, 9.21, 14.88, 10.57, 17.68],
  };
  const sleepers = [
    [-12.5, 0.53],
    [-15.108, 0.53],
    [-9.892, 2.201],
    [-12.5, 2.201],
    [-15.108, 2.201],
    [-9.892, 0.53],
  ];
  const wave = (a) => 0.5 + 0.5 * sin(a),
    hash = (i) => {
      let v = Math.sin(i * 87.53 + 127.1) * 43758.543;
      return v - Math.floor(v);
    };
  const sy = (z, y = 0) => (6.5 - z) * ct - y * st;
  const $ = (q) => document.querySelector(q),
    isSeat = (p) => ['sit', 'eat', 'read', 'repair'].includes(p);
  class World {
    constructor(api) {
      this.api = api;
      this.canvas = $('#world');
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.bg = document.createElement('canvas');
      this.bc = this.bg.getContext('2d', { alpha: false });
      this.labelBox = $('#labels');
      this.graph = {};
      this.hit = [];
      this.assets = {};
      this.ready = false;
      this.residents = new Map();
      this.points = new Map();
      this.clock = 0;
      this.orbitT = 0;
      this.zoom = 1;
      this.x = 0;
      this.y = 0;
      this.fo = 0;
      this.target = { zoom: 1, x: 0, y: 0, fo: 0 };
      this.tween = null;
      this.lock = null;
      this.pointer = null;
      this.moving = false;
      this.leftPad = 0;
      for (const [key, v] of Object.entries(R)) {
        const b = document.createElement('button');
        b.className = 'r-label';
        b.dataset.a = 'room';
        b.dataset.id = key;
        b.setAttribute('aria-label', '进入' + v.name);
        b.innerHTML = ico(v.icon, 14) + '<span>' + v.name + '</span><i></i>';
        this.labelBox.appendChild(b);
        this.graph[key] = b;
      }
      this.spots = {};
      for (const q of Object.values(g.Life?.objects || {})) {
        const b = document.createElement('button');
        b.hidden = true;
        b.className = 'hotspot';
        b.dataset.a = 'object';
        b.dataset.id = q.id;
        b.dataset.tip = q.object + ' · ' + q.title + ' · ' + q.minutes + ' 分钟';
        b.setAttribute('aria-label', q.object + ' · ' + q.title);
        b.innerHTML = '<i></i><b></b>';
        this.labelBox.appendChild(b);
        this.spots[q.id] = b;
      }
      this.setupInput();
      this.resize();
      this.resizeListener = () => this.resize();
      window.addEventListener('resize', this.resizeListener);
    }
    async load() {
      const names = ['sky', 'ocean', 'moon', 'ship'];
      const loader = $('#loaded');
      await Promise.all(
        names.map(async (id) => {
          const p = new Image();
          this.assets[id] = p;
          p.src = window.__ART?.[id] || 'art/' + id + '.webp';
          await new Promise((resolve, reject) => {
            p.onload = resolve;
            p.onerror = () => reject(new Error('无法读取' + id + '素材'));
            if (p.complete && p.naturalWidth) resolve();
          });
          loader.value++;
        }),
      );
      this.ready = true;
      this.resize();
      this.draw(0);
    }
    state() {
      return this.api.state();
    }
    prefs() {
      return this.api.prefs();
    }
    resize() {
      const w = (this.w = window.innerWidth),
        h = (this.h = window.innerHeight);
      this.dpr = min(2, devicePixelRatio || 1, Math.sqrt(6000000 / (w * h)));
      const ratio = this.dpr;
      for (const c of [this.canvas, this.bg]) {
        c.width = round(w * ratio);
        c.height = round(h * ratio);
      }
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.bc.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.labelWidthDirty = true;
      this.top = $('#top').getBoundingClientRect().bottom;
      const hud = $('#hud').getBoundingClientRect();
      this.bottom = hud.top > 0 && hud.top < h ? hud.top : h - 95;
      this.mobile = w < 800;
      this.portrait = w < 680 && h >= w;
      this.sideMode = w >= 800 || (h < w && h < 555 && w >= 600);
      this.base = min(w / (this.portrait ? 48 : 60.7), max(3, (this.bottom - this.top - (h > 695 ? 52 : 8)) / 22.85));
      this.cy0 = (this.top + this.bottom) * 0.5 + min(23, (this.bottom - this.top) * 0.043);
      if (this.portrait) this.cy0 = (this.top + this.bottom) * 0.5 + 14;
      if (this.target.fo > 0 && this.api.panel()) this.fo = this.target.fo = this.offset();
      else this.fo = this.target.fo = 0;
      this.checkBounds(this.target);
      this.lastBG = '';
      this.project();
      this.dirty = true;
    }
    offset() {
      if (!this.api.panel()) return 0;
      return this.sideMode ? $('#drawer').getBoundingClientRect().width : 0;
    }
    project() {
      this.scale = this.base * this.zoom;
      this.cx = (this.w - this.fo) * 0.5 - this.x * this.scale;
      this.cy = this.cy0 - this.y * this.scale;
    }
    X(x) {
      return this.cx + x * this.scale;
    }
    Y(z, y = 0) {
      return this.cy + sy(z, y) * this.scale;
    }
    checkBounds(t) {
      const f = this.base * t.zoom;
      t.x = clamp(t.x, -29 + ((this.w - t.fo) * 0.18) / f, 29 - ((this.w - t.fo) * 0.18) / f);
      t.y = clamp(t.y, -10.3, this.api.panel() && !this.sideMode ? 19.8 : 10.7);
      if (t.zoom < 1.02 && !t.fo) {
        t.x = 0;
        t.y = 0;
      }
    }
    aim(zoom, x, y, fo = 0) {
      this.target = { zoom: clamp(zoom, 0.74, max(4.3, 125 / this.base)), x, y, fo };
      this.checkBounds(this.target);
      this.dirty = true;
    }
    overview() {
      this.lock = null;
      this.aim(1, 0, 0, 0);
      this.hover = null;
      this.hideTip();
    }
    examine(id, person = null) {
      const v = R[id];
      if (!v) return;
      this.lock = person;
      const fo = this.offset();
      const wide = this.sideMode;
      const visible = wide ? this.w - fo : this.w;
      let k = min(visible / (v.r - v.l + 3.4), (this.bottom - this.top) / (wide ? 7.75 : 10.2));
      if (wide && visible < 520) k = max(min(33, (this.bottom - this.top) / 6.1), k);
      let y = sy(v.z + 1.83) - 0.11;
      if (!wide && this.api.panel()) {
        const available = Math.max(90, $('#drawer').offsetTop - this.top);
        k = Math.min(k, available / 6.67);
        y = sy(v.z + 1.97) + (this.cy0 - (this.top + available / 2)) / k;
      }
      this.aim(max(1.37, k / this.base), v.x, y, fo);
    }
    zoomAt(x, y, factor) {
      this.lock = null;
      let t = this.target;
      let next = clamp(t.zoom * factor, 0.74, max(4.3, 125 / this.base));
      let dx = x - (this.w - t.fo) * 0.5,
        dy = y - this.cy0;
      this.aim(
        next,
        t.x + (dx / this.base) * (1 / t.zoom - 1 / next),
        t.y + (dy / this.base) * (1 / t.zoom - 1 / next),
        t.fo,
      );
    }
    zoomButton(inward) {
      this.zoomAt((this.w - this.target.fo) * 0.5, this.cy0, inward ? 1.29 : 1 / 1.29);
    }
    hideTip() {
      $('#crew-tip').hidden = true;
      this.hover = null;
      this.hoverRoom = null;
      this.canvas.style.cursor = 'grab';
    }
    pick(x, y) {
      let best = null,
        md = Infinity;
      for (const a of this.hit) {
        let dx = (x - a.x) / a.hw,
          dy = (y - a.y) / a.hh,
          d = dx * dx + dy * dy;
        if (d < 1.24 && d < md) {
          best = a;
          md = d;
        }
      }
      if (best) return { type: 'p', value: best };
      const xx = (x - this.cx) / this.scale,
        zz = 6.5 - (y - this.cy) / (ct * this.scale);
      for (const v of Object.values(R)) {
        if (xx > v.l && xx < v.r && zz > v.z - 0.37 && zz < v.z + (v.id === 'farm' ? 5.13 : 3.86))
          return { type: 'r', value: v };
      }
      return null;
    }
    setupInput() {
      const c = this.canvas;
      let drag = null,
        oldDist = 0;
      const point = (e) => ({ x: e.clientX, y: e.clientY });
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        this.hideTip();
        this.points.set(e.pointerId, point(e));
        c.setPointerCapture(e.pointerId);
        if (this.points.size > 1) {
          drag = null;
          const [a, b] = [...this.points.values()];
          oldDist = hypot(a.x - b.x, a.y - b.y);
          return;
        }
        drag = { ...point(e), x0: this.x, y0: this.y, dx: 0 };
        c.style.cursor = 'grabbing';
      });
      c.addEventListener('pointermove', (e) => {
        const { x, y } = point(e);
        if (this.points.has(e.pointerId)) this.points.set(e.pointerId, { x, y });
        if (this.points.size > 1) {
          const [a, b] = [...this.points.values()];
          const d = hypot(a.x - b.x, a.y - b.y);
          if (oldDist > 0) this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / oldDist);
          oldDist = d;
          return;
        }
        if (drag) {
          const dx = x - drag.x,
            dy = y - drag.y;
          drag.dx = max(drag.dx, hypot(dx, dy));
          if (drag.dx > 4) {
            this.lock = null;
            const z = this.zoom;
            this.aim(z, drag.x0 - dx / this.scale, drag.y0 - dy / this.scale, this.fo);
            if (z <= 1.02) {
              this.target.x = clamp(drag.x0 - dx / this.scale, -12, 12);
              this.target.y = clamp(drag.y0 - dy / this.scale, -6.5, 6.5);
            }
            this.x = this.target.x;
            this.y = this.target.y;
            this.project();
          }
          return;
        }
        if (e.pointerType === 'touch') return;
        const a = this.pick(x, y);
        this.hover = a?.type === 'p' ? a.value.id : null;
        this.hoverRoom = a?.type === 'r' ? a.value.id : null;
        c.style.cursor = a ? 'pointer' : 'grab';
        if (!this.hover) $('#crew-tip').hidden = true;
        this.dirty = true;
      });
      function end(e, cancel) {
        const p = drag;
        drag = null;
        this.points.delete(e.pointerId);
        oldDist = 0;
        this.canvas.style.cursor = 'grab';
        if (!cancel && p && p.dx < 5) {
          const a = this.pick(e.clientX, e.clientY);
          if (a?.type === 'p') this.api.person(a.value.id);
          else if (a?.type === 'r') this.api.room(a.value.id);
          else this.api.blank();
        }
        this.hideTip();
      }
      c.addEventListener('pointerup', (e) => end.call(this, e, false));
      c.addEventListener('pointercancel', (e) => end.call(this, e, true));
      c.addEventListener('pointerleave', () => this.hideTip());
      c.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          this.hideTip();
          this.zoomAt(e.clientX, e.clientY, exp(-clamp(e.deltaY * (e.deltaMode ? 15 : 1), -140, 140) * 0.0024));
        },
        { passive: false },
      );
    }
    reset() {
      this.residents.clear();
      this.hit = [];
      this.overview();
      this.dirty = true;
    }
    background() {
      const { w, h, bc: c, assets: a, cx, cy, scale: k } = this;
      if (!this.ready) return;
      const key = [cx.toFixed(2), cy.toFixed(2), k.toFixed(3), w, h].join('|');
      if (key === this.lastBG) return;
      this.lastBG = key;
      c.save();
      c.imageSmoothingQuality = this.moving ? 'low' : 'high';
      c.fillStyle = '#050912';
      c.fillRect(0, 0, w, h);
      let ww = max(w, h * 1.6) * 1.101,
        hh = ww / 1.6;
      const px = -this.x * 1.47 - this.fo * 0.07,
        py = -this.y * 0.91;
      c.drawImage(a.sky, (w - ww) / 2 + px, (h - hh) / 2 + py, ww, hh);
      const ocean = min(w * 0.737, h * 1.11) * (1 + min(4, this.zoom - 1) * 0.046),
        moon = min(w * 0.105, h * 0.16);
      c.globalAlpha = 0.95;
      c.drawImage(a.ocean, w * 0.073 - ocean * 0.5 + px * 1.62, h * 0.551 - ocean * 0.5 + py * 2.21, ocean, ocean);
      c.globalAlpha = 0.88;
      c.drawImage(a.moon, w * 0.805 - moon * 0.5 + px * 1.31, h * 0.194 - moon * 0.5 + py * 1.4, moon, moon);
      c.globalAlpha = 1;
      const vign = c.createLinearGradient(0, 0, 0, h);
      vign.addColorStop(0, 'rgba(2,8,15,.81)');
      vign.addColorStop(0.218, 'rgba(2,8,15,.015)');
      vign.addColorStop(0.74, 'rgba(2,8,15,0)');
      vign.addColorStop(1, 'rgba(2,7,12,.88)');
      c.fillStyle = vign;
      c.fillRect(0, 0, w, h);
      // Engine luminescence behind the drive bells. Layered exhaust is drawn separately.
      for (const [x, z, r] of [
        [-27.79, 6.791, 1.968],
        [-27.03, 2.434, 1.474],
        [-26.61, 11.036, 1.396],
      ]) {
        c.save();
        c.translate(this.X(x), this.Y(z, -0.09));
        c.scale(k, k);
        for (const [l, sz, clr] of [
          [9, 2.8, 'rgba(11,113,246,.56)'],
          [6, 1.2, 'rgba(38,178,255,.97)'],
          [3.53, 0.8, 'rgba(123,227,255,.88)'],
        ]) {
          c.save();
          c.scale(l, sz * r);
          const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
          gr.addColorStop(0, clr);
          gr.addColorStop(1, 'rgba(0,96,226,0)');
          c.fillStyle = gr;
          c.fillRect(-1, -1, 2, 2);
          c.restore();
        }
        c.restore();
      }
      c.drawImage(a.ship, cx - 30.5 * k, cy - 12.5 * k, 61 * k, 25 * k);
      c.restore();
    }
    flare(x, y, rx, ry, color, alpha = 0.6) {
      const c = this.ctx;
      if (x + rx < 0 || x - rx > this.w || y + ry < 0 || y - ry > this.h || rx <= 0 || ry <= 0) return;
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + '00');
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp(alpha);
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    effects(s, t) {
      const c = this.ctx,
        k = this.scale,
        W = this.w,
        H = this.h;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 91; i++) {
        const x =
            ((hash(i + 813) * W * 1.135 - t * (0.28 + hash(i) * 2.53) - this.x * 2.71 + W * 100) % (W * 1.135)) -
            0.07 * W,
          y = hash(i + 732) * H - this.y * 1.13;
        if (y > this.cy - k * 8 && y < this.cy + k * 8.6 && abs(x - this.cx) < k * 27.57) continue;
        c.fillStyle = 'rgba(158,212,255,' + (0.15 + 0.61 * wave(hash(i - 8) * 7 + t * 1.77)) + ')';
        const r = 0.66 + hash(i * 4 + 12) * 0.93;
        c.beginPath();
        c.arc(x, y, r * 0.65, 0, tau);
        c.fill();
      }
      c.restore();
      for (const [x, z, r] of [
        [-27.81, 6.791, 1.968],
        [-27.05, 2.434, 1.474],
        [-26.65, 11.036, 1.396],
      ]) {
        const xx = this.X(x),
          yy = this.Y(z, -0.09);
        if (xx < -10) continue;
        c.save();
        c.translate(xx, yy);
        c.scale(k, k);
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 27; i++) {
          let off = (i / 26 - 0.5) * r * 1.629,
            l = 3 + hash(i) * 4.8 + 0.4 * sin(t * 4 + i);
          const gr = c.createLinearGradient(-l, 0, 0, 0);
          gr.addColorStop(0, 'rgba(35,146,255,0)');
          gr.addColorStop(0.73, 'rgba(60,175,255,.14)');
          gr.addColorStop(1, 'rgba(121,202,255,.61)');
          c.lineWidth = 0.046 + 0.047 * hash(i * 2);
          c.strokeStyle = gr;
          c.globalAlpha = 0.38 + wave(t * 2.17 + i) * 0.46;
          c.beginPath();
          c.moveTo(-l, off * 0.27 + 0.118 * sin(i + t * 2));
          c.quadraticCurveTo(-1.2, off * 0.69, 0, off);
          c.stroke();
        }
        c.restore();
        this.flare(xx, yy, k * 0.72, k * r * 1.09, '#58caff', 0.54 + 0.16 * sin(t * 5.2));
      }
      for (const [x, y, z, i] of [
        [-13.715, 0.476, 16.95, 0],
        [-9.132, -0.17, 17.55, 1],
        [10.982, 0.517, 16.63, 2],
        [17.776, -0.716, 17.29, 0],
        [18.586, -0.813, 16.25, 1],
        [-16.658, 0.289, -3.293, 2],
        [8.836, 0.289, -4.452, 1],
        [14.326, 0.289, -3.803, 2],
      ]) {
        const a = wave(t * 3.43 + i * 2) ** 6;
        this.flare(this.X(x), this.Y(z, y), max(6, k * 0.433), max(6, k * 0.432), '#ff4616', a);
      }
      for (const v of Object.values(R)) {
        const a = s.rooms[v.id],
          left = this.X(v.l),
          width = (v.r - v.l) * k,
          bot = this.Y(v.z, -1.82),
          ht = k * ct * 3.94;
        if (left > W || left + width < 0 || bot < 0 || bot - ht > H) continue;
        const tm = V.tod(s.people.now) / 60;
        const night = clamp((abs(12.7 - tm) - 6.23) / 2.83);
        const cold = s.stocks.battery < 10 ? 0.18 : 0;
        const dim = clamp(
          (v.id === 'hab' ? 0.57 : v.id === 'lounge' || v.id === 'mess' ? 0.39 : 0.126) * night +
            cold +
            (a.hp < 25 ? 0.34 : 0),
        );
        if (dim > 0.01) {
          c.fillStyle = 'rgba(8,17,38,' + dim + ')';
          c.fillRect(left, bot - ht, width, ht);
        }
        if (a.job || a.hp < 45) {
          const col = a.job ? '#ffd27a' : '#ff5d43';
          this.flare(
            left + width * 0.5,
            bot - ht * 0.987,
            width * 0.59,
            ht * 0.74,
            col,
            0.097 + 0.13 * wave(t * 3.65),
          );
        }
        if (this.hoverRoom === v.id || this.api.selectedRoom() === v.id) {
          c.save();
          c.lineWidth = 1.2;
          c.strokeStyle = 'rgba(255,203,111,.8)';
          c.fillStyle = 'rgba(255,219,132,.054)';
          c.fillRect(left + 2, bot - ht, width - 4, ht);
          c.strokeRect(left + 2, bot - ht, width - 4, ht);
          c.restore();
        }
        if (a.level > 1) {
          for (let i = 1; i < a.level; i++) {
            let x = left + width - k * (0.41 + i * 0.244),
              y = bot - ht + k * 0.321;
            c.fillStyle = '#ffc775';
            c.fillRect(x, y, k * 0.123, k * 0.174);
          }
        }
      }
      // Rotating turbine annuli, clipped to the moving blades. Hub and frame stay fixed.
      for (const [i, x] of [-16.383, -9.617].entries()) {
        const y = sy(1.786, 0.35),
          xx = this.X(x),
          yy = this.cy + y * k;
        if (xx + k < 0 || xx - k > W) continue;
        c.save();
        c.translate(xx, yy);
        c.scale(k, k * ct);
        c.beginPath();
        c.arc(0, 0, 0.965, 0, tau);
        c.arc(0, 0, 0.486, 0, tau, true);
        c.clip('evenodd');
        c.rotate(t * (i ? 1 : -1) * 0.967);
        c.drawImage(
          this.assets.ship,
          (x + 30.5 - 1.02) * 100,
          (12.5 + y - 1.02 * ct) * 100,
          204,
          204 * ct,
          -1.02,
          -1.02,
          2.04,
          2.04,
        );
        c.restore();
      }
      this.flare(this.X(-13), this.Y(1.86, 0.18), k * 1.63, k * 1.832, '#46baff', 0.188 + 0.123 * wave(t * 2.45));
      for (const [i, x] of [9.575, 11.251, 14.749, 16.425].entries()) {
        const maxZ = [2.081, 2.685, 2.319, 2.565][i];
        for (let j = 0; j < 11; j++) {
          const h = hash(j + i * 21),
            f = (t * (0.17 + h * 0.241) + hash(i * 71 + j * 5)) % 1;
          const yy = this.Y(0.66 + f * (maxZ - 0.681), 0.325),
            xx = this.X(x + 0.84 * (hash(i * 43 + j) - 0.5) + 0.034 * sin(t * 3 + j));
          c.beginPath();
          c.arc(xx, yy, max(0.49, k * (0.011 + h * 0.023)), 0, tau);
          c.fillStyle = 'rgba(208,255,255,' + 0.52 * sin(f * Math.PI) + ')';
          c.fill();
        }
      }
      if (t % 6.3 < 1.34 && s.rooms.shop.hp > 7) {
        const tt = t % 6.3;
        this.flare(this.X(-0.397), this.Y(1.532, 1.13), k * 1.38, k * 1.27, '#ffbe6c', 0.43 * wave(tt * 38));
        for (let j = 0; j < 16; j++) {
          const a = ((tt + hash(j)) * 1.8) % 1,
            xx = this.X(-0.397 + (hash(j + 81) - 0.5) * 2.1 * a),
            yy = this.Y(1.532 + 0.453 * sin(a * Math.PI) - 1.03 * a * a, 1.13);
          c.fillStyle = 'rgba(255,211,111,' + (1 - a) + ')';
          c.fillRect(xx, yy, max(1, k * 0.038), max(1, k * 0.044));
        }
      }
      const hx = this.X(13.5),
        hy = this.Y(11.159, 1.136);
      this.flare(hx, hy, k * 1.852, k * 1.5, '#389cff', 0.119 + 0.09 * wave(t * 1.8));
      c.save();
      c.translate(hx, hy);
      c.rotate(-0.33);
      const hx2 = k * 1.56 * cos(t * 0.61),
        hy2 = k * 0.36 * sin(t * 0.61);
      c.beginPath();
      c.arc(hx2, hy2, max(1.2, k * 0.057), 0, tau);
      c.fillStyle = '#fff5ce';
      c.fill();
      c.restore();
      for (const x of [-3.12, 0, 3.12])
        this.flare(
          this.X(x),
          this.Y(x ? 6.991 : 6.637, 0.389),
          k * 0.898,
          k * 0.739,
          '#ffb268',
          0.16 + 0.015 * sin(t * 3),
        );
      for (const x of [-3.348, 3.348])
        this.flare(this.X(x), this.Y(12.018, 0.334), k * 1.9, k * 0.46, '#fff8b3', 0.1 + 0.06 * wave(t));
      for (let j = 0; j < 30; j++) {
        let a = j * 0.28 + t * 0.086;
        const x = this.X(0.1 + cos(a) * hash(j + 28) * 2.1),
          y = this.Y(12.072 + sin(a) * hash(j + 78) * 1.71, 1.31);
        c.fillStyle = 'rgba(255,244,178,' + (0.13 + 0.59 * wave(t * 1.87 + j) * wave(t * 0.311 + j)) + ')';
        c.beginPath();
        c.arc(x, y, max(0.55, k * 0.018), 0, tau);
        c.fill();
      }
      if (s.blossom) {
        for (let j = 0; j < 96; j++) {
          const a = j * 2.38,
            x = this.X(2.31 * cos(a) * hash(j + 22)),
            y = this.Y(12.32 + 1.679 * sin(a) * hash(j + 54), 1.31);
          c.fillStyle = j % 3 ? '#ffefea' : '#ffcece';
          c.beginPath();
          c.arc(x, y, k * (0.023 + 0.041 * hash(j)), 0, tau);
          c.fill();
        }
      }
    }
    // Assign each resident a physical place. Extra bunks are behind the visible row.
    layout(s, t) {
      const result = new Map(),
        groups = {};
      for (const p of s.people.crew) (groups[p.room] ??= []).push(p);
      for (const [room, group] of Object.entries(groups)) {
        let bed = 0,
          i = 0;
        const r = R[room],
          locs = positions[room];
        let n = group.filter((p) => p.pose !== 'sleep').length;
        let people = group
          .slice()
          .sort(
            (a, b) =>
              Number(b.pose === 'sleep' && b.id === s.people.focus) -
                Number(a.pose === 'sleep' && a.id === s.people.focus) || a.id - b.id,
          );
        const ordered = people.filter((p) => p.task && p.task.targetId && p.task.ownerId === p.id);
        const done = new Set();
        let paired = 0;
        for (const p of ordered) {
          const mate = people.find((q) => q.id === p.task.targetId);
          if (!mate) continue;
          const m = r.x + (paired++ - (ordered.length - 1) * 0.5) * min(2.66, (r.r - r.l - 1.5) / ordered.length);
          const sep = p.pose === 'eat' ? 0.949 : 0.75;
          for (const [j, q] of [p, mate].entries()) {
            result.set(q.id, { x: m + (j ? sep : -sep), z: r.z, y: -1.28, dir: j ? -1 : 1, room, pose: q.pose });
            done.add(q.id);
          }
        }
        for (const q of people) {
          const m = g.Life?.marks[q.task?.objectId];
          if (!m) continue;
          result.set(q.id, { x: m[2], z: r.z, y: -1.11, dir: m[2] < m[0] ? 1 : -1, room, pose: q.pose });
          done.add(q.id);
        }
        const used = Array.from(result.values())
          .filter((p) => p.room === room)
          .map((p) => p.x);
        let avail = locs.filter((x) => !used.some((q) => abs(q - x) < 1.02));
        for (const p of people) {
          if (done.has(p.id)) continue;
          if (p.pose === 'sleep' && room === 'hab') {
            if (bed < 6) {
              const [x, z] = sleepers[bed++];
              result.set(p.id, { x, z: r.z + z, y: 0.027, dir: bed % 3 ? -1 : 1, room, pose: 'sleep' });
            }
            continue;
          }
          if (i >= 11 && p.id !== s.people.focus) continue;
          let x = avail[i] ?? r.x;
          if (n > locs.length || !avail[i]) {
            const slots = Array.from({ length: 13 }, (_, a) => r.l + 0.664 + ((r.r - r.l - 1.328) * a) / 12);
            const dist = (v) => (used.length ? Math.min(...used.map((q) => abs(q - v))) : 1);
            slots.sort((a, b) => dist(b) - dist(a));
            x = slots[0];
          }
          const pose = p.pose;
          let dir = x > r.x ? -1 : 1;
          if (p.id === 1 && room === 'farm') dir = 1;
          const idle = !isSeat(pose) && pose !== 'sleep' && !p.task && p.age > 4;
          let shift = 0;
          if (idle && n < 6) {
            const phase = (t + hash(p.id + 762) * 16.912) % 23.6;
            const length = p.id === 1 ? 0.38 : min(0.823, (r.r - r.l) * 0.072);
            if (phase > 5.5 && phase < 16.57) shift = dir * length;
          }
          result.set(p.id, {
            x: clamp(x + shift, r.l + 0.47, r.r - 0.47),
            z: r.z,
            y: -0.69 - hash(p.id + 215) * 0.681,
            dir,
            room,
            pose,
          });
          used.push(x);
          i++;
        }
      }
      return result;
    }
    path(m, to) {
      let steps = [];
      const dp = to.z;
      if (m.pose === 'sleep') {
        m.z = R[m.room].z;
        m.y = -0.93;
      }
      const sourceZ = round(m.z / 4.5) * 4.5,
        targetZ = R[to.room].z;
      let x = m.x;
      if (abs(m.z - sourceZ) > 0.22) {
        steps.push({ x, z: sourceZ, lift: true });
      }
      if (abs(sourceZ - targetZ) > 0.2) {
        let a = abs(x + 6.6) + abs(to.x + 6.6),
          b = abs(x - 6.6) + abs(to.x - 6.6);
        let shaft = a === b ? (x < 0 ? -6.6 : 6.6) : a < b ? -6.6 : 6.6;
        steps.push({ x: shaft, z: sourceZ }, { x: shaft, z: targetZ, lift: true });
      }
      steps.push({ x: to.x, z: targetZ });
      m.steps = steps;
      m.goal = to;
    }
    animate(s, delta, t) {
      const next = this.layout(s, t);
      const sp = this.api.speed();
      let dt = delta * (sp === 0 ? 0 : sp === 1 ? 1 : sp === 4 ? 1.87 : 3.56);
      let moving = [];
      for (const p of s.people.crew) {
        const goal = next.get(p.id);
        if (!goal) {
          this.residents.delete(p.id);
          continue;
        }
        let m = this.residents.get(p.id);
        if (!m) {
          m = { ...goal, steps: [], goal, phase: hash(p.id) * tau };
          this.residents.set(p.id, m);
        }
        if (
          goal.room !== m.goal.room ||
          abs(goal.x - m.goal.x) > 0.12 ||
          (goal.pose === 'sleep' && m.goal.pose !== 'sleep') ||
          (goal.pose !== 'sleep' && m.goal.pose === 'sleep')
        )
          this.path(m, goal);
        m.goal = goal;
        let remaining = dt;
        m.lifting = false;
        while (m.steps.length && remaining > 0) {
          const dest = m.steps[0],
            dx = dest.x - m.x,
            dz = dest.z - m.z,
            len = hypot(dx, dz),
            speed = dest.lift ? 3.35 : 1.837 + hash(p.id) * 0.389,
            step = min(len, speed * remaining);
          if (len > 0.0001) {
            m.x += (step * dx) / len;
            m.z += (step * dz) / len;
            if (!dest.lift) {
              if (abs(dx) > 0.001) m.dir = Math.sign(dx);
              m.phase += (step / 1.22) * tau;
              m.pose = 'walk';
            } else {
              m.lifting = true;
              m.pose = 'stand';
            }
            m.y = -1.107;
            remaining -= step / speed;
          }
          if (len - step < 0.001) m.steps.shift();
          else break;
        }
        if (!m.steps.length) {
          m.x = goal.x;
          m.z = goal.z;
          m.y = goal.y;
          m.dir = goal.dir;
          m.pose = goal.pose;
          m.room = goal.room;
        }
        if (!m.lifting && m.steps.length && abs(m.z - round(m.z / 4.5) * 4.5) > 0.28) m.lifting = true;
        moving.push({ p, m });
      }
      for (const [i] of this.residents) if (!next.has(i)) this.residents.delete(i);
      moving.sort((a, b) => b.m.y - a.m.y);
      return moving;
    }
    lifts(rows) {
      const c = this.ctx,
        k = this.scale;
      for (const side of [-1, 1]) {
        const lift = rows.find((q) => q.m.lifting && Math.sign(q.m.x) === side);
        let xx = this.X(side * 6.6),
          bot = this.Y(lift ? lift.m.z : side > 0 ? 4.5 : 0, -1.19);
        if (xx < -k || xx > this.w + k) continue;
        c.save();
        c.translate(xx, bot);
        c.scale(k, k);
        c.fillStyle = 'rgba(25,49,63,.93)';
        c.strokeStyle = '#607f90';
        c.lineWidth = 0.044;
        c.fillRect(-0.49, -2.23, 0.98, 2.23);
        c.strokeRect(-0.49, -2.23, 0.98, 2.23);
        if (!lift) {
          c.fillStyle = '#314b5a';
          c.fillRect(-0.398, -2, 0.796, 1.949);
          c.fillStyle = '#0e2633';
          c.fillRect(-0.049, -2, 0.098, 1.954);
          c.fillRect(-0.298, -1.742, 0.59, 0.61);
          c.fillStyle = '#143e55';
          c.fillRect(-0.267, -1.673, 0.527, 0.43);
        }
        c.fillStyle = '#c3f7ff';
        c.fillRect(-0.39, -2.128, 0.78, 0.064);
        c.fillStyle = '#ffb453';
        c.fillRect(-0.56, -0.119, 1.12, 0.096);
        c.restore();
      }
    }
    crew(s, rows, t) {
      const c = this.ctx,
        k = this.scale;
      this.hit = [];
      let focused = null,
        hovered = null;
      for (const q of rows) {
        const { p, m } = q,
          xx = this.X(m.x),
          yy = this.Y(m.z, m.y);
        if (xx < -2 * k || xx > this.w + 2 * k || yy < 0 || yy > this.h + 3 * k) continue;
        const selected = p.id === s.people.focus;
        let height = k * 1.979;
        const sleeping = m.pose === 'sleep';
        const h = height * Humans.scale(p) * (sleeping ? 0.221 : isSeat(m.pose) ? 0.776 : 1),
          ww = height * Humans.scale(p) * (sleeping ? 0.48 : 0.235);
        if (selected || p.id === this.hover) {
          this.flare(xx, yy - h * 0.47, height * 0.613, h * 0.848, '#ffd472', 0.183);
          c.save();
          c.strokeStyle = selected ? '#ffcf78' : '#deefff';
          c.lineWidth = k > 36 ? 1.85 : 1.32;
          c.beginPath();
          c.ellipse(xx, yy + 1, ww * 1.07, k * 0.137, 0, 0, tau);
          c.stroke();
          c.restore();
        }
        Humans.draw(c, p, xx, yy, height, m.pose, m.dir, t, m.phase);
        const box = {
          x: xx,
          y: yy - h * 0.5,
          id: p.id,
          hw: max(10, ww * 1.144),
          hh: max(8, h * 0.535),
          p,
          top: yy - h,
        };
        this.hit.push(box);
        if (selected) focused = box;
        if (this.hover === p.id) hovered = box;
      }
      if (focused) {
        const b = focused,
          xx = b.x,
          yy = b.top - (k < 26 ? 6 : 9) - 1.73 * sin(t * 2.44),
          r = clamp(k * 0.22, 5, 9);
        c.save();
        c.lineWidth = 1.3;
        c.strokeStyle = '#412c16';
        c.fillStyle = '#ffd374';
        c.shadowColor = '#090900';
        c.shadowBlur = 4;
        c.beginPath();
        c.moveTo(xx - r, yy - r * 1.28);
        c.lineTo(xx + r, yy - r * 1.28);
        c.lineTo(xx, yy + 0.14 * r);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
        if (this.zoom > 1.44 && !hovered && this.prefs().labels) {
          const txt = b.p.name;
          c.font = '600 13px "PingFang SC",sans-serif';
          let tw = c.measureText(txt).width + 17;
          const by = yy - r * 1.2 - 26;
          c.fillStyle = 'rgba(10,18,23,.93)';
          c.beginPath();
          c.roundRect(xx - tw / 2, by, tw, 22, 4);
          c.fill();
          c.fillStyle = '#ffe0a2';
          c.textAlign = 'center';
          c.fillText(txt, xx, by + 15.5);
        }
      }
      const tip = $('#crew-tip');
      if (hovered && !this.api.modal()) {
        tip.hidden = false;
        tip.textContent =
          hovered.p.name +
          '  ·  ' +
          (this.residents.get(hovered.id)?.steps.length ? '前往' + R[hovered.p.room].name : hovered.p.activity);
        tip.style.left = clamp(hovered.x, 100, this.w - 100) + 'px';
        tip.style.top = max(this.top + 34, hovered.top - 13) + 'px';
      } else tip.hidden = true;
    }
    names(s) {
      const k = this.scale;
      let size = round(clamp(10.4 + k * 0.095, 10.75, 14));
      const visible = this.prefs().labels;
      for (const [id, b] of Object.entries(this.graph)) {
        const v = R[id],
          x = this.X(v.x),
          y = this.Y(v.z - 0.245, -2.2);
        const hide =
          !visible ||
          x < -32 ||
          x > this.w + 32 ||
          y < this.top + 7 ||
          y > this.bottom + 14 ||
          k < (this.portrait ? 6.55 : 7.7) ||
          (this.portrait && this.zoom < 1.1 && k < 8 && this.w < 320);
        if (b.hidden !== hide) b.hidden = hide;
        if (hide) continue;
        if (b._size !== size) {
          b._size = size;
          b.style.fontSize = size + 'px';
          b._width = 0;
        }
        if (!b._width || this.labelWidthDirty) {
          b._width = round(b.offsetWidth / 2);
          b._height = round(b.offsetHeight / 2);
        }
        const pos = 'translate3d(' + (round(x) - b._width) + 'px,' + (round(y) - b._height) + 'px,0)';
        if (pos !== b.style.transform) b.style.transform = pos;
        const status =
          (this.api.selectedRoom() === id ? ' active' : '') +
          (s.rooms[id].job ? ' working' : s.rooms[id].hp < 45 ? ' warn' : '') +
          (this.hoverRoom === id ? ' hover' : '');
        if (b.className !== 'r-label' + status) {
          b.className = 'r-label' + status;
          b._width = 0;
        }
      }
    }
    interactions(s) {
      const focus = this.api.selectedPerson?.() || s.people.focus,
        q = People.get(s.people, focus),
        room = this.api.selectedRoom() || q?.room;
      const opened = this.api.panel() && !!(this.lock || this.api.selectedRoom()),
        active = opened ? room : null;
      const bottom = this.sideMode ? this.bottom : opened ? $('#drawer').offsetTop : this.bottom;
      for (const [id, b] of Object.entries(this.spots)) {
        const a = g.Life.objects[id],
          m = a.point,
          r = R[a.room],
          show =
            !!q &&
            !s.ended &&
            this.prefs().labels &&
            (active === a.room || (!this.api.panel() && this.zoom > 1.68 && this.scale > 26));
        if (!show) {
          if (!b.hidden) b.hidden = true;
          continue;
        }
        const x = round(this.X(m[0])),
          y = round(this.Y(r.z + m[1]));
        let off = x < 16 || x > this.w - this.fo - 16 || y < this.top + 13 || y > bottom - 14;
        const covered = this.hit.some((c) => abs(x - c.x) < c.hw + 9 && abs(y - c.y) < c.hh + 11);
        let dy = 0;
        if (covered) {
          dy = -min(44, this.scale * 0.94);
          if (y + dy < this.top + 12) dy = 0;
        }
        if (b.hidden !== off) b.hidden = off;
        if (off) continue;
        const used = s.objects?.[id]?.day === V.day(s.people.now);
        b.classList.toggle('used', used);
        if (+b.dataset.owner !== focus) b.dataset.owner = focus;
        const pos = 'translate3d(' + x + 'px,' + round(y + dy) + 'px,0) translate(-50%,-50%)';
        if (pos !== b.style.transform) b.style.transform = pos;
      }
    }
    draw(dt) {
      if (!this.ready) return;
      const s = this.state(),
        reduced = this.prefs().reduce || this.api.freeze(),
        speed = this.api.speed();
      if (!reduced && speed > 0) {
        this.clock += dt * (speed > 4 ? 1.72 : speed > 1 ? 1.2 : 1);
        this.orbitT += dt;
      }
      const rows = this.animate(s, this.api.freeze() ? 0 : dt, this.clock);
      if (this.lock) {
        const q = rows.find((o) => o.p.id === this.lock);
        if (q && this.api.panel()) {
          const margin = ((this.w - this.target.fo) / this.target.zoom / this.base) * 0.288;
          const goalx = R[q.p.room].x;
          let x = q.m.steps.length ? q.m.x : clamp(goalx, q.m.x - margin, q.m.x + margin);
          this.target.x = x;
          const height = q.m.steps.length ? q.m.z : R[q.p.room].z;
          if (this.sideMode) this.target.y = sy(height + 1.846) - 0.11;
          else {
            const mid = ($('#drawer').offsetTop + this.top) / 2;
            this.target.y = sy(height + 1.97) + (this.cy0 - mid) / this.target.zoom / this.base;
          }
        }
      }
      const blend = this.prefs().reduce ? 1 : 1 - exp(-dt * 10.33);
      this.moving = false;
      for (const name of ['x', 'y', 'zoom', 'fo']) {
        const d = this.target[name] - this[name];
        if (abs(d) > (name === 'fo' ? 0.32 : 0.0015)) {
          this[name] += d * blend;
          this.moving = true;
        } else this[name] = this.target[name];
      }
      this.project();
      this.background();
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(this.bg, 0, 0);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.effects(s, this.clock);
      g.Ambience?.draw(this, s, this.clock);
      this.lifts(rows);
      this.crew(s, rows, this.clock);
      this.names(s);
      this.labelWidthDirty = false;
      this.interactions(s);
      this.dirty = false;
    }
  }
  g.World = World;
})(globalThis);
