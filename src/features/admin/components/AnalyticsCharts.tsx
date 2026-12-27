import React, { useState } from 'react';
import type { RankedItem, TimeSeriesBucket } from '../adminUtils';

export function KpiCard({
  label,
  value,
  subtext,
  icon,
  pulse = false,
  accent = false,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  pulse?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="panel p-4 sm:p-5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label flex items-center gap-1.5">
          {pulse && <span className="dot animate-pulse" />}
          {label}
        </span>
        {icon && <span className="text-dark-muted">{icon}</span>}
      </div>
      <div
        className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
        style={accent ? { color: 'var(--accent)' } : undefined}
      >
        {value}
      </div>
      {subtext && <div className="text-[11px] text-dark-muted font-mono">{subtext}</div>}
    </div>
  );
}

export function TimeSeriesAreaChart({
  data,
  metric,
  onMetricChange,
}: {
  data: TimeSeriesBucket[];
  metric: 'pageViews' | 'sessions' | 'toolRuns';
  onMetricChange: (m: 'pageViews' | 'sessions' | 'toolRuns') => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const values = data.map((d) => d[metric]);
  const maxVal = Math.max(1, ...values);
  const width = 760;
  const height = 210;
  const padX = 28;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const points = data.map((d, i) => {
    const x = data.length <= 1 ? width / 2 : padX + (i / (data.length - 1)) * plotW;
    const y = padTop + plotH - (d[metric] / maxVal) * plotH;
    return { x, y, bucket: d };
  });

  const linePath =
    points.length > 0
      ? points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
      : '';

  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${padTop + plotH} L${points[0].x.toFixed(
          1
        )},${padTop + plotH} Z`
      : '';

  const activePoint = hoverIdx != null ? points[hoverIdx] : null;

  return (
    <div className="panel p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-dark-text">Activity Trend</h3>
          <p className="text-xs text-dark-muted">
            {activePoint
              ? `${activePoint.bucket.label}: ${activePoint.bucket.pageViews} views · ${activePoint.bucket.sessions} sessions · ${activePoint.bucket.toolRuns} tool completions`
              : 'Hover points to inspect hourly or daily volume'}
          </p>
        </div>

        <div className="flex rounded-full p-0.5 bg-dark-bg border border-dark-border text-[11px] font-mono">
          {(
            [
              ['pageViews', 'Page Views'],
              ['sessions', 'Sessions'],
              ['toolRuns', 'Tool Runs'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onMetricChange(key)}
              className={`px-3 py-1 rounded-full transition-colors ${
                metric === key ? 'bg-dark-card text-dark-text font-semibold' : 'text-dark-muted hover:text-dark-text'
              }`}
              style={metric === key ? { color: 'var(--accent)' } : undefined}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-xs text-dark-muted">
          No telemetry recorded for this period yet.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-52 select-none"
            role="img"
            aria-label="Traffic and tool usage area chart"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="flChartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              const labelVal = Math.round(ratio * maxVal);
              return (
                <g key={ratio}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    stroke="currentColor"
                    className="text-dark-border"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={4}
                    y={y + 3}
                    className="fill-current text-dark-muted text-[9px] font-mono"
                  >
                    {labelVal}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#flChartGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {points.map((p, idx) => {
              const showLabel =
                points.length <= 10 || idx === 0 || idx === points.length - 1 || idx % Math.ceil(points.length / 7) === 0;
              const isHovered = hoverIdx === idx;
              return (
                <g key={p.bucket.key}>
                  {showLabel && (
                    <text
                      x={p.x}
                      y={height - 8}
                      textAnchor="middle"
                      className="fill-current text-dark-muted text-[9.5px] font-mono"
                    >
                      {p.bucket.label}
                    </text>
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 5 : 3}
                    fill="var(--accent)"
                    className="transition-all"
                  />
                  <rect
                    x={p.x - plotW / Math.max(2, points.length * 2)}
                    y={padTop}
                    width={plotW / Math.max(1, points.length)}
                    height={plotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

export function RankedBreakdownCard({
  title,
  subtitle,
  items,
  emptyText = 'No records in selected window',
}: {
  title: string;
  subtitle?: string;
  items: RankedItem[];
  emptyText?: string;
}) {
  return (
    <div className="panel p-5 space-y-3.5 text-xs">
      <div>
        <h3 className="text-sm font-semibold text-dark-text">{title}</h3>
        {subtitle && <p className="text-[11px] text-dark-muted mt-0.5">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-dark-muted">{emptyText}</div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-dark-text truncate max-w-[70%]" title={item.label}>
                  {item.label}
                </span>
                <span className="font-mono text-dark-muted tabular-nums">
                  {item.count} <span className="text-[10px]">({item.sharePct}%)</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-dark-bg overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(3, Math.min(100, item.sharePct))}%`,
                    backgroundColor: 'var(--accent)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
