/* ============================================
   CONCRETO. — Global Loading Screen
   ============================================ */
(function () {
  const MIN_VISIBLE_MS = 600;
  const MAX_VISIBLE_MS = 4000;
  const start = Date.now();
  let hidden = false;

  function createLoader() {
    if (document.getElementById('siteLoader')) return document.getElementById('siteLoader');
    const loader = document.createElement('div');
    loader.id = 'siteLoader';
    loader.className = 'site-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-live', 'polite');
    loader.innerHTML = `
      <div class="site-loader__grain" aria-hidden="true"></div>
      <div class="site-loader__inner">
        <span class="site-loader__eyebrow">São Paulo / Streetwear</span>
        <strong class="site-loader__brand">CONCRETO.</strong>
        <div class="site-loader__bar" aria-hidden="true"><span></span></div>
        <p>Carregando experiência</p>
      </div>
    `;
    document.body.prepend(loader);
    document.documentElement.classList.add('is-loading-site');
    return loader;
  }

  function hideLoading() {
    if (hidden) return;
    hidden = true;
    const loader = document.getElementById('siteLoader');
    if (!loader) return;
    loader.classList.add('is-hidden');
    document.documentElement.classList.remove('is-loading-site');
    window.setTimeout(() => loader.remove(), 650);
  }

  function requestHide() {
    const elapsed = Date.now() - start;
    window.setTimeout(hideLoading, Math.max(0, MIN_VISIBLE_MS - elapsed));
  }

  window.CONCRETO_LOADER = { showLoading: createLoader, hideLoading: requestHide, forceHideLoading: hideLoading };

  if (document.body) createLoader();
  else document.addEventListener('DOMContentLoaded', createLoader, { once: true });

  window.addEventListener('load', requestHide, { once: true });
  window.setTimeout(hideLoading, MAX_VISIBLE_MS);
})();

/* ============================================
   CONCRETO. — Main JavaScript
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {

  // ============================================
  // HEADER — Scroll behavior
  // ============================================
  const header = document.querySelector('.header');
  if (header) {
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
      const scrollY = window.scrollY;
      if (scrollY > 50) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
      lastScroll = scrollY;
    });
  }

  // ============================================
  // MOBILE MENU
  // ============================================
  const hamburger = document.querySelector('.hamburger');
  const mobileMenu = document.querySelector('.mobile-menu');
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      hamburger.classList.toggle('active');
      mobileMenu.classList.toggle('active');
      document.body.classList.toggle('no-scroll');
    });

    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.classList.remove('active');
        mobileMenu.classList.remove('active');
        document.body.classList.remove('no-scroll');
      });
    });
  }

  // ============================================
  // SEARCH OVERLAY
  // ============================================
  const searchBtn = document.querySelector('[data-search-toggle]');
  const searchOverlay = document.querySelector('.search-overlay');
  const searchClose = document.querySelector('.search-overlay__close');
  const searchInput = document.querySelector('.search-overlay__input');

  if (searchBtn && searchOverlay) {
    searchBtn.addEventListener('click', () => {
      searchOverlay.classList.add('active');
      document.body.classList.add('no-scroll');
      setTimeout(() => searchInput?.focus(), 300);
    });

    const closeSearch = () => {
      searchOverlay.classList.remove('active');
      document.body.classList.remove('no-scroll');
    };

    searchClose?.addEventListener('click', closeSearch);

    searchOverlay.addEventListener('click', (e) => {
      if (e.target === searchOverlay) closeSearch();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && searchOverlay.classList.contains('active')) {
        closeSearch();
      }
    });
  }

  // ============================================
  // HERO SLIDER
  // ============================================
  const heroSlides = document.querySelectorAll('.hero__slide');
  const heroPrev = document.querySelector('[data-hero-prev]');
  const heroNext = document.querySelector('[data-hero-next]');

  if (heroSlides.length > 1) {
    let currentSlide = 0;

    const showSlide = (index) => {
      heroSlides.forEach(s => s.classList.remove('active'));
      heroSlides[index].classList.add('active');
    };

    const nextSlide = () => {
      currentSlide = (currentSlide + 1) % heroSlides.length;
      showSlide(currentSlide);
    };

    const prevSlide = () => {
      currentSlide = (currentSlide - 1 + heroSlides.length) % heroSlides.length;
      showSlide(currentSlide);
    };

    heroNext?.addEventListener('click', nextSlide);
    heroPrev?.addEventListener('click', prevSlide);

    // Auto-advance every 6 seconds
    setInterval(nextSlide, 6000);
  }

  // ============================================
  // PRODUCT GALLERY (Product Page)
  // ============================================
  const galleryThumbs = document.querySelectorAll('.product-gallery__thumb');
  const galleryMain = document.querySelector('.product-gallery__main img');

  if (galleryThumbs.length && galleryMain) {
    galleryThumbs.forEach(thumb => {
      thumb.addEventListener('click', () => {
        galleryThumbs.forEach(t => t.classList.remove('active'));
        thumb.classList.add('active');
        const src = thumb.querySelector('img')?.getAttribute('data-full') || thumb.querySelector('img')?.src;
        galleryMain.src = src;
      });
    });
  }

  // ============================================
  // SIZE SELECTOR
  // ============================================
  document.querySelectorAll('.size-option:not(.disabled)').forEach(option => {
    option.addEventListener('click', () => {
      option.parentElement.querySelectorAll('.size-option').forEach(s => s.classList.remove('active'));
      option.classList.add('active');
    });
  });

  // ============================================
  // COLOR SELECTOR
  // ============================================
  document.querySelectorAll('.color-option').forEach(option => {
    option.addEventListener('click', () => {
      option.parentElement.querySelectorAll('.color-option').forEach(c => c.classList.remove('active'));
      option.classList.add('active');
    });
  });

  // ============================================
  // QUANTITY CONTROL
  // ============================================
  document.querySelectorAll('.quantity-control').forEach(control => {
    const input = control.querySelector('input');
    const minus = control.querySelector('[data-qty-minus]');
    const plus = control.querySelector('[data-qty-plus]');

    if (input && minus && plus) {
      minus.addEventListener('click', () => {
        let val = parseInt(input.value) || 1;
        if (val > 1) input.value = val - 1;
      });

      plus.addEventListener('click', () => {
        let val = parseInt(input.value) || 1;
        if (val < 99) input.value = val + 1;
      });
    }
  });

  // ============================================
  // PRODUCT TABS
  // ============================================
  document.querySelectorAll('.product-tabs').forEach(tabsContainer => {
    const btns = tabsContainer.querySelectorAll('.product-tabs__btn');
    const panels = tabsContainer.querySelectorAll('.product-tabs__panel');

    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        btns.forEach(b => b.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        tabsContainer.querySelector(`[data-panel="${target}"]`)?.classList.add('active');
      });
    });
  });

  // ============================================
  // CART SIMULATION
  // ============================================
  let cartCount = 0;
  const cartBadges = document.querySelectorAll('.header__badge[data-cart-count]');

  const updateCartBadge = () => {
    cartBadges.forEach(badge => {
      badge.textContent = cartCount;
      badge.style.display = cartCount > 0 ? 'flex' : 'none';
    });
  };

  document.querySelectorAll('[data-add-cart]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      cartCount++;
      updateCartBadge();

      // Visual feedback
      btn.textContent = 'Adicionado ✓';
      btn.style.background = '#27ae60';
      setTimeout(() => {
        btn.textContent = btn.dataset.originalText || 'Adicionar ao Carrinho';
        btn.style.background = '';
      }, 1500);
    });
  });

  // Cart item removal
  document.querySelectorAll('.cart-item__remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.cart-item');
      item.style.opacity = '0';
      item.style.transform = 'translateX(-20px)';
      item.style.transition = '0.3s ease';
      setTimeout(() => item.remove(), 300);
    });
  });

  // ============================================
  // CATALOG FILTERS (Visual)
  // ============================================
  const filterToggles = document.querySelectorAll('.filter-group__title');
  filterToggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      toggle.parentElement.classList.toggle('collapsed');
    });
  });

  // Mobile filter toggle
  const filterToggleBtn = document.querySelector('[data-filter-toggle]');
  const filtersPanel = document.querySelector('.filters');
  if (filterToggleBtn && filtersPanel) {
    filterToggleBtn.addEventListener('click', () => {
      if (filtersPanel.classList.contains('catalog-enhanced')) return;
      filtersPanel.classList.toggle('active');
    });
  }

  // ============================================
  // FADE-IN ON SCROLL
  // ============================================
  const fadeElements = document.querySelectorAll('.fade-in');
  if (fadeElements.length) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    fadeElements.forEach(el => observer.observe(el));
  }

  // ============================================
  // ADMIN SIDEBAR TOGGLE (Mobile)
  // ============================================
  const adminToggle = document.querySelector('[data-admin-sidebar-toggle]');
  const adminSidebar = document.querySelector('.admin-sidebar');

  if (adminToggle && adminSidebar) {
    adminToggle.addEventListener('click', () => {
      adminSidebar.classList.toggle('active');
    });
  }

  // ============================================
  // ADMIN MODAL
  // ============================================
  document.querySelectorAll('[data-modal-open]').forEach(trigger => {
    trigger.addEventListener('click', () => {
      const target = document.querySelector(trigger.dataset.modalOpen);
      target?.classList.add('active');
      document.body.classList.add('no-scroll');
    });
  });

  document.querySelectorAll('[data-modal-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-overlay');
      modal?.classList.remove('active');
      document.body.classList.remove('no-scroll');
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        document.body.classList.remove('no-scroll');
      }
    });
  });

  // ============================================
  // ADMIN — ANIMATED CHART BARS
  // ============================================
  const chartBars = document.querySelectorAll('.chart-bar');
  if (chartBars.length) {
    const chartObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const bars = entry.target.querySelectorAll('.chart-bar');
          bars.forEach((bar, i) => {
            setTimeout(() => {
              bar.style.height = bar.dataset.height || bar.style.height;
            }, i * 60);
          });
          chartObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });

    const chartContainer = document.querySelector('.chart-placeholder');
    if (chartContainer) chartObserver.observe(chartContainer);
  }

  // ============================================
  // SMOOTH SCROLL FOR ANCHOR LINKS
  // ============================================
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // ============================================
  // WISHLIST TOGGLE
  // ============================================
  document.querySelectorAll('.product-card__wishlist').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.toggle('active');
      const svg = btn.querySelector('svg');
      if (btn.classList.contains('active')) {
        svg.style.fill = 'var(--black)';
      } else {
        svg.style.fill = 'none';
      }
    });
  });

  // ============================================
  // LOGIN/REGISTER TOGGLE
  // ============================================
  const loginToggle = document.querySelector('[data-login-toggle]');
  const registerToggle = document.querySelector('[data-register-toggle]');
  const loginForm = document.querySelector('[data-login-form]');
  const registerForm = document.querySelector('[data-register-form]');

  if (loginToggle && registerToggle) {
    loginToggle.addEventListener('click', (e) => {
      e.preventDefault();
      registerForm?.style && (registerForm.style.display = 'none');
      loginForm?.style && (loginForm.style.display = 'flex');
    });

    registerToggle.addEventListener('click', (e) => {
      e.preventDefault();
      loginForm?.style && (loginForm.style.display = 'none');
      registerForm?.style && (registerForm.style.display = 'flex');
    });
  }

  // ============================================
  // NEWSLETTER FORM
  // ============================================
  const newsletterForm = document.querySelector('.newsletter__form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = newsletterForm.querySelector('input');
      const submit = newsletterForm.querySelector('button');
      if (input.value.includes('@')) {
        submit.textContent = 'INSCRITO ✓';
        submit.style.background = '#27ae60';
        submit.style.color = '#fff';
        input.value = '';
        setTimeout(() => {
          submit.textContent = 'INSCREVER';
          submit.style.background = '';
          submit.style.color = '';
        }, 2500);
      }
    });
  }

  // ============================================
  // COLOR SWATCHES IN FILTERS
  // ============================================
  document.querySelectorAll('.color-swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      swatch.classList.toggle('active');
    });
  });

  // ============================================
  // COUPON CODE
  // ============================================
  const couponBtn = document.querySelector('.cart-summary__coupon button');
  if (couponBtn) {
    couponBtn.addEventListener('click', () => {
      const input = couponBtn.previousElementSibling;
      if (input.value.trim()) {
        couponBtn.textContent = 'APLICADO ✓';
        setTimeout(() => {
          couponBtn.textContent = 'APLICAR';
        }, 2000);
      }
    });
  }

  // ============================================
  // ADMIN TABLE ROW SELECTION
  // ============================================
  document.querySelectorAll('.admin-table input[type="checkbox"]').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      const row = checkbox.closest('tr');
      if (checkbox.checked) {
        row.style.background = 'var(--gray-100)';
      } else {
        row.style.background = '';
      }
    });
  });

});

// CONCRETO final interactions
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-contact-form]').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const btn = form.querySelector('button');
      const old = btn.textContent;
      btn.textContent = 'Mensagem enviada ✓';
      setTimeout(()=>btn.textContent=old,2200);
    });
  });
  document.querySelectorAll('.product-card__wishlist').forEach(btn => {
    btn.addEventListener('click', e => {
      if (btn.hasAttribute('data-wishlist-product')) return;
      e.preventDefault();
      btn.classList.toggle('active');
      btn.style.background = btn.classList.contains('active') ? '#000' : '';
      btn.style.color = btn.classList.contains('active') ? '#fff' : '';
    });
  });
});

/* ============================================
   CONCRETO. — Full Stack Integration Layer
   API real + modo demo quando o backend não estiver aberto
   ============================================ */
(function () {
  // Integração legada desativada: o fluxo real de carrinho/checkout agora é controlado por assets/js/app.js + cartService.js.
  // Mantê-la ativa fazia o checkout ler chaves antigas do localStorage e podia exibir produtos de teste.
  return;

  const API_BASE = window.CONCRETO_API_URL || `${location.origin}/api`;
  const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const state = {
    token: localStorage.getItem('concreto_token') || '',
    user: JSON.parse(localStorage.getItem('concreto_user') || 'null'),
    localCart: JSON.parse(localStorage.getItem('concreto_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('concreto_wishlist') || '[]')
  };

  async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Erro ao comunicar com a API.');
    return data;
  }
  function saveCart() { localStorage.setItem('concreto_cart', JSON.stringify(state.localCart)); updateBadges(); }
  function saveAuth(data) {
    state.token = data.token; state.user = data.user;
    localStorage.setItem('concreto_token', data.token); localStorage.setItem('concreto_user', JSON.stringify(data.user));
  }
  function notify(message, type = 'ok') {
    let el = document.querySelector('.concreto-toast');
    if (!el) { el = document.createElement('div'); el.className = 'concreto-toast'; document.body.appendChild(el); }
    el.textContent = message; el.dataset.type = type; el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 2600);
  }
  function updateBadges() {
    const qty = state.localCart.reduce((s, i) => s + Number(i.quantity || 0), 0);
    document.querySelectorAll('[data-cart-count]').forEach(b => { b.textContent = qty; b.style.display = qty ? 'flex' : 'none'; });
  }
  function productImage(p) { return (p.images && p.images[0]) || 'assets/img/product-placeholder.jpg'; }
  function productCard(p) {
    const price = p.salePrice ? `<span class="product-card__price"><del>${money(p.price)}</del> ${money(p.salePrice)}</span>` : `<span class="product-card__price">${money(p.price)}</span>`;
    const tag = p.isSale ? '<span class="product-card__tag product-card__tag--sale">Promo</span>' : (p.isNew ? '<span class="product-card__tag">Novo</span>' : '');
    return `<a href="produto.html?slug=${encodeURIComponent(p.slug)}" class="product-card" data-product-card data-category="${p.categorySlug || ''}">
      <div class="product-card__image-wrap">${tag}<img src="${productImage(p)}" alt="${p.name}" class="product-card__image" onerror="this.src='assets/img/product-placeholder.jpg'">
        <div class="product-card__actions"><button class="product-card__quick-btn" data-add-cart data-id="${p.id}" data-slug="${p.slug}">Adicionar</button><button class="product-card__wishlist" data-wishlist="${p.id}" aria-label="Favoritar">♡</button></div>
      </div><div class="product-card__info"><span class="product-card__category">${p.category || ''}</span><span class="product-card__name">${p.name}</span>${price}</div></a>`;
  }
  async function loadProductsIntoPage() {
    const grid = document.querySelector('.products-grid');
    if (!grid) return;
    try {
      const params = new URLSearchParams(location.search); const cat = params.get('cat'); const q = params.get('q');
      const query = new URLSearchParams(); if (cat) query.set('category', cat); if (q) query.set('q', q); if (location.pathname.endsWith('index.html') || location.pathname === '/') query.set('featured', 'true');
      const { products } = await api(`/products?${query.toString()}`);
      if (products.length) grid.innerHTML = products.map(productCard).join('');
    } catch (err) { console.warn('API indisponível; mantendo catálogo estático.', err.message); }
  }
  async function loadProductPage() {
    if (!location.pathname.includes('produto.html')) return;
    const slug = new URLSearchParams(location.search).get('slug'); if (!slug) return;
    try {
      const { product } = await api(`/products/${slug}`);
      document.title = `${product.name} — CONCRETO.`;
      document.querySelector('.product-info__category')?.replaceChildren(document.createTextNode(product.category || 'Produto'));
      document.querySelector('.product-info__title')?.replaceChildren(document.createTextNode(product.name));
      document.querySelector('.product-info__price')?.replaceChildren(document.createTextNode(money(product.salePrice || product.price)));
      const desc = document.querySelector('.product-info__desc'); if (desc) desc.textContent = product.description || product.shortDescription || '';
      const main = document.querySelector('.product-gallery__main img'); if (main) main.src = productImage(product);
      document.querySelectorAll('[data-add-cart]').forEach(btn => { btn.dataset.id = product.id; btn.dataset.slug = product.slug; });
    } catch (err) { notify(err.message, 'error'); }
  }
  function addLocalCart(product, quantity = 1, size = '', color = '') {
    const key = `${product.id}|${size}|${color}`;
    const existing = state.localCart.find(i => i.key === key);
    if (existing) existing.quantity += quantity;
    else state.localCart.push({ key, productId: product.id, slug: product.slug, name: product.name, image: productImage(product), quantity, size, color, unitPrice: Number(product.salePrice || product.price) });
    saveCart();
  }
  async function wireCartButtons() {
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-add-cart]'); if (!btn) return;
      e.preventDefault(); e.stopPropagation();
      const id = btn.dataset.id || btn.dataset.slug;
      if (!id) return notify('Produto sem ID. Rode o backend e seed para habilitar.', 'error');
      try {
        const { product } = await api(`/products/${id}`);
        const size = document.querySelector('.size-option.active')?.textContent?.trim() || 'M';
        const color = document.querySelector('.color-option.active')?.getAttribute('title') || document.querySelector('.color-option.active')?.textContent?.trim() || 'Preto';
        const qty = Number(document.querySelector('.quantity-control input')?.value || 1);
        if (state.token) { try { await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.id, size, color, quantity: qty }) }); } catch {} }
        addLocalCart(product, qty, size, color);
        notify('Produto adicionado ao carrinho.');
      } catch (err) { notify(err.message, 'error'); }
    });
  }
  function renderCartPage() {
    if (!location.pathname.includes('carrinho.html')) return;
    const list = document.querySelector('.cart-items, .cart-page__items, main');
    const total = state.localCart.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    if (!list) return;
    const html = `<section class="cart-real container"><h2>Seu carrinho</h2>${state.localCart.length ? state.localCart.map(i => `<div class="cart-item" data-key="${i.key}"><img src="${i.image}" class="cart-item__img"><div><strong>${i.name}</strong><p>${i.size} / ${i.color}</p><small>${money(i.unitPrice)}</small></div><div class="quantity-control"><button data-cart-dec="${i.key}">−</button><input value="${i.quantity}" readonly><button data-cart-inc="${i.key}">+</button></div><button class="cart-item__remove" data-cart-remove="${i.key}">Remover</button></div>`).join('') : '<p>Seu carrinho está vazio.</p>'}<div class="cart-real__summary"><strong>Total: ${money(total)}</strong><a class="btn btn--primary" href="checkout.html">Finalizar pedido</a></div></section>`;
    list.innerHTML = html;
  }
  function wireCartPageActions() {
    document.addEventListener('click', e => {
      const inc = e.target.closest('[data-cart-inc]'); const dec = e.target.closest('[data-cart-dec]'); const rem = e.target.closest('[data-cart-remove]');
      if (!inc && !dec && !rem) return;
      const key = (inc || dec || rem).dataset.cartInc || (inc || dec || rem).dataset.cartDec || (inc || dec || rem).dataset.cartRemove;
      const item = state.localCart.find(i => i.key === key);
      if (inc && item) item.quantity += 1; if (dec && item) item.quantity = Math.max(1, item.quantity - 1); if (rem) state.localCart = state.localCart.filter(i => i.key !== key);
      saveCart(); renderCartPage();
    });
  }
  function wireAuth() {
    // Auth agora é controlado por assets/js/app.js com Supabase Auth.
    return;
    const login = document.querySelector('[data-login-form]'); const reg = document.querySelector('[data-register-form]');
    document.querySelector('[data-login-toggle]')?.addEventListener('click', () => { login.style.display = ''; reg.style.display = 'none'; });
    document.querySelector('[data-register-toggle]')?.addEventListener('click', () => { login.style.display = 'none'; reg.style.display = ''; });
    login?.addEventListener('submit', async e => { e.preventDefault(); const [email, password] = login.querySelectorAll('input'); try { const data = await api('/auth/login', { method:'POST', body: JSON.stringify({ email: email.value, password: password.value }) }); saveAuth(data); notify('Login realizado.'); if(data.user.role==='admin') location.href='admin-dashboard.html'; } catch(err){ notify(err.message,'error'); } });
    reg?.addEventListener('submit', async e => { e.preventDefault(); const inputs = reg.querySelectorAll('input'); try { const data = await api('/auth/register', { method:'POST', body: JSON.stringify({ name: inputs[0].value, email: inputs[1].value, phone: inputs[2].value, password: inputs[3].value }) }); saveAuth(data); notify('Conta criada com sucesso.'); } catch(err){ notify(err.message,'error'); } });
  }
  function wireCheckout() {
    if (!location.pathname.includes('checkout.html')) return;
    const main = document.querySelector('main'); const total = state.localCart.reduce((s,i)=>s+i.quantity*i.unitPrice,0);
    if (main && !document.querySelector('[data-real-checkout]')) {
      main.insertAdjacentHTML('afterbegin', `<section class="container checkout-real" data-real-checkout><h2>Checkout funcional</h2><p>Total atual: <strong>${money(total)}</strong></p><form data-checkout-real class="form-grid"><label>Nome<input name="name" required value="${state.user?.name||''}"></label><label>Email<input name="email" type="email" required value="${state.user?.email||''}"></label><label>Telefone<input name="phone"></label><label>CPF<input name="cpf"></label><label>CEP<input name="cep"></label><label>Rua<input name="street"></label><label>Número<input name="number"></label><label>Bairro<input name="district"></label><label>Cidade<input name="city" value="São Paulo"></label><label>Estado<input name="state" value="SP"></label><label>Entrega<select name="shippingMethod"><option value="entrega padrão">Entrega padrão - R$ 19,90</option><option value="retirada">Retirada grátis</option><option value="entrega expressa">Expressa - R$ 34,90</option></select></label><label>Cupom<input name="couponCode" placeholder="CONCRETO10"></label><button class="btn btn--primary full">Criar pedido e pagar</button></form></section>`);
    }
    document.querySelector('[data-checkout-real]')?.addEventListener('submit', async e => { e.preventDefault(); const fd = new FormData(e.currentTarget); const shippingMethod = fd.get('shippingMethod'); const shippingPrice = shippingMethod === 'retirada' ? 0 : shippingMethod === 'entrega expressa' ? 34.9 : 19.9; try { const payload = { items: state.localCart, shippingMethod, shippingPrice, couponCode: fd.get('couponCode'), customer: { name: fd.get('name'), email: fd.get('email'), phone: fd.get('phone'), cpf: fd.get('cpf') }, address: { cep: fd.get('cep'), street: fd.get('street'), number: fd.get('number'), district: fd.get('district'), city: fd.get('city'), state: fd.get('state') } }; const data = await api('/orders', { method:'POST', body: JSON.stringify(payload) }); state.localCart = []; saveCart(); location.href = data.payment.paymentUrl || `pedido-confirmado.html?order=${data.order.id}`; } catch(err){ notify(err.message,'error'); } });
  }
  async function renderAdmin() {
    if (!document.body.classList.contains('admin-body')) return;
    if (!state.token) notify('Faça login como admin: admin@concreto.com / admin123', 'error');
    try {
      if (location.pathname.includes('admin-dashboard')) {
        const { metrics, latestOrders } = await api('/admin/dashboard');
        document.querySelectorAll('.metric-card strong')[0]?.replaceChildren(document.createTextNode(money(metrics.revenue)));
        document.querySelectorAll('.metric-card strong')[1]?.replaceChildren(document.createTextNode(metrics.ordersToday));
        document.querySelectorAll('.metric-card strong')[2]?.replaceChildren(document.createTextNode(metrics.customers));
        document.querySelectorAll('.metric-card strong')[3]?.replaceChildren(document.createTextNode(metrics.activeProducts));
      }
      if (location.pathname.includes('admin-produtos')) {
        const { products } = await api('/products?active=false'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = products.map(p => `<tr><td><input type="checkbox"></td><td><img src="${productImage(p)}" class="admin-thumb"></td><td>${p.name}</td><td>${p.category}</td><td>${money(p.salePrice||p.price)}</td><td>${p.stock||0}</td><td><span class="badge ${p.active?'ok':'warn'}">${p.active?'Ativo':'Inativo'}</span></td><td><button data-admin-delete-product="${p.id}">Excluir</button></td></tr>`).join('');
      }
      if (location.pathname.includes('admin-categorias')) {
        const { categories } = await api('/categories'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = categories.map(c => `<tr><td>${c.name}</td><td>${c.slug}</td><td>-</td><td><span class="badge ok">${c.active?'Ativa':'Oculta'}</span></td><td>${c.featured?'Sim':'Não'}</td><td>Editar</td></tr>`).join('');
      }
      if (location.pathname.includes('admin-pedidos')) {
        const { orders } = await api('/orders'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = orders.map(o => `<tr><td>${o.id}</td><td>${o.customer?.name||'-'}</td><td>${money(o.total)}</td><td>${o.paymentStatus}</td><td><select data-order-status="${o.id}"><option>${o.orderStatus}</option><option>pago</option><option>em separação</option><option>enviado</option><option>entregue</option><option>cancelado</option></select></td><td>${new Date(o.createdAt).toLocaleDateString('pt-BR')}</td></tr>`).join('');
      }
      if (location.pathname.includes('admin-clientes')) {
        const { customers } = await api('/customers'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = customers.map(c => `<tr><td>${c.name}</td><td>${c.email}</td><td>${c.phone||'-'}</td><td>-</td><td>-</td><td>-</td><td><span class="badge ok">${c.status}</span></td><td>Ver</td></tr>`).join('');
      }
      if (location.pathname.includes('admin-cupons')) {
        const { coupons } = await api('/coupons'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = coupons.map(c => `<tr><td>${c.code}</td><td>${c.type}</td><td>${c.type==='percent'?c.value+'%':money(c.value)}</td><td>${c.maxUses}</td><td>${c.active?'Ativo':'Inativo'}</td><td>Editar</td></tr>`).join('');
      }
      if (location.pathname.includes('admin-banners')) {
        const { banners } = await api('/banners'); const tbody = document.querySelector('.admin-table tbody');
        if (tbody) tbody.innerHTML = banners.map(b => `<tr><td>${b.title}</td><td>${b.image}</td><td>${b.position}</td><td><span class="badge ok">${b.active?'Ativo':'Inativo'}</span></td><td>Editar</td></tr>`).join('');
      }
    } catch (err) { console.warn(err); }
  }
  function wireAdminActions() {
    document.addEventListener('click', async e => { const del = e.target.closest('[data-admin-delete-product]'); if(!del) return; if(!confirm('Excluir produto?')) return; try { await api(`/products/${del.dataset.adminDeleteProduct}`, { method:'DELETE' }); notify('Produto excluído.'); renderAdmin(); } catch(err){ notify(err.message,'error'); } });
    document.addEventListener('change', async e => { const s = e.target.closest('[data-order-status]'); if(!s) return; try { await api(`/orders/${s.dataset.orderStatus}/status`, { method:'PUT', body: JSON.stringify({ orderStatus: s.value }) }); notify('Status atualizado.'); } catch(err){ notify(err.message,'error'); } });
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateBadges(); loadProductsIntoPage(); loadProductPage(); wireCartButtons(); renderCartPage(); wireCartPageActions(); wireAuth(); wireCheckout(); renderAdmin(); wireAdminActions();
  });
})();
