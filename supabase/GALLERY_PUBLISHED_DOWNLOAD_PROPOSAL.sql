-- Review only. Keep the existing policy and add a narrowly scoped named GET.
-- Storage supplies request.method and request.path to its database transaction.
begin;

create policy gallery_media_published_named_get on storage.objects
for select to anon, authenticated using (
  bucket_id = 'gallery-media'
  and current_setting('request.method', true) = 'GET'
  and split_part(current_setting('request.path', true), '?', 1) in (
    '/object/gallery-media/' || name,
    '/object/authenticated/gallery-media/' || name
  )
  and exists (
    select 1
    from public.gallery_items i
    join public.gallery_albums a on a.id = i.album_id
    where a.is_published and i.is_published
      and storage.objects.name in (i.image_url, i.thumbnail_url)
      and storage.objects.name like 'albums/' || a.id::text || '/' || i.id::text || '/%'
  )
);

commit;
