import React, { useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Activity,
  Clock,
  Eye,
  Laptop,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AdminRole,
  TrackingEventRow,
  TrackingSessionRow,
  UserProfileRow,
} from '../../../lib/supabase/client';
import {
  formatDurationMs,
  formatRelativeTime,
  isFullAdmin,
  logAdminAction,
} from '../adminUtils';

export default function LiveSessionsTab({
  supabase,
  actor,
  adminRole,
  sessions,
  events,
  liveSessions,
  users,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
}: {
  supabase: SupabaseClient | null;
  actor: { id: string; email: string };
  adminRole: AdminRole | null;
  sessions: TrackingSessionRow[];
  events: TrackingEventRow[];
  liveSessions: TrackingSessionRow[];
  users: UserProfileRow[];
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'authenticated' | 'anonymous' | 'tools' | 'errors'>('all');
  const [selectedSession, setSelectedSession] = useState<TrackingSessionRow | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [purging, setPurging] = useState(false);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const filteredSessions = useMemo(() => {
    const q = query.toLowerCase().trim();
    return sessions.filter((s) => {
      if (filterMode === 'authenticated' && !s.user_id) return false;
      if (filterMode === 'anonymous' && s.user_id) return false;
      if (filterMode === 'tools' && s.tool_runs <= 0) return false;
      if (filterMode === 'errors' && s.errors_count <= 0) return false;

      if (!q) return true;
      const userEmail = s.user_id ? userMap.get(s.user_id)?.email || '' : '';
      return (
        s.visitor_id.toLowerCase().includes(q) ||
        s.session_id.toLowerCase().includes(q) ||
        s.current_path.toLowerCase().includes(q) ||
        s.entry_path.toLowerCase().includes(q) ||
        (s.country || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.referrer_domain || '').toLowerCase().includes(q) ||
        (s.browser || '').toLowerCase().includes(q) ||
        userEmail.toLowerCase().includes(q)
      );
    });
  }, [sessions, query, filterMode, userMap]);

  const selectedTimeline = useMemo(() => {
    if (!selectedSession) return [];
    return events
      .filter((ev) => ev.session_id === selectedSession.session_id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [selectedSession, events]);

  const handlePurgeOldTelemetry = async () => {
    if (!supabase || !isFullAdmin(adminRole)) return;
    if (!confirm('Delete tracking sessions and event logs older than 90 days?')) return;
    setPurging(true);
    const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
    const { error } = await supabase
      .from('tracking_sessions')
      .delete()
      .lt('last_seen_at', cutoff);
    setPurging(false);
    if (error) {
      setStatusMsg(`Purge failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'telemetry.purge',
      'tracking_sessions',
      null,
      'Purged tracking sessions older than 90 days',
      { cutoff }
    );
    setStatusMsg('Old telemetry records (>90 days) purged.');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-dark-text">
          {statusMsg}
        </div>
      )}

      {/* Live Active Visitors Strip */}
      <div className="panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="dot animate-pulse" />
            <div>
              <h2 className="text-sm font-semibold text-dark-text">
                Live Active Visitors ({liveSessions.length})
              </h2>
              <p className="text-xs text-dark-muted">
                Visitors sending heartbeats or page events within the last 5 minutes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoRefresh}
              className={`btn btn-sm ${autoRefresh ? 'btn-primary' : 'btn-ghost'}`}
            >
              <RefreshCw className={`w-3 h-3 ${autoRefresh ? 'animate-spin' : ''}`} />
              {autoRefresh ? 'Live 15s ON' : 'Auto-refresh OFF'}
            </button>
            {isFullAdmin(adminRole) && (
              <button
                type="button"
                disabled={purging}
                onClick={handlePurgeOldTelemetry}
                className="btn btn-ghost btn-sm text-rose-400"
              >
                <Trash2 className="w-3 h-3" />
                Purge &gt;90d
              </button>
            )}
          </div>
        </div>

        {liveSessions.length === 0 ? (
          <div className="p-6 rounded-xl bg-dark-bg border border-dark-border text-center text-xs text-dark-muted">
            No visitors active in the last 5 minutes. Open any tool page in another tab to watch live session telemetry arrive!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {liveSessions.slice(0, 12).map((s) => {
              const user = s.user_id ? userMap.get(s.user_id) : null;
              return (
                <button
                  key={s.session_id}
                  type="button"
                  onClick={() => setSelectedSession(s)}
                  className="p-3.5 rounded-xl bg-dark-bg border border-dark-border hover:border-dark-border-strong text-left space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-dark-text truncate">
                      {s.current_path}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 flex-shrink-0">
                      {formatRelativeTime(s.last_seen_at)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-dark-muted font-mono">
                    <span>{s.country || 'GLOBAL'}</span>
                    <span>•</span>
                    <span>{s.device_type}</span>
                    <span>•</span>
                    <span>{s.browser || 'Browser'}</span>
                    {user && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                        {user.email}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Session Explorer + Timeline Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`${selectedSession ? 'lg:col-span-7' : 'lg:col-span-12'} panel overflow-hidden`}>
          <div className="p-4 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-grow max-w-sm">
              <Search className="w-3.5 h-3.5 text-dark-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search visitor ID, email, path, country, referrer..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
              {(
                [
                  ['all', 'All'],
                  ['authenticated', 'Users'],
                  ['anonymous', 'Anon'],
                  ['tools', 'Used Tool'],
                  ['errors', 'Has Error'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterMode(key)}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    filterMode === key
                      ? 'bg-dark-bg border-dark-border-strong text-dark-text font-semibold'
                      : 'border-transparent text-dark-muted hover:text-dark-text'
                  }`}
                  style={filterMode === key ? { color: 'var(--accent)' } : undefined}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-dark-bg border-b border-dark-border font-mono text-[10.5px] uppercase text-dark-muted sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Visitor / User</th>
                  <th className="py-2.5 px-3">Entry → Current</th>
                  <th className="py-2.5 px-3">Geo &amp; Device</th>
                  <th className="py-2.5 px-3 text-right">Views / Runs</th>
                  <th className="py-2.5 px-4 text-right">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border">
                {filteredSessions.slice(0, 120).map((s) => {
                  const user = s.user_id ? userMap.get(s.user_id) : null;
                  const isSelected = selectedSession?.session_id === s.session_id;
                  return (
                    <tr
                      key={s.session_id}
                      onClick={() => setSelectedSession(s)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-dark-raised/80' : 'hover:bg-dark-raised/40'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {user ? (
                            <UserCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                          ) : s.device_type === 'mobile' ? (
                            <Smartphone className="w-3.5 h-3.5 text-dark-muted flex-shrink-0" />
                          ) : (
                            <Laptop className="w-3.5 h-3.5 text-dark-muted flex-shrink-0" />
                          )}
                          <div>
                            <div className="font-mono font-medium text-dark-text">
                              {user ? user.email : s.visitor_id.slice(0, 14)}
                            </div>
                            <div className="text-[10.5px] text-dark-muted font-mono">
                              {s.referrer_domain || 'direct'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]">
                        <div className="text-dark-text truncate max-w-[200px]">{s.current_path}</div>
                        {s.entry_path !== s.current_path && (
                          <div className="text-dark-muted truncate max-w-[200px]">
                            from {s.entry_path}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-dark-secondary">
                        <div>
                          {s.country || '—'}
                          {s.city ? ` · ${s.city}` : ''}
                        </div>
                        <div className="text-dark-muted">
                          {s.os || 'OS'} · {s.browser || 'Browser'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="text-dark-text">{s.page_views}v</span>
                        {' / '}
                        <span style={{ color: s.tool_runs > 0 ? 'var(--accent)' : undefined }}>
                          {s.tool_runs}t
                        </span>
                        {s.errors_count > 0 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px]">
                            {s.errors_count} err
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-dark-muted whitespace-nowrap">
                        {formatRelativeTime(s.last_seen_at)}
                      </td>
                    </tr>
                  );
                })}
                {filteredSessions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-dark-muted">
                      No matching visitor sessions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Session Chronological Journey Drawer */}
        {selectedSession && (
          <div className="lg:col-span-5 panel p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-dark-border">
              <div>
                <span className="mono-label">Session Journey</span>
                <h3 className="text-sm font-semibold text-dark-text font-mono mt-0.5">
                  {selectedSession.user_id
                    ? userMap.get(selectedSession.user_id)?.email || selectedSession.visitor_id
                    : selectedSession.visitor_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="p-1 text-dark-muted hover:text-dark-text rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono text-[11px]">
              <div className="p-2.5 rounded-lg bg-dark-bg border border-dark-border">
                <div className="text-dark-muted">Device &amp; Screen</div>
                <div className="text-dark-text">
                  {selectedSession.os} / {selectedSession.browser} ({selectedSession.screen_size || '—'})
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-dark-bg border border-dark-border">
                <div className="text-dark-muted">Location &amp; TZ</div>
                <div className="text-dark-text">
                  {selectedSession.country || '—'} {selectedSession.city || ''} · {selectedSession.timezone || '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-dark-bg border border-dark-border">
                <div className="text-dark-muted">Referrer / UTM</div>
                <div className="text-dark-text truncate">
                  {selectedSession.referrer_domain || 'Direct'}{' '}
                  {selectedSession.utm_source ? `(${selectedSession.utm_source})` : ''}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-dark-bg border border-dark-border">
                <div className="text-dark-muted">Started</div>
                <div className="text-dark-text">
                  {new Date(selectedSession.started_at).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="mono-label flex items-center gap-1.5">
                <Clock className="w-3 h-3" />
                Event Timeline ({selectedTimeline.length} events)
              </div>

              <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                {selectedTimeline.map((ev) => {
                  const isError = ev.event_name.includes('error');
                  const isComplete = ev.event_name === 'tool_completed';
                  return (
                    <div
                      key={ev.id}
                      className={`p-3 rounded-xl border space-y-1 ${
                        isError
                          ? 'bg-rose-500/10 border-rose-500/30'
                          : isComplete
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-dark-bg border-dark-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-dark-text">{ev.event_name}</span>
                        <span className="text-dark-muted">
                          {new Date(ev.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-dark-secondary break-all">
                        {ev.path}
                        {ev.tool_slug ? ` · tool:${ev.tool_slug}` : ''}
                        {ev.duration_ms ? ` · ${formatDurationMs(ev.duration_ms)}` : ''}
                      </div>
                      {ev.search_query && (
                        <div className="text-[11px] font-mono text-amber-400">
                          Query: &ldquo;{ev.search_query}&rdquo; ({ev.search_results_count ?? 0} results)
                        </div>
                      )}
                      {ev.error_message && (
                        <div className="text-[11px] font-mono text-rose-400 break-words">
                          {ev.error_message}
                        </div>
                      )}
                    </div>
                  );
                })}
                {selectedTimeline.length === 0 && (
                  <div className="p-4 text-center text-dark-muted bg-dark-bg rounded-xl border border-dark-border">
                    <Activity className="w-4 h-4 mx-auto mb-1" />
                    No discrete events captured in the loaded window for this session.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
