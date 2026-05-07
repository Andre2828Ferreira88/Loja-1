import { supabase, requireSupabaseConfig } from './supabaseClient.js';

function cleanBannerPayload(payload) {
  return {
    title: String(payload.title || '').trim(),
    subtitle: payload.subtitle || null,
    image_url: payload.image_url || null,
    button_text: payload.button_text || null,
    button_url: payload.button_url || null,
    position: payload.position || 'home',
    is_active: payload.is_active === true || payload.is_active === 'true',
    sort_order: Number(payload.sort_order || 0)
  };
}

function validateBannerPayload(payload) {
  if (!payload.title) throw new Error('Informe o título interno do banner.');
  if (!payload.image_url) throw new Error('Informe a URL da imagem do banner.');
}

export const bannerService = {
  async getBanners(position = null, includeInactive = false) {
    requireSupabaseConfig();
    let q = supabase.from('banners').select('*').order('sort_order').order('created_at', { ascending: false });
    if (position) q = q.eq('position', position);
    if (!includeInactive) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  async listBanners() {
    return this.getBanners(null, true);
  },

  async createBanner(payload) {
    requireSupabaseConfig();
    const clean = cleanBannerPayload(payload);
    validateBannerPayload(clean);
    const { data, error } = await supabase.from('banners').insert(clean).select('*').single();
    if (error) throw error;
    return data;
  },

  async updateBanner(id, payload) {
    requireSupabaseConfig();
    const clean = cleanBannerPayload(payload);
    validateBannerPayload(clean);
    const { data, error } = await supabase.from('banners').update({ ...clean, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },

  async toggleBanner(id, isActive) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('banners').update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },

  async deleteBanner(id) {
    requireSupabaseConfig();
    const { error } = await supabase.from('banners').delete().eq('id', id);
    if (error) throw error;
    return true;
  },

  async uploadBannerImage(file) {
    requireSupabaseConfig();
    const path = `${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from('banner-images').upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from('banner-images').getPublicUrl(path);
    return data.publicUrl;
  }
};
