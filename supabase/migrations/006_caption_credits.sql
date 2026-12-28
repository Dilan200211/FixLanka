-- FixLanka Tools: Sinhala Captions AI Credit System (Freemium + Manual Bank Transfer / Admin Grant)
-- Run this migration in the Supabase SQL Editor after 005_enforce_suspended_users.sql.

-- ============================================================================
-- 1. User Credit Wallets (1 credit = 1 minute of AI transcription)
-- ============================================================================
create table if not exists public.user_credit_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  free_credits_balance integer not null default 5 check (free_credits_balance >= 0),
  paid_credits_balance integer not null default 0 check (paid_credits_balance >= 0),
  total_credits_used integer not null default 0 check (total_credits_used >= 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.user_credit_wallets enable row level security;

drop policy if exists "Users can read own credit wallet" on public.user_credit_wallets;
create policy "Users can read own credit wallet"
  on public.user_credit_wallets for select
  using (auth.uid() = user_id or public.is_cms_admin());

drop trigger if exists user_credit_wallets_touch_updated_at on public.user_credit_wallets;
create trigger user_credit_wallets_touch_updated_at
  before update on public.user_credit_wallets
  for each row execute function public.touch_updated_at();

-- ============================================================================
-- 2. Immutable Credit Transactions Ledger
-- ============================================================================
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  bucket text not null check (bucket in ('free', 'paid')),
  type text not null check (
    type in (
      'signup_bonus',
      'transcription_debit',
      'transcription_refund',
      'purchase',
      'admin_grant',
      'admin_adjust'
    )
  ),
  reference_id text,
  note text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists credit_transactions_user_created_idx
  on public.credit_transactions (user_id, created_at desc);

alter table public.credit_transactions enable row level security;

drop policy if exists "Users can read own credit transactions" on public.credit_transactions;
create policy "Users can read own credit transactions"
  on public.credit_transactions for select
  using (auth.uid() = user_id or public.is_cms_admin());

-- ============================================================================
-- 3. Credit Top-Up Orders (Manual Bank Transfer now; PayHere/Stripe ready)
-- ============================================================================
create table if not exists public.credit_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_id text not null,
  credits_amount integer not null check (credits_amount > 0),
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null default 'LKR' check (currency in ('LKR', 'USD')),
  provider text not null default 'manual_bank' check (provider in ('manual_bank', 'payhere', 'stripe', 'lemonsqueezy')),
  provider_order_id text,
  transfer_reference text not null default '',
  customer_note text not null default '',
  admin_notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected', 'refunded')),
  reviewed_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists credit_orders_user_created_idx
  on public.credit_orders (user_id, created_at desc);

create index if not exists credit_orders_status_created_idx
  on public.credit_orders (status, created_at desc);

alter table public.credit_orders enable row level security;

drop policy if exists "Users can read own credit orders" on public.credit_orders;
create policy "Users can read own credit orders"
  on public.credit_orders for select
  using (auth.uid() = user_id or public.is_cms_admin());

drop policy if exists "Active users can submit pending manual credit orders" on public.credit_orders;
create policy "Active users can submit pending manual credit orders"
  on public.credit_orders for insert
  with check (
    auth.uid() = user_id
    and status = 'pending'
    and provider = 'manual_bank'
    and admin_notes = ''
    and reviewed_by is null
    and paid_at is null
    and not exists (
      select 1
        from public.user_profiles up
       where up.id = auth.uid()
         and up.status = 'suspended'
    )
  );

drop trigger if exists credit_orders_touch_updated_at on public.credit_orders;
create trigger credit_orders_touch_updated_at
  before update on public.credit_orders
  for each row execute function public.touch_updated_at();

-- ============================================================================
-- 4. Atomic Credit RPCs (SECURITY DEFINER)
-- ============================================================================

-- 4a. Lazily provision wallet with 5 free starter credits for active users
create or replace function public.ensure_credit_wallet(p_user_id uuid default null)
returns public.user_credit_wallets
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target uuid := coalesce(p_user_id, auth.uid());
  v_wallet public.user_credit_wallets;
  v_starter_credits constant integer := 5;
begin
  if v_target is null then
    raise exception 'Authentication required';
  end if;

  -- Non-service callers may only ensure their own wallet (or full admins for any user)
  if coalesce(auth.role(), '') <> 'service_role'
     and coalesce(current_setting('role', true), '') <> 'service_role'
     and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and auth.uid() is distinct from v_target
     and not public.is_cms_full_admin() then
    raise exception 'Forbidden';
  end if;

  select * into v_wallet
    from public.user_credit_wallets
   where user_id = v_target;

  if found then
    return v_wallet;
  end if;

  insert into public.user_credit_wallets (user_id, free_credits_balance, paid_credits_balance, total_credits_used)
  values (v_target, v_starter_credits, 0, 0)
  on conflict (user_id) do nothing;

  -- Record signup bonus only if this call inserted the row
  if found then
    insert into public.credit_transactions (user_id, delta, bucket, type, note, metadata)
    values (
      v_target,
      v_starter_credits,
      'free',
      'signup_bonus',
      'Free starter AI caption credits',
      jsonb_build_object('starter_quota', v_starter_credits)
    );
  end if;

  select * into v_wallet
    from public.user_credit_wallets
   where user_id = v_target;

  return v_wallet;
end;
$$;

grant execute on function public.ensure_credit_wallet(uuid) to authenticated, service_role;

-- 4b. Atomically reserve credits before AI transcription (service_role only)
create or replace function public.reserve_transcription_credits(
  p_user_id uuid,
  p_credits integer,
  p_job_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets;
  v_status text;
  v_from_free integer := 0;
  v_from_paid integer := 0;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'Credits must be positive';
  end if;

  -- Block suspended users
  select status into v_status
    from public.user_profiles
   where id = p_user_id;

  if v_status = 'suspended' then
    return jsonb_build_object('ok', false, 'error', 'account_suspended');
  end if;

  -- Ensure wallet exists, then lock row FOR UPDATE to prevent race conditions
  perform public.ensure_credit_wallet(p_user_id);

  select * into v_wallet
    from public.user_credit_wallets
   where user_id = p_user_id
   for update;

  if (v_wallet.free_credits_balance + v_wallet.paid_credits_balance) < p_credits then
    return jsonb_build_object(
      'ok', false,
      'error', 'insufficient_credits',
      'free_credits', v_wallet.free_credits_balance,
      'paid_credits', v_wallet.paid_credits_balance,
      'total_credits', v_wallet.free_credits_balance + v_wallet.paid_credits_balance,
      'required', p_credits
    );
  end if;

  -- Deduct free credits first, then paid credits
  v_from_free := least(v_wallet.free_credits_balance, p_credits);
  v_from_paid := p_credits - v_from_free;

  update public.user_credit_wallets
     set free_credits_balance = free_credits_balance - v_from_free,
         paid_credits_balance = paid_credits_balance - v_from_paid,
         total_credits_used = total_credits_used + p_credits
   where user_id = p_user_id
   returning * into v_wallet;

  if v_from_free > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note, metadata)
    values (p_user_id, -v_from_free, 'free', 'transcription_debit', p_job_id, 'AI Sinhala Captions transcription', coalesce(p_metadata, '{}'::jsonb));
  end if;

  if v_from_paid > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note, metadata)
    values (p_user_id, -v_from_paid, 'paid', 'transcription_debit', p_job_id, 'AI Sinhala Captions transcription', coalesce(p_metadata, '{}'::jsonb));
  end if;

  return jsonb_build_object(
    'ok', true,
    'debited_free', v_from_free,
    'debited_paid', v_from_paid,
    'free_credits', v_wallet.free_credits_balance,
    'paid_credits', v_wallet.paid_credits_balance,
    'total_credits', v_wallet.free_credits_balance + v_wallet.paid_credits_balance
  );
end;
$$;

revoke all on function public.reserve_transcription_credits(uuid, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.reserve_transcription_credits(uuid, integer, text, jsonb) to service_role;

-- 4c. Refund reserved credits if Gemini API fails (service_role only)
create or replace function public.refund_transcription_credits(
  p_user_id uuid,
  p_free_credits integer,
  p_paid_credits integer,
  p_job_id text,
  p_reason text default 'Transcription failed'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets;
  v_free integer := greatest(0, coalesce(p_free_credits, 0));
  v_paid integer := greatest(0, coalesce(p_paid_credits, 0));
begin
  if (v_free + v_paid) <= 0 then
    return jsonb_build_object('ok', true);
  end if;

  update public.user_credit_wallets
     set free_credits_balance = free_credits_balance + v_free,
         paid_credits_balance = paid_credits_balance + v_paid,
         total_credits_used = greatest(0, total_credits_used - (v_free + v_paid))
   where user_id = p_user_id
   returning * into v_wallet;

  if v_free > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note)
    values (p_user_id, v_free, 'free', 'transcription_refund', p_job_id, coalesce(p_reason, 'Automatic refund'));
  end if;

  if v_paid > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note)
    values (p_user_id, v_paid, 'paid', 'transcription_refund', p_job_id, coalesce(p_reason, 'Automatic refund'));
  end if;

  return jsonb_build_object(
    'ok', true,
    'free_credits', coalesce(v_wallet.free_credits_balance, 0),
    'paid_credits', coalesce(v_wallet.paid_credits_balance, 0),
    'total_credits', coalesce(v_wallet.free_credits_balance, 0) + coalesce(v_wallet.paid_credits_balance, 0)
  );
end;
$$;

revoke all on function public.refund_transcription_credits(uuid, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.refund_transcription_credits(uuid, integer, integer, text, text) to service_role;

-- 4d. Admin: Grant or adjust credits directly from /admin/
create or replace function public.admin_grant_credits(
  p_target_user_id uuid,
  p_delta integer,
  p_bucket text default 'paid',
  p_reason text default 'Manual admin credit grant'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.user_credit_wallets;
  v_actor_email text;
begin
  if not public.is_cms_full_admin() then
    raise exception 'Full admin privileges required';
  end if;

  if p_delta is null or p_delta = 0 then
    raise exception 'Credit delta must be non-zero';
  end if;

  if p_bucket not in ('free', 'paid') then
    raise exception 'Bucket must be free or paid';
  end if;

  perform public.ensure_credit_wallet(p_target_user_id);

  select * into v_wallet
    from public.user_credit_wallets
   where user_id = p_target_user_id
   for update;

  if p_bucket = 'free' then
    update public.user_credit_wallets
       set free_credits_balance = greatest(0, free_credits_balance + p_delta)
     where user_id = p_target_user_id
     returning * into v_wallet;
  else
    update public.user_credit_wallets
       set paid_credits_balance = greatest(0, paid_credits_balance + p_delta)
     where user_id = p_target_user_id
     returning * into v_wallet;
  end if;

  insert into public.credit_transactions (user_id, delta, bucket, type, note, metadata)
  values (
    p_target_user_id,
    p_delta,
    p_bucket,
    case when p_delta > 0 then 'admin_grant' else 'admin_adjust' end,
    coalesce(nullif(trim(p_reason), ''), 'Manual admin credit adjustment'),
    jsonb_build_object('actor_id', auth.uid())
  );

  select email into v_actor_email from public.cms_admins where user_id = auth.uid();

  insert into public.admin_audit_logs (actor_id, actor_email, action, entity_type, entity_id, summary, details)
  values (
    auth.uid(),
    coalesce(v_actor_email, 'admin'),
    'credits.grant',
    'user_credit_wallets',
    p_target_user_id::text,
    format('%s %s %s credits', case when p_delta > 0 then 'Granted' else 'Deducted' end, abs(p_delta), p_bucket),
    jsonb_build_object('delta', p_delta, 'bucket', p_bucket, 'reason', p_reason)
  );

  return jsonb_build_object(
    'ok', true,
    'free_credits', v_wallet.free_credits_balance,
    'paid_credits', v_wallet.paid_credits_balance,
    'total_credits', v_wallet.free_credits_balance + v_wallet.paid_credits_balance
  );
end;
$$;

grant execute on function public.admin_grant_credits(uuid, integer, text, text) to authenticated, service_role;

-- 4e. Admin: Approve pending manual bank transfer order & credit user atomically
create or replace function public.admin_approve_credit_order(
  p_order_id uuid,
  p_admin_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.credit_orders;
  v_wallet public.user_credit_wallets;
  v_actor_email text;
begin
  if not public.is_cms_full_admin() then
    raise exception 'Full admin privileges required';
  end if;

  select * into v_order
    from public.credit_orders
   where id = p_order_id
   for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'order_already_processed', 'status', v_order.status);
  end if;

  perform public.ensure_credit_wallet(v_order.user_id);

  update public.credit_orders
     set status = 'paid',
         admin_notes = coalesce(p_admin_notes, ''),
         reviewed_by = auth.uid(),
         paid_at = now()
   where id = p_order_id;

  update public.user_credit_wallets
     set paid_credits_balance = paid_credits_balance + v_order.credits_amount
   where user_id = v_order.user_id
   returning * into v_wallet;

  insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note, metadata)
  values (
    v_order.user_id,
    v_order.credits_amount,
    'paid',
    'purchase',
    v_order.id::text,
    format('Bank transfer approved (%s)', v_order.pack_id),
    jsonb_build_object(
      'order_id', v_order.id,
      'pack_id', v_order.pack_id,
      'transfer_reference', v_order.transfer_reference,
      'amount_minor', v_order.amount_minor,
      'currency', v_order.currency
    )
  );

  select email into v_actor_email from public.cms_admins where user_id = auth.uid();

  insert into public.admin_audit_logs (actor_id, actor_email, action, entity_type, entity_id, summary, details)
  values (
    auth.uid(),
    coalesce(v_actor_email, 'admin'),
    'credits.order_approved',
    'credit_orders',
    v_order.id::text,
    format('Approved %s credit order (+%s credits)', v_order.pack_id, v_order.credits_amount),
    jsonb_build_object('user_id', v_order.user_id, 'credits', v_order.credits_amount, 'ref', v_order.transfer_reference)
  );

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'free_credits', v_wallet.free_credits_balance,
    'paid_credits', v_wallet.paid_credits_balance,
    'total_credits', v_wallet.free_credits_balance + v_wallet.paid_credits_balance
  );
end;
$$;

grant execute on function public.admin_approve_credit_order(uuid, text) to authenticated, service_role;

-- 4f. Admin: Reject pending manual bank transfer order
create or replace function public.admin_reject_credit_order(
  p_order_id uuid,
  p_admin_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.credit_orders;
  v_actor_email text;
begin
  if not public.is_cms_full_admin() then
    raise exception 'Full admin privileges required';
  end if;

  select * into v_order
    from public.credit_orders
   where id = p_order_id
   for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'order_already_processed', 'status', v_order.status);
  end if;

  update public.credit_orders
     set status = 'rejected',
         admin_notes = coalesce(p_admin_notes, ''),
         reviewed_by = auth.uid()
   where id = p_order_id;

  select email into v_actor_email from public.cms_admins where user_id = auth.uid();

  insert into public.admin_audit_logs (actor_id, actor_email, action, entity_type, entity_id, summary, details)
  values (
    auth.uid(),
    coalesce(v_actor_email, 'admin'),
    'credits.order_rejected',
    'credit_orders',
    v_order.id::text,
    format('Rejected %s credit order', v_order.pack_id),
    jsonb_build_object('user_id', v_order.user_id, 'reason', p_admin_notes)
  );

  return jsonb_build_object('ok', true, 'order_id', v_order.id);
end;
$$;

grant execute on function public.admin_reject_credit_order(uuid, text) to authenticated, service_role;

-- Explicit table grants
grant select on public.user_credit_wallets to authenticated;
grant select on public.credit_transactions to authenticated;
grant select, insert on public.credit_orders to authenticated;
grant all on public.user_credit_wallets, public.credit_transactions, public.credit_orders to service_role;
