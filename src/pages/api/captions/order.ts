export const prerender = false;

import type { APIRoute } from 'astro';
import { verifyBearerUser } from '../../../lib/supabase/server-admin';
import { getCreditPackById } from '../../../lib/captions/packs';

export const POST: APIRoute = async ({ request }) => {
  const auth = await verifyBearerUser(request);
  if ('error' in auth) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const { user, adminClient } = auth;

  let body: { packId?: string; transferReference?: string; customerNote?: string };
  try {
    body = (await request.json()) as {
      packId?: string;
      transferReference?: string;
      customerNote?: string;
    };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const pack = getCreditPackById(String(body.packId || ''));
  if (!pack) {
    return new Response(JSON.stringify({ error: 'Invalid credit pack selected.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const transferReference = String(body.transferReference || '').trim().slice(0, 120);
  if (transferReference.length < 3) {
    return new Response(
      JSON.stringify({ error: 'Please enter your bank transfer reference or receipt number.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const customerNote = String(body.customerNote || '').trim().slice(0, 400);

  // Check suspension status
  const { data: profile } = await adminClient
    .from('user_profiles')
    .select('status')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.status === 'suspended') {
    return new Response(JSON.stringify({ error: 'Suspended accounts cannot submit orders.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { data: order, error } = await adminClient
    .from('credit_orders')
    .insert({
      user_id: user.id,
      pack_id: pack.id,
      credits_amount: pack.credits,
      amount_minor: pack.priceLkr * 100,
      currency: 'LKR',
      provider: 'manual_bank',
      transfer_reference: transferReference,
      customer_note: customerNote,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error || !order) {
    return new Response(
      JSON.stringify({ error: error?.message || 'Could not submit bank transfer order.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(JSON.stringify({ order }), {
    status: 201,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
