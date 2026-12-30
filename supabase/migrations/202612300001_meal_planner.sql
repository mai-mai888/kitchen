-- Private per-user planner settings. Run once in Supabase SQL Editor.
create table if not exists public.meal_planner_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.meal_planner_settings enable row level security;
revoke all on public.meal_planner_settings from anon, authenticated;
grant select, insert, update, delete on public.meal_planner_settings to authenticated;
drop policy if exists "own planner settings" on public.meal_planner_settings;
create policy "own planner settings" on public.meal_planner_settings for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
