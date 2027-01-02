begin;
create schema if not exists share_private;
revoke all on schema share_private from public,anon,authenticated;
create table if not exists share_private.access_key (
 singleton boolean primary key default true check(singleton),
 digest text not null check(length(digest)=64)
);
create table if not exists public.article_shares (
 id uuid primary key default gen_random_uuid(),
 article_id uuid unique not null references public.posts(id) on delete cascade,
 nonce text not null, token_digest text unique not null check(length(token_digest)=64),
 title text not null, body_html text not null, assets jsonb not null,
 active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 expires_at timestamptz, revision uuid not null default gen_random_uuid()
);
alter table public.article_shares enable row level security;
revoke all on public.article_shares from public, anon, authenticated;

-- Refuse to repurpose an existing public bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('article-share-private','article-share-private',false,10485760,array['image/jpeg'])
on conflict(id) do nothing;
do $$begin
 if not exists(select from storage.buckets where id='article-share-private' and public=false)
 then raise exception 'expected private bucket'; end if;
end$$;

alter table share_private.access_key add column if not exists reader_id uuid references auth.users(id);
create or replace function public.share_image_visible(path text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from share_private.access_key where reader_id=auth.uid())
 and exists(select from public.article_shares where active and (expires_at is null or expires_at>now())
 and assets ? path)
$$;
revoke all on function public.share_image_visible(text) from public;
grant execute on function public.share_image_visible(text) to authenticated;
create index if not exists share_assets_idx on public.article_shares using gin(assets);

drop policy if exists share_private_anon on storage.objects;
create policy share_private_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'article-share-private') with check(bucket_id<>'article-share-private');
drop policy if exists share_private_bound on storage.objects;
create policy share_private_bound on storage.objects as restrictive for all to authenticated
 using(bucket_id<>'article-share-private' or public.is_admin() or public.share_image_visible(name))
 with check(bucket_id<>'article-share-private' or public.is_admin());
drop policy if exists share_private_read on storage.objects;
create policy share_private_read on storage.objects for select to authenticated
 using(bucket_id='article-share-private' and (public.is_admin() or public.share_image_visible(name)));
drop policy if exists share_private_insert on storage.objects;
create policy share_private_insert on storage.objects for insert to authenticated
 with check(bucket_id='article-share-private' and public.is_admin()
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/([0-9]|[1-3][0-9])[.]jpg$');
drop policy if exists share_private_remove on storage.objects;
create policy share_private_remove on storage.objects for delete to authenticated
 using(bucket_id='article-share-private' and public.is_admin());


-- The server credential alone authorizes only an exact live digest lookup.
create or replace function public.article_share_api(op text, credential text, args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s public.article_shares;
 p public.posts;
begin
 if not exists(select from share_private.access_key where digest=encode(sha256(convert_to(credential,'UTF8')),'hex'))
 then raise exception 'denied'; end if;
 if op='read' then
  select * into s from public.article_shares where token_digest=args->>'digest'
    and active and (expires_at is null or expires_at>now());
  if not found then return null; end if;
  return jsonb_build_object('title',s.title,'html',s.body_html,'assets',s.assets);
 end if;
 if not public.is_admin() then raise exception 'denied'; end if;
 select * into strict p from public.posts where id=(args->>'id')::uuid for update;
 select * into s from public.article_shares where article_id=p.id for update;
 if op='get' then
  return jsonb_build_object('revision',s.revision,'nonce',s.nonce,'digest',s.token_digest,'active',
   coalesce(s.active and (s.expires_at is null or s.expires_at>now()),false),
   'title',p.title,'body',p.content_html,'cover',p.cover_image_url,'version',p.updated_at);
 end if;
 if s.revision is distinct from (args->>'revision')::uuid or p.updated_at is distinct from (args->>'version')::timestamptz
 then raise exception 'stale'; end if;
 if op='revoke' then
  update public.article_shares set active=false,revision=gen_random_uuid(),updated_at=now()
   where article_id=p.id;
 elsif op='save' then
  if jsonb_typeof(args->'assets') is distinct from 'array' or jsonb_array_length(args->'assets')>40
   or exists (
     select from jsonb_array_elements_text(args->'assets') with ordinality a(key,n)
     where a.key is distinct from p.id::text||'/'||(args->>'batch')::uuid::text||'/'||(a.n-1)::text||'.jpg'
     or not exists(select from storage.objects o where o.bucket_id='article-share-private' and o.name=a.key)
   ) then raise exception 'invalid assets'; end if;
  insert into public.article_shares(article_id,nonce,token_digest,title,body_html,assets)
  values(p.id,args->>'nonce',args->>'digest',args->>'title',args->>'html',args->'assets')
  on conflict(article_id) do update set nonce=excluded.nonce,token_digest=excluded.token_digest,
   title=excluded.title,body_html=excluded.body_html,assets=excluded.assets,
   active=true,expires_at=case when article_shares.token_digest=excluded.token_digest then article_shares.expires_at end,
   updated_at=now(),revision=gen_random_uuid();
 else raise exception 'invalid'; end if;
 return coalesce(s.assets,'[]'::jsonb);
end $$;
revoke all on function public.article_share_api(text,text,jsonb) from public;
grant execute on function public.article_share_api(text,text,jsonb) to anon,authenticated;
commit;
