export const prerender = false;

import type { APIRoute } from 'astro';
import { verifyBearerUser } from '../../../lib/supabase/server-admin';

export const GET: APIRoute = async ({ request }) => {
  const auth = await verifyBearerUser(request);
  if ('error' in auth) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const { user, adminClient } = auth;

  const { data: walletRow, error: walletErr } = await adminClient.rpc('ensure_credit_wallet', {
    p_user_id: user.id,
  });

  if (walletErr || !walletRow) {
    console.error('[captions/balance] ensure_credit_wallet error:', walletErr);
    return new Response(
      JSON.stringify({
        error: `Could not load credit wallet: ${walletErr?.message || 'Ensure migration 006_caption_credits.sql is applied.'}`,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  const [{ data: transactions }, { data: orders }] = await Promise.all([
    adminClient
      .from('credit_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    adminClient
      .from('credit_orders')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const freeCredits = Number(walletRow.free_credits_balance ?? 0);
  const paidCredits = Number(walletRow.paid_credits_balance ?? 0);

  return new Response(
    JSON.stringify({
      wallet: {
        freeCredits,
        paidCredits,
        totalCredits: freeCredits + paidCredits,
        totalUsed: Number(walletRow.total_credits_used ?? 0),
      },
      emailVerified: Boolean(user.email_confirmed_at),
      transactions: transactions ?? [],
      orders: orders ?? [],
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    }
  );
};
