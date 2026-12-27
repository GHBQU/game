/* 乘员造型与动态骨骼 · 纯 Canvas 2D，无网络依赖。 */
(function (global) {
  'use strict';
  const PI = Math.PI,
    TAU = PI * 2,
    { sin, cos, abs, min, max, sqrt } = Math;
  const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
  const mix = (x, y, u) => x + (y - x) * u;
  function hash(n) {
    n = Math.imul(n ^ 61 ^ (n >>> 16), 9);
    n ^= n >>> 4;
    n = Math.imul(n, 0x27d4eb2d);
    n ^= n >>> 15;
    return (n >>> 0) / 4294967296;
  }
  function blend(a, b, t) {
    const lo = parseInt(a.slice(1), 16),
      hi = parseInt(b.slice(1), 16),
      u = clamp(t);
    const r = (mix(lo >> 16, hi >> 16, u) + 0.5) | 0,
      g = (mix((lo >> 8) & 255, (hi >> 8) & 255, u) + 0.5) | 0,
      y = (mix(lo & 255, hi & 255, u) + 0.5) | 0;
    return '#' + (0x1000000 | (r << 16) | (g << 8) | y).toString(16).slice(1);
  }
  // 面料、高光、结构衬色、识别带、袖标
  const cloth = {
    farm: ['#5f815f', '#a4be82', '#263d38', '#ffc967', '#c0d6b0'],
    bridge: ['#4f7098', '#879fbe', '#1c293e', '#87d4eb', '#b9cde0'],
    shop: ['#a14e30', '#d99155', '#492f2a', '#ffc555', '#e6bc84'],
    med: ['#b4c7c1', '#f5f3e5', '#3e656b', '#ee6253', '#f2f5ea'],
    power: ['#b38739', '#efc366', '#443327', '#ec912e', '#ecd9ae'],
    water: ['#337e81', '#63b6b5', '#143a4a', '#90ece1', '#bfded6'],
    mess: ['#977a69', '#d2bba1', '#49373b', '#ffc379', '#e7dabc'],
    lounge: ['#875b72', '#bf8796', '#392e40', '#ffb988', '#e1c1b9'],
    hab: ['#73808c', '#a2bac6', '#2c3549', '#e1b877', '#d8d8d2'],
    student: ['#506c8d', '#85a2bb', '#25354c', '#f0a95e', '#e5d1b3'],
    child: ['#b66d54', '#f7aa77', '#583b43', '#ffcf73', '#f6ded1'],
    retire: ['#686d6d', '#acbaba', '#2c3538', '#bd9657', '#cec9b9'],
  };
  const byRole = {
    生态农艺师: 'farm',
    领航员: 'bridge',
    机械师: 'shop',
    医师: 'med',
    动力工程师: 'power',
    环控工程师: 'water',
    厨师: 'mess',
    教师: 'lounge',
    生活管理员: 'hab',
    退休船员: 'retire',
    学生: 'student',
    幼童: 'child',
    婴儿: 'child',
  };
  const complexions = [
    // light, half-light, midtone, shade, ambient, blush
    ['#ffe0bf', '#eeb899', '#cf8f73', '#935647', '#5b3b3c', '#d26a61'],
    ['#ffdfb3', '#e4aa7e', '#bc7758', '#854936', '#512f2a', '#bc6654'],
    ['#ffe4d0', '#f1bfa8', '#d19482', '#9b6356', '#694447', '#e07872'],
    ['#ffcea4', '#d49169', '#ad6447', '#783f31', '#4d2b29', '#bb5646'],
    ['#f5c19a', '#bf805b', '#915339', '#683528', '#3c2223', '#ba5745'],
    ['#ffdfc0', '#eaba93', '#c58d70', '#955e4c', '#614039', '#c86c5d'],
  ];
  // 头发轮廓、发色、肤色、颧宽、下颌、眼形、体格、神态、配饰、朝向
  const originals = [
    null,
    ['knot', 0, 0, 0, -1, 1, 0, 1, 'cuff', 1], // 林澜
    ['quiff', 1, 1, 0, 1, 0, 1, 0, '', -1],
    ['fade', 0, 3, 2, 2, -1, 2, -1, 'stubble', 1],
    ['bob', 1, 2, -1, 0, 0, -1, 0, 'specs', -1],
    ['crew', 0, 4, 1, 2, 1, 2, -1, '', 1],
    ['fringe', 3, 2, 1, -1, 2, -1, 2, 'stud', -1],
    ['bald', 0, 3, 2, 2, -1, 2, 2, 'goatee', -1],
    ['crop', 1, 5, 1, 0, 0, 1, 1, 'round', 1],
    ['wave', 1, 1, -1, 0, 2, 0, 1, '', -1],
    ['plait', 2, 1, 1, 0, -1, 1, 2, 'stud', 1],
    ['side', 3, 0, -1, 1, 0, -1, 1, 'specs', 1],
    ['swept', 0, 3, 0, 1, -1, 0, -1, 'cuff', -1],
    ['crop', 0, 2, 1, 1, 0, 0, 2, 'round', 1],
    ['pony', 2, 3, -1, -1, 0, -1, 1, '', 1],
    ['quiff', 0, 1, 2, 1, -1, 2, 1, 'goatee', -1],
    ['bob', 2, 0, 2, -2, 1, -1, 0, 'stud', 1],
    ['side', 0, 3, -1, 1, -1, 1, -2, 'stubble', -1],
    ['fade', 1, 0, 0, 0, -1, 1, 0, 'cuff', 1],
    ['crew', 0, 1, 2, 1, 1, 2, -1, 'specs', 1],
    ['knot', 1, 5, 1, 0, 1, 0, 1, 'round', -1],
    ['bald', 0, 5, 0, 1, 1, -1, 1, 'beard', -1],
    ['fringe', 1, 0, 0, -1, 2, -1, 1, '', 1],
    ['wave', 0, 1, 2, 0, 1, 0, 2, '', -1],
    ['puffs', 1, 0, 1, -1, 2, 0, 2, '', 1],
  ];
  const profiles = new Map();
  function profile(p) {
    const id = Number(p.id) || 0,
      age = clamp(Number(p.age) || 0, 0, 120),
      f = p.sex === 'F',
      old = clamp((age - 43) / 34),
      kid = clamp((19 - age) / 16);
    const key =
      byRole[p.role] ||
      (age < 6 ? 'child' : age < 18 ? 'student' : age >= 68 ? 'retire' : cloth[p.work] ? p.work : 'hab');
    const cached = profiles.get(id);
    if (cached && cached.age === age && cached.key === key && cached.f === f) return cached;
    const r = (i) => hash(id * 32233 + 25849 * i + 3319);
    let fam = p.parents && p.parents.length ? p.parents[Math.floor(r(5) * p.parents.length)] : id;
    const gene = originals[fam];
    const opt = (a, i) => a[Math.floor(r(i) * a.length)];
    const extra = [
      f
        ? opt(['knot', 'bob', 'fringe', 'plait', 'swept', 'pony', 'crop', 'knot', 'bob', 'fade'], 1)
        : opt(['wave', 'crew', 'quiff', 'side', 'fade', 'crop', 'side'], 1),
      gene ? gene[1] : opt([0, 1, 2, 0, 0, 1, 2, 3], 2),
      gene ? gene[2] : opt([0, 1, 2, 3, 4, 5], 3),
      gene ? gene[3] : opt([-1, 0, 1, 2], 4),
      f ? opt([-2, -1, 0, 1], 6) : opt([0, 1, 2], 6),
      gene ? gene[5] : opt([-1, 0, 1, 2], 7),
      opt([-1, 0, 1, 2], 8),
      opt([-1, 0, 1, 2], 9),
      f
        ? opt(['specs', 'round', 'cuff', 'stud', '', '', '', ''], 10)
        : opt(['specs', 'round', 'goatee', 'stubble', '', '', '', '', ''], 10),
      r(11) > 0.5 ? 1 : -1,
    ];
    const [style, col, tone, width, jaw, eye, build, smile, acc, turn] = originals[id] || extra;
    const hair =
      age < 1.5
        ? 'baby'
        : age < 7 && f
          ? 'puffs'
          : age < 13 && !f
            ? 'wave'
            : age > 67 && !f && r(57) < 0.55
              ? 'bald'
              : style;
    const accessory = age < 12 ? '' : age < 21 && ['beard', 'goatee', 'stubble'].includes(acc) ? '' : acc;
    const grey = clamp((age - 42 - r(13) * 10) / (21 + 11 * r(14)));
    const main = ['#191b22', '#281e1c', '#392423', '#25232b'][col];
    const hl = ['#414954', '#53413a', '#70463a', '#574856'][col];
    const h0 = blend('#0a0f17', '#444850', grey),
      h1 = blend(main, '#8b9095', grey),
      h2 = blend(hl, '#d4d4cb', grey);
    const h3 = blend(h2, '#b2c6c9', 0.41);
    const data = {
      id,
      age,
      key,
      f,
      old,
      kid,
      hair,
      h0,
      h1,
      h2,
      h3,
      grey,
      width,
      jaw,
      eye,
      build,
      smile,
      accessory,
      turn,
      skin: complexions[tone],
      cloth: cloth[key],
      scale: (f ? 0.972 : 1.012) * (0.975 + 0.05 * r(23)) * (1 - 0.031 * old) * growth(age),
      seed: r(21),
      tilt: (r(17) - 0.5) * 0.087,
      eyes: r(22),
      nose: r(15),
      brow: r(16),
      jawV: r(24),
      widthV: r(25),
      sign: r(26),
      freckles: id === 1 || r(27) < 0.17,
      speed: 0.9 + r(28) * 0.2,
    };
    if (profiles.size > 512) profiles.clear();
    profiles.set(id, data);
    return data;
  }
  function growth(a) {
    if (a < 1) return mix(0.34, 0.44, a);
    if (a < 4) return mix(0.44, 0.59, (a - 1) / 3);
    if (a < 12) return mix(0.59, 0.85, (a - 4) / 8);
    if (a < 18) return mix(0.85, 1, (a - 12) / 6);
    return 1;
  }
  function scale(p) {
    return p ? profile(p).scale : 1;
  }
  function tint(p) {
    return profile(p).cloth[1];
  }
  function gradient(g, colors) {
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      if (typeof c === 'string') g.addColorStop(i / (colors.length - 1), c);
      else g.addColorStop(c[0], c[1]);
    }
    return g;
  }
  const linear = (c, x0, y0, x1, y1, ...colors) => gradient(c.createLinearGradient(x0, y0, x1, y1), colors);
  const radial = (c, x, y, r, ...colors) => gradient(c.createRadialGradient(x, y, 0, x, y, r), colors);
  const paths = new Map();
  function geom(d) {
    if (typeof d !== 'string') return d;
    let g = paths.get(d);
    if (g) return g;
    if (paths.size > 1600) paths.clear();
    g = new Path2D(d);
    paths.set(d, g);
    return g;
  }
  function shape(c, d, fill, stroke, width) {
    const g = geom(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(g);
    }
    if (stroke) {
      c.lineWidth = width || 1;
      c.strokeStyle = stroke;
      c.stroke(g);
    }
  }
  function line(c, d, stroke, width) {
    shape(c, d, null, stroke, width);
  }
  function oval(c, x, y, w, h, fill, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }
  function clip(c, d) {
    c.save();
    c.clip(geom(d));
  }
  function haze(c, x, y, w, h, tint, rotation = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.scale(w, h);
    const ink = radial(c, 0, 0, 1, tint, tint.slice(0, 7) + '00');
    c.fillStyle = ink;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function canvas(w, h) {
    let a;
    if (typeof document !== 'undefined') a = document.createElement('canvas');
    else if (typeof OffscreenCanvas !== 'undefined') a = new OffscreenCanvas(w, h);
    else return null;
    a.width = w;
    a.height = h;
    return a;
  }
  // 肖像在 256 × 256 标准坐标内绘制，脸部使用独立的照明层。
  function backdrop(c, d) {
    const hazeTone = blend('#557a80', d.cloth[1], 0.17);
    c.fillStyle = linear(c, 20, 0, 194, 256, '#16313c', '#2e4b52', '#11222d');
    c.fillRect(-5, -5, 266, 266);
    haze(c, 171, 98, 161, 151, hazeTone + 'ef');
    haze(c, 202, 183, 86, 115, '#83b0ae61');
    shape(c, 'M0 0H45L26 231H0Z', '#101d2991');
    shape(c, 'M0 0H11L4 172H0Z', '#58727754');
    shape(c, 'M17 0H31L23 118H12Z', linear(c, 0, 2, 3, 110, '#99cbc266', '#90d8d700'));
    line(c, 'M40 0L26 224', '#95ccd12b', 2);
    line(c, 'M218 256L240 0', '#91d5cf33', 2);
    shape(c, 'M232 0H256V256H208Z', linear(c, 232, 0, 220, 256, '#253d4944', '#142d39a2'));
    haze(c, 50, 180, 49, 35, '#7eb8af35');
    haze(c, 202, 49, 56, 55, '#a3dad12f');
  }
  function bust(c, d) {
    const { f, kid, build } = d,
      [u, light, dark, accent, trim] = d.cloth;
    const [K, L, M, S, A] = d.skin;
    c.save();
    c.translate(128, 191);
    c.scale((f ? 0.966 : 1.01) + build * 0.036 - 0.08 * kid, 1);
    c.translate(-128, -191);
    // 高领背面、领口内衬。
    shape(c, 'M79 200L75 163Q91 150 164 153L182 162L178 198Z', '#0e1721', '#070e15', 2.1);
    shape(c, 'M76 164L80 165L87 193L77 189Z', trim);
    shape(c, 'M161 154L183 160L181 169L166 167Z', blend(light, '#93d6dc', 0.56));
    // 领下的肌理和下颌投影。
    const neck = 'M94 142Q99 178 88 190L76 195Q98 231 139 234L175 206L163 183L164 136Z';
    shape(c, neck, linear(c, 85, 158, 166, 168, S, L, M, S, A));
    clip(c, neck);
    shape(c, 'M86 169L164 176L174 195L140 219Z', linear(c, 108, 175, 136, 215, A, A + 'ab'));
    shape(c, 'M100 169L136 214L113 198L99 193Z', M + 'b6');
    line(c, 'M89 177Q89 197 127 219', K + '67', 2.2);
    shape(c, 'M146 201L147 207L139 215L141 209Z', K + '47');
    c.restore();
    // 连身服主体及拼接布。
    const jacket =
      'M-6 266L2 237Q6 217 28 209L66 195L80 183L98 191L140 224L161 198L178 186L196 197L225 209Q242 215 250 230L264 263Z';
    shape(c, jacket, linear(c, 28, 198, 217, 333, light, u, dark, '#131d26'), '#081219', 1.8);
    clip(c, jacket);
    shape(c, 'M-8 233L45 207L41 218L34 224L31 234L15 238L9 259H-8Z', '#161f2bad');
    shape(
      c,
      'M163 177L229 208L257 234L260 269H197L202 229L184 218Z',
      linear(c, 205, 187, 175, 255, u, dark, '#131c27'),
    );
    shape(c, 'M10 206L60 190L86 198L41 217L27 228L0 235Z', light + 'ae');
    shape(c, 'M58 206L86 190L147 226L147 259L92 260L106 238Z', linear(c, 88, 200, 142, 250, u, dark));
    shape(c, 'M181 200L206 225L212 261L203 260L199 238L190 229L174 221Z', '#0f19247e');
    shape(c, 'M162 220L181 218L178 231L159 248Z', u + '9a');
    // 左侧肩部的耐磨覆层。
    const epaulette = 'M4 227L15 214L71 190L87 193L93 202L48 217L37 227L31 251L-1 257Z';
    shape(c, epaulette, linear(c, 35, 201, 48, 247, '#ebedd6', trim, u, dark), '#1b2b32', 1.4);
    shape(c, 'M18 218L64 199L77 197L75 202L23 222L10 237L13 225Z', '#fbf5d6a7');
    shape(c, 'M3 238L11 232L6 253L-1 256Z', '#ecfff9ba');
    shape(c, 'M26 225L55 211L60 213L38 226L33 247L23 249Z', '#29384199');
    line(c, 'M11 219L21 213L70 193L78 195', '#fff9da', 1.3);
    line(c, 'M40 229L47 221L93 204', '#101822b5', 1.3);
    line(c, 'M44 238L49 225L71 215', light, 1.3);
    shape(c, 'M-1 243L28 236L24 250L-1 255Z', '#1c2a31');
    shape(c, 'M-1 246L26 240L24 247L-1 253Z', linear(c, 0, 240, 12, 250, accent, blend(accent, '#8e5929', 0.46)));
    // 右肩、锁骨及识别带。
    shape(c, 'M180 186L225 206L244 218L248 229L208 213L184 204Z', linear(c, 207, 198, 198, 221, trim, u, dark));
    line(c, 'M196 200L229 214L239 222', '#b8e8e778', 1.6);
    line(c, 'M231 219L217 221L213 234L217 265', '#101e29a8', 1.5);
    shape(c, 'M223 235L249 242L254 253L220 245Z', accent + 'a5');
    line(c, 'M221 235L249 241', trim + '9a', 1.4);
    // 胸口搪瓷铭牌。
    shape(c, 'M54 232L76 222L112 237L111 254L91 261L50 249Z', dark, '#111e27', 1.5);
    shape(
      c,
      'M56 234L76 226L108 239L109 250L93 255L54 246Z',
      linear(c, 72, 225, 86, 254, '#31444e', '#19242e', '#0f1a26'),
    );
    line(c, 'M55 234L76 225L105 237', trim, 1.2);
    shape(c, 'M64 234L77 230L89 235L76 240Z', accent);
    line(c, 'M77 243L92 249M78 246L87 250', '#a0bab8', 1.5);
    oval(c, 100, 244, 2, 2, '#a3eece');
    shape(c, 'M160 248L204 232L209 262H162Z', dark, '#0c1820', 1.8);
    line(c, 'M161 249L202 235L204 239', u, 2);
    // 面料褶皱。
    line(c, 'M33 253L40 246M111 241L118 250L120 261M208 250L211 258', '#0d1720a8', 2);
    line(c, 'M36 255L44 248M114 244L120 250L123 261', light + '7b', 1.4);
    line(c, 'M207 254L212 264', u + 'ba', 1.4);
    c.restore();
    // 立领和不对称闭合扣。
    shape(
      c,
      'M167 180L182 163L189 201L154 228L141 264H125L130 221Z',
      linear(c, 180, 176, 161, 226, u, dark, '#111b24'),
      '#0b171f',
      1.8,
    );
    shape(c, 'M165 186L180 166L185 176L176 193L153 218L157 204Z', blend(trim, dark, 0.3));
    line(c, 'M184 170L186 198L156 225', '#9fced283', 1.6);
    shape(
      c,
      'M76 163L90 166L117 192L150 222L153 263H129L117 228L72 206L68 186Z',
      linear(c, 72, 183, 137, 219, light, u, dark, '#152532'),
      '#121d22',
      1.9,
    );
    shape(c, 'M76 164L90 168L127 204L145 223L146 236L112 209L74 182Z', linear(c, 73, 164, 130, 224, trim, light, u));
    shape(
      c,
      'M76 164L87 164L113 191L139 215L116 201L87 174L74 168Z',
      linear(c, 76, 163, 139, 216, '#f8f4df', trim, dark),
    );
    line(c, 'M73 173L71 184L75 201L113 221L128 236', trim + 'ba', 1.4);
    shape(c, 'M73 186L81 177L93 187L85 198L74 195Z', dark, '#11222d', 1.2);
    shape(c, 'M76 186L81 180L90 187L85 194L77 193Z', accent);
    line(c, 'M100 204L118 214L141 233L144 263', '#0b161e', 3.5);
    line(c, 'M104 206L117 213L142 232L145 262', trim + 'a1', 1.15);
    shape(
      c,
      'M139 230L149 231L149 241L145 245L139 241Z',
      linear(c, 138, 232, 148, 238, '#c5d1c8', '#5e7078', '#889ea1'),
      '#0a161e',
      1.1,
    );
    line(c, 'M143 235V239', '#192935', 2.2);
    c.restore();
  }
  function ear(c, d) {
    const [K, L, M, S, A, B] = d.skin;
    c.save();
    const e = 'M82 115Q74 98 65 103C53 107 57 121 61 129C64 135 66 150 75 147Q82 145 84 138Z';
    shape(c, e, linear(c, 58, 115, 79, 140, L, M, S), A, 1.3);
    shape(
      c,
      'M78 119Q71 103 65 108Q59 111 63 122L68 128L68 118Q71 115 73 124L69 136L78 137Z',
      linear(c, 70, 108, 67, 138, A, S, B),
    );
    shape(c, 'M76 127Q71 119 68 121Q66 125 72 127L70 132Q75 136 77 134Z', A);
    line(c, 'M74 113Q64 101 61 112Q60 117 65 127L69 140Q71 146 75 144', K + 'ae', 1.85);
    line(c, 'M71 112Q67 112 66 116L67 122', L, 1.1);
    line(c, 'M73 117L70 126L71 131', M, 1.9);
    if (d.accessory === 'cuff') {
      shape(
        c,
        'M61 120L69 118L73 125L65 128Z',
        linear(c, 61, 121, 69, 127, '#ffdd85', '#997334', '#372f2e'),
        '#2e2929',
        1,
      );
      line(c, 'M62 121L65 127', '#ffe7a2', 1.1);
      oval(c, 72, 141, 2.1, 2.7, '#efc569');
      oval(c, 71.6, 140, 1.2, 1.4, '#fff3cd');
    }
    if (d.accessory === 'stud') {
      oval(c, 72.5, 141, 3.3, 3.8, '#332c2a');
      oval(c, 72.3, 140.2, 2.7, 2.8, '#b6dee3');
      oval(c, 71.8, 139.5, 1.5, 1.3, '#fffff3');
    }
    c.restore();
  }
  function eye(c, d, x, y, far) {
    const { f, kid, old, smile, brow, eyes } = d,
      [K, L, M, S, A, B] = d.skin;
    const scaleX = (far ? 0.818 : 1) * (1 + d.eye * 0.043 + kid * 0.067),
      scaleY = (f ? 1 : 0.88) * (1 + d.eye * 0.092 + 0.18 * kid - 0.19 * old - 0.055 * smile);
    const arch = (d.brow - 0.5) * 3 + f * 2,
      rotation = (far ? 0.042 : -0.046) + (eyes - 0.52) * 0.1;
    c.save();
    c.translate(x, y);
    c.scale(far ? -scaleX : scaleX, scaleY);
    c.rotate(rotation);
    // 眼眶、眼窝的明暗转折。
    haze(c, 1, -7, 23, 17, A + 'bb');
    haze(c, 3, 6, 20, 11, S + 'af');
    shape(
      c,
      'M-17 -1Q-16 -11 -6 -12Q7 -14 16 -5L17 1L10 -1Q-3 -8 -17 -1Z',
      linear(c, 0, -10, 1, 1, S + '95', S + '4a', A + '8a'),
    );
    shape(c, 'M-12 4Q-1 11 10 7L16 2L11 8Q-1 15 -12 4Z', M + 'ad');
    shape(c, 'M-9 6Q0 10 9 7Q0 12 -9 6Z', L + '99');
    line(c, 'M-11 6Q-2 11 7 9', S + 'aa', 0.72 + old * 0.3);
    const aperture = 'M-14 -1Q-9 -5 0 -4.3Q7 -4 13 1L14 2Q10 1.8 8 2.6Q-1 6 -8 3Q-11 2 -14 -1Z';
    shape(
      c,
      aperture,
      linear(c, -2, -4, 0, 4, far ? '#614e4a' : '#775e51', far ? '#baa697' : '#dfc7ab', far ? '#d4c0ae' : '#fbe5ca'),
    );
    clip(c, aperture);
    let gaze = (far ? -1 : 1) * (d.turn === 1 ? 0.77 : 1.21);
    const iris = linear(c, 0, -5, 0, 5, '#14141d', '#342624', '#754737');
    oval(c, gaze, -1, 5.65 / scaleX, 5.85 / scaleY, '#141418');
    oval(c, gaze, -1, 4.85 / scaleX, 5.32 / scaleY, iris);
    oval(c, gaze, -1, 3.35 / scaleX, 3.42 / scaleY, '#0a0d13');
    line(c, 'M-16 -1Q-2 -7 14 0', '#331a2172', 4);
    oval(c, gaze + (far ? 1.8 : -1.8), -2.25, 1.25 / scaleX, 1.03 / scaleY, '#ffffeb');
    oval(c, gaze + (far ? -2.8 : 2.8), 0.5, 0.85 / scaleX, 0.56 / scaleY, '#dcc6a7');
    c.restore();
    // 睫毛、眼睑及泪阜。
    shape(c, 'M-17 -3L-14 -3Q-10 -5.3 -2 -5.6Q6 -5.6 14 1Q9 -1.3 6 -2Q-5 -5 -13 0Z', '#2c191a');
    line(c, 'M-15 -2Q-8 -5 0 -4.5Q9 -3.5 13 1', '#231619', f ? 1.32 : 1.18);
    if (f) {
      line(c, 'M-11 -3L-17 -5M-9 -4L-13 -6M-14 -1L-18 -3', '#2b171b', 0.8);
    }
    line(c, 'M-13 0Q-11 2 -7 3.5', A, 1.1);
    line(c, 'M-7 3.5Q1 6 10 2.1', A, 0.71);
    line(c, 'M-5 4.6Q2 6.3 8 4', K + 'be', 0.85);
    line(c, 'M10 2L13.8 2L12 0.1', B, 1);
    line(c, 'M-13 -5Q-5 -11.5 7 -6Q11 -4 14 -1', A + 'cf', 0.86 + 0.27 * old);
    line(c, 'M-10 -5Q-2 -8.5 7 -5.3', L + 'b8', 0.83);
    if (d.age >= 42) {
      line(c, 'M-14 -3L-21 -4.5M-14 0L-21 3M-13 2L-18 6M-9 9Q1 14 11 7', S + 'b2', 0.65 + old * 0.52);
      line(c, 'M-15 1L-20 4M-6 11Q2 14 9 10', K + '68', 0.85);
    }
    c.restore();
    c.save();
    c.translate(x, y - (f ? 13.8 : 12) - d.eye * 0.4);
    c.scale(far ? -0.82 : 1, (f ? 0.88 : 1.22) * (1 - 0.22 * old));
    c.rotate((d.smile - 0.6) * -0.025);
    const top = -6.3 - arch;
    const b =
      'M-21 1.6Q-15 ' +
      top +
      ' -8 ' +
      top +
      'Q-3 ' +
      top +
      ' 10 -3L17 -2L15 1.4Q12 3 7 1.7Q-5 ' +
      (top + 4.3) +
      ' -10 ' +
      (top + 4.5) +
      'L-17 0Z';
    shape(c, b, linear(c, -18, 0, 17, -1, d.h1 + 'a3', blend(A, d.h0, 0.56), d.h1 + 'bf'));
    line(c, 'M-17 -2Q-10 ' + (top - 0.8) + ' -1 ' + (top + 1) + 'L12 -2', d.h0 + 'aa', 0.9);
    for (let i = 0; i < 8; i++) {
      let bx = 14 - i * 2.5,
        by = 1 - 0.23 * i;
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(bx - 1.5, by - 2.25, bx - 4, by - 3.2);
      c.lineWidth = 0.48;
      c.strokeStyle = d.h0 + '99';
      c.stroke();
    }
    line(c, 'M-18 -1L-12 -5M-10 -5L-5 -5', d.h2 + '95', 0.56);
    c.restore();
  }
  function nose(c, d) {
    const [K, L, M, S, A, B] = d.skin;
    const magnitude = 0.82 + d.nose * 0.28 + (d.f ? 0 : 0.15) - d.kid * 0.13;
    c.save();
    c.translate(149, 142);
    c.scale(magnitude, 1 - 0.26 * d.kid);
    c.translate(-149, -142);
    // 逆光面和鼻梁。
    shape(
      c,
      'M151 91L158 92L155 99Q153 104 155 111L159 126L165 138Q165 142 160 143L153 146L147 145L137 142L139 136L150 135L151 126L148 108Z',
      linear(c, 149, 93, 160, 139, A + '49', S + 'c2', A + '84'),
    );
    shape(
      c,
      'M142 94Q145 104 146 113L149 126L143 134Q140 135 139 137L147 136Q153 132 158 135L154 125L150 100L151 95Z',
      linear(c, 142, 114, 157, 113, K + '00', K + 'ce', L + '87'),
    );
    line(c, 'M148 107L150 117L153 127', K + '8c', 1.35);
    haze(c, 149, 139, 16, 10, B + '83');
    shape(
      c,
      'M140 133Q134 136 137 142Q140 145 145 143L151 146Q154 148 158 144L163 141Q162 138 159 137L152 141L145 142Z',
      linear(c, 137, 136, 157, 144, M, S, A),
    );
    shape(
      c,
      'M143 133Q139 134 138 138Q140 141 144 141L147 139L153 142Q158 141 161 138Q158 133 153 132L147 134Z',
      linear(c, 145, 135, 151, 143, L, M, S),
    );
    shape(c, 'M140 141Q142 138 147 141L149 143Q145 141 143 142Z', A);
    shape(c, 'M156 144Q158 141 160 141L163 140L159 143Z', blend(A, '#351715', 0.34));
    line(c, 'M138 135Q134 139 138 142M147 142Q153 148 157 144', S + 'cc', 0.82);
    line(c, 'M150 135Q153 133 155 135M138 138L140 136', K + 'da', 1.65);
    line(c, 'M138 142Q140 144 143 144M144 139Q147 140 148 141', K + '91', 0.85);
    c.restore();
  }
  function mouth(c, d) {
    const [K, L, M, S, A, B] = d.skin,
      { f, kid, smile, old } = d;
    c.save();
    c.translate(146, 161);
    c.scale(0.96 + 0.08 * d.eyes + 0.045 * smile - 0.13 * kid, (f ? 1 : 0.84) * (1 - 0.25 * old));
    const corner = -smile * 1.47,
      corner2 = corner + 0.55;
    // 人中、唇纹和颏沟。
    haze(c, 4, -5, 11, 8, S + '88');
    shape(c, 'M2 -15L6 -13L4 -5L1 -5Z', S + '8e');
    line(c, 'M-1 -12L-3 -6M5 -11L6 -6', K + '5d', 1.12);
    const upper = f ? blend(B, '#713738', 0.52) : blend(S, '#914638', 0.38);
    const lower = f ? blend(B, L, 0.17) : blend(M, B, 0.35);
    const dark = blend(A, '#2d1118', 0.54);
    const mid = 'M-20 ' + corner + 'Q-14 0 -5 -1Q0 -.6 2 .1Q5 -1.4 8 -.8Q13 0 17 ' + corner2;
    const lip =
      'M-20 ' +
      corner +
      'Q-16 ' +
      (corner + 1.1) +
      ' -6 -4Q-1 -6 2 -4.4Q6 -6 9 -4Q15 ' +
      (corner2 + 0.45) +
      ' 17 ' +
      corner2 +
      'Q14 5 6 7Q-3 9 -10 5L-15 2Z';
    shape(c, lip, linear(c, 0, -5, 1, 8, upper, upper, lower, lower, upper));
    shape(c, mid + 'Q9 1 7 2Q1 2.8 -8 1L-16 0Z', A + '99');
    line(c, mid, dark, 1.3);
    line(c, 'M-17 ' + (corner + 0.2) + 'Q-9 .2 -4 .1L2 1', dark + 'ca', 0.7);
    line(c, 'M-6 3.3Q-3 4.6 .5 4.4M3 4L4 4', K + 'b7', 1.15);
    line(c, 'M-10 -2L-4 -4.3Q-1 -6 2 -4.4L5 -5', K + '8c', 0.78);
    line(c, 'M-11 7Q-2 12 7 8', A + '8d', 1.5);
    line(c, 'M-11 8Q-2 14 7 10', K + '63', 1.55);
    line(
      c,
      'M-20 ' +
        (corner + 2.3) +
        'L-21 ' +
        corner +
        'L-19 ' +
        (corner - 0.9) +
        'M17 ' +
        (corner2 - 1) +
        'L18 ' +
        (corner2 + 0.3),
      A + 'ba',
      1.22,
    );
    if (smile > 0) line(c, 'M-23 ' + (corner + 1) + 'L-21 ' + (corner + 4.5), K + '9a', 1.13);
    c.restore();
  }
  function facialHair(c, d) {
    const { h0, h1, h2, accessory: a, old } = d;
    const beard = a === 'beard',
      goatee = a === 'goatee';
    if (!beard && !goatee && a !== 'stubble') return;
    if (!goatee) {
      const whiskers =
        'M80 119Q87 130 91 142Q100 146 110 151Q123 171 134 172Q148 176 163 169L182 139L182 207L114 217L80 172Z';
      shape(c, whiskers, linear(c, 99, 145, 149, 184, h1 + '55', h0 + '60', h1 + '71'));
      for (let i = 1; i < 305; i++) {
        const x = 85 + hash(i * 24) * 95,
          y = 131 + hash(i * 17) * 63;
        const edge = x < 137 ? 134 + (x - 85) * 0.82 : 174 - (x - 137) * 0.64;
        if (y < edge) continue;
        const w = hash(i * 47) * 2.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + w * 0.54, y + 1.5 + w);
        c.lineWidth = 0.47 + hash(i * 13) * 0.65;
        c.strokeStyle = i % 3 === 0 ? h2 + 'a0' : h0 + '91';
        c.stroke();
      }
    }
    if (beard || goatee) {
      shape(
        c,
        'M123 164L136 174L143 172L147 176L151 172L162 169L165 165L168 175L158 193L141 199L126 192Z',
        linear(c, 128, 176, 170, 195, h2, h0, h1),
      );
      shape(
        c,
        'M120 164Q124 152 137 149L146 148L149 151L152 148Q163 150 168 162L164 167L159 158L150 156L146 157L139 155L128 159Z',
        linear(c, 130, 150, 163, 155, h2, h0, h1),
      );
      for (let i = 0; i < 45; i++) {
        const x = 127 + hash(i * 9) * 36,
          y = 173 + hash(i * 13) * 18;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (146 - x) * 0.21, y + 3 + hash(i * 3) * 7);
        c.lineWidth = 0.82;
        c.strokeStyle = i % 2 ? h2 + '9a' : h0 + '86';
        c.stroke();
      }
      line(c, 'M143 149Q128 151 123 160M141 151Q132 153 129 157M152 151L164 159', h2 + '9a', 0.9);
    }
  }
  function glasses(c, d) {
    if (d.accessory !== 'round' && d.accessory !== 'specs') return;
    const round = d.accessory === 'round';
    const rim = round ? '#5a4739' : '#16212b';
    const n = round
      ? 'M91 104C92 90 135 89 136 105C137 134 92 135 91 104Z'
      : 'M91 100Q109 94 135 99Q139 118 128 121Q116 125 99 120Q91 118 91 100Z';
    const f = round
      ? 'M153 104C157 91 190 90 190 104C190 130 152 134 153 104Z'
      : 'M154 100Q174 95 190 98Q193 116 183 119Q171 123 161 119Q153 116 154 100Z';
    line(c, 'M66 105L91 102M136 104Q144 97 154 104M188 102L193 100', rim, 3.1);
    line(c, 'M70 104L91 101M137 102Q144 98 153 102', '#bdcbc9', 0.82);
    for (const lens of [n, f]) {
      shape(c, lens, linear(c, 120, 96, 128, 122, '#b3eae648', '#6897ad15', '#82c4e221'), rim, round ? 1.68 : 2.37);
      clip(c, lens);
      shape(c, 'M103 94L117 94L87 122L77 122ZM171 91L180 90L150 119L145 119Z', '#bdecea35');
      c.restore();
    }
    line(c, 'M93 99L109 96M158 98L174 96', '#d5f1e5', 0.95);
    line(c, 'M95 106L96 112M156 105L157 111', '#d4f8ff91', 1.1);
  }
  function face(c, d) {
    const { jaw, old, f, kid, widthV, jawV, freckles } = d;
    const [K, L, M, S, A, B] = d.skin;
    const j = jaw * 2.45 + old * 3 + (jawV - 0.5) * 4 + kid * 1.6;
    const chin = 190 + (f ? -1 : 2) + jawV * 3.3;
    const facePath =
      'M71 117Q64 89 74 64C85 24 164 12 184 61Q191 71 188 90L186 106Q191 116 187 132L' +
      (180 + j * 0.47) +
      ' 155Q' +
      (178 + j * 0.44) +
      ' 165 ' +
      (167 + j * 0.47) +
      ' 178L' +
      (155 + j * 0.5) +
      ' ' +
      (chin - 2) +
      'Q145 ' +
      (chin + 4) +
      ' ' +
      (132 - j * 0.5) +
      ' ' +
      (chin - 1) +
      'L' +
      (103 - j) +
      ' ' +
      (174 + j * 0.72) +
      'Q' +
      (90 - j * 0.62) +
      ' ' +
      (166 + j * 0.82) +
      ' 85 146L75 136Z';
    shape(c, facePath, radial(c, 115, 79, 121, K, L, M, S), A, 1.5);
    clip(c, facePath);
    // 日光主光源和右侧舱内冷光。
    shape(
      c,
      'M78 62Q115 29 156 42L195 46L198 186L150 201L150 181L164 166L160 153L173 135L163 120L158 116L160 101L166 86L159 67Z',
      linear(c, 152, 118, 190, 122, M + '33', S + '98', A + 'ca'),
    );
    shape(c, 'M156 68L165 83L160 93L155 100L160 106L170 99L183 77L181 59Z', S + '33');
    shape(
      c,
      'M184 83L181 105L185 118L181 139L172 156L169 167L159 179L146 193L174 190L199 119L190 72Z',
      linear(c, 177, 99, 191, 106, '#48606d20', '#50808e8e', '#aad2ce97'),
    );
    shape(
      c,
      'M60 62L87 55L95 72L90 86L97 107L91 120L98 141L115 149L116 161L140 181L131 191L91 174L67 150Z',
      linear(c, 69, 142, 125, 135, A + 'd6', S + '9b', M + '00'),
    );
    shape(c, 'M82 130L91 149L107 164L123 180L141 191L135 204L78 168Z', S + '5e');
    shape(c, 'M92 141Q113 147 123 149L130 157L122 161L104 155Z', M + '74');
    // 额部、颧骨和下颌的结构高光。
    haze(c, 131, 70, 41, 38, K + 'a7');
    haze(c, 94, 80, 22, 39, M + 'ba');
    haze(c, 104, 123, 33, 26, B + '8c');
    haze(c, 171, 126, 24, 25, B + '80');
    haze(c, 116, 126, 22, 13, K + 'cf', -0.2);
    haze(c, 137, 155, 21, 13, L + 'b8');
    haze(c, 144, 178, 16, 9, K + '8e');
    shape(c, 'M93 117L109 122L127 119L114 127L98 125Z', K + '47');
    shape(c, 'M157 111L166 120L177 121L180 125L169 125L164 122Z', K + '41');
    shape(c, 'M101 96L119 82L138 89L145 96L130 90Z', K + '78');
    shape(c, 'M135 174Q142 173 150 175L154 180Q140 183 135 179Z', K + '44');
    if (d.age > 37) {
      const alpha = d.old;
      c.save();
      c.globalAlpha *= 0.3 + 0.68 * old;
      line(
        c,
        'M105 73Q123 71 136 75L146 74M111 66Q127 64 144 67L154 66M142 94L139 86M147 91L149 84',
        S + '90',
        0.6 + 0.48 * alpha,
      );
      line(c, 'M108 74Q123 72 136 76L142 75M114 67Q127 65 139 67M143 91L140 85', K + 'ac', 1);
      shape(c, 'M135 136Q127 144 123 146L114 159L113 167L117 158L125 150Z', S + '7e');
      line(
        c,
        'M134 140Q123 148 119 160L120 168M164 143Q169 149 169 158M126 164L127 171L132 177M164 165L162 175',
        S,
        1,
      );
      line(c, 'M132 143L125 151L121 159M165 147L168 155M128 167L130 173M163 166L161 172', K + 'aa', 1);
      if (d.age > 58)
        line(
          c,
          'M101 135L110 142M112 147L107 158M100 149L104 156M134 79L143 81M138 176L144 178M148 156L151 153',
          S + '92',
          0.82,
        );
      c.restore();
    }
    if (freckles) {
      for (let i = 0; i < 36; i++) {
        const x = 91 + hash(i * 5 + d.id) * 85,
          y = 117 + hash(i * 73) * 16;
        if (x > 135 && x < 157 && i % 3) continue;
        oval(c, x, y, 0.3 + hash(i * 27) * 0.66, 0.24 + hash(i * 17) * 0.49, S + '9c');
      }
    }
    eye(c, d, 113 + (d.eyes - 0.5) * 4, 106, false);
    eye(c, d, 169 + (d.eyes - 0.5) * 2, 105, true);
    nose(c, d);
    mouth(c, d);
    facialHair(c, d);
    // 阴影与发际线在两鬓衔接。
    shape(
      c,
      'M68 86Q68 51 118 36L172 44L194 65L190 89L177 66Q141 65 115 59L98 73L88 100L78 117L73 114Z',
      linear(c, 106, 45, 109, 82, A + 'af', S + '6a', A + '10'),
    );
    line(c, 'M181 66L187 81L184 104L188 120L184 139L179 150', '#9ad8d952', 1.75);
    c.restore();
    ear(c, d);
    glasses(c, d);
  }
  const haircuts = {
    knot: [
      'M63 103Q53 97 52 76C49 42 72 21 110 17Q149 9 171 28Q191 36 193 65Q191 79 187 83L182 68Q162 53 138 55L116 52Q101 53 95 63Q82 73 84 94L78 114L73 104Z',
      [
        'M56 88Q68 80 83 57Q102 28 131 22',
        'M56 70Q61 42 93 30Q116 18 138 20',
        'M72 102Q73 78 91 61Q113 43 135 41',
        'M59 80Q83 54 96 42Q122 22 145 25',
        'M128 23Q159 21 174 39Q186 51 188 68',
        'M137 32Q171 34 185 65',
        'M138 44Q161 44 178 60',
      ],
      'M91 61Q79 74 86 94L86 118Q83 130 88 135Q80 130 80 116L80 101L76 112L74 94Z',
      'M184 63Q193 84 186 98M121 49Q89 48 88 81V112Q88 123 91 128M111 53Q79 52 79 84Q78 101 74 104',
    ],
    quiff: [
      'M60 103L54 83L58 77L55 66Q58 36 76 26L84 23L79 18L105 13Q143 2 167 19L163 12Q184 20 190 42L196 39Q198 56 187 78L179 66Q177 51 164 46Q157 42 144 46L113 51L98 50Q86 53 83 70L83 91L77 114L72 104Z',
      [
        'M60 72Q68 43 79 39Q86 36 98 36',
        'M64 86Q69 62 86 52',
        'M69 99L76 67',
        'M80 35Q119 6 156 25Q173 32 182 48',
        'M89 39Q123 23 148 29Q164 31 175 43',
        'M94 45Q116 38 142 37L156 39',
        'M122 16Q146 13 165 26L179 33',
      ],
      'M93 44Q132 38 156 38Q135 51 105 55L116 50L99 55L87 65Z',
      'M81 28Q102 14 121 16M118 51Q128 48 149 44M179 35L190 54',
    ],
    fade: [
      'M60 104L54 88L56 62Q58 38 85 25Q113 9 153 20L149 15Q163 17 179 29Q191 37 190 59L187 75L179 58L169 50L144 52L109 51L90 58L82 73L80 98L76 113L72 105Z',
      [
        'M62 64Q65 45 88 36L113 27',
        'M76 48Q92 25 126 23',
        'M97 41Q115 23 156 27',
        'M103 46Q145 36 169 46',
        'M137 27Q167 23 181 42',
      ],
      'M63 69L58 81L62 101L69 103L76 110L82 79L89 56Z',
      'M76 57Q92 41 108 42M92 55Q100 47 118 48M146 21L163 28',
    ],
    bob: [
      'M55 149Q47 146 43 124Q36 90 53 49C61 26 91 10 121 18Q142 12 167 29Q191 42 194 80L194 111Q200 141 206 164Q188 154 185 117L185 89Q180 74 168 66Q147 51 138 43Q132 53 118 59Q101 65 90 80Q77 95 77 114L82 142L73 163Z',
      [
        'M51 124Q42 31 113 22Q123 20 126 23',
        'M64 149Q40 75 83 43Q97 28 124 27',
        'M59 129Q64 78 95 53Q109 43 129 34',
        'M68 134Q65 90 87 68Q106 52 122 47',
        'M139 25Q158 31 180 62Q188 80 189 106',
        'M148 40Q177 62 186 85',
        'M148 28Q173 27 187 59',
      ],
      'M97 68Q79 87 82 107Q86 134 82 164L79 186L75 170L65 150Q75 129 72 111L73 90Z',
      'M140 37Q129 24 107 30Q54 51 57 123M130 51Q90 61 86 97Q85 131 93 143M170 59Q195 87 190 138M77 100Q84 169 68 183',
    ],
    crew: [
      'M60 104L55 82Q53 43 83 29Q109 13 146 21L171 29L185 42L190 64L187 76L181 62L167 58L148 60L110 60L95 64L85 76L81 101L76 114L73 104Z',
      [
        'M63 71Q61 41 102 31',
        'M84 49Q116 19 145 32',
        'M105 48Q146 27 174 45',
        'M119 53Q146 41 173 53',
        'M68 88L77 67',
      ],
      'M63 66L57 83L61 101L72 103L76 110L85 72L91 64Z',
      'M89 59L100 54L108 55M112 58L138 56',
    ],
    fringe: [
      'M61 107Q49 97 48 73Q51 32 87 20Q107 11 124 16Q151 7 176 30Q192 46 196 75Q199 103 191 115L188 87L180 71L180 86L169 84L162 66L163 82L147 84L143 64L141 82L128 81L124 72L123 83L112 86L111 67L107 82L91 88L87 102L83 120L71 104Z',
      [
        'M55 81Q54 38 99 24',
        'M65 93Q70 38 111 25',
        'M81 83Q84 47 114 31',
        'M99 74Q101 35 121 26',
        'M126 28Q116 45 120 78',
        'M132 25Q135 48 134 75',
        'M143 21Q143 48 156 75',
        'M152 23Q172 43 173 76',
        'M169 30Q188 50 189 80',
      ],
      'M86 82Q86 123 79 135L82 148L71 152L60 129Q57 114 64 94Z',
      'M116 25Q100 46 103 87M128 28Q119 47 127 87M149 24L154 69L158 83M163 34Q175 54 178 83M90 76Q92 98 83 121',
    ],
    bald: [
      'M60 104Q50 77 65 54C85 22 105 18 137 21Q150 21 166 31L166 36Q140 29 124 39L113 47Q109 62 95 67L84 76L80 97L76 114L71 104Z',
      ['M59 79Q60 48 99 31', 'M73 61Q87 25 132 25', 'M64 91L71 67L96 45', 'M75 85Q78 67 103 51'],
      'M58 73L58 96L65 102L75 107L79 100L82 77Z',
      'M103 40Q120 24 147 27M90 65Q112 48 108 43',
    ],
    crop: [
      'M62 106L53 91L54 83L47 88L52 70L49 61L59 48L57 39L66 40L75 25L92 20L88 15L109 16Q134 5 157 22L162 16L175 30L184 31L192 51L197 50L194 70L188 83L178 65L167 58L177 77L157 64L150 56L148 68L124 58L103 63L102 55L85 77L80 103L78 115L70 104Z',
      [
        'M55 74Q63 39 96 28',
        'M62 84Q80 42 113 40',
        'M70 99Q73 74 90 61',
        'M85 37Q130 4 154 34',
        'M96 45Q126 18 157 39L173 52',
        'M112 52Q142 36 159 55L173 67',
        'M153 26Q181 37 187 69',
      ],
      'M99 52L91 74L81 92L81 116L71 103L74 87Z',
      'M72 65L96 47M115 56Q145 52 159 72M99 53L91 75M151 25Q185 31 191 53',
    ],
    wave: [
      'M62 104L50 94L55 86Q39 72 53 54Q47 36 72 32Q79 16 105 19Q119 6 144 19L141 11Q158 10 171 27Q190 25 194 49Q201 68 185 84L182 65L171 61L170 72L161 60L151 58Q149 79 133 82L139 69Q128 77 112 77L120 68L98 73L92 68L82 89L76 113L72 105Z',
      [
        'M53 71Q58 47 77 48Q80 28 99 26',
        'M61 86Q59 65 82 56L108 41',
        'M72 95L74 78L92 63',
        'M104 27Q127 5 159 31Q184 40 180 63',
        'M101 44Q132 14 155 40Q161 45 157 53',
        'M105 58Q127 43 135 37Q143 38 145 54Q147 65 140 73',
        'M108 68Q132 66 133 55',
      ],
      'M78 70Q111 51 119 35Q135 20 145 38Q120 38 120 63Q113 73 91 78L100 70L82 85Z',
      'M62 70Q57 46 78 40M91 66Q128 54 127 39M127 74Q153 65 147 42M94 75Q114 71 116 55M153 29Q183 40 189 67',
    ],
    plait: [
      'M60 110Q47 97 50 76Q52 44 77 31Q97 10 123 17Q144 12 164 30Q189 39 191 70L186 88L181 74L158 62L138 51L127 45L109 60L89 71L80 97L76 115L70 104Z',
      [
        'M55 74Q60 36 105 25L124 25',
        'M61 87Q75 55 109 42L126 32',
        'M67 98Q75 74 90 64L116 49',
        'M128 27Q140 41 168 46L183 62',
        'M136 23Q162 31 179 46',
      ],
      'M68 106Q71 83 86 76Q76 96 85 117L80 127L76 119L73 108Z',
      'M130 24Q108 54 87 55Q75 60 68 72M117 54Q91 66 87 81Q80 95 87 120M135 38Q148 57 177 62',
    ],
    side: [
      'M59 104L53 83L56 71Q52 38 89 28L110 19L149 18Q177 19 189 50L188 78L178 55L168 52L159 47Q142 55 111 57L95 61L84 72L81 98L76 114L71 105Z',
      [
        'M62 65Q62 41 88 37L106 35',
        'M61 84L67 66L86 54',
        'M69 98L73 77L84 65',
        'M75 46Q104 19 149 27L163 38',
        'M82 52Q127 24 155 41L146 45L107 46',
        'M159 30L178 44L185 62',
      ],
      'M90 52Q142 52 154 42L140 55L122 59L130 54L99 60L84 67Z',
      'M75 43L107 27L143 26M92 56Q126 55 143 47M142 49Q156 44 161 40',
    ],
    swept: [
      'M63 104Q49 98 51 80Q45 46 77 27Q107 9 130 18Q158 9 178 37Q195 48 190 89L182 75L179 59L166 51L158 44Q146 61 115 64L95 73L84 86L76 115L70 104Z',
      [
        'M54 78Q67 19 126 25L154 32',
        'M60 85Q80 33 127 31L151 38',
        'M60 73Q77 60 108 50L145 38',
        'M70 91Q79 71 107 61L127 51',
        'M155 29Q185 42 187 70',
      ],
      'M91 71Q79 89 81 120L76 112L71 104L75 91Z',
      'M77 65Q148 54 157 39M154 37Q155 59 189 71M97 72Q118 64 128 60Q82 72 87 105',
    ],
    pony: [
      'M61 106Q52 102 51 75Q49 48 78 28Q103 8 131 16Q178 10 191 57L185 90L178 69Q162 64 138 41Q120 62 99 72L90 80L80 98L76 114L72 105Z',
      [
        'M57 65Q73 20 129 21',
        'M54 78Q77 43 126 28',
        'M56 89Q89 50 124 44L135 37',
        'M72 96Q78 68 106 59',
        'M141 24Q144 42 178 61',
        'M145 24Q177 21 188 71',
      ],
      'M84 89Q81 105 88 120L85 134L83 126L76 105Z',
      'M135 29Q124 55 113 66L96 78M140 34Q144 57 170 64L177 75M86 84Q81 99 90 116Q95 128 89 139',
    ],
    puffs: [
      'M62 107Q48 94 51 68Q49 35 92 23Q139 5 175 32Q199 56 189 89L173 74L174 83L151 72L140 57L137 72L125 66L127 76L108 71L97 83L90 80L80 105L78 116L72 104Z',
      [
        'M58 79Q54 42 107 29',
        'M70 94Q69 59 110 37',
        'M89 79Q89 51 116 37',
        'M100 68Q115 39 134 31',
        'M119 67L130 44',
        'M137 28Q139 51 168 74',
        'M147 26Q178 39 184 73',
      ],
      'M82 95L83 135L78 141L80 125L72 112L71 97Z',
      'M144 27Q150 61 170 76M129 46L125 71M96 69Q83 73 82 96L86 122',
    ],
    baby: [
      'M65 106Q53 68 75 42Q113 3 168 32Q186 41 188 74L180 60L173 55L155 51L138 56L140 51L118 61L110 56L94 66L87 83L76 103Z',
      ['M61 78Q60 43 122 28', 'M75 71Q100 43 134 35', 'M101 56Q128 35 165 39'],
      'M72 101L64 93L62 76L78 79Z',
      'M105 48L141 29M85 62L108 47',
    ],
  };
  function rear(c, d) {
    const { h0, h1, h2, h3, hair } = d;
    const fill = radial(c, 73, 42, 112, h2, h1, h0);
    const bun = (x, y, k) => {
      c.save();
      c.translate(x, y);
      c.scale(k, k);
      shape(
        c,
        'M-22 11Q-37 -6 -22 -21Q-13 -35 0 -30Q20 -32 25 -14Q35 -2 26 16Q22 33 -1 29Q-18 30 -22 11Z',
        radial(c, -10, -14, 40, h2, h1, h0),
        h0,
        2,
      );
      line(
        c,
        'M-20 20Q-40 -24 -3 -26Q26 -27 16 10M-10 -25Q-22 -8 -1 6L14 15M-24 10Q-21 -22 3 -27M-18 18Q-12 4 19 -8',
        h2,
        2.1,
      );
      line(c, 'M-20 -12Q-18 -20 -12 -22M-23 4Q-21 -10 -9 -11M-5 -25Q4 -26 13 -20', h3 + '99', 1.4);
      line(c, 'M-20 24Q-36 15 -29 -9Q-32 -28 -11 -28Q8 -38 19 -21M-22 16Q-40 -14 -20 -22', h1, 1.2);
      c.restore();
    };
    if (hair === 'knot') {
      bun(65, 48, 1.06);
      shape(c, 'M40 57L48 65L67 70L59 78L43 69Z', '#8d6a37');
      line(c, 'M40 57L49 65L61 68', '#eebd70', 2);
    }
    if (hair === 'puffs') {
      bun(54, 73, 0.87);
      bun(184, 65, 0.72);
    }
    if (hair === 'plait') {
      for (let i = 0; i < 9; i++) {
        let x = 56 - i * 1.5 + sin(i * 1.1) * 5,
          y = 103 + i * 12;
        oval(
          c,
          x,
          y,
          14 - i * 0.65,
          20 - i * 0.68,
          linear(c, x - 14, y, x + 14, y, h2, h1, h0),
          i % 2 ? 0.32 : -0.55,
        );
        oval(c, x + 12, y + 3, 11 - i * 0.38, 15 - i * 0.55, h0, 0.46);
        oval(c, x + 7, y, 9 - i * 0.55, 12 - i * 0.46, h1, -0.4);
        oval(c, x - 3, y, 4, 10 - i * 0.34, h2 + 'a1', -0.58);
      }
      line(c, 'M39 192L58 194', '#e5b168', 5);
    }
    if (hair === 'pony') {
      shape(
        c,
        'M70 65Q43 41 32 68Q22 85 32 114Q48 149 25 184Q54 160 53 138Q63 164 52 180Q94 151 70 104Z',
        fill,
        h0,
        1.9,
      );
      line(c, 'M33 71Q22 97 42 126L43 154M55 77L68 136L57 154M41 70L44 99L52 117', h2, 2.4);
      line(c, 'M41 60L54 74', '#ddb579', 5);
    }
    if (hair === 'bob' || hair === 'fringe') {
      shape(
        c,
        'M55 56Q40 85 43 132Q45 150 39 166L48 163L45 180Q57 184 78 175L75 182L108 163L155 158L169 184L199 177L208 168L198 164L188 52Z',
        linear(c, 52, 56, 71, 182, h2, h1, h0),
        h0,
        2,
      );
      line(c, 'M60 102Q79 155 54 178M92 133Q76 157 80 170M185 117L194 165', h2, 1.3);
    }
    c.save();
    shape(
      c,
      'M64 106Q47 74 67 48Q83 15 132 21Q179 35 179 90L159 144L120 172L96 175L77 164L64 155L68 149L61 146Z',
      fill,
      h0,
      2.45,
    );
    line(c, 'M66 133L70 161M77 145L82 165M88 154L90 167', h2, 0.8);
    c.restore();
  }
  function hairFront(c, d) {
    const { h0, h1, h2, h3, hair } = d;
    const [mass, streak, lock, filaments] = haircuts[hair];
    c.save();
    c.translate(1, 4);
    shape(c, mass, d.skin[4] + '53');
    c.restore();
    const main = radial(c, 99, 24, 87, h2, h1, h0);
    shape(c, mass, main, h0, 1.5);
    clip(c, mass);
    haze(c, 85, 45, 60, 21, h3 + '43', -0.4);
    for (let i = 0; i < streak.length; i++) {
      let p = streak[i];
      c.save();
      c.translate(0, -4);
      line(c, p, h0 + '6f', 3.5);
      c.translate(-2, 1.7);
      line(c, p, h2 + '9e', 1.4);
      c.translate(2.3, 2);
      line(c, p, linear(c, 59, 35, 179, 51, h1, h3 + 'a1', h2, h2), 3.0);
      c.translate(1, -1.8);
      line(c, p, h1 + 'a8', 0.85);
      c.translate(0.5, 2.6);
      line(c, p, h3 + '65', 0.78);
      c.translate(-2, 2);
      line(c, p, h2 + 'aa', 1.36);
      c.translate(2, 2);
      line(c, p, h0 + 'a9', 0.75);
      c.restore();
    }
    if (d.grey > 0 || hair === 'crew' || hair === 'fade') {
      haze(c, 66, 81, 31, 35, '#a3aaaf' + Math.floor(33 + d.grey * 80).toString(16));
    }
    shape(
      c,
      'M54 88L44 65L53 24L116 9L167 12L194 34L195 62L189 56Q182 41 173 36Q160 22 119 20Q80 23 67 48L56 76Z',
      linear(c, 55, 48, 191, 64, '#d7e1d343', '#a4b7c116', '#cce3e830'),
    );
    haze(c, 180, 51, 27, 53, '#488da032', -0.57);
    c.restore();
    if (hair === 'fade' || hair === 'crew' || hair === 'bald' || hair === 'baby') {
      shape(c, lock, linear(c, 73, 64, 82, 103, h1 + '9b', h2 + '90'));
      clip(c, lock);
      for (let i = 0; i < 185; i++) {
        const x = 56 + hash(i + 23) * 38,
          y = 56 + hash(i * 161) * 51;
        oval(c, x, y, 0.4, 0.95, i % 3 ? h0 + 'af' : h3 + '71', 0.26);
      }
      c.restore();
    } else {
      shape(c, lock, linear(c, 77, 56, 92, 110, h1, h0, h1));
    }
    line(c, filaments, h1, 1.1);
    c.save();
    c.translate(-1.9, -1.4);
    line(c, filaments, h1 + 'bb', 0.56);
    c.restore();
    clip(c, mass);
    line(c, mass, linear(c, 57, 20, 166, 36, '#ffeac577', '#eee7c746', '#d0fcf28c'), 2);
    c.restore();
  }
  let grain = null;
  function texture(c) {
    if (!grain) {
      grain = canvas(380, 380);
      if (!grain) return;
      const g = grain.getContext('2d'),
        image = g.createImageData(380, 380),
        a = image.data;
      for (let i = 0; i < a.length; i += 4) {
        const n = hash(i + 21013);
        a[i] = a[i + 1] = a[i + 2] = n > 0.5 ? 235 : 25;
        a[i + 3] = Math.round(abs(n - 0.5) * 19);
      }
      g.putImageData(image, 0, 0);
    }
    c.drawImage(grain, 0, 0, 256, 256);
  }
  function paintBust(c, d) {
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.rect(0, 0, 256, 256);
    c.clip();
    if (d.turn < 0) {
      c.translate(256, 0);
      c.scale(-1, 1);
    }
    backdrop(c, d);
    const w = (d.f ? 1 : 1.012) + d.width * 0.028 + (d.widthV - 0.5) * 0.035 + 0.048 * d.kid;
    const h = (d.f ? 0.998 : 1.018) - d.kid * 0.084;
    function head() {
      c.translate(128, 139 + d.kid * 5);
      c.rotate(d.tilt);
      c.scale(w, h);
      c.translate(-128, -139);
    }
    c.save();
    head();
    rear(c, d);
    c.restore();
    bust(c, d);
    c.save();
    head();
    if (d.kid > 0.01) {
      c.translate(135, 106 + d.kid * 4);
      c.scale(1, 1 - 0.1 * d.kid);
      c.translate(-135, -106);
    }
    face(c, d);
    hairFront(c, d);
    c.restore();
    texture(c);
    c.restore();
  }
  const portraits = new Map();
  function portrait(c, p, x, y, size) {
    if (!c || !p || !(size > 0)) return;
    const d = profile(p),
      key = d.id + '-' + d.age + '-' + d.f + '-' + d.key;
    let cached = portraits.get(key);
    if (!cached) {
      const s = size > 300 ? 640 : 384;
      cached = canvas(s, s);
      if (cached) {
        const ctx = cached.getContext('2d');
        ctx.scale(s / 256, s / 256);
        paintBust(ctx, d);
        if (portraits.size >= 40) portraits.delete(portraits.keys().next().value);
        portraits.set(key, cached);
      }
    }
    c.save();
    if (cached) {
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(cached, x, y, size, size);
    } else {
      c.translate(x, y);
      c.scale(size / 256, size / 256);
      paintBust(c, d);
    }
    c.restore();
  }
  // 舱内人物以 200 像素为一个成年身高，局部关节是独立贴图。
  // 小腿、鞋底和前臂单独转动，使支撑脚固定在甲板上。
  const tiles = {
    head: [-30, -38, 52, 59],
    chest: [-26, -80, 57, 96],
    thigh: [-15, -13, 29, 72],
    shin: [-13, -11, 27, 67],
    boot: [-12, -14, 37, 26],
    sleeve: [-14, -13, 29, 57],
    arm: [-10, -8, 22, 46],
    palm: [-5, -4, 15, 19],
    fist: [-6, -5, 15, 17],
    point: [-5, -4, 14, 22],
    chair: [-17, -61, 58, 67],
    blanket: [-100, -35, 200, 47],
    baby: [-34, -52, 68, 62],
  };
  const atlases = new Map();
  function getAtlas(d, scale) {
    let hit = atlases.get(d.id);
    if (hit && hit.d === d) return mip(hit, scale);
    // 以四个绘图单位为边界，最小贴图中每个部件四周仍有一圈透明像素。
    const rows = [],
      R = 2;
    let width = 0,
      height = 0;
    for (const [name, [x, y, w, h]] of Object.entries(tiles)) {
      const cellW = 4 * Math.ceil(w / 4) + 8,
        cellH = 4 * Math.ceil(h / 4) + 8;
      let row = rows.find((r) => r.w + cellW <= 220 && r.h >= cellH);
      if (!row) {
        row = { w: 0, h: cellH, y: height, parts: [] };
        rows.push(row);
        height += row.h;
      }
      row.parts.push({ name, x, y, w, h, tx: row.w + 4, ty: row.y + 4 });
      row.w += cellW;
      width = max(width, row.w);
    }
    const sheet = canvas(Math.ceil(width * R), Math.ceil(height * R));
    if (!sheet) return null;
    const brush = sheet.getContext('2d');
    brush.lineCap = brush.lineJoin = 'round';
    const info = { d, sheet, resolution: R };
    for (const row of rows)
      for (const part of row.parts) {
        const { name, x, y, w, h, tx, ty } = part;
        brush.setTransform(R, 0, 0, R, (tx - x) * R, (ty - y) * R);
        brush.save();
        brush.beginPath();
        brush.rect(x, y, w, h);
        brush.clip();
        paintPiece(brush, d, name);
        brush.restore();
        info[name] = { sx: tx * R, sy: ty * R, sw: w * R, sh: h * R, x, y, w, h };
      }
    if (atlases.size >= 42) atlases.delete(atlases.keys().next().value);
    atlases.set(d.id, info);
    return mip(info, scale);
  }
  // 切换贴图层级，远景的细小缝线在采样前平滑，避免走动时闪烁。
  function mip(parent, scale) {
    if (scale > parent.resolution * 0.603 || parent.resolution <= 0.25) return parent;
    if (!parent.smaller) {
      const sheet = canvas(Math.ceil(parent.sheet.width / 2), Math.ceil(parent.sheet.height / 2));
      const brush = sheet.getContext('2d');
      brush.imageSmoothingEnabled = true;
      brush.imageSmoothingQuality = 'low';
      brush.drawImage(parent.sheet, 0, 0, parent.sheet.width * 0.5, parent.sheet.height * 0.5);
      const info = { sheet, d: parent.d, resolution: parent.resolution * 0.5 };
      for (const name of Object.keys(tiles)) {
        const { sx, sy, sw, sh, x, y, w, h } = parent[name];
        info[name] = { sx: sx * 0.5, sy: sy * 0.5, sw: sw * 0.5, sh: sh * 0.5, x, y, w, h };
      }
      parent.smaller = info;
    }
    return mip(parent.smaller, scale);
  }
  function part(c, atlas, name, x, y, angle = 0, sx = 1, sy = 1) {
    const piece = atlas[name];
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.drawImage(atlas.sheet, piece.sx, piece.sy, piece.sw, piece.sh, piece.x, piece.y, piece.w, piece.h);
    c.restore();
  }
  function personHead(c, d) {
    const [K, L, M, S, A, B] = d.skin,
      { h0, h1, h2, h3, hair } = d;
    // 后脑、发髻或辫子。
    if (hair === 'knot' || hair === 'puffs') {
      oval(c, -12, -22, 6.9, 6.5, radial(c, -15, -26, 9, h3, h2, h0));
      line(c, 'M-16 -17L-13 -19L-10 -23', '#d5a85f', 1.5);
    } else if (hair === 'pony' || hair === 'plait') {
      shape(
        c,
        'M-9 -24Q-21 -25 -21 -14L-18 -1L-22 10L-16 5L-14 8L-12 -4L-13 -18Z',
        linear(c, -22, -7, -12, -7, h2, h1, h0),
        h0,
        1,
      );
      line(c, 'M-15 -22L-18 -17M-19 4L-16 -1', h3, 1.2);
      line(c, 'M-14 -23L-16 -19', '#d6ad65', 2);
      if (hair === 'plait') line(c, 'M-19 -13L-16 -10M-19 -7L-15 -4M-18 -1L-15 2', h2, 2);
    }
    if (hair === 'bob' || hair === 'fringe') {
      shape(c, 'M-15 -18L-17 4L-12 3L-12 5L-1 3L2 -5L-3 -17Z', linear(c, -17, -16, -9, 2, h2, h1, h0), h0, 1);
      line(c, 'M-14 -14L-16 .2L-12 -2', h3, 0.95);
    }
    shape(c, 'M-8 -13L-8 2L-5 6L8 5L7 -10Z', linear(c, -8, -6, 7, -3, A, S, M), A, 1.1);
    const outline =
      'M-11 -17Q-9 -28 2 -28Q12 -28 14 -19L14 -14L17 -9L13.7 -8L13.2 -4L11.7 -1L7 .2L.5 -2.3L-5 -6L-10 -8Z';
    shape(c, outline, linear(c, -10, -6, 14, -16, A, S, M, L, K), '#251e20', 1.05);
    clip(c, outline);
    shape(c, 'M-4 -10L2 -6L8 -5L15 -9L14 -1L7 1L-4 -4Z', linear(c, 0, -5, 12, 1, S, M, L));
    shape(c, 'M2 -21L8 -23L14 -20L15 -18L8 -19L1 -16Z', L);
    line(c, 'M8 -14L11.5 -14.6', A, 1.45);
    line(c, 'M5 -16L10 -17L12 -16', h0, 1.35);
    line(c, 'M11 -14L12 -14', h0, 1.56);
    line(c, 'M7 -14.6L8.2 -14.6', '#f6d9bf', 1.2);
    line(c, 'M14 -12L16 -9', K, 1.35);
    line(c, 'M9 -5.6L13 -5.3', A, 1.06);
    line(c, 'M11 -7.6L12 -8.2', S, 0.85);
    line(c, 'M4 -11L9 -11.5', K, 1.25);
    line(c, 'M12 -2.6L9 -1.2', K, 1);
    if (['goatee', 'stubble', 'beard'].includes(d.accessory)) {
      shape(c, 'M-4 -10L0 -9L2 -5L9 -2.5L14 -4L13 .4L5 2L-3 -4Z', h1 + 'ce');
      if (d.accessory !== 'stubble') line(c, 'M7 -6L10 -6.9L14 -6', h1, 1.75);
    }
    if (d.old > 0.3) line(c, 'M6 -12.5L9 -12M6 -18.4L11 -19M8 -8L6 -5', S + 'c0', 0.75);
    c.restore();
    let hairPath = 'M-8 -5L-13 -9Q-17 -19 -12 -25Q-5 -34 8 -30Q14 -29 16 -20L12 -22L5 -22L.5 -18L-1 -10L-3 -11Z';
    if (hair === 'fringe' || hair === 'puffs')
      hairPath =
        'M-8 -5L-14 -7Q-17 -24 -9 -28Q-3 -34 10 -29L15 -26L16 -18L12 -18L11 -21L11 -17L5 -18L4 -20L0 -12L-2 -6L-5 -10Z';
    if (hair === 'bob')
      hairPath = 'M-7 1L-14 4Q-18 -16 -12 -24Q-5 -34 7 -30Q15 -28 15 -19L11 -22L5 -25Q3 -19 -1 -14Q-2 -3 -5 1Z';
    if (hair === 'crew' || hair === 'fade')
      hairPath = 'M-8 -5L-13 -9L-13 -19Q-12 -27 -5 -29L7 -29L12 -27L15 -22L6 -22L1 -19L-1 -11L-4 -10Z';
    if (hair === 'bald' || hair === 'baby')
      hairPath = 'M-8 -5L-13 -10L-13 -19Q-12 -26 -3 -29L6 -28L0 -25L-3 -19L-4 -11Z';
    if (hair === 'side' || hair === 'quiff')
      hairPath = 'M-9 -5L-14 -11Q-17 -23 -7 -29L10 -33L8 -31L14 -31L16 -27L14 -20L11 -23L1 -20L-1 -15L-2 -10Z';
    if (hair === 'crop' || hair === 'wave')
      hairPath =
        'M-9 -5L-15 -11L-13 -14L-16 -16Q-17 -28 -9 -27L-10 -31L-6 -30L3 -33L6 -31Q11 -34 14 -28L17 -27L15 -17L10 -22L9 -19L7 -22L3 -19L1 -12L-2 -9Z';
    shape(c, hairPath, linear(c, -15, -29, 0, -11, h3, h2, h1, h0), '#0a0f17', 1.3);
    clip(c, hairPath);
    line(c, 'M-14 -10Q-14 -27 -2 -28L10 -29L15 -24M-11 -15Q-7 -23 2 -24L11 -25', h2, 1.25);
    line(c, 'M-16 -11L-16 -23Q-11 -34 1 -32L16 -32', h3, 5);
    line(c, 'M-12 -21Q-9 -27 -3 -27L4 -28', h3, 0.85);
    c.restore();
    if (hair !== 'bob') {
      oval(c, -4, -10.8, 3.35, 4.54, linear(c, -7, -13, -3, -7, K, M, S), -0.39);
      line(c, 'M-5 -10.7L-4 -12L-3 -10.5', A, 0.96);
      if (d.accessory === 'stud' || d.accessory === 'cuff') oval(c, -3.5, -7.7, 1.35, 1.49, '#ffce7a');
    }
    if (['specs', 'round'].includes(d.accessory)) {
      line(c, 'M-4 -13L4 -15L15 -15.6L14.5 -11.8Q9 -9.6 6 -11.7L5.5 -14.5', '#151e25', 1.36);
      line(c, 'M7 -14L11 -14.3', '#a3d5dd', 1.05);
    }
    line(c, 'M-13 -14L-13 -19M10 -27L13 -24', '#e7f3ef83', 1.18);
  }
  function upperBody(c, d) {
    const [u, L, S, a, t] = d.cloth;
    const seam = '#15212b',
      edge = '#0a121c';
    const jacket =
      'M-16 -50Q-18 -63 -10 -69L-2 -72L11 -69L19 -62L21 -47L18 -34L16 -23L18 -17L16 -13L17 -8L14 -2L-8 1L-17 -4L-16 -13L-18 -17L-16 -25L-17 -42Z';
    shape(c, jacket, linear(c, -17, -28, 20, -34, S, u, L, u, S), edge, 1.95);
    clip(c, jacket);
    shape(c, 'M-15 -62L-5 -52L2 -54L3 -30L-9 -14L-21 -12Z', S + 'b9');
    shape(c, 'M-16 -64L0 -64L19 -59L19 -52L1 -53L-12 -47Z', linear(c, -7, -66, 3, -49, t, L, u));
    shape(c, 'M5 -59L12 -61L18 -56L20 -46L17 -45L13 -48L6 -46Z', L + 'd0');
    shape(c, 'M9 -45L19 -44L18 -36L11 -27L7 -36Z', u);
    line(c, 'M17 -53L17 -42L13 -33L13 -14L15 -8', seam, 1.6);
    line(c, 'M18 -50L18 -41L14 -33L14 -14', t + '99', 0.95);
    shape(c, 'M-19 -32L-8 -25L7 -28L-3 -22L-11 -21L4 -18L-17 -15Z', S + 'ab');
    line(c, 'M8 -24L3 -20L11 -18M-10 -19L-3 -15', L, 1);
    line(c, 'M20 -46L20 -39L16 -25', t, 1.5);
    line(c, 'M-7 -46L8 -50L13 -48', seam, 1.5);
    shape(c, 'M-2 -52L9 -55L12 -51L11 -45L-1 -44Z', seam, '#172331', 1.1);
    shape(c, 'M0 -51L8 -53L10 -51L1 -49Z', a);
    line(c, 'M2 -46L7 -47', '#cfdddb', 1.3);
    shape(c, 'M6 -39L12 -41L12 -31L5 -29Z', S + '98');
    line(c, 'M5 -36L12 -38M4 -26L7 -24', L, 0.88);
    c.restore();
    shape(c, 'M-16 -6L9 -7L16 -6L17 3L12 11L-11 11L-17 7Z', linear(c, -8, -8, 11, 4, S, u, S), edge, 1.45);
    shape(
      c,
      'M-16 -69L-11 -74L3 -72L10 -69L11 -64L16 -65L17 -56L6 -59L-7 -64L-14 -61Z',
      linear(c, -14, -66, 13, -64, L, S, seam),
      edge,
      1.38,
    );
    line(c, 'M-11 -72L1 -70L7 -67L9 -64', t, 2.5);
    line(c, 'M8 -63L13 -61', a, 2.05);
    // 腰带、搭扣及单侧工具袋。
    shape(
      c,
      'M-18 -14L-2 -12L18 -14L17 -5L-5 -3L-18 -6Z',
      linear(c, -11, -13, -11, -3, seam, '#283541', edge),
      edge,
      1.4,
    );
    line(c, 'M-12 -13L-3 -12L15 -13', '#677478', 1.35);
    shape(c, 'M10 -13L17 -14L18 -7L11 -5Z', '#70838a', edge, 0.9);
    line(c, 'M13 -11L16 -11', a, 1.8);
    shape(c, 'M-19 -14L-7 -13L-5 -10L-5 0L-17 2L-19 -1Z', linear(c, -16, -14, -14, 1, L, u, S), edge, 1.4);
    line(c, 'M-18 -9L-11 -8L-7 -10', seam, 1.9);
    line(c, 'M-16 -7L-14 -7', a, 1.75);
    line(c, 'M-16 -12L-8 -12', t, 1.14);
    line(c, 'M-2 -11L-2 -4M6 -11L6 -5', '#88989c', 1.3);
    if (d.key === 'med') {
      shape(c, 'M3 -60H7V-56H11V-52H7V-48H3V-52H-1V-56H3Z', '#f05e51');
    }
  }
  function lowerBody(c, d, name) {
    const [u, L, S, a, t] = d.cloth,
      edge = '#101921';
    if (name === 'thigh') {
      const thigh = 'M-10 1Q-9 -8 -2 -9L7 -7L10 -2L10 15L9 24L7 29L8 34L6 44L-6 48L-9 41L-7 36L-10 30L-10 20L-12 10Z';
      shape(c, thigh, linear(c, -11, 17, 10, 15, S, u, u, L, u), edge, 1.7);
      clip(c, thigh);
      shape(c, 'M-11 -4L7 -5L3 3L-3 6L-12 5Z', S + 'ac');
      shape(c, 'M-12 2L-7 4L-4 26L-5 34L-8 31Z', S);
      line(c, 'M6 -1L8 14L7 30', L, 1.25);
      shape(c, 'M-10 13L2 10L5 15L5 26L-5 29L-9 26Z', linear(c, -11, 12, 5, 29, u, L, S), S, 1.45);
      line(c, 'M-8 18L-2 19L4 17', edge, 1.33);
      line(c, 'M-7 14L2 13', t, 1.11);
      line(c, 'M-5 21L-3 21', a, 1.72);
      line(c, 'M-5 32L0 35L6 33M-4 39L4 37', S, 2.1);
      line(c, 'M-6 36L3 35', L, 1.1);
      line(c, 'M-9 14L-9 23', t + 'c8', 1.06);
      c.restore();
    } else if (name === 'shin') {
      const shin = 'M-6 -3L1 -6L7 -2L8 9L7 16L6 30L7 38L4 44L-6 44L-8 34L-7 29L-9 19L-10 8Z';
      shape(c, shin, linear(c, -10, 24, 7, 22, S, u, L, u, S), edge, 1.78);
      clip(c, shin);
      line(c, 'M-4 3L-5 14L-2 29', S, 2);
      line(c, 'M-8 10L-8 16L-5 30', L, 1.4);
      line(c, 'M5 11L5 18L3 29', t, 1.05);
      line(c, 'M-7 24L6 26', S, 4.3);
      line(c, 'M-7 23L6 25', t, 2.24);
      line(c, 'M-7 30L3 33M-3 27L5 30', S, 1.8);
      c.restore();
      shape(c, 'M-3 -5L5 -7L10 -4L10 5L5 11L-3 8L-6 2Z', linear(c, -5, -4, 10, 9, u, S, edge), edge, 1.3);
      shape(c, 'M2 -4L8 -3L8 4L3 7L-1 5L-1 -1Z', linear(c, 1, -3, 5, 7, '#6e7a7e', '#26323a'));
      line(c, 'M3 -2L7 -1', t, 1.1);
    } else {
      shape(
        c,
        'M-8 -9L6 -8L8 -3L11 0L18 2L21 5L20 9L-8 9L-10 5L-9 1Z',
        linear(c, 1, -9, 2, 10, '#687074', '#31414b', '#222f3a', '#101922'),
        edge,
        1.75,
      );
      shape(c, 'M-7 -4L7 -3L13 2L9 5L-3 4Z', '#1b252f');
      line(c, 'M-7 -8L4 -7L7 -6', t, 1.8);
      line(c, 'M11 2L17 3L20 5', '#a6b2ad', 1.5);
      line(c, 'M-6 6L14 7L19 6', '#8d9c9e', 1.6);
      line(c, 'M-8 9L-2 9M3 9L17 9', '#0c1218', 1.7);
      line(c, 'M0 -3L6 -2M3 0L9 1', '#87929a', 1.02);
      shape(c, 'M-8 -2L-4 -2L-4 3L-8 3Z', a);
    }
  }
  function armPieces(c, d, name) {
    const [u, L, S, a, t] = d.cloth,
      [K, l, m, s, A] = d.skin,
      edge = '#0f1b26';
    if (name === 'sleeve') {
      const sleeve = 'M-10 -1Q-10 -9 -4 -10Q4 -13 9 -5L11 4L8 19L8 24L6 32L2 38L-6 36L-9 30L-8 25L-10 19L-11 11Z';
      shape(c, sleeve, linear(c, -11, 10, 9, 15, S, u, L, u, S), edge, 1.67);
      clip(c, sleeve);
      shape(c, 'M-12 0L-7 -12L9 -10L13 4L2 0L-7 3L-11 7Z', linear(c, -6, -9, 3, 6, '#fffce8', t, L, u));
      line(c, 'M-10 3L-5 0L2 -1L10 3', S, 1.5);
      line(c, 'M-8 -3L-5 -7L2 -8', '#fff9d9', 1.7);
      line(c, 'M-8 20L-4 23L5 20L9 22', S, 3.25);
      line(c, 'M-8 19L-4 22L6 20L8 22', t, 1.85);
      line(c, 'M-5 27L2 29L7 26M-10 30L-4 32', S, 1.8);
      line(c, 'M-3 24L3 23M-4 29L0 30', L, 1.1);
      line(c, 'M8 5L7 18', t + 'b0', 1.25);
      c.restore();
      // 航行徽章。
      shape(c, 'M-8 7L-4 4L4 4L7 10L4 17L-3 18L-8 14Z', '#152939', S, 1.2);
      if (d.key === 'med') {
        shape(c, 'M-3 5H2V9H5V13H2V17H-3V13H-6V9H-3Z', a);
      } else {
        c.save();
        c.translate(-0.8, 11);
        c.rotate(-0.52);
        c.beginPath();
        c.ellipse(0, 0, 5.6, 2.5, 0, 0, TAU);
        c.strokeStyle = '#eff6e7';
        c.lineWidth = 1.12;
        c.stroke();
        oval(c, 0, 0, 2.05, 2.05, a);
        oval(c, 1.4, -4.5, 0.85, 0.9, '#ffedd3');
        c.restore();
      }
    } else if (name === 'arm') {
      shape(
        c,
        'M-7 -2Q0 -7 6 -3L8 4L7 18L6 29L-5 29L-7 18L-8 8Z',
        linear(c, -8, 10, 8, 10, S, u, L, u, S),
        edge,
        1.52,
      );
      shape(c, 'M-8 0L-2 0L1 8L-4 13L-8 10Z', S);
      line(c, 'M-3 5L3 8L6 7M-5 13L4 16', S, 1.2);
      line(c, 'M-3 11L4 13M5 3L6 12', L, 1.38);
      shape(c, 'M-7 17L7 17L7 28L5 30H-5L-7 26Z', linear(c, -7, 21, 6, 21, edge, '#46555f', edge), edge, 1.14);
      line(c, 'M-6 20L6 20', t, 2.1);
      line(c, 'M-5 24L4 24', a, 1.86);
      line(c, 'M-3 28L4 28', '#6d7d86', 1.06);
    } else if (name === 'fist') {
      shape(c, 'M-4 -2L4 -2L7 .5L7 6L4 9L-2 8L-4 4Z', linear(c, -4, 2, 6, 6, s, m, l, m), A, 1.1);
      line(c, 'M4 -1L1 1L-1 5L3 4L6 3', A, 1.42);
      line(c, 'M5 -.5L2 2.5', K, 1.56);
      line(c, 'M1 7L5 6', s, 1);
    } else {
      const p =
        name === 'point'
          ? 'M-4 -2L3 -2L5 3L6 7L4 8L3 16L1 16L.5 10L-3 8L-4 4Z'
          : 'M-4 -2L3 -2L6 1L7 6L5.5 7L4.2 4L4 9L6 11L4.5 13L.5 12L-3 9L-4 4Z';
      shape(c, p, linear(c, -4, 0, 5, 4, s, m, l, K), A, 1.03);
      line(c, 'M3 3L4 7M-1 6L0 9L2 11', s, 1.08);
      line(c, 'M3 0L5 3', K, 1.35);
    }
  }
  function foldSeat(c, d) {
    const [u, L, S, a, t] = d.cloth;
    shape(
      c,
      'M-12 -59L-5 -60L0 -55L3 -33L30 -31L32 -26L30 -21L15 -21L14 -8L24 -4L24 -1L-7 -1L-7 -5L5 -10L5 -22L-7 -25L-12 -32Z',
      linear(c, -8, -29, 31, -29, '#5f6770', '#223541', '#435662', '#172631'),
      '#0c1720',
      1.4,
    );
    shape(
      c,
      'M-9 -55Q-7 -59 -3 -57L2 -31L-5 -27L-8 -29Z',
      linear(c, -9, -46, 0, -46, '#82523b', '#b97547', '#d7935e'),
    );
    shape(
      c,
      'M-5 -36L29 -35Q34 -35 34 -30L31 -28L-6 -29Z',
      linear(c, 0, -36, 0, -29, '#d5b391', '#b78a6b', '#774b40'),
    );
    line(c, 'M-10 -54L-10 -31L-6 -27M-4 -25L28 -24M8 -19L8 -11M-5 -4L21 -3', '#a8b3ae', 1.66);
    oval(c, 10, -26, 3.7, 3.4, '#18262f');
    oval(c, 10, -26, 1.9, 1.6, '#9eb3b3');
  }
  function bedding(c, d) {
    const [u, L, S, a, t] = d.cloth;
    // 被褥的下缘与床面相切，用身体起伏表现呼吸。
    const fill = linear(c, 25, -29, 26, 1, blend(L, '#d3d8c7', 0.27), u, S);
    const blanket =
      'M-48 -27Q-32 -34 -10 -28L19 -25L34 -27L42 -22L71 -20L84 -23L93 -19L95 -10L91 -1Q47 2 1 0L-51 0L-54 -6Z';
    shape(c, blanket, fill, '#152632', 1.64);
    clip(c, blanket);
    shape(c, 'M-58 -29Q-29 -39 -18 -23L-23 -14L-25 -3L-27 2L-42 2L-44 -12Z', S + '89');
    shape(c, 'M-53 -33L-37 -32L-38 -23L-43 -13L-40 -4L-42 3L-55 2Z', linear(c, -46, -31, -48, 0, t, L, u));
    line(c, 'M-45 -27L-49 -12L-46 -3', t, 1.5);
    line(
      c,
      'M-22 -15L-13 -21L-5 -19M0 -3L7 -14L19 -18M43 -20L51 -13L71 -15L81 -19M42 -10L58 -7L77 -12',
      S + 'cd',
      2.5,
    );
    line(c, 'M-24 -17L-13 -23L-6 -21M5 -12L17 -17M43 -19L51 -15L71 -17M60 -9L77 -14', L + 'c4', 1.85);
    line(c, 'M-38 -28L-22 -30L-2 -27L20 -24L32 -26L42 -21L71 -19L83 -21L91 -18', t + 'ae', 2.3);
    line(c, 'M-48 -4L35 -3L89 -5', u, 1.65);
    c.restore();
  }
  function infant(c, d) {
    shape(
      c,
      'M-27 0L-28 -21Q-26 -31 -15 -31L14 -31Q29 -30 30 -16L28 0Z',
      linear(c, 0, -31, 0, 0, '#f3e1bc', '#dec09f', '#50606b'),
      '#23343c',
      1.75,
    );
    shape(c, 'M-25 -19Q1 -28 26 -19L22 -5L-24 -5Z', linear(c, 0, -23, 0, -4, d.cloth[1], d.cloth[0], d.cloth[2]));
    line(c, 'M-26 -18L-15 -21L16 -21L26 -18', '#fae5c6', 2.35);
  }
  function paintPiece(c, d, name) {
    if (name === 'head') personHead(c, d);
    else if (name === 'chest') upperBody(c, d);
    else if (name === 'chair') foldSeat(c, d);
    else if (name === 'blanket') bedding(c, d);
    else if (name === 'baby') infant(c, d);
    else if (name === 'thigh' || name === 'shin' || name === 'boot') lowerBody(c, d, name);
    else armPieces(c, d, name);
  }
  function goal(x, y, a) {
    return { x, y, a };
  }
  function from(origin, x, y, angle) {
    return goal(origin.x + x * cos(angle) - y * sin(angle), origin.y + x * sin(angle) + y * cos(angle));
  }
  function joint(start, end, lenA, lenB, side) {
    const x = end.x - start.x,
      y = end.y - start.y;
    const dist = max(0.1, Math.hypot(x, y));
    const along = (lenA * lenA - lenB * lenB + dist * dist) / (2 * dist);
    const perp = side * sqrt(max(0, lenA * lenA - along * along));
    return goal(start.x + (x * along + y * perp) / dist, start.y + (y * along - x * perp) / dist);
  }
  function limb(c, atlas, tile, a, b, w, base) {
    const x = b.x - a.x,
      y = b.y - a.y;
    part(c, atlas, tile, a.x, a.y, Math.atan2(-x, y), w, Math.hypot(x, y) / base);
  }
  function leg(c, atlas, seat, hip, foot, w, v, far) {
    const knee = joint(hip, foot, 45 * v, 43 * v, 1);
    if (far) {
      c.save();
      c.globalAlpha *= 0.94;
    }
    limb(c, atlas, 'thigh', hip, knee, w, 45);
    limb(c, atlas, 'shin', knee, foot, w, 43);
    part(c, atlas, 'boot', foot.x, foot.y, foot.a, w * 0.94, v);
    if (far) c.restore();
  }
  function hand(c, atlas, start, end, w, v, kind) {
    const elbow = joint(start, end, 31.5 * v, 28.5 * v, -1);
    limb(c, atlas, 'sleeve', start, elbow, w, 32);
    limb(c, atlas, 'arm', elbow, end, w, 28.5);
    const grip = end.a === undefined ? Math.atan2(elbow.x - end.x, end.y - elbow.y) : end.a;
    part(c, atlas, kind || 'palm', end.x, end.y, grip, w, w);
  }
  function prop(c, d, pose, u, v, far, t) {
    c.save();
    const [body, light, dark, accent, trim] = d.cloth;
    if ((pose === 'read' || pose === 'work') && far) {
      c.translate(u.x + 8, u.y + 1);
      c.rotate(pose === 'work' ? 0.28 : 0.36);
      shape(
        c,
        'M-4 6L-4 -20L0 -24L20 -25L22 -21L22 4L18 8L-1 9Z',
        linear(c, 0, -20, 15, 8, '#a2b4be', '#314353', '#1c2a34'),
        '#0d1620',
        1.9,
      );
      shape(c, 'M-1 3L-1 -20L18 -21L18 2Z', linear(c, 0, -18, 15, 3, '#8be8dd', '#35818f', '#0b354e'));
      line(c, 'M1 -16L14 -17M1 -12L7 -13M1 -9L12 -10M3 -5L8 -6', '#cff8e6', 1.2);
      line(c, 'M-3 -18L-3 2', '#97efff', 1.7);
      oval(c, 10, 5, 1.1, 1.1, accent);
      if (pose === 'work') {
        const y = -15 + sin(t * 3) * 5;
        c.fillStyle = '#d5fbff';
        c.fillRect(3, y, 11, 1.7);
      }
    } else if (pose === 'eat') {
      if (far) {
        c.translate(v.x + 5, v.y - 5);
        shape(
          c,
          'M-12 -6H15Q14 5 8 7H-4Q-10 3 -12 -6Z',
          linear(c, 1, -5, 0, 8, '#e8ebdb', '#99a7a3', '#46575e'),
          '#17242c',
          1.48,
        );
        oval(c, 1.5, -6, 13.6, 3.5, '#efe8d5');
        oval(c, 1.8, -6.5, 10.8, 2.4, '#b98748');
        oval(c, 4.5, -7.2, 3.6, 1.2, '#769859');
      } else {
        c.translate(u.x + 4, u.y);
        c.rotate(0.27 + sin(t * 2.5) * 0.06);
        line(c, 'M-15 0L8 2', '#17262c', 2.9);
        line(c, 'M-15 0L9 2', '#d1d3ba', 1.48);
        oval(c, -15, 0, 4, 1.8, '#dbbc88');
      }
    } else if (pose === 'repair' && far) {
      c.translate(u.x + 5, u.y + 1);
      c.rotate(-0.17 + sin(t * 3.42) * 0.19);
      shape(
        c,
        'M-1 -10L-1 -4H4V7H-2L-6 -3L-13 -4L-13 -13L-10 -15L10 -15L15 -12L15 -6L9 -4L-1 -4Z',
        linear(c, 0, -15, 0, 7, '#f6cf71', '#cd7b30', '#333a3f', '#1e2a36'),
        '#101a22',
        1.3,
      );
      line(c, 'M-10 -11L7 -11', '#ffe5ae', 1.7);
      line(c, 'M15 -10H27', '#b9c4bd', 2.4);
      line(c, 'M3 -15L8 -15', '#aaffeb', 1.8);
      if (sin(t * 6.84) > 0.46) {
        haze(c, 27, -10, 11, 11, '#ffd4729b');
        for (let i = 0; i < 4; i++) {
          const a = t * 9 + i * 3.7,
            r = 3 + (sin(t * 17 + i * 11) + 1) * 4;
          c.beginPath();
          c.moveTo(27 + cos(a) * r, -10 + sin(a) * r);
          c.lineTo(27 + cos(a) * (r + 4), -10 + sin(a) * (r + 4));
          c.strokeStyle = '#fff2a8';
          c.lineWidth = 1.55;
          c.stroke();
        }
      }
    } else if (pose === 'tend' && far) {
      c.translate(v.x + 4, v.y - 1);
      c.rotate(sin(t * 2.38) * 0.11);
      shape(c, 'M-8 -6H9L6 8H-5Z', linear(c, -7, -4, 8, 5, '#efd6a4', '#b57850', '#644b41'), '#142221', 1.5);
      oval(c, 0.4, -6, 9.2, 2.7, '#473829');
      line(c, 'M0 -6L1 -22M1 -11L-6 -17M1 -17L6 -21', '#c8d984', 1.68);
      oval(c, -6, -17, 6, 3.25, '#83b755', 0.39);
      oval(c, 6, -22, 6.3, 3.48, '#96c457', -0.65);
      oval(c, -2.4, -24, 5.8, 3.24, '#b4d572', 1.2);
    } else if (pose === 'exercise' && far) {
      for (const j of [u, v]) {
        c.save();
        c.translate(j.x + 3, j.y - 2);
        c.rotate(j.a || 0);
        line(c, 'M-10 5H10', '#b2bdb9', 3.6);
        for (let i of [-1, 1]) {
          oval(c, i * 10, 5, 3.9, 8, '#18252c');
          oval(c, i * 10 - 1, 4, 2.35, 6, '#647984');
        }
        c.restore();
      }
    }
    c.restore();
  }
  function shadow(c, x, y, w, h) {
    haze(c, x, y, w, h, '#020710d2');
    haze(c, x, y, w * 0.62, h * 0.78, '#030611af');
  }
  function draw(c, p, x, y, height, pose = 'stand', dir = 1, t = 0, phase = 0) {
    if (!p || !c || !(height > 0)) return;
    // 以显示设备上的实际像素选层，兼容高清屏和场景缩放。
    const d = profile(p),
      matrix = c.getTransform(),
      deviceHeight = height * d.scale * Math.hypot(matrix.a, matrix.b);
    const atlas = getAtlas(d, deviceHeight / 200);
    if (!atlas) return;
    const k = (d.scale * height) / 200;
    c.save();
    c.translate(x, y);
    c.scale(dir < 0 ? -k : k, k);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'low';
    c.lineCap = c.lineJoin = 'round';
    const { kid, old, build, f } = d;
    const w = (f ? 0.955 : 1.035) + build * 0.053 + 0.15 * kid;
    const v = 1 - 0.115 * kid,
      upper = 1 - 0.06 * kid,
      head = 1 + 0.52 * kid,
      arms = 1 - 0.045 * kid;
    const tt = t * d.speed + d.seed * TAU;
    const breath = sin(tt * 1.83) * 0.5 + 0.5;
    const step = sin(phase),
      stride = cos(phase);
    if (pose === 'sleep' || d.age < 1) {
      if (d.age < 1) {
        c.scale(2.58, 2.58);
        shadow(c, 0, 0, 36, 5);
        part(c, atlas, 'head', -8, -10, -0.36, 1.08, 1.08);
        part(c, atlas, 'baby', 0, 0, 0, 1, 1 + breath * 0.02);
        c.restore();
        return;
      }
      c.save();
      c.scale(0.95, 1);
      shadow(c, 0, 0, 102, 5);
      part(c, atlas, 'head', -58, -16, -1.31, 0.99 + 0.1 * kid, 0.99 + 0.1 * kid);
      part(c, atlas, 'blanket', 0, 0, 0, 1, 1 + breath * 0.031);
      c.restore();
      c.restore();
      return;
    }
    const walk = pose === 'walk';
    const seat = ['sit', 'read', 'eat'].includes(pose);
    const low = pose === 'repair';
    const exercise = pose === 'exercise';
    let hipY = -97.35,
      lean = 0.022 + old * 0.08,
      headTilt = 0.02 + sin(tt * 0.94) * 0.035,
      shift = 0;
    let near = goal(-10, -9.9),
      far = goal(10, -9.9);
    let wrist,
      other,
      grip = '',
      gripFar = '';
    let poseWiggle = sin(tt * 2.43),
      inhale = breath * 0.019;
    if (walk) {
      hipY = -92 + 2.5 * cos(phase * 2);
      lean = 0.081 + 0.036 * sin(phase) + 0.036 * old;
      headTilt = -0.025 + 0.034 * cos(phase * 2);
      function foot(z) {
        const a = cos(z),
          b = sin(z),
          back = max(0, -b),
          swing = 31 * a - 4.8 * back;
        const theta = back * (0.48 - 0.5 * a) - 0.18 * max(0, (a - 0.74) / 0.26);
        return goal(swing, -9.6 - 15.5 * back * back - max(0, theta) * 14 + min(0, theta) * 7, theta);
      }
      near = foot(phase);
      far = foot(phase + PI);
    } else if (seat) {
      hipY = -46;
      lean = 0.053 + 0.043 * old;
      near = goal(41, -9.8);
      far = goal(54, -10.25);
      if (pose === 'read' || pose === 'eat') {
        lean += 0.108;
        headTilt = 0.19 + 0.036 * poseWiggle;
      } else headTilt = -0.025 + 0.11 * sin(tt * 0.55);
    } else if (low) {
      hipY = -44.5;
      lean = 0.29 + 0.042 * poseWiggle;
      headTilt = 0.18;
      near = goal(-34, -12, 0.68);
      far = goal(40, -9.9);
      shift = -4;
    } else if (exercise) {
      hipY = -91 + 3.5 * poseWiggle;
      lean = 0.092 + 0.041 * poseWiggle;
      near = goal(-17, -10);
      far = goal(22, -10);
      headTilt = -0.018 + 0.046 * sin(tt * 2.4);
    } else if (pose === 'work' || pose === 'tend') {
      lean = pose === 'tend' ? 0.205 : 0.111;
      lean += 0.026 * sin(tt * 1.16);
      headTilt = 0.177 + 0.029 * poseWiggle;
      near = goal(-14, -9.8);
      far = goal(12, -10);
    } else if (pose === 'talk') {
      headTilt = 0.028 + 0.077 * sin(tt * 3.9);
      lean = 0.057 + 0.034 * cos(tt * 1.6);
    } else {
      shift = sin(tt * 0.63) * 2.1;
      lean += 0.015 * sin(tt * 0.55);
    }
    near.x *= v;
    near.y *= v;
    far.x *= v;
    far.y *= v;
    const hip = goal(shift, hipY * v);
    const shoulder = from(hip, -6 * w, -58 * upper, lean);
    const shoulderFar = from(hip, 8 * w, -58 * upper, lean);
    function target(x, y, a) {
      return goal(hip.x + x * arms, hip.y + y * upper, a);
    }
    if (walk) {
      wrist = target(6 - 27 * stride, -3 - 9 * stride * stride + 6 * stride, 0.11 * stride);
      other = target(11 + 27 * stride, -3 - 9 * stride * stride - 6 * stride, -0.11 * stride);
      grip = gripFar = 'fist';
    } else if (pose === 'work') {
      wrist = target(32 + 3 * sin(tt * 4), -28 + 4 * cos(tt * 3.2), -1.5);
      other = target(44, -37 + 3 * cos(tt * 3.2), -1.22);
      gripFar = 'point';
    } else if (pose === 'tend') {
      wrist = target(43 + 5 * poseWiggle, -46 + 6 * sin(tt * 2.38), -0.66);
      other = target(49, -22 + 1.5 * sin(tt * 2.38), -1.58);
      grip = 'point';
    } else if (pose === 'eat') {
      const raise = clamp(0.5 + 0.79 * sin(tt * 2.3));
      wrist = target(37 + 9 * raise, -27 - 39 * raise, -1.23 - raise * 0.48);
      other = target(42, -23 + 3 * poseWiggle, -1.62);
      grip = 'fist';
    } else if (pose === 'read') {
      wrist = target(32, -24 + 2 * poseWiggle, -1.42);
      other = target(49, -28 + 2 * poseWiggle, -1.64);
    } else if (pose === 'talk') {
      const gesture = clamp(0.5 + 0.77 * sin(tt * 1.82));
      wrist = target(12 + 25 * gesture + 4 * poseWiggle, -5 - 31 * gesture + 4 * poseWiggle, -0.17 - 1.53 * gesture);
      other = target(22 + 7 * sin(tt * 2), -12 - 7 * poseWiggle, -0.62 - 0.44 * poseWiggle);
    } else if (low) {
      wrist = target(40 + 3 * sin(tt * 3.42), -21 + 3 * poseWiggle, -1.22);
      other = target(48 + 4 * poseWiggle, -30, -1.62);
      grip = 'fist';
    } else if (exercise) {
      wrist = target(17 + 17 * cos(tt * 2.42), -23 - 25 * poseWiggle, -0.94 - 0.63 * poseWiggle);
      other = target(26 - 12 * cos(tt * 2.42), -23 + 25 * poseWiggle, -1.36 + 0.8 * poseWiggle);
      grip = gripFar = 'fist';
    } else if (seat) {
      wrist = target(25, -11 + 1.4 * poseWiggle, -1.25);
      other = target(36, -10, -1.16);
    } else {
      wrist = target(1 + 2.5 * poseWiggle, -1, -0.17);
      other = target(16 + 3.5 * cos(tt * 1.92), -5, -0.35);
    }
    shadow(c, hip.x + 4, 0, seat ? 60 : 38, 6.6);
    shadow(c, near.x + 3, 0, 20, 3.3);
    shadow(c, far.x + 4, 0, 20, 3.5);
    if (seat) part(c, atlas, 'chair', hip.x, -2 * v, 0, 1, v);
    let hipNear = goal(hip.x - 4 * w, hip.y),
      hipFar = goal(hip.x + 4 * w, hip.y);
    leg(c, atlas, seat, hipFar, far, w, v, true);
    hand(c, atlas, shoulderFar, other, w, arms, gripFar);
    leg(c, atlas, seat, hipNear, near, w, v, false);
    part(c, atlas, 'chest', hip.x, hip.y, lean, w, upper + inhale);
    const chin = from(hip, 4 * w, -68 * (upper + inhale), lean);
    part(c, atlas, 'head', chin.x, chin.y, lean + headTilt, head, head);
    prop(c, d, pose, wrist, other, true, tt);
    hand(c, atlas, shoulder, wrist, w, arms, grip);
    prop(c, d, pose, wrist, other, false, tt);
    c.restore();
  }

  global.Humans = { draw, portrait, scale, tint };
})(globalThis);
