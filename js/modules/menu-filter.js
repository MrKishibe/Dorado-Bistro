window.ElDorado = window.ElDorado || {};

window.ElDorado.menuFilter = (function () {
  function normalize(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function init() {
    var searchInput = document.querySelector('[data-menu-search]');
    if (!searchInput) return;

    var clearButton = document.querySelector('[data-menu-search-clear]');
    var allTab = document.querySelector('[data-menu-all]');
    var status = document.querySelector('[data-menu-status]');
    var tabClass = document.querySelector('.tab-class');
    var nav = document.querySelector('.menu-tabs-nav');
    var categoryTabs = Array.prototype.slice.call(document.querySelectorAll('.menu-tab[href^="#"]'));
    var panes = Array.prototype.slice.call(document.querySelectorAll('[data-category-pane]'));
    if (!tabClass || !panes.length || !allTab) return;

    var allMode = true;
    var category = '';
    var categoryLabel = '';
    var items = [];

    panes.forEach(function (pane) {
      var paneCategory = pane.getAttribute('data-category-pane') || '';
      var head = pane.querySelector('.menu-category-title');
      var tab = categoryTabs.filter(function (t) { return t.getAttribute('href') === '#' + pane.id; })[0];
      var label = tab && tab.querySelector('.menu-tab-label')
        ? tab.querySelector('.menu-tab-label').textContent.trim()
        : (head ? head.textContent.trim() : paneCategory);
      var categoryText = normalize([paneCategory, label, head ? head.textContent : ''].join(' '));

      Array.prototype.slice.call(pane.querySelectorAll('.row > [class*="col-"]')).forEach(function (column) {
        var card = column.querySelector('.menu-item');
        if (!card) return;
        var name = card.querySelector('.menu-name');
        var desc = card.querySelector('.menu-desc');
        var img = card.querySelector('img');
        items.push({
          column: column,
          category: paneCategory,
          text: normalize([
            name ? name.textContent : '',
            desc ? desc.textContent : '',
            img ? img.getAttribute('alt') || '' : '',
            categoryText
          ].join(' '))
        });
      });
    });

    function setHidden(element, hidden) {
      if (!element) return;
      if (hidden) element.setAttribute('hidden', '');
      else element.removeAttribute('hidden');
    }

    function setAllActive(active) {
      allTab.classList.toggle('active', active);
      allTab.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    function revealTab(tab) {
      if (!nav || !tab || nav.scrollWidth <= nav.clientWidth) return;
      var left = Math.max(0, tab.offsetLeft - nav.offsetLeft - 12);
      if (typeof nav.scrollTo === 'function') nav.scrollTo({ left: left, behavior: 'smooth' });
      else nav.scrollLeft = left;
    }

    function apply() {
      var query = normalize(searchInput.value);
      var filtering = !!(query || category || allMode);
      var total = 0;

      setHidden(clearButton, !searchInput.value);

      if (!filtering) {
        tabClass.classList.remove('is-menu-filtering');
        items.forEach(function (item) { setHidden(item.column, false); });
        panes.forEach(function (pane) {
          setHidden(pane, false);
          setHidden(pane.querySelector('.menu-category-head'), false);
        });
        if (status) status.textContent = '';
        return;
      }

      tabClass.classList.add('is-menu-filtering');

      if (allMode) {
        category = '';
        categoryLabel = '';
        setAllActive(true);
        categoryTabs.forEach(function (tab) {
          tab.classList.remove('active');
          tab.setAttribute('aria-selected', 'false');
        });
        panes.forEach(function (pane) {
          pane.classList.remove('active', 'show');
        });
      } else {
        setAllActive(false);
      }

      items.forEach(function (item) {
        var matchesCategory = !category || item.category === category;
        var matchesQuery = !query || item.text.indexOf(query) !== -1;
        var visible = matchesCategory && matchesQuery;
        setHidden(item.column, !visible);
        if (visible) total++;
      });

      panes.forEach(function (pane) {
        var visibleInPane = Array.prototype.slice.call(pane.querySelectorAll('.row > [class*="col-"]'))
          .some(function (column) { return !column.hasAttribute('hidden'); });
        setHidden(pane.querySelector('.menu-category-head'), !visibleInPane);
        setHidden(pane, !visibleInPane);
      });

      if (status) {
        if (!total) {
          status.textContent = 'No encontramos productos. Prueba otro nombre o categoría.';
        } else {
          var parts = [];
          if (query) parts.push('«' + searchInput.value.trim() + '»');
          if (category) parts.push(categoryLabel);
          if (allMode) parts.push('todo el menú');
          status.textContent = total + (total === 1 ? ' producto' : ' productos') +
            (parts.length ? ': ' + parts.join(' · ') : '.');
        }
      }
    }

    categoryTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var paneId = (tab.getAttribute('href') || '').replace('#', '');
        allMode = false;
        category = paneId;
        categoryLabel = tab.querySelector('.menu-tab-label')
          ? tab.querySelector('.menu-tab-label').textContent.trim()
          : paneId;
        setAllActive(false);
        apply();
        revealTab(tab);
      });
    });

    allTab.addEventListener('click', function () {
      allMode = true;
      category = '';
      categoryLabel = '';
      searchInput.value = '';
      setAllActive(true);
      apply();
      if (nav && typeof nav.scrollTo === 'function') nav.scrollTo({ left: 0, behavior: 'smooth' });
      else if (nav) nav.scrollLeft = 0;
    });

    searchInput.addEventListener('input', apply);

    if (clearButton) {
      clearButton.addEventListener('click', function () {
        searchInput.value = '';
        searchInput.focus();
        apply();
      });
    }

    setAllActive(true);
    apply();
  }

  return { init: init };
})();
