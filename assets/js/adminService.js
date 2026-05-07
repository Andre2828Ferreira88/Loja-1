import { supabase, requireSupabaseConfig } from './supabaseClient.js';

const VALID_SALE_STATUSES = ['awaiting_payment', 'paid', 'processing', 'shipped', 'out_for_delivery', 'delivered'];
const CANCELLED_STATUSES = ['cancelled', 'refunded', 'rejected', 'failed'];
const dashboardOrderSelect = `*, order_items(*), payments(*), addresses(*)`;

function safeNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

function isSaleOrder(order) {
  const orderStatus = String(order?.order_status || '').toLowerCase();
  const paymentStatus = String(order?.payment_status || '').toLowerCase();
  return !CANCELLED_STATUSES.includes(orderStatus) && !CANCELLED_STATUSES.includes(paymentStatus);
}

function buildBestSellers(orders = []) {
  const map = new Map();
  orders.filter(isSaleOrder).forEach((order) => {
    (order.order_items || []).forEach((item) => {
      const key = item.product_id || item.product_name || item.id;
      const quantity = safeNumber(item.quantity);
      const revenue = safeNumber(item.total_price || safeNumber(item.unit_price) * quantity);
      if (!map.has(key)) map.set(key, { product_id: item.product_id, name: item.product_name || 'Produto não informado', image: item.product_image || '', quantity: 0, revenue: 0 });
      const current = map.get(key);
      current.quantity += quantity;
      current.revenue += revenue;
    });
  });
  return [...map.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 10);
}

function periodStart(range) {
  const now = new Date();
  if (range === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === '7') return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  if (range === '30') return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  if (range === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  return null;
}

function groupOrdersByStatus(orders = []) {
  return orders.reduce((acc, order) => {
    const key = order.order_status || 'sem_status';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function groupCoupons(orders = []) {
  return orders.filter(order => order.coupon_id).reduce((acc, order) => {
    const key = order.coupon_id;
    if (!acc[key]) acc[key] = { coupon_id: key, count: 0, discount: 0 };
    acc[key].count += 1;
    acc[key].discount += safeNumber(order.discount_total);
    return acc;
  }, {});
}

function normalizeStatus(status) {
  return String(status || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function isCanceledStatus(status) {
  return ['cancelado', 'cancelled', 'canceled'].includes(normalizeStatus(status));
}

function orderItemQuantity(item = {}) {
  return Math.max(0, Number(item.quantity || item.quantidade || item.qty || 0));
}

export const adminService = {
  async getDashboardStats() {
    requireSupabaseConfig();
    const [{ data: orders, error: ordersError }, { data: products, error: productsError }, { data: profiles, error: profilesError }, { data: lowStock, error: stockError }] = await Promise.all([
      supabase.from('orders').select(dashboardOrderSelect).order('created_at', { ascending: false }),
      supabase.from('products').select('id,status,product_variants(stock_quantity)').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id,role'),
      supabase.from('product_variants').select('id,size,color,stock_quantity,low_stock_alert,sku,products(id,name,sku)').lte('stock_quantity', 5).order('stock_quantity')
    ]);
    if (ordersError) throw ordersError;
    if (productsError) throw productsError;
    if (profilesError) throw profilesError;
    if (stockError) throw stockError;
    const validOrders = (orders || []).filter(isSaleOrder);
    return { revenue: validOrders.reduce((sum, order) => sum + safeNumber(order.total), 0), orders: orders?.length || 0, customers: (profiles || []).filter(profile => profile.role === 'customer').length, products: (products || []).filter(product => product.status === 'active').length, lowStock: lowStock || [], recentOrders: (orders || []).slice(0, 12), bestSellers: buildBestSellers(orders || []) };
  },

  async getReports() { return this.getDashboardStats(); },

  async getReportsDetailed(range = 'all') {
    requireSupabaseConfig();
    let orderQuery = supabase.from('orders').select(dashboardOrderSelect).order('created_at', { ascending: false });
    const start = periodStart(range);
    if (start) orderQuery = orderQuery.gte('created_at', start.toISOString());
    const [{ data: orders, error: ordersError }, { data: stock, error: stockError }] = await Promise.all([
      orderQuery,
      supabase.from('product_variants').select('*, products(id,name,sku)').order('stock_quantity')
    ]);
    if (ordersError) throw ordersError;
    if (stockError) throw stockError;
    const validOrders = (orders || []).filter(isSaleOrder);
    const revenue = validOrders.reduce((sum, order) => sum + safeNumber(order.total), 0);
    const itemsSold = validOrders.reduce((sum, order) => sum + (order.order_items || []).reduce((itemSum, item) => itemSum + safeNumber(item.quantity), 0), 0);
    return {
      revenue,
      orders: validOrders.length,
      averageTicket: validOrders.length ? revenue / validOrders.length : 0,
      itemsSold,
      bestSellers: buildBestSellers(validOrders),
      statusGroups: groupOrdersByStatus(orders || []),
      couponGroups: Object.values(groupCoupons(validOrders)),
      lowStock: (stock || []).filter(item => safeNumber(item.stock_quantity) <= safeNumber(item.low_stock_alert || 5)),
      outOfStock: (stock || []).filter(item => safeNumber(item.stock_quantity) <= 0)
    };
  },

  async getInventoryItems() {
    requireSupabaseConfig();
    const { data, error } = await supabase
      .from('product_variants')
      .select('id, product_id, size, color, color_hex, stock_quantity, low_stock_alert, sku, is_active, updated_at, products(id,name,sku,categories(name))')
      .order('stock_quantity', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async updateInventoryItem(variantId, { stock_quantity, low_stock_alert }) {
    requireSupabaseConfig();
    const stock = safeNumber(stock_quantity);
    const alert = safeNumber(low_stock_alert || 5);
    if (stock < 0) throw new Error('Estoque não pode ser negativo.');
    if (alert < 0) throw new Error('Estoque mínimo não pode ser negativo.');
    const { data: userData } = await supabase.auth.getUser();
    const { data: oldVariant } = await supabase.from('product_variants').select('product_id, stock_quantity').eq('id', variantId).maybeSingle();
    const { data, error } = await supabase
      .from('product_variants')
      .update({ stock_quantity: stock, low_stock_alert: alert, updated_at: new Date().toISOString() })
      .eq('id', variantId)
      .select('id, product_id, size, color, color_hex, stock_quantity, low_stock_alert, sku, is_active, updated_at, products(id,name,sku,categories(name))')
      .single();
    if (error) throw error;
    const diff = stock - safeNumber(oldVariant?.stock_quantity);

    try {
      const { error: movementError } = await supabase
        .from('inventory_movements')
        .insert({
          product_id: data.product_id || oldVariant?.product_id || null,
          variant_id: variantId,
          type: 'adjustment',
          quantity: diff,
          reason: 'Ajuste manual pelo painel administrativo',
          created_by: userData?.user?.id || null
        });

      if (movementError) {
        console.warn('Movimentação de estoque não registrada:', movementError.message);
      }
    } catch (movementError) {
      console.warn('Movimentação de estoque não registrada:', movementError?.message || movementError);
    }

    return data;
  },

  async getLowStock() {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('product_variants').select('*, products(name, sku)').lte('stock_quantity', 5).order('stock_quantity');
    if (error) throw error;
    return data || [];
  },

  async listProfiles() {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async updateOrderStatus(orderId, status) {
    requireSupabaseConfig();

    const { data: currentOrder, error: currentError } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', orderId)
      .single();

    if (currentError) throw currentError;

    const willBeCancelled = isCanceledStatus(status);
    const alreadyCancelled = isCanceledStatus(currentOrder?.order_status);
    const stockAlreadyReturned = Boolean(currentOrder?.stock_returned);
    let stockReturnedNow = false;

    if (willBeCancelled && !alreadyCancelled && !stockAlreadyReturned) {
      await this.returnOrderItemsToStock(currentOrder);
      stockReturnedNow = true;
    }

    const payload = {
      order_status: status,
      updated_at: new Date().toISOString()
    };

    if (willBeCancelled) {
      payload.stock_returned = stockAlreadyReturned || stockReturnedNow;
      payload.canceled_at = currentOrder?.canceled_at || new Date().toISOString();
    }

    const { data: order, error } = await supabase
      .from('orders')
      .update(payload)
      .eq('id', orderId)
      .select('*')
      .single();

    if (error) throw error;

    try {
      await this.createOrderNotification(order, stockReturnedNow);
    } catch (notificationError) {
      console.warn('Notificação de pedido não registrada:', notificationError?.message || notificationError);
    }

    return { ...order, stock_returned_now: stockReturnedNow };
  },

  async returnOrderItemsToStock(order) {
    const items = order?.order_items || [];
    if (!items.length) return;

    for (const item of items) {
      const quantity = orderItemQuantity(item);
      if (quantity <= 0) continue;

      const variantId = item.variant_id || item.variacao_id || item.variantId;
      const productId = item.product_id || item.produto_id || item.productId;

      if (variantId) {
        const { error: rpcError } = await supabase.rpc('increment_variant_stock', {
          target_variant_id: variantId,
          quantity_to_add: quantity
        });

        if (rpcError) throw rpcError;
      } else if (productId) {
        const { error: rpcError } = await supabase.rpc('increment_product_stock', {
          target_product_id: productId,
          quantity_to_add: quantity
        });

        if (rpcError) throw rpcError;
      }

      try {
        const { error: movementError } = await supabase
          .from('inventory_movements')
          .insert({
            product_id: productId || null,
            variant_id: variantId || null,
            type: 'cancel',
            quantity,
            reason: `Cancelamento do pedido ${order.order_number || order.id}`,
            reference_id: order.id
          });

        if (movementError) {
          console.warn('Movimentação de estoque não registrada:', movementError.message);
        }
      } catch (movementError) {
        console.warn('Movimentação de estoque não registrada:', movementError?.message || movementError);
      }
    }
  },

  async createOrderNotification(order, stockReturnedNow = false) {
    if (!order?.user_id) return null;

    const label = this.getOrderStatusLabel(order.order_status);
    const isCancel = isCanceledStatus(order.order_status);
    const title = isCancel ? 'Pedido cancelado' : 'Status do pedido atualizado';
    const message = isCancel
      ? 'Seu pedido foi cancelado. Os produtos foram devolvidos ao estoque.'
      : `Seu pedido ${order.order_number || `#${String(order.id).slice(0, 8)}`} agora está com o status: ${label}.`;

    try {
      const { data, error } = await supabase
        .from('order_notifications')
        .insert({
          user_id: order.user_id,
          order_id: order.id,
          title,
          message,
          is_read: false
        })
        .select('*')
        .single();

      if (error) {
        console.warn('Não foi possível criar notificação do pedido:', error.message);
        return null;
      }

      return data;
    } catch (notificationError) {
      console.warn('Erro inesperado ao criar notificação do pedido:', notificationError?.message || notificationError);
      return null;
    }
  },

  async getSettings() {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('settings').select('*').order('created_at', { ascending: true }).limit(1).maybeSingle();
    if (error) throw error;
    return data || null;
  },

  async saveSettings(payload) {
    requireSupabaseConfig();
    if (!payload.store_name) throw new Error('Nome da loja é obrigatório.');
    if (payload.store_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.store_email)) throw new Error('E-mail inválido.');
    const clean = {
      store_name: payload.store_name,
      store_email: payload.store_email || null,
      store_phone: payload.store_phone || null,
      whatsapp: payload.whatsapp || null,
      instagram: payload.instagram || null,
      address: payload.address || null,
      seo_title: payload.seo_title || null,
      seo_description: payload.seo_description || null,
      shipping_policy: payload.shipping_policy || null,
      exchange_policy: payload.exchange_policy || null,
      privacy_policy: payload.privacy_policy || null,
      default_shipping_price: safeNumber(payload.default_shipping_price),
      free_shipping_min_value: safeNumber(payload.free_shipping_min_value),
      delivery_estimate: payload.delivery_estimate || null,
      store_status: payload.store_status || 'online',
      topbar_text: payload.topbar_text || null,
      updated_at: new Date().toISOString()
    };
    if (clean.default_shipping_price < 0 || clean.free_shipping_min_value < 0) throw new Error('Valores de frete não podem ser negativos.');
    if (payload.id) {
      const { data, error } = await supabase.from('settings').update(clean).eq('id', payload.id).select('*').single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await supabase.from('settings').insert(clean).select('*').single();
    if (error) throw error;
    return data;
  },

  getOrderStatusLabel(status) {
    const labels = { awaiting_payment: 'Pedido recebido', paid: 'Pagamento confirmado', processing: 'Em separação', shipped: 'Enviado', out_for_delivery: 'Saiu para entrega', delivered: 'Entregue', cancelled: 'Cancelado' };
    return labels[status] || status || 'Não informado';
  }
};
