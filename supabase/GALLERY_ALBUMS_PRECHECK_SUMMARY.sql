-- Supabase SQL Editor: run the complete script and export the single result grid.
-- PASS confirms only the stated check. UNKNOWN marks inventory requiring review.
-- No row-level data, URL values, function bodies, or policy string literals are returned.
begin read only;
set local timezone = 'UTC';
set local search_path = pg_catalog, public;

with
database_info as (
  select current_setting('server_version') as postgres_version,
    to_regclass('public.gallery_items') as items, to_regclass('public.gallery_albums') as albums
),
column_inventory as (
  select table_name,column_name,data_type,is_nullable,
    case when column_default is null then 'none'
         when column_default in ('true','false','gen_random_uuid()','now()') then column_default
         else 'present' end as default_kind
  from information_schema.columns where table_schema='public'
    and table_name in ('gallery_items','gallery_albums','admin_users') order by table_name,ordinal_position
),
constraint_inventory as (
  select conrelid::regclass as relation_name,conname,contype,convalidated,condeferrable,
    regexp_replace(pg_get_constraintdef(oid), $re$'([^']|'')*'$re$, '?','g') as definition from pg_constraint
  where conrelid in (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'))
),
index_inventory as (
  select tablename,indexname,regexp_replace(indexdef, $re$'([^']|'')*'$re$, '?','g') as indexdef from pg_indexes where schemaname='public'
    and tablename in ('gallery_items','gallery_albums')
),
trigger_inventory as (
  select tgrelid::regclass,tgname,tgenabled,tgfoid::regprocedure
  from pg_trigger where not tgisinternal and tgrelid in
    (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'))
),
rls_inventory as (
  select oid::regclass,relrowsecurity,relforcerowsecurity from pg_class
  where oid in (to_regclass('public.gallery_items'),to_regclass('public.gallery_albums'),
    to_regclass('public.admin_users'),to_regclass('storage.objects'))
),
policy_inventory as (
  select schemaname,tablename,policyname,permissive,roles,cmd,
    regexp_replace(qual, $re$'([^']|'')*'$re$, '?','g') as using_rule,
    regexp_replace(with_check, $re$'([^']|'')*'$re$, '?','g') as check_rule,
    concat(qual,with_check) like '%''images''%' as mentions_images
  from pg_policies where (schemaname='public' and tablename in ('gallery_items','gallery_albums','admin_users'))
    or (schemaname='storage' and tablename in ('objects','buckets'))
),
grant_inventory as (
  select table_schema,table_name,grantee,privilege_type from information_schema.table_privileges
  where grantee in ('PUBLIC','anon','authenticated') and
    ((table_schema='public' and table_name in ('gallery_items','gallery_albums','admin_users'))
     or (table_schema='storage' and table_name='objects'))
),
function_inventory as (
  select p.oid::regprocedure as signature,p.prorettype::regtype as return_type,p.prosecdef,
    has_function_privilege('anon',p.oid,'execute') as anon_execute,
    has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute,
    position('auth.uid()' in p.prosrc)>0 as uses_uid,
    position('admin_users' in p.prosrc)>0 as checks_membership,
    position('updated_at' in p.prosrc)>0 as touches_timestamp,md5(p.prosrc) as body_digest
  from pg_proc p where p.pronamespace='public'::regnamespace and
    proname in ('is_admin','set_updated_at','gallery_check_publication','gallery_guard_member','save_gallery_album_members')
),
bucket_inventory as (
  select id,public,file_size_limit,allowed_mime_types from storage.buckets where id in ('images','covers')
),
category_inventory as (
  select case when category in ('photo','drawing','misc','摄影','画画','绘画','杂项') then category
    else 'other' end as category_group,is_published,count(*) from public.gallery_items group by 1,2 order by 1,2
),
image_inventory as (
  select case when btrim(image_url)='' then 'empty'
    when image_url like '%/storage/v1/object/public/images/gallery/%' then 'images/gallery'
    when image_url like '%/storage/v1/object/public/images/legacy/%' then 'images/legacy'
    when image_url like '%/storage/v1/object/public/%' then 'other public storage'
    when image_url ~* '^https?://' then 'other http' else 'relative or other' end as image_kind,
    case when coalesce(btrim(thumbnail_url),'')='' then 'empty'
         when thumbnail_url=image_url then 'same' else 'distinct' end as thumbnail_kind,
    count(*) from public.gallery_items group by 1,2 order by 1,2
),
legacy as (
  select count(*) as total, count(*) filter (where is_published) as published,
    md5(string_agg(md5(jsonb_build_array(id,created_at,updated_at,publish_date,title,
      category,image_url,thumbnail_url,description,is_published,sort_order)::text),'' order by id)) as legacy_digest
  from public.gallery_items
),
expected_columns (column_name, type_name, requires_not_null) as (
  values ('id','uuid',true), ('title','text',true), ('category','text',true),
    ('image_url','text',true), ('thumbnail_url','text',false), ('description','text',true),
    ('sort_order','integer',false), ('is_published','boolean',true),
    ('publish_date','timestamptz',true), ('created_at','timestamptz',true),
    ('updated_at','timestamptz',true)
),
item_columns as (
  select attname, atttypid, attnotnull
  from pg_attribute
  where attrelid = to_regclass('public.gallery_items') and attnum > 0 and not attisdropped
),
helpers (signature, return_type, must_be_definer, needs_authenticated_execute) as (
  values ('public.is_admin()', 'boolean', true, true),
    ('public.set_updated_at()', 'trigger', false, false)
),
expected_policies (policy_name, command, roles, using_rule, check_rule) as (
  values
    ('Public can read published gallery items','SELECT',array['anon','authenticated']::name[],'is_published=true',null::text),
    ('Admins can read all gallery items','SELECT',array['authenticated']::name[],'is_admin()',null),
    ('Admins can insert gallery items','INSERT',array['authenticated']::name[],null,'is_admin()'),
    ('Admins can update gallery items','UPDATE',array['authenticated']::name[],'is_admin()','is_admin()'),
    ('Admins can delete gallery items','DELETE',array['authenticated']::name[],'is_admin()',null)
),
actual_policies as (
  select policyname, cmd, roles, permissive,
    -- Ignore display parentheses around the whole expression and public qualification of is_admin.
    case when regexp_replace(qual, '\s', '', 'g') in ('(is_published=true)','is_published=true')
      then 'is_published=true'
      else regexp_replace(regexp_replace(qual, '\s', '', 'g'), '^public\.is_admin\(\)$', 'is_admin()') end as using_rule,
    regexp_replace(regexp_replace(with_check, '\s', '', 'g'),
      '^public\.is_admin\(\)$', 'is_admin()') as check_rule
  from pg_policies
  where schemaname = 'public' and tablename = 'gallery_items'
),
checks (section_order, category, check_item, actual_result, expected_result, status) as (
  select 1, '迁移前置', '作品表与 RLS',
    jsonb_build_object('kind',c.relkind,'rls',c.relrowsecurity),
    '{"kind":"r","rls":true}'::jsonb,
    case when c.relkind = 'r' and c.relrowsecurity then 'PASS' else 'FAIL' end
  from (select to_regclass('public.gallery_items') as rel) target
  left join pg_class c on c.oid = target.rel

  union all
  select 1, '迁移前置', '画册表及新增作品字段尚未创建',
    jsonb_build_object('album_relation_exists',to_regclass('public.gallery_albums') is not null,
      'album_columns',coalesce(jsonb_agg(attname order by attname),'[]'::jsonb)),
    '{"album_relation_exists":false,"album_columns":[]}'::jsonb,
    case when to_regclass('public.gallery_albums') is null and count(*) = 0 then 'PASS' else 'FAIL' end
  from item_columns where attname in ('album_id','album_position','creation_date','essay','medium')

  union all
  select 1, '迁移前置', 'gallery_items.' || e.column_name,
    jsonb_build_object('present',a.attname is not null,'type',format_type(a.atttypid,null),'not_null',a.attnotnull),
    jsonb_build_object('present',true,'type',format_type(e.type_name::regtype,null),
      'not_null',case when e.requires_not_null then 'required' else 'either' end),
    case when a.atttypid = e.type_name::regtype and (a.attnotnull or not e.requires_not_null)
      then 'PASS' else 'FAIL' end
  from expected_columns e left join item_columns a on a.attname = e.column_name

  union all
  select 1, '迁移前置', h.signature,
    jsonb_build_object('present',p.oid is not null,'return_type',p.prorettype::regtype,
      'security_definer',p.prosecdef,'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE')),
    jsonb_build_object('present',true,'return_type',h.return_type,
      'security_definer',case when h.must_be_definer then 'required' else 'either' end,
      'authenticated_execute',case when h.needs_authenticated_execute then 'required' else 'either' end),
    case when p.prorettype = h.return_type::regtype
      and (p.prosecdef or not h.must_be_definer)
      and (has_function_privilege('authenticated',p.oid,'EXECUTE') or not h.needs_authenticated_execute)
      then 'PASS' else 'FAIL' end
  from helpers h left join pg_proc p on p.oid = to_regprocedure(h.signature)

  union all
  select 2, '视觉 RLS', e.policy_name,
    jsonb_build_object('present',a.policyname is not null,'command',a.cmd,'roles',a.roles,
      'mode',a.permissive,'using_matches',a.policyname is not null and a.using_rule is not distinct from e.using_rule,
      'with_check_matches',a.policyname is not null and a.check_rule is not distinct from e.check_rule),
    jsonb_build_object('present',true,'command',e.command,'roles',e.roles,'mode','PERMISSIVE',
      'using',e.using_rule,'with_check',e.check_rule),
    case when a.cmd = e.command and a.roles @> e.roles and e.roles @> a.roles
      and a.permissive = 'PERMISSIVE'
      and a.using_rule is not distinct from e.using_rule
      and a.check_rule is not distinct from e.check_rule then 'PASS' else 'FAIL' end
  from expected_policies e left join actual_policies a on a.policyname = e.policy_name

  union all
  select 2, '视觉 RLS', '额外作品策略',
    jsonb_build_object('count',count(*),'policy_names',coalesce(jsonb_agg(a.policyname order by a.policyname),'[]'::jsonb)),
    '{"count":0,"policy_names":[]}'::jsonb,
    case when count(*) = 0 then 'PASS' else 'FAIL' end
  from actual_policies a left join expected_policies e on e.policy_name = a.policyname
  where e.policy_name is null

  union all
  select 3, '历史数据', '迁移前基线摘要',to_jsonb(l),
    '{"total":11,"published":11,"legacy_digest":"43cf00b0d320bdc2ae6fe24dad5bc588"}'::jsonb,
    case when l.total = 11 and l.published = 11 and l.legacy_digest = '43cf00b0d320bdc2ae6fe24dad5bc588'
      then 'PASS' else 'WARN' end
  from legacy l

  union all
  select 4, '数据库', 'PostgreSQL 版本与表', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('用于记录环境'::text), 'UNKNOWN'
  from database_info x

  union all
  select 4, '结构', '字段与默认值', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('迁移所需字段由独立检查逐项判断'::text), 'UNKNOWN'
  from column_inventory x

  union all
  select 4, '结构', '约束', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对现有约束和验证状态'::text), 'UNKNOWN'
  from constraint_inventory x

  union all
  select 4, '结构', '索引', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对现有索引'::text), 'UNKNOWN'
  from index_inventory x

  union all
  select 4, '结构', '触发器', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对现有触发器及启用状态'::text), 'UNKNOWN'
  from trigger_inventory x

  union all
  select 4, '权限', 'RLS 开关', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对其他相关表及 FORCE RLS'::text), 'UNKNOWN'
  from rls_inventory x

  union all
  select 4, '权限', '相关表及 Storage 策略', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对，视觉作品策略另行逐条比较'::text), 'UNKNOWN'
  from policy_inventory x

  union all
  select 4, '权限', '表级授权', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对角色授权及继承'::text), 'UNKNOWN'
  from grant_inventory x

  union all
  select 4, '权限', '相关函数元数据', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('函数体行为需单独核对'::text), 'UNKNOWN'
  from function_inventory x

  union all
  select 4, '存储', '图片桶配置', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('人工核对公开状态、大小限制及 MIME 类型'::text), 'UNKNOWN'
  from bucket_inventory x

  union all
  select 4, '历史数据', '作品分类分布', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('汇总分布，供迁移前后比对'::text), 'UNKNOWN'
  from category_inventory x

  union all
  select 4, '历史数据', '图片地址与缩略图分布', coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)),'[]'::jsonb),
    to_jsonb('汇总分布，供迁移前后比对'::text), 'UNKNOWN'
  from image_inventory x
)
select category, check_item, actual_result, expected_result, status
from checks
order by section_order, category, check_item;

commit;
