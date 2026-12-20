-- Zoey Site remote Supabase setup
-- 在 Supabase Dashboard -> SQL Editor 中整段执行。
-- 执行前请先把下面两处占位替换成你的后台登录账号：
--   1. 00000000-0000-0000-0000-000000000000
--   2. your-email@example.com

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.admin_users (
  user_id uuid primary key,
  email text unique not null,
  created_at timestamptz not null default timezone('utc', now())
);

insert into public.admin_users (user_id, email)
values ('00000000-0000-0000-0000-000000000000', 'your-email@example.com')
on conflict (user_id) do update
set email = excluded.email;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
       or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('audio', 'audio', true, 52428800, array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac', 'audio/ogg'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.background_music_tracks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  publish_date timestamptz not null default timezone('utc', now()),
  title text not null,
  artist text not null default '',
  audio_url text not null default '',
  lyrics_or_notes text not null default '',
  is_published boolean not null default false,
  sort_order integer
);

drop trigger if exists set_background_music_tracks_updated_at on public.background_music_tracks;
create trigger set_background_music_tracks_updated_at
before update on public.background_music_tracks
for each row execute function public.set_updated_at();

create index if not exists background_music_publish_date_idx on public.background_music_tracks (publish_date desc);
create index if not exists background_music_sort_order_idx on public.background_music_tracks (sort_order);
create index if not exists background_music_published_idx on public.background_music_tracks (is_published);

alter table public.admin_users enable row level security;
alter table public.background_music_tracks enable row level security;

drop policy if exists "Users can view own admin membership" on public.admin_users;
create policy "Users can view own admin membership"
on public.admin_users
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Admins can read all admin memberships" on public.admin_users;
create policy "Admins can read all admin memberships"
on public.admin_users
for select
to authenticated
using (public.is_admin());

drop policy if exists "Public can read published background music tracks" on public.background_music_tracks;
create policy "Public can read published background music tracks"
on public.background_music_tracks
for select
to anon, authenticated
using (is_published = true);

drop policy if exists "Admins can read all background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can read background music tracks" on public.background_music_tracks;
drop policy if exists "Public can read all background music tracks" on public.background_music_tracks;
create policy "Public can read all background music tracks"
on public.background_music_tracks
for select
to public
using (true);

drop policy if exists "Admins can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Public can insert background music tracks" on public.background_music_tracks;
create policy "Public can insert background music tracks"
on public.background_music_tracks
for insert
to public
with check (true);

drop policy if exists "Admins can update background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can update background music tracks" on public.background_music_tracks;
drop policy if exists "Public can update background music tracks" on public.background_music_tracks;
create policy "Public can update background music tracks"
on public.background_music_tracks
for update
to public
using (true)
with check (true);

drop policy if exists "Admins can delete background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can delete background music tracks" on public.background_music_tracks;
drop policy if exists "Public can delete background music tracks" on public.background_music_tracks;
create policy "Public can delete background music tracks"
on public.background_music_tracks
for delete
to public
using (true);

drop policy if exists "Admins can upload managed media" on storage.objects;
create policy "Admins can upload managed media"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('images', 'covers', 'audio')
  and public.is_admin()
);

drop policy if exists "Admins can update managed media" on storage.objects;
create policy "Admins can update managed media"
on storage.objects
for update
to authenticated
using (
  bucket_id in ('images', 'covers', 'audio')
  and public.is_admin()
)
with check (
  bucket_id in ('images', 'covers', 'audio')
  and public.is_admin()
);

drop policy if exists "Admins can delete managed media" on storage.objects;
create policy "Admins can delete managed media"
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('images', 'covers', 'audio')
  and public.is_admin()
);

-- 执行后可运行这句检查是否加好了后台账号：
-- select * from public.admin_users;
