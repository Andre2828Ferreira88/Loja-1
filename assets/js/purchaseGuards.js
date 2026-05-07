import { isSupabaseConfigured, supabase } from './supabaseClient.js';
import { authService } from './authService.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function openGuardModal({ id, icon, eyebrow, title, message, primaryText = 'Entrar na conta', secondaryText = 'Continuar navegando', primaryHref = 'login.html' }) {
  let modal = document.getElementById(id);
  if (!modal) {
    modal = document.createElement('div');
    modal.id = id;
    modal.className = 'auth-modal purchase-guard-modal';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `<div class="auth-modal__overlay" data-purchase-guard-close></div>
    <div class="auth-modal__card" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
      <button type="button" class="auth-modal__close" data-purchase-guard-close aria-label="Fechar">×</button>
      <div class="auth-modal__icon" aria-hidden="true">${escapeHtml(icon)}</div>
      <p class="auth-modal__eyebrow">${escapeHtml(eyebrow)}</p>
      <h2 id="${id}-title">${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="auth-modal__actions">
        ${primaryText ? `<a class="btn btn--primary" href="${escapeHtml(primaryHref)}">${escapeHtml(primaryText)}</a>` : ''}
        <button type="button" class="btn btn--secondary" data-purchase-guard-close>${escapeHtml(secondaryText)}</button>
      </div>
    </div>`;

  modal.classList.add('active');
  modal.querySelectorAll('[data-purchase-guard-close]').forEach((button) => {
    button.addEventListener('click', () => modal.classList.remove('active'));
  });
}

export async function isUserLoggedIn() {
  try {
    if (isSupabaseConfigured) {
      const session = await authService.getSession();
      return Boolean(session?.user);
    }

    return Boolean(
      localStorage.getItem('user') ||
      localStorage.getItem('authUser') ||
      localStorage.getItem('usuarioLogado') ||
      sessionStorage.getItem('user') ||
      sessionStorage.getItem('authUser') ||
      sessionStorage.getItem('usuarioLogado')
    );
  } catch (error) {
    console.warn('Erro ao verificar login:', error);
    return false;
  }
}

export function showLoginRequiredModal() {
  openGuardModal({
    id: 'login-required-modal',
    icon: '↗',
    eyebrow: 'Acesso necessário',
    title: 'Faça login para continuar',
    message: 'Para adicionar produtos ao carrinho e finalizar uma compra, você precisa entrar na sua conta.',
    primaryText: 'Entrar na conta',
    secondaryText: 'Continuar navegando',
    primaryHref: 'login.html'
  });
}

export function showOutOfStockModal() {
  openGuardModal({
    id: 'out-of-stock-modal',
    icon: '×',
    eyebrow: 'Produto indisponível',
    title: 'Produto sem estoque',
    message: 'Este produto está indisponível no momento. Assim que houver reposição, ele voltará para compra.',
    primaryText: '',
    secondaryText: 'Entendi',
    primaryHref: '#'
  });
}

export function getProductTotalStock(product = {}) {
  const variants = Array.isArray(product.product_variants) ? product.product_variants : [];
  if (variants.length) {
    return variants
      .filter((variant) => variant?.is_active !== false)
      .reduce((sum, variant) => sum + Number(variant.stock_quantity ?? variant.stock ?? variant.estoque ?? 0), 0);
  }
  return Number(product.stock ?? product.estoque ?? product.quantity ?? product.quantidade ?? product.available_stock ?? product.total_stock ?? 0);
}

export function isProductOutOfStock(product = {}) {
  return getProductTotalStock(product) <= 0;
}

export function getVariantStock(variant = {}) {
  return Number(variant.stock_quantity ?? variant.stock ?? variant.estoque ?? variant.quantity ?? variant.quantidade ?? 0);
}

export function isVariantOutOfStock(variant = {}) {
  return !variant || getVariantStock(variant) <= 0;
}

export async function requireLoginBeforePurchase() {
  const logged = await isUserLoggedIn();
  if (!logged) {
    showLoginRequiredModal();
    return false;
  }
  return true;
}

export async function validateCartStock(items = []) {
  if (!Array.isArray(items) || !items.length) {
    return { valid: false, message: 'Seu carrinho está vazio. Adicione produtos antes de finalizar o pedido.' };
  }

  if (!isSupabaseConfigured) return { valid: true };

  for (const item of items) {
    const quantity = Number(item.quantity || item.quantidade || item.qty || 1);
    const variantId = item.variant_id || item.variantId;

    if (!variantId || String(variantId).length < 20) continue;

    const { data, error } = await supabase
      .from('product_variants')
      .select('id, stock_quantity, size, color, products(name)')
      .eq('id', variantId)
      .maybeSingle();

    if (error) throw error;

    const stock = Number(data?.stock_quantity || 0);
    const productName = data?.products?.name || item.name || item.nome || 'Produto';

    if (!data || stock <= 0) {
      return { valid: false, reason: 'out_of_stock', message: `${productName} está sem estoque. Remova o item antes de finalizar.` };
    }

    if (quantity > stock) {
      return { valid: false, reason: 'insufficient_stock', message: `${productName} possui apenas ${stock} unidade(s) disponível(is). Ajuste a quantidade no carrinho.` };
    }
  }

  return { valid: true };
}
