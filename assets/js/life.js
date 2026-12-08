// Intro animation: Conway's Game of Life.
// Moving the pointer seeds new cells; on touch screens a tap drops a glider.
IntroCanvas.register('life', function (api) {
  var CELL = 10;        // CSS px per cell (14 on very large screens)
  var TICK_MS = 110;    // time between generations
  var DENSITY = 0.14;   // share of cells alive at the start

  var ctx = api.ctx;
  var cols = 0, rows = 0;
  var grid, next, fade, alpha;
  var lastTick = 0, quietTicks = 0, lastPop = -1;
  var maskSeen = -1, dirty = true;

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

  function resize() {
    CELL = api.width * api.height > 2600000 ? 14 : 10;
    var c = Math.ceil(api.width / CELL), r = Math.ceil(api.height / CELL);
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
      if (api.reduceMotion) for (var k = 0; k < 40; k++) step(); // a settled, still pattern
    }
    maskSeen = -1; dirty = true;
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

  function render() {
    var s = CELL * api.dpr;
    ctx.clearRect(0, 0, api.canvas.width, api.canvas.height);
    var d = Math.max(1, Math.round(1.6 * api.dpr)), off = s / 2 - d / 2;
    var inset = Math.max(1, Math.round(api.dpr));
    var i, a;

    ctx.fillStyle = api.colors.dot;
    for (i = 0; i < grid.length; i++) {
      if (alpha[i] <= 0.01) continue;
      ctx.globalAlpha = alpha[i];
      ctx.fillRect((i % cols) * s + off, ((i / cols) | 0) * s + off, d, d);
    }
    ctx.fillStyle = api.colors.cell;
    for (i = 0; i < grid.length; i++) {
      a = (grid[i] ? 1 : fade[i] * 0.3) * alpha[i];
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillRect((i % cols) * s + inset, ((i / cols) | 0) * s + inset, s - inset * 2, s - inset * 2);
    }
    ctx.globalAlpha = 1;
  }

  function seedAt(x, y) {
    var cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
    grid[idx(cx, cy)] = 1; grid[idx(cx + 1, cy)] = 1; grid[idx(cx, cy + 1)] = 1;
    dirty = true;
  }

  return {
    hint: {
      mouse: "Background: Conway's Game of Life. Move your cursor to add cells.",
      touch: "Background: Conway's Game of Life. Tap to drop a glider."
    },
    resize: resize,
    frame: function (t) {
      if (!api.reduceMotion && t - lastTick >= TICK_MS) { lastTick = t; step(); dirty = true; }
      if (maskSeen !== api.maskVersion) { api.buildMask(CELL, CELL, cols, rows, alpha); maskSeen = api.maskVersion; dirty = true; }
      if (dirty) { render(); dirty = false; }
    },
    pointermove: seedAt,
    pointerdown: function (x, y, touch) {
      if (touch) { glider(Math.floor(x / CELL), Math.floor(y / CELL)); dirty = true; }
    },
    themechange: function () { dirty = true; }
  };
});
