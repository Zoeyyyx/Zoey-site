begin;

-- A visitor may fetch one published resource by name. No list or signing operations.
create policy gallery_media_published_download on storage.objects
for select to anon, authenticated using (
  bucket_id = 'gallery-media'
  and (select storage.allow_only_operation('object.get_authenticated'))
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
