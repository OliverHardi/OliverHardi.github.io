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
