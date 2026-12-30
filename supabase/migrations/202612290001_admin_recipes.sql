-- Soft Pink Kitchen: admin-managed recipes, categories, and public recipe photos.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'USER' check (role in ('USER', 'ADMIN')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'ADMIN'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.create_user_profile()
returns trigger language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role) values (new.id, 'USER') on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.create_user_profile();
insert into public.profiles (id, role) select id, 'USER' from auth.users on conflict (id) do nothing;

create table if not exists public.recipe_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  image_path text,
  category_id uuid references public.recipe_categories(id) on delete set null,
  minutes integer not null check (minutes between 1 and 1440),
  servings integer not null check (servings between 1 and 100),
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array'),
  origin text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

alter table public.profiles enable row level security;
alter table public.recipe_categories enable row level security;
alter table public.recipes enable row level security;
alter table public.user_favorites enable row level security;

-- Clients cannot promote themselves: profile updates/inserts are never granted.
revoke all on public.profiles from anon, authenticated;
grant select (id, role, created_at) on public.profiles to authenticated;
create policy "users read own profile; admins read all" on public.profiles
for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.recipe_categories from anon, authenticated;
grant select on public.recipe_categories to anon, authenticated;
grant insert, update, delete on public.recipe_categories to authenticated;
create policy "categories are public" on public.recipe_categories for select to anon, authenticated using (true);
create policy "admins manage categories" on public.recipe_categories for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.recipes from anon, authenticated;
grant select on public.recipes to anon, authenticated;
grant insert, update, delete on public.recipes to authenticated;
create policy "recipes are public" on public.recipes for select to anon, authenticated using (true);
create policy "admins manage recipes" on public.recipes for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.user_favorites from anon, authenticated;
grant select, insert, delete on public.user_favorites to authenticated;
create policy "users read own favorites" on public.user_favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "users add own favorites" on public.user_favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users remove own favorites" on public.user_favorites for delete to authenticated using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-photos', 'recipe-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy "recipe photos are public" on storage.objects for select to anon, authenticated using (bucket_id = 'recipe-photos');
create policy "admins upload recipe photos" on storage.objects for insert to authenticated with check (bucket_id = 'recipe-photos' and (select public.is_admin()));
create policy "admins update recipe photos" on storage.objects for update to authenticated using (bucket_id = 'recipe-photos' and (select public.is_admin())) with check (bucket_id = 'recipe-photos' and (select public.is_admin()));
create policy "admins delete recipe photos" on storage.objects for delete to authenticated using (bucket_id = 'recipe-photos' and (select public.is_admin()));

-- Bootstrap the first ADMIN only from the Supabase SQL Editor as the project owner.
-- Replace the email, then run this statement once. Do not expose service-role credentials.
-- update public.profiles p set role = 'ADMIN'
-- from auth.users u where p.id = u.id and lower(u.email) = lower('OWNER_EMAIL_HERE');
