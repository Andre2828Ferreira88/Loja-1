-- CONCRETO. — Correção específica de cadastro/login/profile
-- Rode este arquivo no SQL Editor do Supabase se o cadastro criar usuário mas não criar profile,
-- ou se a tela de Minha Conta não encontrar os dados do cliente.

-- Garante que a função de admin exista e não quebre policies.
create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = check_user_id
      and role = 'admin'
      and coalesce(is_blocked, false) = false
  );
$$;

-- Garante trigger de profile automático ao criar usuário no Supabase Auth.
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
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), new.email),
    nullif(new.raw_user_meta_data->>'phone', ''),
    'customer'
  )
  on conflict (id) do update
  set
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    phone = coalesce(public.profiles.phone, excluded.phone),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Garante RLS básico para profiles.
alter table public.profiles enable row level security;

drop policy if exists "users read own profile" on public.profiles;
drop policy if exists "users insert own profile" on public.profiles;
drop policy if exists "users update own profile" on public.profiles;
drop policy if exists "admins read all profiles" on public.profiles;

create policy "users read own profile"
on public.profiles
for select
using (auth.uid() = id or public.is_admin());

create policy "users insert own profile"
on public.profiles
for insert
with check (auth.uid() = id);

create policy "users update own profile"
on public.profiles
for update
using (auth.uid() = id or public.is_admin())
with check (auth.uid() = id or public.is_admin());

create policy "admins read all profiles"
on public.profiles
for select
using (public.is_admin());
