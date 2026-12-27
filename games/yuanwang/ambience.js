/* Local details in the scale of the pre-lit ship plate (100 px / m).
   Animated light follows the scene clock. Plants follow the actual hydroponic cycle. */
(function (g) {
  'use strict';
  const { sin, cos, PI, max, min, floor, round } = Math,
    tau = 2 * PI;
  const clamp = (n, a = 0, b = 1) => max(a, min(b, n)),
    wave = (a) => 0.5 + 0.5 * sin(a);
  const fract = (x) => x - floor(x),
    noise = (i) => fract(sin(i * 43.7527 + 4.8) * 12594.219);
  const ease = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const shades = (a, b, t) => 'rgb(' + a.map((v, i) => round(lerp(v, b[i], t))).join(',') + ')';
  const plotWidths = [314, 406, 314],
    plotCenters = [195.5, 580, 964.5];
  const plots = [];
  const warmer = '#ffc877',
    frost = '#76ceff',
    aqua = '#6deee6';
  function stroke(c, colour, width) {
    c.lineWidth = width;
    c.strokeStyle = colour;
    c.stroke();
  }
  function ellipse(c, x, y, rx, ry, colour, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, 0, tau);
    c.fillStyle = colour;
    c.fill();
  }
  function glow(c, x, y, w, h, colour, amount) {
    if (amount < 0.002) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha *= clamp(amount);
    c.translate(x, y);
    c.scale(w, h);
    const a = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    a.addColorStop(0, colour);
    a.addColorStop(0.33, colour + '78');
    a.addColorStop(1, colour + '00');
    c.fillStyle = a;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function rect(c, x, y, w, h, color, opacity = 1) {
    c.save();
    c.globalAlpha *= opacity;
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
    c.restore();
  }

  // Render only the most recent growth stage of each bed. The two rows bend
  // independently in the ventilation stream, with their roots fixed to the tray.
  function blade(c, x, y, X, Y, r, shade, mid, lit, curve = 0) {
    const dx = X - x,
      dy = Y - y,
      l = Math.hypot(dx, dy) || 1,
      nx = dy / l,
      ny = -dx / l;
    const cx = x + dx * 0.58 + nx * curve,
      cy = y + dy * 0.58 + ny * curve;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + dx * 0.19 + nx * (r + curve * 0.34),
      y + dy * 0.19 + ny * (r + curve * 0.34),
      cx + nx * r,
      cy + ny * r,
    );
    c.quadraticCurveTo(cx + dx * 0.267 + nx * r * 0.67, cy + dy * 0.267 + ny * r * 0.67, X, Y);
    c.quadraticCurveTo(cx + dx * 0.327 - nx * r * 0.82, cy + dy * 0.327 - ny * r * 0.82, cx - nx * r, cy - ny * r);
    c.quadraticCurveTo(x + dx * 0.27 - nx * (r - curve * 0.44), y + dy * 0.27 - ny * (r - curve * 0.44), x, y);
    c.fillStyle = shade;
    c.fill();
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(cx - nx * curve * 0.1, cy - ny * curve * 0.1, X, Y);
    c.quadraticCurveTo(cx + dx * 0.23 + nx * r * 0.79, cy + dy * 0.23 + ny * r * 0.79, cx + nx * r, cy + ny * r);
    c.quadraticCurveTo(x + dx * 0.24 + nx * (r + curve * 0.42), y + dy * 0.24 + ny * (r + curve * 0.42), x, y);
    c.fillStyle = mid;
    c.fill();
    if (l > 6) {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(cx, cy, X, Y);
      stroke(c, lit, clamp(r * 0.13, 0.29, 0.96));
    }
  }
  function wheat(c, w, p, row, seed) {
    const mature = ease((p - 0.57) * 2.52),
      ears = ease((p - 0.43) * 3.39),
      n = floor(w * 0.097);
    const colours = row
      ? [
          [42, 79, 30],
          [85, 121, 34],
          [142, 177, 52],
          [215, 228, 114],
        ]
      : [
          [27, 60, 27],
          [58, 102, 30],
          [99, 156, 41],
          [193, 206, 103],
        ];
    const [shade, dark, middle, lit] = colours.map((from, i) =>
      shades(
        from,
        [
          [73, 60, 22],
          [133, 106, 34],
          [203, 159, 55],
          [255, 225, 130],
        ][i],
        mature,
      ),
    );
    for (let j = 0; j < n; j++) {
      const r = (k) => noise(seed + j * 59 + k),
        x = ((j + 0.42 + 0.42 * r(3)) * w) / n,
        h = (0.061 + 0.94 * ease(p * 1.47)) * (row ? 69 : 89) * (0.68 + 0.37 * r(1));
      const X = x + min(x, w - x, 14) * (r(2) - 0.5),
        tip = -h,
        tilt = (r(7) - 0.5) * 0.49;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x, -h * 0.46, X, tip);
      stroke(c, dark, 1.55);
      stroke(c, lit, 0.47);
      for (let i = 0; i < 4; i++) {
        const u = 0.05 + i * 0.181,
          y = -h * u,
          side = (i % 2 ? 1 : -1) * (r(55) > 0.5 ? 1 : -1),
          xx = x + (X - x) * u * u;
        const len = (0.162 + 0.252 * r(19 + i)) * (h + 1) * (1 - 0.119 * i);
        blade(
          c,
          xx,
          y,
          xx + side * len * 0.49,
          y - len * 0.79,
          1.41 * (0.306 + 0.74 * ease(p * 2.2)),
          shade,
          i % 3 ? middle : dark,
          lit,
          side * len * 0.188,
        );
      }
      if (ears > 0.03) {
        c.save();
        c.translate(X, tip + 1.9);
        c.rotate(tilt);
        c.scale(0.64 + 0.36 * ears, ears);
        const grain = shades([134, 158, 54], [223, 166, 63], mature),
          highlight = shades([189, 204, 98], [255, 222, 150], mature);
        for (let i = 0; i < 5; i++)
          for (const side of [-1, 1]) {
            const yy = -2 - i * 3.16,
              xx = side * (1.27 - i * 0.064);
            c.beginPath();
            c.moveTo(xx, yy);
            c.lineTo(xx * 2.69, yy - 6 - r(i + 7) * 6);
            stroke(c, highlight, 0.375);
            ellipse(c, xx, yy, 1.54, 3.11, dark, -side * 0.409);
            ellipse(c, xx - 0.23, yy - 0.62, 1.14, 2.38, grain, -side * 0.409);
            ellipse(c, xx - 0.45, yy - 0.98, 0.51, 1.44, highlight, -side * 0.44);
          }
        ellipse(c, 0, -17, 1.18, 2.5, highlight);
        c.restore();
      }
    }
  }
  function cabbage(c, w, p, row, seed) {
    const n = round(w / 47),
      s = 0.11 + 0.96 * ease(p * 1.21);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * w) / n,
        size = s * (0.83 + 0.27 * noise(seed + i)) * (row ? 0.92 : 1.07);
      c.save();
      c.translate(x, 0);
      c.scale(size, size);
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4 + seed + i,
          b = 0.97 - noise(i + j * 4.1) * 0.22,
          xx = cos(a) * (26 - j * 1.45) * b,
          yy = (-22 - j * 1.52 + 8 * sin(a)) * b;
        const k = j / 12;
        blade(
          c,
          0,
          0,
          xx,
          yy,
          (7.1 + 0.944 * noise(j)) * (1 - 0.32 * k),
          shades([17, 58, 31], [93, 133, 37], k),
          shades([39, 95, 34], [174, 205, 77], k),
          shades([106, 160, 66], [241, 241, 172], k),
          xx * 0.24,
        );
        if (j > 6) {
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(xx * 0.21, yy * 0.51, xx * 0.78, yy * 0.807);
          stroke(c, 'rgba(229,238,158,.73)', 1.52);
        }
      }
      c.restore();
    }
  }
  function broadleaf(c, w, p, row, seed, soy) {
    const count = round(w / (soy ? 35 : 43)),
      s = 0.079 + 0.964 * ease(p * 1.39);
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.39 + 0.17 * noise(seed + i)) * w) / count,
        h = s * (0.82 + 0.33 * noise(i + seed * 10)) * (soy ? 57 : 45) * (row ? 0.89 : 1.14);
      const lean = (noise(seed + i * 2.09) - 0.5) * 0.33;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x, -h * 0.68, x + h * lean, -h);
      stroke(c, '#669842', 1.526);
      stroke(c, '#accb68', 0.53);
      for (let j = 0; j < 5; j++) {
        const side = (j + i) % 2 ? -1 : 1,
          u = (j + 1) / 5,
          xx = x + h * lean * u * u,
          yy = -u * h,
          midX = xx + s * side * 6,
          midY = yy - s * 5;
        c.beginPath();
        c.moveTo(xx, yy);
        c.lineTo(midX, midY);
        stroke(c, '#789c3d', 1.136);
        for (let k = 0; k < 3; k++) {
          const direction = k * 1.47 + (side > 0 ? -1.749 : 1.657) + noise(seed + i * 34 + j) * 0.372;
          const length = (12 + noise(j * 8 + i * 2 + k) * 8) * s * (soy ? 0.928 : 1.081);
          const shade = noise(seed + j * 3.1 + k + i * 2.2),
            sunny = shade > 0.68;
          blade(
            c,
            midX,
            midY,
            midX + cos(direction) * length,
            midY + sin(direction) * length * 0.809 - length * 0.191,
            length * (soy ? 0.254 : 0.29),
            sunny ? '#497228' : '#1b522a',
            sunny ? '#85ab3d' : soy ? '#4e9135' : '#396e31',
            sunny ? '#d0dd6b' : '#83af50',
            2.1 * side * s,
          );
        }
        if (soy && j < 4 && p > 0.49) {
          c.save();
          c.translate(midX, midY);
          c.rotate(side * 0.418);
          c.scale(1, ease((p - 0.49) * 3.32));
          for (let l = 0; l < 3; l++) {
            ellipse(c, 0.5 * l, 4 + l * 4.19, 2.42, 3.59, '#395a24');
            ellipse(c, 0.5 * l - 0.49, 3 + l * 4.19, 1.92, 3.12, p > 0.816 ? '#c2b256' : '#92b93f');
            ellipse(c, 0.5 * l - 0.97, 2 + l * 4.19, 0.652, 1.51, '#d6d677');
          }
          c.restore();
        } else if (!soy && j > 1 && p > 0.47 && p < 0.944) {
          const q = ease((p - 0.47) * 8) * ease((0.944 - p) * 8);
          for (let l = 0; l < 5; l++)
            ellipse(
              c,
              xx + 2.58 * q * sin((l * tau) / 5),
              yy + 2.58 * q * cos((l * tau) / 5),
              1.941 * q,
              2.22 * q,
              j % 2 ? '#e4d4f0' : '#c1a1e3',
              (-l * tau) / 5,
            );
          ellipse(c, xx, yy, 1.668 * q, 1.48 * q, '#f1bf3e');
        }
      }
    }
  }
  function renderPlot(i, crop, stage) {
    const tile = (plots[i] ??= { rows: [] }),
      w = plotWidths[i];
    tile.crop = crop;
    tile.stage = stage;
    for (let j = 0; j < 2; j++) {
      const canvas = (tile.rows[j] ??= document.createElement('canvas'));
      if (!canvas.dataset.cropLayer) {
        canvas.dataset.cropLayer = '1';
        canvas.width = 2 * (w + 36);
        canvas.height = 268;
      }
      const c = canvas.getContext('2d');
      c.setTransform(2, 0, 0, 2, 36, 252);
      c.clearRect(-18, -126, w + 36, 134);
      c.lineCap = 'round';
      const seed = i * 101 + j * 227 + 31,
        p = stage / 64;
      if (crop === 'grain') wheat(c, w, p, j, seed);
      else if (crop === 'green') cabbage(c, w, p, j, seed);
      else broadleaf(c, w, p, j, seed, crop === 'soy');
      c.globalCompositeOperation = 'source-atop';
      const v = c.createLinearGradient(0, -35, 0, 4);
      v.addColorStop(0, '#15241500');
      v.addColorStop(1, '#081a11a9');
      c.fillStyle = v;
      c.fillRect(-18, -36, w + 36, 44);
      c.globalCompositeOperation = 'source-over';
    }
    return tile;
  }
  function farm(c, s, t, dtl) {
    const lit = s.policy.light,
      wilt = clamp(1 - s.stocks.water / 80),
      light = s.rooms.farm.hp < 8 || s.stocks.battery < 1 ? 0.51 : lit === 2 ? 1 : lit === 1 ? 0.917 : 0.78;
    for (let i = 0; i < 3; i++) {
      const f = s.farms[i],
        p = clamp(f.progress),
        stage = round(64 * p),
        w = plotWidths[i],
        x = plotCenters[i];
      let tile = plots[i];
      if (!tile || tile.crop !== f.crop || tile.stage !== stage) tile = renderPlot(i, f.crop, stage);
      for (let j = 0; j < 2; j++) {
        c.save();
        c.translate(x, j ? 334 : 324);
        c.globalAlpha *= light * (0.69 + 0.31 * ease(p * 2.15)) * (j ? 0.965 : 0.849);
        c.transform(
          1,
          0,
          (0.013 * sin(t * 1.73 + i * 1.2 + j * 2.3) + 0.008 * sin(t * 3.718 + i * 2.8)) * dtl,
          1 - wilt * 0.258,
          0,
          0,
        );
        c.drawImage(tile.rows[j], -w * 0.5 - 18, -126, w + 36, 134);
        c.restore();
      }
      // Change the physical LED diffuser colour as the crop ripens.
      const rail = w - 57,
        rx = x - 8 - rail * 0.5;
      rect(c, rx, 355.1, rail, 3.74, '#112b30', 0.59);
      rect(c, rx, 355.1, rail * p, 3.74, p > 0.9 ? '#ffe389' : '#83fff0', 0.9);
      glow(c, rx + rail * p, 357, 15, 5, p > 0.9 ? warmer : aqua, 0.36 + 0.17 * sin(1.79 * t + i));
      if (lit === 2) glow(c, x, 295, w * 0.56, 74, '#efffa4', 0.107 * light);
    }
  }

  // Edge-lit LCD readouts replace just the small graph fields of the real screens.
  function screen(c, x, y, w, h, rotation) {
    c.save();
    c.translate(x, y);
    if (rotation) c.rotate(rotation);
    c.beginPath();
    c.rect(-w / 2, -h / 2, w, h);
    c.clip();
    c.translate(-w / 2, -h / 2);
  }
  function chart(c, t, x, y, w, h, angle, colour, load = 0.66, seed = 0) {
    screen(c, x, y, w, h, angle);
    rect(c, 0, 0, w, h, colour === aqua ? '#0c3837' : '#0c2d45', 0.958);
    const sw = w / 11,
      update = t * 3,
      step = floor(update),
      d = ease(fract(update)),
      lvl = clamp(load, 0.12, 1);
    for (let j = 0; j < 11; j++) {
      const a = j * 18.69 + seed + step,
        q = j > 1 && j < 8 ? 0.73 : 0.58;
      const v =
        (0.66 * q + 0.34 * wave(j * 2.7 + t * 0.81 + seed) + 0.49 * lerp(noise(a), noise(a + 1), d)) *
        (0.397 + 0.52 * lvl);
      const hh = h * clamp(v, 0.04, 0.989);
      rect(c, j * sw + 0.72, h - hh, sw * 0.672, hh, j === 6 ? '#ffcb7c' : colour, 0.9);
      rect(c, j * sw + 0.72, h - hh, sw * 0.672, 1.19, '#edffff', 0.86);
    }
    c.restore();
  }
  function trace(c, t, x, y, w, h, angle = 0, vitals = false) {
    screen(c, x, y, w, h, angle);
    rect(c, 0, 0, w, h, vitals ? '#0b2928' : '#102b43', 0.951);
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      let xx = (0.03 + j * 0.134) * w;
      c.moveTo(xx, 0);
      c.lineTo(xx, h);
    }
    for (let j = 0; j < 5; j++) {
      let yy = (0.03 + j * 0.234) * h;
      c.moveTo(0, yy);
      c.lineTo(w, yy);
    }
    stroke(c, '#34616b', 0.571);
    const accent = vitals ? '#8ffad9' : '#92dcff',
      samples = 65;
    const pulse = (p, k, span) => max(0, 1 - Math.abs(p - k) * span);
    const phase = fract(t * (vitals ? 0.97 : 0.68));
    c.beginPath();
    for (let j = 0; j <= samples; j++) {
      const u = j / samples,
        p = fract(u * 2.291 - 1.063 * t);
      const v = vitals
        ? 0.559 -
          0.082 * pulse(p, 0.19, 11) +
          0.094 * pulse(p, 0.328, 18) -
          0.392 * pulse(p, 0.405, 22) +
          0.262 * pulse(p, 0.461, 18) -
          0.143 * pulse(p, 0.731, 7)
        : 0.558 +
          0.105 * sin(16.74 * u - t) +
          0.043 * sin(46 * u + t * 0.76) -
          0.2 * pulse(p, 0.26, 11) +
          0.208 * pulse(p, 0.35, 16) -
          0.18 * pulse(p, 0.893, 7);
      c.lineTo(w * u, h * v);
    }
    stroke(c, accent, clamp(w * 0.028, 1.17, 2.117));
    const a = c.createLinearGradient(w * phase - 11, 0, w * phase + 1, 0);
    a.addColorStop(0, '#deffff00');
    a.addColorStop(0.84, '#edffff');
    a.addColorStop(1, '#e0ffff00');
    stroke(c, a, 2.54);
    c.restore();
  }
  function glint(c, t, x, y, w, h, angle) {
    const q = fract(t * 0.116);
    if (q >= 0.35) return;
    screen(c, x, y, w, h, angle);
    const p = (q / 0.35) * (w + h * 1.21) - h * 0.18;
    c.globalCompositeOperation = 'lighter';
    const grad = c.createLinearGradient(p - 31, 0, p, 18);
    grad.addColorStop(0, '#bee4ff00');
    grad.addColorStop(0.57, '#b8d9fb21');
    grad.addColorStop(1, '#9cd3ff00');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  function scan(c, x, y, r, start, arc, opacity, colour = frost) {
    c.save();
    c.globalAlpha *= opacity;
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (let j = 0; j < 8; j++) {
      c.globalAlpha = clamp(opacity * (1 - j / 8) * 0.73);
      c.beginPath();
      c.arc(x, y, r, start - ((j + 1) * arc) / 8, start - (j * arc) / 8);
      stroke(c, colour, max(1.12, 0.031 * r));
    }
    c.restore();
  }
  function bridge(c, s, t) {
    const online = s.rooms.bridge.hp >= 8;
    if (!online) return;
    chart(c, t, 274, 239, 79, 35, -0.039, frost, s.research ? 0.974 : 0.6, 11);
    trace(c, t, 912, 232, 78, 41, 0.056);
    chart(c, t, 77, 147, 58, 24, 0, frost, 0.764, 7);
    chart(c, t, 1115, 207, 59, 24, 0, aqua, 0.697, 14);
    trace(c, t - 0.472, 79, 267, 57, 25, 0);
    glint(c, t + 2.47, 286, 234, 124, 72, -0.036);
    glint(c, t + 3.82, 932, 234, 124, 72, 0.044);
    for (let i = 0; i < 2; i++) {
      const x = i ? 1116 : 81,
        y = i ? 268 : 206,
        a = t * (i ? 1.718 : -1.73);
      scan(c, x, y, 13.725, a, 0.983, 0.86, aqua);
      glow(c, x + 10 * cos(a), y + 10 * sin(a), 4.3, 4.3, aqua, 0.499);
    }
    // Sweep the star-map projector's base only; the overhead globe is handled by World.
    c.save();
    c.translate(610, 294);
    c.scale(1, 0.179);
    scan(c, 0, 0, 92, t * 0.919, 1.24, 0.609);
    scan(c, 0, 0, 75, -t * 0.718, 1.01, 0.398);
    c.restore();
  }
  function med(c, s, t) {
    if (s.rooms.med.hp < 8) return;
    const occupied = s.people.crew.some((a) => a.room === 'med' && !a.onDuty);
    trace(c, t, 170, 219, 39, 23, 0, true);
    trace(c, t + 0.481, 1073, 219, 39, 23, 0, true);
    let cycle = fract(t / (occupied ? 5.68 : 11.3));
    if (cycle > 0.71) return;
    const phase = cycle / 0.71,
      amount = ease(phase * 8) * ease((1 - phase) * 8) * (occupied ? 1 : 0.71);
    const x = 630,
      y = 234,
      a = 2.389 + 4.639 * phase,
      r = 82.5;
    c.save();
    c.beginPath();
    c.rect(518, 148, 224, 125);
    c.rect(518, 273, 50, 48);
    c.rect(693, 273, 49, 48);
    c.clip();
    scan(c, x, y, r, a, 0.531, amount, aqua);
    glow(c, x + r * cos(a), y + r * 0.989 * sin(a), 19, 22, aqua, 0.307 * amount);
    c.restore();
    // Soft, narrow diagnostic illumination inside the bore.
    if (occupied) {
      c.save();
      c.beginPath();
      c.arc(630, 234, 72, 0, tau);
      c.clip();
      c.beginPath();
      c.rect(548, 158, 162, 117);
      c.clip();
      const py = 163 + 113 * wave(phase * tau - 1.57);
      glow(c, 630, py, 81, 13, '#5ffcdf', 0.158 * amount);
      rect(c, 554, py - 0.655, 152, 1.31, '#96ffed', 0.489 * amount);
      c.restore();
    }
  }
  function steam(c, t, x, y, height, seed, strength) {
    // Two tapering, translucent ribbons drifting in the extraction current.
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 2; j++) {
      const a = seed + j * 3.217,
        phase = t * (1.937 + 0.119 * j) + a,
        dx = (j - 0.5) * 6;
      const h = height * (0.801 + 0.184 * wave(phase * 0.673)),
        gradient = c.createLinearGradient(0, 0, 0, -h);
      gradient.addColorStop(0, '#fff0db00');
      gradient.addColorStop(0.229, '#fff0dc24');
      gradient.addColorStop(0.629, '#fff3df15');
      gradient.addColorStop(1, '#ffefdb00');
      c.globalAlpha = strength * (0.74 + 0.24 * wave(phase));
      for (let layer = 0; layer < 3; layer++) {
        c.beginPath();
        for (let i = 0; i <= 36; i++) {
          const u = (i < 19 ? i : 36 - i) / 18,
            side = i < 19 ? -1 : 1;
          const a1 =
            dx +
            u * (4 + sin(phase * 0.391) * 4.87) +
            (1.78 + u * 3.29) * sin(8.85 * u - phase) +
            2.23 * u * sin(13.59 * u - phase * 0.8);
          const w = (1 + u * 5.183) * (0.54 + layer * 0.57);
          c.lineTo(a1 + w * side, -h * u);
        }
        c.fillStyle = gradient;
        c.fill();
      }
    }
    c.restore();
  }
  function mess(c, s, t) {
    if (s.rooms.mess.hp < 8) return;
    const eat = s.people.crew.some((a) => a.room === 'mess' && a.pose === 'eat');
    const hr = g.Voyage.tod(s.people.now) / 60;
    const heat = max(0, 1 - min(Math.abs(hr - 7.25), Math.abs(hr - 12.1), Math.abs(hr - 18.7)) / 2);
    const prep = clamp(0.125 + 0.69 * heat + (eat ? 0.194 : 0));
    if (prep > 0.18) {
      steam(c, t, 532, 229, 56, 1.6, prep);
      steam(c, t, 626, 229, 52, 0.22, prep);
      if (eat) for (const x of [212, 277, 871, 943]) steam(c, t, x, 317, 28, x, 0.376 * prep);
    }
    chart(c, t * 0.42, 1042, 127, 58, 22, 0, aqua, clamp(s.stocks.food / 810), 62);
    for (let i = 0; i < 2; i++) {
      const k = (i ? 1057 : 104) + 13 * ((floor(t * 0.536 + i) % 4) - 1.5);
      glow(c, k, 180, 8, 7, i ? warmer : frost, 0.324 + 0.184 * wave(t * 2.8 + i));
    }
  }
  function lounge(c, s, t) {
    if (s.rooms.lounge.hp < 8) return;
    const studying = s.people.crew.some((a) => a.room === 'lounge' && (a.pose === 'read' || a.onDuty));
    if (studying) {
      // The selected example in the wall diagram changes with the lesson.
      const step = t * 0.218,
        idx = floor(step) % 4,
        q = fract(step),
        a = [0.35, 1.868, 3.306, 5.094][idx];
      const r = 24 + 14.3 * idx,
        x = 569 + cos(a) * r,
        y = 166 - sin(a) * r * 0.984;
      const span = ease(q * 5) * ease((1 - q) * 7);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.ellipse(569, 166, r, r * 0.984, 0, 0, tau);
      stroke(c, 'rgba(160,231,240,' + 0.337 * span + ')', 1.46);
      c.restore();
      glow(c, x, y, 19, 19, warmer, span * 0.414);
      rect(c, 683, 105 + idx * 30.2, 53, 2.2, '#ffecbd', span * 0.594);
    }
    trace(c, t * 0.57, 558, 289, 34, 19, -0.047);
    chart(c, t * 0.61, 688, 290, 34, 16, 0.059, aqua, s.research ? 0.861 : 0.55, 27);
    // Instrument light caught in the layered glazing at grazing angles.
    for (const x of [320, 940]) {
      c.save();
      c.beginPath();
      c.ellipse(x, 151, 93, 92, 0, 0, tau);
      c.clip();
      const a = -0.881 + 0.138 * sin(t * 0.321 + x * 0.141);
      scan(c, x, 151, 89, a, 0.66, 0.217, '#81d6ff');
      glow(c, x + 101 * cos(a), 151 + 101 * sin(a), 62, 58, '#7dcaff', 0.169);
      c.restore();
    }
  }
  function hab(c, s, t) {
    let n = 0;
    for (const a of s.people.crew) if (a.room === 'hab' && a.pose === 'sleep') n++;
    const order = [
      [510, 262],
      [249.2, 262],
      [770.8, 97.4],
      [510, 97.4],
      [249.2, 97.4],
      [770.8, 262],
    ];
    for (let j = 0; j < 6; j++) {
      const [x, y] = order[j],
        sleep = j < n;
      if (sleep) {
        // Darken only the amber recess, leaving ladders, rails and blankets legible.
        c.save();
        c.beginPath();
        c.roundRect(x - 101, y - 8, 202, 88, [12, 12, 5, 5]);
        c.clip();
        const shade = c.createLinearGradient(0, y - 8, 0, y + 78);
        shade.addColorStop(0, '#10192984');
        shade.addColorStop(0.49, '#10223788');
        shade.addColorStop(1, '#10223736');
        c.fillStyle = shade;
        c.fillRect(x - 102, y - 8, 204, 89);
        rect(c, x - 87, y - 2.6, 175, 5.26, '#263953', 0.674);
        c.restore();
      } else if (s.rooms.hab.hp >= 8) {
        glow(c, x, y + 11, 95, 38, '#ffcc87', 0.07);
      }
      const px = x + 115.2,
        py = y + 61.1;
      rect(c, px - 2, py - 1.23, 4.3, 2.58, sleep ? '#90eafa' : '#ffc084', 0.938);
      glow(c, px, py, 6, 6, sleep ? frost : warmer, sleep ? 0.263 : 0.217 + 0.072 * wave(t * 1.18 + x));
    }
  }
  function power(c, s, t) {
    if (s.rooms.power.hp < 8) return;
    trace(c, t * 0.68, 327.3, 306, 44, 27, 0.071);
    chart(c, t, 769, 308, 45, 25, -0.059, frost, [0.41, 0.693, 1][s.policy.drive], 16);
    const load = [0.57, 0.79, 0.99][s.policy.drive];
    for (let j = -4; j <= 4; j++) {
      const a = (j * tau) / 28,
        x = 560 + 137.8 * sin(a),
        y = 375 + 5.1 * cos(a),
        v = wave(t * 2.24 - j * 0.573) ** 3;
      if (v > 0.163) glow(c, x, y, 8.6, 5.3, warmer, v * load * 0.541);
    }
    glow(c, 560, 416, 129, 13, '#50baff', load * (0.081 + 0.062 * wave(t * 2.45)));
  }
  function shop(c, s, t) {
    if (s.rooms.shop.hp < 8) return;
    chart(c, t, 777, 279, 44, 23, -0.074, aqua, [0.936, 0.67, 0.36][s.policy.fab], 43);
    const phase = fract(t * 0.204),
      on = ease(phase * 9) * ease((0.867 - phase) * 9);
    if (on > 0) {
      const xx = 936 + 18.81 * sin(t * 5.63);
      c.save();
      c.globalAlpha = on * 0.55;
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.moveTo(942, 233);
      c.lineTo(xx, 246);
      stroke(c, '#7eebff', 1.11);
      c.beginPath();
      c.ellipse(936, 246, 19.722, 3.12, 0, 0, tau);
      stroke(c, '#30a1c5', 1.12);
      c.restore();
      glow(c, xx, 246, 14, 11, '#52dbff', on * 0.399);
    }
    const flash = fract(t / 6.3);
    if (flash < 0.219) {
      const a = sin((PI * flash) / 0.219) * (0.109 + 0.091 * wave(t * 38));
      glow(c, 489, 228, 53, 84, warmer, a);
      glow(c, 567, 289, 76, 35, warmer, a * 0.67);
    }
  }
  function water(c, s, t) {
    if (s.rooms.water.hp < 8) return;
    chart(c, t * 0.653, 531, 284, 51, 30, 0, aqua, clamp(s.stocks.water / 3200), 5);
    // A slow ripple of light follows each of the three filter cartridges.
    for (let j = 0; j < 3; j++) {
      const x = 516 + j * 44,
        p = fract(t * 0.273 - j * 0.332),
        y = 147 + 49 * p,
        amp = sin(p * PI) ** 2;
      glow(c, x, y, 13, 20, aqua, 0.319 * amp);
      rect(c, x - 2.6, y, 5.2, 3.1, '#f0fffd', amp * 0.724);
    }
    for (let i = 0; i < 4; i++) {
      const x = [217.5, 385.1, 734.9, 902.5][i],
        y = [201, 142, 177.5, 153.5][i],
        h = 338 - y;
      c.save();
      c.beginPath();
      c.rect(x - 53, y, 105, h);
      c.clip();
      c.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 2; j++) {
        const phase = fract(t * (0.131 + 0.046 * j) + i * 0.178 + j * 0.453),
          yy = y + h * (1 - phase),
          swell = sin(phase * PI);
        c.beginPath();
        c.moveTo(x - 55, yy + 6);
        c.bezierCurveTo(
          x - 14,
          yy + 14 * sin(t * 0.866 + i + j),
          x + 25,
          yy - 11 * sin(t * 0.751 + i + j),
          x + 55,
          yy + 6,
        );
        stroke(c, 'rgba(96,227,233,' + 0.051 * swell + ')', 3.7);
        glow(c, x + 17 * cos(t * 0.737 + j), yy, 65, 17, aqua, 0.047 * swell);
      }
      c.restore();
    }
  }
  const effects = { hab, farm, bridge, med, mess, lounge, power, shop, water };
  function draw(world, s, t) {
    const c = world.ctx,
      k = world.scale;
    if (k < 8) return;
    const detail = ease((k - 23) / 29),
      reduce = world.prefs().reduce;
    const clock = reduce ? 0 : t;
    for (const id of g.Voyage.keys) {
      const scene = effects[id];
      if (!scene) continue;
      const live = id === 'farm' || id === 'hab';
      if (!live && detail < 0.015) continue;
      const room = g.Voyage.rooms[id],
        x = world.X(room.l),
        y = world.Y(room.z) - 4.12 * k;
      if (x >= world.w || x + (room.r - room.l) * k <= 0 || y > world.h || y + 4.62 * k < 0) continue;
      c.save();
      c.translate(x, y);
      c.scale(k * 0.01, k * 0.01);
      c.globalAlpha = live ? 1 : detail * (s.stocks.battery < 10 ? 0.543 : 1);
      scene(c, s, clock, reduce ? 0 : detail);
      c.restore();
    }
  }
  g.Ambience = { draw };
})(globalThis);
