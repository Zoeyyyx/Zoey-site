-- Series for design and sketches also use gallery_albums.category = 'drawing'.
-- Keep the private bucket, authenticated admin check and exact object layout.
begin;
set local lock_timeout = '5s';

alter policy gallery_media_admin_insert on storage.objects
with check (
  bucket_id = 'gallery-media' and (select public.is_admin())
  and name ~ '^albums/[0-9a-f-]{36}/[0-9a-f-]{36}/(display|thumb)\.(jpg|png|webp)$'
  and exists (
    select from public.gallery_albums a
    where a.id::text = split_part(storage.objects.name, '/', 2)
      and a.category in ('photo', 'drawing')
  )
);
commit;
