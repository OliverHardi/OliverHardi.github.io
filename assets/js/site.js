// Theme toggle and project image lightbox.
(function () {
  // ---- theme -------------------------------------------------------------
  var root = document.documentElement;
  var toggle = document.querySelector('.theme-toggle');

  function setTheme(theme, save) {
    root.dataset.theme = theme;
    if (toggle) {
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (save) {
      try { localStorage.setItem('theme', theme); } catch (e) {}
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
  }

  setTheme(root.dataset.theme || 'dark', false);

  if (toggle) {
    toggle.addEventListener('click', function () {
      setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  // Follow the system setting until the visitor picks a theme themselves.
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: light)');
    var onChange = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (!saved) setTheme(e.matches ? 'light' : 'dark', false);
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
  }

  // ---- lightbox ----------------------------------------------------------
  var box = document.querySelector('.lightbox');
  if (!box || typeof box.showModal !== 'function') return;

  var images = JSON.parse(box.querySelector('.lightbox-data').textContent);
  var img = box.querySelector('img');
  var count = box.querySelector('.lightbox-count');
  var original = box.querySelector('.lightbox-original');
  var current = 0;

  // Web copies live in images/<project>/web/*.jpg; originals are images/<project>/*.png
  function originalOf(src) {
    return src.indexOf('/web/') === -1 ? src : src.replace('/web/', '/').replace(/\.jpg$/, '.png');
  }

  function show(i) {
    current = (i + images.length) % images.length;
    img.src = images[current];
    img.alt = 'Image ' + (current + 1) + ' of ' + images.length;
    count.textContent = (current + 1) + ' / ' + images.length;
    original.href = originalOf(images[current]);
  }

  document.querySelectorAll('.shot').forEach(function (btn) {
    btn.addEventListener('click', function () {
      show(parseInt(btn.dataset.index, 10) || 0);
      box.showModal();
    });
  });

  var single = images.length < 2;
  box.querySelector('.lightbox-prev').hidden = single;
  box.querySelector('.lightbox-next').hidden = single;
  box.querySelector('.lightbox-prev').addEventListener('click', function () { show(current - 1); });
  box.querySelector('.lightbox-next').addEventListener('click', function () { show(current + 1); });
  box.querySelector('.lightbox-close').addEventListener('click', function () { box.close(); });

  // Arrow keys only while the viewer is open (Escape closes it natively).
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
  });
  // Click on the empty area around the image closes it.
  box.addEventListener('click', function (e) {
    if (e.target === box || e.target === img) box.close();
  });
})();

// ---- reveal on scroll ------------------------------------------------------
// Elements below the fold start hidden and slide up into place as they scroll into view.
// Items that come into view together appear one after another. Skipped for reduced motion.
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var ITEMS = [
    '.section-label', '.bento > .tile', '.prose > *', '.skills > div',
    '.contact > *', '.post-list > li', '.empty-note',
    '.project-hero', '.next-project', '.ascii-band'
  ].join(', ');
  var STAGGER_MS = 70, MAX_STAGGER = 8;
  var TRIGGER = 0.9;   // an element appears once its top passes 90% of the way down the screen

  var pending = [];
  document.querySelectorAll(ITEMS).forEach(function (el) { el.classList.add('reveal'); pending.push(el); });
  document.querySelectorAll('.section').forEach(function (el) { el.classList.add('reveal-line'); pending.push(el); });
  if (!pending.length) return;

  function check() {
    ticking = false;
    var limit = window.innerHeight * TRIGGER, shown = [];
    pending = pending.filter(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < limit && r.bottom > 0) { shown.push({ el: el, top: r.top, left: r.left }); return false; }
      if (r.bottom <= 0) { el.classList.add('is-in'); return false; }   // already scrolled past: just show it
      return true;
    });
    shown.sort(function (a, b) { return (a.top - b.top) || (a.left - b.left); });   // reading order
    shown.forEach(function (s, i) {
      s.el.style.transitionDelay = Math.min(i, MAX_STAGGER) * STAGGER_MS + 'ms';
      s.el.classList.add('is-in');
      // drop the delay afterwards so hover effects aren't slowed down
      setTimeout(function () { s.el.style.transitionDelay = ''; }, 1400);
    });
    if (!pending.length) { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); }
  }

  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  check();
})();
