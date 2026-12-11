-- QR Asset Plan — Fase 1
-- Adds the photo path column and a private storage bucket for asset images.

alter table assets add column if not exists image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'asset-images',
  'asset-images',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "asset images read (authenticated)" on storage.objects;
create policy "asset images read (authenticated)"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'asset-images');

drop policy if exists "asset images insert (authenticated)" on storage.objects;
create policy "asset images insert (authenticated)"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'asset-images');

drop policy if exists "asset images update (authenticated)" on storage.objects;
create policy "asset images update (authenticated)"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'asset-images')
  with check (bucket_id = 'asset-images');

drop policy if exists "asset images delete (authenticated)" on storage.objects;
create policy "asset images delete (authenticated)"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'asset-images');
