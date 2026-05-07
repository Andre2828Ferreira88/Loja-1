# CONCRETO. — E-commerce Supabase

Projeto atualizado para funcionar como uma loja streetwear real com Supabase/PostgreSQL, Supabase Auth, Storage, RLS, carrinho, checkout, pedidos, estoque e painel administrativo.

## Arquitetura escolhida

- **Front-end:** HTML/CSS/JavaScript existente preservado, com nova camada modular em `assets/js`.
- **Banco:** Supabase Database/PostgreSQL.
- **Autenticação:** Supabase Auth + tabela `profiles` vinculada a `auth.users`.
- **Admin:** protegido por `profiles.role = 'admin'` e políticas RLS.
- **Estoque:** controlado em `product_variants`, por tamanho/cor.
- **Imagens:** Supabase Storage nos buckets `product-images`, `banner-images` e `avatars`.
- **Pagamento:** Supabase Edge Functions preparadas para Mercado Pago e modo demo.
- **Deploy:** Vercel/Netlify para o front e Supabase para banco, auth, storage e functions.

A lógica visual antiga foi mantida, mas os arquivos novos em `assets/js` passam a conectar as páginas ao Supabase.

## Estrutura principal

```txt
/assets/js
  supabaseClient.js
  authService.js
  productService.js
  categoryService.js
  cartService.js
  couponService.js
  orderService.js
  paymentService.js
  bannerService.js
  adminService.js
  app.js
/supabase
  schema.sql
  rls.sql
  storage.sql
  seed.sql
  /functions
    /create-payment/index.ts
    /mercado-pago-webhook/index.ts
.env.example
```

## Como configurar o Supabase

1. Crie um projeto em Supabase.
2. Vá em **SQL Editor** e execute, nesta ordem:
   - `supabase/schema.sql`
   - `supabase/rls.sql`
   - `supabase/storage.sql`
   - `supabase/seed.sql`
3. Vá em **Project Settings > API** e copie:
   - Project URL
   - anon public key
4. Abra `assets/js/supabaseClient.js` e preencha:

```js
export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
export const SUPABASE_ANON_KEY = 'SUA_ANON_KEY_PUBLICA';
```

Nunca coloque a `service_role key` no front-end.

## Como criar o admin

O Supabase Auth não permite criar senha diretamente pelo `seed.sql` comum. Faça assim:

1. No painel do Supabase, vá em **Authentication > Users**.
2. Crie o usuário:
   - e-mail: `admin@concreto.com`
   - senha: `admin123`
3. Depois execute no SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@concreto.com');
```

Em produção, troque essa senha imediatamente.

## Como rodar localmente

```bash
npm install
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente:

```txt
http://localhost:5173
```

## Fluxo da loja

- `index.html`: carrega banners e produtos em destaque.
- `catalogo.html`: lista produtos ativos do Supabase.
- `produto.html?slug=camiseta-concreto-essential`: carrega produto dinâmico por slug.
- `carrinho.html`: carrinho local com sincronização preparada.
- `checkout.html`: cria pedido, itens, pagamento demo e movimentação de estoque.
- `minha-conta.html`: mostra perfil logado.
- `meus-pedidos.html`: lista pedidos do cliente logado.

## Fluxo admin

Páginas protegidas:

- `admin-dashboard.html`
- `admin-produtos.html`
- `admin-categorias.html`
- `admin-pedidos.html`
- `admin-clientes.html`
- `admin-estoque.html`
- `admin-cupons.html`
- `admin-banners.html`
- `admin-relatorios.html`
- `admin-configuracoes.html`

Se o usuário não estiver logado como admin, o sistema bloqueia a página.

## Mercado Pago

As funções estão em:

```txt
supabase/functions/create-payment/index.ts
supabase/functions/mercado-pago-webhook/index.ts
```

Configure os secrets no Supabase:

```bash
supabase secrets set MERCADO_PAGO_ACCESS_TOKEN=APP_USR_xxxxx
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=sua_service_role_key
supabase secrets set SITE_URL=https://seu-site.com
```

Deploy das functions:

```bash
supabase functions deploy create-payment
supabase functions deploy mercado-pago-webhook
```

A função `create-payment` cria uma preferência do Mercado Pago. Sem token configurado, ela retorna modo demo.

## Deploy recomendado

- Front-end: Vercel ou Netlify.
- Banco/Auth/Storage: Supabase.
- Pagamento: Mercado Pago via Edge Functions.

No deploy, garanta que as URLs públicas do Supabase estejam preenchidas no `supabaseClient.js` ou adapte para usar variáveis de build se migrar para Vite com `import.meta.env`.

## Observações importantes

Este projeto agora está preparado para banco real. O front não depende mais do antigo JSON local como solução final. O Supabase controla autenticação, catálogo, estoque, pedidos e proteção por RLS.

Antes de vender para cliente final, teste:

- cadastro e login
- promoção do usuário admin
- carregamento de produtos
- criação de pedido
- baixa de estoque
- acesso às páginas admin
- upload no Storage
- Mercado Pago com token real

## Correção de cadastro/login Supabase Auth

Esta versão usa `supabase.auth.signUp()` para cadastro e `supabase.auth.signInWithPassword()` para login.

Fluxo tratado no código:

- Se a confirmação de e-mail estiver **desativada**, o Supabase retorna `data.session` no cadastro e o cliente entra automaticamente em `minha-conta.html`.
- Se a confirmação de e-mail estiver **ativada**, o Supabase cria o usuário, mas retorna `data.session = null`. Nesse caso o site mostra a mensagem para confirmar o e-mail e não tenta fazer login automático, evitando o erro `Invalid login credentials`.

Para facilitar teste local:

1. Abra o Supabase.
2. Vá em `Authentication > Providers > Email`.
3. Desative `Confirm email` / `Enable email confirmations`.
4. Salve.

Depois disso, ao criar conta, o usuário deve entrar automaticamente.

Se o usuário for criado no `Authentication`, mas não aparecer em `public.profiles`, rode no SQL Editor:

```sql
-- arquivo pronto no projeto
supabase/auth-fix.sql
```

Admin padrão para criar manualmente no Supabase Auth:

```text
email: admin@concreto.com
senha: admin123
```

Depois rode:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'admin@concreto.com'
);
```

Importante: no painel novo do Supabase, a chave pública pode aparecer como `publishable key`. Use essa chave no lugar da antiga `anon public key` dentro de `assets/js/supabaseClient.js`. Nunca use `service_role` ou `secret key` no front-end.
