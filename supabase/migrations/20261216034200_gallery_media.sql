begin;

-- Fail closed if a bucket with this name already exists.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gallery-media', 'gallery-media', false, 10485760,
        array['image/jpeg','image/webp','image/png']);

create policy gallery_media_bucket_check on storage.buckets
for select to authenticated using (id = 'gallery-media' and (select public.is_admin()));

create policy gallery_media_admin_read on storage.objects
for select to authenticated using (
  bucket_id = 'gallery-media' and (select public.is_admin())
);

create policy gallery_media_admin_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'gallery-media' and (select public.is_admin())
  and name ~ '^albums/[0-9a-f-]{36}/[0-9a-f-]{36}/(display|thumb)\.(jpg|png|webp)$'
  and exists (select from public.gallery_albums a
              where a.id::text = split_part(name, '/', 2) and a.category = 'photo')
);

-- Cleanup is limited to unfinished pairs. Completed media is immutable here.
create policy gallery_media_admin_cleanup on storage.objects
for delete to authenticated using (
  bucket_id = 'gallery-media' and (select public.is_admin())
  and not exists (select from public.gallery_items i
                  where i.image_url = storage.objects.name or i.thumbnail_url = storage.objects.name)
);

commit;
