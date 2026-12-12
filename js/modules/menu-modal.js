window.ElDorado = window.ElDorado || {};

window.ElDorado.menuModal = (function () {
  const PIZZA_SIZES = [
    { key: 'm', name: 'Mediana' },
    { key: 'f', name: 'Familiar' },
    { key: 'g', name: 'Grande' }
  ];
  const usdFormat = new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  // Estado del producto abierto. Se reconstruye por completo en cada apertura
  // para que no queden tamaños ni precios de la tarjeta anterior.
  let current = null;

  function selectedSize() {
    if (!current || !current.isPizza) return null;
    return PIZZA_SIZES.filter(function (size) {
      return size.key === current.size;
    })[0] || null;
  }

  // Expone la selección actual para que el carrito agregue exactamente el
  // tamaño elegido y no el precio base de la tarjeta.
  function getSelection() {
    if (!current || !current.isPizza) return null;
    const size = selectedSize();
    if (!size) return null;
    const priceUsd = current.prices[size.key];
    if (!Number.isFinite(priceUsd) || priceUsd <= 0) return null;
    return {
      name: current.name + ' (' + size.name + ')',
      priceUsd: priceUsd,
      desc: current.desc,
      image: current.image
    };
  }

  function init() {
    const modal = document.getElementById('menuImageModal');
    if (!modal) return;

    const qtyInput = modal.querySelector('#menuImageModalQty');
    const addButton = modal.querySelector('[data-modal-add]');
    const addButtonHtml = addButton ? addButton.innerHTML : '';
    const modalPrice = modal.querySelector('#menuImageModalPrice');
    const sizesBox = modal.querySelector('#menuImageModalSizes');
    const sizeButtons = Array.prototype.slice.call(modal.querySelectorAll('[data-modal-size]'));

    function parsePrice(value) {
      const prices = window.eldoradoPrices;
      if (prices && typeof prices.parsePrice === 'function') {
        return prices.parsePrice(value);
      }
      let cleaned = String(value).replace(/[^\d.,-]/g, '');
      if (cleaned.indexOf(',') !== -1) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      }
      const parsed = Number.parseFloat(cleaned);
      return Number.isFinite(parsed) ? parsed : 0;
    }

    function formatUsd(value) {
      const number = Number(value);
      if (!Number.isFinite(number)) return '';
      return usdFormat.format(number) + '$';
    }

    function formatMoney(usd) {
      const prices = window.eldoradoPrices;
      const number = Number(usd);
      if (!Number.isFinite(number)) return '';
      if (prices && prices.getCurrency() === 'bs' && prices.getRate() > 0) {
        return prices.formatBs(number * prices.getRate());
      }
      return formatUsd(number);
    }

    function paintSizeButtons() {
      if (!current || !current.isPizza) return;
      sizeButtons.forEach(function (button) {
        const size = PIZZA_SIZES.filter(function (candidate) {
          return candidate.key === button.dataset.modalSize;
        })[0];
        if (!size) return;

        const nameEl = button.querySelector('.product-size-name');
        const priceEl = button.querySelector('.product-size-price');
        if (nameEl) nameEl.textContent = size.name;
        if (priceEl) priceEl.textContent = formatMoney(current.prices[size.key]);

        const active = size.key === current.size;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    function paintPrice() {
      if (!current || !modalPrice) return;

      if (current.isInternal) {
        modalPrice.textContent = 'Precio proporcionado al interno';
        modalPrice.dataset.priceUsd = '';
        return;
      }

      if (current.isPizza) {
        const size = selectedSize();
        if (!size) return;
        const price = current.prices[size.key];
        modalPrice.textContent = formatMoney(price);
        modalPrice.dataset.priceUsd = formatUsd(price);
        return;
      }

      modalPrice.textContent = formatMoney(current.priceUsd);
      modalPrice.dataset.priceUsd = formatUsd(current.priceUsd);
    }

    function selectSize(key) {
      if (!current || !current.isPizza) return;
      if (!Object.prototype.hasOwnProperty.call(current.prices, key)) return;
      if (!(current.prices[key] > 0)) return;
      current.size = key;
      paintSizeButtons();
      paintPrice();
    }

    function pizzaPricesFromItem(item) {
      const prices = {};
      PIZZA_SIZES.forEach(function (size) {
        prices[size.key] = parsePrice(item.getAttribute('data-pizza-price-' + size.key));
      });
      return prices;
    }

    function clampQty(value) {
      const n = parseInt(value, 10);
      if (!Number.isFinite(n) || n < 1) return 1;
      return Math.min(99, n);
    }
    function setQty(value) {
      if (qtyInput) qtyInput.value = String(clampQty(value));
    }

    modal.querySelectorAll('[data-modal-qty]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const currentQty = qtyInput ? clampQty(qtyInput.value) : 1;
        setQty(btn.dataset.modalQty === 'plus' ? currentQty + 1 : currentQty - 1);
      });
    });
    if (qtyInput) {
      qtyInput.addEventListener('input', function () { setQty(qtyInput.value); });
    }

    sizeButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        selectSize(button.dataset.modalSize);
      });
    });

    // Al cambiar entre $ y Bs se repintan el precio principal y las opciones.
    document.addEventListener('eldorado:currency', function () {
      if (!current) return;
      if (current.isPizza) paintSizeButtons();
      paintPrice();
    });

    modal.addEventListener('show.bs.modal', function (event) {
      const trigger = event.relatedTarget;
      if (!trigger) return;

      const item = trigger.closest('.menu-item');
      if (!item) return;

      function text(selector) {
        const element = item.querySelector(selector);
        return element ? element.textContent.trim() : '';
      }

      const priceElement = item.querySelector('.menu-price');
      const name = text('.menu-name');
      const priceText = priceElement ? priceElement.textContent.trim() : '';
      const priceUsd = parsePrice(priceElement ? (priceElement.dataset.priceUsd || priceText) : '');
      const description = text('.menu-desc').replace(/^\(+|\)+$/g, '').trim();
      const itemImage = item.querySelector('img');
      const modalImage = modal.querySelector('#menuImageModalImg');
      const categoryEl = modal.querySelector('#menuImageModalCategory');
      const isInternal = trigger.hasAttribute('data-no-price') || item.hasAttribute('data-no-price');
      const hasRange = trigger.hasAttribute('data-price-range') || item.hasAttribute('data-price-range');
      const prices = hasRange ? pizzaPricesFromItem(item) : null;
      const isPizza = Boolean(hasRange && PIZZA_SIZES.every(function (size) {
        return prices[size.key] > 0;
      }));

      current = {
        name: name,
        desc: description,
        image: itemImage ? itemImage.getAttribute('src') : '',
        priceUsd: priceUsd,
        isInternal: isInternal,
        isPizza: isPizza,
        prices: isPizza ? prices : null,
        size: 'm'
      };

      const pane = item.closest('.tab-pane');
      const paneId = pane ? pane.id : '';
      const categoryMap = {
        'entradas': 'Entradas',
        'ensaladas': 'Ensaladas',
        'carnes': 'Pollos, carnes y parrillas',
        'pastas': 'Pastas',
        'pizzas': 'Pizzas',
        'sushi': 'Sushi',
        'promociones': 'Promociones · Solo delivery',
        'bebidas': 'Cócteles y bebidas',
        'postres': 'Postres',
        'interno': 'Precio proporcionado al interno'
      };
      if (categoryEl) categoryEl.textContent = categoryMap[paneId] || 'Producto';

      modal.querySelector('#menuImageModalName').textContent = name;
      modal.querySelector('#menuImageModalDesc').textContent = description;
      modalImage.src = current.image;
      modalImage.alt = name;

      if (sizesBox) sizesBox.hidden = !isPizza;
      if (isPizza) paintSizeButtons();
      paintPrice();
      setQty(1);

      if (addButton) {
        const blocked = isInternal;
        addButton.disabled = blocked;
        addButton.classList.toggle('is-disabled', blocked);
        if (isInternal) {
          addButton.innerHTML = '<i class="fa fa-info-circle me-2" aria-hidden="true"></i>Consultar precio';
        } else {
          addButton.innerHTML = addButtonHtml;
        }
      }
    });

    document.querySelectorAll('.menu-item[data-bs-toggle="modal"]').forEach(function (item) {
      item.addEventListener('keydown', function (event) {
        if (event.target !== item) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          item.click();
        }
      });
    });
  }

  return { init: init, getSelection: getSelection };
})();
