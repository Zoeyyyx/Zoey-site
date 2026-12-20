-- Supabase RLS debug helpers
-- 在 Supabase Dashboard -> SQL Editor 中执行，用来检查后台权限是否真的部署成功。

select user_id, email, created_at
from public.admin_users
order by created_at desc;

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like 'Admins can % managed media'
order by policyname;

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'background_music_tracks'
order by policyname;

select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'audio';
