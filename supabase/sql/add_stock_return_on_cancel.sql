-- CONCRETO. — devolução automática de estoque ao cancelar pedidos
-- Rode este arquivo no SQL Editor do Supabase antes de testar cancelamento de pedidos.
-- Ele não apaga dados e não recria tabelas.

-- Garante campos para impedir devolução duplicada.
alter table public.orders
  add column if not exists stock_returned boolean not null default false,
  add column if not exists canceled_at timestamptz;

-- Alguns painéis usam o status "Saiu para entrega".
-- Se o valor já existir no enum, o comando não altera nada.
alter type public.order_status add value if not exists 'out_for_delivery';

-- Incrementa estoque de variação de forma atômica.
create or replace function public.increment_variant_stock(
  target_variant_id uuid,
  quantity_to_add integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if quantity_to_add is null or quantity_to_add <= 0 then
    raise exception 'quantity_to_add precisa ser maior que zero';
  end if;

  update public.product_variants
  set stock_quantity = coalesce(stock_quantity, 0) + quantity_to_add,
      updated_at = now()
  where id = target_variant_id;
end;
$$;

-- Mantém compatibilidade caso algum item antigo tenha produto sem variant_id.
-- No schema principal o estoque real fica em product_variants; esta função só existe
-- para não quebrar pedidos legados sem variação.
create or replace function public.increment_product_stock(
  target_product_id uuid,
  quantity_to_add integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if quantity_to_add is null or quantity_to_add <= 0 then
    raise exception 'quantity_to_add precisa ser maior que zero';
  end if;

  update public.product_variants
  set stock_quantity = coalesce(stock_quantity, 0) + quantity_to_add,
      updated_at = now()
  where product_id = target_product_id
    and is_active = true
    and id = (
      select id
      from public.product_variants
      where product_id = target_product_id
        and is_active = true
      order by created_at asc
      limit 1
    );
end;
$$;

grant execute on function public.increment_variant_stock(uuid, integer) to authenticated;
grant execute on function public.increment_product_stock(uuid, integer) to authenticated;

create index if not exists idx_orders_stock_returned on public.orders(stock_returned);
