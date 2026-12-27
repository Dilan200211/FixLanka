export type DeviceType = 'desktop' | 'mobile' | 'tablet' | 'bot';

export interface ParsedUserAgent {
  deviceType: DeviceType;
  browser: string;
  os: string;
}

export function parseUserAgent(uaRaw: string | null | undefined): ParsedUserAgent {
  const ua = (uaRaw || '').trim();
  if (!ua) {
    return { deviceType: 'desktop', browser: 'Unknown', os: 'Unknown' };
  }

  const lower = ua.toLowerCase();

  // Bot detection
  if (
    /bot|crawler|spider|slurp|bingpreview|headlesschrome|lighthouse|pagespeed|gtmetrix|pingdom|curl|wget|python-requests|go-http-client/i.test(
      lower
    )
  ) {
    return { deviceType: 'bot', browser: 'Bot', os: 'Bot' };
  }

  // Device type
  let deviceType: DeviceType = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(lower)) {
    deviceType = 'tablet';
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(lower)) {
    deviceType = 'mobile';
  }

  // Browser (order matters)
  let browser = 'Other';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/brave/i.test(ua)) browser = 'Brave';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/crios|chrome\//i.test(ua)) browser = 'Chrome';
  else if (/safari\//i.test(ua) && !/chrome|chromium|edg/i.test(ua)) browser = 'Safari';

  // OS
  let os = 'Other';
  if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { deviceType, browser, os };
}

export function extractReferrerDomain(
  referrerRaw: string | null | undefined,
  ownHost = 'fixlanka.com'
): string | null {
  if (!referrerRaw) return null;
  try {
    const url = new URL(referrerRaw);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const normalizedOwn = ownHost.toLowerCase().replace(/^www\./, '');
    if (!host || host === normalizedOwn || host === 'localhost' || host === '127.0.0.1') {
      return null;
    }
    return host.slice(0, 255);
  } catch {
    return null;
  }
}

export interface UtmParams {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

export function extractUtmParams(searchOrUrl: string | null | undefined): UtmParams {
  if (!searchOrUrl) {
    return { utmSource: null, utmMedium: null, utmCampaign: null };
  }
  try {
    const qIndex = searchOrUrl.indexOf('?');
    const query = searchOrUrl.startsWith('?')
      ? searchOrUrl
      : qIndex >= 0
        ? searchOrUrl.slice(qIndex)
        : `?${searchOrUrl}`;
    const params = new URLSearchParams(query);
    const clean = (val: string | null, max = 120) => {
      const v = val?.trim();
      return v ? v.slice(0, max) : null;
    };
    return {
      utmSource: clean(params.get('utm_source')),
      utmMedium: clean(params.get('utm_medium')),
      utmCampaign: clean(params.get('utm_campaign'), 160),
    };
  } catch {
    return { utmSource: null, utmMedium: null, utmCampaign: null };
  }
}

/**
 * Redacts accidentally pasted emails, JWTs, URLs with query tokens, or long strings
 * from search telemetry so PII/secrets never enter analytics storage.
 */
export function sanitizeSearchQuery(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Redact email addresses
  cleaned = cleaned.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email]');
  // Redact JWT-like strings
  cleaned = cleaned.replace(/eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}(\.[a-zA-Z0-9_-]+)?/g, '[jwt]');
  // Redact long high-entropy hex/base64 tokens (32+ contiguous non-space chars)
  cleaned = cleaned.replace(/\S{36,}/g, '[token]');

  return cleaned.slice(0, 120);
}

export async function hashIpPrivacySafe(
  ipRaw: string | null | undefined,
  saltDate = new Date().toISOString().slice(0, 10)
): Promise<string | null> {
  const ip = (ipRaw || '').split(',')[0].trim();
  if (!ip || typeof crypto === 'undefined' || !crypto.subtle) return null;
  try {
    const data = new TextEncoder().encode(`fixlanka:${saltDate}:${ip}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(digest)).slice(0, 8);
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}
