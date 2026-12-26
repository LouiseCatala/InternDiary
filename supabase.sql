create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  activities text not null check (length(trim(activities)) > 0),
  hours numeric(5,2) not null check (hours >= 0 and hours <= 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);
create index if not exists entries_user_date_idx on public.entries (user_id, entry_date desc);
alter table public.entries enable row level security;
grant usage on schema public to authenticated, service_role;
grant select on public.entries to service_role;
grant select, insert, update, delete on public.entries to authenticated;
drop policy if exists "Users can read own entries" on public.entries;
drop policy if exists "Users can create own entries" on public.entries;
drop policy if exists "Users can update own entries" on public.entries;
drop policy if exists "Users can delete own entries" on public.entries;
create policy "Users can read own entries" on public.entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own entries" on public.entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own entries" on public.entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own entries" on public.entries for delete to authenticated using ((select auth.uid()) = user_id);

