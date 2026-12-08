// Intro animation: procedurally animated jellyfish, drawn through an ASCII filter.
//
// Each jellyfish is drawn as soft shapes (bell, oral arms, tentacles) into a tiny
// offscreen canvas with one pixel per character cell. Each pixel's brightness then
// picks a character from RAMP, drawn in the theme's accent colour.
//
// Motion: the bell pulses. It contracts, the jellyfish surges forward (up and a little
// right), then it relaxes and drifts. The bell's rim flares out into a lip past where
// the tentacles attach. Tentacles are verlet-integrated chains: each point keeps its
// own momentum, water drag slows it, a gentle current pushes it around, and length
// constraints hold the chain together, so the tendrils trail, swing and drift.
// The cursor pushes on both the jellyfish and their tentacles.
IntroCanvas.register('jellyfish', function (api) {
  // ---- tuning ------------------------------------------------------------
  var RAMP = ' .:-=+*#%@';     // dark → bright
  var FONT_PX = 13;             // character size
  var LINE_PX = 15;             // character row height
  var FPS = 30;                 // ASCII redraw rate
  var PER_MEGAPIXEL = 5;        // how many jellyfish per million screen pixels (min 3, max 8)
  var SEGMENTS = 18;            // points per tentacle
  var SUBSTEP = 1 / 60;         // physics step (s)

  var P = {
    HEADING: 0.26,          // average swim direction, radians right of straight up (~15°)
    HEADING_SPREAD: 0.35,   // each jellyfish's direction varies by up to ± this (radians, ~20°)
    WANDER: 0.12,           // how much each one's direction slowly drifts over time (radians)
    SWIM_SPEED: 0.4,        // multiplier on how fast they swim
    PULSE_RATE: 0.7,        // multiplier on how often the bell pulses
    PUSH_RADIUS: 120,       // cursor influence radius (px)
    // tentacle physics
    DRAG: 0.982,            // velocity kept per substep (lower = thicker water)
    DAMPING: 0.12,          // 0..1 smooths wobble between neighbouring points (keeps the overall drift)
    TRAIL: 19,              // px/s² pulling tentacles to hang behind the bell
    CURRENT: 45,            // px/s² strength of the large, slow water current
    TURBULENCE: 110,        // px/s² strength of small eddies that curl the tentacles
    EDDY_AT_BASE: 0.2,      // 0..1 how much eddies move the root compared with the tip
    WAVE: 70,               // px/s² sideways ripple travelling from root to tip
    WAVE_SPEED: 2.4,        // how fast the ripple travels
    WAVE_LENGTH: 0.55,      // phase step per segment (higher = tighter ripples)
    FAN: 0.55,              // how much the tentacles splay outward when the bell is relaxed (radians across the bell)
    PINCH: 0.2,             // how much they tip inward instead at full contraction (radians across the bell)
    ITERATIONS: 3,          // constraint passes per substep (higher = less stretchy)
    BASE_STIFFNESS: 0.39,   // 0..1 how straight tentacles stay near the root
    STIFF_FALLOFF: 6.8,     // how fast stiffness fades towards the tip (higher = only the very base)
    // shape
    TENTACLES_MIN: 4,
    TENTACLES_MAX: 14,
    LENGTH_MIN: 2,          // tentacle length in bell radii
    LENGTH_MAX: 5.2,
    TENTACLE_WIDTH: 0.039,  // outer tentacle thickness, in bell radii
    ARM_WIDTH: 0.1,         // central oral arm thickness, in bell radii
    // ASCII
    GAMMA: 0.55             // < 1 lifts faint wisps so thin tentacles stay visible
  };

  var ctx = api.ctx;
  var off = document.createElement('canvas');
  var octx = off.getContext('2d', { willReadFrequently: true });
  var cellW = 8, cols = 0, rows = 0, alpha;
  var jellies = [], snow = [];
  var maskSeen = -1, lastFrame = 0, lastT = 0, clock = 0, carry = 0;
  var pointer = { x: -1e4, y: -1e4, t: -1e9 };

  function rand(a, b) { return a + Math.random() * (b - a); }

  function setFont() {
    ctx.font = (FONT_PX * api.dpr) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
    ctx.textBaseline = 'top';
    cellW = ctx.measureText('M').width / api.dpr || FONT_PX * 0.6;
  }

  function contraction(j) {
    var s = Math.sin(j.phase);
    return s > 0 ? Math.pow(s, 1.6) : 0;     // 0 relaxed … 1 fully contracted
  }

  // Bell dimensions for the current pulse
  function bell(j) {
    var c = contraction(j), s = j.size;
    return {
      c: c,
      W: s * (1 - 0.22 * c),                 // half-width of the dome
      H: s * (0.8 + 0.3 * c),                // dome height
      lip: 1.13 - 0.07 * c                   // how far the rim flares past the dome
    };
  }

  // Local (bell-space) point → world
  function toWorld(j, lx, ly) {
    var ca = Math.cos(j.angle), sa = Math.sin(j.angle);
    return { x: j.x + lx * ca - ly * sa, y: j.y + lx * sa + ly * ca };
  }

  // Tentacles attach under the bell, inside the lip
  function anchor(j, t, b) {
    var u = j.tentacles === 1 ? 0.5 : t / (j.tentacles - 1);
    return toWorld(j, (u * 2 - 1) * b.W * 0.74, b.H * 0.04);
  }

  function makeJelly(initial) {
    var size = rand(38, 100);                // bell radius in px
    var depth = (size - 38) / 62;            // 0 = far, 1 = near
    var j = {
      size: size,
      bright: 0.45 + 0.55 * depth,
      speed: (16 + size * 0.45) * P.SWIM_SPEED,               // px per second at full surge
      rate: rand(0.45, 0.7) * (60 / (40 + size)) * P.PULSE_RATE, // pulses per second, bigger = slower
      phase: rand(0, Math.PI * 2),
      seed: rand(0, 100),
      tentacles: Math.round(rand(P.TENTACLES_MIN, P.TENTACLES_MAX)),
      length: size * rand(P.LENGTH_MIN, P.LENGTH_MAX),
      heading: P.HEADING + rand(-P.HEADING_SPREAD, P.HEADING_SPREAD),
      vx: 0, vy: 0,
      chains: []
    };
    j.angle = j.heading;
    if (initial) {
      // spread across the whole screen
      j.x = rand(-0.05, 1.0) * api.width;
      j.y = rand(0.05, 1.05) * api.height;
    } else {
      // rise in from just below the bottom edge (biased left, since they drift right)
      j.x = rand(-0.2, 0.9) * api.width;
      j.y = api.height + size * 0.9;
    }

    // tentacles start hanging straight back from their anchors
    var b = bell(j), seg = j.length / SEGMENTS;
    var bx = -Math.sin(j.angle), by = Math.cos(j.angle);  // "behind" direction
    for (var t = 0; t < j.tentacles; t++) {
      var a = anchor(j, t, b), pts = [];
      for (var k = 0; k <= SEGMENTS; k++) {
        var x = a.x + bx * seg * k, y = a.y + by * seg * k;
        pts.push({ x: x, y: y, px: x, py: y });
      }
      j.chains.push({ pts: pts, seg: seg * rand(0.85, 1.1), off: rand(0, 10) });
    }
    return j;
  }

  function targetCount() {
    var n = Math.round(api.width * api.height / 1e6 * PER_MEGAPIXEL);
    return Math.max(3, Math.min(8, n));
  }

  function resize() {
    setFont();
    cols = Math.ceil(api.width / cellW);
    rows = Math.ceil(api.height / LINE_PX);
    off.width = cols; off.height = rows;
    alpha = new Float32Array(cols * rows);
    var n = targetCount();
    while (jellies.length < n) jellies.push(makeJelly(true));
    jellies.length = n;
    if (!snow.length) for (var i = 0; i < 70; i++) snow.push({ x: rand(0, 1), y: rand(0, 1), s: rand(4, 14), b: rand(0.15, 0.45) });
    jellies.sort(function (a, b) { return a.size - b.size; });
    maskSeen = -1;
    if (api.reduceMotion) update(3); // settle into a natural pose for the still frame
    lastFrame = 0;
  }

  // Cursor push as an acceleration at a point (fades a couple of seconds after it stops)
  function pushAt(x, y, strength) {
    var recent = 1 - (performance.now() - pointer.t) / 2500;
    if (recent <= 0) return null;
    var dx = x - pointer.x, dy = y - pointer.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= P.PUSH_RADIUS) return null;
    var f = (1 - d / P.PUSH_RADIUS) * strength * recent / (d || 1);
    return { x: dx * f, y: dy * f };
  }

  // Water: a large slow current plus small eddies (smooth, varying with position and time)
  function current(x, y, seed) {
    var t = clock;
    return {
      x: P.CURRENT * Math.sin(y * 0.009 + t * 0.5 + seed) +
         P.TURBULENCE * (Math.sin(y * 0.045 + t * 1.7 + seed * 1.3) * 0.6 + Math.sin(x * 0.06 - y * 0.03 - t * 2.3) * 0.4),
      y: P.CURRENT * 0.4 * Math.sin(x * 0.011 + t * 0.4 - seed) +
         P.TURBULENCE * 0.5 * Math.sin(x * 0.05 + y * 0.02 + t * 1.9 + seed)
    };
  }

  function stepJelly(j, h) {
    j.phase += Math.PI * 2 * j.rate * h;
    j.angle = j.heading + 0.09 * Math.sin(j.phase * 0.5 + j.seed) +
              P.WANDER * Math.sin(j.seed * 1.7 + clock / 7) + 0.04 * Math.sin(j.seed + clock / 3);
    var c = contraction(j);
    var v = j.speed * (0.25 + 1.35 * c);

    var p = pushAt(j.x, j.y, 160);
    if (p) { j.vx += p.x * h; j.vy += p.y * h; }
    var keep = Math.pow(0.35, h);
    j.vx *= keep; j.vy *= keep;
    j.x += (Math.sin(j.angle) * v + j.vx) * h;
    j.y += (-Math.cos(j.angle) * v + j.vy) * h;

    // tentacles
    var b = bell(j), h2 = h * h;
    for (var t = 0; t < j.chains.length; t++) {
      var ch = j.chains[t], pts = ch.pts, a = anchor(j, t, b);
      // u: -0.5 (left edge) … 0.5 (right edge). Relaxed: splay outward; contracting: close in slightly.
      var u = j.chains.length === 1 ? 0 : t / (j.chains.length - 1) - 0.5;
      var spread = P.FAN * (1 - b.c) - P.PINCH * b.c;
      var fan = j.angle - u * spread;
      var bx = -Math.sin(fan), by = Math.cos(fan);
      // integrate free points
      for (var k = 1; k < pts.length; k++) {
        var q = pts[k], f = k / (pts.length - 1);
        var cur = current(q.x, q.y, j.seed + ch.off);
        // ripple: a sideways push that travels down the tentacle and grows towards the tip
        var wave = P.WAVE * f * f * Math.sin(clock * P.WAVE_SPEED - k * P.WAVE_LENGTH + ch.off);
        var reach = P.EDDY_AT_BASE + (1 - P.EDDY_AT_BASE) * f * f;   // eddies mostly move the outer part
        var ax = bx * P.TRAIL + cur.x * reach + by * wave;
        var ay = by * P.TRAIL + cur.y * reach - bx * wave;
        var pp = pushAt(q.x, q.y, 900);
        if (pp) { ax += pp.x; ay += pp.y; }
        var nx = q.x + (q.x - q.px) * P.DRAG + ax * h2;
        var ny = q.y + (q.y - q.py) * P.DRAG + ay * h2;
        q.px = q.x; q.py = q.y; q.x = nx; q.y = ny;
      }
      // pin the root to the bell
      pts[0].px = pts[0].x; pts[0].py = pts[0].y;
      pts[0].x = a.x; pts[0].y = a.y;
      // keep each segment at its rest length (tentacles shorten a little as the bell contracts)
      var rest = ch.seg * (1 - 0.1 * b.c);
      var last = pts.length - 1;
      for (var it = 0; it < P.ITERATIONS; it++) {
        // stiffness: nudge each point towards carrying on straight from the segment before it
        for (var sk = 1; sk < last; sk++) {
          var sf = 1 - sk / last, stiff = P.BASE_STIFFNESS * Math.pow(sf, P.STIFF_FALLOFF);
          if (stiff < 0.01) break;
          var p0 = pts[sk - 1], p1s = pts[sk], dxs, dys;
          if (sk === 1) { dxs = bx; dys = by; }                  // root leaves the bell pointing backwards
          else {
            var pm = pts[sk - 2]; dxs = p0.x - pm.x; dys = p0.y - pm.y;
            var dl = Math.sqrt(dxs * dxs + dys * dys) || 1; dxs /= dl; dys /= dl;
          }
          var tx = p0.x + dxs * rest, ty = p0.y + dys * rest;
          var mx = (tx - p1s.x) * stiff, my = (ty - p1s.y) * stiff;
          p1s.x += mx; p1s.y += my;
        }
        for (var s = 0; s < pts.length - 1; s++) {
          var p1 = pts[s], p2 = pts[s + 1];
          var dx = p2.x - p1.x, dy = p2.y - p1.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-4;
          var diff = (d - rest) / d;
          if (s === 0) { p2.x -= dx * diff; p2.y -= dy * diff; }
          else { p1.x += dx * diff * 0.5; p1.y += dy * diff * 0.5; p2.x -= dx * diff * 0.5; p2.y -= dy * diff * 0.5; }
        }
      }
      // damping: pull each point's velocity towards its neighbours' average. This settles
      // jitter and wobble along the tentacle without slowing the tentacle's overall motion.
      if (P.DAMPING > 0) {
        for (var dk = 1; dk < last; dk++) {
          var dp = pts[dk], da = pts[dk - 1], db = pts[dk + 1];
          var vx = dp.x - dp.px, vy = dp.y - dp.py;
          var avx = ((da.x - da.px) + (db.x - db.px)) * 0.5, avy = ((da.y - da.py) + (db.y - db.py)) * 0.5;
          dp.px = dp.x - (vx + (avx - vx) * P.DAMPING);
          dp.py = dp.y - (vy + (avy - vy) * P.DAMPING);
        }
      }
    }
  }

  // True once every part of the jellyfish (bell and tentacle tips) is outside the view
  function offscreen(j) {
    var m = 12, r = j.size * 1.2;
    var minX = j.x - r, maxX = j.x + r, minY = j.y - r, maxY = j.y + r;
    for (var c = 0; c < j.chains.length; c++) {
      var pts = j.chains[c].pts;
      for (var k = 0; k < pts.length; k += 3) {
        var q = pts[k];
        if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
        if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y;
      }
    }
    return maxY < -m || minX > api.width + m || maxX < -api.width * 0.3 || minY > api.height + 600;
  }

  function update(dt) {
    carry += dt;
    var steps = 0;
    while (carry >= SUBSTEP && steps < 12) {
      clock += SUBSTEP;
      for (var i = 0; i < jellies.length; i++) stepJelly(jellies[i], SUBSTEP);
      carry -= SUBSTEP; steps++;
    }
    if (steps === 12) carry = 0;

    for (var n = 0; n < jellies.length; n++) {
      var j = jellies[n];
      if (offscreen(j)) {
        jellies[n] = makeJelly(false);
        jellies.sort(function (a, b) { return a.size - b.size; });
      }
    }
    for (var k = 0; k < snow.length; k++) {
      var p = snow[k];
      p.y -= p.s * dt / api.height;
      p.x += p.s * 0.25 * dt / api.width;
      if (p.y < 0) { p.y = 1; p.x = rand(-0.1, 1); }
      if (p.x > 1) p.x = 0;
    }
  }

  // ---- drawing into the low-res intensity canvas ----------------------------
  function drawJelly(j) {
    var b = bell(j), c = b.c, W = b.W, H = b.H, L = b.lip, s = j.size, br = j.bright;

    // tentacles (world space): thin, fading wisps
    octx.lineCap = 'round';
    octx.lineJoin = 'round';
    for (var t = 0; t < j.chains.length; t++) {
      var pts = j.chains[t].pts, n = pts.length - 1;
      for (var k = 0; k < n; k++) {
        var f = k / n;
        octx.lineWidth = Math.max(1.2, s * P.TENTACLE_WIDTH * (1 - f * 0.5));
        octx.globalAlpha = Math.min(1, br * 1.05 * (1 - f * 0.7));
        octx.beginPath(); octx.moveTo(pts[k].x, pts[k].y); octx.lineTo(pts[k + 1].x, pts[k + 1].y); octx.stroke();
      }
    }

    octx.save();
    octx.translate(j.x, j.y);
    octx.rotate(j.angle);

    // oral arms: four thicker, shorter frilly ribbons from the centre
    for (var a = 0; a < 4; a++) {
      var ax = (a - 1.5) * W * 0.16, apx = ax, apy = 0, alen = s * (1.15 + 0.25 * Math.sin(j.seed + a));
      for (var m = 1; m <= 10; m++) {
        var g = m / 10;
        var mx = ax + Math.sin(j.phase * 0.8 - g * 4 + a * 1.3) * s * 0.18 * g;
        var my = g * alen;
        octx.lineWidth = s * P.ARM_WIDTH * (1 - g * 0.65);
        octx.globalAlpha = br * 0.85 * (1 - g * 0.55);
        octx.beginPath(); octx.moveTo(apx, apy); octx.lineTo(mx, my); octx.stroke();
        apx = mx; apy = my;
      }
    }

    // bell: dome, then a rim that flares outward and down into a lip past the tentacle roots,
    // then back in along the concave underside
    var tipX = W * L, tipY = H * (0.16 - 0.06 * c);
    octx.beginPath();
    octx.moveTo(-tipX, tipY);
    octx.quadraticCurveTo(-W * 1.01, -H * 0.02, -W * 0.97, -H * 0.24);
    octx.bezierCurveTo(-W * 0.92, -H * 1.32, W * 0.92, -H * 1.32, W * 0.97, -H * 0.24);
    octx.quadraticCurveTo(W * 1.01, -H * 0.02, tipX, tipY);
    octx.quadraticCurveTo(W * 0.92, H * 0.03, W * 0.76, H * 0.03);
    octx.quadraticCurveTo(0, -H * (0.14 + 0.1 * c), -W * 0.76, H * 0.03);
    octx.quadraticCurveTo(-W * 0.92, H * 0.03, -tipX, tipY);
    octx.closePath();
    var grad = octx.createRadialGradient(0, -H * 0.45, 0, 0, -H * 0.45, W * 1.1);
    grad.addColorStop(0, 'rgba(255,255,255,0.3)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0.95)');
    octx.globalAlpha = br;
    octx.fillStyle = grad;
    octx.fill();
    octx.lineWidth = Math.max(1.5, s * 0.06);
    octx.stroke();

    // four gonads: faint rings inside the bell
    octx.lineWidth = Math.max(1, s * 0.04);
    octx.globalAlpha = br * 0.55;
    for (var gq = 0; gq < 4; gq++) {
      var gx = (gq - 1.5) * W * 0.32, gy = -H * (0.45 + 0.08 * Math.abs(gq - 1.5));
      octx.beginPath();
      octx.ellipse(gx, gy, W * 0.11, H * 0.1, 0, 0, Math.PI * 2);
      octx.stroke();
    }
    octx.restore();
  }

  function render() {
    // 1. shapes → intensity buffer (one pixel per character cell)
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalAlpha = 1;
    octx.globalCompositeOperation = 'source-over';
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, cols, rows);
    octx.setTransform(1 / cellW, 0, 0, 1 / LINE_PX, 0, 0);
    octx.globalCompositeOperation = 'lighter';
    octx.strokeStyle = '#fff';
    octx.fillStyle = '#fff';
    for (var i = 0; i < jellies.length; i++) drawJelly(jellies[i]);
    octx.fillStyle = '#fff';
    for (var k = 0; k < snow.length; k++) {
      var p = snow[k];
      octx.globalAlpha = p.b;
      octx.fillRect(p.x * api.width, p.y * api.height, cellW * 0.6, LINE_PX * 0.6);
    }
    var data = octx.getImageData(0, 0, cols, rows).data;

    // 2. intensity → characters
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, api.canvas.width, api.canvas.height);
    ctx.fillStyle = api.colors.cell;
    var last = RAMP.length - 1, cw = cellW * api.dpr, lh = LINE_PX * api.dpr;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var n = y * cols + x;
        var v = data[n * 4] / 255;
        if (v < 0.03) continue;
        v = Math.pow(v, P.GAMMA);
        var a = alpha[n];
        if (a < 0.02) continue;
        var ch = RAMP[Math.min(last, Math.max(1, Math.round(v * last)))];
        ctx.globalAlpha = (0.3 + 0.7 * v) * a;
        ctx.fillText(ch, x * cw, y * lh);
      }
    }
    ctx.globalAlpha = 1;
  }

  return {
    hint: {
      mouse: 'Background: procedural jellyfish in ASCII. Move your cursor to nudge them.',
      touch: 'Background: procedural jellyfish in ASCII. Tap to nudge them.'
    },
    resize: resize,
    frame: function (t) {
      var maskChanged = maskSeen !== api.maskVersion;
      if (maskChanged) { api.buildMask(cellW, LINE_PX, cols, rows, alpha); maskSeen = api.maskVersion; }
      if (api.reduceMotion) { if (maskChanged || !lastFrame) { render(); lastFrame = t; } return; }
      if (t - lastFrame < 1000 / FPS && !maskChanged) return;
      var dt = Math.min(0.1, lastT ? (t - lastT) / 1000 : 1 / FPS);
      lastT = t; lastFrame = t;
      update(dt);
      render();
    },
    pointermove: function (x, y) { pointer.x = x; pointer.y = y; pointer.t = performance.now(); },
    pointerdown: function (x, y) { pointer.x = x; pointer.y = y; pointer.t = performance.now(); },
    themechange: function () { setFont(); maskSeen = -1; }
  };
});
