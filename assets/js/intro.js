// Shared driver for the animated intro at the top of the homepage.
//
// It owns the canvas behind the intro: sizing, theme colours, the visibility mask
// (fading around the header/intro text and into the page at the bottom), the light
// parallax while scrolling past, pausing when off screen, and pointer input.
// Each animation lives in its own file and registers itself:
//
//   IntroCanvas.register('name', function (api) {
//     return {
//       hint:   { mouse: '...', touch: '...' },   // text for the small note in the intro
//       resize: function () {},                    // api.width / api.height changed
//       frame:  function (timeMs) {},              // called every animation frame while visible
//       pointermove: function (x, y) {},           // optional, canvas coordinates
//       pointerdown: function (x, y, isTouch) {},  // optional
//       themechange: function () {}                // optional, api.colors updated
//     };
//   });
//
// Which one runs is set by `intro_effect` in _config.yml; `?intro=<name>` in the URL
// overrides it, so you can compare them.
(function () {
  var effects = {};
  window.IntroCanvas = { register: function (name, factory) { effects[name] = factory; } };

  var MASK = '.intro-mask, .site-header > *, .intro-text > *, .intro-foot > *';
  var PARALLAX = 0.45; // how much slower the animation moves than the page while scrolling past

  function smooth(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }

  function start() {
    var wrap = document.querySelector('.intro-canvas-wrap');
    var canvas = wrap && wrap.querySelector('canvas');
    var intro = document.querySelector('.intro');
    if (!canvas || !intro) return;

    var requested = new URLSearchParams(location.search).get('intro');
    var name = effects[requested] ? requested : wrap.dataset.effect;
    var factory = effects[name] || effects[Object.keys(effects)[0]];
    if (!factory) return;

    var api = {
      canvas: canvas,
      ctx: canvas.getContext('2d'),
      width: 0, height: 0, dpr: 1,
      colors: {},
      reduceMotion: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches),
      maskVersion: 0,          // bumps whenever the mask needs rebuilding
      fadePx: 80,              // distance over which the animation fades back in next to text
      minAlpha: 0.05,          // visibility directly behind text
      bottomFadePx: 220,       // fade into the page at the bottom of the intro

      // Fill `out` (length cols*rows) with 0..1 visibility at each cell centre.
      buildMask: function (cellW, cellH, cols, rows, out) {
        var box = canvas.getBoundingClientRect();
        var edge = wrap.getBoundingClientRect().bottom - box.top;
        var rects = [];
        document.querySelectorAll(MASK).forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          rects.push({ l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top });
        });
        var fade2 = api.fadePx * api.fadePx, span = 1 - api.minAlpha;
        for (var y = 0; y < rows; y++) {
          var cy = y * cellH + cellH / 2;
          var bottom = smooth((edge - cy) / api.bottomFadePx);
          for (var x = 0; x < cols; x++) {
            var cx = x * cellW + cellW / 2, best = fade2;
            for (var k = 0; k < rects.length && best > 0; k++) {
              var q = rects[k];
              var dx = cx < q.l ? q.l - cx : cx > q.r ? cx - q.r : 0;
              var dy = cy < q.t ? q.t - cy : cy > q.b ? cy - q.b : 0;
              var d2 = dx * dx + dy * dy;
              if (d2 < best) best = d2;
            }
            out[y * cols + x] = (api.minAlpha + span * smooth(Math.sqrt(best) / api.fadePx)) * bottom;
          }
        }
      }
    };

    function readColors() {
      var s = getComputedStyle(document.documentElement);
      var get = function (v, d) { return s.getPropertyValue(v).trim() || d; };
      api.colors.dot = get('--life-dot', '#262626');
      api.colors.cell = get('--life-cell', '#e9b44c');
      api.colors.text = get('--text', '#e8e4dc');
      api.colors.muted = get('--muted', '#9a958b');
      api.colors.bg = get('--bg', '#151515');
    }

    readColors();
    var effect = factory(api);

    if (effect.hint) {
      var m = intro.querySelector('.hint-mouse'), t = intro.querySelector('.hint-touch');
      if (m && effect.hint.mouse) m.textContent = effect.hint.mouse;
      if (t && effect.hint.touch) t.textContent = effect.hint.touch;
    }

    function resize() {
      // The animated area runs from the top of the page to the bottom of the intro.
      var introBottom = intro.getBoundingClientRect().bottom + window.scrollY;
      wrap.style.height = Math.round(introBottom) + 'px';
      api.width = canvas.clientWidth;
      api.height = canvas.clientHeight;
      api.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(api.width * api.dpr);
      canvas.height = Math.round(api.height * api.dpr);
      effect.resize();
      api.maskVersion++;
    }

    // Parallax: push the canvas down by part of the scroll so it moves up slower than the page.
    function onScroll() {
      if (!api.reduceMotion) {
        var y = Math.min(window.scrollY, api.height);
        canvas.style.transform = 'translate3d(0,' + (y * PARALLAX).toFixed(1) + 'px,0)';
      }
      api.maskVersion++;
    }

    function local(e) {
      var box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    }

    intro.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !effect.pointermove) return;
      var p = local(e); effect.pointermove(p.x, p.y);
    });
    intro.addEventListener('pointerdown', function (e) {
      if (!effect.pointerdown || e.target.closest('a, button')) return;
      var p = local(e); effect.pointerdown(p.x, p.y, e.pointerType === 'touch');
    });

    var onScreen = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; }).observe(intro);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize);
    window.addEventListener('load', function () { api.maskVersion++; });
    document.addEventListener('themechange', function () {
      readColors();
      if (effect.themechange) effect.themechange();
    });
    if ('ResizeObserver' in window) new ResizeObserver(function () { resize(); }).observe(intro);

    resize();
    onScroll();
    (function loop(t) {
      if (onScreen && !document.hidden) effect.frame(t);
      requestAnimationFrame(loop);
    })(performance.now());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
