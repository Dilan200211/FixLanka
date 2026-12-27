import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { TOOLS } from '../../../data/tools';
import {
  downloadCsv,
  formatDurationMs,
  formatRelativeTime,
  type AnalyticsSummary,
} from '../adminUtils';

export default function ToolFunnelsTab({ summary }: { summary: AnalyticsSummary }) {
  const [sortBy, setSortBy] = useState<'opened' | 'completed' | 'completionRate' | 'errors'>('opened');
  const [filterText, setFilterText] = useState('');

  const toolNameMap = useMemo(() => new Map(TOOLS.map((t) => [t.slug, t.name])), []);

  const sortedFunnels = useMemo(() => {
    const q = filterText.toLowerCase().trim();
    return [...summary.toolFunnels]
      .filter((f) => {
        if (!q) return true;
        const name = (toolNameMap.get(f.toolSlug) || '').toLowerCase();
        return f.toolSlug.toLowerCase().includes(q) || name.includes(q);
      })
      .sort((a, b) => b[sortBy] - a[sortBy]);
  }, [summary.toolFunnels, sortBy, filterText, toolNameMap]);

  return (
    <div className="space-y-6">
      {/* 1. Tool Conversion Funnels Table */}
      <div className="panel overflow-hidden">
        <div className="p-5 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Tool Conversion Funnels (Open → Interact → Complete)
            </h2>
            <p className="text-xs text-dark-muted mt-0.5">
              Measures real utility completion rates and average in-browser processing time across tools
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter tool..."
              className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
            />
            <button
              type="button"
              disabled={sortedFunnels.length === 0}
              onClick={() =>
                downloadCsv(
                  'fixlanka-tool-funnels.csv',
                  sortedFunnels as unknown as Record<string, unknown>[]
                )
              }
              className="btn btn-ghost btn-sm disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-dark-bg border-b border-dark-border font-mono text-[10.5px] uppercase text-dark-muted">
              <tr>
                <th className="py-3 px-4">Tool</th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => setSortBy('opened')}>
                  <span className="inline-flex items-center gap-1">
                    Opened <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-3">Used</th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => setSortBy('completed')}>
                  <span className="inline-flex items-center gap-1">
                    Completed <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => setSortBy('completionRate')}>
                  <span className="inline-flex items-center gap-1">
                    Funnel Conversion <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-3 text-right">Avg Time</th>
                <th className="py-3 px-4 text-right cursor-pointer" onClick={() => setSortBy('errors')}>
                  <span className="inline-flex items-center justify-end gap-1">
                    Errors <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {sortedFunnels.map((f) => (
                <tr key={f.toolSlug} className="hover:bg-dark-raised/40 transition-colors">
                  <td className="py-3 px-4">
                    <a
                      href={`/tools/${f.toolSlug}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-dark-text hover:underline"
                    >
                      {toolNameMap.get(f.toolSlug) || f.toolSlug}
                    </a>
                    <div className="text-[11px] text-dark-muted font-mono">/{f.toolSlug}/</div>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-dark-text">{f.opened}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-dark-secondary">
                    {f.used} <span className="text-[10px] text-dark-muted">({f.useRate}%)</span>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums font-semibold text-dark-text">
                    {f.completed}
                  </td>
                  <td className="py-3 px-4 w-52">
                    <div className="flex items-center gap-2">
                      <div className="flex-grow h-2 rounded-full bg-dark-bg overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(2, f.completionRate)}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums w-11 text-right">
                        {f.completionRate}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[11px] text-dark-muted">
                    {formatDurationMs(f.avgDurationMs)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono">
                    {f.errors > 0 ? (
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400">
                        {f.errors}
                      </span>
                    ) : (
                      <span className="text-dark-muted">0</span>
                    )}
                  </td>
                </tr>
              ))}
              {sortedFunnels.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-dark-muted">
                    No tool funnel telemetry recorded in this window yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Search Intelligence: Top Queries & Zero-Result Feature Gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-sm font-semibold text-dark-text">Top Tool Search Queries</h3>
              <p className="text-[11px] text-dark-muted">Captured from Cmd+K modal and homepage search</p>
            </div>
          </div>

          {summary.topSearches.length === 0 ? (
            <div className="py-6 text-center text-dark-muted">No search queries recorded yet.</div>
          ) : (
            <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border">
              {summary.topSearches.map((s) => (
                <div key={s.query} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-dark-text">&ldquo;{s.query}&rdquo;</span>
                  <span className="font-mono text-dark-muted">
                    {s.count}x · avg {s.avgResults} hits
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-semibold text-dark-text">
                Zero-Result Searches (New Tool Demand)
              </h3>
              <p className="text-[11px] text-dark-muted">
                Keywords visitors searched that returned 0 matching tools
              </p>
            </div>
          </div>

          {summary.zeroResultSearches.length === 0 ? (
            <div className="py-6 text-center text-dark-muted">
              No zero-result searches in this timeframe.
            </div>
          ) : (
            <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-amber-500/25">
              {summary.zeroResultSearches.map((s) => (
                <div key={s.query} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-amber-400">&ldquo;{s.query}&rdquo;</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono">
                    {s.count} requests
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Client & Tool Error Diagnostics */}
      <div className="panel p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <div>
              <h3 className="text-sm font-semibold text-dark-text">
                Client &amp; Tool Runtime Errors ({summary.errorGroups.length})
              </h3>
              <p className="text-[11px] text-dark-muted">
                Grouped runtime exceptions and unhandled rejections (zero user file data)
              </p>
            </div>
          </div>
        </div>

        {summary.errorGroups.length === 0 ? (
          <div className="p-6 rounded-xl bg-dark-bg border border-dark-border text-center text-emerald-400 font-mono">
            0 client or tool runtime errors recorded in this period.
          </div>
        ) : (
          <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-rose-500/25 overflow-hidden">
            {summary.errorGroups.map((err) => (
              <div key={err.signature} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 max-w-3xl">
                  <div className="font-mono text-rose-400 font-medium break-words">
                    {err.message}
                  </div>
                  <div className="text-[11px] font-mono text-dark-muted">
                    Route: {err.path} {err.toolSlug ? `• Tool: ${err.toolSlug}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
                    {err.count}x
                  </span>
                  <span className="text-dark-muted">{formatRelativeTime(err.lastSeen)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
