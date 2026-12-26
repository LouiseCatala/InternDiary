-- Run in the Supabase SQL Editor to enable server-side admin and leaderboard reads.
grant usage on schema public to service_role;
grant select on public.entries to service_role;
