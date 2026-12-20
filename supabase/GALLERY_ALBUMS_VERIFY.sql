-- First block: read-only, immediately after migration, before reopening writes.
begin read only;
set local timezone = 'UTC';
select count(*) filter (where album_id is not null or album_position is not null
    or creation_date is not null or essay is not null or medium is not null) as changed_members,
  (select count(*) from public.gallery_albums) as new_albums from public.gallery_items;
select count(*) as invalid_albums from public.gallery_albums a
left join public.gallery_items i on i.id=a.cover_item_id and i.album_id=a.id
where (a.cover_item_id is not null and i.id is null)
   or (a.is_published and (i.id is null or not i.is_published or
       coalesce(nullif(btrim(i.image_url),''),nullif(btrim(i.thumbnail_url),'')) is null));
-- Compare this completed statement's result before and immediately after migration.
select count(*) as total, count(*) filter (where is_published) as published,
  md5(string_agg(md5(jsonb_build_array(id,created_at,updated_at,publish_date,title,
    category,image_url,thumbnail_url,description,is_published,sort_order)::text),'' order by id)) as legacy_digest
from public.gallery_items;
commit;

-- LOCAL DISPOSABLE DATABASE ONLY. Simulate Auth with a random temporary membership.
-- Requires the repository schema + policies, Supabase roles/auth.uid(), and migration.
begin;
do $$
declare
  k text;
begin
  foreach k in array array['admin','visitor','a','b','first','hidden','legacy'] loop
    perform set_config('test_gallery.' || k,gen_random_uuid()::text,true);
  end loop;
  insert into public.admin_users(user_id,email)
    values (current_setting('test_gallery.admin')::uuid,current_setting('test_gallery.admin') || '@example.invalid');
  perform set_config('request.jwt.claim.sub',current_setting('test_gallery.admin'),true);
  perform set_config('request.jwt.claims',json_build_object('sub',current_setting('test_gallery.admin'))::text,true);
end $$;
set local role authenticated;
do $$
declare
  a uuid := current_setting('test_gallery.a');
  b uuid := current_setting('test_gallery.b');
  f uuid := current_setting('test_gallery.first');
  h uuid := current_setting('test_gallery.hidden');
  l uuid := current_setting('test_gallery.legacy');
begin
  if public.is_admin() is not true then raise exception 'Admin simulation failed'; end if;
  insert into public.gallery_albums(id,title,category,series_number)
    values (a,'Test','photo','01'),(b,'Draft','drawing',null);
  insert into public.gallery_items(id,title,image_url,is_published,sort_order) values
    (f,'Cover','fixture1.jpg',false,81),(h,'Hidden','fixture2.jpg',false,82),(l,'Old','fixture3.jpg',true,83);
  begin
    update public.gallery_albums set is_published=true where id=b;
    raise exception 'Empty publication accepted';
  exception when check_violation then null; end;
  begin
    perform public.save_gallery_album_members(a,array[l],array[l],l,false);
    raise exception 'Premature legacy move accepted';
  exception when invalid_parameter_value then null; end;
  perform public.save_gallery_album_members(a,array[f,h,l],array[f,l],f,true);
  perform public.save_gallery_album_members(a,array[l,h,f],array[f,l],f,true);
  if not exists(select from public.gallery_items where id=f and album_position=3 and sort_order=81)
     or not exists(select from public.gallery_albums where id=a and published_at is not null
        and cover_position_x=50 and series_number='01')
  then raise exception 'Order or publication failed'; end if;
  begin
    update public.gallery_albums set cover_item_id=f where id=b;
    raise exception 'Foreign cover accepted';
  exception when foreign_key_violation then null; end;
  begin
    update public.gallery_items set is_published=false where id=f;
    raise exception 'Hidden cover accepted';
  exception when check_violation then null; end;
  begin
    delete from public.gallery_items where id=f;
    raise exception 'Cover deletion accepted';
  exception when foreign_key_violation then null; end;
  update public.gallery_albums set cover_item_id=l where id=a;
  update public.gallery_items set album_id=null where id=f;
  if not exists(select from public.gallery_items where id=f and album_position is null
      and album_id is null and not is_published) then raise exception 'Detach failed'; end if;
  update public.gallery_items set is_published=true where id=f;
  update public.gallery_items set album_id=b,is_published=true where id=h;
  -- Keep a hidden member in the public album as well.
  insert into public.gallery_items(title,album_id,image_url) values ('Hidden',a,'fixture4.jpg');
end $$;

set local role anon;
do $$
begin
  if (select count(*) from public.gallery_albums where id in
      (current_setting('test_gallery.a')::uuid,current_setting('test_gallery.b')::uuid)) <> 1
    or (select count(*) from public.gallery_items where album_id=current_setting('test_gallery.a')::uuid) <> 1
    or exists(select from public.gallery_items where id=current_setting('test_gallery.hidden')::uuid)
    or not exists(select from public.gallery_items where id=current_setting('test_gallery.first')::uuid)
    or has_table_privilege('public.gallery_items','UPDATE')
    or has_function_privilege('public.save_gallery_album_members(uuid,uuid[],uuid[],uuid,boolean,boolean)','EXECUTE')
  then raise exception 'Anonymous access failed'; end if;
end $$;
reset role;
do $$
begin
  perform set_config('request.jwt.claim.sub',current_setting('test_gallery.visitor'),true);
  perform set_config('request.jwt.claims',json_build_object('sub',current_setting('test_gallery.visitor'))::text,true);
end $$;
set local role authenticated;
do $$
begin
  if public.is_admin() or exists(select from public.gallery_albums where id=current_setting('test_gallery.b')::uuid)
    or exists(select from public.gallery_items where id=current_setting('test_gallery.hidden')::uuid)
    or not exists(select from public.gallery_items where id=current_setting('test_gallery.legacy')::uuid)
  then raise exception 'Non-admin visibility failed'; end if;
  update public.gallery_albums set title='Unauthorized' where id=current_setting('test_gallery.a')::uuid;
  if found then raise exception 'Non-admin write accepted'; end if;
  begin
    perform public.save_gallery_album_members(current_setting('test_gallery.a')::uuid,'{}','{}',null,false);
    raise exception 'Non-admin RPC accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$
begin
  perform set_config('request.jwt.claim.sub',current_setting('test_gallery.admin'),true);
  perform set_config('request.jwt.claims',json_build_object('sub',current_setting('test_gallery.admin'))::text,true);
end $$;
set local role authenticated;
update public.gallery_albums set is_published=false where id=current_setting('test_gallery.a')::uuid;
set local role anon;
do $$
begin
  if exists(select from public.gallery_items where id=current_setting('test_gallery.legacy')::uuid)
    or exists(select from public.gallery_albums where id=current_setting('test_gallery.a')::uuid)
  then raise exception 'Withdrawal leaked'; end if;
end $$;
set local role authenticated;
delete from public.gallery_albums where id=current_setting('test_gallery.a')::uuid;
do $$
begin
  if not exists(select from public.gallery_items where id=current_setting('test_gallery.legacy')::uuid
    and album_id is null and album_position is null and not is_published and sort_order=83
    and image_url='fixture3.jpg') then raise exception 'Album deletion damaged work'; end if;
end $$;
-- An ongoing drawing album uses single-row writes for day-to-day changes.
do $$
declare
  drawing_album uuid := gen_random_uuid();
  first_five uuid[];
  sixth uuid := gen_random_uuid();
  empty_work uuid := gen_random_uuid();
  original_cover uuid;
  original_release timestamptz;
  original_members jsonb;
  stage integer;
begin
  insert into public.gallery_albums(id,title,category)
    values (drawing_album,'Ongoing drawings','drawing');

  with inserted as (
    insert into public.gallery_items(title,category,image_url,creation_date)
    select 'Drawing ' || n, '画画', 'drawing-' || n || '.jpg', date '2026-01-01' + n
    from generate_series(1,5) as g(n)
    returning id,creation_date
  )
  select array_agg(id order by creation_date desc) into first_five from inserted;
  original_cover := first_five[1];
  perform public.save_gallery_album_members(drawing_album,first_five,first_five,original_cover,true);
  select published_at into strict original_release from public.gallery_albums where id=drawing_album;
  select jsonb_agg(jsonb_build_array(id,album_position,is_published) order by id)
    into original_members from public.gallery_items where id=any(first_five);

  -- An old published placeholder stays independent and cannot become a public member or cover.
  insert into public.gallery_items(id,title,category,image_url,is_published)
    values (empty_work,'Legacy placeholder','摄影','',true);
  begin
    perform public.save_gallery_album_members(drawing_album,array_append(first_five,empty_work),
      array_append(first_five,empty_work),empty_work,true);
    raise exception 'Imageless legacy work was accepted as a public cover';
  exception when invalid_parameter_value then null; end;
  begin
    update public.gallery_items set album_id=drawing_album where id=empty_work;
    raise exception 'Imageless legacy work was accepted as a public member';
  exception when check_violation then null; end;

  insert into public.gallery_items(id,album_id,title,category,image_url,creation_date,description,essay,medium)
    values (sixth,drawing_album,'Drawing 6','drawing','drawing-6.jpg',date '2026-02-01',
      'Description', E'First paragraph.\n\nSecond paragraph.', 'Ink');

  for stage in 1..4 loop
    case stage
      when 2 then update public.gallery_items set is_published=true where id=sixth;
      when 3 then update public.gallery_items set is_published=false where id=sixth;
      when 4 then
        update public.gallery_items set is_published=true,album_position=6 where id=sixth;
        update public.gallery_items set album_id=null where id=sixth;
      else null;
    end case;

    execute 'set local role anon';
    if (select count(*) from public.gallery_items where album_id=drawing_album)
        <> (case when stage=2 then 6 else 5 end)
       or (exists (select from public.gallery_items where id=sixth)) is distinct from (stage=2)
       or not exists (select from public.gallery_items where id=empty_work and album_id is null)
       or not exists (select from public.gallery_albums where id=drawing_album
         and cover_item_id=original_cover and published_at=original_release)
       or (select jsonb_agg(jsonb_build_array(id,album_position,is_published) order by id)
           from public.gallery_items where id=any(first_five)) is distinct from original_members
    then raise exception 'Drawing album changed unexpectedly at stage %', stage; end if;
    if stage=2 and (select id from public.gallery_items where album_id=drawing_album
      order by album_position nulls last,creation_date desc nulls last,id limit 1) is distinct from sixth
    then raise exception 'New drawing did not sort first'; end if;
    execute 'set local role authenticated';
  end loop;

  if not exists (select from public.gallery_items where id=sixth
    and album_id is null and album_position is null and not is_published
    and creation_date=date '2026-02-01' and medium='Ink' and essay is not null)
  then raise exception 'Detached drawing lost metadata or retained publication'; end if;
  perform public.save_gallery_album_members(drawing_album,first_five,first_five,original_cover,true,true);
  if (select array_agg(id order by album_position) from public.gallery_items
      where album_id=drawing_album and album_position is not null) is distinct from first_five
  then raise exception 'Drawing manual order failed'; end if;
  perform public.save_gallery_album_members(drawing_album,first_five,first_five,original_cover,true,false);
  if exists(select from public.gallery_items where album_id=drawing_album and album_position is not null)
  then raise exception 'Drawing date order reset failed'; end if;
end $$;
set constraints all immediate;
rollback;
