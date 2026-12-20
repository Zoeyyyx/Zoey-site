-- Read only. Run as database owner. No user records, URLs or function bodies.
begin read only;
set local timezone = 'UTC';
select current_setting('server_version') as postgres_version,
  to_regclass('public.gallery_items') as items, to_regclass('public.gallery_albums') as albums;
select table_name,column_name,data_type,is_nullable,
  case when column_default is null then 'none'
       when column_default in ('true','false','gen_random_uuid()','now()') then column_default
       else 'present' end as default_kind
from information_schema.columns where table_schema='public'
  and table_name in ('gallery_items','gallery_albums','admin_users') order by table_name,ordinal_position;
select conrelid::regclass,conname,contype,convalidated,condeferrable,
  pg_get_constraintdef(oid) as definition from pg_constraint
where conrelid in (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'));
select tablename,indexname,indexdef from pg_indexes where schemaname='public'
  and tablename in ('gallery_items','gallery_albums');
select tgrelid::regclass,tgname,tgenabled,tgfoid::regprocedure
from pg_trigger where not tgisinternal and tgrelid in
  (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'));
select oid::regclass,relrowsecurity,relforcerowsecurity from pg_class
where oid in (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'),
  to_regclass('public.admin_users'),to_regclass('storage.objects'));
-- Mask string constants (including paths and user identifiers) in policy expressions.
select schemaname,tablename,policyname,permissive,roles,cmd,
  regexp_replace(qual, $re$'([^']|'')*'$re$, '?','g') as using_rule,
  regexp_replace(with_check, $re$'([^']|'')*'$re$, '?','g') as check_rule,
  concat(qual,with_check) like '%''images''%' as mentions_images
from pg_policies where (schemaname='public' and tablename in ('gallery_items','gallery_albums','admin_users'))
  or (schemaname='storage' and tablename in ('objects','buckets'));
select table_schema,table_name,grantee,privilege_type from information_schema.table_privileges
where grantee in ('PUBLIC','anon','authenticated') and
  ((table_schema='public' and table_name in ('gallery_items','gallery_albums','admin_users'))
   or (table_schema='storage' and table_name='objects'));
select p.oid::regprocedure,p.prorettype::regtype,p.prosecdef,
  has_function_privilege('anon',p.oid,'execute') as anon_execute,
  has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute,
  position('auth.uid()' in p.prosrc)>0 as uses_uid,
  position('admin_users' in p.prosrc)>0 as checks_membership,
  position('updated_at' in p.prosrc)>0 as touches_timestamp,md5(p.prosrc) as body_digest
from pg_proc p where p.pronamespace='public'::regnamespace and
  proname in ('is_admin','set_updated_at','gallery_check_publication','gallery_guard_member','save_gallery_album_members');
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id in ('images','covers');
select case when category in ('photo','drawing','misc','摄影','画画','绘画','杂项') then category
  else 'other' end as category_group,is_published,count(*) from public.gallery_items group by 1,2;
select case when btrim(image_url)='' then 'empty'
  when image_url like '%/storage/v1/object/public/images/gallery/%' then 'images/gallery'
  when image_url like '%/storage/v1/object/public/images/legacy/%' then 'images/legacy'
  when image_url like '%/storage/v1/object/public/%' then 'other public storage'
  when image_url ~* '^https?://' then 'other http' else 'relative or other' end as image_kind,
  case when coalesce(btrim(thumbnail_url),'')='' then 'empty'
       when thumbnail_url=image_url then 'same' else 'distinct' end as thumbnail_kind,
  count(*) from public.gallery_items group by 1,2;
-- Compare this completed statement's result before and immediately after migration.
select count(*) as total, count(*) filter (where is_published) as published,
  md5(string_agg(md5(jsonb_build_array(id,created_at,updated_at,publish_date,title,
    category,image_url,thumbnail_url,description,is_published,sort_order)::text),'' order by id)) as legacy_digest
from public.gallery_items;
commit;
