import { supabase, requireSupabaseConfig } from './supabaseClient.js';
import { slugify } from './utils.js';

export const categoryService = {
  async getCategories(includeInactive = false) {
    requireSupabaseConfig();
    let q = supabase.from('categories').select('*').order('sort_order');
    if (!includeInactive) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  async createCategory(payload) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('categories').insert({ ...payload, slug: payload.slug || slugify(payload.name) }).select('*').single();
    if (error) throw error;
    return data;
  },
  async updateCategory(id, payload) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('categories').update(payload).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  async deleteCategory(id) {
    requireSupabaseConfig();
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw error;
  }
};
