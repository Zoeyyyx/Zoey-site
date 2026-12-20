-- Apply once, after GALLERY_ALBUMS_PRECHECK.sql and a verified backup.
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog, public;
lock table public.gallery_items in access exclusive mode;

do $$
begin
  if to_regclass('public.gallery_albums') is not null
     or exists (select from pg_attribute where attrelid = 'public.gallery_items'::regclass
                and not attisdropped and attname in ('album_id','album_position','creation_date','essay','medium'))
  then raise exception 'Album objects already exist. Reconcile schema before applying.'; end if;

  if exists (
    select from (values ('id','uuid'), ('title','text'), ('category','text'),
      ('image_url','text'), ('thumbnail_url','text'), ('description','text'),
      ('sort_order','integer'), ('is_published','boolean'),
      ('publish_date','timestamptz'), ('created_at','timestamptz'), ('updated_at','timestamptz')
    ) expected(col,typ)
    where not exists (
      select from pg_attribute a where a.attrelid = 'public.gallery_items'::regclass
        and not a.attisdropped and a.attname = expected.col
        and a.atttypid = expected.typ::regtype
        and (a.attnotnull or expected.col in ('thumbnail_url','sort_order'))
    )
  ) or not exists (select from pg_class where oid = 'public.gallery_items'::regclass
                   and relrowsecurity and relkind = 'r')
    or to_regprocedure('public.is_admin()') is null
    or to_regprocedure('public.set_updated_at()') is null
  then raise exception 'Unexpected gallery_items, RLS or helper functions. Inspect precheck.'; end if;

  if not has_function_privilege('authenticated','public.is_admin()','EXECUTE')
    or not exists (select from pg_proc where oid='public.is_admin()'::regprocedure
      and prorettype='boolean'::regtype and prosecdef)
    or not exists (select from pg_proc where oid='public.set_updated_at()'::regprocedure
      and prorettype='trigger'::regtype)
  then raise exception 'Incompatible administrator or timestamp helper'; end if;

  if exists (select from pg_policy where polrelid = 'public.gallery_items'::regclass
    and polname not in ('Public can read published gallery items','Admins can read all gallery items',
      'Admins can insert gallery items','Admins can update gallery items','Admins can delete gallery items'))
  then raise exception 'Unknown gallery_items policies. Review before replacing access rules.'; end if;
end $$;

create table public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  category text not null check (category in ('photo','drawing')),
  series_name text,
  series_number text,
  creation_date date,
  location text,
  description text,
  essay text,
  camera_model text,
  lens text,
  focal_length text,
  aperture text,
  shutter text,
  iso text,
  cover_item_id uuid,
  cover_position_x numeric not null default 50 check (cover_position_x between 0 and 100),
  cover_position_y numeric not null default 50 check (cover_position_y between 0 and 100),
  binding_color text not null default '#25436f' check (binding_color ~ '^#[0-9A-Fa-f]{6}$'),
  bookmark_color text not null default '#eab73c' check (bookmark_color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gallery_albums_public_cover check (not is_published or cover_item_id is not null)
);
create index gallery_albums_order_idx on public.gallery_albums (sort_order, id);
create trigger set_gallery_albums_updated_at before update on public.gallery_albums
for each row execute function public.set_updated_at();

alter table public.gallery_items
  add column album_id uuid,
  add column album_position integer,
  add column creation_date date,
  add column essay text,
  add column medium text,
  -- Preserve published legacy rows without images while requiring images for public album members.
  add constraint gallery_items_published_member_image_check check (
    album_id is null or not is_published
    or coalesce(nullif(btrim(image_url),''),nullif(btrim(thumbnail_url),'')) is not null
  ),
  add constraint gallery_items_album_fk foreign key (album_id) references public.gallery_albums(id)
    on delete set null,
  add constraint gallery_items_position_check check
    (album_position is null or (album_id is not null and album_position > 0)),
  add constraint gallery_items_album_position_key unique (album_id, album_position)
    deferrable initially immediate,
  add constraint gallery_items_album_member_key unique (album_id,id);

-- MATCH SIMPLE permits an empty draft. A non-null cover must be a member.
alter table public.gallery_albums add constraint gallery_albums_cover_fk
  foreign key (id,cover_item_id) references public.gallery_items(album_id,id)
  deferrable initially immediate;

-- Lock the cover and its album on both mutation paths. Conflicting edits may
-- abort with a deadlock; retry the whole transaction after refreshing the album.
create function public.gallery_check_publication() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if new.is_published then
    perform 1 from public.gallery_items
    where album_id = new.id and id = new.cover_item_id and is_published
      and coalesce(nullif(btrim(image_url),''),nullif(btrim(thumbnail_url),'')) is not null
    for update;
    if not found then raise exception 'Select a visible cover with an image in this album'
      using errcode = '23514'; end if;
    if tg_op = 'INSERT' or not old.is_published then
      new.published_at := now();
    end if;
  else
    new.published_at := null;
  end if;
  return new;
end $$;
create trigger gallery_check_publication before insert or update on public.gallery_albums
for each row execute function public.gallery_check_publication();

create function public.gallery_guard_member() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  parent public.gallery_albums%rowtype;
begin
  if old.album_id is not null and new.album_id is null then
    new.album_position := null;
    new.is_published := false;
  end if;
  if old.album_id is not null and
    (not new.is_published or coalesce(nullif(btrim(new.image_url),''),nullif(btrim(new.thumbnail_url),'')) is null)
  then
    select * into parent from public.gallery_albums where id = old.album_id for update;
    if parent.is_published and parent.cover_item_id = old.id then
      raise exception 'Replace the cover or withdraw the album first' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger gallery_guard_member before update on public.gallery_items
for each row execute function public.gallery_guard_member();

-- Full ordered membership, explicit visible subset, and final state in one call.
-- Omitted existing members are rejected. Detach explicitly after replacing a cover.
create function public.save_gallery_album_members(
  p_album_id uuid, p_order uuid[], p_visible uuid[], p_cover uuid, p_publish boolean,
  p_manual_order boolean default null
) returns void language plpgsql security invoker set search_path = pg_catalog as $$
declare
  member_count integer;
  previous_release timestamptz;
  is_photo boolean;
  assign_positions boolean;
begin
  if public.is_admin() is not true then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  select published_at, category = 'photo' into previous_release, is_photo from public.gallery_albums where id = p_album_id for update;
  if not found then raise exception 'Unknown album'; end if;
  if p_order is null or p_visible is null or p_publish is null
     or cardinality(p_order) <> (select count(distinct x) from unnest(p_order) x)
     or not (p_visible <@ p_order)
     or (p_cover is not null and not (p_cover = any(p_order)))
     or (p_publish and (p_cover is null or not (p_cover = any(p_visible))))
  then raise exception 'Invalid order, selection or cover' using errcode = '22023'; end if;

  perform 1 from public.gallery_items where id = any(p_order) or album_id = p_album_id
    order by id for update;
  get diagnostics member_count = row_count;
  if member_count <> cardinality(p_order) or exists (
    select from public.gallery_items where
      (album_id = p_album_id and not (id = any(p_order)))
      or (id = any(p_order) and album_id is not null and album_id <> p_album_id)
      or (album_id is null and id = any(p_order) and is_published
          and (not p_publish or not (id = any(p_visible))))
      or (id = any(p_visible) and coalesce(nullif(btrim(image_url),''),nullif(btrim(thumbnail_url),'')) is null)
  ) then raise exception 'Refresh membership, check images and publish public legacy works atomically'
    using errcode = '22023'; end if;

  -- Photos use the supplied order. Drawings keep their existing positions
  -- unless explicitly reordered (true) or reset to date order (false).
  assign_positions := is_photo or p_manual_order is true;

  -- Intermediate draft is invisible outside this transaction.
  update public.gallery_albums set is_published = false, cover_item_id = null where id = p_album_id;
  update public.gallery_items i set album_id = p_album_id, album_position = case
      when assign_positions then m.pos::integer
      when p_manual_order is false then null
      else i.album_position end,
    is_published = i.id = any(p_visible)
  from unnest(p_order) with ordinality m(item_id,pos) where i.id = m.item_id;
  update public.gallery_albums set cover_item_id = p_cover, is_published = p_publish
    where id = p_album_id;
  if previous_release is not null and p_publish then
    update public.gallery_albums set published_at = previous_release where id = p_album_id;
  end if;
end $$;

alter table public.gallery_albums enable row level security;
drop policy "Public can read published gallery items" on public.gallery_items;
drop policy "Admins can read all gallery items" on public.gallery_items;
drop policy "Admins can insert gallery items" on public.gallery_items;
drop policy "Admins can update gallery items" on public.gallery_items;
drop policy "Admins can delete gallery items" on public.gallery_items;

create policy gallery_albums_read on public.gallery_albums for select to anon, authenticated
  using (is_published);
create policy gallery_albums_admin on public.gallery_albums for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy gallery_items_read on public.gallery_items for select to anon, authenticated
  using (is_published and (album_id is null or exists (
    select from public.gallery_albums a where a.id = gallery_items.album_id and a.is_published
  )));
create policy gallery_items_admin on public.gallery_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.gallery_items, public.gallery_albums from public, anon, authenticated;
grant select on public.gallery_items, public.gallery_albums to anon, authenticated;
grant insert, update, delete on public.gallery_items, public.gallery_albums to authenticated;
revoke execute on function public.gallery_check_publication(), public.gallery_guard_member(),
  public.save_gallery_album_members(uuid,uuid[],uuid[],uuid,boolean,boolean) from public, anon, authenticated;
grant execute on function public.save_gallery_album_members(uuid,uuid[],uuid[],uuid,boolean,boolean) to authenticated;
commit;
