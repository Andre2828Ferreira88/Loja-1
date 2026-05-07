import { supabase, requireSupabaseConfig } from './supabaseClient.js';
import { slugify } from './utils.js';

const productSelect = `
  *,
  categories:category_id(id,name,slug),
  product_images(*),
  product_variants(*)
`;

const PRODUCT_WRITE_FIELDS = [
  'category_id',
  'name',
  'slug',
  'short_description',
  'description',
  'price',
  'sale_price',
  'sku',
  'status',
  'is_featured',
  'is_new'
];

function parseMoney(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value === null || value === undefined || value === '') return 0;
  const cleaned = String(value).replace(/R\$/gi, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.').trim();
  const number = Number(cleaned);
  return Number.isNaN(number) ? 0 : number;
}

function normalizeNullableText(value) {
  const text = String(value || '').trim();
  return text || null;
}

function sanitizeProductPayload(payload = {}, { requireName = false } = {}) {
  const clean = {};

  PRODUCT_WRITE_FIELDS.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      clean[field] = payload[field];
    }
  });

  if (clean.name !== undefined) clean.name = String(clean.name || '').trim();
  if (clean.name && !clean.slug) clean.slug = slugify(clean.name);
  if (clean.slug !== undefined) clean.slug = slugify(clean.slug || clean.name || 'produto');
  if (clean.short_description !== undefined) clean.short_description = String(clean.short_description || '').trim() || null;
  if (clean.description !== undefined) clean.description = String(clean.description || '').trim() || null;
  if (clean.sku !== undefined) clean.sku = normalizeNullableText(clean.sku);
  if (clean.status !== undefined) clean.status = clean.status || 'active';
  if (clean.price !== undefined) clean.price = parseMoney(clean.price);
  if (clean.sale_price !== undefined) {
    const salePrice = parseMoney(clean.sale_price);
    clean.sale_price = salePrice > 0 ? salePrice : null;
  }
  if (clean.is_featured !== undefined) clean.is_featured = Boolean(clean.is_featured);
  if (clean.is_new !== undefined) clean.is_new = Boolean(clean.is_new);

  // is_sale é coluna GENERATED ALWAYS no PostgreSQL. Nunca envie no insert/update.
  delete clean.is_sale;
  delete clean.created_at;
  delete clean.updated_at;
  delete clean.id;

  if (requireName && !clean.name) throw new Error('Informe o nome do produto.');
  if (clean.price !== undefined && clean.price <= 0) throw new Error('Informe um preço válido.');
  if (clean.sale_price !== null && clean.sale_price !== undefined && clean.price !== undefined && clean.sale_price >= clean.price) {
    throw new Error('O preço promocional deve ser menor que o preço normal.');
  }

  return clean;
}

export const productService = {
  async getProducts(filters = {}) {
    requireSupabaseConfig();
    let query = supabase.from('products').select(productSelect).order('created_at', { ascending: false });
    if (!filters.includeDrafts) query = query.eq('status', 'active');
    if (filters.search) query = query.ilike('name', `%${filters.search}%`);
    if (filters.featured) query = query.eq('is_featured', true);
    if (filters.isNew) query = query.eq('is_new', true);
    const { data, error } = await query;
    if (error) throw error;
    let items = data || [];
    if (filters.category) items = items.filter(p => p.categories?.slug === filters.category);
    return items;
  },
  async getProductBySlug(slug) {
    requireSupabaseConfig();
    const { data, error } = await supabase.from('products').select(productSelect).eq('slug', slug).single();
    if (error) throw error;
    return data;
  },
  async createProduct(payload) {
    requireSupabaseConfig();
    const clean = sanitizeProductPayload({ ...payload, status: payload.status || 'active' }, { requireName: true });
    const { data, error } = await supabase.from('products').insert(clean).select('*').single();
    if (error) throw error;
    return data;
  },
  async createProductComplete({ product, variants = [], imageFile = null }) {
    requireSupabaseConfig();

    const created = await this.createProduct(product);

    if (imageFile) {
      const imageUrl = await this.uploadProductImage(imageFile, created.id);
      const { error: imageError } = await supabase.from('product_images').insert({
        product_id: created.id,
        image_url: imageUrl,
        alt_text: created.name,
        sort_order: 1,
        is_main: true
      });
      if (imageError) throw imageError;
    }

    if (variants.length) {
      const rows = variants.map((variant, index) => ({
        product_id: created.id,
        size: variant.size,
        color: variant.color,
        color_hex: variant.color_hex || '#111111',
        stock_quantity: Number(variant.stock_quantity || 0),
        low_stock_alert: Number(variant.low_stock_alert || 5),
        sku: variant.sku || `${created.sku || created.slug}-${variant.size}-${variant.color}`.toUpperCase().replace(/\s+/g, '-'),
        is_active: true
      }));

      const { error: variantError } = await supabase.from('product_variants').insert(rows);
      if (variantError) throw variantError;
    }

    return created;
  },
  async updateProduct(id, payload) {
    requireSupabaseConfig();
    const clean = sanitizeProductPayload(payload);
    if (!Object.keys(clean).length) throw new Error('Nenhum dado válido para atualizar.');
    const { data, error } = await supabase.from('products').update(clean).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  async deleteProduct(id) {
    requireSupabaseConfig();

    const { count: linkedOrders, error: countError } = await supabase
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', id);

    if (countError) throw countError;

    if (Number(linkedOrders || 0) > 0) {
      const { data, error } = await supabase
        .from('products')
        .update({ status: 'inactive', updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw error;
      return { archived: true, product: data };
    }

    const { error: imageError } = await supabase.from('product_images').delete().eq('product_id', id);
    if (imageError) throw imageError;

    const { error: variantError } = await supabase.from('product_variants').delete().eq('product_id', id);
    if (variantError) throw variantError;

    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw error;

    return { archived: false };
  },
  async uploadProductImage(file, productId) {
    requireSupabaseConfig();
    const ext = file.name.split('.').pop();
    const path = `${productId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { upsert: true });
    if (error) throw error;
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return data.publicUrl;
  }
};
