-- Run once in Supabase SQL Editor.
create or replace function public.is_media_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid()
    and lower(email) = 'sysadmin@interndia.local' and email_confirmed_at is not null);
$$;
revoke all on function public.is_media_admin() from public;
grant execute on function public.is_media_admin() to authenticated;

create table if not exists public.media_library (
  id uuid primary key,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  storage_path text not null unique,
  original_filename text not null check (length(original_filename) between 1 and 200),
  caption text not null default '' check (length(caption) <= 500),
  uploader_name text not null default '',
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  created_at timestamptz not null default now(),
  check (storage_path = uploaded_by::text || '/' || id::text ||
    case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end)
);
create index if not exists media_library_created_idx on public.media_library(created_at desc, id desc);
create or replace function public.set_media_uploader()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select coalesce(nullif(trim(raw_user_meta_data->>'full_name'), ''), email, 'Intern')
  into new.uploader_name from auth.users where id = new.uploaded_by;
  return new;
end;
$$;
revoke all on function public.set_media_uploader() from public;
drop trigger if exists media_uploader on public.media_library;
create trigger media_uploader before insert on public.media_library
for each row execute function public.set_media_uploader();

alter table public.media_library enable row level security;
grant usage on schema public to authenticated;
revoke all on public.media_library from anon, authenticated;
grant select, insert, delete on public.media_library to authenticated;
grant update(caption) on public.media_library to authenticated;
drop policy if exists media_read on public.media_library;
create policy media_read on public.media_library for select to authenticated using (true);
drop policy if exists media_insert on public.media_library;
create policy media_insert on public.media_library for insert to authenticated with check (uploaded_by = auth.uid());
drop policy if exists media_edit on public.media_library;
create policy media_edit on public.media_library for update to authenticated
using (uploaded_by = auth.uid() or public.is_media_admin())
with check (uploaded_by = auth.uid() or public.is_media_admin());
drop policy if exists media_delete on public.media_library;
create policy media_delete on public.media_library for delete to authenticated
using (uploaded_by = auth.uid() or public.is_media_admin());

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('media-library', 'media-library', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public = false, file_size_limit = 10485760,
allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists media_files_read on storage.objects;
create policy media_files_read on storage.objects for select to authenticated
using (bucket_id = 'media-library');
drop policy if exists media_files_insert on storage.objects;
create policy media_files_insert on storage.objects for insert to authenticated
with check (bucket_id = 'media-library' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists media_files_delete on storage.objects;
create policy media_files_delete on storage.objects for delete to authenticated
using (bucket_id = 'media-library' and
  ((storage.foldername(name))[1] = auth.uid()::text or public.is_media_admin()));
