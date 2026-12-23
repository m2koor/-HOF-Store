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

  // BASIC PAGE SETUP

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

  // MODAL AND IMAGE VIEWER STYLES

  const modalStyle = document.createElement('style');

  modalStyle.textContent = `
    .hof-modal {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(0,0,0,.85);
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

    @media(max-width:600px) {
      .hof-modal-main-image {
        height: 55vh;
        max-height: 480px;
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
  `;

  document.head.append(modalStyle);

  // PRODUCT DETAILS MODAL

  const modal = document.createElement('div');

  modal.className = 'hof-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Product details');

  modal.innerHTML = `
    <div class="hof-modal-box">
      <button
        class="hof-modal-close"
        type="button"
        aria-label="Close product details">
        &times;
      </button>

      <img class="hof-modal-main-image" alt="">

      <div class="hof-modal-thumbs"></div>

      <div class="hof-modal-content">
        <p class="hof-modal-category"></p>
        <h2></h2>
        <p class="hof-modal-price"></p>
        <p class="hof-modal-description"></p>

        <a
          class="hof-modal-order"
          target="_blank"
          rel="noopener">
          ORDER ON WHATSAPP ↗
        </a>
      </div>
    </div>
  `;

  document.body.append(modal);

  // FULL-SCREEN IMAGE VIEWER

  const lightbox = document.createElement('div');

  lightbox.className = 'hof-lightbox';

  lightbox.innerHTML = `
    <div class="hof-lightbox-controls">
      <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
      <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
      <button type="button" data-zoom="reset">FIT</button>
      <span class="hof-zoom-level">100%</span>
    </div>

    <button
      class="hof-lightbox-close"
      type="button"
      aria-label="Close image">
      &times;
    </button>

    <button
      class="hof-lightbox-nav hof-lightbox-prev"
      type="button"
      aria-label="Previous image">
      ‹
    </button>

    <button
      class="hof-lightbox-nav hof-lightbox-next"
      type="button"
      aria-label="Next image">
      ›
    </button>

    <img class="hof-lightbox-image" alt="">

    <span class="hof-lightbox-counter"></span>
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

  // ZOOM CONTROLS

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

    lightboxImage.src = currentImages[currentImageIndex];

    lightboxImage.alt =
      `${currentProductName} image ${currentImageIndex + 1}`;

    counter.textContent =
      `${currentImageIndex + 1} / ${currentImages.length}`;

    const multiple = currentImages.length > 1;

    previousButton.style.display =
      multiple ? 'block' : 'none';

    nextButton.style.display =
      multiple ? 'block' : 'none';

    setZoom(1);
  }

  function openLightbox() {
    if (!currentImages.length) return;

    updateLightboxImage();

    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lightbox.classList.remove('open');
    lightboxImage.removeAttribute('src');

    document.body.style.overflow =
      modal.classList.contains('open') ? 'hidden' : '';
  }

  function showImage(index) {
    if (!currentImages.length) return;

    currentImageIndex =
      (index + currentImages.length) % currentImages.length;

    const mainImage =
      modal.querySelector('.hof-modal-main-image');

    const thumbnails =
      modal.querySelectorAll('.hof-modal-thumbs button');

    mainImage.src = currentImages[currentImageIndex];

    thumbnails.forEach((button, i) => {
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

  // ZOOM BUTTON EVENTS

  lightbox.querySelector('[data-zoom="in"]')
    .addEventListener('click', () => {
      setZoom(zoomLevel + 0.5);
    });

  lightbox.querySelector('[data-zoom="out"]')
    .addEventListener('click', () => {
      setZoom(zoomLevel - 0.5);
    });

  lightbox.querySelector('[data-zoom="reset"]')
    .addEventListener('click', () => {
      setZoom(1);
    });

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

  // MOBILE SWIPE NAVIGATION

  let touchStartX = 0;
  let touchStartY = 0;

  lightbox.addEventListener('touchstart', e => {
    if (!e.touches.length) return;

    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  lightbox.addEventListener('touchend', e => {
    if (!e.changedTouches.length || zoomLevel > 1) return;

    const differenceX =
      e.changedTouches[0].clientX - touchStartX;

    const differenceY =
      e.changedTouches[0].clientY - touchStartY;

    if (
      Math.abs(differenceX) < 50 ||
      Math.abs(differenceX) < Math.abs(differenceY)
    ) {
      return;
    }

    differenceX < 0 ? nextImage() : previousImage();
  }, { passive: true });

  // CLOSE PRODUCT MODAL

  function closeModal() {
    if (lightbox.classList.contains('open')) {
      closeLightbox();
    }

    modal.classList.remove('open');
    document.body.style.overflow = '';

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

  // KEYBOARD CONTROLS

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
      }

    } else if (
      modal.classList.contains('open') &&
      e.key === 'Escape'
    ) {
      closeModal();
    }
  });

  // OPEN PRODUCT DETAILS

  function openProduct(p) {
    lastFocusedElement = document.activeElement;

    currentImages = Array.isArray(p.images)
      ? p.images.filter(src => typeof src === 'string' && src.trim())
      : [];

    currentImageIndex = 0;
    currentProductName = p.name || 'HOF product';

    const mainImage =
      modal.querySelector('.hof-modal-main-image');

    const thumbs =
      modal.querySelector('.hof-modal-thumbs');

    mainImage.style.display =
      currentImages.length ? 'block' : 'none';

    mainImage.src = currentImages[0] || '';
    mainImage.alt = currentProductName;
    mainImage.onclick = openLightbox;

    thumbs.replaceChildren();

    currentImages.forEach((src, index) => {
      const button = document.createElement('button');
      const image = document.createElement('img');

      image.src = src;
      image.alt =
        `${currentProductName} image ${index + 1}`;

      image.loading = 'lazy';

      button.type = 'button';

      button.setAttribute(
        'aria-label',
        `View image ${index + 1}`
      );

      button.append(image);

      button.addEventListener('click', () => {
        showImage(index);
      });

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
      (c.WHATSAPP_NUMBER || '2348087674813')
        .replace(/\D/g, '');

    const message =
      `Hello HOF, I am interested in ${p.name}. ` +
      'Please share availability and ordering details.';

    const order =
      modal.querySelector('.hof-modal-order');

    order.href =
      `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    modal.querySelector('.hof-modal-close').focus();
  }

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

      card.setAttribute(
        'aria-label',
        `View details for ${p.name}`
      );

      // PRODUCT IMAGE

      const media = document.createElement('div');

      media.className = 'product-image';

      if (p.images?.[0]) {
        const image = document.createElement('img');

        image.src = p.images[0];
        image.alt = p.name || 'HOF product';
        image.loading = 'lazy';

        media.append(image);
      }

      // NEW ARRIVAL BADGE

      if (p.is_new_arrival) {
        const badge = document.createElement('span');

        badge.className = 'badge';
        badge.textContent = 'NEW ARRIVAL';

        media.append(badge);
      }

      // PRODUCT INFORMATION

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

      body.append(
        cat,
        title,
        description,
        price,
        link
      );

      card.append(media, body);

      // OPEN PRODUCT

      card.addEventListener('click', () => {
        openProduct(p);
      });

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

      if (error) {
        throw error;
      }

      rows = data || [];

      renderCats();
      render();

    } catch (error) {
      console.error('HOF catalogue error:', error);

      status.textContent =
        'Unable to load the collection. Please try again later.';
    }
  }

  loadProducts();

})();
