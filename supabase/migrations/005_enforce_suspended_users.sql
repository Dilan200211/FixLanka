-- FixLanka Tools: Site-Wide Suspended User Enforcement (RLS & Visitor Lock RPC)
-- Run this in the Supabase SQL Editor after 004_email_verification.sql.

-- 1. Check whether the currently authenticated user (or the most recent user on this visitor_id) is suspended
create or replace function public.is_visitor_suspended(p_visitor_id text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_email text;
begin
  -- CMS admins are never locked out by visitor suspension
  if v_uid is not null and public.is_cms_admin() then
    return jsonb_build_object('suspended', false);
  end if;

  -- Case A: Currently signed-in user
  if v_uid is not null then
    select status, email
      into v_status, v_email
      from public.user_profiles
     where id = v_uid;

    if v_status = 'suspended' then
      return jsonb_build_object('suspended', true, 'email', coalesce(v_email, ''));
    end if;

    -- Active signed-in user overrides any prior guest/device flag
    return jsonb_build_object('suspended', false);
  end if;

  -- Case B: Signed-out browser — check if the most recent authenticated session for this visitor_id belongs to a currently suspended account
  if p_visitor_id is not null and char_length(p_visitor_id) between 8 and 128 then
    select up.status, up.email
      into v_status, v_email
      from public.tracking_sessions ts
      join public.user_profiles up on up.id = ts.user_id
     where ts.visitor_id = p_visitor_id
       and ts.user_id is not null
     order by ts.last_seen_at desc
     limit 1;

    if v_status = 'suspended' then
      return jsonb_build_object('suspended', true, 'email', coalesce(v_email, ''));
    end if;
  end if;

  return jsonb_build_object('suspended', false);
end;
$$;

grant execute on function public.is_visitor_suspended(text) to anon, authenticated, service_role;

-- 2. Block suspended accounts from submitting contact form messages
drop policy if exists "Public can submit contact messages" on public.contact_submissions;
create policy "Public can submit contact messages"
  on public.contact_submissions for insert
  with check (
    status = 'new'
    and priority = 'normal'
    and admin_notes = ''
    and (
      auth.uid() is null
      or not exists (
        select 1
          from public.user_profiles up
         where up.id = auth.uid()
           and up.status = 'suspended'
      )
    )
  );
