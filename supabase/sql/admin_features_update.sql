-- Atualização segura para as abas administrativas finais da CONCRETO.
-- Rode este arquivo no SQL Editor do Supabase antes de usar Configurações avançadas.
-- As tabelas coupons, banners, settings, products, product_variants e inventory_movements já existem no schema principal.
-- Este arquivo apenas adiciona campos úteis que podem não existir nas versões anteriores do projeto.

alter table public.settings
  add column if not exists default_shipping_price numeric(10,2) not null default 0,
  add column if not exists free_shipping_min_value numeric(10,2) not null default 0,
  add column if not exists delivery_estimate text,
  add column if not exists store_status text not null default 'online' check (store_status in ('online', 'maintenance')),
  add column if not exists topbar_text text;

create index if not exists idx_product_variants_stock_quantity on public.product_variants(stock_quantity);
create index if not exists idx_coupons_code_active on public.coupons(code, is_active);
create index if not exists idx_banners_position_active_order on public.banners(position, is_active, sort_order);
create index if not exists idx_orders_created_status on public.orders(created_at, order_status, payment_status);

-- Garante uma linha de configuração caso o seed ainda não tenha criado.
insert into public.settings (store_name, store_email, whatsapp, instagram, default_shipping_price, free_shipping_min_value, delivery_estimate, store_status)
select 'CONCRETO.', 'contato@concreto.com.br', '', '@concreto', 0, 0, '3 a 7 dias úteis', 'online'
where not exists (select 1 from public.settings);
