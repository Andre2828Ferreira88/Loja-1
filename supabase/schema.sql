-- CONCRETO. — Supabase/PostgreSQL schema
-- Execute primeiro este arquivo no SQL Editor do Supabase.

create extension if not exists "pgcrypto";

-- Tipos
create type public.user_role as enum ('customer', 'admin');
create type public.product_status as enum ('active', 'inactive', 'draft');
create type public.payment_status as enum ('pending', 'approved', 'rejected', 'cancelled', 'refunded');
create type public.order_status as enum ('awaiting_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled');
create type public.coupon_type as enum ('percentage', 'fixed');
create type public.banner_position as enum ('hero', 'home', 'drop', 'newsletter');
create type public.inventory_movement_type as enum ('in', 'out', 'adjustment', 'sale', 'cancel');

-- Helpers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  cpf text,
  role public.user_role not null default 'customer',
  avatar_url text,
  is_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  short_description text,
  description text,
  price numeric(10,2) not null check (price >= 0),
  sale_price numeric(10,2) check (sale_price is null or sale_price >= 0),
  sku text unique,
  status public.product_status not null default 'draft',
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_sale boolean generated always as (sale_price is not null and sale_price < price) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text,
  sort_order int not null default 0,
  is_main boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  color text not null,
  color_hex text default '#000000',
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  low_stock_alert int not null default 5,
  sku text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(product_id, size, color)
);

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_owner_check check (user_id is not null or session_id is not null)
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(cart_id, product_id, variant_id)
);

create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, product_id)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null,
  phone text,
  cep text not null,
  street text not null,
  number text not null,
  complement text,
  neighborhood text not null,
  city text not null,
  state text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type public.coupon_type not null,
  value numeric(10,2) not null check (value > 0),
  min_order_value numeric(10,2) not null default 0,
  max_uses int,
  used_count int not null default 0,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  order_number text not null unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  customer_cpf text,
  address_id uuid references public.addresses(id) on delete set null,
  subtotal numeric(10,2) not null default 0,
  discount_total numeric(10,2) not null default 0,
  shipping_total numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  coupon_id uuid references public.coupons(id) on delete set null,
  payment_status public.payment_status not null default 'pending',
  order_status public.order_status not null default 'awaiting_payment',
  payment_method text,
  shipping_method text,
  shipping_deadline text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  product_image text,
  size text,
  color text,
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  total_price numeric(10,2) not null,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'demo',
  provider_payment_id text,
  payment_method text,
  status public.payment_status not null default 'pending',
  amount numeric(10,2) not null,
  payment_url text,
  qr_code text,
  qr_code_base64 text,
  raw_response jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text,
  button_text text,
  button_url text,
  position public.banner_position not null default 'home',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  type public.inventory_movement_type not null,
  quantity int not null,
  reason text,
  reference_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  store_name text not null default 'CONCRETO.',
  store_email text,
  store_phone text,
  whatsapp text,
  instagram text,
  address text,
  seo_title text,
  seo_description text,
  shipping_policy text,
  exchange_policy text,
  privacy_policy text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Função admin
create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = check_user_id
      and role = 'admin'
      and coalesce(is_blocked, false) = false
  );
$$;

-- Trigger profile automático
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.raw_user_meta_data->>'phone',
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Trigger updated_at
drop trigger if exists set_profiles_updated_at on public.profiles;
drop trigger if exists set_categories_updated_at on public.categories;
drop trigger if exists set_products_updated_at on public.products;
drop trigger if exists set_product_variants_updated_at on public.product_variants;
drop trigger if exists set_carts_updated_at on public.carts;
drop trigger if exists set_cart_items_updated_at on public.cart_items;
drop trigger if exists set_addresses_updated_at on public.addresses;
drop trigger if exists set_coupons_updated_at on public.coupons;
drop trigger if exists set_orders_updated_at on public.orders;
drop trigger if exists set_payments_updated_at on public.payments;
drop trigger if exists set_banners_updated_at on public.banners;
drop trigger if exists set_settings_updated_at on public.settings;
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger set_products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger set_product_variants_updated_at before update on public.product_variants for each row execute function public.set_updated_at();
create trigger set_carts_updated_at before update on public.carts for each row execute function public.set_updated_at();
create trigger set_cart_items_updated_at before update on public.cart_items for each row execute function public.set_updated_at();
create trigger set_addresses_updated_at before update on public.addresses for each row execute function public.set_updated_at();
create trigger set_coupons_updated_at before update on public.coupons for each row execute function public.set_updated_at();
create trigger set_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger set_payments_updated_at before update on public.payments for each row execute function public.set_updated_at();
create trigger set_banners_updated_at before update on public.banners for each row execute function public.set_updated_at();
create trigger set_settings_updated_at before update on public.settings for each row execute function public.set_updated_at();

-- Índices
create index idx_products_slug on public.products(slug);
create index idx_products_status on public.products(status);
create index idx_products_category on public.products(category_id);
create index idx_product_variants_product on public.product_variants(product_id);
create index idx_product_images_product on public.product_images(product_id);
create index idx_orders_user on public.orders(user_id);
create index idx_orders_status on public.orders(order_status, payment_status);
create index idx_cart_items_cart on public.cart_items(cart_id);
