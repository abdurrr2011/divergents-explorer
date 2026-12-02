-- Divergents Explorer: accounts, saved lists and admin-managed catalogue records.
-- Run once in Supabase → SQL Editor. Safe to re-run (idempotent where possible).
-- Data kept about students is minimal: email (in Supabase Auth), optional display name and grade,
-- and the IDs of saved/compared admission routes.

-- 1. Profiles --------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 60),
  grade smallint check (grade is null or grade between 7 and 11),
  role text not null default 'student' check (role in ('student', 'admin')),
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Saved and compared routes ------------------------------------------------------------
create table if not exists public.shortlists (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  route_id text not null check (char_length(route_id) between 1 and 120),
  kind text not null default 'saved' check (kind in ('saved', 'compare')),
  created_at timestamptz not null default now(),
  primary key (user_id, route_id, kind)
);

-- 3. Admin-managed catalogue records (published ones are merged over catalogue.json) -------
create table if not exists public.catalogue_records (
  kind text not null check (kind in ('bundle')),
  id text not null check (char_length(id) between 1 and 120),
  data jsonb not null,
  published boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

-- Helper checks (security definer so policies can read roles without recursion) ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and not blocked);
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not blocked);
$$;

-- New sign-ups get a student profile automatically ----------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare g text := new.raw_user_meta_data ->> 'grade';
begin
  insert into public.profiles (id, display_name, grade)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), ''),
    case when g ~ '^(7|8|9|10|11)$' then g::smallint else null end
  );
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students cannot promote or unblock themselves ---------------------------------------------
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null in the SQL editor / service role, which is how the first admin is set.
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.blocked := old.blocked;
  end if;
  if new.id = auth.uid() and old.role = 'admin' and (new.role <> 'admin' or new.blocked) then
    raise exception 'Admins cannot remove their own access';
  end if;
  new.created_at := old.created_at;
  return new;
end;
$$;
drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Row-level security ------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.shortlists enable row level security;
alter table public.catalogue_records enable row level security;

drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: admin delete" on public.profiles;
create policy "profiles: admin delete" on public.profiles for delete using (public.is_admin());

drop policy if exists "shortlists: read own" on public.shortlists;
create policy "shortlists: read own" on public.shortlists for select
  using (user_id = auth.uid() and public.is_active_user());
drop policy if exists "shortlists: add own" on public.shortlists;
create policy "shortlists: add own" on public.shortlists for insert
  with check (user_id = auth.uid() and public.is_active_user());
drop policy if exists "shortlists: remove own" on public.shortlists;
create policy "shortlists: remove own" on public.shortlists for delete
  using (user_id = auth.uid() and public.is_active_user());

drop policy if exists "catalogue: read published or admin" on public.catalogue_records;
create policy "catalogue: read published or admin" on public.catalogue_records for select
  using (published or public.is_admin());
drop policy if exists "catalogue: admin insert" on public.catalogue_records;
create policy "catalogue: admin insert" on public.catalogue_records for insert with check (public.is_admin());
drop policy if exists "catalogue: admin update" on public.catalogue_records;
create policy "catalogue: admin update" on public.catalogue_records for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "catalogue: admin delete" on public.catalogue_records;
create policy "catalogue: admin delete" on public.catalogue_records for delete using (public.is_admin());

-- Admin-only reads ----------------------------------------------------------------------------
create or replace function public.admin_users()
returns table (id uuid, email text, display_name text, grade smallint, role text, blocked boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
    select p.id, u.email::text, p.display_name, p.grade, p.role, p.blocked, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'signups_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days'),
    'students_by_grade', (select coalesce(jsonb_object_agg(coalesce(grade::text, 'unknown'), n), '{}'::jsonb)
                            from (select grade, count(*) as n from public.profiles group by grade) g),
    'saved', (select coalesce(jsonb_agg(jsonb_build_object('route_id', route_id, 'count', n) order by n desc), '[]'::jsonb)
                from (select route_id, count(*) as n from public.shortlists where kind = 'saved'
                      group by route_id order by n desc limit 20) s)
  );
end;
$$;

revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_stats() to authenticated;

-- 4. Make the first administrator (run separately after that person has signed up):
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'admin@example.com');
