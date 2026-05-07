-- CONCRETO. — Seed inicial
-- Execute depois de schema.sql, rls.sql e storage.sql.
-- Observação: o usuário admin do Supabase Auth precisa ser criado pelo painel.
-- Depois rode: update public.profiles set role='admin' where id=(select id from auth.users where email='admin@concreto.com');

insert into public.settings (store_name, store_email, store_phone, whatsapp, instagram, address, seo_title, seo_description, shipping_policy, exchange_policy, privacy_policy)
values ('CONCRETO.', 'contato@concreto.com.br', '(11) 99999-9999', '5511999999999', 'https://instagram.com/concreto', 'São Paulo, SP', 'CONCRETO. — Streetwear São Paulo', 'Moda urbana premium, preto e branco, direto do concreto de São Paulo.', 'Retirada grátis, entrega padrão e entrega expressa conforme disponibilidade.', 'Trocas em até 7 dias para produtos sem uso e com etiqueta.', 'Dados tratados apenas para operação da loja.')
on conflict do nothing;

insert into public.categories (name, slug, description, image_url, is_active, is_featured, sort_order) values
('Camisetas','camisetas','Camisetas urbanas essenciais.','assets/img/category-tshirts.jpg',true,true,1),
('Camisas','camisas','Camisas boxy e oversized.','assets/img/category-shirts.jpg',true,true,2),
('Blusas','blusas','Moletons, hoodies e camadas pesadas.','assets/img/category-hoodies.jpg',true,true,3),
('Shorts','shorts','Shorts cargo e utility.','assets/img/category-shorts.jpg',true,true,4),
('Calças','calcas','Calças urbanas e cargos.','assets/img/category-shirts.jpg',true,false,5),
('Conjuntos','conjuntos','Conjuntos completos para drop urbano.','assets/img/banner-drop-01.jpg',true,false,6),
('Acessórios','acessorios','Peças complementares.','assets/img/newsletter-bg.jpg',true,false,7),
('Lançamentos','lancamentos','Novos drops da coleção.','assets/img/hero-campaign-01.jpg',true,true,8),
('Promoções','promocoes','Ofertas e últimas peças.','assets/img/hero-campaign-02.jpg',true,true,9)
on conflict (slug) do update set name=excluded.name, description=excluded.description, image_url=excluded.image_url, is_active=excluded.is_active, is_featured=excluded.is_featured, sort_order=excluded.sort_order;

with rows(name,slug,cat,short_description,description,price,sale_price,sku,status,is_featured,is_new,img) as (
values
('Camiseta Concreto Essential','camiseta-concreto-essential','camisetas','Algodão premium, corte reto e presença urbana.','Camiseta essencial da CONCRETO. com caimento limpo, toque encorpado e acabamento premium.',149.90,null,'CON-TEE-001','active',true,true,'assets/img/product-01-front.jpg'),
('Camisa Oversized Off-White','camisa-oversized-off-white','camisas','Modelagem ampla em off-white editorial.','Camisa oversized com construção premium para composição streetwear sofisticada.',189.90,null,'CON-SHT-002','active',true,false,'assets/img/product-02-front.jpg'),
('Shorts Cargo SP','shorts-cargo-sp','shorts','Shorts cargo utilitário com estética São Paulo.','Shorts cargo com bolsos funcionais, costura reforçada e visual urbano.',149.90,119.90,'CON-SHO-003','active',true,false,'assets/img/product-03-front.jpg'),
('Conjunto Urbano Black','conjunto-urbano-black','conjuntos','Conjunto preto com presença premium.','Conjunto completo em preto para uso urbano com silhueta moderna.',279.90,null,'CON-SET-004','active',true,true,'assets/img/product-04-front.jpg'),
('Camiseta Oversize Grafite','camiseta-oversize-grafite','camisetas','Oversize grafite com peso visual.','Camiseta oversized em tom grafite, ideal para camadas e composições monocromáticas.',159.90,null,'CON-TEE-005','active',false,true,'assets/img/product-05-front.jpg'),
('Blusa Moletom Concreto','blusa-moletom-concreto','blusas','Moletom pesado para noite urbana.','Moletom com gramatura encorpada, acabamento macio e visual minimalista.',239.90,null,'CON-HOD-006','active',true,false,'assets/img/product-06-front.jpg'),
('Calça Wide Leg Preta','calca-wide-leg-preta','calcas','Wide leg preta com corte contemporâneo.','Calça wide leg com caimento solto e acabamento streetwear premium.',219.90,null,'CON-PNT-007','active',false,false,'assets/img/product-07-front.jpg'),
('Camiseta Estampa 011','camiseta-estampa-011','camisetas','Gráfico 011 inspirado em São Paulo.','Camiseta com estampa minimalista 011 e tecido de toque superior.',139.90,null,'CON-TEE-008','active',false,true,'assets/img/product-08-front.jpg'),
('Camisa Boxy Black','camisa-boxy-black','camisas','Camisa boxy preta, limpa e forte.','Camisa de modelagem boxy em preto, feita para visual editorial urbano.',199.90,null,'CON-SHT-009','active',false,false,'assets/img/product-09-front.jpg'),
('Bermuda Utility','bermuda-utility','shorts','Bermuda utility com bolsos e estrutura.','Bermuda de inspiração utilitária com tecido resistente e caimento moderno.',169.90,139.90,'CON-SHO-010','active',false,false,'assets/img/product-10-front.jpg'),
('Hoodie Asfalto','hoodie-asfalto','blusas','Hoodie cinza asfalto, pesado e limpo.','Hoodie premium com capuz estruturado e estética inspirada no concreto urbano.',259.90,null,'CON-HOD-011','active',true,true,'assets/img/product-11-front.jpg'),
('Calça Cargo Noite','calca-cargo-noite','calcas','Cargo preta para composição noturna.','Calça cargo com bolsos amplos, costura reforçada e visual noite de São Paulo.',249.90,null,'CON-PNT-012','active',false,false,'assets/img/product-12-front.jpg')
)
insert into public.products (name, slug, category_id, short_description, description, price, sale_price, sku, status, is_featured, is_new)
select r.name, r.slug, c.id, r.short_description, r.description, r.price, r.sale_price, r.sku, r.status::public.product_status, r.is_featured, r.is_new
from rows r join public.categories c on c.slug = r.cat
on conflict (slug) do update set name=excluded.name, category_id=excluded.category_id, short_description=excluded.short_description, description=excluded.description, price=excluded.price, sale_price=excluded.sale_price, sku=excluded.sku, status=excluded.status, is_featured=excluded.is_featured, is_new=excluded.is_new;

with imgs(slug,img) as (
values
('camiseta-concreto-essential','assets/img/product-01-front.jpg'),('camisa-oversized-off-white','assets/img/product-02-front.jpg'),('shorts-cargo-sp','assets/img/product-03-front.jpg'),('conjunto-urbano-black','assets/img/product-04-front.jpg'),('camiseta-oversize-grafite','assets/img/product-05-front.jpg'),('blusa-moletom-concreto','assets/img/product-06-front.jpg'),('calca-wide-leg-preta','assets/img/product-07-front.jpg'),('camiseta-estampa-011','assets/img/product-08-front.jpg'),('camisa-boxy-black','assets/img/product-09-front.jpg'),('bermuda-utility','assets/img/product-10-front.jpg'),('hoodie-asfalto','assets/img/product-11-front.jpg'),('calca-cargo-noite','assets/img/product-12-front.jpg')
)
insert into public.product_images (product_id, image_url, alt_text, sort_order, is_main)
select p.id, i.img, p.name, 0, true
from imgs i join public.products p on p.slug=i.slug
where not exists (select 1 from public.product_images pi where pi.product_id=p.id and pi.image_url=i.img);

insert into public.product_variants (product_id, size, color, color_hex, stock_quantity, low_stock_alert, sku, is_active)
select p.id, s.size, c.color, c.hex, 12 + floor(random()*24)::int, 5, p.sku || '-' || s.size || '-' || c.suf, true
from public.products p
cross join (values ('P'),('M'),('G'),('GG')) as s(size)
cross join (values ('Preto','#000000','PT'),('Branco','#ffffff','BR')) as c(color,hex,suf)
on conflict (product_id, size, color) do nothing;

insert into public.banners (title, subtitle, image_url, button_text, button_url, position, is_active, sort_order) values
('DROP 011', 'Peças urbanas em preto e branco para vestir São Paulo.', 'assets/img/hero-campaign-01.jpg', 'Ver coleção', 'catalogo.html?cat=lancamentos', 'hero', true, 1),
('CONCRETO ESSENTIALS', 'Básicos premium com peso de rua.', 'assets/img/hero-campaign-02.jpg', 'Comprar agora', 'catalogo.html', 'hero', true, 2),
('ÚLTIMAS PEÇAS', 'Seleção limitada com preço especial.', 'assets/img/banner-drop-01.jpg', 'Ver promoções', 'catalogo.html?cat=promocoes', 'drop', true, 3),
('NEWSLETTER CONCRETO', 'Receba os próximos drops primeiro.', 'assets/img/newsletter-bg.jpg', 'Inscrever', '#newsletter', 'newsletter', true, 4)
on conflict do nothing;

insert into public.coupons (code, type, value, min_order_value, max_uses, starts_at, expires_at, is_active) values
('CONCRETO10','percentage',10,100,200,now(),now() + interval '90 days',true),
('DROP20','fixed',20,180,100,now(),now() + interval '45 days',true),
('FRETE011','fixed',15,150,100,now(),now() + interval '60 days',true)
on conflict (code) do update set type=excluded.type, value=excluded.value, min_order_value=excluded.min_order_value, max_uses=excluded.max_uses, expires_at=excluded.expires_at, is_active=excluded.is_active;

-- Para promover admin depois de criar o usuário no Supabase Auth:
-- update public.profiles set role='admin' where id=(select id from auth.users where email='admin@concreto.com');
