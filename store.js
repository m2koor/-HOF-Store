(() => {
  'use strict';
  const c = window.HOF_CONFIG || {};
  const $ = id => document.getElementById(id);
  const grid = $('product-grid');
  const status = $('catalogue-status');
  const search = $('search');
  const categoryBox = $('category-chips');
  let rows = [];
  let category = 'All';
  let currentImages = [];
  let currentImageIndex = 0;
  let currentProductName = '';
  let zoomLevel = 1;
  let lastFocusedElement = null;
  let previousBodyOverflow = '';
  if ($('year')) {
    $('year').textContent = new Date().getFullYear();
  }
  if (!grid || !status || !search || !categoryBox) {
    console.error('HOF: Required catalogue elements are missing.');
    return;
  }
  if (
    !window.supabase ||
    !c.SUPABASE_URL ||
    !c.SUPABASE_PUBLISHABLE_KEY
  ) {
    status.textContent = 'Catalogue connection is not configured.';
    return;
  }
  const db = window.supabase.createClient(
    c.SUPABASE_URL,
    c.SUPABASE_PUBLISHABLE_KEY
  );
  const naira = value =>
    '₦' + Number(value || 0).toLocaleString('en-NG');
  const safeImages = value =>
    Array.isArray(value)
      ? value.filter(src =>
          typeof src === 'string' &&
          src.trim() &&
          /^https?:\/\//i.test(src.trim())
        )
      : [];
  // BODY SCROLL CONTROL
  function lockBody() {
    if (!document.body.dataset.hofLocked) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.dataset.hofLocked = 'true';
    }
    document.body.style.overflow = 'hidden';
  }
  function unlockBody() {
    if (
      !modal.classList.contains('open') &&
      !lightbox.classList.contains('open')
    ) {
      document.body.style.overflow = previousBodyOverflow;
      delete document.body.dataset.hofLocked;
    }
  }
  // IMAGE FALLBACK
  function setImageFallback(image) {
    image.onerror = () => {
      image.onerror = null;
      image.removeAttribute('src');
      image.style.display = 'none';
      const placeholder = document.createElement('div');
      placeholder.className = 'hof-image-placeholder';
      placeholder.textContent = 'HOF';
      placeholder.setAttribute('aria-label', 'Image unavailable');
      image.insertAdjacentElement('afterend', placeholder);
    };
  }
  function clearImagePlaceholder(parent) {
    parent?.querySelectorAll('.hof-image-placeholder')
      .forEach(el => el.remove());
  }
  // STYLES
  const modalStyle = document.createElement('style');
  modalStyle.textContent = `
    .hof-image-placeholder {
      width: 100%;
      height: 100%;
      min-height: 180px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f2f2f0;
      color: #999;
      font-family: 'Playfair Display', serif;
      font-size: 32px;
      letter-spacing: 4px;
    }
    .hof-modal-thumbs .hof-image-placeholder {
      min-height: 0;
      height: 100%;
      font-size: 12px;
      letter-spacing: 1px;
    }
    .hof-modal,
    .hof-lightbox {
      box-sizing: border-box;
    }
    .hof-modal *,
    .hof-lightbox * {
      box-sizing: border-box;
    }
    .hof-modal {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(0,0,0,.86);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 18px;
      overflow-y: auto;
    }
    .hof-modal.open {
      display: flex;
    }
    .hof-modal-box {
      background: #fff;
      color: #111;
      width: 100%;
      max-width: 760px;
      max-height: 92vh;
      overflow-y: auto;
      position: relative;
      animation: hofAppear .25s ease;
    }
    @keyframes hofAppear {
      from {
        opacity: 0;
        transform: translateY(12px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    .hof-modal-close {
      position: absolute;
      top: 12px;
      right: 12px;
      z-index: 5;
      width: 42px;
      height: 42px;
      border: 0;
      background: #111;
      color: #fff;
      font-size: 25px;
      cursor: pointer;
    }
    .hof-modal-main-image {
      width: 100%;
      height: 65vh;
      max-height: 650px;
      object-fit: contain;
      display: block;
      background: #f5f5f5;
      cursor: zoom-in;
    }
    .hof-modal-main-image:focus-visible {
      outline: 2px solid #111;
      outline-offset: -4px;
    }
    .hof-modal-thumbs {
      display: flex;
      gap: 8px;
      padding: 12px 20px 0;
      overflow-x: auto;
    }
    .hof-modal-thumbs button {
      padding: 0;
      border: 2px solid #ddd;
      background: #fff;
      cursor: pointer;
      flex: 0 0 65px;
      height: 65px;
      opacity: .65;
      overflow: hidden;
    }
    .hof-modal-thumbs button.active {
      border-color: #111;
      opacity: 1;
    }
    .hof-modal-thumbs img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .hof-modal-content {
      padding: 24px;
    }
    .hof-modal-content h2 {
      font-family: 'Playfair Display', serif;
      font-size: 30px;
      margin: 8px 0;
    }
    .hof-modal-category {
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #777;
    }
    .hof-modal-price {
      font-size: 21px;
      font-weight: 700;
      margin: 18px 0;
    }
    .hof-modal-description {
      line-height: 1.8;
      color: #555;
      white-space: pre-wrap;
    }
    .hof-modal-order {
      display: inline-block;
      background: #111;
      color: #fff;
      padding: 15px 22px;
      text-decoration: none;
      margin-top: 18px;
      font-size: 12px;
      letter-spacing: 1px;
      transition: .2s ease;
    }
    .hof-modal-order:hover {
      background: #444;
    }
    .product-card {
      cursor: pointer;
    }
    .product-card:focus-visible {
      outline: 2px solid #111;
      outline-offset: 4px;
    }
    .product-card img {
      display: block;
    }
    .hof-lightbox {
      position: fixed;
      inset: 0;
      z-index: 10001;
      background: rgba(0,0,0,.97);
      display: none;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      padding: 65px 12px 20px;
      touch-action: pan-y;
    }
    .hof-lightbox.open {
      display: flex;
    }
    .hof-lightbox-image {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      transform: scale(1);
      transform-origin: center;
      transition: transform .2s ease;
      cursor: zoom-in;
      user-select: none;
      -webkit-user-drag: none;
    }
    .hof-lightbox-close {
      position: absolute;
      top: 14px;
      right: 15px;
      width: 44px;
      height: 44px;
      border: 1px solid #777;
      color: #fff;
      background: #222;
      font-size: 27px;
      cursor: pointer;
    }
    .hof-lightbox-controls {
      position: absolute;
      top: 14px;
      left: 15px;
      display: flex;
      gap: 7px;
      align-items: center;
    }
    .hof-lightbox-controls button,
    .hof-lightbox-nav {
      min-width: 44px;
      height: 44px;
      padding: 0 12px;
      border: 1px solid #777;
      color: #fff;
      background: #222;
      font-size: 18px;
      cursor: pointer;
    }
    .hof-zoom-level {
      color: #fff;
      font-size: 12px;
      min-width: 45px;
      text-align: center;
    }
    .hof-lightbox-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      z-index: 2;
      width: 46px;
      height: 54px;
      font-size: 25px;
      background: rgba(35,35,35,.85);
    }
    .hof-lightbox-prev {
      left: 12px;
    }
    .hof-lightbox-next {
      right: 12px;
    }
    .hof-lightbox-counter {
      position: absolute;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      color: #fff;
      font-size: 13px;
      letter-spacing: 1px;
      background: rgba(0,0,0,.55);
      padding: 8px 14px;
    }
    .hof-modal button:focus-visible,
    .hof-modal a:focus-visible,
    .hof-lightbox button:focus-visible {
      outline: 2px solid #888;
      outline-offset: 3px;
    }
    @media(max-width:600px) {
      .hof-modal {
        padding: 8px;
      }
      .hof-modal-box {
        max-height: 96vh;
      }
      .hof-modal-main-image {
        height: 55vh;
        max-height: 480px;
      }
      .hof-modal-content {
        padding: 20px;
      }
      .hof-modal-content h2 {
        font-size: 25px;
      }
      .hof-lightbox {
        padding: 70px 8px 15px;
      }
      .hof-lightbox-nav {
        width: 38px;
        height: 46px;
      }
      .hof-lightbox-prev {
        left: 5px;
      }
      .hof-lightbox-next {
        right: 5px;
      }
      .hof-lightbox-controls {
        left: 8px;
        gap: 4px;
      }
      .hof-lightbox-controls button {
        min-width: 38px;
        padding: 0 8px;
      }
      .hof-zoom-level {
        min-width: 38px;
      }
    }
    @media(prefers-reduced-motion:reduce) {
      .hof-modal-box,
      .hof-lightbox-image {
        animation: none;
        transition: none;
      }
    }
  `;
  document.head.append(modalStyle);
  // PRODUCT MODAL
  const modal = document.createElement('div');
  modal.className = 'hof-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Product details');
  modal.setAttribute('aria-hidden', 'true');
  modal.innerHTML = `
    <div class="hof-modal-box">
      <button class="hof-modal-close" type="button"
        aria-label="Close product details">&times;</button>
      <img class="hof-modal-main-image" alt=""
        tabindex="0" role="button"
        aria-label="Enlarge product image">
      <div class="hof-modal-thumbs"></div>
      <div class="hof-modal-content">
        <p class="hof-modal-category"></p>
        <h2></h2>
        <p class="hof-modal-price"></p>
        <p class="hof-modal-description"></p>
        <a class="hof-modal-order" target="_blank"
          rel="noopener noreferrer">
          ORDER ON WHATSAPP ↗
        </a>
      </div>
    </div>
  `;
  document.body.append(modal);
  // FULL-SCREEN IMAGE VIEWER
  const lightbox = document.createElement('div');
  lightbox.className = 'hof-lightbox';
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', 'Product image viewer');
  lightbox.setAttribute('aria-hidden', 'true');
  lightbox.innerHTML = `
    <div class="hof-lightbox-controls">
      <button type="button" data-zoom="out"
        aria-label="Zoom out">−</button>
      <button type="button" data-zoom="in"
        aria-label="Zoom in">+</button>
      <button type="button" data-zoom="reset"
        aria-label="Reset zoom">FIT</button>
      <span class="hof-zoom-level">100%</span>
    </div>
    <button class="hof-lightbox-close" type="button"
      aria-label="Close image">&times;</button>
    <button class="hof-lightbox-nav hof-lightbox-prev"
      type="button" aria-label="Previous image">‹</button>
    <button class="hof-lightbox-nav hof-lightbox-next"
      type="button" aria-label="Next image">›</button>
    <img class="hof-lightbox-image" alt="">
    <span class="hof-lightbox-counter" aria-live="polite"></span>
  `;
  document.body.append(lightbox);
  const lightboxImage =
    lightbox.querySelector('.hof-lightbox-image');
  const zoomText =
    lightbox.querySelector('.hof-zoom-level');
  const counter =
    lightbox.querySelector('.hof-lightbox-counter');
  const previousButton =
    lightbox.querySelector('.hof-lightbox-prev');
  const nextButton =
    lightbox.querySelector('.hof-lightbox-next');
  // ZOOM
  function updateZoom() {
    lightboxImage.style.transform = `scale(${zoomLevel})`;
    lightboxImage.style.cursor =
      zoomLevel > 1 ? 'zoom-out' : 'zoom-in';
    zoomText.textContent =
      `${Math.round(zoomLevel * 100)}%`;
  }
  function setZoom(value) {
    zoomLevel = Math.max(1, Math.min(4, value));
    updateZoom();
  }
  // IMAGE NAVIGATION
  function updateLightboxImage() {
    if (!currentImages.length) return;
    lightboxImage.onerror = () => {
      lightboxImage.onerror = null;
      lightboxImage.removeAttribute('src');
      lightboxImage.alt = 'Product image unavailable';
    };
    lightboxImage.src = currentImages[currentImageIndex];
    lightboxImage.alt =
      `${currentProductName} image ${currentImageIndex + 1}`;
    counter.textContent =
      `${currentImageIndex + 1} / ${currentImages.length}`;
    const multiple = currentImages.length > 1;
    previousButton.style.display = multiple ? 'block' : 'none';
    nextButton.style.display = multiple ? 'block' : 'none';
    setZoom(1);
  }
  function openLightbox() {
    if (!currentImages.length) return;
    updateLightboxImage();
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    lockBody();
    lightbox.querySelector('.hof-lightbox-close').focus();
  }
  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImage.removeAttribute('src');
    unlockBody();
    if (modal.classList.contains('open')) {
      const activeThumb = modal.querySelector(
        '.hof-modal-thumbs button.active'
      );
      const closeButton =
        modal.querySelector('.hof-modal-close');
      const mainImage =
        modal.querySelector('.hof-modal-main-image');
      (activeThumb || closeButton || mainImage)?.focus();
    }
  }
  function showImage(index) {
    if (!currentImages.length) return;
    currentImageIndex =
      (index + currentImages.length) % currentImages.length;
    const mainImage =
      modal.querySelector('.hof-modal-main-image');
    const thumbs =
      modal.querySelectorAll('.hof-modal-thumbs button');
    clearImagePlaceholder(mainImage.parentElement);
    mainImage.style.display = 'block';
    mainImage.removeAttribute('src');
    mainImage.onerror = () => {
      mainImage.onerror = null;
      mainImage.style.display = 'none';
      const placeholder = document.createElement('div');
      placeholder.className = 'hof-image-placeholder';
      placeholder.textContent = 'HOF';
      mainImage.insertAdjacentElement('afterend', placeholder);
    };
    mainImage.src = currentImages[currentImageIndex];
    thumbs.forEach((button, i) => {
      const active = i === currentImageIndex;
      button.classList.toggle('active', active);
      if (active) {
        button.setAttribute('aria-current', 'true');
        button.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest'
        });
      } else {
        button.removeAttribute('aria-current');
      }
    });
    if (lightbox.classList.contains('open')) {
      updateLightboxImage();
    }
  }
  function previousImage() {
    if (currentImages.length > 1) {
      showImage(currentImageIndex - 1);
    }
  }
  function nextImage() {
    if (currentImages.length > 1) {
      showImage(currentImageIndex + 1);
    }
  }
  // ZOOM EVENTS
  lightbox.querySelector('[data-zoom="in"]')
    .addEventListener('click', () => setZoom(zoomLevel + 0.5));
  lightbox.querySelector('[data-zoom="out"]')
    .addEventListener('click', () => setZoom(zoomLevel - 0.5));
  lightbox.querySelector('[data-zoom="reset"]')
    .addEventListener('click', () => setZoom(1));
  lightbox.querySelector('.hof-lightbox-close')
    .addEventListener('click', closeLightbox);
  previousButton.addEventListener('click', previousImage);
  nextButton.addEventListener('click', nextImage);
  lightboxImage.addEventListener('click', () => {
    setZoom(zoomLevel > 1 ? 1 : 2);
  });
  lightbox.addEventListener('click', e => {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });
  // MOBILE SWIPE
  let touchStartX = 0;
  let touchStartY = 0;
  lightbox.addEventListener('touchstart', e => {
    if (!e.touches.length) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  lightbox.addEventListener('touchend', e => {
    if (!e.changedTouches.length || zoomLevel > 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) {
      return;
    }
    dx < 0 ? nextImage() : previousImage();
  }, { passive: true });
  // MODAL CLOSE
  function closeModal() {
    if (lightbox.classList.contains('open')) {
      closeLightbox();
    }
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    unlockBody();
    if (lastFocusedElement) {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }
  modal.querySelector('.hof-modal-close')
    .addEventListener('click', closeModal);
  modal.addEventListener('click', e => {
    if (e.target === modal) {
      closeModal();
    }
  });
  // OPEN PRODUCT
  function openProduct(p) {
    lastFocusedElement = document.activeElement;
    currentImages = safeImages(p.images);
    currentImageIndex = 0;
    currentProductName = p.name || 'HOF Product';
    const mainImage =
      modal.querySelector('.hof-modal-main-image');
    const thumbs =
      modal.querySelector('.hof-modal-thumbs');
    clearImagePlaceholder(mainImage.parentElement);
    mainImage.removeAttribute('src');
    mainImage.style.display =
      currentImages.length ? 'block' : 'none';
    mainImage.alt = currentProductName;
    mainImage.onclick = openLightbox;
    mainImage.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox();
      }
    };
    thumbs.replaceChildren();
    thumbs.style.display =
      currentImages.length > 1 ? 'flex' : 'none';
    currentImages.forEach((src, index) => {
      const button = document.createElement('button');
      const image = document.createElement('img');
      button.type = 'button';
      button.setAttribute(
        'aria-label',
        `View image ${index + 1}`
      );
      image.src = src;
      image.alt = `${currentProductName} image ${index + 1}`;
      image.loading = 'lazy';
      setImageFallback(image);
      button.append(image);
      button.addEventListener('click', () => showImage(index));
      thumbs.append(button);
    });
    if (currentImages.length) {
      showImage(0);
    }
    modal.querySelector('.hof-modal-category').textContent =
      p.category || 'HOF COLLECTION';
    modal.querySelector('.hof-modal-content h2').textContent =
      p.name || '';
    modal.querySelector('.hof-modal-price').textContent =
      `${naira(p.price)} / ${p.unit || 'item'}`;
    modal.querySelector('.hof-modal-description').textContent =
      p.description ||
      'Premium-quality fabric with an elegant finish.';
    const number =
      (c.WHATSAPP_NUMBER || '2348087674813').replace(/\D/g, '');
    const message =
      `Hello HOF, I am interested in ${p.name}. ` +
      'Please share availability and ordering details.';
    const order = modal.querySelector('.hof-modal-order');
    order.href =
      `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    lockBody();
    modal.querySelector('.hof-modal-close').focus();
  }
  // KEYBOARD ACCESSIBILITY
  function trapFocus(container, e) {
    if (e.key !== 'Tab') return;
    const focusable = [
      ...container.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]'
      )
    ].filter(el =>
      !el.hidden && el.getClientRects().length > 0
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (
      !e.shiftKey &&
      document.activeElement === last
    ) {
      e.preventDefault();
      first.focus();
    }
  }
  document.addEventListener('keydown', e => {
    if (lightbox.classList.contains('open')) {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        previousImage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextImage();
      } else {
        trapFocus(lightbox, e);
      }
      return;
    }
    if (modal.classList.contains('open')) {
      if (e.key === 'Escape') {
        closeModal();
      } else {
        trapFocus(modal, e);
      }
    }
  });
  // CATEGORY FILTERS
  function renderCats() {
    categoryBox.replaceChildren();
    const categories = [
      'All',
      ...new Set(
        rows.map(p => p.category).filter(Boolean)
      )
    ];
    categories.forEach(value => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className =
        'chip' + (category === value ? ' active' : '');
      button.textContent = value;
      button.setAttribute(
        'aria-pressed',
        category === value ? 'true' : 'false'
      );
      button.addEventListener('click', () => {
        category = value;
        renderCats();
        render();
      });
      categoryBox.append(button);
    });
  }
  // PRODUCT CATALOGUE
  function render() {
    const query = search.value.trim().toLowerCase();
    const items = rows.filter(p => {
      const matchesCategory =
        category === 'All' || p.category === category;
      const searchableText =
        `${p.name || ''} ${p.category || ''} ${p.description || ''}`
          .toLowerCase();
      return matchesCategory && searchableText.includes(query);
    });
    grid.replaceChildren();
    status.textContent = items.length
      ? `${items.length} product(s) in the collection`
      : rows.length
        ? 'No products match your search.'
        : 'Our collection is being prepared. Please check back soon.';
    items.forEach(p => {
      const card = document.createElement('article');
      card.className = 'product-card';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');
      card.setAttribute(
        'aria-label',
        `View details for ${p.name || 'HOF product'}`
      );
      const media = document.createElement('div');
      media.className = 'product-image';
      const images = safeImages(p.images);
      if (images.length) {
        const image = document.createElement('img');
        image.src = images[0];
        image.alt = p.name || 'HOF product';
        image.loading = 'lazy';
        image.decoding = 'async';
        setImageFallback(image);
        media.append(image);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'hof-image-placeholder';
        placeholder.textContent = 'HOF';
        media.append(placeholder);
      }
      if (p.is_new_arrival) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'NEW ARRIVAL';
        media.append(badge);
      }
      const body = document.createElement('div');
      body.className = 'product-info';
      const cat = document.createElement('p');
      cat.className = 'product-category';
      cat.textContent = p.category || 'HOF COLLECTION';
      const title = document.createElement('h3');
      title.textContent = p.name || 'HOF Product';
      const description = document.createElement('p');
      description.className = 'product-description';
      description.textContent =
        p.description ||
        'Premium-quality fabric with an elegant finish.';
      const price = document.createElement('p');
      price.className = 'product-price';
      price.textContent =
        `${naira(p.price)} / ${p.unit || 'item'}`;
      const link = document.createElement('span');
      link.className = 'text-link';
      link.textContent = 'VIEW PRODUCT DETAILS ↗';
      body.append(cat, title, description, price, link);
      card.append(media, body);
      card.addEventListener('click', () => openProduct(p));
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProduct(p);
        }
      });
      grid.append(card);
    });
  }
  // SEARCH
  search.addEventListener('input', render);
  // LOAD PRODUCTS FROM SUPABASE
  async function loadProducts() {
    status.textContent = 'Loading our collection...';
    try {
      const { data, error } = await db
        .from('products')
        .select(`
          id,
          name,
          price,
          category,
          unit,
          description,
          images,
          is_available,
          is_new_arrival,
          created_at
        `)
        .eq('is_available', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      rows = Array.isArray(data) ? data : [];
      renderCats();
      render();
    } catch (error) {
      console.error('HOF catalogue error:', error);
      rows = [];
      grid.replaceChildren();
      status.textContent =
        'Unable to load the collection. Please try again later.';
    }
  }
  loadProducts();
})();
