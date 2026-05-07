import { isSupabaseConfigured, supabase } from './supabaseClient.js';
import { authService } from './authService.js';
import { productService } from './productService.js';
import { categoryService } from './categoryService.js';
import { cartService } from './cartService.js';
import { couponService } from './couponService.js';
import { orderService } from './orderService.js';
import { bannerService } from './bannerService.js';
import { adminService } from './adminService.js';
import { BRL, qs, qsa, setupNotice, toast, getParam } from './utils.js';
import { requireLoginBeforePurchase, showLoginRequiredModal, showOutOfStockModal, isProductOutOfStock, getProductTotalStock, getVariantStock, isVariantOutOfStock, validateCartStock, isUserLoggedIn } from './purchaseGuards.js';

const path = location.pathname.split('/').pop() || 'index.html';
let appliedCoupon = null;
let appliedDiscount = 0;

const catalogState = {
  allProducts: [],
  visibleProducts: [],
  categories: [],
  favoriteIds: new Set(),
  filters: { category: '', size: '', color: '', price: '', availability: '', sale: '' },
  sort: 'relevance'
};

function mainImage(product) {
  return product.product_images?.find(i => i.is_main)?.image_url || product.product_images?.[0]?.image_url || 'assets/img/product-placeholder.jpg';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function uniqueVariants(product, field) {
  return [...new Map((product.product_variants || [])
    .filter(v => v?.is_active !== false && v?.[field])
    .map(v => [v[field], v])).values()];
}

function getProductFinalPrice(product = {}) {
  const salePrice = Number(product.sale_price || product.salePrice || product.preco_promocional || 0);
  const regularPrice = Number(product.price || product.preco || product.valor || 0);
  return salePrice > 0 && salePrice < regularPrice ? salePrice : regularPrice;
}

function getProductRegularPrice(product = {}) {
  return Number(product.price || product.preco || product.valor || 0);
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getProductSizes(product = {}) {
  return [...new Set((product.product_variants || [])
    .filter(v => v?.is_active !== false && (v.size || v.tamanho))
    .map(v => String(v.size || v.tamanho).trim()))];
}

function getProductColors(product = {}) {
  return [...new Set((product.product_variants || [])
    .filter(v => v?.is_active !== false && (v.color || v.cor))
    .map(v => String(v.color || v.cor).trim()))];
}

function productMatchesCategory(product, category) {
  if (!category) return true;
  const slug = product.categories?.slug || product.category_slug || product.categoria_slug || '';
  const name = product.categories?.name || product.category || product.categoria || '';
  return normalizeText(slug) === normalizeText(category) || normalizeText(name) === normalizeText(category);
}

function getProductCategoryKey(product = {}) {
  return normalizeText(product.categories?.slug || product.category_slug || product.categoria_slug || product.categories?.name || product.category || product.categoria || 'sem-categoria');
}

function isCatalogVisibleProduct(product = {}) {
  const status = normalizeText(product.status || product.situacao || 'active');
  return !['inactive', 'inativo', 'draft', 'rascunho', 'hidden', 'oculto'].includes(status);
}

function countProductsByCategory(products = []) {
  return products.filter(isCatalogVisibleProduct).reduce((acc, product) => {
    const key = getProductCategoryKey(product);
    if (!key) return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function updateHomeCategoryCounts(products = []) {
  const counters = qsa('[data-category-count]');
  if (!counters.length) return;

  const counts = countProductsByCategory(products);

  counters.forEach((element) => {
    const category = normalizeText(element.dataset.categoryCount || '');
    const count = counts[category] || 0;
    element.textContent = count === 1 ? '1 peça' : `${count} peças`;
  });
}

function getInitialCatalogCategoryFromUrl() {
  return getParam('cat') || getParam('categoria') || getParam('category') || '';
}

function syncCatalogUrlWithState() {
  if (path !== 'catalogo.html') return;
  const url = new URL(window.location.href);
  const category = catalogState.filters.category || '';

  url.searchParams.delete('cat');
  url.searchParams.delete('categoria');
  url.searchParams.delete('category');

  if (category) url.searchParams.set('cat', category);

  window.history.replaceState({}, '', url.toString());
}

function productCard(product) {
  const price = getProductFinalPrice(product);
  const regularPrice = getProductRegularPrice(product);
  const hasSale = product.sale_price && Number(product.sale_price) > 0 && Number(product.sale_price) < regularPrice;
  const old = hasSale ? `<span class="product-card__old-price">${BRL.format(regularPrice)}</span>` : '';
  const outOfStock = isProductOutOfStock(product);
  const isFavorite = catalogState.favoriteIds.has(String(product.id));
  return `<a href="produto.html?slug=${escapeHtml(product.slug)}" class="product-card ${outOfStock ? 'out-of-stock' : ''}" data-product-id="${escapeHtml(product.id)}" data-product-stock="${getProductTotalStock(product)}" ${outOfStock ? 'aria-disabled="true" data-out-of-stock-card="true"' : ''}>
    <div class="product-card__image-wrap">
      ${product.is_new ? '<span class="product-card__tag">Novo</span>' : ''}
      ${hasSale ? '<span class="product-card__tag product-card__tag--sale">Sale</span>' : ''}
      <img src="${escapeHtml(mainImage(product))}" alt="${escapeHtml(product.name)}" class="product-card__image">
      ${outOfStock ? '<div class="stock-overlay">SEM ESTOQUE</div>' : ''}
      <div class="product-card__actions">
        <span class="product-card__quick-btn">${outOfStock ? 'Indisponível' : 'Ver Produto'}</span>
        <button type="button" class="product-card__wishlist ${isFavorite ? 'is-favorite active' : ''}" data-wishlist-product="${escapeHtml(product.id)}" aria-label="${isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" aria-pressed="${isFavorite ? 'true' : 'false'}">${isFavorite ? '♥' : '♡'}</button>
      </div>
    </div>
    <div class="product-card__info">
      <span class="product-card__category">${escapeHtml(product.categories?.name || 'CONCRETO')}</span>
      <span class="product-card__name">${escapeHtml(product.name)}</span>
      <span class="product-card__price">${old}${BRL.format(price)}</span>
    </div>
  </a>`;
}

function updateCartBadge() {
  qsa('[data-cart-count]').forEach(badge => {
    const count = cartService.countLocalItems();
    badge.textContent = count;
    badge.style.display = count ? 'flex' : 'none';
  });
}

async function guardAdmin() {
  if (!path.startsWith('admin-')) return true;
  if (!isSupabaseConfigured) {
    setupNotice('configure o projeto em assets/js/supabaseClient.js e rode os SQLs da pasta supabase. O admin será protegido automaticamente depois disso.');
    return false;
  }
  try {
    const ok = await authService.isAdmin();
    if (!ok) {
      document.body.innerHTML = `<main class="auth-page"><div class="auth-card"><h1>Acesso administrativo bloqueado</h1><p>Faça login com um usuário admin para acessar o painel.</p><a class="btn btn--primary btn--full" href="login.html?redirect=${encodeURIComponent(path)}">Entrar como admin</a></div></main>`;
      return false;
    }
    return true;
  } catch (error) {
    setupNotice(error.message);
    return false;
  }
}

async function loadHeaderState() {
  updateCartBadge();
  if (!isSupabaseConfigured) return;
  try {
    const session = await authService.getSession();
    const user = session?.user || null;
    qsa('a[href="login.html"], a[data-account-link]').forEach(a => {
      if (user) {
        a.href = 'minha-conta.html';
        if (a.textContent?.trim().toLowerCase().includes('minha conta')) a.textContent = 'Minha conta';
      }
    });
  } catch (error) {
    console.warn('Não foi possível carregar sessão:', error);
  }
}

function setupPurchaseGuards() {
  document.addEventListener('click', (event) => {
    const outOfStockCard = event.target.closest('[data-out-of-stock-card]');
    if (!outOfStockCard) return;
    if (event.target.closest('[data-wishlist-product]')) return;
    event.preventDefault();
    showOutOfStockModal();
  });
}

async function renderHome() {
  if (path !== 'index.html') return;
  if (!isSupabaseConfigured) return setupNotice('adicione SUPABASE_URL e SUPABASE_ANON_KEY para carregar banners, categorias e produtos reais.');
  try {
    const [featured, banners, allProducts] = await Promise.all([
      productService.getProducts({ featured: true }),
      bannerService.getBanners('hero'),
      productService.getProducts()
    ]);

    updateHomeCategoryCounts(allProducts);

    const grids = qsa('.products-grid');
    if (grids[0]) grids[0].innerHTML = featured.slice(0, 8).map(productCard).join('') || '<p>Nenhum produto em destaque.</p>';
    const slides = qsa('.hero__slide');
    banners.slice(0, slides.length).forEach((b, i) => {
      const img = slides[i].querySelector('img');
      if (img && b.image_url) img.src = b.image_url;
      const title = slides[i].querySelector('.hero__title');
      if (title) title.textContent = b.title;
      const sub = slides[i].querySelector('.hero__subtitle, .hero__text');
      if (sub) sub.textContent = b.subtitle || '';
    });
  } catch (error) { setupNotice(error.message); }
}

function getCatalogSortSelect() {
  return qs('[data-catalog-sort]') || qs('.sort-bar select');
}

function getActiveFiltersFromUI() {
  const checked = (name) => qs(`input[name="${name}"]:checked`)?.value || '';
  catalogState.filters.category = checked('catalog-category');
  catalogState.filters.size = checked('catalog-size');
  catalogState.filters.color = checked('catalog-color');
  catalogState.filters.price = checked('catalog-price');
  catalogState.filters.availability = checked('catalog-availability');
  catalogState.filters.sale = checked('catalog-sale');
  catalogState.sort = getCatalogSortSelect()?.value || 'relevance';
}

function applyCatalogFilters(products = catalogState.allProducts) {
  let items = [...products];
  const filters = catalogState.filters;

  if (filters.category) items = items.filter(product => productMatchesCategory(product, filters.category));
  if (filters.size) items = items.filter(product => getProductSizes(product).some(size => normalizeText(size) === normalizeText(filters.size)));
  if (filters.color) items = items.filter(product => getProductColors(product).some(color => normalizeText(color) === normalizeText(filters.color)));

  if (filters.price) {
    items = items.filter((product) => {
      const price = getProductFinalPrice(product);
      if (filters.price === '0-150') return price <= 150;
      if (filters.price === '150-250') return price > 150 && price <= 250;
      if (filters.price === '250+') return price > 250;
      return true;
    });
  }

  if (filters.availability === 'in-stock') items = items.filter(product => !isProductOutOfStock(product));
  if (filters.availability === 'out-of-stock') items = items.filter(product => isProductOutOfStock(product));
  if (filters.sale === 'sale') items = items.filter(product => Number(product.sale_price || 0) > 0 && Number(product.sale_price) < Number(product.price || 0));

  return applyCatalogSort(items);
}

function applyCatalogSort(products = []) {
  const sortValue = catalogState.sort || 'relevance';
  const items = [...products];

  switch (sortValue) {
    case 'newest':
      return items.sort((a, b) => new Date(b.created_at || b.createdAt || 0).getTime() - new Date(a.created_at || a.createdAt || 0).getTime());
    case 'price-asc':
      return items.sort((a, b) => getProductFinalPrice(a) - getProductFinalPrice(b));
    case 'price-desc':
      return items.sort((a, b) => getProductFinalPrice(b) - getProductFinalPrice(a));
    case 'relevance':
    default:
      return items;
  }
}

function updateCatalogCount(count) {
  const countEl = qs('.page-header__count') || qs('[data-products-count]');
  if (!countEl) return;
  countEl.textContent = count === 1 ? '1 produto encontrado' : `${count} produtos encontrados`;
}

function renderCatalogProducts(products) {
  const grid = qs('.products-grid');
  catalogState.visibleProducts = products;
  updateCatalogCount(products.length);
  if (!grid) return;

  if (!products.length) {
    grid.innerHTML = `<div class="empty-state catalog-empty-state">
      <h2>Nenhum produto encontrado</h2>
      <p>Tente ajustar os filtros ou limpar a busca para ver mais peças.</p>
      <button type="button" class="btn btn--primary" data-clear-catalog-filters>Limpar filtros</button>
    </div>`;
    return;
  }

  grid.innerHTML = products.map(productCard).join('');
}

function uniqueOptionsFromProducts(products, getter) {
  return [...new Set(products.flatMap(getter).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
}

function filterOption(name, value, label, checked = false) {
  return `<label class="catalog-filter-option"><input type="radio" name="${name}" value="${escapeHtml(value)}" ${checked ? 'checked' : ''}> <span>${escapeHtml(label)}</span></label>`;
}

function renderCatalogFilters(categories = [], products = []) {
  const filtersPanel = qs('.filters');
  if (!filtersPanel) return;
  filtersPanel.classList.add('catalog-enhanced');
  const activeCategory = catalogState.filters.category || '';
  const sizes = uniqueOptionsFromProducts(products, getProductSizes);
  const colors = uniqueOptionsFromProducts(products, getProductColors);

  filtersPanel.innerHTML = `<div class="catalog-filter-head"><strong>Filtros</strong><button type="button" data-filter-close aria-label="Fechar filtros">×</button></div>
    <div class="filter-group">
      <h3 class="filter-group__title">Categoria <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3>
      <div class="filter-group__body">
        ${filterOption('catalog-category', '', 'Todas', !activeCategory)}
        ${categories.map(c => filterOption('catalog-category', c.slug, c.name, normalizeText(c.slug) === normalizeText(activeCategory) || normalizeText(c.name) === normalizeText(activeCategory))).join('')}
      </div>
    </div>
    ${sizes.length ? `<div class="filter-group"><h3 class="filter-group__title">Tamanho <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3><div class="filter-group__body">${filterOption('catalog-size', '', 'Todos', true)}${sizes.map(size => filterOption('catalog-size', size, size)).join('')}</div></div>` : ''}
    ${colors.length ? `<div class="filter-group"><h3 class="filter-group__title">Cor <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3><div class="filter-group__body">${filterOption('catalog-color', '', 'Todas', true)}${colors.map(color => filterOption('catalog-color', color, color)).join('')}</div></div>` : ''}
    <div class="filter-group">
      <h3 class="filter-group__title">Preço <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3>
      <div class="filter-group__body">
        ${filterOption('catalog-price', '', 'Todos', true)}
        ${filterOption('catalog-price', '0-150', 'Até R$ 150')}
        ${filterOption('catalog-price', '150-250', 'R$ 150 a R$ 250')}
        ${filterOption('catalog-price', '250+', 'Acima de R$ 250')}
      </div>
    </div>
    <div class="filter-group">
      <h3 class="filter-group__title">Disponibilidade <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3>
      <div class="filter-group__body">
        ${filterOption('catalog-availability', '', 'Todos', true)}
        ${filterOption('catalog-availability', 'in-stock', 'Em estoque')}
        ${filterOption('catalog-availability', 'out-of-stock', 'Sem estoque')}
      </div>
    </div>
    <div class="filter-group">
      <h3 class="filter-group__title">Oferta <svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor"/></svg></h3>
      <div class="filter-group__body">
        ${filterOption('catalog-sale', '', 'Todos', true)}
        ${filterOption('catalog-sale', 'sale', 'Promoção')}
      </div>
    </div>
    <div class="catalog-filter-actions"><button type="button" class="btn btn--secondary" data-clear-catalog-filters>Limpar</button><button type="button" class="btn btn--primary" data-apply-catalog-filters>Aplicar filtros</button></div>`;
}

function normalizeCatalogSort() {
  const sortBar = qs('.sort-bar');
  const select = getCatalogSortSelect();
  if (!select) return;
  select.dataset.catalogSort = '';
  select.innerHTML = `<option value="relevance">Ordenar por relevância</option>
    <option value="newest">Mais recentes</option>
    <option value="price-asc">Menor preço</option>
    <option value="price-desc">Maior preço</option>`;
  if (sortBar && !sortBar.querySelector('[data-clear-catalog-filters]')) {
    sortBar.insertAdjacentHTML('afterbegin', '<button type="button" class="sort-bar__clear" data-clear-catalog-filters>Limpar filtros</button>');
  }
}

function bindCatalogControls() {
  normalizeCatalogSort();
  const filtersPanel = qs('.filters');
  const filterToggleBtn = qs('[data-filter-toggle]');

  const apply = () => {
    getActiveFiltersFromUI();
    syncCatalogUrlWithState();
    renderCatalogProducts(applyCatalogFilters());
    if (window.innerWidth <= 900) filtersPanel?.classList.remove('active');
    document.body.classList.remove('no-scroll');
  };

  getCatalogSortSelect()?.addEventListener('change', apply);

  document.addEventListener('change', (event) => {
    if (!event.target.matches('input[name^="catalog-"]')) return;
    if (window.innerWidth > 900) apply();
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-apply-catalog-filters]')) apply();
    if (event.target.closest('[data-filter-close]')) {
      filtersPanel?.classList.remove('active');
      document.body.classList.remove('no-scroll');
    }
    if (event.target.closest('[data-clear-catalog-filters]')) {
      qsa('input[name^="catalog-"]').forEach(input => { input.checked = input.value === ''; });
      const sort = getCatalogSortSelect();
      if (sort) sort.value = 'relevance';
      apply();
    }
  });

  filterToggleBtn?.addEventListener('click', () => {
    filtersPanel?.classList.add('active');
    document.body.classList.add('no-scroll');
  });
}

async function loadFavoriteIds() {
  catalogState.favoriteIds = new Set();
  if (!isSupabaseConfigured) return catalogState.favoriteIds;
  try {
    const session = await authService.getSession();
    const user = session?.user;
    if (!user) return catalogState.favoriteIds;
    const { data, error } = await supabase.from('wishlists').select('product_id').eq('user_id', user.id);
    if (error) throw error;
    catalogState.favoriteIds = new Set((data || []).map(item => String(item.product_id)));
  } catch (error) {
    console.warn('Não foi possível carregar favoritos:', error);
  }
  return catalogState.favoriteIds;
}

async function renderCatalog() {
  if (path !== 'catalogo.html') return;
  if (!isSupabaseConfigured) return setupNotice('configure o Supabase para o catálogo puxar produtos reais do banco.');
  try {
    const initialCategory = getInitialCatalogCategoryFromUrl();
    const search = getParam('q') || qs('.search-overlay__input')?.value;
    const [products, categories] = await Promise.all([
      productService.getProducts({ search }),
      categoryService.getCategories(),
      loadFavoriteIds()
    ]);
    catalogState.allProducts = products;
    catalogState.categories = categories;
    catalogState.filters.category = initialCategory;
    renderCatalogFilters(categories, products);
    bindCatalogControls();
    renderCatalogProducts(applyCatalogFilters(products));
  } catch (error) { setupNotice(error.message); }
}


async function getCurrentUser() {
  if (!isSupabaseConfigured) return null;
  try {
    const session = await authService.getSession();
    return session?.user || null;
  } catch (error) {
    console.warn('Erro ao obter usuário:', error);
    return null;
  }
}

async function toggleFavorite(productId) {
  const user = await getCurrentUser();
  if (!user) {
    showLoginRequiredModal();
    return;
  }

  const id = String(productId || '').trim();
  if (!id) return;

  const { data: existing, error: findError } = await supabase
    .from('wishlists')
    .select('id')
    .eq('user_id', user.id)
    .eq('product_id', id)
    .maybeSingle();

  if (findError) throw findError;

  if (existing?.id) {
    const { error } = await supabase.from('wishlists').delete().eq('id', existing.id);
    if (error) throw error;
    catalogState.favoriteIds.delete(id);
    toast('Produto removido dos favoritos.');
  } else {
    const { error } = await supabase.from('wishlists').insert({ user_id: user.id, product_id: id });
    if (error) throw error;
    catalogState.favoriteIds.add(id);
    toast('Produto salvo nos favoritos.');
  }

  refreshFavoriteButtons();
  if (path === 'wishlist.html') await renderWishlist();
}

function refreshFavoriteButtons() {
  qsa('[data-wishlist-product]').forEach((button) => {
    const id = String(button.dataset.wishlistProduct || '');
    const active = catalogState.favoriteIds.has(id);
    button.classList.toggle('is-favorite', active);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    button.setAttribute('aria-label', active ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
    button.textContent = active ? '♥' : '♡';
  });
}

function setupFavoriteActions() {
  if (window.__concretoFavoritesBound) return;
  window.__concretoFavoritesBound = true;
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-wishlist-product]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    button.disabled = true;
    try {
      await toggleFavorite(button.dataset.wishlistProduct);
    } catch (error) {
      console.error('Erro ao atualizar favorito:', error);
      toast(error.message || 'Não foi possível atualizar os favoritos.', 'error');
    } finally {
      button.disabled = false;
    }
  });
}

function updateWishlistCount(count) {
  const countEl = qs('[data-wishlist-count]') || qs('.page-header__count');
  if (!countEl) return;
  countEl.textContent = count === 1 ? '1 produto encontrado' : `${count} produtos encontrados`;
}

function wishlistPageMarkup(products = []) {
  return `<section class="page-header"><div class="container"><div class="page-header__breadcrumb"><a href="index.html">Home</a><span>/</span>Favoritos</div><h1 class="page-header__title">Favoritos</h1><p class="page-header__count" data-wishlist-count>${products.length === 1 ? '1 produto encontrado' : `${products.length} produtos encontrados`}</p></div></section>
    <main class="wishlist-page container">
      <div class="wishlist-state ${products.length ? '' : 'wishlist-state--empty'}">
        <h2>${products.length ? 'Suas peças favoritas' : 'Nenhum favorito salvo'}</h2>
        <p>${products.length ? 'Produtos salvos na sua conta para comparar e comprar depois.' : 'Salve suas peças favoritas para encontrar tudo com facilidade depois.'}</p>
        <a href="catalogo.html" class="btn ${products.length ? 'btn--secondary' : 'btn--primary'}">Explorar Catálogo</a>
      </div>
      <div class="products-grid" id="favorites-grid">${products.length ? products.map(productCard).join('') : ''}</div>
    </main>`;
}

function replaceWishlistContent(markup) {
  const newsletter = qs('.newsletter');
  const footer = qs('footer.footer');
  qsa('section.page-header, main.wishlist-page').forEach(el => el.remove());
  const wrapper = document.createElement('div');
  wrapper.innerHTML = markup;
  const nodes = [...wrapper.childNodes];
  (newsletter || footer || document.body).before(...nodes);
}

async function renderWishlist() {
  if (path !== 'wishlist.html') return;

  if (!isSupabaseConfigured) {
    replaceWishlistContent(wishlistPageMarkup([]));
    setupNotice('configure o Supabase para salvar favoritos por cliente.');
    return;
  }

  const user = await getCurrentUser();
  if (!user) {
    replaceWishlistContent(wishlistPageMarkup([]));
    showLoginRequiredModal();
    return;
  }

  try {
    const favorites = await loadUserFavorites(user.id);
    await loadFavoriteIds();
    const products = favorites.map(item => item.products).filter(Boolean);
    replaceWishlistContent(wishlistPageMarkup(products));
    updateWishlistCount(products.length);
    refreshFavoriteButtons();
  } catch (error) {
    setupNotice(error.message || 'Não foi possível carregar favoritos.');
  }
}

async function renderProduct() {
  if (path !== 'produto.html') return;

  const main = qs('[data-product-page]') || qs('.product-page');
  const slug = getParam('slug');

  if (!main) return;
  renderProductSkeleton(main);

  if (!isSupabaseConfigured) {
    renderProductNotFound(main, 'Configure o Supabase para carregar produtos reais.');
    return;
  }

  if (!slug) {
    renderProductNotFound(main, 'Produto não informado. Volte ao catálogo e selecione uma peça.');
    return;
  }

  try {
    const product = await productService.getProductBySlug(slug);
    if (!product?.id || product.status !== 'active') {
      renderProductNotFound(main, 'Produto não encontrado ou indisponível.');
      return;
    }
    await renderProductDetail(main, product);
  } catch (error) {
    console.error('Erro ao carregar produto:', error);
    renderProductNotFound(main, 'Não encontramos esse produto. Ele pode ter sido removido ou estar indisponível.');
  }
}

function renderProductSkeleton(container) {
  container.innerHTML = `<div class="page-header__breadcrumb product-skeleton-line product-skeleton-line--small"></div>
    <div class="product-page__inner">
      <section class="product-gallery product-skeleton-gallery">
        <div class="product-gallery__thumbs">
          <span class="product-skeleton-thumb"></span>
          <span class="product-skeleton-thumb"></span>
          <span class="product-skeleton-thumb"></span>
          <span class="product-skeleton-thumb"></span>
        </div>
        <div class="product-gallery__main product-skeleton-main"></div>
      </section>
      <section class="product-info product-skeleton-info">
        <span class="product-skeleton-line product-skeleton-line--eyebrow"></span>
        <span class="product-skeleton-line product-skeleton-line--title"></span>
        <span class="product-skeleton-line product-skeleton-line--price"></span>
        <span class="product-skeleton-line"></span>
        <span class="product-skeleton-line product-skeleton-line--wide"></span>
        <div class="product-skeleton-options"><span></span><span></span><span></span><span></span></div>
        <div class="product-skeleton-button"></div>
      </section>
    </div>`;
}

function renderProductNotFound(container, message) {
  document.title = 'Produto não encontrado — CONCRETO.';
  container.innerHTML = `<section class="empty-state product-empty-state">
    <p class="product-info__category">CONCRETO.</p>
    <h1>Produto não encontrado</h1>
    <p>${escapeHtml(message)}</p>
    <div class="product-actions">
      <a href="catalogo.html" class="btn btn--primary">Voltar ao catálogo</a>
      <a href="index.html" class="btn btn--secondary">Ir para home</a>
    </div>
  </section>`;
}

async function renderProductDetail(container, product) {
  const images = (product.product_images || []).length
    ? [...product.product_images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    : [{ image_url: mainImage(product), alt_text: product.name, is_main: true }];
  const sizes = uniqueVariants(product, 'size');
  const colors = uniqueVariants(product, 'color');
  const price = product.sale_price || product.price;
  const stockTotal = getProductTotalStock(product);
  const outOfStock = stockTotal <= 0;
  const firstAvailableVariant = (product.product_variants || []).find(v => v?.is_active !== false && getVariantStock(v) > 0) || null;

  document.title = `${product.name} — CONCRETO.`;

  container.innerHTML = `<div class="page-header__breadcrumb">
      <a href="index.html">Home</a><span>/</span><a href="catalogo.html">Catálogo</a><span>/</span>${escapeHtml(product.name)}
    </div>
    <div class="product-page__inner" data-loaded-product="${escapeHtml(product.id)}">
      <section class="product-gallery">
        <div class="product-gallery__thumbs">
          ${images.map((img, idx) => `<button class="product-gallery__thumb ${idx === 0 ? 'active' : ''}" type="button">
            <img src="${escapeHtml(img.image_url)}" data-full="${escapeHtml(img.image_url)}" alt="${escapeHtml(img.alt_text || product.name)}">
          </button>`).join('')}
        </div>
        <div class="product-gallery__main">
          <img src="${escapeHtml(images[0].image_url)}" alt="${escapeHtml(product.name)}" data-product-main-image>
        </div>
      </section>
      <section class="product-info">
        <div class="product-info__category">${escapeHtml(product.categories?.name || 'CONCRETO.')}</div>
        <h1 class="product-info__name">${escapeHtml(product.name)}</h1>
        <p class="product-info__price">${product.sale_price ? `<span class="product-price-old">${BRL.format(product.price)}</span> ` : ''}${BRL.format(price)}</p>
        <p class="product-info__installments">ou 3x de ${BRL.format(Number(price || 0) / 3)} sem juros</p>
        <p class="product-info__desc">${escapeHtml(product.short_description || product.description || 'Peça CONCRETO com acabamento premium e identidade urbana.')}</p>
        <div class="product-stock-note ${outOfStock ? 'is-out' : ''}" data-stock-note>${stockTotal > 0 ? `${stockTotal} unidades disponíveis` : 'Produto indisponível no momento'}</div>
        <div class="product-option">
          <span>Tamanho</span>
          <div class="size-options">
            ${sizes.map((v) => { const sizeAvailable = (product.product_variants || []).some(variant => variant?.is_active !== false && variant.size === v.size && getVariantStock(variant) > 0); const active = firstAvailableVariant?.size === v.size; return `<button class="size-option ${active ? 'active' : ''} ${!sizeAvailable ? 'is-disabled' : ''}" type="button" data-size="${escapeHtml(v.size)}" ${!sizeAvailable ? 'disabled aria-disabled="true"' : ''}>${escapeHtml(v.size)}</button>`; }).join('') || '<span class="product-muted">Sem tamanhos cadastrados</span>'}
          </div>
        </div>
        <div class="product-option">
          <span>Cor</span>
          <div class="color-options">
            ${colors.map((v) => { const colorAvailable = (product.product_variants || []).some(variant => variant?.is_active !== false && variant.color === v.color && getVariantStock(variant) > 0); const active = firstAvailableVariant?.color === v.color; return `<button class="color-option ${active ? 'active' : ''} ${!colorAvailable ? 'is-disabled' : ''}" type="button" data-color="${escapeHtml(v.color)}" style="background:${escapeHtml(v.color_hex || '#111')}" aria-label="${escapeHtml(v.color)}" ${!colorAvailable ? 'disabled aria-disabled="true"' : ''}></button>`; }).join('') || '<span class="product-muted">Sem cores cadastradas</span>'}
          </div>
        </div>
        <div class="product-option">
          <span>Quantidade</span>
          <div class="quantity-control">
            <button type="button" data-qty-minus>-</button>
            <input type="number" value="1" min="1" max="${Math.max(1, stockTotal)}" data-product-qty>
            <button type="button" data-qty-plus>+</button>
          </div>
        </div>
        <div class="product-actions">
          <button class="btn btn--primary btn--full ${outOfStock ? 'is-disabled' : ''}" data-add-cart ${outOfStock ? 'aria-disabled="true"' : ''}>${outOfStock ? 'Sem estoque' : 'Adicionar ao Carrinho'}</button>
          <button class="btn btn--secondary btn--full ${outOfStock ? 'is-disabled' : ''}" data-buy-now ${outOfStock ? 'aria-disabled="true"' : ''}>${outOfStock ? 'Sem estoque' : 'Comprar Agora'}</button>
        </div>
        <button type="button" class="wishlist-link" data-wishlist-product="${escapeHtml(product.id)}">Adicionar aos favoritos</button>
        <div class="product-tabs">
          <div class="product-tabs__nav">
            <button class="product-tabs__btn active" type="button" data-tab="desc">Descrição</button>
            <button class="product-tabs__btn" type="button" data-tab="medidas">Medidas</button>
            <button class="product-tabs__btn" type="button" data-tab="trocas">Entrega e troca</button>
          </div>
          <div class="product-tabs__panel active" data-panel="desc"><p>${escapeHtml(product.description || product.short_description || 'Produto CONCRETO.')}</p></div>
          <div class="product-tabs__panel" data-panel="medidas"><p>Consulte a modelagem da peça antes da compra. Em caso de dúvida, fale com o atendimento.</p></div>
          <div class="product-tabs__panel" data-panel="trocas"><p>Envio para todo o Brasil. Primeira troca em até 7 dias após o recebimento, mantendo etiqueta e embalagem original.</p></div>
        </div>
      </section>
    </div>
    <section class="related-products" data-related-products>
      <div class="products-section__header"><h2 class="products-section__title">Relacionados</h2><a href="catalogo.html" class="categories__link">Ver mais</a></div>
      <div class="products-grid"><p>Carregando relacionados...</p></div>
    </section>`;

  wireProductInteractions(product);
  await renderRelatedProducts(product);
}

function getSelectedVariant(product) {
  const size = qs('.size-option.active')?.dataset.size;
  const color = qs('.color-option.active')?.dataset.color;
  return (product.product_variants || []).find(v => v?.is_active !== false && v.size === size && v.color === color) || null;
}

function updateVariantState(product) {
  const variant = getSelectedVariant(product);
  const stock = getVariantStock(variant);
  const qty = qs('[data-product-qty]');
  const note = qs('[data-stock-note]');
  const add = qs('[data-add-cart]');
  const buy = qs('[data-buy-now]');
  if (qty) {
    qty.max = Math.max(1, stock);
    qty.value = Math.min(Number(qty.value || 1), Math.max(1, stock));
  }
  if (note) note.textContent = variant ? (stock > 0 ? `${stock} unidades disponíveis em ${variant.size} / ${variant.color}` : 'Sem estoque nessa variação') : 'Selecione uma variação';
  [add, buy].forEach(btn => { if (btn) { const blocked = !variant || stock <= 0; btn.disabled = false; btn.setAttribute('aria-disabled', blocked ? 'true' : 'false'); btn.classList.toggle('is-disabled', blocked); btn.textContent = blocked ? 'Sem estoque' : (btn.hasAttribute('data-buy-now') ? 'Comprar Agora' : 'Adicionar ao Carrinho'); } });
}

function wireProductInteractions(product) {
  qsa('.product-gallery__thumb').forEach(btn => btn.addEventListener('click', () => {
    qsa('.product-gallery__thumb').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const full = qs('img', btn)?.dataset.full;
    const main = qs('[data-product-main-image]');
    if (main && full) main.src = full;
  }));

  qsa('.size-option').forEach(btn => btn.addEventListener('click', () => {
    if (btn.disabled) return;
    qsa('.size-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateVariantState(product);
  }));

  qsa('.color-option').forEach(btn => btn.addEventListener('click', () => {
    if (btn.disabled) return;
    qsa('.color-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateVariantState(product);
  }));

  qs('[data-qty-minus]')?.addEventListener('click', () => {
    const input = qs('[data-product-qty]');
    if (input) input.value = Math.max(1, Number(input.value || 1) - 1);
  });
  qs('[data-qty-plus]')?.addEventListener('click', () => {
    const input = qs('[data-product-qty]');
    if (input) input.value = Math.min(Number(input.max || 99), Number(input.value || 1) + 1);
  });

  qsa('[data-add-cart], [data-buy-now]').forEach(btn => btn.addEventListener('click', async (e) => {
    e.preventDefault();

    if (!await requireLoginBeforePurchase()) return;

    const variant = getSelectedVariant(product);
    const stock = getVariantStock(variant);
    if (!variant || stock <= 0 || isProductOutOfStock(product)) {
      showOutOfStockModal();
      return;
    }

    const qty = Math.max(1, Number(qs('[data-product-qty]')?.value || 1));
    if (qty > stock) {
      toast(`Só temos ${stock} unidade(s) disponível(is) nessa variação.`, 'error');
      return;
    }

    cartService.addLocalItem(product, variant, qty);
    updateCartBadge();
    if (btn.hasAttribute('data-buy-now')) {
      location.href = 'checkout.html';
    } else {
      toast('Produto adicionado ao carrinho.');
    }
  }));

  qsa('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
    qsa('[data-tab]').forEach(b => b.classList.remove('active'));
    qsa('[data-panel]').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    qs(`[data-panel="${btn.dataset.tab}"]`)?.classList.add('active');
  }));

  updateVariantState(product);
}

async function renderRelatedProducts(product) {
  const grid = qs('[data-related-products] .products-grid');
  if (!grid) return;
  try {
    const products = await productService.getProducts({ category: product.categories?.slug });
    grid.innerHTML = products.filter(p => p.id !== product.id).slice(0, 4).map(productCard).join('') || '<p>Nenhum produto relacionado no momento.</p>';
  } catch {
    grid.innerHTML = '<p>Não foi possível carregar relacionados.</p>';
  }
}

function renderCart() {
  if (path !== 'carrinho.html') return;
  const items = cartService.getLocalCart();
  const container = qs('.cart__items') || qs('.cart-items') || qs('main');
  const subtotal = items.reduce((s, i) => s + Number(i.unit_price) * Number(i.quantity), 0);
  if (container) container.innerHTML = items.length ? items.map((i, idx) => `<div class="cart-item" data-cart-index="${idx}"><img src="${i.image}" class="cart-item__image" alt="${i.name}"><div class="cart-item__info"><h3>${i.name}</h3><p>${i.size} / ${i.color}</p><strong>${BRL.format(i.unit_price)}</strong></div><div class="quantity-control"><button data-cart-qty="-1">−</button><input value="${i.quantity}" readonly><button data-cart-qty="1">+</button></div><button class="cart-item__remove" data-cart-remove>Remover</button></div>`).join('') : '<div class="empty-state"><h2>Seu carrinho está vazio</h2><a href="catalogo.html" class="btn btn--primary">Ver catálogo</a></div>';
  qsa('[data-cart-remove]').forEach(btn => btn.addEventListener('click', () => { cartService.removeLocalItem(Number(btn.closest('[data-cart-index]').dataset.cartIndex)); renderCart(); updateCartBadge(); }));
  qsa('[data-cart-qty]').forEach(btn => btn.addEventListener('click', () => {
    const idx = Number(btn.closest('[data-cart-index]').dataset.cartIndex);
    const items = cartService.getLocalCart();
    cartService.updateLocalItem(idx, Number(items[idx].quantity) + Number(btn.dataset.cartQty));
    renderCart(); updateCartBadge();
  }));
  qsa('[data-cart-subtotal], .cart-summary__subtotal strong, .summary-row strong').forEach((el, idx) => { if (idx < 2) el.textContent = BRL.format(subtotal); });
  const totalEl = qs('[data-cart-total]') || qsa('.cart-summary__total strong, .summary-total strong').at(-1);
  if (totalEl) totalEl.textContent = BRL.format(subtotal);
}

async function setupCheckout() {
  if (path !== 'checkout.html') return;
  if (!await isUserLoggedIn()) {
    renderEmptyCheckout();
    showLoginRequiredModal();
    setTimeout(() => { location.href = 'login.html?redirect=checkout.html'; }, 900);
    return;
  }
  renderCheckoutSummary();

  qsa('input[name="shipping_method"]').forEach(input => {
    input.addEventListener('change', renderCheckoutSummary);
  });

  qsa('[data-coupon-apply]').forEach(btn => btn.addEventListener('click', async () => {
    const items = cartService.getLocalCart();
    if (!items.length) return toast('Adicione uma peça antes de aplicar cupom.', 'error');
    if (!isSupabaseConfigured) return toast('Configure o Supabase para validar cupons reais.', 'error');
    try {
      const code = qs('[data-coupon-code]')?.value || qs('input[name="coupon"]')?.value;
      const subtotal = calculateCheckoutTotals(items).subtotal;
      const result = await couponService.validateCoupon(code, subtotal);
      appliedCoupon = result.coupon;
      appliedDiscount = result.discount;
      renderCheckoutSummary();
      toast(`Cupom aplicado: -${BRL.format(appliedDiscount)}`);
    } catch (error) {
      toast(error.message, 'error');
    }
  }));

  const checkoutForm = qs('[data-checkout-form]');
  checkoutForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = cartService.getLocalCart();
    const totalItems = items.reduce((sum, item) => sum + Number(item.quantity || item.quantidade || 0), 0);
    if (!items.length || totalItems <= 0) {
      renderEmptyCheckout();
      return toast('Seu carrinho está vazio. Adicione produtos antes de finalizar o pedido.', 'error');
    }
    if (!await isUserLoggedIn()) {
      showLoginRequiredModal();
      return;
    }
    const stockValidation = await validateCartStock(items);
    if (!stockValidation.valid) {
      if (stockValidation.reason === 'out_of_stock') showOutOfStockModal();
      return toast(stockValidation.message, 'error');
    }
    if (!isSupabaseConfigured) return toast('Configure o Supabase antes de finalizar pedidos reais.', 'error');

    const button = qs('[data-checkout-submit]', checkoutForm);
    try {
      setButtonLoading(button, true, 'Simulando pagamento...');
      const fd = new FormData(checkoutForm);
      const shippingRadio = qs('input[name="shipping_method"]:checked');
      const shipping = {
        method: shippingRadio?.value || 'Entrega padrão',
        price: Number(shippingRadio?.dataset.price || 0),
        deadline: shippingRadio?.value === 'Retirada' ? 'Retirada no local' : '3 a 7 dias úteis'
      };
      const customer = {
        full_name: String(fd.get('full_name') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        cpf: String(fd.get('cpf') || '').trim()
      };
      const address = {
        recipient_name: customer.full_name,
        phone: customer.phone,
        cep: String(fd.get('cep') || '').trim(),
        street: String(fd.get('street') || '').trim(),
        number: String(fd.get('number') || '').trim(),
        complement: String(fd.get('complement') || '').trim(),
        neighborhood: String(fd.get('neighborhood') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        state: String(fd.get('state') || '').trim().toUpperCase()
      };

      if (!customer.full_name || !customer.email || !customer.phone || !address.cep || !address.street || !address.number || !address.neighborhood || !address.city || !address.state) {
        throw new Error('Preencha os dados obrigatórios para finalizar o pedido.');
      }

      const order = await orderService.createOrder({
        customer,
        address,
        items,
        coupon: appliedCoupon,
        discount: appliedDiscount,
        shipping,
        payment_method: 'demo'
      });
      cartService.clearLocalCart();
      updateCartBadge();
      location.href = `pedido-confirmado.html?order=${order.order_number}`;
    } catch (error) {
      toast(error.message || 'Não foi possível finalizar o pedido demo agora.', 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });
}

function getSelectedShippingPrice() {
  const input = qs('input[name="shipping_method"]:checked');
  return Number(input?.dataset.price || 0);
}

function calculateCheckoutTotals(items) {
  const subtotal = items.reduce((s, i) => s + Number(i.unit_price || 0) * Number(i.quantity || 0), 0);
  const shipping = items.length ? getSelectedShippingPrice() : 0;
  const discount = items.length ? Number(appliedDiscount || 0) : 0;
  const total = Math.max(0, subtotal - discount + shipping);
  return { subtotal, shipping, discount, total };
}

function renderEmptyCheckout() {
  const summary = qs('[data-checkout-summary]') || qs('.cart-summary') || qs('.checkout-summary');
  const submit = qs('[data-checkout-submit]');

  appliedCoupon = null;
  appliedDiscount = 0;

  if (submit) {
    submit.disabled = true;
    submit.setAttribute('aria-disabled', 'true');
  }

  if (summary) {
    summary.innerHTML = `<h2>Resumo do pedido</h2>
      <div data-checkout-items class="checkout-summary__items">
        <div class="checkout-empty">
          <span class="checkout-empty__mark">CONCRETO.</span>
          <h2>Seu carrinho está vazio.</h2>
          <p>Adicione produtos antes de finalizar o pedido.</p>
          <a href="carrinho.html" class="btn btn--primary btn--full">Voltar ao carrinho</a>
        </div>
      </div>
      <div class="cart-summary__row"><span>Subtotal</span><strong data-checkout-subtotal>${BRL.format(0)}</strong></div>
      <div class="cart-summary__row"><span>Desconto</span><strong data-checkout-discount>-${BRL.format(0)}</strong></div>
      <div class="cart-summary__row"><span>Frete</span><strong data-checkout-shipping>${BRL.format(0)}</strong></div>
      <div class="cart-summary__coupon"><input name="coupon" data-coupon-code placeholder="Cupom" disabled><button type="button" data-coupon-apply disabled>Aplicar</button></div>
      <div class="cart-summary__total"><span>Total</span><strong data-checkout-total>${BRL.format(0)}</strong></div>
      <button type="submit" class="btn btn--primary btn--full" data-checkout-submit disabled aria-disabled="true">Finalizar pedido demo</button>
      <a href="catalogo.html" class="btn btn--secondary btn--full">Voltar ao Catálogo</a>`;
  }
}

function renderCheckoutSummary() {
  if (path !== 'checkout.html') return;
  const items = cartService.getLocalCart();
  const summary = qs('[data-checkout-summary]') || qs('.cart-summary') || qs('.checkout-summary');

  const totalItems = items.reduce((sum, item) => sum + Number(item.quantity || item.quantidade || 0), 0);

  if (!items.length || totalItems <= 0) {
    renderEmptyCheckout();
    return;
  }

  const { subtotal, shipping, discount, total } = calculateCheckoutTotals(items);
  const submit = qs('[data-checkout-submit]');
  if (submit) submit.disabled = false;

  const itemsEl = qs('[data-checkout-items]');
  if (itemsEl) {
    itemsEl.innerHTML = items.map(i => `<div class="checkout-summary-item">
      <img src="${escapeHtml(i.image || 'assets/img/product-placeholder.jpg')}" alt="${escapeHtml(i.name)}">
      <div>
        <strong>${escapeHtml(i.name)}</strong>
        <span>${escapeHtml(i.size || '-')} / ${escapeHtml(i.color || '-')} · ${Number(i.quantity || 1)} un.</span>
      </div>
      <b>${BRL.format(Number(i.unit_price || 0) * Number(i.quantity || 0))}</b>
    </div>`).join('');
  }

  const subtotalEl = qs('[data-checkout-subtotal]');
  const discountEl = qs('[data-checkout-discount]');
  const shippingEl = qs('[data-checkout-shipping]');
  const totalEl = qs('[data-checkout-total]');
  if (subtotalEl) subtotalEl.textContent = BRL.format(subtotal);
  if (discountEl) discountEl.textContent = `-${BRL.format(discount)}`;
  if (shippingEl) shippingEl.textContent = BRL.format(shipping);
  if (totalEl) totalEl.textContent = BRL.format(total);

  if (summary && !itemsEl) {
    summary.innerHTML = `<h2>Resumo do pedido</h2>
      <div class="checkout-demo-inline"><strong>Modo demonstração</strong><span>Nenhuma cobrança real será feita.</span></div>
      <div class="checkout-summary__items">${items.map(i => `<div class="checkout-summary-item"><span>${Number(i.quantity || 1)}x ${escapeHtml(i.name)}</span><strong>${BRL.format(Number(i.unit_price || 0) * Number(i.quantity || 0))}</strong></div>`).join('')}</div>
      <div class="cart-summary__row"><span>Subtotal</span><strong>${BRL.format(subtotal)}</strong></div>
      <div class="cart-summary__row"><span>Desconto</span><strong>-${BRL.format(discount)}</strong></div>
      <div class="cart-summary__row"><span>Frete</span><strong>${BRL.format(shipping)}</strong></div>
      <div class="cart-summary__total"><span>Total</span><strong>${BRL.format(total)}</strong></div>
      <button type="submit" class="btn btn--primary btn--full" data-checkout-submit>Finalizar pedido demo</button>
      <a href="catalogo.html" class="btn btn--secondary btn--full">Voltar ao Catálogo</a>`;
  }
}

function setButtonLoading(button, isLoading, loadingText = 'Carregando...') {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
  }
}

function normalizeAuthError(error) {
  const msg = String(error?.message || '');
  if (msg.includes('Invalid login credentials')) return 'Email ou senha incorretos. Se você acabou de criar sua conta, confirme seu e-mail antes de entrar.';
  if (msg.toLowerCase().includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (msg.toLowerCase().includes('already')) return 'Este e-mail já está cadastrado. Tente entrar na sua conta.';
  return msg || 'Não foi possível concluir a ação agora. Tente novamente.';
}

function validateAuthFields({ fullName, email, phone, password, isRegister }) {
  if (isRegister && !String(fullName || '').trim()) return 'Informe seu nome completo.';
  if (!/^\S+@\S+\.\S+$/.test(String(email || '').trim())) return 'Informe um e-mail válido.';
  if (isRegister && !String(phone || '').trim()) return 'Informe seu telefone.';
  if (!password || String(password).length < 6) return 'A senha precisa ter no mínimo 6 caracteres.';
  return null;
}

function showVerifyEmailModal(email) {
  let modal = qs('#verifyEmailModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'verifyEmailModal';
    modal.className = 'auth-modal';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `<div class="auth-modal__overlay" data-close-verify-modal></div>
    <div class="auth-modal__card" role="dialog" aria-modal="true" aria-labelledby="verifyEmailTitle">
      <div class="auth-modal__icon" aria-hidden="true">✉</div>
      <p class="auth-modal__eyebrow">Cadastro criado</p>
      <h2 id="verifyEmailTitle">Confirme seu e-mail</h2>
      <p>Enviamos um link de confirmação para o seu e-mail. Acesse sua caixa de entrada e confirme sua conta para entrar na CONCRETO.</p>
      <div class="auth-modal__email">${escapeHtml(email)}</div>
      <p class="auth-modal__hint">Não encontrou? Verifique a caixa de spam ou promoções.</p>
      <div class="auth-modal__actions">
        <button type="button" class="btn btn--primary" data-close-verify-modal>Entendi</button>
        <a class="btn btn--secondary" href="login.html">Ir para login</a>
      </div>
    </div>`;

  modal.classList.add('active');
  document.body.classList.add('no-scroll');
  qsa('[data-close-verify-modal]', modal).forEach(el => el.addEventListener('click', hideVerifyEmailModal));
}

function hideVerifyEmailModal() {
  qs('#verifyEmailModal')?.classList.remove('active');
  document.body.classList.remove('no-scroll');
}


function isValidEmail(email) {
  return /^\S+@\S+\.\S+$/.test(String(email || '').trim());
}

function showForgotPasswordModal() {
  let modal = qs('#forgotPasswordModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'forgotPasswordModal';
    modal.className = 'auth-modal';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `<div class="auth-modal__overlay" data-close-forgot-modal></div>
    <div class="auth-modal__card" role="dialog" aria-modal="true" aria-labelledby="forgotPasswordTitle">
      <button type="button" class="auth-modal__close" data-close-forgot-modal aria-label="Fechar">×</button>
      <div class="auth-modal__icon" aria-hidden="true">↺</div>
      <p class="auth-modal__eyebrow">Recuperação de acesso</p>
      <h2 id="forgotPasswordTitle">Recuperar senha</h2>
      <p>Digite o e-mail cadastrado na sua conta. Enviaremos um link seguro para você criar uma nova senha.</p>
      <form class="auth-modal__form" id="forgot-password-form" novalidate>
        <label for="forgot-email">E-mail</label>
        <input type="email" id="forgot-email" name="email" autocomplete="email" placeholder="seuemail@exemplo.com" required>
        <button type="submit" class="btn btn--primary btn--full">Enviar link de recuperação</button>
      </form>
      <p class="auth-modal__message" id="forgot-password-message" role="status" aria-live="polite"></p>
      <p class="auth-modal__hint">Verifique também a caixa de spam ou promoções.</p>
    </div>`;

  modal.classList.add('active');
  document.body.classList.add('no-scroll');
  qsa('[data-close-forgot-modal]', modal).forEach(el => el.addEventListener('click', hideForgotPasswordModal));

  const form = qs('#forgot-password-form', modal);
  const message = qs('#forgot-password-message', modal);
  const emailInput = qs('#forgot-email', modal);
  setTimeout(() => emailInput?.focus(), 120);

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isSupabaseConfigured) return toast('Configure o Supabase antes de recuperar senha.', 'error');

    const email = String(emailInput?.value || '').trim().toLowerCase();
    const button = qs('button[type="submit"]', form);

    if (!email) {
      message.textContent = 'Informe o e-mail cadastrado na sua conta.';
      message.className = 'auth-modal__message is-error';
      return;
    }

    if (!isValidEmail(email)) {
      message.textContent = 'Digite um e-mail válido.';
      message.className = 'auth-modal__message is-error';
      return;
    }

    try {
      setButtonLoading(button, true, 'Enviando...');
      await authService.resetPasswordForEmail(email);
      message.textContent = 'Enviamos um link de recuperação para o seu e-mail. Verifique sua caixa de entrada.';
      message.className = 'auth-modal__message is-success';
      form.reset();
    } catch (error) {
      console.error('Erro ao enviar recuperação de senha:', error);
      message.textContent = 'Não foi possível enviar o link de recuperação. Tente novamente.';
      message.className = 'auth-modal__message is-error';
    } finally {
      setButtonLoading(button, false);
    }
  });
}

function hideForgotPasswordModal() {
  qs('#forgotPasswordModal')?.classList.remove('active');
  document.body.classList.remove('no-scroll');
}

async function setupResetPasswordPage() {
  if (path !== 'nova-senha.html') return;
  if (!isSupabaseConfigured) return setupNotice('Configure o Supabase antes de alterar a senha.');

  const form = qs('[data-reset-password-form]');
  if (!form) return;
  const status = qs('[data-reset-status]');
  const button = qs('button[type="submit"]', form);

  try {
    let session = await authService.getSession();

    // Em alguns redirects do Supabase a sessão demora alguns milissegundos
    // para ser recuperada a partir da URL. Aguarda uma vez antes de invalidar.
    if (!session?.user) {
      await new Promise(resolve => setTimeout(resolve, 650));
      session = await authService.getSession();
    }

    if (!session?.user) {
      status.textContent = 'Link inválido ou expirado. Solicite uma nova recuperação de senha.';
      status.className = 'auth-reset-status is-error';
      button.disabled = true;
      return;
    }
    status.textContent = 'Link validado. Crie sua nova senha abaixo.';
    status.className = 'auth-reset-status is-success';
  } catch (error) {
    status.textContent = 'Não foi possível validar o link. Solicite uma nova recuperação de senha.';
    status.className = 'auth-reset-status is-error';
    button.disabled = true;
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fd = new FormData(form);
    const password = String(fd.get('password') || '');
    const confirmPassword = String(fd.get('confirm_password') || '');

    if (password.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres.', 'error');
    if (password !== confirmPassword) return toast('As senhas não conferem.', 'error');

    try {
      setButtonLoading(button, true, 'Salvando...');
      await authService.updatePassword(password);
      status.textContent = 'Sua senha foi atualizada com sucesso. Você já pode entrar na sua conta.';
      status.className = 'auth-reset-status is-success';
      toast('Senha atualizada com sucesso.');
      await authService.signOut().catch(() => null);
      setTimeout(() => { location.href = 'login.html'; }, 1400);
    } catch (error) {
      console.error('Erro ao atualizar senha:', error);
      toast(normalizeAuthError(error), 'error');
      setButtonLoading(button, false);
    }
  });
}


async function setupAuthForms() {
  if (!['login.html', 'cadastro.html'].includes(path)) return;

  const loginForm = qs('[data-login-form], form[data-auth="login"]');
  const registerForm = qs('[data-register-form], form[data-auth="register"]');
  const loginToggle = qs('[data-login-toggle]');
  const registerToggle = qs('[data-register-toggle]');

  loginToggle?.addEventListener('click', () => {
    if (loginForm) loginForm.style.display = '';
    if (registerForm) registerForm.style.display = 'none';
  });
  registerToggle?.addEventListener('click', () => {
    if (loginForm) loginForm.style.display = 'none';
    if (registerForm) registerForm.style.display = '';
  });

  qs('#forgot-password-link')?.addEventListener('click', (event) => {
    event.preventDefault();
    showForgotPasswordModal();
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return toast('Configure o Supabase antes de autenticar.', 'error');
    const button = qs('button[type="submit"], button:not([type])', loginForm);
    const fd = new FormData(loginForm);
    const email = fd.get('email') || qs('input[type="email"]', loginForm)?.value;
    const password = fd.get('password') || qs('input[type="password"]', loginForm)?.value;
    const validation = validateAuthFields({ email, password, isRegister: false });
    if (validation) return toast(validation, 'error');

    try {
      setButtonLoading(button, true, 'Entrando...');
      const data = await authService.signIn(email, password);
      if (data?.user?.id) await cartService.syncLocalCart(data.user.id);
      toast('Login realizado com sucesso.');
      const redirect = getParam('redirect') || ((await authService.isAdmin()) ? 'admin-dashboard.html' : 'minha-conta.html');
      setTimeout(() => { location.href = redirect; }, 500);
    } catch (error) {
      toast(normalizeAuthError(error), 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });

  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return toast('Configure o Supabase antes de criar conta.', 'error');
    const button = qs('button[type="submit"], button:not([type])', registerForm);
    const fd = new FormData(registerForm);
    const fullName = fd.get('full_name') || fd.get('nome') || qs('input[name="full_name"], input[name="nome"]', registerForm)?.value || '';
    const phone = fd.get('phone') || fd.get('telefone') || qs('input[name="phone"], input[name="telefone"]', registerForm)?.value || '';
    const email = fd.get('email') || qs('input[type="email"]', registerForm)?.value;
    const password = fd.get('password') || qs('input[type="password"]', registerForm)?.value;
    const validation = validateAuthFields({ fullName, email, phone, password, isRegister: true });
    if (validation) return toast(validation, 'error');

    try {
      setButtonLoading(button, true, 'Criando conta...');
      const data = await authService.signUp({ email, password, full_name: fullName, phone });

      if (data?.session) {
        if (data.user?.id) await cartService.syncLocalCart(data.user.id);
        toast('Conta criada com sucesso. Entrando...');
        setTimeout(() => { location.href = 'minha-conta.html'; }, 700);
      } else {
        showVerifyEmailModal(email);
      }
    } catch (error) {
      toast(normalizeAuthError(error), 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });
}

async function renderAccount() {
  if (!['minha-conta.html', 'meus-pedidos.html'].includes(path)) return;
  if (!isSupabaseConfigured) return setupNotice('configure o Supabase para acessar a conta.');

  try {
    const session = await authService.getSession();
    if (!session?.user) return location.href = `login.html?redirect=${path}`;

    const user = session.user;
    const profile = await authService.getProfile(user.id);
    const main = qs('main') || document.body;

    if (path === 'meus-pedidos.html') {
      const orders = await orderService.getUserOrders();
      main.innerHTML = renderOrdersPage(orders);
      return;
    }

    const [orders, addresses, favorites] = await Promise.all([
      orderService.getUserOrders().catch(() => []),
      loadUserAddresses(user.id).catch(() => []),
      loadUserFavorites(user.id).catch(() => [])
    ]);

    main.innerHTML = renderAccountDashboard({ user, profile, orders, addresses, favorites });
    wireAccountDashboard(user, profile);
  } catch (error) {
    setupNotice(normalizeAuthError(error));
  }
}

async function loadUserAddresses(userId) {
  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

async function loadUserFavorites(userId) {
  const { data, error } = await supabase
    .from('wishlists')
    .select('*, products(*, categories:category_id(id,name,slug), product_images(*), product_variants(*))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

function renderOrdersPage(orders) {
  return `<section class="page-header"><div class="container"><div class="page-header__breadcrumb"><a href="index.html">Home</a><span>/</span><a href="minha-conta.html">Minha conta</a><span>/</span>Meus pedidos</div><h1 class="page-header__title">Meus pedidos</h1></div></section>
    <section class="container account-orders-page">
      <div class="account-panel account-panel--full">
        ${orders.length ? `<div class="account-orders-list">${orders.map(renderOrderCard).join('')}</div>` : renderAccountEmpty('Você ainda não fez nenhum pedido.', 'Quando comprar na CONCRETO, seus pedidos vão aparecer aqui.', 'Ver catálogo', 'catalogo.html')}
      </div>
    </section>`;
}

function renderAccountDashboard({ user, profile, orders, addresses, favorites }) {
  const displayName = profile?.full_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Cliente';
  const firstName = displayName.split(' ')[0];
  const defaultAddress = addresses.find(a => a.is_default) || addresses[0];
  const lastOrders = orders.slice(0, 3);
  const favoriteProducts = favorites.map(f => f.products).filter(Boolean).slice(0, 4);

  return `<section class="account-page container">
    <header class="account-hero">
      <div>
        <span class="account-eyebrow">Área do cliente</span>
        <h1>Olá, ${escapeHtml(firstName)}</h1>
        <p>Gerencie seus dados, pedidos e favoritos na CONCRETO.</p>
        <div class="account-identity">
          <span>${escapeHtml(user.email || '')}</span>
          ${profile?.phone ? `<span>${escapeHtml(profile.phone)}</span>` : ''}
        </div>
      </div>
      <div class="account-logout-area">
        <button class="account-logout-button" type="button" data-logout>
          Sair da conta
        </button>
        <small>Encerra sua sessão neste dispositivo.</small>
      </div>
    </header>

    <div class="account-metrics">
      <a href="#pedidos" class="account-metric"><strong>${orders.length}</strong><span>Pedidos</span></a>
      <a href="#favoritos" class="account-metric"><strong>${favorites.length}</strong><span>Favoritos</span></a>
      <a href="#enderecos" class="account-metric"><strong>${addresses.length}</strong><span>Endereços</span></a>
      <a href="#dados" class="account-metric"><strong>✓</strong><span>Dados da conta</span></a>
    </div>

    <div class="account-layout">
      <aside class="account-sidebar">
        <a href="#visao-geral" class="active">Visão geral</a>
        <a href="#pedidos">Meus pedidos</a>
        <a href="#dados">Meus dados</a>
        <a href="#enderecos">Endereços</a>
        <a href="#favoritos">Favoritos</a>
        <button class="account-sidebar-logout" type="button" data-logout>Sair da conta</button>
      </aside>

      <div class="account-content">
        <section class="account-panel" id="visao-geral">
          <div class="account-panel__header"><h2>Visão geral</h2><a href="catalogo.html">Continuar comprando</a></div>
          <div class="account-overview-grid">
            <div><span>Nome</span><strong>${escapeHtml(displayName)}</strong></div>
            <div><span>E-mail</span><strong>${escapeHtml(user.email || '-')}</strong></div>
            <div><span>Telefone</span><strong>${escapeHtml(profile?.phone || '-')}</strong></div>
            <div><span>Último pedido</span><strong>${orders[0]?.order_number || '-'}</strong></div>
          </div>
        </section>

        <section class="account-panel" id="pedidos">
          <div class="account-panel__header"><h2>Meus pedidos</h2><a href="meus-pedidos.html">Ver todos</a></div>
          ${lastOrders.length ? `<div class="account-orders-list">${lastOrders.map(renderOrderCard).join('')}</div>` : renderAccountEmpty('Você ainda não fez nenhum pedido.', 'Escolha suas peças e acompanhe tudo por aqui.', 'Ver catálogo', 'catalogo.html')}
        </section>

        <section class="account-panel" id="dados">
          <div class="account-panel__header"><h2>Meus dados</h2><span>Perfil</span></div>
          <form class="account-form" data-account-profile-form>
            <label>Nome completo<input name="full_name" value="${escapeHtml(profile?.full_name || '')}" required></label>
            <label>E-mail<input value="${escapeHtml(user.email || '')}" disabled></label>
            <label>Telefone<input name="phone" value="${escapeHtml(profile?.phone || '')}"></label>
            <button class="btn btn--primary" type="submit">Salvar alterações</button>
          </form>
        </section>

        <section class="account-panel" id="enderecos">
          <div class="account-panel__header"><h2>Endereços</h2><span>Entrega</span></div>
          ${defaultAddress ? `<div class="account-address-card"><strong>${escapeHtml(defaultAddress.recipient_name || displayName)}</strong><p>${escapeHtml(defaultAddress.street || '')}, ${escapeHtml(defaultAddress.number || '')} ${defaultAddress.complement ? `- ${escapeHtml(defaultAddress.complement)}` : ''}</p><p>${escapeHtml(defaultAddress.neighborhood || '')} — ${escapeHtml(defaultAddress.city || '')}/${escapeHtml(defaultAddress.state || '')}</p><span>CEP ${escapeHtml(defaultAddress.cep || '')}</span></div>` : renderAccountEmpty('Nenhum endereço salvo.', 'Você poderá salvar um endereço durante o checkout.', 'Ir ao checkout', 'checkout.html')}
        </section>

        <section class="account-panel" id="favoritos">
          <div class="account-panel__header"><h2>Favoritos</h2><a href="wishlist.html">Ver favoritos</a></div>
          ${favoriteProducts.length ? `<div class="products-grid account-favorites-grid">${favoriteProducts.map(productCard).join('')}</div>` : renderAccountEmpty('Nenhum favorito ainda.', 'Marque produtos como favoritos para encontrá-los rapidamente.', 'Ver catálogo', 'catalogo.html')}
        </section>
      </div>
    </div>
  </section>`;
}

function renderOrderCard(order) {
  return `<a class="account-order-card" href="pedido-detalhe.html?order=${encodeURIComponent(order.order_number)}">
    <div><span>Pedido</span><strong>${escapeHtml(order.order_number || order.id?.slice(0, 8))}</strong></div>
    <div><span>Total</span><strong>${BRL.format(order.total || 0)}</strong></div>
    <div><span>Pagamento</span><strong>${escapeHtml(order.payment_status || 'pending')}</strong></div>
    <div><span>Status</span><strong>${escapeHtml(order.order_status || 'awaiting_payment')}</strong></div>
  </a>`;
}

function renderAccountEmpty(title, text, label, href) {
  return `<div class="account-empty"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p><a class="btn btn--secondary" href="${escapeHtml(href)}">${escapeHtml(label)}</a></div>`;
}

function clearLocalAuthState() {
  const authKeys = [
    'user',
    'usuarioLogado',
    'authUser',
    'currentUser',
    'access_token',
    'refresh_token',
    'supabase.auth.token'
  ];

  authKeys.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
}

function wireAccountDashboard(user) {
  qsa('[data-logout]').forEach((button) => {
    button.addEventListener('click', async () => {
      const confirmLogout = window.confirm('Tem certeza que deseja sair da sua conta?');
      if (!confirmLogout) return;

      const originalText = button.textContent;

      try {
        qsa('[data-logout]').forEach((logoutButton) => {
          logoutButton.disabled = true;
          logoutButton.textContent = 'Saindo...';
        });

        await authService.signOut();
        clearLocalAuthState();
        toast('Você saiu da conta.');

        setTimeout(() => {
          location.href = 'login.html';
        }, 400);
      } catch (error) {
        qsa('[data-logout]').forEach((logoutButton) => {
          logoutButton.disabled = false;
          logoutButton.textContent = originalText || 'Sair da conta';
        });
        toast(normalizeAuthError(error) || 'Não foi possível sair da conta. Tente novamente.', 'error');
      }
    });
  });

  qs('[data-account-profile-form]')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = qs('button[type="submit"]', form);
    const fd = new FormData(form);
    try {
      setButtonLoading(button, true, 'Salvando...');
      const payload = {
        full_name: String(fd.get('full_name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase.from('profiles').update(payload).eq('id', user.id);
      if (error) throw error;
      toast('Dados atualizados com sucesso.');
    } catch (error) {
      toast(normalizeAuthError(error), 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });
}


const ORDER_STATUS_OPTIONS = [
  ['awaiting_payment', 'Pedido recebido'],
  ['paid', 'Pagamento confirmado'],
  ['processing', 'Em separação'],
  ['shipped', 'Enviado'],
  ['out_for_delivery', 'Saiu para entrega'],
  ['delivered', 'Entregue'],
  ['cancelled', 'Cancelado']
];

function parseAdminMoney(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const cleaned = String(value).replace(/R\$/gi, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.').trim();
  const number = Number(cleaned);
  return Number.isNaN(number) ? 0 : number;
}

function adminValue(value, fallback = 'Não informado') {
  return value === null || value === undefined || value === '' ? fallback : escapeHtml(value);
}

function adminStatusOptions(current) {
  return ORDER_STATUS_OPTIONS.map(([value, label]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`).join('');
}

function formatAdminDate(value) {
  if (!value) return 'Não informado';
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function renderAdminOrderCard(order) {
  const address = order.addresses || {};
  const items = order.order_items || [];
  const statusLabel = adminService.getOrderStatusLabel(order.order_status);
  const payment = order.payments?.[0] || {};

  return `<article class="admin-order-card" data-order-id="${escapeHtml(order.id)}">
    <header class="admin-order-card__header">
      <div>
        <span>Pedido</span>
        <strong>${adminValue(order.order_number || order.id?.slice(0, 8))}</strong>
      </div>
      <div>
        <span>Data</span>
        <strong>${formatAdminDate(order.created_at)}</strong>
      </div>
      <div>
        <span>Status</span>
        <strong class="admin-order-status-label">${escapeHtml(statusLabel)}</strong>
      </div>
    </header>

    <div class="admin-order-card__grid">
      <section>
        <h4>Cliente</h4>
        <p><strong>${adminValue(order.customer_name)}</strong></p>
        <p>${adminValue(order.customer_email)}</p>
        <p>Telefone: ${adminValue(order.customer_phone)}</p>
        <p>CPF: ${adminValue(order.customer_cpf)}</p>
      </section>

      <section>
        <h4>Entrega</h4>
        <p>CEP: ${adminValue(address.cep)}</p>
        <p>${adminValue(address.street || address.address)}, ${adminValue(address.number)}</p>
        <p>${adminValue(address.complement, '')}</p>
        <p>${adminValue(address.neighborhood)} — ${adminValue(address.city)}/${adminValue(address.state)}</p>
      </section>

      <section>
        <h4>Valores</h4>
        <p>Subtotal: <strong>${BRL.format(Number(order.subtotal || 0))}</strong></p>
        <p>Frete: <strong>${BRL.format(Number(order.shipping_total || 0))}</strong></p>
        <p>Desconto: <strong>${BRL.format(Number(order.discount_total || 0))}</strong></p>
        <p>Total: <strong>${BRL.format(Number(order.total || 0))}</strong></p>
      </section>

      <section>
        <h4>Pagamento</h4>
        <p>Método: ${adminValue(order.payment_method || payment.payment_method)}</p>
        <p>Status: ${adminValue(order.payment_status || payment.status)}</p>
      </section>
    </div>

    <section class="admin-order-products">
      <h4>Produtos comprados</h4>
      ${items.length ? items.map(item => `<div class="admin-order-product">
        <div>
          <strong>${adminValue(item.product_name)}</strong>
          <span>${adminValue(item.size)} / ${adminValue(item.color)} · ${Number(item.quantity || 0)} un.</span>
        </div>
        <div>${BRL.format(Number(item.unit_price || 0))} <strong>${BRL.format(Number(item.total_price || Number(item.unit_price || 0) * Number(item.quantity || 0)))}</strong></div>
      </div>`).join('') : '<p class="admin-empty-text">Nenhum item encontrado neste pedido.</p>'}
    </section>

    <footer class="admin-order-actions">
      <label>Alterar status
        <select data-admin-order-status="${escapeHtml(order.id)}" data-previous-status="${escapeHtml(order.order_status || '')}">
          ${adminStatusOptions(order.order_status)}
        </select>
      </label>
      <small>Ao salvar, o cliente verá o status atualizado na área dele. Se a tabela de notificações existir, uma notificação será registrada.</small>
    </footer>
  </article>`;
}

function renderBestSellers(items) {
  const el = qs('[data-admin-best-sellers]');
  if (!el) return;
  if (!items?.length) {
    el.innerHTML = '<p class="admin-empty-text">Nenhuma venda registrada ainda.</p>';
    return;
  }
  el.innerHTML = items.map((item, index) => `<div class="admin-ranking-item">
    <span>${index + 1}</span>
    <div>
      <strong>${adminValue(item.name)}</strong>
      <small>${Number(item.quantity || 0)} unidades vendidas</small>
    </div>
    <b>${BRL.format(Number(item.revenue || 0))}</b>
  </div>`).join('');
}

function renderLowStock(items) {
  const el = qs('[data-admin-low-stock]');
  if (!el) return;
  if (!items?.length) {
    el.innerHTML = '<p class="admin-empty-text">Nenhum produto com estoque baixo.</p>';
    return;
  }
  el.innerHTML = items.map(item => {
    const stock = Number(item.stock_quantity || 0);
    const status = stock <= 0 ? 'Sem estoque' : 'Estoque baixo';
    return `<div class="admin-stock-item ${stock <= 0 ? 'is-out' : ''}">
      <div>
        <strong>${adminValue(item.products?.name)}</strong>
        <small>${adminValue(item.size)} / ${adminValue(item.color)} · SKU ${adminValue(item.sku || item.products?.sku)}</small>
      </div>
      <div><span>${stock}</span><small>${status}</small></div>
    </div>`;
  }).join('');
}

async function renderAdminDashboard() {
  const stats = await adminService.getDashboardStats();

  qs('[data-admin-revenue]') && (qs('[data-admin-revenue]').textContent = BRL.format(stats.revenue));
  qs('[data-admin-orders-count]') && (qs('[data-admin-orders-count]').textContent = stats.orders);
  qs('[data-admin-customers-count]') && (qs('[data-admin-customers-count]').textContent = stats.customers);
  qs('[data-admin-products-count]') && (qs('[data-admin-products-count]').textContent = stats.products);

  const ordersEl = qs('[data-admin-dashboard-orders]');
  if (ordersEl) {
    ordersEl.innerHTML = stats.recentOrders.length
      ? stats.recentOrders.map(renderAdminOrderCard).join('')
      : '<p class="admin-empty-text">Nenhum pedido registrado ainda.</p>';
  }

  renderBestSellers(stats.bestSellers);
  renderLowStock(stats.lowStock);

  qsa('[data-admin-order-status]').forEach((select) => {
    select.addEventListener('change', async () => {
      await handleAdminOrderStatusChange(select);
    });
  });
}

function selectedAdminChips(groupName) {
  return qsa(`[data-chip-group="${groupName}"] [data-chip-value].active`).map(button => ({
    value: button.dataset.chipValue,
    colorHex: button.dataset.colorHex || '#111111'
  }));
}

function renderAdminVariantGrid() {
  const grid = qs('[data-admin-variants-grid]');
  if (!grid) return;
  const sizes = selectedAdminChips('sizes');
  const colors = selectedAdminChips('colors');

  if (!sizes.length || !colors.length) {
    grid.innerHTML = '<p class="admin-empty-text">Selecione pelo menos um tamanho e uma cor.</p>';
    return;
  }

  const rows = [];
  sizes.forEach(size => {
    colors.forEach(color => {
      const key = `${size.value}-${color.value}`.replace(/\s+/g, '-');
      rows.push(`<label class="admin-variant-row" data-variant-row>
        <span><strong>${escapeHtml(size.value)}</strong> / ${escapeHtml(color.value)}</span>
        <input type="number" min="0" value="0" data-variant-stock data-size="${escapeHtml(size.value)}" data-color="${escapeHtml(color.value)}" data-color-hex="${escapeHtml(color.colorHex)}" aria-label="Estoque ${escapeHtml(key)}">
      </label>`);
    });
  });

  grid.innerHTML = rows.join('');
}

function bindAdminProductChips() {
  qsa('[data-chip-group] [data-chip-value]').forEach((button) => {
    button.addEventListener('click', () => {
      button.classList.toggle('active');
      renderAdminVariantGrid();
    });
  });
}

async function populateAdminProductCategories() {
  const select = qs('[data-admin-category-select]');
  if (!select) return;
  const categories = await categoryService.getCategories(true);
  select.innerHTML = '<option value="">Selecione uma categoria</option>' + categories
    .filter(category => category.is_active !== false)
    .map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`)
    .join('');
}

function collectAdminProductVariants() {
  return qsa('[data-variant-stock]').map(input => ({
    size: input.dataset.size,
    color: input.dataset.color,
    color_hex: input.dataset.colorHex || '#111111',
    stock_quantity: Number(input.value || 0),
    low_stock_alert: 5
  }));
}

function validateAdminProductForm(form, variants) {
  const fd = new FormData(form);
  const price = parseAdminMoney(fd.get('price'));
  const salePrice = parseAdminMoney(fd.get('sale_price'));

  if (!String(fd.get('name') || '').trim()) return 'Informe o nome do produto.';
  if (!String(fd.get('category_id') || '').trim()) return 'Selecione uma categoria.';
  if (price <= 0) return 'Informe um preço válido.';
  if (salePrice < 0) return 'O preço promocional não pode ser negativo.';
  if (salePrice > 0 && salePrice >= price) return 'O preço promocional deve ser menor que o preço normal.';
  if (!selectedAdminChips('sizes').length) return 'Selecione pelo menos um tamanho.';
  if (!selectedAdminChips('colors').length) return 'Selecione pelo menos uma cor.';
  if (!variants.length) return 'Gere pelo menos uma variação de estoque.';
  if (variants.some(variant => Number(variant.stock_quantity) < 0)) return 'O estoque não pode ser negativo.';
  return null;
}

async function handleAdminProductSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = qs('[data-product-submit]', form);
  const fd = new FormData(form);
  const variants = collectAdminProductVariants();
  const validation = validateAdminProductForm(form, variants);
  if (validation) return toast(validation, 'error');

  try {
    setButtonLoading(button, true, 'Salvando...');
    const price = parseAdminMoney(fd.get('price'));
    const salePrice = parseAdminMoney(fd.get('sale_price'));
    const imageFile = fd.get('image')?.size ? fd.get('image') : null;

    const product = {
      category_id: fd.get('category_id'),
      name: String(fd.get('name') || '').trim(),
      short_description: String(fd.get('short_description') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      price,
      sale_price: salePrice > 0 ? salePrice : null,
      sku: String(fd.get('sku') || '').trim() || null,
      status: fd.get('status') || 'active',
      is_featured: fd.get('is_featured') === 'true',
      is_new: fd.get('is_new') === 'true'
    };

    await productService.createProductComplete({ product, variants, imageFile });
    toast('Produto cadastrado com sucesso.');
    setTimeout(() => location.reload(), 700);
  } catch (error) {
    toast(error.message || 'Não foi possível salvar o produto.', 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

async function renderAdminProducts() {
  await populateAdminProductCategories();
  bindAdminProductChips();
  renderAdminVariantGrid();

  qs('[data-admin-product-form]')?.addEventListener('submit', handleAdminProductSubmit);

  const products = await productService.getProducts({ includeDrafts: true });
  const tbody = qs('[data-admin-products-table]') || qs('.admin-table tbody');
  if (tbody) {
    tbody.innerHTML = products.length ? products.map(p => {
      const stock = (p.product_variants || []).reduce((sum, variant) => sum + Number(variant.stock_quantity || 0), 0);
      return `<tr>
        <td><input type="checkbox" aria-label="Selecionar ${escapeHtml(p.name)}"></td>
        <td><img src="${escapeHtml(mainImage(p))}" class="admin-thumb" alt="${escapeHtml(p.name)}"></td>
        <td><strong>${escapeHtml(p.name)}</strong><small class="admin-muted-line">${escapeHtml(p.sku || p.slug || 'Sem SKU')}</small></td>
        <td>${escapeHtml(p.categories?.name || '-')}</td>
        <td>${BRL.format(p.sale_price || p.price || 0)}</td>
        <td>${stock}</td>
        <td><span class="badge ${p.status === 'active' ? 'ok' : p.status === 'inactive' ? 'danger' : 'warn'}">${escapeHtml(adminProductStatusLabel(p.status))}</span></td>
        <td>
          <div class="admin-actions-cell">
            <button type="button" class="btn-delete" data-admin-delete-product="${escapeHtml(p.id)}" data-product-name="${escapeHtml(p.name)}">Excluir</button>
          </div>
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="8">Nenhum produto cadastrado.</td></tr>';
  }

  qsa('[data-admin-delete-product]').forEach(btn => btn.addEventListener('click', async () => {
    const productName = btn.dataset.productName || 'este produto';
    if (!confirm(`Tem certeza que deseja excluir ${productName}?\n\nSe o produto estiver vinculado a pedidos, ele será inativado para preservar o histórico.`)) return;

    btn.disabled = true;
    btn.textContent = 'Excluindo...';
    try {
      const result = await productService.deleteProduct(btn.dataset.adminDeleteProduct);
      toast(result?.archived ? 'Produto possui pedidos vinculados e foi inativado com segurança.' : 'Produto excluído com sucesso.');
      await renderAdminProducts();
    } catch (error) {
      toast(error.message || 'Não foi possível excluir o produto.', 'error');
      btn.disabled = false;
      btn.textContent = 'Excluir';
    }
  }));
}

function adminProductStatusLabel(status) {
  const labels = { active: 'Ativo', inactive: 'Inativo', draft: 'Rascunho' };
  return labels[status] || status || 'Não informado';
}

function boolFromForm(value) {
  return String(value) === 'true';
}

function openModalById(id) {
  const modal = qs(id);
  if (modal) modal.classList.add('active');
}

function closeModalByElement(element) {
  element?.closest('.modal-overlay')?.classList.remove('active');
}

function categoryStatusBadge(category) {
  return category.is_active === false
    ? '<span class="badge danger">Inativa</span>'
    : '<span class="badge ok">Ativa</span>';
}

function getCategoryFormPayload(form) {
  const fd = new FormData(form);
  const name = String(fd.get('name') || '').trim();
  const slug = String(fd.get('slug') || '').trim() || slugFromText(name);
  return {
    name,
    slug,
    description: String(fd.get('description') || '').trim() || null,
    image_url: String(fd.get('image_url') || '').trim() || null,
    is_active: boolFromForm(fd.get('is_active')),
    is_featured: boolFromForm(fd.get('is_featured')),
    sort_order: Number(fd.get('sort_order') || 0)
  };
}

function slugFromText(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function fillCategoryForm(category = null) {
  const form = qs('[data-admin-category-form]');
  const title = qs('[data-category-modal-title]');
  if (!form) return;

  form.reset();
  form.elements.id.value = category?.id || '';
  form.elements.name.value = category?.name || '';
  form.elements.slug.value = category?.slug || '';
  form.elements.description.value = category?.description || '';
  form.elements.image_url.value = category?.image_url || '';
  form.elements.is_active.value = String(category?.is_active !== false);
  form.elements.is_featured.value = String(category?.is_featured === true);
  form.elements.sort_order.value = Number(category?.sort_order || 0);
  if (title) title.textContent = category?.id ? 'Editar categoria' : 'Nova categoria';
}

async function renderAdminCategories() {
  const [categories, products] = await Promise.all([
    categoryService.getCategories(true),
    productService.getProducts({ includeDrafts: true })
  ]);

  const productCountMap = new Map();
  products.forEach(product => {
    if (!product.category_id) return;
    productCountMap.set(product.category_id, (productCountMap.get(product.category_id) || 0) + 1);
  });

  qs('[data-admin-categories-total]') && (qs('[data-admin-categories-total]').textContent = categories.length);
  qs('[data-admin-categories-active]') && (qs('[data-admin-categories-active]').textContent = categories.filter(c => c.is_active !== false).length);
  qs('[data-admin-categories-products]') && (qs('[data-admin-categories-products]').textContent = products.length);
  qs('[data-admin-categories-featured]') && (qs('[data-admin-categories-featured]').textContent = categories.filter(c => c.is_featured).length);

  const tbody = qs('[data-admin-categories-table]') || qs('.admin-table tbody');
  if (tbody) {
    tbody.innerHTML = categories.length ? categories.map(category => {
      const linkedProducts = productCountMap.get(category.id) || 0;
      return `<tr>
        <td><strong>${escapeHtml(category.name)}</strong><small class="admin-muted-line">${escapeHtml(category.description || 'Sem descrição')}</small></td>
        <td>${escapeHtml(category.slug || 'Não informado')}</td>
        <td>${linkedProducts}</td>
        <td>${categoryStatusBadge(category)}</td>
        <td>${category.is_featured ? 'Sim' : 'Não'}</td>
        <td>${formatAdminDate(category.created_at)}</td>
        <td>
          <div class="admin-actions-cell">
            <button type="button" class="btn-edit" data-admin-edit-category="${escapeHtml(category.id)}">Editar</button>
            <button type="button" class="btn-delete" data-admin-delete-category="${escapeHtml(category.id)}" data-category-name="${escapeHtml(category.name)}" data-category-products="${linkedProducts}">Excluir</button>
          </div>
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="7">Nenhuma categoria cadastrada.</td></tr>';
  }

  const newCategoryButton = qs('[data-admin-new-category]');
  if (newCategoryButton && !newCategoryButton.dataset.bound) {
    newCategoryButton.dataset.bound = 'true';
    newCategoryButton.addEventListener('click', () => {
      fillCategoryForm(null);
      openModalById('#category-modal');
    });
  }

  qsa('[data-admin-edit-category]').forEach(button => button.addEventListener('click', () => {
    const category = categories.find(item => item.id === button.dataset.adminEditCategory);
    fillCategoryForm(category);
    openModalById('#category-modal');
  }));

  qsa('[data-admin-delete-category]').forEach(button => button.addEventListener('click', async () => {
    const linkedProducts = Number(button.dataset.categoryProducts || 0);
    const categoryName = button.dataset.categoryName || 'esta categoria';
    if (linkedProducts > 0) {
      toast(`A categoria ${categoryName} possui ${linkedProducts} produto(s) vinculado(s). Reatribua os produtos ou inative a categoria antes de excluir.`, 'error');
      return;
    }
    if (!confirm(`Tem certeza que deseja excluir ${categoryName}?`)) return;

    button.disabled = true;
    button.textContent = 'Excluindo...';
    try {
      await categoryService.deleteCategory(button.dataset.adminDeleteCategory);
      toast('Categoria excluída com sucesso.');
      await renderAdminCategories();
    } catch (error) {
      toast(error.message || 'Não foi possível excluir a categoria.', 'error');
      button.disabled = false;
      button.textContent = 'Excluir';
    }
  }));

  const form = qs('[data-admin-category-form]');
  if (form && !form.dataset.bound) {
    form.dataset.bound = 'true';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = qs('[data-category-submit]', form);
      const payload = getCategoryFormPayload(form);
      const categoryId = form.elements.id.value;

      if (!payload.name) return toast('Informe o nome da categoria.', 'error');
      if (!payload.slug) return toast('Informe um slug válido.', 'error');

      const duplicated = categories.find(category => category.slug === payload.slug && category.id !== categoryId);
      if (duplicated) return toast('Já existe uma categoria com esse slug.', 'error');

      try {
        setButtonLoading(button, true, 'Salvando...');
        if (categoryId) await categoryService.updateCategory(categoryId, payload);
        else await categoryService.createCategory(payload);
        toast(categoryId ? 'Categoria atualizada com sucesso.' : 'Categoria criada com sucesso.');
        closeModalByElement(form);
        await renderAdminCategories();
      } catch (error) {
        toast(error.message || 'Não foi possível salvar a categoria.', 'error');
      } finally {
        setButtonLoading(button, false);
      }
    });
  }
}

function orderStatusClass(status) {
  const map = {
    awaiting_payment: 'warn',
    paid: 'ok',
    processing: 'warn',
    shipped: 'dark',
    out_for_delivery: 'dark',
    delivered: 'ok',
    cancelled: 'danger'
  };
  return map[status] || 'warn';
}

function orderPaymentLabel(status) {
  const labels = {
    pending: 'Pendente',
    approved: 'Aprovado',
    rejected: 'Recusado',
    cancelled: 'Cancelado',
    refunded: 'Estornado'
  };
  return labels[status] || status || 'Não informado';
}

function orderCode(order) {
  return order.order_number || `#${String(order.id || '').slice(0, 8)}`;
}

function orderAddress(order) {
  const address = Array.isArray(order.addresses) ? order.addresses[0] : order.addresses;
  return address || {};
}

function renderAdminOrderDetails(order) {
  const target = qs('[data-admin-order-details]');
  if (!target) return;
  const address = orderAddress(order);
  const items = order.order_items || [];

  target.innerHTML = `<div class="admin-order-detail-head">
      <div>
        <span>Pedido</span>
        <h2>${escapeHtml(orderCode(order))}</h2>
        <p>${formatAdminDate(order.created_at)} · ${escapeHtml(orderPaymentLabel(order.payment_status))}</p>
      </div>
      <label>Status do pedido
        <select data-admin-order-detail-status="${escapeHtml(order.id)}" data-previous-status="${escapeHtml(order.order_status || '')}">
          ${adminOrderStatusOptions(order.order_status)}
        </select>
      </label>
    </div>

    <div class="admin-order-detail-grid">
      <section>
        <h3>Cliente</h3>
        <p><strong>${escapeHtml(order.customer_name || 'Não informado')}</strong></p>
        <p>${escapeHtml(order.customer_email || 'Não informado')}</p>
        <p>${escapeHtml(order.customer_phone || 'Telefone não informado')}</p>
        <p>CPF: ${escapeHtml(order.customer_cpf || 'Não informado')}</p>
      </section>

      <section>
        <h3>Entrega</h3>
        <p>CEP: ${escapeHtml(address.cep || 'Não informado')}</p>
        <p>${escapeHtml(address.street || address.address || 'Endereço não informado')}, ${escapeHtml(address.number || 's/n')}</p>
        <p>${escapeHtml(address.complement || '')}</p>
        <p>${escapeHtml(address.neighborhood || 'Bairro não informado')} · ${escapeHtml(address.city || 'Cidade não informada')} / ${escapeHtml(address.state || 'UF')}</p>
      </section>

      <section>
        <h3>Valores</h3>
        <p>Subtotal: <strong>${BRL.format(Number(order.subtotal || 0))}</strong></p>
        <p>Frete: <strong>${BRL.format(Number(order.shipping_total || 0))}</strong></p>
        <p>Desconto: <strong>${BRL.format(Number(order.discount_total || 0))}</strong></p>
        <p>Total: <strong>${BRL.format(Number(order.total || 0))}</strong></p>
      </section>
    </div>

    <section class="admin-order-products-block">
      <h3>Produtos comprados</h3>
      ${items.length ? items.map(item => `<article class="admin-order-detail-product">
        <img src="${escapeHtml(item.product_image || 'assets/img/product-placeholder.jpg')}" alt="${escapeHtml(item.product_name || 'Produto')}">
        <div>
          <strong>${escapeHtml(item.product_name || 'Produto não informado')}</strong>
          <span>${escapeHtml(item.size || 'Único')} / ${escapeHtml(item.color || 'Única')}</span>
        </div>
        <div>
          <span>${Number(item.quantity || 0)} un.</span>
          <strong>${BRL.format(Number(item.total_price || Number(item.unit_price || 0) * Number(item.quantity || 0)))}</strong>
        </div>
      </article>`).join('') : '<p class="admin-empty-text">Nenhum item vinculado ao pedido.</p>'}
    </section>`;

  qs('[data-admin-order-detail-status]')?.addEventListener('change', async (event) => {
    await handleAdminOrderStatusChange(event.currentTarget);
  });
}

function adminOrderStatusOptions(current) {
  const statuses = [
    ['awaiting_payment', 'Pedido recebido'],
    ['paid', 'Pagamento confirmado'],
    ['processing', 'Em separação'],
    ['shipped', 'Enviado'],
    ['out_for_delivery', 'Saiu para entrega'],
    ['delivered', 'Entregue'],
    ['cancelled', 'Cancelado']
  ];
  return statuses.map(([value, label]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`).join('');
}

async function handleAdminOrderStatusChange(select) {
  const orderId = select.dataset.adminOrderStatus || select.dataset.adminOrderDetailStatus;
  const nextStatus = select.value;
  const previousStatus = select.dataset.previousStatus || select.querySelector('option[selected]')?.value || '';

  if (nextStatus === 'cancelled') {
    const confirmed = confirm('Ao cancelar este pedido, os itens serão devolvidos ao estoque. Deseja continuar?');
    if (!confirmed) {
      select.value = previousStatus;
      return;
    }
  }

  select.disabled = true;
  try {
    const updated = await adminService.updateOrderStatus(orderId, nextStatus);
    const returned = Boolean(updated?.stock_returned_now) && nextStatus === 'cancelled';
    const alreadyReturned = Boolean(updated?.stock_returned) && nextStatus === 'cancelled' && !returned;

    if (returned) {
      toast('Pedido cancelado e estoque devolvido com sucesso.');
    } else if (alreadyReturned) {
      toast('Pedido cancelado. O estoque deste pedido já tinha sido devolvido.');
    } else {
      toast('Status do pedido atualizado.');
    }

    if (path === 'admin-pedidos.html') await renderAdminOrders(updated.id);
    if (path === 'admin-dashboard.html') {
      const card = select.closest('.admin-order-card');
      const statusLabel = card?.querySelector('.admin-order-status-label');
      if (statusLabel) statusLabel.textContent = adminService.getOrderStatusLabel(updated.order_status);
      select.dataset.previousStatus = updated.order_status;
      select.value = updated.order_status;
    }
  } catch (error) {
    select.value = previousStatus;
    console.error('Erro ao atualizar status do pedido:', error);
    toast(error.message || 'Não foi possível atualizar o status.', 'error');
  } finally {
    select.disabled = false;
  }
}

async function renderAdminOrders(openOrderId = null) {
  const orders = await orderService.getAllOrders();
  const filter = qs('[data-admin-order-filter]')?.value || '';
  const visibleOrders = filter ? orders.filter(order => order.order_status === filter) : orders;
  const revenue = orders
    .filter(order => !['cancelled', 'refunded', 'rejected'].includes(String(order.order_status || '').toLowerCase()))
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  qs('[data-admin-orders-total]') && (qs('[data-admin-orders-total]').textContent = orders.length);
  qs('[data-admin-orders-processing]') && (qs('[data-admin-orders-processing]').textContent = orders.filter(order => order.order_status === 'processing').length);
  qs('[data-admin-orders-shipped]') && (qs('[data-admin-orders-shipped]').textContent = orders.filter(order => order.order_status === 'shipped' || order.order_status === 'out_for_delivery').length);
  qs('[data-admin-orders-revenue]') && (qs('[data-admin-orders-revenue]').textContent = BRL.format(revenue));

  const tbody = qs('[data-admin-orders-table]') || qs('.admin-table tbody');
  if (tbody) {
    tbody.innerHTML = visibleOrders.length ? visibleOrders.map(order => `<tr>
      <td><strong>${escapeHtml(orderCode(order))}</strong></td>
      <td>${escapeHtml(order.customer_name || 'Não informado')}<small class="admin-muted-line">${escapeHtml(order.customer_email || '')}</small></td>
      <td>${formatAdminDate(order.created_at)}</td>
      <td>${BRL.format(Number(order.total || 0))}</td>
      <td>${escapeHtml(order.payment_method || orderPaymentLabel(order.payment_status))}</td>
      <td><span class="badge ${orderStatusClass(order.order_status)}">${escapeHtml(adminService.getOrderStatusLabel(order.order_status))}</span></td>
      <td><button type="button" class="btn-edit" data-admin-view-order="${escapeHtml(order.id)}">Ver detalhes</button></td>
    </tr>`).join('') : '<tr><td colspan="7">Nenhum pedido encontrado.</td></tr>';
  }

  const orderFilter = qs('[data-admin-order-filter]');
  if (orderFilter && !orderFilter.dataset.bound) {
    orderFilter.dataset.bound = 'true';
    orderFilter.addEventListener('change', () => renderAdminOrders());
  }

  qsa('[data-admin-view-order]').forEach(button => button.addEventListener('click', () => {
    const order = orders.find(item => item.id === button.dataset.adminViewOrder);
    if (!order) return;
    renderAdminOrderDetails(order);
    openModalById('#order-details-modal');
  }));

  if (openOrderId) {
    const order = orders.find(item => item.id === openOrderId);
    if (order && qs('#order-details-modal')?.classList.contains('active')) renderAdminOrderDetails(order);
  }
}


function adminStockStatus(item) {
  const stock = Number(item.stock_quantity || 0);
  const min = Number(item.low_stock_alert || 5);
  if (stock <= 0) return { key: 'out', label: 'Sem estoque', cls: 'danger' };
  if (stock <= min) return { key: 'low', label: 'Estoque baixo', cls: 'warn' };
  return { key: 'ok', label: 'Em estoque', cls: 'ok' };
}

async function renderAdminInventory() {
  const items = await adminService.getInventoryItems();
  const search = String(qs('[data-stock-search]')?.value || '').toLowerCase();
  const filter = qs('[data-stock-filter]')?.value || '';
  const totalUnits = items.reduce((sum, item) => sum + Number(item.stock_quantity || 0), 0);
  const low = items.filter(item => adminStockStatus(item).key === 'low').length;
  const out = items.filter(item => adminStockStatus(item).key === 'out').length;

  qs('[data-stock-total]') && (qs('[data-stock-total]').textContent = totalUnits);
  qs('[data-stock-low]') && (qs('[data-stock-low]').textContent = low);
  qs('[data-stock-out]') && (qs('[data-stock-out]').textContent = out);
  qs('[data-stock-variants]') && (qs('[data-stock-variants]').textContent = items.length);

  const visible = items.filter((item) => {
    const status = adminStockStatus(item).key;
    const haystack = `${item.products?.name || ''} ${item.sku || ''} ${item.size || ''} ${item.color || ''} ${item.products?.categories?.name || ''}`.toLowerCase();
    return (!filter || status === filter) && (!search || haystack.includes(search));
  });

  const tbody = qs('[data-stock-table]');
  if (tbody) {
    tbody.innerHTML = visible.length ? visible.map((item) => {
      const status = adminStockStatus(item);
      return `<tr data-stock-row="${escapeHtml(item.id)}">
        <td><strong>${escapeHtml(item.products?.name || 'Produto não informado')}</strong></td>
        <td>${escapeHtml(item.products?.categories?.name || 'Sem categoria')}</td>
        <td>${escapeHtml(item.sku || item.products?.sku || '-')}</td>
        <td>${escapeHtml(item.size || 'Único')}</td>
        <td>${escapeHtml(item.color || 'Única')}</td>
        <td><input class="admin-inline-input" type="number" min="0" value="${Number(item.stock_quantity || 0)}" data-stock-quantity="${escapeHtml(item.id)}"></td>
        <td><input class="admin-inline-input" type="number" min="0" value="${Number(item.low_stock_alert || 5)}" data-stock-alert="${escapeHtml(item.id)}"></td>
        <td><span class="badge ${status.cls}">${status.label}</span></td>
        <td><button class="btn-edit" data-stock-save="${escapeHtml(item.id)}">Salvar</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="9">Nenhum item de estoque encontrado.</td></tr>';
  }

  qsa('[data-stock-save]').forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.stockSave;
    const quantity = qs(`[data-stock-quantity="${CSS.escape(id)}"]`)?.value;
    const alert = qs(`[data-stock-alert="${CSS.escape(id)}"]`)?.value;
    button.disabled = true;
    try {
      await adminService.updateInventoryItem(id, { stock_quantity: quantity, low_stock_alert: alert });
      toast('Estoque atualizado.');
      await renderAdminInventory();
    } catch (error) {
      toast(error.message || 'Não foi possível salvar o estoque.', 'error');
    } finally {
      button.disabled = false;
    }
  }));

  [qs('[data-stock-search]'), qs('[data-stock-filter]')].forEach(el => {
    if (el && !el.dataset.bound) {
      el.dataset.bound = 'true';
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => renderAdminInventory());
    }
  });
}

function getFormPayload(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function fillForm(form, data) {
  Object.entries(data || {}).forEach(([key, value]) => {
    const field = form.elements[key];
    if (!field) return;
    if (field.type === 'date' && value) field.value = String(value).slice(0, 10);
    else field.value = value ?? '';
  });
}

async function renderAdminCoupons() {
  const coupons = await couponService.listCoupons();
  const tbody = qs('[data-coupons-table]');
  if (tbody) {
    tbody.innerHTML = coupons.length ? coupons.map(coupon => {
      const discount = coupon.type === 'percentage' ? `${Number(coupon.value || 0)}%` : BRL.format(Number(coupon.value || 0));
      const validity = `${coupon.starts_at ? formatAdminDate(coupon.starts_at) : 'Agora'} → ${coupon.expires_at ? formatAdminDate(coupon.expires_at) : 'Sem fim'}`;
      return `<tr>
        <td><strong>${escapeHtml(coupon.code)}</strong></td>
        <td>${discount}</td>
        <td>${BRL.format(Number(coupon.min_order_value || 0))}</td>
        <td>${escapeHtml(validity)}</td>
        <td>${Number(coupon.used_count || 0)}${coupon.max_uses ? `/${coupon.max_uses}` : ''}</td>
        <td><span class="badge ${coupon.is_active ? 'ok' : 'dark'}">${coupon.is_active ? 'Ativo' : 'Inativo'}</span></td>
        <td class="admin-actions-cell"><button class="btn-edit" data-coupon-edit="${escapeHtml(coupon.id)}">Editar</button><button class="btn-edit" data-coupon-toggle="${escapeHtml(coupon.id)}">${coupon.is_active ? 'Inativar' : 'Ativar'}</button><button class="btn-delete" data-coupon-delete="${escapeHtml(coupon.id)}">Excluir</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="7">Nenhum cupom cadastrado.</td></tr>';
  }

  const form = qs('[data-coupon-form]');
  if (form && !form.dataset.bound) {
    form.dataset.bound = 'true';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = getFormPayload(form);
      const id = payload.id;
      delete payload.id;
      try {
        if (id) await couponService.updateCoupon(id, payload);
        else await couponService.createCoupon(payload);
        toast(id ? 'Cupom atualizado.' : 'Cupom criado.');
        form.reset();
        form.elements.id.value = '';
        qs('[data-coupon-form-title]') && (qs('[data-coupon-form-title]').textContent = 'Novo cupom');
        await renderAdminCoupons();
      } catch (error) { toast(error.message || 'Erro ao salvar cupom.', 'error'); }
    });
    qs('[data-coupon-reset]')?.addEventListener('click', () => { form.reset(); form.elements.id.value = ''; qs('[data-coupon-form-title]') && (qs('[data-coupon-form-title]').textContent = 'Novo cupom'); });
  }

  qsa('[data-coupon-edit]').forEach(button => button.addEventListener('click', () => {
    const coupon = coupons.find(item => item.id === button.dataset.couponEdit);
    if (!coupon || !form) return;
    fillForm(form, coupon);
    qs('[data-coupon-form-title]') && (qs('[data-coupon-form-title]').textContent = 'Editar cupom');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  qsa('[data-coupon-toggle]').forEach(button => button.addEventListener('click', async () => {
    const coupon = coupons.find(item => item.id === button.dataset.couponToggle);
    if (!coupon) return;
    await couponService.toggleCoupon(coupon.id, !coupon.is_active);
    toast('Status do cupom atualizado.');
    await renderAdminCoupons();
  }));

  qsa('[data-coupon-delete]').forEach(button => button.addEventListener('click', async () => {
    if (!confirm('Tem certeza que deseja excluir este cupom?')) return;
    try { await couponService.deleteCoupon(button.dataset.couponDelete); toast('Cupom excluído.'); await renderAdminCoupons(); }
    catch (error) { toast(error.message || 'Erro ao excluir cupom.', 'error'); }
  }));
}

async function renderAdminBanners() {
  const banners = await bannerService.listBanners();
  const tbody = qs('[data-banners-table]');
  if (tbody) {
    tbody.innerHTML = banners.length ? banners.map(banner => `<tr>
      <td><strong>${escapeHtml(banner.title)}</strong><small class="admin-muted-line">${escapeHtml(banner.subtitle || '')}</small></td>
      <td>${banner.image_url ? `<img class="admin-thumb" src="${escapeHtml(banner.image_url)}" alt="${escapeHtml(banner.title)}">` : 'Sem imagem'}</td>
      <td>${escapeHtml(banner.position || 'home')}</td>
      <td>${Number(banner.sort_order || 0)}</td>
      <td><span class="badge ${banner.is_active ? 'ok' : 'dark'}">${banner.is_active ? 'Ativo' : 'Inativo'}</span></td>
      <td class="admin-actions-cell"><button class="btn-edit" data-banner-edit="${escapeHtml(banner.id)}">Editar</button><button class="btn-edit" data-banner-toggle="${escapeHtml(banner.id)}">${banner.is_active ? 'Inativar' : 'Ativar'}</button><button class="btn-delete" data-banner-delete="${escapeHtml(banner.id)}">Excluir</button></td>
    </tr>`).join('') : '<tr><td colspan="6">Nenhum banner cadastrado.</td></tr>';
  }

  const form = qs('[data-banner-form]');
  const preview = qs('[data-banner-preview]');
  const updatePreview = () => { if (!preview || !form) return; const url = form.elements.image_url.value; preview.innerHTML = url ? `<img src="${escapeHtml(url)}" alt="Preview">` : 'Informe uma URL de imagem para visualizar.'; };
  if (form && !form.dataset.bound) {
    form.dataset.bound = 'true';
    form.elements.image_url?.addEventListener('input', updatePreview);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = getFormPayload(form);
      const id = payload.id;
      delete payload.id;
      try {
        if (id) await bannerService.updateBanner(id, payload);
        else await bannerService.createBanner(payload);
        toast(id ? 'Banner atualizado.' : 'Banner criado.');
        form.reset(); form.elements.id.value = ''; updatePreview();
        qs('[data-banner-form-title]') && (qs('[data-banner-form-title]').textContent = 'Novo banner');
        await renderAdminBanners();
      } catch (error) { toast(error.message || 'Erro ao salvar banner.', 'error'); }
    });
    qs('[data-banner-reset]')?.addEventListener('click', () => { form.reset(); form.elements.id.value = ''; updatePreview(); qs('[data-banner-form-title]') && (qs('[data-banner-form-title]').textContent = 'Novo banner'); });
  }
  qsa('[data-banner-edit]').forEach(button => button.addEventListener('click', () => { const banner = banners.find(item => item.id === button.dataset.bannerEdit); if (!banner || !form) return; fillForm(form, banner); qs('[data-banner-form-title]') && (qs('[data-banner-form-title]').textContent = 'Editar banner'); updatePreview(); form.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  qsa('[data-banner-toggle]').forEach(button => button.addEventListener('click', async () => { const banner = banners.find(item => item.id === button.dataset.bannerToggle); if (!banner) return; await bannerService.toggleBanner(banner.id, !banner.is_active); toast('Status do banner atualizado.'); await renderAdminBanners(); }));
  qsa('[data-banner-delete]').forEach(button => button.addEventListener('click', async () => { if (!confirm('Tem certeza que deseja excluir este banner?')) return; try { await bannerService.deleteBanner(button.dataset.bannerDelete); toast('Banner excluído.'); await renderAdminBanners(); } catch (error) { toast(error.message || 'Erro ao excluir banner.', 'error'); } }));
}

async function renderAdminReports() {
  const range = qs('[data-report-range]')?.value || 'all';
  const report = await adminService.getReportsDetailed(range);
  qs('[data-report-revenue]') && (qs('[data-report-revenue]').textContent = BRL.format(report.revenue));
  qs('[data-report-orders]') && (qs('[data-report-orders]').textContent = report.orders);
  qs('[data-report-average]') && (qs('[data-report-average]').textContent = BRL.format(report.averageTicket));
  qs('[data-report-items]') && (qs('[data-report-items]').textContent = report.itemsSold);
  const best = qs('[data-report-best-sellers]');
  if (best) best.innerHTML = report.bestSellers.length ? report.bestSellers.map((p, i) => `<tr><td>${i + 1}. ${escapeHtml(p.name)}</td><td>${p.quantity} un.</td><td>${BRL.format(p.revenue)}</td></tr>`).join('') : '<tr><td>Nenhuma venda registrada.</td></tr>';
  const status = qs('[data-report-status]');
  if (status) status.innerHTML = Object.keys(report.statusGroups).length ? Object.entries(report.statusGroups).map(([key, count]) => `<tr><td>${escapeHtml(adminService.getOrderStatusLabel(key))}</td><td>${count}</td></tr>`).join('') : '<tr><td>Nenhum pedido encontrado.</td></tr>';
  const coupons = qs('[data-report-coupons]');
  if (coupons) coupons.innerHTML = report.couponGroups.length ? report.couponGroups.map(c => `<tr><td>${escapeHtml(c.coupon_id)}</td><td>${c.count} uso(s)</td><td>${BRL.format(c.discount)}</td></tr>`).join('') : '<tr><td>Nenhum cupom utilizado.</td></tr>';
  const stock = qs('[data-report-stock]');
  if (stock) stock.innerHTML = report.lowStock.length ? report.lowStock.slice(0, 10).map(item => `<tr><td>${escapeHtml(item.products?.name || 'Produto')}</td><td>${escapeHtml(item.size || '-')} / ${escapeHtml(item.color || '-')}</td><td>${Number(item.stock_quantity || 0)}</td></tr>`).join('') : '<tr><td>Nenhum estoque crítico.</td></tr>';
  const select = qs('[data-report-range]');
  if (select && !select.dataset.bound) { select.dataset.bound = 'true'; select.addEventListener('change', () => renderAdminReports()); }
}

async function renderAdminSettings() {
  const form = qs('[data-settings-form]');
  if (!form) return;
  const settings = await adminService.getSettings();
  if (settings) fillForm(form, settings);
  if (!form.dataset.bound) {
    form.dataset.bound = 'true';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = getFormPayload(form);
      try {
        const saved = await adminService.saveSettings(payload);
        fillForm(form, saved);
        toast('Configurações salvas.');
      } catch (error) { toast(error.message || 'Erro ao salvar configurações.', 'error'); }
    });
  }
}

async function renderAdmin() {
  if (!path.startsWith('admin-')) return;
  if (!await guardAdmin()) return;
  try {
    if (path === 'admin-dashboard.html') await renderAdminDashboard();
    if (path === 'admin-produtos.html') await renderAdminProducts();
    if (path === 'admin-categorias.html') await renderAdminCategories();
    if (path === 'admin-pedidos.html') await renderAdminOrders();
    if (path === 'admin-clientes.html') {
      const users = await adminService.listProfiles();
      const tbody = qs('.admin-table tbody');
      if (tbody) tbody.innerHTML = users.map(u => `<tr><td>${u.full_name || '-'}</td><td>${u.phone || '-'}</td><td>${u.role}</td><td>${new Date(u.created_at).toLocaleDateString('pt-BR')}</td></tr>`).join('');
    }
    if (path === 'admin-estoque.html') await renderAdminInventory();
    if (path === 'admin-cupons.html') await renderAdminCoupons();
    if (path === 'admin-banners.html') await renderAdminBanners();
    if (path === 'admin-relatorios.html') await renderAdminReports();
    if (path === 'admin-configuracoes.html') await renderAdminSettings();
  } catch (error) { setupNotice(error.message); }
}

async function boot() {
  setupPurchaseGuards();
  setupFavoriteActions();
  await loadHeaderState();
  await setupAuthForms();
  await setupResetPasswordPage();
  await renderHome();
  await renderCatalog();
  await renderWishlist();
  await renderProduct();
  renderCart();
  await setupCheckout();
  await renderAccount();
  await renderAdmin();
}

boot();
