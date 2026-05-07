import { supabase, requireSupabaseConfig, isSupabaseConfigured } from './supabaseClient.js';

const PRIMARY_KEY = 'concreto_cart_v3';
const LEGACY_KEYS = [
  'concreto_cart',
  'concretoCart',
  'concreto_cart_v2',
  'cart',
  'cartItems',
  'carrinho',
  'carrinho_concreto',
  'shoppingCart',
  'produtosCarrinho'
];
const ALL_KEYS = [PRIMARY_KEY, ...LEGACY_KEYS];

function safeJsonParse(raw, fallback = []) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (error) {
    return fallback;
  }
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

function extractItemsFromParsedCart(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.items)) return parsed.items;
  return [];
}

function getRawCartFromStorage() {
  const primaryRaw = localStorage.getItem(PRIMARY_KEY);

  // Se a chave canônica já existe, ela é a fonte de verdade, mesmo vazia.
  // Isso impede que o checkout volte a ler carrinhos antigos/mockados de chaves legadas.
  if (primaryRaw !== null) {
    return {
      key: PRIMARY_KEY,
      items: extractItemsFromParsedCart(safeJsonParse(primaryRaw, []))
    };
  }

  for (const key of LEGACY_KEYS) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;

    const items = extractItemsFromParsedCart(safeJsonParse(raw, []));

    if (items.length > 0) {
      return { key, items };
    }
  }

  return { key: PRIMARY_KEY, items: [] };
}

function normalizeCartItem(item = {}) {
  const productId = item.product_id || item.productId || item.id || item.produto_id || item.slug || '';
  const variantId = item.variant_id || item.variantId || item.variation_id || item.variacao_id || item.variant || '';
  const name = item.name || item.nome || item.title || item.titulo || item.product_name || 'Produto CONCRETO';
  const image = item.image || item.imagem || item.image_url || item.foto || item.product_image || 'assets/img/product-placeholder.jpg';
  const quantity = Math.max(1, Number(item.quantity || item.quantidade || item.qty || item.qtd || 1));
  const unitPrice = parsePrice(item.unit_price ?? item.unitPrice ?? item.price ?? item.preco ?? item.valor ?? item.sale_price ?? 0);
  const size = item.size || item.tamanho || item.selectedSize || item.selected_size || 'Único';
  const color = item.color || item.cor || item.selectedColor || item.selected_color || 'Única';

  return {
    ...item,
    product_id: productId,
    productId,
    variant_id: variantId || `${size}-${color}`,
    variantId: variantId || `${size}-${color}`,
    slug: item.slug || item.product_slug || '',
    name,
    nome: name,
    image,
    imagem: image,
    size,
    tamanho: size,
    color,
    cor: color,
    unit_price: unitPrice,
    unitPrice,
    price: unitPrice,
    quantity,
    quantidade: quantity,
    key: item.key || `${productId || name}|${variantId || size}|${color}`
  };
}

function normalizeCartItems(items = []) {
  return Array.isArray(items)
    ? items.map(normalizeCartItem).filter(item => item.quantity > 0)
    : [];
}

function setLocal(items) {
  const normalized = normalizeCartItems(items);
  const serialized = JSON.stringify(normalized);

  localStorage.setItem(PRIMARY_KEY, serialized);

  // Mantém compatibilidade com scripts antigos do projeto que ainda leem `concreto_cart`.
  localStorage.setItem('concreto_cart', serialized);

  return normalized;
}

function getLocal() {
  const { key, items } = getRawCartFromStorage();
  const normalized = normalizeCartItems(items);

  if (key !== PRIMARY_KEY || JSON.stringify(items) !== JSON.stringify(normalized)) {
    setLocal(normalized);
  }

  return normalized;
}

export const cartService = {
  getLocalCart: getLocal,

  saveLocalCart(items) {
    return setLocal(items);
  },

  countLocalItems() {
    return getLocal().reduce((sum, item) => sum + Number(item.quantity || item.quantidade || 0), 0);
  },

  addLocalItem(product, variant = null, quantity = 1) {
    const items = getLocal();
    const productId = product.id || product.product_id || product.slug;
    const variantId = variant?.id || variant?.variant_id || `${variant?.size || variant?.tamanho || 'U'}-${variant?.color || variant?.cor || 'Única'}`;
    const price = parsePrice(product.sale_price ?? product.salePrice ?? product.price ?? product.preco ?? 0);
    const existing = items.find(item => String(item.product_id) === String(productId) && String(item.variant_id) === String(variantId));

    if (existing) {
      existing.quantity = Number(existing.quantity || 0) + Number(quantity || 1);
      existing.quantidade = existing.quantity;
    } else {
      items.push(normalizeCartItem({
        product_id: productId,
        variant_id: variantId,
        slug: product.slug,
        name: product.name || product.nome,
        image: product.product_images?.find(image => image.is_main)?.image_url || product.image_url || product.image || product.imagem || 'assets/img/product-placeholder.jpg',
        size: variant?.size || variant?.tamanho || 'U',
        color: variant?.color || variant?.cor || 'Única',
        unit_price: price,
        quantity: Number(quantity || 1)
      }));
    }

    return setLocal(items);
  },

  updateLocalItem(index, quantity) {
    const items = getLocal();
    if (!items[index]) return items;

    if (Number(quantity) <= 0) {
      items.splice(index, 1);
    } else {
      items[index].quantity = Number(quantity);
      items[index].quantidade = Number(quantity);
    }

    return setLocal(items);
  },

  removeLocalItem(index) {
    const items = getLocal();
    items.splice(index, 1);
    return setLocal(items);
  },

  clearLocalCart() {
    return setLocal([]);
  },

  async getOrCreateRemoteCart(userId) {
    requireSupabaseConfig();
    const { data: existing, error: findError } = await supabase
      .from('carts')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (findError) throw findError;
    if (existing) return existing;

    const { data, error } = await supabase
      .from('carts')
      .insert({ user_id: userId })
      .select('*')
      .single();

    if (error) throw error;
    return data;
  },

  async syncLocalCart(userId) {
    if (!isSupabaseConfigured || !userId) return;

    const cart = await this.getOrCreateRemoteCart(userId);
    const local = getLocal();

    for (const item of local) {
      if (!item.product_id || !item.variant_id || String(item.product_id).length < 20) continue;

      await supabase.from('cart_items').upsert({
        cart_id: cart.id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_price: item.unit_price
      }, { onConflict: 'cart_id,product_id,variant_id' });
    }
  }
};