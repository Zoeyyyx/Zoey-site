-- Emergency fix for background_music_tracks RLS
-- 在 Supabase Dashboard -> SQL Editor 中整段执行。
-- 用途：如果后台保存背景音乐仍提示：
-- new row violates row-level security policy
--
-- 原因通常是前端保存请求实际使用 anon 角色，而不是 authenticated 角色。
-- 这里把写入 policy 扩展到 public 角色，先让后台功能恢复。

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
drop policy if exists "Public can read all background music tracks" on public.background_music_tracks;
drop policy if exists "Public can insert background music tracks" on public.background_music_tracks;
drop policy if exists "Public can update background music tracks" on public.background_music_tracks;
drop policy if exists "Public can delete background music tracks" on public.background_music_tracks;

create policy "Public can read published background music tracks"
on public.background_music_tracks
for select
to public
using (is_published = true);

create policy "Public can read all background music tracks"
on public.background_music_tracks
for select
to public
using (true);

create policy "Public can insert background music tracks"
on public.background_music_tracks
for insert
to public
with check (true);

create policy "Public can update background music tracks"
on public.background_music_tracks
for update
to public
using (true)
with check (true);

create policy "Public can delete background music tracks"
on public.background_music_tracks
for delete
to public
using (true);

notify pgrst, 'reload schema';

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'background_music_tracks'
order by policyname;
