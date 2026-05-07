# README — Personalização rápida do e-commerce CONCRETO

Este projeto é uma base de e-commerce reutilizável para demonstração e venda para clientes. A ideia é manter a estrutura funcional pronta e personalizar identidade visual, produtos, categorias, banners e regras comerciais para cada novo negócio.

## 1. Como rodar localmente

```bash
npm install
npm run dev
```

Depois acesse o endereço local exibido no terminal, normalmente `http://localhost:3000` ou `http://localhost:5173`.

## 2. Como conectar no Supabase

Edite o arquivo:

```text
assets/js/supabaseClient.js
```

Configure:

```js
export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
export const SUPABASE_ANON_KEY = 'SUA_CHAVE_PUBLICA';
```

Use apenas a chave pública/anon/publishable. Nunca coloque `service_role` no front-end.

## 3. SQLs principais

No Supabase, abra **SQL Editor** e rode os arquivos conforme necessidade:

```text
supabase/schema.sql
supabase/rls.sql
supabase/storage.sql
supabase/seed.sql
```

SQLs extras criados durante as melhorias:

```text
supabase/sql/create_order_notifications.sql
supabase/sql/admin_features_update.sql
supabase/sql/add_stock_return_on_cancel.sql
supabase/sql/seed_demo_ecommerce.sql
```

Rode `seed_demo_ecommerce.sql` quando quiser preparar uma vitrine demo com produtos, categorias, banners, cupom e configurações comerciais.

## 4. Acesso administrativo

Usuário demo recomendado:

```text
Email: admin@concreto.com
Senha: admin123
```

Após criar o usuário em **Authentication > Users**, rode:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'admin@concreto.com'
);
```

## 5. Como trocar nome da loja

Locais principais:

```text
index.html
style.css
concreto-premium.css
admin-configuracoes.html
Supabase > tabela settings
```

Também atualize `settings` pelo painel admin, quando configurado.

## 6. Como trocar logo

A marca atual aparece como texto `CONCRETO.` nos headers e footers. Para trocar rapidamente, procure por:

```text
CONCRETO.
```

Se usar imagem, substitua por:

```html
<img src="assets/img/logo-cliente.svg" alt="Nome da loja">
```

## 7. Como trocar cores

Ajuste primeiro as variáveis principais em:

```text
style.css
concreto-premium.css
admin.css
```

Mantenha contraste alto e evite alterar IDs/classes usados pelo JavaScript.

## 8. Como trocar fontes

As fontes principais ficam no CSS. Ajuste variáveis como:

```css
--font-display
--font-body
```

Use uma fonte forte para títulos e uma fonte legível para interface.

## 9. Como cadastrar produtos

Via painel admin:

```text
admin-produtos.html
```

Campos recomendados:

- nome
- categoria
- preço
- preço promocional opcional
- descrição curta
- descrição completa
- imagem
- tamanhos
- cores
- estoque por variação
- status ativo

## 10. Como cadastrar categorias

Via painel admin:

```text
admin-categorias.html
```

Evite nomes duplicados. Use slugs simples:

```text
camisetas
camisas
shorts
conjuntos
moletons
acessorios
```

## 11. Como configurar estoque

O estoque principal do sistema é por variação em `product_variants.stock_quantity`.

Ao criar produto, garanta que cada tamanho/cor tenha estoque. Produto sem estoque é bloqueado no catálogo e na página de produto.

## 12. Como configurar frete demo

No arquivo:

```text
checkout.html
```

Ajuste os radios de entrega:

```html
<input type="radio" name="shipping_method" value="Entrega padrão" data-price="19.9">
```

Carrinho vazio nunca deve cobrar frete.

## 13. Como configurar cupons

Via painel:

```text
admin-cupons.html
```

Ou direto na tabela `coupons`.

Cupom demo recomendado:

```text
CONCRETO10
```

## 14. Como trocar banners

Via painel:

```text
admin-banners.html
```

Ou pela tabela `banners`. Use imagens horizontais, bem comprimidas e com visual da marca do cliente.

## 15. Como testar compra demo

Fluxo recomendado:

1. Criar cliente em `cadastro.html`
2. Fazer login
3. Abrir `catalogo.html`
4. Escolher produto com estoque
5. Adicionar ao carrinho
6. Ir para `carrinho.html`
7. Clicar em finalizar
8. Preencher checkout
9. Clicar em **Finalizar pedido demo**
10. Ver pedido em `minha-conta.html`
11. Ver pedido em `admin-pedidos.html`

Nenhuma cobrança real é feita. O pedido é salvo como pagamento demo aprovado.

## 16. Como ver pedidos no admin

Abra:

```text
admin-pedidos.html
```

O pedido deve mostrar cliente, itens, valores, endereço e status.

## 17. Como cancelar pedido e devolver estoque

No admin, altere o status do pedido para `Cancelado`.

A regra esperada:

- status vira cancelado
- itens voltam ao estoque
- `stock_returned` impede devolução duplicada
- cliente vê status atualizado

Antes de usar essa função, rode:

```text
supabase/sql/add_stock_return_on_cancel.sql
```

## 18. Pagamento real

Este template está em modo demonstração. Para produção, integre um gateway real como Mercado Pago.

Itens que precisam ser ativados em cliente real:

- conta do gateway do cliente
- variáveis secretas em ambiente seguro
- função de criação de pagamento
- webhook público
- atualização automática de `payment_status`
- confirmação de pedido apenas após pagamento aprovado

## 19. Arquivos principais

```text
index.html                 Home
catalogo.html              Catálogo
produto.html               Detalhe do produto
carrinho.html              Carrinho
checkout.html              Checkout demo
pedido-confirmado.html     Sucesso do pedido
minha-conta.html           Área do cliente
admin-*.html               Painel admin
style.css                  CSS base
concreto-premium.css       Refinamento premium/mobile
concreto-animations.js     Microinterações
assets/js/app.js           Lógica principal de páginas
assets/js/orderService.js  Criação de pedidos
assets/js/cartService.js   Carrinho local
assets/js/adminService.js  Admin
```

## 20. Tabelas principais do Supabase

```text
profiles
categories
products
product_images
product_variants
wishlists
addresses
orders
order_items
payments
coupons
banners
inventory_movements
settings
order_notifications
```

## 21. Checklist para adaptar para um cliente

1. Trocar nome e identidade da loja
2. Trocar imagens e banners
3. Cadastrar categorias reais
4. Cadastrar produtos reais
5. Configurar estoque
6. Configurar frete
7. Configurar cupons, se houver
8. Criar admin do cliente
9. Testar compra demo
10. Testar pedido no admin
11. Testar cancelamento e devolução de estoque
12. Ativar pagamento real somente após fechamento e configuração da conta do cliente
13. Testar em domínio real
14. Fazer backup dos SQLs e configurações

## 22. O que não alterar sem necessidade

Não altere sem revisar impacto:

```text
IDs usados pelo JavaScript
nomes das tabelas Supabase
RLS
funções de auth
cartService
orderService
regras de estoque
regras de login obrigatório
campos gerados como products.is_sale
```

## 23. Mensagem comercial para apresentar

Este projeto pode ser apresentado como:

> Base de e-commerce completa com catálogo, carrinho, login, painel administrativo, produtos, estoque, pedidos, cupons, banners, área do cliente e checkout em modo demonstração. Para cada cliente, a identidade visual, produtos, regras comerciais e gateway de pagamento são personalizados.
