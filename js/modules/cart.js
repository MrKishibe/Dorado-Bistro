window.ElDorado = window.ElDorado || {};

window.ElDorado.cart = (function () {
  const cfg = window.ElDorado.config;
  const STORAGE_KEY = cfg.storageKeys.cart;
  const DELIVERY_KEY = cfg.storageKeys.delivery;
  const WHATSAPP_NUMBER = cfg.whatsappNumber;

  const usdFormat = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const bsFormat = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let root, itemsContainer, fab, countBadges, emptyState, content, totalElement, secondaryTotal, rateNote;
  let whatsappButton, clearButton, noteInput, nameInput, nameError, atLocalBox, atLocalInput, tableWrap, tableInput;
  let orderTypeBlock, localNote, addressWrap, addressInput, addressError;
  let referenceInput, proofWrap, paymentDetails, paymentDetailsText, paymentToggleBtn, paymentToggleLabel;
  let modalElement, modalAdd;

  let cart = [];
  let deliveryMode = 'delivery';
  let showPaymentDetails = false;

  function parsePrice(value) {
    let cleaned = String(value).replace(/[^\d.,-]/g, '');
    if (cleaned.indexOf(',') !== -1) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
    const parsed = Number.parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  function formatUsd(value) { return usdFormat.format(value) + '$'; }
  function formatBs(value) { return 'Bs. ' + bsFormat.format(value); }
  function formatBsInline(value) { return 'Bs. ' + bsFormat.format(value); }
  function getRate() {
    const rate = window.eldoradoPrices ? Number(window.eldoradoPrices.getRate()) : 0;
    return Number.isFinite(rate) && rate > 0 ? rate : 0;
  }
  function getCurrency() {
    const currency = window.eldoradoPrices ? window.eldoradoPrices.getCurrency() : 'usd';
    return currency === 'bs' && getRate() > 0 ? 'bs' : 'usd';
  }
  function formatMoney(value, currency, rate) {
    return currency === 'bs' && rate > 0 ? formatBs(value * rate) : formatUsd(value);
  }

  function loadCart() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(stored)) return [];
      return stored
        .filter(function (item) {
          return item && typeof item.name === 'string' && item.name.trim() &&
            Number.isFinite(Number(item.priceUsd)) && Number(item.priceUsd) > 0 &&
            Number.isFinite(Number(item.qty)) && Number(item.qty) > 0;
        })
        .map(function (item) {
          return {
            name: item.name.trim(),
            priceUsd: Number(item.priceUsd),
            qty: Math.min(99, Math.max(1, Math.round(Number(item.qty)))),
            desc: typeof item.desc === 'string' ? item.desc : '',
            image: typeof item.image === 'string' ? item.image : ''
          };
        });
    } catch (error) { return []; }
  }
  function saveCart() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch (error) {}
  }
  function loadDeliveryMode() {
    try {
      const stored = localStorage.getItem(DELIVERY_KEY);
      return stored === 'pickup' ? 'pickup' : 'delivery';
    } catch (error) { return 'delivery'; }
  }
  function saveDeliveryMode() {
    try { localStorage.setItem(DELIVERY_KEY, deliveryMode); } catch (error) {}
  }

  function getTotalUsd() { return cart.reduce(function (sum, item) { return sum + item.priceUsd * item.qty; }, 0); }
  function getTotalQty() { return cart.reduce(function (sum, item) { return sum + item.qty; }, 0); }

  function pulseCart() {
    if (!fab) return;
    fab.classList.remove('cart-fab-pulse');
    void fab.offsetWidth;
    fab.classList.add('cart-fab-pulse');
  }

  function createCartRow(item, currency, rate) {
    const row = document.createElement('div');
    row.className = 'cart-item';
    row.dataset.name = item.name;

    const image = document.createElement('img');
    image.src = item.image || 'img/logo.png';
    image.alt = item.name;
    image.loading = 'lazy';

    const info = document.createElement('div');
    info.className = 'cart-item-info';

    const top = document.createElement('div');
    top.className = 'cart-item-top';

    const name = document.createElement('div');
    name.className = 'cart-item-name';
    name.textContent = item.name;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'cart-remove';
    remove.dataset.cartAction = 'remove';
    remove.setAttribute('aria-label', 'Eliminar ' + item.name + ' del carrito');
    remove.innerHTML = '<i class="fa fa-trash-alt" aria-hidden="true"></i>';

    top.appendChild(name);
    top.appendChild(remove);

    const unit = document.createElement('div');
    unit.className = 'cart-item-price';
    unit.textContent = formatMoney(item.priceUsd, currency, rate) + ' c/u';

    const bottom = document.createElement('div');
    bottom.className = 'cart-item-bottom';

    const controls = document.createElement('div');
    controls.className = 'cart-qty';

    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.className = 'cart-qty-btn';
    decrease.dataset.cartAction = 'decrease';
    decrease.setAttribute('aria-label', 'Quitar una unidad de ' + item.name);
    decrease.textContent = '−';

    const count = document.createElement('span');
    count.className = 'cart-qty-count';
    count.textContent = String(item.qty);

    const increase = document.createElement('button');
    increase.type = 'button';
    increase.className = 'cart-qty-btn';
    increase.dataset.cartAction = 'increase';
    increase.setAttribute('aria-label', 'Agregar una unidad de ' + item.name);
    increase.textContent = '+';

    controls.appendChild(decrease);
    controls.appendChild(count);
    controls.appendChild(increase);

    const lineTotal = document.createElement('span');
    lineTotal.className = 'cart-item-total';
    lineTotal.textContent = formatMoney(item.priceUsd * item.qty, currency, rate);

    bottom.appendChild(controls);
    bottom.appendChild(lineTotal);

    info.appendChild(top);
    info.appendChild(unit);
    info.appendChild(bottom);

    row.appendChild(image);
    row.appendChild(info);
    return row;
  }

  function getPaymentMethod() {
    const scope = root || document;
    const selected = scope.querySelector('[data-cart-payment]:checked');
    return selected ? selected.value : cfg.payment.methods.mobile;
  }

  function getPaymentDetailsText(method) {
    const pay = cfg.payment;
    if (method === pay.methods.transfer) {
      return [
        'Pagos en Bs (transferencia)',
        'Banco: ' + pay.bank,
        'Cuenta: ' + pay.accountNumber,
        'CI: ' + pay.id
      ].join('\n');
    }
    return [
      'Pagos en Bs (pago móvil)',
      'Banco: ' + pay.bank,
      'Teléfono: ' + pay.phone,
      'CI: ' + pay.id
    ].join('\n');
  }

  function getPaymentCopyText(method) {
    const pay = cfg.payment;
    if (method === pay.methods.transfer) {
      return [
        'Banco: ' + pay.bank,
        'Cuenta: ' + pay.accountNumber,
        'CI: ' + pay.id
      ].join('\n');
    }
    return [
      'Banco: ' + pay.bank,
      'Teléfono: ' + pay.phone,
      'CI: ' + pay.id
    ].join('\n');
  }

  function setFieldError(input, errorEl, message) {
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
  }

  function clearValidation() {
    setFieldError(nameInput, nameError, '');
    setFieldError(addressInput, addressError, '');
    const tableError = root ? root.querySelector('[data-cart-table-error]') : null;
    setFieldError(tableInput, tableError, '');
  }

  function syncCheckoutFields() {
    if (!root) return;
    const isDelivery = deliveryMode === 'delivery';
    const atLocal = Boolean(atLocalInput && atLocalInput.checked && !isDelivery);

    // Dirección y referencia solo aplican al delivery; la mesa solo al local.
    if (addressWrap) addressWrap.hidden = !isDelivery;
    if (tableWrap) tableWrap.hidden = !atLocal;
    if (addressInput) {
      addressInput.disabled = !isDelivery;
      addressInput.required = isDelivery;
    }
    if (tableInput) tableInput.disabled = !atLocal;

    if (atLocalBox) atLocalBox.classList.toggle('is-local', atLocal);
    if (orderTypeBlock) orderTypeBlock.classList.toggle('is-local', atLocal);
    if (localNote) localNote.hidden = !atLocal;

    if (!isDelivery) setFieldError(addressInput, addressError, '');
    if (!atLocal) {
      const tableError = root.querySelector('[data-cart-table-error]');
      setFieldError(tableInput, tableError, '');
    }

    if (paymentToggleBtn) {
      paymentToggleBtn.setAttribute('aria-expanded', showPaymentDetails ? 'true' : 'false');
    }
    if (paymentToggleLabel) {
      paymentToggleLabel.textContent = showPaymentDetails
        ? 'Ocultar datos de pago'
        : 'Pagar por Pago Móvil o Transferencia';
    }
    if (paymentDetails) paymentDetails.hidden = !showPaymentDetails;
    if (proofWrap) proofWrap.hidden = !showPaymentDetails;
    if (paymentDetailsText) {
      paymentDetailsText.textContent = getPaymentDetailsText(getPaymentMethod());
    }
  }

  function renderCart() {
    const rate = getRate();
    const currency = getCurrency();
    const totalQty = getTotalQty();
    const totalUsd = getTotalUsd();

    countBadges.forEach(function (badge) {
      badge.textContent = totalQty > 99 ? '99+' : String(totalQty);
      badge.hidden = totalQty === 0;
    });

    if (fab) {
      fab.setAttribute('aria-label', totalQty
        ? 'Abrir carrito, ' + totalQty + (totalQty === 1 ? ' producto' : ' productos')
        : 'Abrir carrito de compras');
    }

    if (!root) return;

    if (itemsContainer) {
      itemsContainer.replaceChildren();
      cart.forEach(function (item) {
        itemsContainer.appendChild(createCartRow(item, currency, rate));
      });
    }

    const isEmpty = cart.length === 0;
    if (emptyState) emptyState.classList.toggle('d-none', !isEmpty);
    if (content) content.classList.toggle('d-none', isEmpty);
    if (totalElement) totalElement.textContent = formatMoney(totalUsd, currency, rate);
    if (secondaryTotal) {
      if (rate > 0) {
        secondaryTotal.textContent = currency === 'bs'
          ? 'Equivalente: ' + formatUsd(totalUsd)
          : 'Equivalente: ' + formatBs(totalUsd * rate);
      } else {
        secondaryTotal.textContent = '';
      }
    }
    if (rateNote) {
      rateNote.textContent = rate > 0
        ? 'Tasa oficial: ' + formatBs(rate) + ' por $'
        : 'La tasa del dólar no está disponible en este momento.';
    }

    if (whatsappButton) whatsappButton.disabled = isEmpty;
    if (clearButton) clearButton.disabled = isEmpty;

    document.querySelectorAll('[data-cart-delivery]').forEach(function (button) {
      const isActive = button.dataset.cartDelivery === deliveryMode;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('[data-cart-delivery-note]').forEach(function (note) {
      note.hidden = deliveryMode !== 'delivery';
    });

    syncCheckoutFields();
  }

  function addProduct(product, qtyToAdd) {
    if (!product || !product.name || !Number.isFinite(product.priceUsd) || product.priceUsd <= 0) return;
    const qty = Math.min(99, Math.max(1, parseInt(qtyToAdd, 10) || 1));
    const existing = cart.find(function (item) { return item.name === product.name; });
    if (existing) {
      existing.qty = Math.min(99, existing.qty + qty);
      if (product.image) existing.image = product.image;
      if (product.desc) existing.desc = product.desc;
    } else {
      cart.push({
        name: product.name,
        priceUsd: product.priceUsd,
        qty: qty,
        desc: product.desc || '',
        image: product.image || ''
      });
    }
    saveCart();
    renderCart();
    pulseCart();
  }

  function productFromCard(item) {
    const nameElement = item.querySelector('.menu-name');
    const priceElement = item.querySelector('.menu-price');
    if (!nameElement || !priceElement) return null;
    const description = item.querySelector('.menu-desc');
    const image = item.querySelector('img');
    return {
      name: nameElement.textContent.trim(),
      priceUsd: parsePrice(priceElement.dataset.priceUsd || priceElement.textContent),
      desc: description ? description.textContent.trim() : '',
      image: image ? image.getAttribute('src') : ''
    };
  }

  function setupAddButtons() {
    document.querySelectorAll('.menu-add-btn[data-add-name]').forEach(function (button) {
      // Las pizzas solo se agregan desde el modal, nunca desde la tarjeta.
      if (button.closest('.menu-item[data-price-range]')) return;
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        const name = button.getAttribute('data-add-name');
        const priceUsd = parsePrice(button.getAttribute('data-add-price') || '');
        if (!name || !priceUsd) return;
        addProduct({
          name: name,
          priceUsd: priceUsd,
          desc: button.getAttribute('data-add-desc') || '',
          image: button.getAttribute('data-add-image') || ''
        });
        const original = button.innerHTML;
        button.classList.add('is-added');
        button.innerHTML = '<i class="fa fa-check" aria-hidden="true"></i>';
        window.setTimeout(function () {
          button.classList.remove('is-added');
          button.innerHTML = original;
        }, 1400);
      });
    });

    document.querySelectorAll('.menu-item').forEach(function (item) {
      if (item.hasAttribute('data-no-price')) return;
      // Las pizzas abren el modal para elegir tamaño; nunca agregan directo.
      if (item.hasAttribute('data-price-range')) return;
      if (item.querySelector('.menu-add-btn')) return;
      const product = productFromCard(item);
      if (!product) return;
      const holder = item.querySelector('.menu-item-bottom') || item.querySelector('.w-100') || item;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'menu-add-btn';
      button.setAttribute('aria-label', 'Agregar ' + product.name + ' al carrito');
      button.innerHTML = '<i class="fa fa-plus" aria-hidden="true"></i><span>Agregar</span>';
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        addProduct(product);
        button.classList.add('is-added');
        button.innerHTML = '<i class="fa fa-check" aria-hidden="true"></i><span>Agregado</span>';
        window.setTimeout(function () {
          button.classList.remove('is-added');
          button.innerHTML = '<i class="fa fa-plus" aria-hidden="true"></i><span>Agregar</span>';
        }, 1400);
      });
      holder.appendChild(button);
    });
  }

  function setupProductModals() {
    if (!modalElement || !window.bootstrap || !window.bootstrap.Modal) return;
    const modalInstance = window.bootstrap.Modal.getInstance(modalElement) || new window.bootstrap.Modal(modalElement);
    document.querySelectorAll('.menu-item[data-bs-toggle="modal"]').forEach(function (item) {
      item.removeAttribute('data-bs-toggle');
      item.removeAttribute('data-bs-target');
      item.addEventListener('click', function (event) {
        if (event.target.closest('.menu-add-btn')) return;
        modalInstance.show(item);
      });
    });
  }

  function setupModalAdd() {
    if (!modalAdd || !modalElement) return;
    modalAdd.addEventListener('click', function () {
      const nameElement = document.getElementById('menuImageModalName');
      const priceElement = document.getElementById('menuImageModalPrice');
      const description = document.getElementById('menuImageModalDesc');
      const image = document.getElementById('menuImageModalImg');
      const qtyInput = document.getElementById('menuImageModalQty');
      if (!nameElement || !priceElement) return;
      const selection = window.ElDorado.menuModal && typeof window.ElDorado.menuModal.getSelection === 'function'
        ? window.ElDorado.menuModal.getSelection()
        : null;
      const name = selection ? selection.name : nameElement.textContent.trim();
      const priceUsd = selection ? selection.priceUsd : parsePrice(priceElement.dataset.priceUsd || priceElement.textContent);
      const qty = qtyInput ? Math.min(99, Math.max(1, parseInt(qtyInput.value, 10) || 1)) : 1;
      if (!name || !priceUsd) return;
      const desc = selection ? selection.desc : (description ? description.textContent.trim() : '');
      const imageSrc = selection ? selection.image : (image ? image.getAttribute('src') : '');
      addProduct({ name: name, priceUsd: priceUsd, desc: desc, image: imageSrc }, qty);
      if (qtyInput) qtyInput.value = '1';
      if (window.bootstrap && window.bootstrap.Modal) {
        const instance = window.bootstrap.Modal.getInstance(modalElement);
        if (instance) instance.hide();
      }
    });
  }

  function validateBeforeWhatsApp() {
    clearValidation();

    if (!cart.length) {
      window.alert('Tu carrito está vacío. Agrega productos antes de enviar el pedido.');
      return false;
    }

    const customerName = nameInput ? nameInput.value.trim() : '';
    if (nameInput && !customerName) {
      setFieldError(nameInput, nameError, 'Por favor, ingresa tu nombre para continuar con el pedido');
      nameInput.focus();
      return false;
    }

    const isDelivery = deliveryMode === 'delivery';
    const atLocal = !!(atLocalInput && atLocalInput.checked && !isDelivery);

    if (isDelivery) {
      const address = addressInput ? addressInput.value.trim() : '';
      if (addressInput && !address) {
        setFieldError(addressInput, addressError, 'Por favor, ingresa tu dirección o referencia de entrega para el delivery');
        addressInput.focus();
        return false;
      }
    }

    if (atLocal) {
      const table = tableInput ? tableInput.value.trim() : '';
      const tableError = root ? root.querySelector('[data-cart-table-error]') : null;
      if (tableInput && !table) {
        if (tableError) tableError.textContent = 'Por favor, indica el número de mesa.';
        tableInput.classList.add('is-invalid');
        tableInput.focus();
        return false;
      }
    }

    if (showPaymentDetails) {
      const reference = referenceInput ? referenceInput.value.trim() : '';
      if (referenceInput && !reference) {
        const proceed = window.confirm('No ingresaste número de comprobante/referencia. ¿Deseas enviar el pedido como pago pendiente?\n\nPresiona "Aceptar" para enviarlo como pendiente, o "Cancelar" para completar la referencia.');
        if (!proceed) {
          referenceInput.focus();
          return false;
        }
      }
    }

    return true;
  }

  function buildWhatsAppMessage() {
    const rate = getRate();
    const totalUsd = getTotalUsd();
    const customerName = nameInput ? nameInput.value.trim() : '';
    const isDelivery = deliveryMode === 'delivery';
    const atLocal = !!(atLocalInput && atLocalInput.checked && !isDelivery);
    const table = tableInput ? tableInput.value.trim() : '';
    const address = addressInput ? addressInput.value.trim() : '';
    const note = noteInput ? noteInput.value.trim() : '';
    const reference = referenceInput ? referenceInput.value.trim() : '';

    const lines = [];
    lines.push('¡Hola, *El Dorado Bistro*! Quiero hacer este pedido:');
    lines.push('');
    lines.push('*Cliente:* ' + (customerName || 'No indicado'));
    lines.push('*Pedido:*');
    cart.forEach(function (item) {
      const subtotal = item.priceUsd * item.qty;
      lines.push('• ' + item.qty + ' x ' + item.name + ' (' + formatUsd(subtotal) + ')');
    });

    lines.push('');
    if (rate > 0) {
      lines.push('*Total a pagar:* ' + formatUsd(totalUsd) + ' / ' + formatBsInline(totalUsd * rate));
      lines.push('_(Tasa oficial BCV: ' + formatBsInline(rate) + ')_');
    } else {
      lines.push('*Total a pagar:* ' + formatUsd(totalUsd));
    }

    lines.push('');
    let orderType = 'Para recoger';
    if (isDelivery) orderType = 'Delivery';
    else if (atLocal) orderType = 'En el local';
    lines.push('*Tipo de pedido:* ' + orderType);

    if (isDelivery && address) {
      lines.push('*Dirección / Referencia:* ' + address);
    } else if (atLocal && table) {
      lines.push('*Mesa:* ' + table);
    }

    const method = showPaymentDetails ? getPaymentMethod() : 'Pago al recibir / en el local';
    lines.push('*Método de pago:* ' + method);

    if (reference) {
      lines.push('*Estado del pago:* ✅ Pago reportado (Ref: ' + reference + ')');
    } else {
      lines.push('*Estado del pago:* ⚠️ Pago pendiente (Paga al recibir / en el local)');
    }

    if (note) {
      lines.push('*Nota:* ' + note);
    }

    lines.push('');
    lines.push('Pedido enviado desde la página web.');
    return lines.join('\n');
  }

  function bindEvents() {
    if (itemsContainer) {
      itemsContainer.addEventListener('click', function (event) {
        const actionButton = event.target.closest('[data-cart-action]');
        if (!actionButton) return;
        const row = actionButton.closest('.cart-item');
        if (!row) return;
        const name = row.dataset.name;
        const item = cart.find(function (cartItem) { return cartItem.name === name; });
        if (!item) return;
        const action = actionButton.dataset.cartAction;
        if (action === 'increase') { item.qty = Math.min(99, item.qty + 1); }
        else if (action === 'decrease') {
          item.qty -= 1;
          if (item.qty <= 0) cart = cart.filter(function (cartItem) { return cartItem.name !== name; });
        } else if (action === 'remove') {
          cart = cart.filter(function (cartItem) { return cartItem.name !== name; });
        } else { return; }
        saveCart();
        renderCart();
      });
    }

    if (clearButton) {
      clearButton.addEventListener('click', function () {
        if (!cart.length) return;
        if (!window.confirm('¿Quieres vaciar el carrito?')) return;
        cart = [];
        saveCart();
        renderCart();
      });
    }

    if (whatsappButton) {
      whatsappButton.addEventListener('click', function () {
        if (!validateBeforeWhatsApp()) return;
        const url = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(buildWhatsAppMessage());
        window.open(url, '_blank', 'noopener');
        cart = [];
        if (noteInput) noteInput.value = '';
        if (nameInput) nameInput.value = '';
        if (addressInput) addressInput.value = '';
        if (atLocalInput) atLocalInput.checked = false;
        if (tableInput) tableInput.value = '';
        if (referenceInput) referenceInput.value = '';
        const defaultPayment = root ? root.querySelector('[data-cart-payment][value="' + cfg.payment.methods.mobile + '"]') : null;
        if (defaultPayment) defaultPayment.checked = true;
        showPaymentDetails = false;
        clearValidation();
        syncCheckoutFields();
        saveCart();
        renderCart();
      });
    }

    document.querySelectorAll('[data-cart-delivery]').forEach(function (button) {
      button.addEventListener('click', function () {
        const mode = button.dataset.cartDelivery;
        if (mode !== 'delivery' && mode !== 'pickup') return;
        deliveryMode = mode;
        if (mode === 'delivery' && atLocalInput && atLocalInput.checked) {
          atLocalInput.checked = false;
        }
        saveDeliveryMode();
        renderCart();
      });
    });

    if (atLocalInput) {
      atLocalInput.addEventListener('change', function () {
        if (atLocalInput.checked && deliveryMode !== 'pickup') {
          deliveryMode = 'pickup';
          saveDeliveryMode();
          renderCart();
        } else {
          syncCheckoutFields();
        }
      });
    }
    if (nameInput) nameInput.addEventListener('input', function () { setFieldError(nameInput, nameError, ''); });
    if (addressInput) addressInput.addEventListener('input', function () { setFieldError(addressInput, addressError, ''); });
    if (tableInput) tableInput.addEventListener('input', function () {
      tableInput.classList.remove('is-invalid');
      const tableError = root ? root.querySelector('[data-cart-table-error]') : null;
      if (tableError) tableError.textContent = '';
    });

    document.querySelectorAll('[data-cart-payment]').forEach(function (input) {
      input.addEventListener('change', function () { syncCheckoutFields(); });
    });
    if (paymentToggleBtn) {
      paymentToggleBtn.addEventListener('click', function () {
        showPaymentDetails = !showPaymentDetails;
        syncCheckoutFields();
      });
    }
    document.querySelectorAll('[data-copy-payment]').forEach(function (button) {
      button.addEventListener('click', async function () {
        const value = getPaymentCopyText(getPaymentMethod());
        if (!value) return;
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(value);
            copied = true;
          }
        } catch (error) { copied = false; }
        if (!copied) {
          const temp = document.createElement('textarea');
          temp.value = value;
          temp.setAttribute('readonly', '');
          temp.style.position = 'absolute';
          temp.style.left = '-9999px';
          document.body.appendChild(temp);
          temp.select();
          try { copied = document.execCommand('copy'); } catch (error) { copied = false; }
          document.body.removeChild(temp);
        }
        const originalHtml = button.innerHTML;
        button.textContent = copied ? 'Copiado' : 'No se pudo';
        window.setTimeout(function () { button.innerHTML = originalHtml; }, 1400);
      });
    });

    const offcanvasEl = document.getElementById('cartOffcanvas');
    if (offcanvasEl) {
      offcanvasEl.addEventListener('show.bs.offcanvas', renderCart);
    }

    document.addEventListener('eldorado:currency', renderCart);
  }

  function init() {
    root = document.querySelector('[data-cart-root]');
    itemsContainer = root ? root.querySelector('[data-cart-items]') : null;
    fab = document.querySelector('.cart-fab');
    countBadges = document.querySelectorAll('[data-cart-count]');
    emptyState = root ? root.querySelector('[data-cart-empty]') : null;
    content = root ? root.querySelector('[data-cart-content]') : null;
    totalElement = root ? root.querySelector('[data-cart-total]') : null;
    secondaryTotal = root ? root.querySelector('[data-cart-total-secondary]') : null;
    rateNote = root ? root.querySelector('[data-cart-rate-note]') : null;
    whatsappButton = root ? root.querySelector('[data-cart-whatsapp]') : null;
    clearButton = root ? root.querySelector('[data-cart-clear]') : null;
    noteInput = root ? root.querySelector('[data-cart-note]') : null;
    nameInput = root ? root.querySelector('[data-cart-name]') : null;
    nameError = root ? root.querySelector('[data-cart-name-error]') : null;
    atLocalBox = root ? root.querySelector('[data-cart-local-box]') : null;
    atLocalInput = root ? root.querySelector('[data-cart-at-local]') : null;
    tableWrap = root ? root.querySelector('[data-cart-table-wrap]') : null;
    tableInput = root ? root.querySelector('[data-cart-table]') : null;
    orderTypeBlock = root ? root.querySelector('[data-cart-order-type]') : null;
    localNote = root ? root.querySelector('[data-cart-local-note]') : null;
    addressWrap = root ? root.querySelector('[data-cart-address-wrap]') : null;
    addressInput = root ? root.querySelector('[data-cart-address]') : null;
    addressError = root ? root.querySelector('[data-cart-address-error]') : null;
    referenceInput = root ? root.querySelector('[data-cart-reference]') : null;
    proofWrap = root ? root.querySelector('[data-cart-proof-wrap]') : null;
    paymentDetails = root ? root.querySelector('[data-payment-details]') : null;
    paymentDetailsText = root ? root.querySelector('[data-payment-details-text]') : null;
    paymentToggleBtn = root ? root.querySelector('[data-toggle-payment-details]') : null;
    paymentToggleLabel = root ? root.querySelector('[data-payment-toggle-label]') : null;
    modalElement = document.getElementById('menuImageModal');
    modalAdd = document.querySelector('[data-modal-add]');

    cart = loadCart();
    deliveryMode = loadDeliveryMode();
    showPaymentDetails = false;

    bindEvents();
    setupAddButtons();
    setupProductModals();
    setupModalAdd();
    renderCart();
  }

  return { init: init };
})();
