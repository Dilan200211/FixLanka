import React, { useState } from 'react';
import {
  Activity,
  Download,
  Eye,
  Globe,
  Layers,
  MousePointerClick,
  Users,
} from 'lucide-react';
import type { TrackingEventRow, TrackingSessionRow } from '../../../lib/supabase/client';
import {
  downloadCsv,
  downloadJson,
  type AnalyticsSummary,
  type DateRangeKey,
} from '../adminUtils';
import {
  KpiCard,
  RankedBreakdownCard,
  TimeSeriesAreaChart,
} from '../components/AnalyticsCharts';

export default function OverviewAnalyticsTab({
  summary,
  sessions,
  events,
  registeredUsersCount,
  range,
}: {
  summary: AnalyticsSummary;
  sessions: TrackingSessionRow[];
  events: TrackingEventRow[];
  registeredUsersCount: number;
  range: DateRangeKey;
}) {
  const [chartMetric, setChartMetric] = useState<'pageViews' | 'sessions' | 'toolRuns'>('pageViews');

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-dark-text">Executive Traffic &amp; Usage Overview</h2>
          <p className="text-xs text-dark-muted">
            First-party privacy-safe telemetry across {sessions.length} sessions and {events.length} events ({range.toUpperCase()})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `fixlanka-sessions-${range}.csv`,
                sessions as unknown as Record<string, unknown>[]
              )
            }
            disabled={sessions.length === 0}
            className="btn btn-ghost btn-sm disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export Sessions CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadJson(`fixlanka-analytics-summary-${range}.json`, summary)
            }
            className="btn btn-ghost btn-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Export Summary JSON
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          label="Live Active"
          value={summary.liveActiveSessions.length}
          subtext="Active in last 5 min"
          pulse
          accent
          icon={<Activity className="w-4 h-4" />}
        />
        <KpiCard
          label="Unique Visitors"
          value={summary.uniqueVisitors.toLocaleString()}
          subtext={`${summary.authenticatedSessions} signed-in sessions`}
          icon={<Users className="w-4 h-4" />}
        />
        <KpiCard
          label="Sessions"
          value={summary.totalSessions.toLocaleString()}
          subtext={`${summary.avgPagesPerSession} pages / session`}
          icon={<Layers className="w-4 h-4" />}
        />
        <KpiCard
          label="Page Views"
          value={summary.totalPageViews.toLocaleString()}
          subtext="Excludes /admin & bots"
          icon={<Eye className="w-4 h-4" />}
        />
        <KpiCard
          label="Tool Completions"
          value={summary.totalToolCompletions.toLocaleString()}
          subtext={`${summary.overallToolConversionPct}% open→complete`}
          icon={<MousePointerClick className="w-4 h-4" />}
        />
        <KpiCard
          label="Workspace Users"
          value={registeredUsersCount.toLocaleString()}
          subtext={`${summary.totalErrors} client errors`}
          icon={<Globe className="w-4 h-4" />}
        />
      </div>

      {/* Interactive Time-Series Area Chart */}
      <TimeSeriesAreaChart
        data={summary.timeSeries}
        metric={chartMetric}
        onMetricChange={setChartMetric}
      />

      {/* Breakdown Grid Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RankedBreakdownCard
          title="Top Visited Pages"
          subtitle="Most viewed tool, guide, and landing routes"
          items={summary.topPages}
        />
        <RankedBreakdownCard
          title="Traffic Sources & Referrers"
          subtitle="External domains referring visitors"
          items={summary.topReferrers}
        />
      </div>

      {/* Breakdown Grid Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <RankedBreakdownCard
          title="Countries & Geo"
          subtitle="Edge CDN country headers (zero raw IPs stored)"
          items={summary.topCountries}
        />
        <RankedBreakdownCard
          title="Devices & Browsers"
          subtitle="Client form factor and browser engine"
          items={[...summary.devices, ...summary.browsers.slice(0, 4)]}
        />
        <RankedBreakdownCard
          title="Operating Systems & UTMs"
          subtitle="Platform distribution and campaign tags"
          items={[...summary.operatingSystems, ...summary.topCampaigns.slice(0, 3)]}
        />
      </div>
    </div>
  );
}
