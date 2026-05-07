import { cartService } from './cartService.js';
import { BRL, qsa, toast } from './utils.js';
import { requireLoginBeforePurchase, validateCartStock, showOutOfStockModal } from './purchaseGuards.js';

const CHECKOUT_PATH = 'checkout.html';

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function parsePrice(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined || value === '') return 0;

  const cleaned = String(value)
    .replace(/R\$/gi, '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .trim();

  const number = Number(cleaned);
  return Number.isNaN(number) ? 0 : number;
}

function getItemQuantity(item) {
  return Math.max(1, Number(item.quantity || item.quantidade || item.qty || item.qtd || 1));
}

function getItemPrice(item) {
  return parsePrice(item.unit_price ?? item.unitPrice ?? item.price ?? item.preco ?? item.valor ?? 0);
}

function getItemName(item) {
  return item.name || item.nome || item.title || item.titulo || item.product_name || 'Produto CONCRETO';
}

function getItemImage(item) {
  return item.image || item.imagem || item.image_url || item.foto || item.product_image || 'assets/img/product-placeholder.jpg';
}

function getItemSize(item) {
  return item.size || item.tamanho || item.selectedSize || item.selected_size || 'Único';
}

function getItemColor(item) {
  return item.color || item.cor || item.selectedColor || item.selected_color || 'Única';
}

function getCartTotalItems(items) {
  return items.reduce((total, item) => total + getItemQuantity(item), 0);
}

function getCartSubtotal(items) {
  return items.reduce((total, item) => total + getItemPrice(item) * getItemQuantity(item), 0);
}

function updateCartCountLabel(items) {
  const label = document.getElementById('cart-count-label');
  if (!label) return;

  const totalItems = getCartTotalItems(items);
  label.textContent = totalItems === 1
    ? '1 item no carrinho'
    : `${totalItems} itens no carrinho`;
}

function updateHeaderCartBadge(items) {
  const totalItems = getCartTotalItems(items);

  qsa('[data-cart-count]').forEach((badge) => {
    badge.textContent = totalItems;
    badge.style.display = totalItems > 0 ? 'flex' : 'none';
  });
}

function renderEmptyCart() {
  const cartList = document.getElementById('cart-items-list');
  const subtotalEl = document.getElementById('cart-subtotal');
  const totalEl = document.getElementById('cart-total');
  const checkoutButton = document.getElementById('cart-checkout-button');
  const note = document.getElementById('cart-summary-note');

  if (cartList) {
    cartList.innerHTML = `
      <div class="cart-empty-state">
        <h2>Seu carrinho está vazio</h2>
        <p>Adicione uma peça antes de finalizar o pedido.</p>
        <a href="catalogo.html" class="btn btn--primary">Ver catálogo</a>
      </div>
    `;
  }

  if (subtotalEl) subtotalEl.textContent = BRL.format(0);
  if (totalEl) totalEl.textContent = BRL.format(0);

  if (checkoutButton) {
    checkoutButton.disabled = true;
    checkoutButton.setAttribute('aria-disabled', 'true');
  }

  if (note) {
    note.textContent = 'Adicione uma peça ao carrinho para seguir para o pagamento.';
  }
}

function renderCartItems(items) {
  const cartList = document.getElementById('cart-items-list');
  if (!cartList) return;

  cartList.innerHTML = items.map((item, index) => {
    const quantity = getItemQuantity(item);
    const price = getItemPrice(item);
    const itemTotal = price * quantity;
    const size = getItemSize(item);
    const color = getItemColor(item);

    return `
      <article class="cart-item" data-cart-index="${index}">
        <img
          src="${escapeHtml(getItemImage(item))}"
          alt="${escapeHtml(getItemName(item))}"
          class="cart-item__image"
          onerror="this.src='assets/img/product-placeholder.jpg'"
        >

        <div class="cart-item__info">
          <h3>${escapeHtml(getItemName(item))}</h3>
          <p>${escapeHtml(size)} / ${escapeHtml(color)}</p>
          <strong>${BRL.format(price)}</strong>
          <button type="button" class="cart-item__remove" data-cart-remove>
            Remover
          </button>
        </div>

        <div class="quantity-control">
          <button type="button" data-cart-qty="-1" aria-label="Diminuir quantidade">−</button>
          <input type="number" value="${quantity}" min="1" readonly aria-label="Quantidade">
          <button type="button" data-cart-qty="1" aria-label="Aumentar quantidade">+</button>
        </div>

        <strong>${BRL.format(itemTotal)}</strong>
      </article>
    `;
  }).join('');
}

function renderCartSummary(items) {
  const subtotalEl = document.getElementById('cart-subtotal');
  const totalEl = document.getElementById('cart-total');
  const checkoutButton = document.getElementById('cart-checkout-button');
  const note = document.getElementById('cart-summary-note');

  const subtotal = getCartSubtotal(items);
  const hasItems = items.length > 0 && getCartTotalItems(items) > 0;

  if (subtotalEl) subtotalEl.textContent = BRL.format(subtotal);
  if (totalEl) totalEl.textContent = BRL.format(subtotal);

  if (checkoutButton) {
    checkoutButton.disabled = !hasItems;
    checkoutButton.setAttribute('aria-disabled', hasItems ? 'false' : 'true');
  }

  if (note) {
    note.textContent = hasItems
      ? 'Frete, cupom e pagamento serão calculados na próxima etapa.'
      : 'Adicione uma peça ao carrinho para seguir para o pagamento.';
  }
}

function bindCartActions() {
  qsa('[data-cart-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const itemEl = button.closest('[data-cart-index]');
      if (!itemEl) return;

      const index = Number(itemEl.dataset.cartIndex);
      cartService.removeLocalItem(index);

      renderCartPage();
      toast('Produto removido do carrinho.');
    });
  });

  qsa('[data-cart-qty]').forEach((button) => {
    button.addEventListener('click', () => {
      const itemEl = button.closest('[data-cart-index]');
      if (!itemEl) return;

      const index = Number(itemEl.dataset.cartIndex);
      const items = cartService.getLocalCart();
      const currentItem = items[index];
      if (!currentItem) return;

      const currentQuantity = getItemQuantity(currentItem);
      const nextQuantity = currentQuantity + Number(button.dataset.cartQty);

      cartService.updateLocalItem(index, nextQuantity);
      renderCartPage();
    });
  });
}

function bindCheckoutButton() {
  const checkoutButton = document.getElementById('cart-checkout-button');
  if (!checkoutButton) return;

  checkoutButton.addEventListener('click', async () => {
    const items = cartService.getLocalCart();
    const hasItems = items.length > 0 && getCartTotalItems(items) > 0;

    if (!hasItems) {
      renderCartPage();
      toast('Seu carrinho está vazio. Adicione uma peça antes de finalizar a compra.', 'error');
      return;
    }

    if (!await requireLoginBeforePurchase()) return;

    try {
      checkoutButton.disabled = true;
      const validation = await validateCartStock(items);
      if (!validation.valid) {
        if (validation.reason === 'out_of_stock') showOutOfStockModal();
        toast(validation.message, 'error');
        return;
      }
      window.location.href = CHECKOUT_PATH;
    } catch (error) {
      toast(error.message || 'Não foi possível validar o carrinho agora.', 'error');
    } finally {
      checkoutButton.disabled = false;
    }
  });
}

function renderCartPage() {
  const items = cartService.getLocalCart();

  updateCartCountLabel(items);
  updateHeaderCartBadge(items);

  if (!items.length || getCartTotalItems(items) === 0) {
    renderEmptyCart();
    return;
  }

  renderCartItems(items);
  renderCartSummary(items);
  bindCartActions();
}

document.addEventListener('DOMContentLoaded', () => {
  bindCheckoutButton();
  renderCartPage();
});