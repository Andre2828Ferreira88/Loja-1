-- CONCRETO — notificações simples de atualização de pedido
-- Execute este arquivo no SQL Editor do Supabase se quiser registrar notificações
-- quando o admin alterar o status de um pedido no Dashboard.

create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.order_notifications enable row level security;

drop policy if exists "Users can view own order notifications" on public.order_notifications;
create policy "Users can view own order notifications"
on public.order_notifications
for select
using (auth.uid() = user_id);

drop policy if exists "Users can update own order notifications" on public.order_notifications;
create policy "Users can update own order notifications"
on public.order_notifications
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Admins can manage order notifications" on public.order_notifications;
create policy "Admins can manage order notifications"
on public.order_notifications
for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

create index if not exists idx_order_notifications_user on public.order_notifications(user_id, created_at desc);
create index if not exists idx_order_notifications_order on public.order_notifications(order_id);
