window.ElDorado = window.ElDorado || {};

window.ElDorado.ui = (function () {
  function hideSpinner() {
    const spinner = document.getElementById('spinner');
    if (!spinner || !spinner.classList.contains('show')) return;
    spinner.classList.remove('show');
  }

  function initSpinner() {
    const spinner = document.getElementById('spinner');
    if (!spinner) return;

    if (document.readyState === 'complete') {
      window.setTimeout(hideSpinner, 250);
    } else {
      window.addEventListener('load', function () {
        window.setTimeout(hideSpinner, 250);
      }, { once: true });
    }

    // Fallback por si algún recurso externo tarda demasiado.
    window.setTimeout(hideSpinner, 3500);
  }

  function markImageLoading(img) {
    if (!img || img.dataset.skeletonBound === 'true') return;
    img.dataset.skeletonBound = 'true';
    if (img.closest('#spinner')) return;

    const show = function () {
      if (!img.classList.contains('is-loaded')) img.classList.add('is-loading');
    };
    const done = function () {
      img.classList.remove('is-loading');
      img.classList.add('is-loaded');
    };

    if (img.complete) {
      if (img.naturalWidth > 0) {
        done();
      } else {
        img.classList.remove('is-loading');
      }
      return;
    }

    show();
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', function () {
      img.classList.remove('is-loading');
    }, { once: true });
  }

  function initImageSkeletons() {
    document.querySelectorAll('img').forEach(markImageLoading);
  }

  function init() {
    initSpinner();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initImageSkeletons);
    } else {
      initImageSkeletons();
    }

    if (window.WOW) {
      new WOW().init();
    }
  }

  return { init: init };
})();


// Category tabs: activate deep links without adding a floating offset.
(function () {
  if (window.__eldoradoTabsFix) return;
  window.__eldoradoTabsFix = true;

  function getTabForHash(hash) {
    if (!hash || hash.charAt(0) !== '#') return null;
    return document.querySelector('.menu-tab[href="' + hash + '"]');
  }

  function showTab(tab) {
    if (!tab) return;
    if (window.bootstrap && window.bootstrap.Tab) {
      try {
        var instance = window.bootstrap.Tab.getInstance
          ? window.bootstrap.Tab.getInstance(tab)
          : null;
        (instance || new window.bootstrap.Tab(tab)).show();
        return;
      } catch (error) {
        // Fall through to the manual implementation.
      }
    }

    var href = tab.getAttribute('href') || '';
    if (!href || href.charAt(0) !== '#') return;
    var pane = document.querySelector(href);
    if (!pane) return;
    document.querySelectorAll('.menu-tab').forEach(function (t) {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    document.querySelectorAll('.tab-content .tab-pane').forEach(function (p) {
      p.classList.remove('show', 'active');
    });
    pane.classList.add('show', 'active');
  }

  function activateHashTab() {
    var tab = getTabForHash(window.location.hash);
    if (!tab) return;
    showTab(tab);
    requestAnimationFrame(function () {
      var pane = document.querySelector(window.location.hash);
      if (pane) pane.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', activateHashTab);
  } else {
    activateHashTab();
  }
  window.addEventListener('hashchange', activateHashTab);
})();