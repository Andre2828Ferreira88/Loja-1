import { supabase, requireSupabaseConfig } from './supabaseClient.js';

function cleanCouponPayload(payload) {
  const code = String(payload.code || '').trim().toUpperCase().replace(/\s+/g, '');
  return {
    code,
    type: payload.type,
    value: Number(payload.value || 0),
    min_order_value: Number(payload.min_order_value || 0),
    max_uses: payload.max_uses === '' || payload.max_uses === null || payload.max_uses === undefined ? null : Number(payload.max_uses),
    starts_at: payload.starts_at || null,
    expires_at: payload.expires_at || null,
    is_active: payload.is_active === true || payload.is_active === 'true'
  };
}

function validateCouponPayload(payload) {
  if (!payload.code) throw new Error('Informe o código do cupom.');
  if (!['percentage', 'fixed'].includes(payload.type)) throw new Error('Selecione um tipo de desconto válido.');
  if (!payload.value || payload.value <= 0) throw new Error('Informe um valor de desconto válido.');
  if (payload.type === 'percentage' && payload.value > 100) throw new Error('Cupom percentual não pode passar de 100%.');
  if (payload.min_order_value < 0) throw new Error('Pedido mínimo não pode ser negativo.');
  if (payload.max_uses !== null && payload.max_uses < 0) throw new Error('Uso máximo não pode ser negativo.');
  if (payload.starts_at && payload.expires_at && new Date(payload.expires_at) < new Date(payload.starts_at)) throw new Error('A data final não pode ser menor que a inicial.');
}

export const couponService = {
  async listCoupons() {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async validateCoupon(code, subtotal) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('coupons').select('*').eq('code', String(code).trim().toUpperCase()).eq('is_active', true).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Cupom inválido.');
    const now = new Date();
    if (data.starts_at && new Date(data.starts_at) > now) throw new Error('Cupom ainda não está disponível.');
    if (data.expires_at && new Date(data.expires_at) < now) throw new Error('Cupom expirado.');
    if (data.max_uses && data.used_count >= data.max_uses) throw new Error('Cupom esgotado.');
    if (Number(subtotal) < Number(data.min_order_value || 0)) throw new Error(`Pedido mínimo de R$ ${Number(data.min_order_value).toFixed(2)}.`);
    const discount = data.type === 'percentage' ? Number(subtotal) * (Number(data.value) / 100) : Number(data.value);
    return { coupon: data, discount: Math.min(discount, Number(subtotal)) };
  },

  async createCoupon(payload) {
    requireSupabaseConfig();
    const clean = cleanCouponPayload(payload);
    validateCouponPayload(clean);
    const { data, error } = await supabase.from('coupons').insert(clean).select('*').single();
    if (error) throw error;
    return data;
  },

  async updateCoupon(id, payload) {
    requireSupabaseConfig();
    const clean = cleanCouponPayload(payload);
    validateCouponPayload(clean);
    const { data, error } = await supabase.from('coupons').update({ ...clean, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },

  async toggleCoupon(id, isActive) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('coupons').update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },

  async deleteCoupon(id) {
    requireSupabaseConfig();
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (error) throw error;
    return true;
  }
};
