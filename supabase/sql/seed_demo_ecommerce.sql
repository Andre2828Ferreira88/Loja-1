-- Seed demo seguro para preparar o e-commerce CONCRETO como vitrine comercial.
-- Pode ser rodado mais de uma vez. Usa slugs/SKUs únicos para evitar duplicação.
-- Não cria usuários Auth. Crie o admin pelo painel Authentication e depois defina profiles.role = 'admin'.

insert into public.categories (name, slug, description, image_url, is_active, is_featured, sort_order)
values
  ('Camisetas', 'camisetas', 'Peças essenciais com corte urbano.', 'assets/img/category-tshirts.jpg', true, true, 1),
  ('Camisas', 'camisas', 'Camisas oversized e boxy para composições street.', 'assets/img/category-shirts.jpg', true, true, 2),
  ('Shorts', 'shorts', 'Shorts cargo e bermudas utilitárias.', 'assets/img/category-shorts.jpg', true, true, 3),
  ('Conjuntos', 'conjuntos', 'Combinações prontas para look completo.', 'assets/img/category-hoodies.jpg', true, true, 4),
  ('Moletons', 'moletons', 'Hoodies e blusas com presença urbana.', 'assets/img/category-hoodies.jpg', true, false, 5),
  ('Calças', 'calcas', 'Calças amplas, cargo e wide leg.', 'assets/img/product-05-front.jpg', true, false, 6),
  ('Jaquetas', 'jaquetas', 'Camadas externas com visual street premium.', 'assets/img/banner-editorial-01.jpg', true, false, 7)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  image_url = excluded.image_url,
  is_active = true,
  is_featured = excluded.is_featured,
  sort_order = excluded.sort_order;

with demo_products as (
  select * from (values
    ('Camiseta Concreto Essential', 'camiseta-concreto-essential', 'camisetas', 'Camiseta essencial com peso premium e corte reto.', 'Malha encorpada, acabamento limpo e assinatura minimalista CONCRETO.', 149.90::numeric, 129.90::numeric, 'CON-TEE-ESS', true, true, 'assets/img/product-01-front.jpg'),
    ('Camisa Oversized Off-White', 'camisa-oversized-off-white', 'camisas', 'Camisa oversized off-white com caimento amplo.', 'Peça editorial para composição urbana, com visual limpo e sofisticado.', 229.90::numeric, null::numeric, 'CON-SHIRT-OFF', true, false, 'assets/img/product-02-front.jpg'),
    ('Shorts Cargo SP', 'shorts-cargo-sp', 'shorts', 'Shorts cargo com bolsos utilitários e estética São Paulo.', 'Modelagem confortável, tecido resistente e acabamento streetwear.', 189.90::numeric, null::numeric, 'CON-SHORT-SP', true, false, 'assets/img/product-03-front.jpg'),
    ('Hoodie Asfalto', 'hoodie-asfalto', 'moletons', 'Hoodie preto com visual pesado e urbano.', 'Moletom encorpado, capuz estruturado e presença premium.', 299.90::numeric, 269.90::numeric, 'CON-HOOD-ASF', true, true, 'assets/img/product-11-front.jpg'),
    ('Calça Wide Leg Preta', 'calca-wide-leg-preta', 'calcas', 'Calça wide leg preta com caimento amplo.', 'Silhueta contemporânea, tecido encorpado e visual editorial.', 249.90::numeric, null::numeric, 'CON-PANT-WIDE', true, false, 'assets/img/product-05-front.jpg'),
    ('Conjunto Urbano Black', 'conjunto-urbano-black', 'conjuntos', 'Conjunto preto com camiseta e shorts coordenados.', 'Look completo para vitrine demo, com estética street minimalista.', 399.90::numeric, 359.90::numeric, 'CON-SET-BLK', true, true, 'assets/img/product-04-front.jpg'),
    ('Blusa Moletom Concreto', 'blusa-moletom-concreto', 'moletons', 'Blusa de moletom com textura macia e corte urbano.', 'Peça versátil para frio leve, com acabamento premium.', 279.90::numeric, null::numeric, 'CON-SWEAT', true, false, 'assets/img/product-06-front.jpg'),
    ('Jaqueta Street Core', 'jaqueta-street-core', 'jaquetas', 'Jaqueta streetwear com presença editorial.', 'Camada externa para elevar a vitrine demo com visual de coleção.', 459.90::numeric, null::numeric, 'CON-JACKET-CORE', true, true, 'assets/img/banner-drop-01.jpg')
  ) as p(name, slug, category_slug, short_description, description, price, sale_price, sku, is_featured, is_new, image_url)
)
insert into public.products (category_id, name, slug, short_description, description, price, sale_price, sku, status, is_featured, is_new)
select c.id, p.name, p.slug, p.short_description, p.description, p.price, p.sale_price, p.sku, 'active'::public.product_status, p.is_featured, p.is_new
from demo_products p
join public.categories c on c.slug = p.category_slug
on conflict (slug) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  short_description = excluded.short_description,
  description = excluded.description,
  price = excluded.price,
  sale_price = excluded.sale_price,
  sku = excluded.sku,
  status = 'active'::public.product_status,
  is_featured = excluded.is_featured,
  is_new = excluded.is_new;

with imgs as (
  select * from (values
    ('camiseta-concreto-essential', 'assets/img/product-01-front.jpg'),
    ('camisa-oversized-off-white', 'assets/img/product-02-front.jpg'),
    ('shorts-cargo-sp', 'assets/img/product-03-front.jpg'),
    ('hoodie-asfalto', 'assets/img/product-11-front.jpg'),
    ('calca-wide-leg-preta', 'assets/img/product-05-front.jpg'),
    ('conjunto-urbano-black', 'assets/img/product-04-front.jpg'),
    ('blusa-moletom-concreto', 'assets/img/product-06-front.jpg'),
    ('jaqueta-street-core', 'assets/img/banner-drop-01.jpg')
  ) as i(product_slug, image_url)
)
insert into public.product_images (product_id, image_url, alt_text, sort_order, is_main)
select p.id, i.image_url, p.name, 0, true
from imgs i
join public.products p on p.slug = i.product_slug
where not exists (
  select 1 from public.product_images pi where pi.product_id = p.id and pi.image_url = i.image_url
);

with sizes as (
  select * from (values ('P'), ('M'), ('G'), ('GG')) as s(size)
), colors as (
  select * from (values ('Preto', '#111111'), ('Off-White', '#f2eee7')) as c(color, color_hex)
), product_base as (
  select id, slug, sku from public.products where slug in (
    'camiseta-concreto-essential','camisa-oversized-off-white','shorts-cargo-sp','hoodie-asfalto',
    'calca-wide-leg-preta','conjunto-urbano-black','blusa-moletom-concreto','jaqueta-street-core'
  )
)
insert into public.product_variants (product_id, size, color, color_hex, stock_quantity, low_stock_alert, sku, is_active)
select
  p.id,
  s.size,
  c.color,
  c.color_hex,
  case when s.size = 'GG' then 3 else 8 end,
  5,
  concat(p.sku, '-', s.size, '-', regexp_replace(lower(c.color), '[^a-z0-9]+', '-', 'g')),
  true
from product_base p
cross join sizes s
cross join colors c
on conflict (product_id, size, color) do update set
  stock_quantity = greatest(public.product_variants.stock_quantity, excluded.stock_quantity),
  low_stock_alert = excluded.low_stock_alert,
  sku = excluded.sku,
  is_active = true;

insert into public.coupons (code, type, value, min_order_value, max_uses, used_count, is_active)
values ('CONCRETO10', 'percentage'::public.coupon_type, 10, 0, 200, 0, true)
on conflict (code) do update set
  type = excluded.type,
  value = excluded.value,
  min_order_value = excluded.min_order_value,
  max_uses = excluded.max_uses,
  is_active = true;

insert into public.banners (title, subtitle, image_url, button_text, button_url, position, is_active, sort_order)
values
  ('Drop urbano CONCRETO', 'Peças essenciais para uma vitrine streetwear premium.', 'assets/img/banner-drop-01.jpg', 'Ver catálogo', 'catalogo.html', 'hero', true, 1),
  ('Editorial Asfalto', 'Visual preto, concreto e São Paulo para apresentação comercial.', 'assets/img/banner-editorial-01.jpg', 'Conhecer coleção', 'catalogo.html?categoria=moletons', 'home', true, 2)
on conflict do nothing;

insert into public.settings (store_name, store_email, store_phone, whatsapp, instagram, address, seo_title, seo_description, shipping_policy, exchange_policy, privacy_policy)
values (
  'CONCRETO.',
  'contato@concreto.com.br',
  '(11) 99999-9999',
  '5511999999999',
  '@concreto',
  'São Paulo, SP',
  'CONCRETO. — Streetwear premium',
  'E-commerce demo premium com catálogo, carrinho, checkout, admin, estoque e pedidos.',
  'Entrega padrão de 3 a 7 dias úteis. Retirada disponível em modo demonstração.',
  'Trocas em até 7 dias para produtos sem uso e com etiqueta.',
  'Dados usados somente para operação do pedido em ambiente demo.'
)
on conflict do nothing;
