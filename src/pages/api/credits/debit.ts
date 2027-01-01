export const prerender = false;

import type { APIRoute } from 'astro';
import { verifyBearerUser } from '../../../lib/supabase/server-admin';

const ALLOWED_PRO_TOOLS = new Set([
  'bank-statement-converter',
  'pdf-redactor',
  'pdf-signer',
  'bulk-image-studio',
  'dynamic-qr-studio',
]);

export const POST: APIRoute = async ({ request }) => {
  const auth = await verifyBearerUser(request);
  if ('error' in auth) {
    return new Response(JSON.stringify({ ok: false, code: 'auth_required', error: auth.error }), {
      status: auth.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const { user, adminClient } = auth;

  let body: {
    toolSlug?: string;
    credits?: number;
    note?: string;
    metadata?: Record<string, unknown>;
  };

  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const toolSlug = String(body.toolSlug || '').trim();
  const credits = Math.floor(Number(body.credits || 0));
  const note = String(body.note || '').trim().slice(0, 200);
  const metadata = body.metadata && typeof body.metadata === 'object' ? body.metadata : {};

  if (!ALLOWED_PRO_TOOLS.has(toolSlug)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unsupported Pro tool.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!Number.isFinite(credits) || credits < 1 || credits > 500) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid credit amount.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const jobId = `${toolSlug}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const { data: rpcResult, error: rpcError } = await adminClient.rpc('debit_tool_credits', {
    p_user_id: user.id,
    p_credits: credits,
    p_tool_slug: toolSlug,
    p_job_id: jobId,
    p_note: note || `Pro export (${toolSlug})`,
    p_metadata: metadata,
  });

  if (rpcError || !rpcResult) {
    console.error('[api/credits/debit] RPC error:', rpcError);
    return new Response(
      JSON.stringify({
        ok: false,
        error: `Credit debit failed: ${rpcError?.message || 'Ensure migration 007_pro_tool_credits.sql is applied.'}`,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  if (!rpcResult.ok) {
    const code = String(rpcResult.error || 'insufficient_credits');
    const status = code === 'account_suspended' ? 403 : 402;
    const message =
      code === 'account_suspended'
        ? 'Your account is suspended and cannot use Pro credits.'
        : `You need ${credits} credit${credits === 1 ? '' : 's'} for this export, but your balance is ${rpcResult.total_credits ?? 0}.`;

    return new Response(
      JSON.stringify({
        ok: false,
        code,
        error: message,
        required: credits,
        totalCredits: rpcResult.total_credits ?? 0,
      }),
      {
        status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      jobId,
      wallet: {
        freeCredits: Number(rpcResult.free_credits ?? 0),
        paidCredits: Number(rpcResult.paid_credits ?? 0),
        totalCredits: Number(rpcResult.total_credits ?? 0),
        totalUsed: 0,
      },
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    }
  );
};
