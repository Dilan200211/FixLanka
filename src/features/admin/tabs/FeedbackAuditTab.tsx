import React, { useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Download,
  FileSearch,
  History,
  Inbox,
  Mail,
  Search,
  Trash2,
} from 'lucide-react';
import { CATEGORY_LIST } from '../../../data/categories';
import { TOOLS } from '../../../data/tools';
import type {
  AdminAuditLogRow,
  AdminRole,
  ContactSubmissionRow,
  SupabaseArticleRow,
} from '../../../lib/supabase/client';
import {
  canWriteCms,
  downloadCsv,
  formatRelativeTime,
  isFullAdmin,
  logAdminAction,
} from '../adminUtils';

export default function FeedbackAuditTab({
  supabase,
  actor,
  adminRole,
  submissions,
  auditLogs,
  articles,
  sitemapUrlCount,
  onReload,
}: {
  supabase: SupabaseClient | null;
  actor: { id: string; email: string };
  adminRole: AdminRole | null;
  submissions: ContactSubmissionRow[];
  auditLogs: AdminAuditLogRow[];
  articles: SupabaseArticleRow[];
  sitemapUrlCount: number | null;
  onReload: () => Promise<void>;
}) {
  const [section, setSection] = useState<'inbox' | 'seo' | 'audit'>('inbox');
  const [inboxFilter, setInboxFilter] = useState<string>('all');
  const [auditQuery, setAuditQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const canWrite = canWriteCms(adminRole);
  const canDelete = isFullAdmin(adminRole);

  const filteredSubmissions = useMemo(() => {
    if (inboxFilter === 'all') return submissions;
    return submissions.filter((s) => s.status === inboxFilter || s.subject === inboxFilter);
  }, [submissions, inboxFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.toLowerCase().trim();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actor_email.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.entity_type.toLowerCase().includes(q)
    );
  }, [auditLogs, auditQuery]);

  // Live Technical SEO & Content Coverage Diagnostics
  const seoDiagnostics = useMemo(() => {
    const issues: { severity: 'warn' | 'info'; target: string; detail: string }[] = [];

    for (const t of TOOLS) {
      const seoTitle = t.seoTitle || '';
      const seoDesc = t.seoDescription || '';
      if (seoTitle.length > 65) {
        issues.push({
          severity: 'warn',
          target: `/tools/${t.slug}/`,
          detail: `SEO title is ${seoTitle.length} chars (>65)`,
        });
      }
      if (seoDesc.length < 80 || seoDesc.length > 165) {
        issues.push({
          severity: 'warn',
          target: `/tools/${t.slug}/`,
          detail: `SEO description is ${seoDesc.length} chars (recommended 80–165)`,
        });
      }
      if ((t.relatedArticles || []).length === 0) {
        issues.push({
          severity: 'info',
          target: `/tools/${t.slug}/`,
          detail: 'No related guide linked yet in tool definition',
        });
      }
    }

    for (const a of articles.filter((x) => x.status === 'published')) {
      const title = a.seo_title || a.title || '';
      if (title.length > 65) {
        issues.push({
          severity: 'warn',
          target: `/blog/${a.slug}/`,
          detail: `Published CMS title is ${title.length} chars (>65)`,
        });
      }
      if ((a.related_tools || []).length === 0) {
        issues.push({
          severity: 'info',
          target: `/blog/${a.slug}/`,
          detail: 'Published CMS article links 0 related tools',
        });
      }
    }

    return issues;
  }, [articles]);

  const handleUpdateSubmission = async (
    item: ContactSubmissionRow,
    patch: Partial<Pick<ContactSubmissionRow, 'status' | 'priority' | 'admin_notes'>>
  ) => {
    if (!supabase || !canWrite) return;
    setBusy(true);
    const updatePayload = {
      ...patch,
      ...(patch.status === 'resolved' ? { resolved_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabase
      .from('contact_submissions')
      .update(updatePayload)
      .eq('id', item.id);
    setBusy(false);
    if (error) {
      setMsg(`Update failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'feedback.update',
      'contact_submissions',
      item.id,
      `Updated feedback from ${item.email} (${patch.status || item.status})`,
      updatePayload
    );
    setMsg(`Updated ticket from ${item.name}.`);
    await onReload();
  };

  const handleDeleteSubmission = async (item: ContactSubmissionRow) => {
    if (!supabase || !canDelete || !confirm('Delete this feedback submission permanently?')) return;
    setBusy(true);
    const { error } = await supabase.from('contact_submissions').delete().eq('id', item.id);
    setBusy(false);
    if (error) {
      setMsg(`Delete failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'feedback.delete',
      'contact_submissions',
      item.id,
      `Deleted feedback ticket from ${item.email}`
    );
    setMsg('Submission deleted.');
    await onReload();
  };

  const newCount = submissions.filter((s) => s.status === 'new').length;

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-dark-text">
          {msg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection('inbox')}
          className={`btn btn-sm ${section === 'inbox' ? 'btn-primary' : 'btn-ghost'}`}
        >
          <Inbox className="w-3.5 h-3.5" />
          Feedback Inbox ({newCount} new / {submissions.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('seo')}
          className={`btn btn-sm ${section === 'seo' ? 'btn-primary' : 'btn-ghost'}`}
        >
          <FileSearch className="w-3.5 h-3.5" />
          SEO &amp; Content Health
        </button>
        <button
          type="button"
          onClick={() => setSection('audit')}
          className={`btn btn-sm ${section === 'audit' ? 'btn-primary' : 'btn-ghost'}`}
        >
          <History className="w-3.5 h-3.5" />
          Admin Audit Log ({auditLogs.length})
        </button>
      </div>

      {/* SECTION 1: FEEDBACK INBOX */}
      {section === 'inbox' && (
        <div className="panel overflow-hidden text-xs">
          <div className="p-4 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-dark-text">
                User Contact &amp; Feature Request Inbox
              </h2>
              <p className="text-[11px] text-dark-muted">
                Direct submissions from <code className="font-mono">/contact/</code>
              </p>
            </div>
            <select
              value={inboxFilter}
              onChange={(e) => setInboxFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
            >
              <option value="all">All ({submissions.length})</option>
              <option value="new">New ({newCount})</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="archived">Archived</option>
              <option value="feature">Type: Tool Request</option>
              <option value="bug">Type: Bug Report</option>
            </select>
          </div>

          <div className="divide-y divide-dark-border">
            {filteredSubmissions.map((item) => {
              const noteVal = noteDrafts[item.id] ?? item.admin_notes ?? '';
              return (
                <div key={item.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-dark-text text-sm">{item.name}</span>
                        <span className="font-mono text-dark-muted">&lt;{item.email}&gt;</span>
                        <span className="px-2 py-0.5 rounded bg-dark-bg border border-dark-border font-mono text-[10px] uppercase">
                          {item.subject}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                            item.status === 'new'
                              ? 'bg-amber-500/15 text-amber-400'
                              : item.status === 'resolved'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-sky-500/15 text-sky-400'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-dark-muted mt-0.5">
                        {new Date(item.created_at).toLocaleString()}{' '}
                        {item.visitor_id ? `• Visitor: ${item.visitor_id.slice(0, 14)}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${item.email}?subject=${encodeURIComponent(
                          `Re: FixLanka Tools (${item.subject})`
                        )}`}
                        className="btn btn-ghost btn-sm"
                      >
                        <Mail className="w-3 h-3" /> Reply
                      </a>
                      {canWrite && (
                        <>
                          <select
                            value={item.status}
                            disabled={busy}
                            onChange={(e) =>
                              handleUpdateSubmission(item, {
                                status: e.target.value as ContactSubmissionRow['status'],
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono text-[11px]"
                          >
                            <option value="new">new</option>
                            <option value="in_progress">in_progress</option>
                            <option value="resolved">resolved</option>
                            <option value="archived">archived</option>
                          </select>
                          <select
                            value={item.priority}
                            disabled={busy}
                            onChange={(e) =>
                              handleUpdateSubmission(item, {
                                priority: e.target.value as ContactSubmissionRow['priority'],
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono text-[11px]"
                          >
                            <option value="low">low</option>
                            <option value="normal">normal</option>
                            <option value="high">high</option>
                          </select>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSubmission(item)}
                          className="text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="p-3.5 rounded-xl bg-dark-bg border border-dark-border text-dark-text whitespace-pre-wrap leading-relaxed">
                    {item.message}
                  </p>

                  {canWrite && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Internal admin note..."
                        value={noteVal}
                        onChange={(e) =>
                          setNoteDrafts((p) => ({ ...p, [item.id]: e.target.value }))
                        }
                        className="flex-grow px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdateSubmission(item, { admin_notes: noteVal })}
                        className="btn btn-ghost btn-sm"
                      >
                        Save Note
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredSubmissions.length === 0 && (
              <div className="p-10 text-center text-dark-muted">
                No feedback messages in this queue.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: LIVE SEO & CONTENT COVERAGE */}
      {section === 'seo' && (
        <div className="space-y-6 text-xs">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="panel p-4">
              <div className="mono-label">Indexed Tools</div>
              <div className="text-2xl font-semibold text-dark-text mt-1">{TOOLS.length}</div>
            </div>
            <div className="panel p-4">
              <div className="mono-label">Tool Categories</div>
              <div className="text-2xl font-semibold text-dark-text mt-1">{CATEGORY_LIST.length}</div>
            </div>
            <div className="panel p-4">
              <div className="mono-label">Live Sitemap URLs</div>
              <div className="text-2xl font-semibold text-dark-text mt-1">
                {sitemapUrlCount ?? '—'}
              </div>
            </div>
            <div className="panel p-4">
              <div className="mono-label">Content Hints</div>
              <div className="text-2xl font-semibold text-dark-text mt-1">
                {seoDiagnostics.length}
              </div>
            </div>
          </div>

          <div className="panel p-5 space-y-3">
            <h3 className="text-sm font-semibold text-dark-text">
              Automated Content &amp; Metadata Diagnostics
            </h3>
            {seoDiagnostics.length === 0 ? (
              <div className="p-4 rounded-xl bg-dark-bg border border-dark-border text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Every tool and published CMS article satisfies title, meta description, and internal linking checks!
              </div>
            ) : (
              <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border max-h-96 overflow-y-auto">
                {seoDiagnostics.map((d, i) => (
                  <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                          d.severity === 'warn'
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {d.severity}
                      </span>
                      <span className="font-mono text-dark-text">{d.target}</span>
                    </div>
                    <span className="text-dark-secondary">{d.detail}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-dark-muted pt-1">
              Build-time full HTML crawler check: run <code className="font-mono">npm run seo:audit</code> after <code className="font-mono">npm run build</code> to verify zero broken links, single H1s, JSON-LD validity, and zero orphan pages.
            </p>
          </div>
        </div>
      )}

      {/* SECTION 3: IMMUTABLE ADMIN AUDIT LOG */}
      {section === 'audit' && (
        <div className="panel overflow-hidden text-xs">
          <div className="p-4 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-grow max-w-sm">
              <Search className="w-3.5 h-3.5 text-dark-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Filter by actor email, action, or summary..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
              />
            </div>

            <button
              type="button"
              disabled={filteredAuditLogs.length === 0}
              onClick={() =>
                downloadCsv(
                  'fixlanka-admin-audit-log.csv',
                  filteredAuditLogs as unknown as Record<string, unknown>[]
                )
              }
              className="btn btn-ghost btn-sm disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              Export Audit CSV
            </button>
          </div>

          <div className="divide-y divide-dark-border max-h-[540px] overflow-y-auto">
            {filteredAuditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded bg-dark-bg border border-dark-border font-mono text-[10.5px]"
                      style={{ color: 'var(--accent)' }}
                    >
                      {log.action}
                    </span>
                    <span className="font-semibold text-dark-text">{log.summary}</span>
                  </div>
                  <div className="text-[11px] font-mono text-dark-muted">
                    Actor: {log.actor_email} • Entity: {log.entity_type}
                    {log.entity_id ? ` (${log.entity_id})` : ''}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-dark-muted">
                  {formatRelativeTime(log.created_at)}
                </span>
              </div>
            ))}
            {filteredAuditLogs.length === 0 && (
              <div className="p-10 text-center text-dark-muted">
                No admin audit entries recorded yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
