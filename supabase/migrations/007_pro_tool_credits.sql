-- FixLanka Tools: Universal Pro Tool Credits Extension
-- Run this migration in the Supabase SQL Editor after 006_caption_credits.sql.
-- Extends the existing credit wallet so all FixLanka Pro tools (Bank Statement Converter,
-- PDF Redactor, PDF Signer, Bulk Image Studio, Dynamic QR Studio) share one credit balance.

-- 1. Broaden credit_transactions.type to support generic Pro tool debits & refunds
alter table public.credit_transactions
  drop constraint if exists credit_transactions_type_check;

alter table public.credit_transactions
  add constraint credit_transactions_type_check
  check (
    type in (
      'signup_bonus',
      'transcription_debit',
      'transcription_refund',
      'tool_debit',
      'tool_refund',
      'purchase',
      'admin_grant',
      'admin_adjust'
    )
  );

-- 2. Atomic Pro tool credit debit RPC (service_role only)
create or replace function public.debit_tool_credits(
  p_user_id uuid,
  p_credits integer,
  p_tool_slug text,
  p_job_id text,
  p_note text default '',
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
  v_note text;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'Credits must be positive';
  end if;

  if p_tool_slug is null or length(trim(p_tool_slug)) = 0 then
    raise exception 'Tool slug is required';
  end if;

  -- Block suspended users
  select status into v_status
    from public.user_profiles
   where id = p_user_id;

  if v_status = 'suspended' then
    return jsonb_build_object('ok', false, 'error', 'account_suspended');
  end if;

  -- Ensure wallet exists, then lock row FOR UPDATE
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

  v_from_free := least(v_wallet.free_credits_balance, p_credits);
  v_from_paid := p_credits - v_from_free;
  v_note := coalesce(nullif(trim(p_note), ''), 'Pro tool usage: ' || p_tool_slug);

  update public.user_credit_wallets
     set free_credits_balance = free_credits_balance - v_from_free,
         paid_credits_balance = paid_credits_balance - v_from_paid,
         total_credits_used = total_credits_used + p_credits
   where user_id = p_user_id
   returning * into v_wallet;

  if v_from_free > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note, metadata)
    values (
      p_user_id,
      -v_from_free,
      'free',
      'tool_debit',
      p_job_id,
      v_note,
      jsonb_build_object('tool_slug', p_tool_slug) || coalesce(p_metadata, '{}'::jsonb)
    );
  end if;

  if v_from_paid > 0 then
    insert into public.credit_transactions (user_id, delta, bucket, type, reference_id, note, metadata)
    values (
      p_user_id,
      -v_from_paid,
      'paid',
      'tool_debit',
      p_job_id,
      v_note,
      jsonb_build_object('tool_slug', p_tool_slug) || coalesce(p_metadata, '{}'::jsonb)
    );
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

revoke all on function public.debit_tool_credits(uuid, integer, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.debit_tool_credits(uuid, integer, text, text, text, jsonb) to service_role;
