-- FixLanka Tools: User Email Verification Sync Migration
-- Run this in the Supabase SQL Editor after 003_tracking_accounts_admin.sql.

-- 1. Add email verification tracking columns to public.user_profiles
alter table public.user_profiles
  add column if not exists email_verified boolean not null default false,
  add column if not exists email_verified_at timestamptz;

create index if not exists user_profiles_email_verified_idx
  on public.user_profiles (email_verified);

-- 2. Backfill existing user_profiles from auth.users.email_confirmed_at
update public.user_profiles as p
set
  email_verified = (u.email_confirmed_at is not null),
  email_verified_at = u.email_confirmed_at
from auth.users as u
where p.id = u.id;

-- 3. Keep email_verified synced on initial sign-up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (
    id,
    email,
    display_name,
    email_verified,
    email_verified_at
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      split_part(coalesce(new.email, 'user'), '@', 1)
    ),
    (new.email_confirmed_at is not null),
    new.email_confirmed_at
  )
  on conflict (id) do update
    set email = excluded.email,
        email_verified = (new.email_confirmed_at is not null),
        email_verified_at = coalesce(new.email_confirmed_at, public.user_profiles.email_verified_at),
        last_seen_at = now();
  return new;
end;
$$;

-- 4. Automatically update user_profiles when a user confirms their email via OTP or link
create or replace function public.handle_auth_user_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.email_confirmed_at is distinct from old.email_confirmed_at)
     or (new.email is distinct from old.email) then
    update public.user_profiles
    set
      email = coalesce(new.email, email),
      email_verified = (new.email_confirmed_at is not null),
      email_verified_at = new.email_confirmed_at,
      updated_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_verified on auth.users;
create trigger on_auth_user_verified
  after update of email_confirmed_at, email on auth.users
  for each row execute function public.handle_auth_user_verified();
