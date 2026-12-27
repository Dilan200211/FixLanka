import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminRole,
  TrackingEventRow,
  TrackingSessionRow,
} from '../../lib/supabase/client';
import { invalidateSiteSettingsCache } from '../../lib/analytics/tracker';

export { invalidateSiteSettingsCache };

export type DateRangeKey = '24h' | '7d' | '30d' | '90d' | 'all';

export function getRangeCutoffIso(range: DateRangeKey): string | null {
  const now = Date.now();
  switch (range) {
    case '24h':
      return new Date(now - 24 * 3600 * 1000).toISOString();
    case '7d':
      return new Date(now - 7 * 24 * 3600 * 1000).toISOString();
    case '30d':
      return new Date(now - 30 * 24 * 3600 * 1000).toISOString();
    case '90d':
      return new Date(now - 90 * 24 * 3600 * 1000).toISOString();
    case 'all':
      return null;
  }
}

export function canWriteCms(role: AdminRole | null): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'editor';
}

export function isFullAdmin(role: AdminRole | null): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms == null || Number.isNaN(ms) || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  return `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s`;
}

export async function logAdminAction(
  supabase: SupabaseClient | null,
  actor: { id: string; email: string } | null,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  if (!supabase || !actor) return;
  try {
    await supabase.from('admin_audit_logs').insert({
      actor_id: actor.id,
      actor_email: actor.email,
      action,
      entity_type: entityType,
      entity_id: entityId,
      summary,
      details,
    });
  } catch {
    // non-fatal
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const raw =
      val == null
        ? ''
        : typeof val === 'object'
          ? JSON.stringify(val)
          : String(val);
    if (/[",\n]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  };
  const lines = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface TimeSeriesBucket {
  label: string;
  key: string;
  sessions: number;
  pageViews: number;
  toolRuns: number;
}

export interface RankedItem {
  label: string;
  sublabel?: string;
  count: number;
  sharePct: number;
}

export interface ToolFunnelMetric {
  toolSlug: string;
  opened: number;
  used: number;
  completed: number;
  errors: number;
  useRate: number;
  completionRate: number;
  avgDurationMs: number | null;
}

export interface SearchQueryMetric {
  query: string;
  count: number;
  avgResults: number;
}

export interface ErrorGroupMetric {
  signature: string;
  message: string;
  toolSlug: string | null;
  path: string;
  count: number;
  lastSeen: string;
}

export interface AnalyticsSummary {
  liveActiveSessions: TrackingSessionRow[];
  uniqueVisitors: number;
  totalSessions: number;
  totalPageViews: number;
  totalToolCompletions: number;
  totalErrors: number;
  overallToolConversionPct: number;
  avgPagesPerSession: number;
  authenticatedSessions: number;
  timeSeries: TimeSeriesBucket[];
  topPages: RankedItem[];
  topReferrers: RankedItem[];
  topCampaigns: RankedItem[];
  topCountries: RankedItem[];
  devices: RankedItem[];
  browsers: RankedItem[];
  operatingSystems: RankedItem[];
  toolFunnels: ToolFunnelMetric[];
  topSearches: SearchQueryMetric[];
  zeroResultSearches: SearchQueryMetric[];
  errorGroups: ErrorGroupMetric[];
}

function rankMap(map: Map<string, number>, total: number, limit = 10): RankedItem[] {
  const denom = Math.max(1, total);
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      sharePct: Math.round((count / denom) * 1000) / 10,
    }));
}

export function computeAnalyticsSummary(
  sessions: TrackingSessionRow[],
  events: TrackingEventRow[],
  range: DateRangeKey
): AnalyticsSummary {
  const now = Date.now();
  const fiveMinAgo = now - 5 * 60 * 1000;

  const liveActiveSessions = sessions.filter(
    (s) => new Date(s.last_seen_at).getTime() >= fiveMinAgo
  );

  const visitorSet = new Set<string>();
  let totalPageViews = 0;
  let authenticatedSessions = 0;

  const referrerMap = new Map<string, number>();
  const campaignMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  const browserMap = new Map<string, number>();
  const osMap = new Map<string, number>();

  for (const s of sessions) {
    visitorSet.add(s.visitor_id);
    totalPageViews += s.page_views || 0;
    if (s.user_id) authenticatedSessions++;

    const ref = s.referrer_domain || 'Direct / Bookmark';
    referrerMap.set(ref, (referrerMap.get(ref) || 0) + 1);

    if (s.utm_source || s.utm_campaign) {
      const camp = [s.utm_source, s.utm_medium, s.utm_campaign].filter(Boolean).join(' / ');
      campaignMap.set(camp, (campaignMap.get(camp) || 0) + 1);
    }

    const country = s.country || 'Unknown';
    countryMap.set(country, (countryMap.get(country) || 0) + 1);

    const dev = s.device_type || 'desktop';
    deviceMap.set(dev, (deviceMap.get(dev) || 0) + 1);

    const br = s.browser || 'Unknown';
    browserMap.set(br, (browserMap.get(br) || 0) + 1);

    const os = s.os || 'Unknown';
    osMap.set(os, (osMap.get(os) || 0) + 1);
  }

  // Time series buckets
  const hourly = range === '24h';
  const bucketCount = hourly ? 24 : range === '7d' ? 7 : range === '90d' ? 30 : 14;
  const bucketMap = new Map<string, TimeSeriesBucket>();

  if (hourly) {
    for (let i = bucketCount - 1; i >= 0; i--) {
      const d = new Date(now - i * 3600 * 1000);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}`;
      const label = d.toLocaleTimeString([], { hour: '2-digit' });
      bucketMap.set(key, { key, label, sessions: 0, pageViews: 0, toolRuns: 0 });
    }
  } else {
    const stepDays = range === '90d' ? 3 : 1;
    for (let i = bucketCount - 1; i >= 0; i--) {
      const d = new Date(now - i * stepDays * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      bucketMap.set(key, { key, label, sessions: 0, pageViews: 0, toolRuns: 0 });
    }
  }

  const getBucketKey = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    if (hourly) {
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
        d.getUTCDate()
      ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}`;
    }
    return d.toISOString().slice(0, 10);
  };

  for (const s of sessions) {
    const b = bucketMap.get(getBucketKey(s.started_at));
    if (b) {
      b.sessions += 1;
    }
  }

  // Event stream aggregation
  const pageMap = new Map<string, number>();
  const toolAcc = new Map<
    string,
    { opened: number; used: number; completed: number; errors: number; durations: number[] }
  >();
  const searchAcc = new Map<string, { count: number; totalResults: number }>();
  const zeroSearchAcc = new Map<string, number>();
  const errorAcc = new Map<string, ErrorGroupMetric>();

  let totalToolOpens = 0;
  let totalToolCompletions = 0;
  let totalErrors = 0;
  let eventPageViews = 0;

  for (const ev of events) {
    const b = bucketMap.get(getBucketKey(ev.created_at));

    if (ev.event_name === 'page_view') {
      eventPageViews++;
      pageMap.set(ev.path, (pageMap.get(ev.path) || 0) + 1);
      if (b) b.pageViews++;
    }

    if (ev.tool_slug) {
      const entry = toolAcc.get(ev.tool_slug) || {
        opened: 0,
        used: 0,
        completed: 0,
        errors: 0,
        durations: [],
      };
      if (ev.event_name === 'tool_opened') {
        entry.opened++;
        totalToolOpens++;
      } else if (ev.event_name === 'tool_used') {
        entry.used++;
      } else if (ev.event_name === 'tool_completed') {
        entry.completed++;
        totalToolCompletions++;
        if (b) b.toolRuns++;
        if (typeof ev.duration_ms === 'number' && ev.duration_ms > 0) {
          entry.durations.push(ev.duration_ms);
        }
      } else if (ev.event_name === 'tool_error') {
        entry.errors++;
      }
      toolAcc.set(ev.tool_slug, entry);
    }

    if (ev.event_name === 'search_query' && ev.search_query) {
      const q = ev.search_query.toLowerCase().trim();
      if (q) {
        const cur = searchAcc.get(q) || { count: 0, totalResults: 0 };
        cur.count++;
        cur.totalResults += ev.search_results_count ?? 0;
        searchAcc.set(q, cur);

        if ((ev.search_results_count ?? 1) === 0) {
          zeroSearchAcc.set(q, (zeroSearchAcc.get(q) || 0) + 1);
        }
      }
    }

    if (ev.event_name === 'tool_error' || ev.event_name === 'client_error') {
      totalErrors++;
      const msg = (ev.error_message || 'Runtime error').slice(0, 160);
      const sig = `${ev.tool_slug || ev.path}::${msg}`;
      const existing = errorAcc.get(sig);
      if (!existing) {
        errorAcc.set(sig, {
          signature: sig,
          message: msg,
          toolSlug: ev.tool_slug,
          path: ev.path,
          count: 1,
          lastSeen: ev.created_at,
        });
      } else {
        existing.count++;
        if (ev.created_at > existing.lastSeen) existing.lastSeen = ev.created_at;
      }
    }
  }

  const resolvedPageViews = Math.max(totalPageViews, eventPageViews);

  const toolFunnels: ToolFunnelMetric[] = Array.from(toolAcc.entries())
    .map(([toolSlug, m]) => {
      const base = Math.max(1, m.opened);
      const avgDurationMs =
        m.durations.length > 0
          ? Math.round(m.durations.reduce((a, b) => a + b, 0) / m.durations.length)
          : null;
      return {
        toolSlug,
        opened: m.opened,
        used: m.used,
        completed: m.completed,
        errors: m.errors,
        useRate: Math.min(100, Math.round((m.used / base) * 1000) / 10),
        completionRate: Math.min(100, Math.round((m.completed / base) * 1000) / 10),
        avgDurationMs,
      };
    })
    .sort((a, b) => b.opened - a.opened || b.completed - a.completed);

  const topSearches: SearchQueryMetric[] = Array.from(searchAcc.entries())
    .map(([query, v]) => ({
      query,
      count: v.count,
      avgResults: Math.round((v.totalResults / Math.max(1, v.count)) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const zeroResultSearches: SearchQueryMetric[] = Array.from(zeroSearchAcc.entries())
    .map(([query, count]) => ({ query, count, avgResults: 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const errorGroups = Array.from(errorAcc.values())
    .sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0, 25);

  return {
    liveActiveSessions,
    uniqueVisitors: visitorSet.size,
    totalSessions: sessions.length,
    totalPageViews: resolvedPageViews,
    totalToolCompletions,
    totalErrors,
    overallToolConversionPct:
      totalToolOpens > 0 ? Math.min(100, Math.round((totalToolCompletions / totalToolOpens) * 1000) / 10) : 0,
    avgPagesPerSession:
      sessions.length > 0 ? Math.round((resolvedPageViews / sessions.length) * 10) / 10 : 0,
    authenticatedSessions,
    timeSeries: Array.from(bucketMap.values()),
    topPages: rankMap(pageMap, eventPageViews || 1, 10),
    topReferrers: rankMap(referrerMap, sessions.length, 10),
    topCampaigns: rankMap(campaignMap, sessions.length, 8),
    topCountries: rankMap(countryMap, sessions.length, 10),
    devices: rankMap(deviceMap, sessions.length, 5),
    browsers: rankMap(browserMap, sessions.length, 6),
    operatingSystems: rankMap(osMap, sessions.length, 6),
    toolFunnels,
    topSearches,
    zeroResultSearches,
    errorGroups,
  };
}
