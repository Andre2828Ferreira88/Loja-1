-- CONCRETO. — RLS policies
-- Execute depois do schema.sql.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.coupons enable row level security;
alter table public.banners enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.settings enable row level security;

-- Limpeza para reexecução
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname='public' LOOP
    EXECUTE format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- Público/cliente pode ver catálogo ativo
create policy "read active categories" on public.categories for select using (is_active = true or public.is_admin());
create policy "read active products" on public.products for select using (status = 'active' or public.is_admin());
create policy "read active product images" on public.product_images for select using (exists (select 1 from public.products p where p.id = product_id and (p.status = 'active' or public.is_admin())));
create policy "read active product variants" on public.product_variants for select using (is_active = true or public.is_admin());
create policy "read active banners" on public.banners for select using (is_active = true or public.is_admin());
create policy "read active coupons for validation" on public.coupons for select using (is_active = true or public.is_admin());
create policy "read store settings" on public.settings for select using (true);

-- Profiles
create policy "users read own profile" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "users insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "users update own profile" on public.profiles for update using (auth.uid() = id or public.is_admin()) with check (auth.uid() = id or public.is_admin());

-- Endereços
create policy "users manage own addresses" on public.addresses for all using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());

-- Carrinho
create policy "users manage own carts" on public.carts for all using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());
create policy "users manage own cart items" on public.cart_items for all using (exists (select 1 from public.carts c where c.id = cart_id and (c.user_id = auth.uid() or public.is_admin()))) with check (exists (select 1 from public.carts c where c.id = cart_id and (c.user_id = auth.uid() or public.is_admin())));

-- Favoritos
create policy "users manage own wishlists" on public.wishlists for all using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());

-- Pedidos
create policy "users read own orders" on public.orders for select using (auth.uid() = user_id or public.is_admin());
create policy "users create own orders" on public.orders for insert with check (auth.uid() = user_id or public.is_admin());
create policy "admins update orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "users read own order items" on public.order_items for select using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "users create own order items" on public.order_items for insert with check (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "users read own payments" on public.payments for select using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy "users create own payments" on public.payments for insert with check (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));

-- Admin full management
create policy "admins manage categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage products" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage product images" on public.product_images for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage product variants" on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage coupons" on public.coupons for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage banners" on public.banners for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage inventory" on public.inventory_movements for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());
create policy "admins read all carts" on public.carts for select using (public.is_admin());
create policy "admins read all cart items" on public.cart_items for select using (public.is_admin());
