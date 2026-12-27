export const prerender = false;

import type { APIRoute } from 'astro';
import { getServerSupabaseCredentials } from '../../lib/supabase/client';
import {
  extractReferrerDomain,
  hashIpPrivacySafe,
  parseUserAgent,
  sanitizeSearchQuery,
} from '../../lib/analytics/parser';

interface GeoInfo {
  country: string | null;
  region: string | null;
  city: string | null;
}

function extractGeoFromHeaders(headers: Headers): GeoInfo {
  // 1. Netlify x-nf-geo header (JSON or base64-encoded JSON)
  const nfGeo = headers.get('x-nf-geo');
  if (nfGeo) {
    try {
      const decoded = nfGeo.trim().startsWith('{')
        ? nfGeo
        : Buffer.from(nfGeo, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded) as {
        country?: { code?: string };
        subdivision?: { name?: string; code?: string };
        city?: string;
      };
      return {
        country: parsed.country?.code?.toUpperCase() || null,
        region: parsed.subdivision?.name || parsed.subdivision?.code || null,
        city: parsed.city || null,
      };
    } catch {
      // fall through
    }
  }

  // 2. Cloudflare / Vercel / Generic CDN geo headers
  const country =
    headers.get('cf-ipcountry') ||
    headers.get('x-vercel-ip-country') ||
    headers.get('x-country') ||
    null;
  const region =
    headers.get('cf-region') ||
    headers.get('x-vercel-ip-country-region') ||
    null;
  const city =
    headers.get('cf-ipcity') ||
    headers.get('x-vercel-ip-city') ||
    null;

  return {
    country: country && country !== 'XX' ? country.toUpperCase().slice(0, 8) : null,
    region: region ? region.slice(0, 120) : null,
    city: city ? decodeURIComponent(city).slice(0, 120) : null,
  };
}

export const POST: APIRoute = async ({ request }) => {
  const creds = getServerSupabaseCredentials();
  if (!creds) {
    return new Response(null, { status: 202 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const sessionId = typeof body.session_id === 'string' ? body.session_id.trim() : '';
  const visitorId = typeof body.visitor_id === 'string' ? body.visitor_id.trim() : '';
  const eventName = typeof body.event_name === 'string' ? body.event_name.trim() : '';
  const path = typeof body.path === 'string' ? body.path.trim() : '/';

  if (sessionId.length < 8 || visitorId.length < 8 || !eventName || path.startsWith('/admin')) {
    return new Response(null, { status: 204 });
  }

  const ua = request.headers.get('user-agent') || '';
  const parsedUa = parseUserAgent(ua);
  if (parsedUa.deviceType === 'bot') {
    return new Response(null, { status: 204 });
  }

  const geo = extractGeoFromHeaders(request.headers);
  const rawIp =
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    '';
  const ipHash = await hashIpPrivacySafe(rawIp);

  const referrer = typeof body.referrer === 'string' ? body.referrer.slice(0, 1024) : null;
  const referrerDomain =
    (typeof body.referrer_domain === 'string' && body.referrer_domain) ||
    extractReferrerDomain(referrer, new URL(request.url).hostname);

  const userId =
    typeof body.user_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.user_id)
      ? body.user_id
      : null;

  const rpcPayload = {
    p_session_id: sessionId,
    p_visitor_id: visitorId,
    p_event_name: eventName,
    p_path: path,
    p_user_id: userId,
    p_referrer: referrer,
    p_referrer_domain: referrerDomain,
    p_utm_source: typeof body.utm_source === 'string' ? body.utm_source : null,
    p_utm_medium: typeof body.utm_medium === 'string' ? body.utm_medium : null,
    p_utm_campaign: typeof body.utm_campaign === 'string' ? body.utm_campaign : null,
    p_device_type:
      typeof body.device_type === 'string' && body.device_type
        ? body.device_type
        : parsedUa.deviceType,
    p_browser:
      typeof body.browser === 'string' && body.browser ? body.browser : parsedUa.browser,
    p_os: typeof body.os === 'string' && body.os ? body.os : parsedUa.os,
    p_screen_size: typeof body.screen_size === 'string' ? body.screen_size : null,
    p_language: typeof body.language === 'string' ? body.language : null,
    p_timezone: typeof body.timezone === 'string' ? body.timezone : null,
    p_country: geo.country,
    p_region: geo.region,
    p_city: geo.city,
    p_ip_hash: ipHash,
    p_tool_slug: typeof body.tool_slug === 'string' ? body.tool_slug : null,
    p_article_slug: typeof body.article_slug === 'string' ? body.article_slug : null,
    p_search_query:
      typeof body.search_query === 'string' ? sanitizeSearchQuery(body.search_query) : null,
    p_search_results_count:
      typeof body.search_results_count === 'number' ? Math.round(body.search_results_count) : null,
    p_duration_ms:
      typeof body.duration_ms === 'number' ? Math.max(0, Math.round(body.duration_ms)) : null,
    p_error_message:
      typeof body.error_message === 'string' ? body.error_message.slice(0, 500) : null,
    p_metadata:
      body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? body.metadata
        : {},
  };

  try {
    const res = await fetch(`${creds.url}/rest/v1/rpc/ingest_tracking_event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: creds.anonKey,
        Authorization: `Bearer ${creds.anonKey}`,
      },
      body: JSON.stringify(rpcPayload),
    });

    if (!res.ok) {
      return new Response(JSON.stringify({ ok: false }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch {
    return new Response(JSON.stringify({ ok: false }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
};
