/* ============================================
   CONCRETO. — Premium Animations & Interactions
   Arquivo complementar — carrega APÓS script.js
   NÃO substitui script.js ou app.js
   ============================================ */

(function () {
  'use strict';

  // Wait for DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    initScrollReveal();
    initHeaderSmartScroll();
    initProductCardStagger();
    initSmoothHoverCards();
    initButtonRipple();
    initModalEnhanced();
    initToastEnhanced();
    initImageLazyReveal();
    initAdminEnhancements();
    initMobileMenuEnhanced();
    initFilterAccordion();
    initParallaxHero();
    initEditorialHeroReveal();
  }

  /* ─── SCROLL REVEAL ──────────────────────── */
  function initScrollReveal() {
    // Auto-tag elements that should reveal on scroll
    const autoRevealSelectors = [
      '.categories',
      '.products-section',
      '.brand-section',
      '.brand-section__inner > *',
      '.campaign',
      '.newsletter',
      '.related-products',
      '.about-content__heading',
      '.about-content__text',
      '.about-editorial > *',
      '.contact-grid > *',
      '.account-panel',
      '.account-hero',
    ];

    autoRevealSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (!el.hasAttribute('data-reveal') && !el.closest('[data-reveal]')) {
          el.setAttribute('data-reveal', '');
        }
      });
    });

    // Products grid stagger
    document.querySelectorAll('.products-grid').forEach(grid => {
      if (!grid.hasAttribute('data-reveal-stagger')) {
        grid.setAttribute('data-reveal-stagger', '');
      }
    });

    // Categories grid stagger
    document.querySelectorAll('.categories__grid').forEach(grid => {
      if (!grid.hasAttribute('data-reveal-stagger')) {
        grid.setAttribute('data-reveal-stagger', '');
      }
    });

    // Observe all reveal elements
    const revealElements = document.querySelectorAll('[data-reveal], [data-reveal-stagger]');
    if (!revealElements.length) return;

    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          // Add stagger delay for children
          if (entry.target.hasAttribute('data-reveal-stagger')) {
            const children = entry.target.children;
            Array.from(children).forEach((child, i) => {
              child.style.transitionDelay = `${i * 0.07}s`;
            });
          }

          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -60px 0px'
    });

    revealElements.forEach(el => revealObserver.observe(el));
  }

  /* ─── HEADER SMART SCROLL ────────────────── */
  function initHeaderSmartScroll() {
    const header = document.querySelector('.header');
    if (!header) return;

    let lastScrollY = 0;
    let ticking = false;
    const threshold = 80;

    function updateHeader() {
      const scrollY = window.scrollY;

      // Add scrolled class with enhanced styling
      if (scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }

      // Hide/show on scroll direction (only after threshold)
      if (scrollY > threshold) {
        if (scrollY > lastScrollY + 5) {
          // Scrolling down
          header.classList.add('is-hidden-up');
          header.classList.remove('is-visible-down');
        } else if (scrollY < lastScrollY - 5) {
          // Scrolling up
          header.classList.remove('is-hidden-up');
          header.classList.add('is-visible-down');
        }
      } else {
        header.classList.remove('is-hidden-up');
        header.classList.remove('is-visible-down');
      }

      lastScrollY = scrollY;
      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(updateHeader);
        ticking = true;
      }
    }, { passive: true });
  }

  /* ─── PRODUCT CARD STAGGER ON LOAD ───────── */
  function initProductCardStagger() {
    const cards = document.querySelectorAll('.product-card');
    if (!cards.length) return;

    // For cards already in viewport on load, stagger them in
    const loadObserver = new IntersectionObserver((entries) => {
      const visibleCards = entries
        .filter(e => e.isIntersecting)
        .map(e => e.target);

      visibleCards.forEach((card, i) => {
        card.style.transitionDelay = `${i * 0.06}s`;
        loadObserver.unobserve(card);
      });
    }, { threshold: 0.05 });

    cards.forEach(card => loadObserver.observe(card));
  }

  /* ─── SMOOTH HOVER CARDS ─────────────────── */
  function initSmoothHoverCards() {
    // Add subtle tilt effect on product cards (desktop only)
    if (window.matchMedia('(hover: hover) and (min-width: 769px)').matches) {
      document.querySelectorAll('.product-card__image-wrap').forEach(wrap => {
        wrap.addEventListener('mousemove', (e) => {
          const rect = wrap.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;

          const img = wrap.querySelector('.product-card__image');
          if (img) {
            img.style.transform = `scale(1.04) translate(${x * 4}px, ${y * 4}px)`;
          }
        });

        wrap.addEventListener('mouseleave', () => {
          const img = wrap.querySelector('.product-card__image');
          if (img) {
            img.style.transform = '';
          }
        });
      });
    }
  }

  /* ─── BUTTON RIPPLE EFFECT ───────────────── */
  function initButtonRipple() {
    document.querySelectorAll('.btn--primary, .btn--secondary, .btn--white').forEach(btn => {
      btn.addEventListener('click', function (e) {
        // Don't add ripple if it disrupts functionality
        if (btn.closest('form') && btn.type === 'submit') return;

        const ripple = document.createElement('span');
        const rect = this.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;

        ripple.style.cssText = `
          position: absolute;
          width: ${size}px;
          height: ${size}px;
          left: ${x}px;
          top: ${y}px;
          background: rgba(255,255,255,0.25);
          border-radius: 50%;
          transform: scale(0);
          animation: concretoBtnRipple 0.5s ease-out forwards;
          pointer-events: none;
        `;

        this.style.position = this.style.position || 'relative';
        this.style.overflow = 'hidden';
        this.appendChild(ripple);

        setTimeout(() => ripple.remove(), 600);
      });
    });

    // Inject ripple keyframes
    if (!document.getElementById('concreto-ripple-style')) {
      const style = document.createElement('style');
      style.id = 'concreto-ripple-style';
      style.textContent = `
        @keyframes concretoBtnRipple {
          to { transform: scale(2.5); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
  }

  /* ─── MODAL ENHANCED ─────────────────────── */
  function initModalEnhanced() {
    // Close modals with ESC key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const activeModal = document.querySelector('.modal-overlay.active');
        if (activeModal) {
          activeModal.classList.remove('active');
          document.body.classList.remove('no-scroll');
        }

        const authModal = document.querySelector('.auth-modal.active');
        if (authModal) {
          authModal.classList.remove('active');
        }
      }
    });

    // Prevent body scroll when modal is open
    const observer = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        if (mutation.attributeName === 'class') {
          const el = mutation.target;
          if (el.classList.contains('modal-overlay') || el.classList.contains('auth-modal')) {
            if (el.classList.contains('active')) {
              document.body.classList.add('no-scroll');
            }
          }
        }
      });
    });

    document.querySelectorAll('.modal-overlay, .auth-modal').forEach(modal => {
      observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });
  }

  /* ─── TOAST ENHANCED ─────────────────────── */
  function initToastEnhanced() {
    // Enhance existing toast function if it exists
    if (!window.CONCRETO_TOAST) {
      window.CONCRETO_TOAST = {};
    }

    window.CONCRETO_TOAST.show = function (message, type = 'info', duration = 3500) {
      // Remove existing
      const existing = document.querySelector('.concreto-toast');
      if (existing) existing.remove();

      const toast = document.createElement('div');
      toast.className = 'concreto-toast';
      toast.setAttribute('data-type', type);
      toast.setAttribute('role', 'alert');

      const icons = {
        success: '✓',
        error: '✕',
        info: 'ℹ',
        warning: '⚠'
      };

      toast.innerHTML = `
        <span style="margin-right:10px;font-weight:900">${icons[type] || icons.info}</span>
        ${message}
      `;

      document.body.appendChild(toast);

      // Trigger animation
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          toast.classList.add('active');
        });
      });

      // Auto-remove
      setTimeout(() => {
        toast.classList.remove('active');
        setTimeout(() => toast.remove(), 300);
      }, duration);

      // Click to dismiss
      toast.addEventListener('click', () => {
        toast.classList.remove('active');
        setTimeout(() => toast.remove(), 300);
      });
      toast.style.cursor = 'pointer';
    };
  }

  /* ─── IMAGE LAZY REVEAL ──────────────────── */
  function initImageLazyReveal() {
    // Add smooth reveal when product images load
    document.querySelectorAll('.product-card__image, .category-card__image, .product-gallery__main img').forEach(img => {
      if (img.complete) return;

      img.style.opacity = '0';
      img.style.transition = 'opacity 0.4s ease';

      img.addEventListener('load', () => {
        img.style.opacity = '1';
      });

      img.addEventListener('error', () => {
        img.style.opacity = '1';
      });
    });
  }

  /* ─── ADMIN ENHANCEMENTS ─────────────────── */
  function initAdminEnhancements() {
    if (!document.body.classList.contains('admin-body')) return;

    // Animate metric cards on load
    const metricCards = document.querySelectorAll('.metric-card');
    metricCards.forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(16px)';
      card.style.transition = `opacity 0.4s ease ${i * 0.08}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${i * 0.08}s`;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          card.style.opacity = '1';
          card.style.transform = 'translateY(0)';
        });
      });
    });

    // Admin cards reveal
    const adminCards = document.querySelectorAll('.admin-card');
    adminCards.forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(12px)';
      card.style.transition = `opacity 0.4s ease ${0.15 + i * 0.06}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${0.15 + i * 0.06}s`;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          card.style.opacity = '1';
          card.style.transform = 'translateY(0)';
        });
      });
    });

    // Animate table rows
    const tableRows = document.querySelectorAll('.admin-table tbody tr');
    tableRows.forEach((row, i) => {
      row.style.opacity = '0';
      row.style.transition = `opacity 0.3s ease ${0.2 + i * 0.03}s`;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          row.style.opacity = '1';
        });
      });
    });

    // Close admin sidebar on backdrop click (mobile)
    document.addEventListener('click', (e) => {
      const sidebar = document.querySelector('.admin-sidebar');
      const toggleBtn = document.querySelector('[data-admin-sidebar-toggle]');

      if (sidebar && sidebar.classList.contains('active')) {
        if (!sidebar.contains(e.target) && e.target !== toggleBtn && !toggleBtn?.contains(e.target)) {
          sidebar.classList.remove('active');
        }
      }
    });
  }

  /* ─── MOBILE MENU ENHANCED ───────────────── */
  function initMobileMenuEnhanced() {
    const hamburger = document.querySelector('.hamburger');
    const mobileMenu = document.querySelector('.mobile-menu');

    if (!hamburger || !mobileMenu) return;

    // Reset links when closing
    const resetLinks = () => {
      mobileMenu.querySelectorAll('a').forEach(link => {
        link.style.transitionDelay = '0s';
      });
    };

    // Watch for menu close to reset delays
    const menuObserver = new MutationObserver(() => {
      if (!mobileMenu.classList.contains('active')) {
        setTimeout(resetLinks, 400);
      }
    });

    menuObserver.observe(mobileMenu, { attributes: true, attributeFilter: ['class'] });
  }

  /* ─── FILTER ACCORDION ───────────────────── */
  function initFilterAccordion() {
    document.querySelectorAll('.filter-group__title').forEach(title => {
      const body = title.nextElementSibling;
      if (!body) return;

      // Add smooth height transition
      body.style.overflow = 'hidden';
      body.style.transition = 'max-height 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease';

      if (title.parentElement.classList.contains('collapsed')) {
        body.style.maxHeight = '0';
        body.style.opacity = '0';
      } else {
        body.style.maxHeight = body.scrollHeight + 'px';
        body.style.opacity = '1';
      }

      // Override click to add smooth transition
      title.addEventListener('click', () => {
        requestAnimationFrame(() => {
          if (title.parentElement.classList.contains('collapsed')) {
            body.style.maxHeight = '0';
            body.style.opacity = '0';
          } else {
            body.style.maxHeight = body.scrollHeight + 'px';
            body.style.opacity = '1';
          }
        });
      });
    });
  }

  /* ─── PARALLAX HERO ──────────────────────── */
  function initParallaxHero() {
    const hero = document.querySelector('.hero');
    const heroVideo = document.querySelector('.hero__video');
    const heroImage = document.querySelector('.hero__image');
    const target = heroVideo || heroImage;

    if (!hero || !target) return;

    // Only on desktop
    if (window.matchMedia('(hover: hover) and (min-width: 769px)').matches) {
      let ticking = false;

      window.addEventListener('scroll', () => {
        if (!ticking) {
          requestAnimationFrame(() => {
            const scrollY = window.scrollY;
            const heroHeight = hero.offsetHeight;

            if (scrollY < heroHeight) {
              const progress = scrollY / heroHeight;
              target.style.transform = `scale(${1 + progress * 0.08}) translateY(${scrollY * 0.15}px)`;
            }

            ticking = false;
          });
          ticking = true;
        }
      }, { passive: true });
    }
  }

  /* ─── EDITORIAL HERO REVEAL ───────────────── */
  function initEditorialHeroReveal() {
    const items = document.querySelectorAll('[data-hero-reveal]');
    if (!items.length) return;

    items.forEach((item, index) => {
      item.style.transitionDelay = `${index * 0.12}s`;
      requestAnimationFrame(() => item.classList.add('is-visible'));
    });

    const hero = document.querySelector('.hero-editorial');
    const visual = document.querySelector('.hero-editorial__main-card');
    if (!hero || !visual || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let ticking = false;
    const update = () => {
      const rect = hero.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, Math.abs(rect.top) / Math.max(1, hero.offsetHeight)));
      visual.style.transform = `rotate(${1.5 - progress * 1.5}deg) translateY(${progress * 18}px)`;
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });
  }

})();

/* ==========================================================
   CONCRETO. — CATÁLOGO MOBILE PREMIUM V2
   Microinterações focadas no catálogo sem alterar backend.
   ========================================================== */
(function () {
  'use strict';

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCatalogMobilePremium);
  } else {
    initCatalogMobilePremium();
  }

  function initCatalogMobilePremium() {
    enhanceCatalogFilterSheet();
    enhanceCatalogProductReveal();
    enhanceTapFeedback();
    observeDynamicProductCards();
    enhanceCatalogHeaderCount();
  }

  function enhanceCatalogFilterSheet() {
    const filters = document.querySelector('.filters');
    const toggle = document.querySelector('[data-filter-toggle], .filter-mobile-btn');
    if (!filters || !toggle) return;

    if (!document.querySelector('.catalog-filter-backdrop')) {
      const backdrop = document.createElement('button');
      backdrop.type = 'button';
      backdrop.className = 'catalog-filter-backdrop';
      backdrop.setAttribute('aria-label', 'Fechar filtros');
      document.body.appendChild(backdrop);
    }

    const backdrop = document.querySelector('.catalog-filter-backdrop');

    if (!filters.querySelector('.catalog-filter-header')) {
      const header = document.createElement('div');
      header.className = 'catalog-filter-header';
      header.innerHTML = '<strong>Filtros</strong><button type="button" class="catalog-filter-close" aria-label="Fechar filtros">×</button>';
      filters.prepend(header);
    }

    if (!filters.querySelector('.catalog-filter-actions')) {
      const actions = document.createElement('div');
      actions.className = 'catalog-filter-actions';
      actions.innerHTML = '<button type="button" class="catalog-filter-clear">Limpar</button><button type="button" class="catalog-filter-apply">Aplicar filtros</button>';
      filters.appendChild(actions);
    }

    const closeBtn = filters.querySelector('.catalog-filter-close');
    const applyBtn = filters.querySelector('.catalog-filter-apply');
    const clearBtn = filters.querySelector('.catalog-filter-clear');

    const openFilters = () => {
      filters.classList.add('active', 'is-open');
      backdrop.classList.add('is-open');
      document.body.classList.add('catalog-filter-open');
      toggle.setAttribute('aria-expanded', 'true');
    };

    const closeFilters = () => {
      filters.classList.remove('active', 'is-open');
      backdrop.classList.remove('is-open');
      document.body.classList.remove('catalog-filter-open');
      toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.setAttribute('aria-expanded', filters.classList.contains('active') ? 'true' : 'false');
    toggle.setAttribute('aria-controls', 'catalogFilters');
    filters.id = filters.id || 'catalogFilters';

    toggle.addEventListener('click', (event) => {
      if (window.innerWidth > 768) return;
      event.preventDefault();
      event.stopPropagation();
      filters.classList.contains('active') ? closeFilters() : openFilters();
    }, true);

    backdrop?.addEventListener('click', closeFilters);
    closeBtn?.addEventListener('click', closeFilters);
    applyBtn?.addEventListener('click', closeFilters);

    clearBtn?.addEventListener('click', () => {
      filters.querySelectorAll('input[type="checkbox"]').forEach((input) => {
        input.checked = false;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      filters.querySelectorAll('.active').forEach((item) => item.classList.remove('active'));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && filters.classList.contains('active')) closeFilters();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768 && filters.classList.contains('active')) closeFilters();
    }, { passive: true });
  }

  function enhanceCatalogProductReveal() {
    const cards = document.querySelectorAll('.products-grid .product-card:not([data-premium-reveal])');
    if (!cards.length) return;

    cards.forEach((card) => card.setAttribute('data-premium-reveal', ''));

    if (!('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const index = Array.from(cards).indexOf(entry.target);
        entry.target.style.transitionDelay = `${Math.min(index % 8, 7) * 0.035}s`;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    cards.forEach((card) => observer.observe(card));
  }

  function enhanceTapFeedback() {
    const interactiveSelector = '.product-card, .filter-mobile-btn, .catalog-filter-actions button, .header__action-btn, .btn, button';

    document.addEventListener('touchstart', (event) => {
      const target = event.target.closest(interactiveSelector);
      if (!target) return;
      target.classList.add('premium-tap-active');
    }, { passive: true });

    document.addEventListener('touchend', (event) => {
      const target = event.target.closest(interactiveSelector);
      if (!target) return;
      setTimeout(() => target.classList.remove('premium-tap-active'), 130);
    }, { passive: true });
  }

  function observeDynamicProductCards() {
    const grid = document.querySelector('.products-grid');
    if (!grid || !('MutationObserver' in window)) return;

    let raf = null;
    const observer = new MutationObserver(() => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        enhanceCatalogProductReveal();
        normalizeProductCardsForMobile();
      });
    });

    observer.observe(grid, { childList: true, subtree: false });
    normalizeProductCardsForMobile();
  }

  function normalizeProductCardsForMobile() {
    document.querySelectorAll('.products-grid .product-card').forEach((card) => {
      const imageWrap = card.querySelector('.product-card__image-wrap, .product-card__media, .product-image');
      if (!imageWrap) return;

      const img = imageWrap.querySelector('img');
      if (img) {
        img.loading = img.loading || 'lazy';
        img.decoding = img.decoding || 'async';
      }

      if (card.classList.contains('out-of-stock') && !imageWrap.querySelector('.stock-overlay')) {
        const overlay = document.createElement('span');
        overlay.className = 'stock-overlay';
        overlay.textContent = 'SEM ESTOQUE';
        imageWrap.appendChild(overlay);
      }
    });
  }

  function enhanceCatalogHeaderCount() {
    const count = document.querySelector('.page-header__count');
    const grid = document.querySelector('.products-grid');
    if (!count || !grid) return;

    const updateCount = () => {
      const total = grid.querySelectorAll('.product-card').length;
      if (!total) return;
      count.textContent = total === 1 ? '1 produto encontrado' : `${total} produtos encontrados`;
    };

    updateCount();

    if ('MutationObserver' in window) {
      new MutationObserver(updateCount).observe(grid, { childList: true });
    }
  }
  /* ─── EDITORIAL HERO REVEAL ───────────────── */
  function initEditorialHeroReveal() {
    const items = document.querySelectorAll('[data-hero-reveal]');
    if (!items.length) return;

    items.forEach((item, index) => {
      item.style.transitionDelay = `${index * 0.12}s`;
      requestAnimationFrame(() => item.classList.add('is-visible'));
    });

    const hero = document.querySelector('.hero-editorial');
    const visual = document.querySelector('.hero-editorial__main-card');
    if (!hero || !visual || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let ticking = false;
    const update = () => {
      const rect = hero.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, Math.abs(rect.top) / Math.max(1, hero.offsetHeight)));
      visual.style.transform = `rotate(${1.5 - progress * 1.5}deg) translateY(${progress * 18}px)`;
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });
  }

})();
