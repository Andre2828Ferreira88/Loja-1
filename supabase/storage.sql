-- CONCRETO. — Supabase Storage buckets/policies
-- Execute depois do schema e RLS.

insert into storage.buckets (id, name, public)
values
  ('product-images', 'product-images', true),
  ('banner-images', 'banner-images', true),
  ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

-- Limpeza para reexecução
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname='storage' AND tablename='objects' LOOP
    EXECUTE format('drop policy if exists %I on storage.objects', r.policyname);
  END LOOP;
END $$;

create policy "public read product and banner images"
on storage.objects for select
using (bucket_id in ('product-images', 'banner-images'));

create policy "public read avatars"
on storage.objects for select
using (bucket_id = 'avatars');

create policy "admins upload product and banner images"
on storage.objects for insert
to authenticated
with check (bucket_id in ('product-images', 'banner-images') and public.is_admin(auth.uid()));

create policy "admins update product and banner images"
on storage.objects for update
to authenticated
using (bucket_id in ('product-images', 'banner-images') and public.is_admin(auth.uid()))
with check (bucket_id in ('product-images', 'banner-images') and public.is_admin(auth.uid()));

create policy "admins delete product and banner images"
on storage.objects for delete
to authenticated
using (bucket_id in ('product-images', 'banner-images') and public.is_admin(auth.uid()));

create policy "users upload own avatar"
on storage.objects for insert
to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "users update own avatar"
on storage.objects for update
to authenticated
using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin(auth.uid())))
with check (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin(auth.uid())));
