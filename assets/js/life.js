// Conway's Game of Life for the full-screen intro at the top of the homepage.
//
// The canvas covers the first screen (header + intro). Cells fade out around the
// header and intro text so they stay readable, and fade into the page background
// towards the bottom edge. While you scroll past, the animation drifts upward
// slower than the page (a light parallax).
// Moving the pointer seeds new cells; on touch screens a tap drops a glider.
// Colours come from the CSS variables --life-dot and --life-cell, so it follows the theme.
(function () {
  var canvas = document.querySelector('.life');
  var wrap = document.querySelector('.life-wrap');
  var intro = document.querySelector('.intro');
  if (!canvas || !wrap || !intro) return;
  var ctx = canvas.getContext('2d');

  // ---- tuning ------------------------------------------------------------
  var CELL = 10;            // CSS px per cell (14 on very large screens)
  var TICK_MS = 110;        // time between generations
  var DENSITY = 0.14;       // share of cells alive at the start
  var FADE_PX = 80;         // distance over which cells fade back in next to text
  var MIN_ALPHA = 0.05;     // visibility directly behind text
  var BOTTOM_FADE_PX = 220; // fade into the page background at the bottom of the intro
  var PARALLAX = 0.45;      // how much slower the animation moves than the page while scrolling past
  // Elements the life fades around (add class="life-mask" to anything else).
  var MASK = '.life-mask, .site-header > *, .intro-text > *, .intro-next';

  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var dpr = 1, width = 0, height = 0, cols = 0, rows = 0;
  var grid, next, fade, alpha;
  var colors = {};
  var lastTick = 0, quietTicks = 0, lastPop = -1;
  var maskDirty = true, needsDraw = true, onScreen = true;

  function readColors() {
    var s = getComputedStyle(document.documentElement);
    colors.dot = s.getPropertyValue('--life-dot').trim() || '#262626';
    colors.cell = s.getPropertyValue('--life-cell').trim() || '#e9b44c';
  }

  function idx(x, y) {
    x = ((x % cols) + cols) % cols; y = ((y % rows) + rows) % rows;
    return y * cols + x;
  }

  function glider(x, y) {
    var dx = Math.random() < 0.5 ? 1 : -1, dy = Math.random() < 0.5 ? 1 : -1;
    [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(function (p) {
      grid[idx(x + p[0] * dx, y + p[1] * dy)] = 1;
    });
  }

  function smooth(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }

  function resize() {
    // The animated area runs from the top of the page to the bottom of the intro.
    var introBottom = intro.getBoundingClientRect().bottom + window.scrollY;
    wrap.style.height = Math.round(introBottom) + 'px';
    width = canvas.clientWidth; height = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    CELL = width * height > 2600000 ? 14 : 10;
    var c = Math.ceil(width / CELL), r = Math.ceil(height / CELL);
    if (c !== cols || r !== rows) {
      var old = grid, oc = cols, or = rows;
      cols = c; rows = r;
      grid = new Uint8Array(cols * rows);
      next = new Uint8Array(cols * rows);
      fade = new Float32Array(cols * rows);
      alpha = new Float32Array(cols * rows);
      for (var i = 0; i < grid.length; i++) grid[i] = Math.random() < DENSITY ? 1 : 0;
      if (old) {
        for (var y = 0; y < Math.min(or, rows); y++)
          for (var x = 0; x < Math.min(oc, cols); x++) grid[y * cols + x] = old[y * oc + x];
      }
    }
    maskDirty = needsDraw = true;
  }

  // Per-cell visibility, in the canvas's own coordinates. The canvas moves slower than
  // the page, so this is rebuilt while scrolling.
  function buildMask() {
    var box = canvas.getBoundingClientRect();
    var edge = wrap.getBoundingClientRect().bottom - box.top; // visible bottom edge, canvas coords
    var rects = [];
    document.querySelectorAll(MASK).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      rects.push({ left: r.left - box.left, right: r.right - box.left, top: r.top - box.top, bottom: r.bottom - box.top });
    });
    var fade2 = FADE_PX * FADE_PX;
    for (var y = 0; y < rows; y++) {
      var cy = y * CELL + CELL / 2;
      var bottom = smooth((edge - cy) / BOTTOM_FADE_PX);
      for (var x = 0; x < cols; x++) {
        var cx = x * CELL + CELL / 2, best = fade2;
        for (var k = 0; k < rects.length && best > 0; k++) {
          var r = rects[k];
          var dx = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0;
          var dy = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
          var d2 = dx * dx + dy * dy;
          if (d2 < best) best = d2;
        }
        alpha[y * cols + x] = (MIN_ALPHA + (1 - MIN_ALPHA) * smooth(Math.sqrt(best) / FADE_PX)) * bottom;
      }
    }
    maskDirty = false;
  }

  function step() {
    var pop = 0;
    for (var y = 0; y < rows; y++) {
      var up = ((y - 1 + rows) % rows) * cols, mid = y * cols, dn = ((y + 1) % rows) * cols;
      for (var x = 0; x < cols; x++) {
        var l = x === 0 ? cols - 1 : x - 1, r = x === cols - 1 ? 0 : x + 1;
        var n = grid[up + l] + grid[up + x] + grid[up + r] +
                grid[mid + l] + grid[mid + r] +
                grid[dn + l] + grid[dn + x] + grid[dn + r];
        var i = mid + x;
        var live = grid[i] ? (n === 2 || n === 3) : n === 3;
        next[i] = live ? 1 : 0;
        if (grid[i] && !live) fade[i] = 1;
        else if (fade[i] > 0) fade[i] = Math.max(0, fade[i] - 0.2);
        pop += next[i];
      }
    }
    var t = grid; grid = next; next = t;

    // When the board settles into still lifes, send in a few gliders.
    quietTicks = Math.abs(pop - lastPop) <= 2 ? quietTicks + 1 : 0;
    lastPop = pop;
    if (quietTicks > 40 || pop < cols * rows * 0.01) {
      for (var g = 0; g < 8; g++) glider((Math.random() * cols) | 0, (Math.random() * rows) | 0);
      quietTicks = 0;
    }
  }

  function draw() {
    if (maskDirty) buildMask();
    var s = CELL * dpr;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var d = Math.max(1, Math.round(1.6 * dpr)), off = s / 2 - d / 2;
    var inset = Math.max(1, Math.round(dpr));
    var i, a;

    ctx.fillStyle = colors.dot;
    for (i = 0; i < grid.length; i++) {
      if (alpha[i] <= 0.01) continue;
      ctx.globalAlpha = alpha[i];
      ctx.fillRect((i % cols) * s + off, ((i / cols) | 0) * s + off, d, d);
    }

    ctx.fillStyle = colors.cell;
    for (i = 0; i < grid.length; i++) {
      a = (grid[i] ? 1 : fade[i] * 0.3) * alpha[i];
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillRect((i % cols) * s + inset, ((i / cols) | 0) * s + inset, s - inset * 2, s - inset * 2);
    }
    ctx.globalAlpha = 1;
    needsDraw = false;
  }

  function loop(t) {
    if (onScreen && !document.hidden) {
      if (!reduceMotion && t - lastTick >= TICK_MS) {
        lastTick = t;
        step();
        needsDraw = true;
      }
      if (needsDraw) draw();
    }
    requestAnimationFrame(loop);
  }

  // Parallax: push the canvas down by part of the scroll so it moves up slower than the page.
  function onScroll() {
    if (reduceMotion) return;
    var y = Math.min(window.scrollY, height);
    canvas.style.transform = 'translate3d(0,' + (y * PARALLAX).toFixed(1) + 'px,0)';
    maskDirty = needsDraw = true;
  }

  function cellAt(e) {
    var box = canvas.getBoundingClientRect();
    return { x: Math.floor((e.clientX - box.left) / CELL), y: Math.floor((e.clientY - box.top) / CELL) };
  }

  intro.addEventListener('pointermove', function (e) {
    if (!grid || e.pointerType === 'touch') return;
    var c = cellAt(e);
    if (c.x < 0 || c.y < 0 || c.x >= cols || c.y >= rows) return;
    grid[idx(c.x, c.y)] = 1;
    grid[idx(c.x + 1, c.y)] = 1;
    grid[idx(c.x, c.y + 1)] = 1;
    needsDraw = true;
  });

  intro.addEventListener('pointerdown', function (e) {
    if (!grid || e.pointerType !== 'touch' || e.target.closest('a, button')) return;
    var c = cellAt(e);
    glider(c.x, c.y);
    needsDraw = true;
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', resize);
  window.addEventListener('load', function () { maskDirty = needsDraw = true; }); // fonts/layout settled
  document.addEventListener('themechange', function () { readColors(); needsDraw = true; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; }).observe(intro);
  }
  if ('ResizeObserver' in window) new ResizeObserver(function () { resize(); }).observe(intro);

  readColors();
  resize();
  onScroll();
  if (reduceMotion) for (var k = 0; k < 40; k++) step(); // a settled, still pattern
  requestAnimationFrame(loop);
})();
