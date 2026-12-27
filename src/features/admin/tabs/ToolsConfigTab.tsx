import React, { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  Megaphone,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Sliders,
  Wrench,
} from 'lucide-react';
import { CATEGORY_LIST } from '../../../data/categories';
import { TOOLS } from '../../../data/tools';
import {
  DEFAULT_GLOBAL_SETTINGS,
  type AdminRole,
  type GlobalSiteSettings,
  type ToolOverrideRow,
} from '../../../lib/supabase/client';
import {
  canWriteCms,
  invalidateSiteSettingsCache,
  isFullAdmin,
  logAdminAction,
} from '../adminUtils';

export default function ToolsConfigTab({
  supabase,
  actor,
  adminRole,
  siteSettings,
  toolOverrides,
  onReload,
}: {
  supabase: SupabaseClient | null;
  actor: { id: string; email: string };
  adminRole: AdminRole | null;
  siteSettings: GlobalSiteSettings;
  toolOverrides: ToolOverrideRow[];
  onReload: () => Promise<void>;
}) {
  const [settingsForm, setSettingsForm] = useState<GlobalSiteSettings>(
    siteSettings || DEFAULT_GLOBAL_SETTINGS
  );
  const [toolSearch, setToolSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<{
    availability_status: 'available' | 'maintenance' | 'hidden';
    featured: boolean;
    badge_text: string;
    notice_message: string;
    max_file_size_mb: string;
  }>({
    availability_status: 'available',
    featured: false,
    badge_text: '',
    notice_message: '',
    max_file_size_mb: '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  const overrideMap = useMemo(
    () => new Map(toolOverrides.map((o) => [o.tool_slug, o])),
    [toolOverrides]
  );

  const canEditGlobal = isFullAdmin(adminRole);
  const canEditTools = canWriteCms(adminRole);

  const filteredTools = useMemo(() => {
    const q = toolSearch.toLowerCase().trim();
    return TOOLS.filter((t) => {
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q)
      );
    });
  }, [toolSearch, catFilter]);

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !canEditGlobal) return;
    setBusy(true);
    setMsg('');
    const { error } = await supabase.from('site_settings').upsert(
      {
        key: 'global',
        value_json: settingsForm,
        updated_by: actor.id,
      },
      { onConflict: 'key' }
    );
    setBusy(false);
    if (error) {
      setMsg(`Failed to save site settings: ${error.message}`);
      return;
    }
    invalidateSiteSettingsCache();
    await logAdminAction(
      supabase,
      actor,
      'settings.update',
      'site_settings',
      'global',
      'Updated global site announcements and telemetry flags',
      settingsForm as unknown as Record<string, unknown>
    );
    setMsg('Global site settings & announcement banner updated live.');
    await onReload();
  };

  const openToolEditor = (slug: string, defaultFeatured: boolean) => {
    const existing = overrideMap.get(slug);
    setEditingSlug(slug);
    setOverrideDraft({
      availability_status: existing?.availability_status || 'available',
      featured: existing?.featured ?? defaultFeatured,
      badge_text: existing?.badge_text || '',
      notice_message: existing?.notice_message || '',
      max_file_size_mb: existing?.max_file_size_mb ? String(existing.max_file_size_mb) : '',
    });
  };

  const handleSaveToolOverride = async (slug: string) => {
    if (!supabase || !canEditTools) return;
    setBusy(true);
    setMsg('');
    const payload = {
      tool_slug: slug,
      availability_status: overrideDraft.availability_status,
      featured: overrideDraft.featured,
      badge_text: overrideDraft.badge_text.trim() || null,
      notice_message: overrideDraft.notice_message.trim() || null,
      max_file_size_mb: overrideDraft.max_file_size_mb
        ? Math.max(1, Number(overrideDraft.max_file_size_mb))
        : null,
      updated_by: actor.id,
    };
    const { error } = await supabase
      .from('tool_overrides')
      .upsert(payload, { onConflict: 'tool_slug' });
    setBusy(false);
    if (error) {
      setMsg(`Failed to save tool override: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'tool.override',
      'tool_overrides',
      slug,
      `Updated live configuration for tool /tools/${slug}/ (${payload.availability_status})`,
      payload
    );
    setEditingSlug(null);
    setMsg(`Saved live override for ${slug}.`);
    await onReload();
  };

  const handleResetToolOverride = async (slug: string) => {
    if (!supabase || !canEditTools) return;
    setBusy(true);
    const { error } = await supabase.from('tool_overrides').delete().eq('tool_slug', slug);
    setBusy(false);
    if (error) {
      setMsg(`Reset failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'tool.override_reset',
      'tool_overrides',
      slug,
      `Reset tool /tools/${slug}/ back to static defaults`
    );
    setEditingSlug(null);
    setMsg(`Reset ${slug} to static code defaults.`);
    await onReload();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-dark-text">
          {msg}
        </div>
      )}

      {/* 1. Global Site Banner & Feature Switches */}
      <form onSubmit={handleSaveGlobalSettings} className="panel p-6 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <Megaphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Global Announcement Banner &amp; Platform Switches
            </h2>
            <p className="text-dark-muted mt-0.5">
              Update site-wide announcements, maintenance notices, and telemetry rules without redeploying
            </p>
          </div>
          {canEditGlobal && (
            <button type="submit" disabled={busy} className="btn btn-primary">
              <Save className="w-3.5 h-3.5" />
              Save Global Config
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Announcement Configuration */}
          <div className="p-4 rounded-xl bg-dark-bg border border-dark-border space-y-3.5">
            <label className="flex items-center justify-between gap-2 font-semibold text-dark-text cursor-pointer">
              <span>Enable Site-Wide Announcement Banner</span>
              <input
                type="checkbox"
                disabled={!canEditGlobal}
                checked={settingsForm.announcement_enabled}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, announcement_enabled: e.target.checked }))
                }
                className="w-4 h-4 accent-lime-500"
              />
            </label>

            <div>
              <label className="block text-dark-muted mb-1">Banner Message</label>
              <input
                type="text"
                disabled={!canEditGlobal}
                placeholder="New: SVG to PNG & UUID Generator tools are now live!"
                value={settingsForm.announcement_text}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, announcement_text: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-lg bg-dark-card border border-dark-border text-dark-text"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-dark-muted mb-1">CTA URL (optional)</label>
                <input
                  type="text"
                  disabled={!canEditGlobal}
                  placeholder="/tools/"
                  value={settingsForm.announcement_link_url}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, announcement_link_url: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text font-mono"
                />
              </div>
              <div>
                <label className="block text-dark-muted mb-1">CTA Label</label>
                <input
                  type="text"
                  disabled={!canEditGlobal}
                  placeholder="Try it now"
                  value={settingsForm.announcement_link_label}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, announcement_link_label: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text"
                />
              </div>
              <div>
                <label className="block text-dark-muted mb-1">Visual Style</label>
                <select
                  disabled={!canEditGlobal}
                  value={settingsForm.announcement_variant}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      announcement_variant: e.target.value as 'accent' | 'info' | 'warning',
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text"
                >
                  <option value="accent">Graphite &amp; Lime</option>
                  <option value="info">Info Blue</option>
                  <option value="warning">Warning Amber</option>
                </select>
              </div>
            </div>
          </div>

          {/* Platform Toggles */}
          <div className="p-4 rounded-xl bg-dark-bg border border-dark-border space-y-3">
            <div className="font-semibold text-dark-text flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Telemetry, Accounts &amp; Maintenance Switches
            </div>

            {(
              [
                ['tracking_enabled', 'First-Party Visitor & Funnel Telemetry', 'Collects anonymous sessions, views, and tool completions'],
                ['track_searches', 'Search Query Intelligence', 'Logs sanitized Cmd+K and hero search terms'],
                ['track_errors', 'Client Runtime Error Capture', 'Captures throttled unhandled JS exceptions on tool pages'],
                ['allow_public_signups', 'Allow Public Workspace Sign-Ups', 'Lets visitors create optional /account/ profiles'],
                ['maintenance_mode', 'Global Maintenance Notice Banner', 'Displays an amber maintenance banner across all pages'],
              ] as const
            ).map(([field, title, desc]) => (
              <label
                key={field}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-dark-border last:border-0 cursor-pointer"
              >
                <div>
                  <div className="font-medium text-dark-text">{title}</div>
                  <div className="text-[11px] text-dark-muted">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEditGlobal}
                  checked={Boolean(settingsForm[field])}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, [field]: e.target.checked }))
                  }
                  className="w-4 h-4 accent-lime-500"
                />
              </label>
            ))}

            {settingsForm.maintenance_mode && (
              <input
                type="text"
                disabled={!canEditGlobal}
                value={settingsForm.maintenance_message}
                onChange={(e) =>
                  setSettingsForm((p) => ({ ...p, maintenance_message: e.target.value }))
                }
                placeholder="Maintenance banner text..."
                className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-amber-500/35 text-dark-text"
              />
            )}
          </div>
        </div>
      </form>

      {/* 2. Dynamic Tool Registry */}
      <div className="panel overflow-hidden">
        <div className="p-5 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <Wrench className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Dynamic Tool Registry ({TOOLS.length} Tools · {toolOverrides.length} Live Overrides)
            </h2>
            <p className="text-xs text-dark-muted mt-0.5">
              Put individual tools into maintenance mode, attach custom notices, or add live badges instantly
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-dark-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={toolSearch}
                onChange={(e) => setToolSearch(e.target.value)}
                placeholder="Search tools..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
            >
              <option value="all">All categories</option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="divide-y divide-dark-border text-xs">
          {filteredTools.map((tool) => {
            const ov = overrideMap.get(tool.slug);
            const status = ov?.availability_status || tool.availabilityStatus;
            const isFeatured = ov?.featured ?? tool.featured;
            const isEditing = editingSlug === tool.slug;

            return (
              <div key={tool.slug} className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/tools/${tool.slug}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-dark-text hover:underline"
                      >
                        {tool.name}
                      </a>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                          status === 'available'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : status === 'maintenance'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {status}
                      </span>
                      {isFeatured && (
                        <span className="px-2 py-0.5 rounded bg-dark-bg border border-dark-border font-mono text-[10px]" style={{ color: 'var(--accent)' }}>
                          FEATURED
                        </span>
                      )}
                      {ov?.badge_text && (
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-400 font-mono text-[10px]">
                          {ov.badge_text}
                        </span>
                      )}
                      {ov && (
                        <span className="text-[10px] font-mono text-amber-400">
                          • Live override active
                        </span>
                      )}
                    </div>
                    <div className="text-dark-muted font-mono text-[11px]">
                      /tools/{tool.slug}/ • {tool.category} • Max{' '}
                      {ov?.max_file_size_mb ? `${ov.max_file_size_mb} MB` : tool.maxFileSizeFormatted}
                    </div>
                    {ov?.notice_message && (
                      <div className="text-[11px] text-amber-400">
                        Notice: &ldquo;{ov.notice_message}&rdquo;
                      </div>
                    )}
                  </div>

                  {canEditTools && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          isEditing
                            ? setEditingSlug(null)
                            : openToolEditor(tool.slug, tool.featured)
                        }
                        className="btn btn-ghost btn-sm"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        {isEditing ? 'Cancel' : 'Configure'}
                      </button>
                      {ov && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResetToolOverride(tool.slug)}
                          className="btn btn-ghost btn-sm text-rose-400"
                          title="Reset to static default"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="p-4 rounded-xl bg-dark-bg border border-dark-border-strong grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-dark-muted mb-1">Availability Status</label>
                      <select
                        value={overrideDraft.availability_status}
                        onChange={(e) =>
                          setOverrideDraft((p) => ({
                            ...p,
                            availability_status: e.target.value as
                              | 'available'
                              | 'maintenance'
                              | 'hidden',
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text"
                      >
                        <option value="available">Available (Live)</option>
                        <option value="maintenance">Maintenance Mode</option>
                        <option value="hidden">Hidden / Disabled</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-dark-muted mb-1">Live Pill Badge (optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. UPDATED, BETA"
                        value={overrideDraft.badge_text}
                        onChange={(e) =>
                          setOverrideDraft((p) => ({ ...p, badge_text: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-dark-muted mb-1">Max File Size Override (MB)</label>
                      <input
                        type="number"
                        min={1}
                        max={2048}
                        placeholder={tool.maxFileSizeFormatted}
                        value={overrideDraft.max_file_size_mb}
                        onChange={(e) =>
                          setOverrideDraft((p) => ({ ...p, max_file_size_mb: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text font-mono"
                      />
                    </div>

                    <label className="flex items-center gap-2 pb-2 text-dark-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overrideDraft.featured}
                        onChange={(e) =>
                          setOverrideDraft((p) => ({ ...p, featured: e.target.checked }))
                        }
                        className="w-4 h-4 accent-lime-500"
                      />
                      <span>Featured Tool</span>
                    </label>

                    <div className="md:col-span-3">
                      <label className="block text-dark-muted mb-1">
                        Per-Tool Notice / Maintenance Explanation (shown above workspace)
                      </label>
                      <input
                        type="text"
                        placeholder="Optional message shown to visitors on this tool page..."
                        value={overrideDraft.notice_message}
                        onChange={(e) =>
                          setOverrideDraft((p) => ({ ...p, notice_message: e.target.value }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-dark-card border border-dark-border text-dark-text"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveToolOverride(tool.slug)}
                      className="btn btn-primary"
                    >
                      Save Tool Config
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
