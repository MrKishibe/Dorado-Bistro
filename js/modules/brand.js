window.ElDorado = window.ElDorado || {};

/*
 * ============================================================
 *  LOGOS DE MARCA - AJUSTA AQUÍ LAS RUTAS DE LOS ARCHIVOS
 * ============================================================
 *  Logo principal / circular:
 *    - Diciembre (mes 11)  -> 'img/Logo-navidad.png'
 *    - Enero a noviembre   -> 'img/logo.png'
 *
 *  Emblema / ícono de la marca (barra superior, favicon y footer):
 *    - 'img/Logo solo leon.png'  (león dorado en PNG transparente)
 *
 *  Favicon:
 *    - 'img/Logo solo leon.png'
 *
 *  Fallback seguro si algún archivo no carga:
 *    - El logo principal cae a 'img/logo.png' y luego al emblema.
 *    - El emblema cae a 'img/logo.png' como último recurso.
 *
 *  Para usar otros nombres o ubicaciones, edita únicamente el
 *  objeto LOGO_PATHS que aparece justo debajo.
 * ============================================================
 */
window.ElDorado.brand = (function () {
  'use strict';

  const LOGO_PATHS = {
    december: 'img/Logo-navidad.png',
    standard: 'img/logo.png',
    emblem: 'img/Logo solo leon.png',
    favicon: 'img/Logo solo leon.png',
    fallback: 'img/logo.png'
  };

  function seasonForMonth(month) {
    return month === 11 ? 'december' : 'standard';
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

  function apply(month) {
    const targetMonth = typeof month === 'number' ? month : new Date().getMonth();
    const season = seasonForMonth(targetMonth);
    const primary = primaryPathForSeason(season);
    const emblem = LOGO_PATHS.emblem;

    document.querySelectorAll('[data-logo-role="primary"]').forEach(function (element) {
      if (element.tagName === 'IMG') setImageSource(element, primary, 'primary');
    });

    document.querySelectorAll('[data-logo-role="emblem"]').forEach(function (element) {
      if (element.tagName === 'IMG') setImageSource(element, emblem, 'emblem');
    });

    // El favicon usa siempre el emblema del león para mantener el ícono de la pestaña.
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) favicon.setAttribute('href', LOGO_PATHS.favicon);

    // Marca de diagnóstico útil para pruebas o para estilos por temporada.
    document.documentElement.setAttribute('data-logo-season', season);

    return { season: season, primary: primary, emblem: emblem };
  }

  function init() {
    // Para probar el logo de enero a noviembre desde la consola:
    //   window.EL_DORADO_FORCE_MONTH = 0; ElDorado.brand.init();
    const forcedMonth = window.EL_DORADO_FORCE_MONTH;
    apply(typeof forcedMonth === 'number' ? forcedMonth : undefined);
  }

  return {
    init: init,
    apply: apply,
    paths: LOGO_PATHS
  };
})();
