import { supabase, requireSupabaseConfig } from './supabaseClient.js';
import { cartService } from './cartService.js';

const orderSelect = `*, order_items(*), payments(*), addresses(*)`;

export const orderService = {
  async createOrder({ customer, address, items, coupon = null, discount = 0, shipping = { method: 'Retirada', price: 0, deadline: 'Imediato' }, payment_method = 'demo' }) {
    requireSupabaseConfig();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) throw new Error('Faça login para finalizar a compra.');
    if (!items?.length) throw new Error('Carrinho vazio.');

    for (const item of items) {
      if (String(item.variant_id).length < 20) continue;
      const { data: variant, error } = await supabase.from('product_variants').select('stock_quantity').eq('id', item.variant_id).single();
      if (error) throw error;
      if (Number(variant.stock_quantity || 0) <= 0) throw new Error(`${item.name} está sem estoque.`);
      if (Number(variant.stock_quantity || 0) < Number(item.quantity || 1)) throw new Error(`Estoque insuficiente para ${item.name}.`);
    }

    let addressId = null;
    if (user && address?.cep) {
      const { data: newAddress, error: addressError } = await supabase.from('addresses').insert({ user_id: user.id, ...address }).select('*').single();
      if (addressError) throw addressError;
      addressId = newAddress.id;
    }

    const subtotal = items.reduce((s, i) => s + Number(i.unit_price) * Number(i.quantity), 0);
    const total = Math.max(0, subtotal - Number(discount || 0) + Number(shipping.price || 0));
    const order_number = `CON-${Date.now().toString().slice(-8)}`;
    const normalizedPaymentMethod = payment_method || 'demo';
    const isDemoPayment = normalizedPaymentMethod === 'demo';

    const { data: order, error } = await supabase.from('orders').insert({
      user_id: user?.id || null,
      order_number,
      customer_name: customer.full_name,
      customer_email: customer.email,
      customer_phone: customer.phone,
      customer_cpf: customer.cpf,
      address_id: addressId,
      subtotal,
      discount_total: discount,
      shipping_total: shipping.price,
      total,
      coupon_id: coupon?.id || null,
      payment_method: normalizedPaymentMethod,
      payment_status: isDemoPayment ? 'approved' : 'pending',
      order_status: isDemoPayment ? 'paid' : 'awaiting_payment',
      shipping_method: shipping.method,
      shipping_deadline: shipping.deadline,
      notes: isDemoPayment ? 'Pedido criado em modo demonstração. Nenhuma cobrança real foi feita.' : null
    }).select('*').single();
    if (error) throw error;

    const orderItems = items.map(item => ({
      order_id: order.id,
      product_id: String(item.product_id).length > 20 ? item.product_id : null,
      variant_id: String(item.variant_id).length > 20 ? item.variant_id : null,
      product_name: item.name,
      product_image: item.image,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: Number(item.unit_price) * Number(item.quantity)
    }));
    const { error: itemError } = await supabase.from('order_items').insert(orderItems);
    if (itemError) throw itemError;

    for (const item of items) {
      if (String(item.variant_id).length < 20) continue;
      const { data: variant } = await supabase.from('product_variants').select('stock_quantity').eq('id', item.variant_id).single();
      await supabase.from('product_variants').update({ stock_quantity: Math.max(0, variant.stock_quantity - item.quantity) }).eq('id', item.variant_id);
      await supabase.from('inventory_movements').insert({ product_id: item.product_id, variant_id: item.variant_id, type: 'sale', quantity: -Math.abs(item.quantity), reason: `Venda ${order.order_number}`, reference_id: order.id, created_by: user?.id || null });
    }

    await supabase.from('payments').insert({
      order_id: order.id,
      provider: isDemoPayment ? 'demo' : 'manual',
      payment_method: normalizedPaymentMethod,
      status: isDemoPayment ? 'approved' : 'pending',
      amount: total,
      raw_response: isDemoPayment ? { mode: 'demo', message: 'Pagamento simulado aprovado para apresentação comercial.' } : null
    });
    cartService.clearLocalCart();
    return order;
  },
  async getUserOrders() {
    requireSupabaseConfig();
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return [];
    const { data, error } = await supabase.from('orders').select(orderSelect).eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },
  async getAllOrders() { requireSupabaseConfig(); const { data, error } = await supabase.from('orders').select(orderSelect).order('created_at', { ascending: false }); if (error) throw error; return data || []; },
  async updateOrderStatus(id, payload) { requireSupabaseConfig(); const { data, error } = await supabase.from('orders').update(payload).eq('id', id).select('*').single(); if (error) throw error; return data; }
};
