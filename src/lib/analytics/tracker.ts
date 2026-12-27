import {
  DEFAULT_GLOBAL_SETTINGS,
  getSupabaseClient,
  type GlobalSiteSettings,
  type RecentToolEntry,
} from '../supabase/client';
import {
  extractReferrerDomain,
  extractUtmParams,
  parseUserAgent,
  sanitizeSearchQuery,
} from './parser';

const VISITOR_KEY = 'fl_vid';
const SESSION_KEY = 'fl_sid';
const SESSION_TS_KEY = 'fl_sid_ts';
const OPT_OUT_KEY = 'fl_analytics_opt_out';
const FAVORITES_KEY = 'fl_favorite_tools';
const RECENT_TOOLS_KEY = 'fl_recent_tools';
const SITE_SETTINGS_CACHE_KEY = 'fl_site_settings_cache';
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes

export interface TrackEventOptions {
  path?: string;
  toolSlug?: string;
  articleSlug?: string;
  searchQuery?: string;
  searchResultsCount?: number;
  durationMs?: number;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function getVisitorId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let vid = localStorage.getItem(VISITOR_KEY);
    if (!vid || vid.length < 8) {
      vid = generateId('v');
      localStorage.setItem(VISITOR_KEY, vid);
    }
    return vid;
  } catch {
    return generateId('v');
  }
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const now = Date.now();
    const existing = sessionStorage.getItem(SESSION_KEY);
    const lastTs = Number(sessionStorage.getItem(SESSION_TS_KEY) || '0');
    if (existing && existing.length >= 8 && now - lastTs < SESSION_TTL_MS) {
      sessionStorage.setItem(SESSION_TS_KEY, String(now));
      return existing;
    }
    const next = generateId('s');
    sessionStorage.setItem(SESSION_KEY, next);
    sessionStorage.setItem(SESSION_TS_KEY, String(now));
    return next;
  } catch {
    return generateId('s');
  }
}

export function isTrackingOptedOut(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(OPT_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setTrackingOptOut(optOut: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (optOut) {
      localStorage.setItem(OPT_OUT_KEY, 'true');
    } else {
      localStorage.removeItem(OPT_OUT_KEY);
    }
    window.dispatchEvent(new CustomEvent('fixlanka:optout-changed', { detail: { optOut } }));
  } catch {
    // ignore storage errors
  }
}

export function getLocalFavoriteTools(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export function setLocalFavoriteTools(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const unique = Array.from(new Set(slugs));
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(unique));
    window.dispatchEvent(new CustomEvent('fixlanka:favorites-changed', { detail: { slugs: unique } }));
  } catch {
    // ignore
  }
}

export async function toggleFavoriteTool(toolSlug: string): Promise<boolean> {
  const current = getLocalFavoriteTools();
  const exists = current.includes(toolSlug);
  const next = exists ? current.filter((s) => s !== toolSlug) : [toolSlug, ...current];
  setLocalFavoriteTools(next);

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (userId) {
      await supabase
        .from('user_profiles')
        .update({ favorite_tools: next })
        .eq('id', userId);
    }
  }

  trackEvent('favorite_toggled', {
    toolSlug,
    metadata: { favorited: !exists },
  });

  return !exists;
}

export function getLocalRecentTools(): RecentToolEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_TOOLS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export async function recordRecentToolUsage(slug: string, action?: string): Promise<void> {
  if (typeof window === 'undefined' || !slug) return;
  try {
    const entry: RecentToolEntry = {
      slug,
      used_at: new Date().toISOString(),
      ...(action ? { action } : {}),
    };
    const existing = getLocalRecentTools().filter((item) => item.slug !== slug);
    const next = [entry, ...existing].slice(0, 20);
    localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id;
      if (userId) {
        await supabase
          .from('user_profiles')
          .update({ recent_tools: next })
          .eq('id', userId);
      }
    }
  } catch {
    // ignore
  }
}

let cachedGlobalSettings: GlobalSiteSettings | null = null;

export async function fetchGlobalSiteSettings(): Promise<GlobalSiteSettings> {
  if (cachedGlobalSettings) return cachedGlobalSettings;

  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(SITE_SETTINGS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; data: GlobalSiteSettings };
        if (Date.now() - parsed.ts < 60_000) {
          cachedGlobalSettings = parsed.data;
          return parsed.data;
        }
      }
    } catch {
      // ignore
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) return DEFAULT_GLOBAL_SETTINGS;

  try {
    const { data } = await supabase
      .from('site_settings')
      .select('value_json')
      .eq('key', 'global')
      .maybeSingle();

    const merged: GlobalSiteSettings = {
      ...DEFAULT_GLOBAL_SETTINGS,
      ...((data?.value_json as Partial<GlobalSiteSettings>) || {}),
    };
    cachedGlobalSettings = merged;

    if (typeof window !== 'undefined') {
      sessionStorage.setItem(
        SITE_SETTINGS_CACHE_KEY,
        JSON.stringify({ ts: Date.now(), data: merged })
      );
    }
    return merged;
  } catch {
    return DEFAULT_GLOBAL_SETTINGS;
  }
}

export function invalidateSiteSettingsCache(): void {
  cachedGlobalSettings = null;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(SITE_SETTINGS_CACHE_KEY);
    } catch {
      // ignore
    }
  }
}

async function getCurrentAuthUserId(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function trackEvent(
  eventName: string,
  options: TrackEventOptions = {}
): Promise<void> {
  if (typeof window === 'undefined') return;
  const path = options.path || window.location.pathname || '/';
  if (path.startsWith('/admin')) return;
  if (isTrackingOptedOut()) return;

  const settings = await fetchGlobalSiteSettings();
  if (!settings.tracking_enabled) return;
  if (eventName === 'search_query' && !settings.track_searches) return;
  if ((eventName === 'client_error' || eventName === 'tool_error') && !settings.track_errors) return;

  // Forward to GA4 if configured
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === 'function' && eventName !== 'heartbeat') {
    gtag('event', eventName, {
      page_path: path,
      ...(options.toolSlug ? { tool_slug: options.toolSlug } : {}),
      ...(options.articleSlug ? { article_slug: options.articleSlug } : {}),
      ...(options.searchQuery ? { search_term: sanitizeSearchQuery(options.searchQuery) } : {}),
      ...(options.metadata || {}),
    });
  }

  const uaInfo = parseUserAgent(navigator.userAgent);
  if (uaInfo.deviceType === 'bot') return;

  const utm = extractUtmParams(window.location.search);
  const referrer = document.referrer || null;
  const referrerDomain = extractReferrerDomain(referrer, window.location.hostname);
  const userId = await getCurrentAuthUserId();
  const sanitizedSearch = options.searchQuery ? sanitizeSearchQuery(options.searchQuery) : null;

  const payload = {
    session_id: getSessionId(),
    visitor_id: getVisitorId(),
    user_id: userId,
    event_name: eventName,
    path,
    referrer,
    referrer_domain: referrerDomain,
    utm_source: utm.utmSource,
    utm_medium: utm.utmMedium,
    utm_campaign: utm.utmCampaign,
    device_type: uaInfo.deviceType,
    browser: uaInfo.browser,
    os: uaInfo.os,
    screen_size: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    language: navigator.language || null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    tool_slug: options.toolSlug || null,
    article_slug: options.articleSlug || null,
    search_query: sanitizedSearch,
    search_results_count:
      typeof options.searchResultsCount === 'number' ? options.searchResultsCount : null,
    duration_ms: typeof options.durationMs === 'number' ? options.durationMs : null,
    error_message: options.errorMessage ? options.errorMessage.slice(0, 500) : null,
    metadata: options.metadata || {},
  };

  // Try SSR tracking endpoint first (enriches with edge country/city & daily-salted IP hash)
  let delivered = false;
  try {
    const res = await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (res.ok || res.status === 204 || res.status === 202) {
      delivered = res.status === 204;
    }
  } catch {
    delivered = false;
  }

  // Fallback directly to Supabase RPC when deployed on pure static hosting without SSR
  if (!delivered) {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.rpc('ingest_tracking_event', {
        p_session_id: payload.session_id,
        p_visitor_id: payload.visitor_id,
        p_event_name: payload.event_name,
        p_path: payload.path,
        p_user_id: payload.user_id,
        p_referrer: payload.referrer,
        p_referrer_domain: payload.referrer_domain,
        p_utm_source: payload.utm_source,
        p_utm_medium: payload.utm_medium,
        p_utm_campaign: payload.utm_campaign,
        p_device_type: payload.device_type,
        p_browser: payload.browser,
        p_os: payload.os,
        p_screen_size: payload.screen_size,
        p_language: payload.language,
        p_timezone: payload.timezone,
        p_country: null,
        p_region: null,
        p_city: null,
        p_ip_hash: null,
        p_tool_slug: payload.tool_slug,
        p_article_slug: payload.article_slug,
        p_search_query: payload.search_query,
        p_search_results_count: payload.search_results_count,
        p_duration_ms: payload.duration_ms,
        p_error_message: payload.error_message,
        p_metadata: payload.metadata,
      });
    }
  }
}

let autoTrackingInitialized = false;

export function initAutoTracking(): void {
  if (typeof window === 'undefined' || autoTrackingInitialized) return;
  if (window.location.pathname.startsWith('/admin')) return;
  autoTrackingInitialized = true;

  // Expose global tracker bridge for Astro inline scripts & components
  (window as unknown as { fixlankaTrack?: typeof trackEvent }).fixlankaTrack = trackEvent;

  const pageLoadTime = performance.now();

  // 1. Initial Page View
  trackEvent('page_view', {
    metadata: {
      title: document.title.slice(0, 140),
    },
  });

  // 2. Live Presence Heartbeat (every 30s while tab is visible)
  const heartbeatTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      trackEvent('heartbeat', {
        durationMs: Math.round(performance.now() - pageLoadTime),
      });
    }
  }, 30_000);

  window.addEventListener('pagehide', () => {
    window.clearInterval(heartbeatTimer);
  });

  // 3. Throttled Client Error Telemetry (max 3 per page load, zero file content)
  let errorCount = 0;
  window.addEventListener('error', (evt) => {
    if (errorCount >= 3) return;
    errorCount++;
    const toolSlug =
      document.querySelector('[data-tool-slug]')?.getAttribute('data-tool-slug') || undefined;
    trackEvent(toolSlug ? 'tool_error' : 'client_error', {
      toolSlug,
      errorMessage: evt.message || 'Unhandled runtime error',
      metadata: {
        filename: evt.filename ? evt.filename.split('/').pop() : undefined,
        lineno: evt.lineno,
        colno: evt.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (evt) => {
    if (errorCount >= 3) return;
    errorCount++;
    const toolSlug =
      document.querySelector('[data-tool-slug]')?.getAttribute('data-tool-slug') || undefined;
    const reason =
      evt.reason instanceof Error
        ? evt.reason.message
        : typeof evt.reason === 'string'
          ? evt.reason
          : 'Unhandled promise rejection';
    trackEvent(toolSlug ? 'tool_error' : 'client_error', {
      toolSlug,
      errorMessage: reason,
    });
  });

  // 4. Outbound links & CTA click tracking
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const cta = target?.closest('[data-track-cta]');
      if (cta) {
        const label = cta.getAttribute('data-track-cta') || '';
        trackEvent('cta_clicked', { metadata: { cta: label.slice(0, 80) } });
      }

      const link = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (/^https?:\/\//i.test(href)) {
        try {
          const url = new URL(href);
          if (url.hostname && url.hostname !== window.location.hostname) {
            trackEvent('outbound_click', {
              metadata: { target_host: url.hostname, target_url: href.slice(0, 200) },
            });
          }
        } catch {
          // ignore invalid URL
        }
      }
    },
    { passive: true }
  );
}
