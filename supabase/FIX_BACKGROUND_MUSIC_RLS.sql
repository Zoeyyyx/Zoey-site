-- Fix background music table RLS
-- 在 Supabase Dashboard -> SQL Editor 中整段执行。
-- 用途：解决后台保存背景音乐时报：
-- new row violates row-level security policy

alter table public.background_music_tracks enable row level security;

drop policy if exists "Public can read published background music tracks" on public.background_music_tracks;
drop policy if exists "Admins can read all background music tracks" on public.background_music_tracks;
drop policy if exists "Admins can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Admins can update background music tracks" on public.background_music_tracks;
drop policy if exists "Admins can delete background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can read background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can update background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can delete background music tracks" on public.background_music_tracks;

create policy "Public can read published background music tracks"
on public.background_music_tracks
for select
to anon, authenticated
using (is_published = true);

create policy "Authenticated can read background music tracks"
on public.background_music_tracks
for select
to authenticated
using (true);

create policy "Authenticated can insert background music tracks"
on public.background_music_tracks
for insert
to authenticated
with check (true);

create policy "Authenticated can update background music tracks"
on public.background_music_tracks
for update
to authenticated
using (true)
with check (true);

create policy "Authenticated can delete background music tracks"
on public.background_music_tracks
for delete
to authenticated
using (true);

-- 检查是否生效：
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'background_music_tracks'
order by policyname;
