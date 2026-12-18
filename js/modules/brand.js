window.ElDorado = window.ElDorado || {};

/*
 * ============================================================
 *  IDENTIDAD DE MARCA - CONFIGURACIÓN GLOBAL
 * ============================================================
 *  Un solo interruptor controla el logo principal en TODAS las
 *  vistas (navbar, hero, cargador, "sobre nosotros" y footer).
 *
 *  LOGO_MODE:
 *    - 'classic'  -> 'img/logo.png' en todas las vistas (por defecto)
 *    - 'december' -> 'img/Logo-navidad.png' en todas las vistas
 *    - 'auto'     -> cambia automáticamente en diciembre
 *
 *  Para activar la temporada navideña en todo el sitio:
 *    ElDorado.brand.setMode('december');
 *
 *  También puedes definirlo antes de cargar los scripts con:
 *    window.EL_DORADO_LOGO_MODE = 'december';
 *
 *  El emblema (león dorado) y el favicon se mantienen estables
 *  para conservar la marca compacta de la barra superior.
 * ============================================================
 */
window.ElDorado.brand = (function () {
  'use strict';

  const LOGO_MODE = 'classic';

  const LOGO_PATHS = {
    december: 'img/Logo-navidad.png',
    standard: 'img/logo.png',
    emblem: 'img/Logo solo leon.png',
    favicon: 'img/Logo solo leon.png',
    fallback: 'img/logo.png'
  };

  const MODES = ['classic', 'december', 'auto'];
  let activeMode = LOGO_MODE;

  function seasonForMonth(month) {
    return month === 11 ? 'december' : 'standard';
  }

  function resolveSeason(mode, month) {
    if (mode === 'december') return 'december';
    if (mode === 'classic') return 'standard';
    return seasonForMonth(typeof month === 'number' ? month : new Date().getMonth());
  }

  function primaryPathForSeason(season) {
    return season === 'december' ? LOGO_PATHS.december : LOGO_PATHS.standard;
  }

  function fallbackChainFor(kind, primary) {
    const chains = {
      primary: [primary, LOGO_PATHS.standard, LOGO_PATHS.emblem],
      emblem: [LOGO_PATHS.emblem, LOGO_PATHS.standard]
    };
    return (chains[kind] || [primary, LOGO_PATHS.fallback]).filter(function (path, index, list) {
      return path && list.indexOf(path) === index;
    });
  }

  function attachFallback(img) {
    if (img.dataset.logoFallbackBound === 'true') return;
    img.dataset.logoFallbackBound = 'true';

    img.addEventListener('error', function handleLogoError() {
      let chain = [];
      try {
        chain = JSON.parse(img.dataset.logoFallbackChain || '[]');
      } catch (error) {
        chain = [];
      }

      const current = img.getAttribute('src');
      const index = chain.indexOf(current);
      const next = index >= 0 ? chain[index + 1] : chain[0];

      // Recorre la cadena de respaldo y se detiene cuando no quedan rutas.
      if (next && next !== current) {
        img.setAttribute('src', next);
      } else {
        img.removeEventListener('error', handleLogoError);
      }
    });
  }

  function setImageSource(img, src, kind) {
    img.dataset.logoFallbackChain = JSON.stringify(fallbackChainFor(kind, src));
    attachFallback(img);
    if (img.getAttribute('src') !== src) {
      img.setAttribute('src', src);
    }
  }

  function apply(input) {
    let mode = activeMode;
    let month;

    // Compatibilidad con la API anterior: apply(mes) activa el modo automático.
    if (typeof input === 'number') {
      mode = 'auto';
      month = input;
    } else if (typeof input === 'string') {
      mode = input;
    } else if (input && typeof input === 'object') {
      if (typeof input.mode === 'string') mode = input.mode;
      if (typeof input.month === 'number') month = input.month;
    }

    const season = resolveSeason(mode, month);
    const primary = primaryPathForSeason(season);
    const emblem = LOGO_PATHS.emblem;
    activeMode = mode;

    document.querySelectorAll('[data-logo-role="primary"]').forEach(function (element) {
      if (element.tagName === 'IMG') setImageSource(element, primary, 'primary');
    });

    document.querySelectorAll('[data-logo-role="emblem"]').forEach(function (element) {
      if (element.tagName === 'IMG') setImageSource(element, emblem, 'emblem');
    });

    // El favicon usa siempre el emblema del león para mantener el ícono de la pestaña.
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) favicon.setAttribute('href', LOGO_PATHS.favicon);

    // Marcas de diagnóstico útiles para pruebas o para estilos por temporada.
    document.documentElement.setAttribute('data-logo-season', season);
    document.documentElement.setAttribute('data-logo-mode', mode);

    return { season: season, primary: primary, emblem: emblem, mode: mode };
  }

  function setMode(mode) {
    if (MODES.indexOf(mode) === -1) return apply();
    return apply({ mode: mode });
  }

  function init() {
    // Permite probar temporalmente otro logo desde la consola o antes de cargar:
    //   window.EL_DORADO_LOGO_MODE = 'december'; ElDorado.brand.init();
    //   window.EL_DORADO_FORCE_MONTH = 11; ElDorado.brand.init(); // modo auto
    if (typeof window.EL_DORADO_FORCE_MONTH === 'number') {
      apply({ mode: 'auto', month: window.EL_DORADO_FORCE_MONTH });
      return;
    }
    const mode = window.EL_DORADO_LOGO_MODE || LOGO_MODE;
    apply({ mode: mode });
  }

  return {
    init: init,
    apply: apply,
    setMode: setMode,
    getMode: function () { return activeMode; },
    modes: MODES,
    paths: LOGO_PATHS
  };
})();
