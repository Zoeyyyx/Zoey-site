begin;
set local lock_timeout = '5s';
alter table public.background_music_tracks enable row level security;

drop policy if exists "Authenticated can read background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can update background music tracks" on public.background_music_tracks;
drop policy if exists "Authenticated can delete background music tracks" on public.background_music_tracks;
drop policy if exists "Public can delete background music tracks" on public.background_music_tracks;
drop policy if exists "Public can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Public can read all background music tracks" on public.background_music_tracks;
drop policy if exists "Public can update background music tracks" on public.background_music_tracks;
drop policy if exists "Public can read published background music tracks" on public.background_music_tracks;

create policy "Public can read published background music tracks" on public.background_music_tracks
for select to anon, authenticated using (is_published is true);

drop policy if exists background_admin_manage on public.background_music_tracks;
create policy background_admin_manage on public.background_music_tracks
for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke insert, update, delete, truncate on public.background_music_tracks from public, anon;
revoke truncate on public.background_music_tracks from authenticated;
commit;
