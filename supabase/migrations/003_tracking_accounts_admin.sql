-- FixLanka Tools: User Tracking, Optional User Accounts & Advanced Admin Panel Schema
-- Run this migration in the Supabase SQL Editor after 001_blog_cms.sql and 002_grants.sql.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. Expand CMS Admin Roles (RBAC: super_admin, admin, editor, analyst)
-- ============================================================================
alter table public.cms_admins
  add column if not exists display_name text,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'cms_admins_role_check'
      and conrelid = 'public.cms_admins'::regclass
  ) then
    alter table public.cms_admins drop constraint cms_admins_role_check;
  end if;
end $$;

alter table public.cms_admins
  add constraint cms_admins_role_check
  check (role in ('super_admin', 'admin', 'editor', 'analyst'));

create or replace function public.is_cms_full_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cms_admins
    where user_id = auth.uid()
      and role in ('super_admin', 'admin')
  );
$$;

create or replace function public.is_cms_writer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.cms_admins
    where user_id = auth.uid()
      and role in ('super_admin', 'admin', 'editor')
  );
$$;

drop policy if exists "CMS admins can read all admin rows" on public.cms_admins;
create policy "CMS admins can read all admin rows"
  on public.cms_admins for select
  using (public.is_cms_admin());

drop policy if exists "Full admins can manage admin rows" on public.cms_admins;
create policy "Full admins can manage admin rows"
  on public.cms_admins for all
  using (public.is_cms_full_admin())
  with check (public.is_cms_full_admin());

-- ============================================================================
-- 2. Optional Public User Accounts & Cloud Synced Preferences
-- ============================================================================
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'suspended')),
  favorite_tools text[] not null default '{}',
  recent_tools jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{"analytics_opt_out": false}'::jsonb,
  tool_runs_count integer not null default 0,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_profiles_last_seen_idx
  on public.user_profiles (last_seen_at desc);

create index if not exists user_profiles_email_idx
  on public.user_profiles (email);

alter table public.user_profiles enable row level security;

drop policy if exists "Users can read own profile" on public.user_profiles;
create policy "Users can read own profile"
  on public.user_profiles for select
  using (auth.uid() = id or public.is_cms_admin());

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own active profile" on public.user_profiles;
create policy "Users can update own active profile"
  on public.user_profiles for update
  using ((auth.uid() = id and status = 'active') or public.is_cms_full_admin())
  with check ((auth.uid() = id and status = 'active') or public.is_cms_full_admin());

drop policy if exists "Full admins can delete user profiles" on public.user_profiles;
create policy "Full admins can delete user profiles"
  on public.user_profiles for delete
  using (public.is_cms_full_admin());

drop trigger if exists user_profiles_touch_updated_at on public.user_profiles;
create trigger user_profiles_touch_updated_at
  before update on public.user_profiles
  for each row execute function public.touch_updated_at();

-- Auto-create profile when a user signs up via Supabase Auth
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'user'), '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email,
        last_seen_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ============================================================================
-- 3. First-Party Visitor & User Tracking (Sessions + Event Stream)
-- ============================================================================
create table if not exists public.tracking_sessions (
  session_id text primary key check (char_length(session_id) between 8 and 128),
  visitor_id text not null check (char_length(visitor_id) between 8 and 128),
  user_id uuid references auth.users(id) on delete set null,
  entry_path text not null default '/',
  current_path text not null default '/',
  referrer text,
  referrer_domain text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device_type text not null default 'desktop',
  browser text,
  os text,
  screen_size text,
  language text,
  timezone text,
  country text,
  region text,
  city text,
  ip_hash text,
  page_views integer not null default 0,
  events_count integer not null default 0,
  tool_runs integer not null default 0,
  errors_count integer not null default 0,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists tracking_sessions_last_seen_idx
  on public.tracking_sessions (last_seen_at desc);

create index if not exists tracking_sessions_started_idx
  on public.tracking_sessions (started_at desc);

create index if not exists tracking_sessions_visitor_idx
  on public.tracking_sessions (visitor_id);

create index if not exists tracking_sessions_user_idx
  on public.tracking_sessions (user_id);

create index if not exists tracking_sessions_country_idx
  on public.tracking_sessions (country);

alter table public.tracking_sessions enable row level security;

drop policy if exists "CMS admins can view tracking sessions" on public.tracking_sessions;
create policy "CMS admins can view tracking sessions"
  on public.tracking_sessions for select
  using (public.is_cms_admin());

drop policy if exists "Full admins can delete tracking sessions" on public.tracking_sessions;
create policy "Full admins can delete tracking sessions"
  on public.tracking_sessions for delete
  using (public.is_cms_full_admin());

create table if not exists public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  session_id text not null references public.tracking_sessions(session_id) on delete cascade,
  visitor_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  event_name text not null check (char_length(event_name) between 2 and 64),
  path text not null default '/',
  tool_slug text,
  article_slug text,
  search_query text,
  search_results_count integer,
  duration_ms integer,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tracking_events_created_idx
  on public.tracking_events (created_at desc);

create index if not exists tracking_events_name_created_idx
  on public.tracking_events (event_name, created_at desc);

create index if not exists tracking_events_tool_event_idx
  on public.tracking_events (tool_slug, event_name)
  where tool_slug is not null;

create index if not exists tracking_events_session_created_idx
  on public.tracking_events (session_id, created_at asc);

create index if not exists tracking_events_user_created_idx
  on public.tracking_events (user_id, created_at desc)
  where user_id is not null;

alter table public.tracking_events enable row level security;

drop policy if exists "Admins or owning user can read tracking events" on public.tracking_events;
create policy "Admins or owning user can read tracking events"
  on public.tracking_events for select
  using (public.is_cms_admin() or (auth.uid() is not null and auth.uid() = user_id));

drop policy if exists "Full admins can delete tracking events" on public.tracking_events;
create policy "Full admins can delete tracking events"
  on public.tracking_events for delete
  using (public.is_cms_full_admin());

-- Privacy-safe ingestion RPC (prevents anonymous users from querying sessions while allowing fast writes)
create or replace function public.ingest_tracking_event(
  p_session_id text,
  p_visitor_id text,
  p_event_name text,
  p_path text default '/',
  p_user_id uuid default null,
  p_referrer text default null,
  p_referrer_domain text default null,
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_device_type text default 'desktop',
  p_browser text default null,
  p_os text default null,
  p_screen_size text default null,
  p_language text default null,
  p_timezone text default null,
  p_country text default null,
  p_region text default null,
  p_city text default null,
  p_ip_hash text default null,
  p_tool_slug text default null,
  p_article_slug text default null,
  p_search_query text default null,
  p_search_results_count integer default null,
  p_duration_ms integer default null,
  p_error_message text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_pageview int := case when p_event_name = 'page_view' then 1 else 0 end;
  v_is_heartbeat boolean := (p_event_name = 'heartbeat');
  v_is_tool_run int := case when p_event_name = 'tool_completed' then 1 else 0 end;
  v_is_error int := case when p_event_name in ('tool_error', 'client_error') then 1 else 0 end;
  v_resolved_user uuid := coalesce(auth.uid(), p_user_id);
begin
  if p_session_id is null or char_length(p_session_id) < 8 or char_length(p_session_id) > 128 then
    return;
  end if;
  if p_visitor_id is null or char_length(p_visitor_id) < 8 or char_length(p_visitor_id) > 128 then
    return;
  end if;
  if p_path like '/admin%' then
    return;
  end if;

  insert into public.tracking_sessions (
    session_id,
    visitor_id,
    user_id,
    entry_path,
    current_path,
    referrer,
    referrer_domain,
    utm_source,
    utm_medium,
    utm_campaign,
    device_type,
    browser,
    os,
    screen_size,
    language,
    timezone,
    country,
    region,
    city,
    ip_hash,
    page_views,
    events_count,
    tool_runs,
    errors_count,
    started_at,
    last_seen_at
  )
  values (
    left(p_session_id, 128),
    left(p_visitor_id, 128),
    v_resolved_user,
    left(coalesce(p_path, '/'), 512),
    left(coalesce(p_path, '/'), 512),
    left(p_referrer, 1024),
    left(p_referrer_domain, 255),
    left(p_utm_source, 120),
    left(p_utm_medium, 120),
    left(p_utm_campaign, 160),
    left(coalesce(p_device_type, 'desktop'), 32),
    left(p_browser, 64),
    left(p_os, 64),
    left(p_screen_size, 32),
    left(p_language, 32),
    left(p_timezone, 64),
    left(p_country, 8),
    left(p_region, 120),
    left(p_city, 120),
    left(p_ip_hash, 128),
    v_is_pageview,
    case when v_is_heartbeat then 0 else 1 end,
    v_is_tool_run,
    v_is_error,
    now(),
    now()
  )
  on conflict (session_id) do update
    set current_path = left(coalesce(p_path, tracking_sessions.current_path), 512),
        user_id = coalesce(v_resolved_user, tracking_sessions.user_id),
        country = coalesce(left(p_country, 8), tracking_sessions.country),
        region = coalesce(left(p_region, 120), tracking_sessions.region),
        city = coalesce(left(p_city, 120), tracking_sessions.city),
        ip_hash = coalesce(left(p_ip_hash, 128), tracking_sessions.ip_hash),
        page_views = tracking_sessions.page_views + v_is_pageview,
        events_count = tracking_sessions.events_count + (case when v_is_heartbeat then 0 else 1 end),
        tool_runs = tracking_sessions.tool_runs + v_is_tool_run,
        errors_count = tracking_sessions.errors_count + v_is_error,
        last_seen_at = now();

  if not v_is_heartbeat then
    insert into public.tracking_events (
      session_id,
      visitor_id,
      user_id,
      event_name,
      path,
      tool_slug,
      article_slug,
      search_query,
      search_results_count,
      duration_ms,
      error_message,
      metadata
    )
    values (
      left(p_session_id, 128),
      left(p_visitor_id, 128),
      v_resolved_user,
      left(p_event_name, 64),
      left(coalesce(p_path, '/'), 512),
      left(p_tool_slug, 120),
      left(p_article_slug, 160),
      left(p_search_query, 200),
      p_search_results_count,
      p_duration_ms,
      left(p_error_message, 500),
      coalesce(p_metadata, '{}'::jsonb)
    );
  end if;

  if v_resolved_user is not null then
    update public.user_profiles
    set last_seen_at = now(),
        tool_runs_count = tool_runs_count + v_is_tool_run
    where id = v_resolved_user;
  end if;
end;
$$;

-- ============================================================================
-- 4. Dynamic Tool Registry Overrides & Site Settings (Feature Flags & Banners)
-- ============================================================================
create table if not exists public.tool_overrides (
  tool_slug text primary key,
  availability_status text not null default 'available'
    check (availability_status in ('available', 'maintenance', 'hidden')),
  featured boolean,
  badge_text text,
  notice_message text,
  max_file_size_mb integer,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.tool_overrides enable row level security;

drop policy if exists "Public can read tool overrides" on public.tool_overrides;
create policy "Public can read tool overrides"
  on public.tool_overrides for select
  using (true);

drop policy if exists "CMS writers can manage tool overrides" on public.tool_overrides;
create policy "CMS writers can manage tool overrides"
  on public.tool_overrides for all
  using (public.is_cms_writer())
  with check (public.is_cms_writer());

drop trigger if exists tool_overrides_touch_updated_at on public.tool_overrides;
create trigger tool_overrides_touch_updated_at
  before update on public.tool_overrides
  for each row execute function public.touch_updated_at();

create table if not exists public.site_settings (
  key text primary key,
  value_json jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select
  using (true);

drop policy if exists "Full admins can manage site settings" on public.site_settings;
create policy "Full admins can manage site settings"
  on public.site_settings for all
  using (public.is_cms_full_admin())
  with check (public.is_cms_full_admin());

insert into public.site_settings (key, value_json)
values (
  'global',
  '{
    "announcement_enabled": false,
    "announcement_text": "",
    "announcement_link_url": "",
    "announcement_link_label": "Learn more",
    "announcement_variant": "accent",
    "tracking_enabled": true,
    "track_searches": true,
    "track_errors": true,
    "allow_public_signups": true,
    "maintenance_mode": false,
    "maintenance_message": "Scheduled maintenance in progress. Client-side tools remain available."
  }'::jsonb
)
on conflict (key) do nothing;

-- ============================================================================
-- 5. Contact & User Feedback Inbox
-- ============================================================================
create table if not exists public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  email text not null check (char_length(email) between 3 and 255),
  subject text not null default 'feature'
    check (subject in ('feature', 'bug', 'partnership', 'other')),
  message text not null check (char_length(message) between 5 and 5000),
  page_url text,
  visitor_id text,
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'resolved', 'archived')),
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high')),
  admin_notes text not null default '',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contact_submissions_status_created_idx
  on public.contact_submissions (status, created_at desc);

alter table public.contact_submissions enable row level security;

drop policy if exists "Public can submit contact messages" on public.contact_submissions;
create policy "Public can submit contact messages"
  on public.contact_submissions for insert
  with check (
    status = 'new'
    and priority = 'normal'
    and admin_notes = ''
  );

drop policy if exists "CMS admins can read contact submissions" on public.contact_submissions;
create policy "CMS admins can read contact submissions"
  on public.contact_submissions for select
  using (public.is_cms_admin());

drop policy if exists "CMS writers can update contact submissions" on public.contact_submissions;
create policy "CMS writers can update contact submissions"
  on public.contact_submissions for update
  using (public.is_cms_writer())
  with check (public.is_cms_writer());

drop policy if exists "Full admins can delete contact submissions" on public.contact_submissions;
create policy "Full admins can delete contact submissions"
  on public.contact_submissions for delete
  using (public.is_cms_full_admin());

drop trigger if exists contact_submissions_touch_updated_at on public.contact_submissions;
create trigger contact_submissions_touch_updated_at
  before update on public.contact_submissions
  for each row execute function public.touch_updated_at();

-- ============================================================================
-- 6. Immutable Admin Audit Log
-- ============================================================================
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs (created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "CMS admins can read audit logs" on public.admin_audit_logs;
create policy "CMS admins can read audit logs"
  on public.admin_audit_logs for select
  using (public.is_cms_admin());

drop policy if exists "CMS admins can append audit logs" on public.admin_audit_logs;
create policy "CMS admins can append audit logs"
  on public.admin_audit_logs for insert
  with check (public.is_cms_admin());

-- ============================================================================
-- 7. Explicit Grants
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.cms_admins to authenticated, service_role;
grant select, insert, update, delete on public.user_profiles to authenticated, service_role;

grant select, delete on public.tracking_sessions to authenticated, service_role;
grant select, delete on public.tracking_events to authenticated, service_role;

grant select on public.tool_overrides to anon, authenticated;
grant all on public.tool_overrides to authenticated, service_role;

grant select on public.site_settings to anon, authenticated;
grant all on public.site_settings to authenticated, service_role;

grant insert on public.contact_submissions to anon, authenticated;
grant select, update, delete on public.contact_submissions to authenticated, service_role;

grant select, insert on public.admin_audit_logs to authenticated, service_role;

grant execute on function public.is_cms_full_admin() to anon, authenticated;
grant execute on function public.is_cms_writer() to anon, authenticated;
grant execute on function public.ingest_tracking_event(
  text, text, text, text, uuid, text, text, text, text, text,
  text, text, text, text, text, text, text, text, text, text,
  text, text, text, integer, integer, text, jsonb
) to anon, authenticated, service_role;
