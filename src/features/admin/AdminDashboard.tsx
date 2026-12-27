import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  Inbox,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  DEFAULT_GLOBAL_SETTINGS,
  getSupabaseClient,
  isSupabaseConfigured,
  type AdminAuditLogRow,
  type AdminRole,
  type CmsAdminRow,
  type ContactSubmissionRow,
  type GlobalSiteSettings,
  type SupabaseArticleRow,
  type ToolOverrideRow,
  type TrackingEventRow,
  type TrackingSessionRow,
  type UserProfileRow,
} from '../../lib/supabase/client';
import {
  computeAnalyticsSummary,
  getRangeCutoffIso,
  type DateRangeKey,
} from './adminUtils';
import OverviewAnalyticsTab from './tabs/OverviewAnalyticsTab';
import LiveSessionsTab from './tabs/LiveSessionsTab';
import ToolFunnelsTab from './tabs/ToolFunnelsTab';
import UsersRolesTab from './tabs/UsersRolesTab';
import ToolsConfigTab from './tabs/ToolsConfigTab';
import CmsStudioTab from './tabs/CmsStudioTab';
import FeedbackAuditTab from './tabs/FeedbackAuditTab';

type AdminTabId =
  | 'overview'
  | 'sessions'
  | 'funnels'
  | 'users'
  | 'tools'
  | 'cms'
  | 'feedback';

class TabErrorBoundary extends React.Component<
  { tabKey: string; children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { tabKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { tabKey: string }) {
    if (prevProps.tabKey !== this.props.tabKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="panel p-6 border-rose-500/35 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-rose-400">
            Module failed to render
          </h3>
          <p className="font-mono text-dark-secondary break-words">
            {this.state.error.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="btn btn-ghost btn-sm"
          >
            Retry module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AdminDashboard() {
  const supabase = useMemo(() => getSupabaseClient(), []);

  const [tab, setTab] = useState<AdminTabId>('overview');
  const [range, setRange] = useState<DateRangeKey>('7d');
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Auth & RBAC state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionUser, setSessionUser] = useState<{ id: string; email: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Loaded Datasets
  const [sessions, setSessions] = useState<TrackingSessionRow[]>([]);
  const [events, setEvents] = useState<TrackingEventRow[]>([]);
  const [users, setUsers] = useState<UserProfileRow[]>([]);
  const [admins, setAdmins] = useState<CmsAdminRow[]>([]);
  const [toolOverrides, setToolOverrides] = useState<ToolOverrideRow[]>([]);
  const [siteSettings, setSiteSettings] = useState<GlobalSiteSettings>(DEFAULT_GLOBAL_SETTINGS);
  const [articles, setArticles] = useState<SupabaseArticleRow[]>([]);
  const [submissions, setSubmissions] = useState<ContactSubmissionRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>([]);
  const [sitemapUrlCount, setSitemapUrlCount] = useState<number | null>(null);
  const [migrationPending, setMigrationPending] = useState(false);

  const verifyAdminRole = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from('cms_admins')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      if (error || !data) {
        setIsAdmin(false);
        setAdminRole(null);
        return;
      }
      setIsAdmin(true);
      setAdminRole(data.role as AdminRole);
    },
    [supabase]
  );

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (user && user.email) {
        setSessionUser({ id: user.id, email: user.email });
        await verifyAdminRole(user.id);
      } else {
        setSessionUser(null);
        setIsAdmin(false);
      }
      setAuthChecked(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_evt, session) => {
      const user = session?.user;
      if (user && user.email) {
        setSessionUser({ id: user.id, email: user.email });
        await verifyAdminRole(user.id);
      } else {
        setSessionUser(null);
        setIsAdmin(false);
        setAdminRole(null);
      }
      setAuthChecked(true);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [supabase, verifyAdminRole]);

  const loadAllAdminData = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setRefreshing(true);
    const cutoff = getRangeCutoffIso(range);

    let sessionsQuery = supabase
      .from('tracking_sessions')
      .select('*')
      .order('last_seen_at', { ascending: false })
      .limit(1500);
    if (cutoff) sessionsQuery = sessionsQuery.gte('last_seen_at', cutoff);

    let eventsQuery = supabase
      .from('tracking_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(4000);
    if (cutoff) eventsQuery = eventsQuery.gte('created_at', cutoff);

    const [
      sessionsRes,
      eventsRes,
      usersRes,
      adminsRes,
      overridesRes,
      settingsRes,
      articlesRes,
      submissionsRes,
      auditRes,
    ] = await Promise.all([
      sessionsQuery,
      eventsQuery,
      supabase.from('user_profiles').select('*').order('last_seen_at', { ascending: false }).limit(500),
      supabase.from('cms_admins').select('*').order('created_at', { ascending: true }),
      supabase.from('tool_overrides').select('*'),
      supabase.from('site_settings').select('value_json').eq('key', 'global').maybeSingle(),
      supabase.from('articles').select('*').order('updated_at', { ascending: false }),
      supabase.from('contact_submissions').select('*').order('created_at', { ascending: false }).limit(250),
      supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(250),
    ]);

    if (sessionsRes.error && /does not exist|schema cache/i.test(sessionsRes.error.message)) {
      setMigrationPending(true);
    } else {
      setMigrationPending(false);
    }
    if (sessionsRes.data) setSessions(sessionsRes.data as TrackingSessionRow[]);
    if (eventsRes.data) setEvents(eventsRes.data as TrackingEventRow[]);
    if (usersRes.data) setUsers(usersRes.data as UserProfileRow[]);
    if (adminsRes.data) setAdmins(adminsRes.data as CmsAdminRow[]);
    if (overridesRes.data) setToolOverrides(overridesRes.data as ToolOverrideRow[]);
    if (settingsRes.data?.value_json) {
      setSiteSettings({
        ...DEFAULT_GLOBAL_SETTINGS,
        ...(settingsRes.data.value_json as Partial<GlobalSiteSettings>),
      });
    }
    if (articlesRes.data) setArticles(articlesRes.data as SupabaseArticleRow[]);
    if (submissionsRes.data) setSubmissions(submissionsRes.data as ContactSubmissionRow[]);
    if (auditRes.data) setAuditLogs(auditRes.data as AdminAuditLogRow[]);

    setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setRefreshing(false);
  }, [supabase, isAdmin, range]);

  useEffect(() => {
    if (sessionUser && isAdmin && supabase) {
      loadAllAdminData();
      fetch('/sitemap.xml')
        .then((r) => (r.ok ? r.text() : ''))
        .then((xml) => {
          const matches = xml.match(/<loc>/g);
          if (matches) setSitemapUrlCount(matches.length);
        })
        .catch(() => {});
    }
  }, [sessionUser, isAdmin, supabase, loadAllAdminData]);

  useEffect(() => {
    if (!autoRefresh || !isAdmin) return;
    const timer = window.setInterval(() => {
      loadAllAdminData();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, isAdmin, loadAllAdminData]);

  const analyticsSummary = useMemo(
    () => computeAnalyticsSummary(sessions, events, range),
    [sessions, events, range]
  );

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError('');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setAuthError(error.message);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSessionUser(null);
    setIsAdmin(false);
    setAdminRole(null);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="max-w-lg mx-auto panel p-6 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-dark-text text-sm">
          <Lock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          Supabase Credentials Required
        </div>
        <p className="text-dark-secondary leading-relaxed">
          Configure <code className="font-mono">PUBLIC_SUPABASE_URL</code> and{' '}
          <code className="font-mono">PUBLIC_SUPABASE_ANON_KEY</code> in your environment, then run{' '}
          <code className="font-mono">supabase/migrations/001_blog_cms.sql</code> and{' '}
          <code className="font-mono">003_tracking_accounts_admin.sql</code> to unlock User Tracking &amp; the Advanced Admin Control Center.
        </p>
      </div>
    );
  }

  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto panel p-6 text-xs text-dark-muted text-center">
        Verifying administrative credentials...
      </div>
    );
  }

  // Gate 1: Unauthenticated visitors only see Sign In
  if (!sessionUser) {
    return (
      <form
        onSubmit={handleSignIn}
        className="max-w-md mx-auto panel p-7 space-y-4 text-xs"
      >
        <div className="space-y-1.5">
          <span className="chip chip-accent">
            <span className="dot" /> Restricted Control Center
          </span>
          <h2 className="text-xl font-semibold text-dark-text pt-1">FixLanka Admin Sign In</h2>
          <p className="text-dark-muted">
            Sign in with an authorized account listed in <code className="font-mono">public.cms_admins</code>.
          </p>
        </div>

        {authError && (
          <p className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
            {authError}
          </p>
        )}

        <div>
          <label htmlFor="cms-email" className="block text-dark-text font-medium mb-1">
            Admin Email
          </label>
          <input
            id="cms-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
          />
        </div>

        <div>
          <label htmlFor="cms-password" className="block text-dark-text font-medium mb-1">
            Password
          </label>
          <input
            id="cms-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
          />
        </div>

        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? 'Authenticating...' : 'Sign In to Control Center'}
        </button>
      </form>
    );
  }

  // Gate 2: Signed-in non-admin users are blocked
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto panel p-6 border-rose-500/30 space-y-4 text-xs">
        <h2 className="text-base font-semibold text-dark-text">Administrative Access Denied</h2>
        <p className="text-dark-secondary leading-relaxed">
          Signed in as <strong className="text-dark-text">{sessionUser.email}</strong>, which is a regular workspace account and is not authorized in{' '}
          <code className="font-mono">public.cms_admins</code>.
        </p>
        <div className="flex items-center gap-2">
          <a href="/account/" className="btn btn-primary">
            Go to My Workspace
          </a>
          <button type="button" onClick={handleSignOut} className="btn btn-ghost">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  const unreadInbox = submissions.filter((s) => s.status === 'new').length;
  const liveCount = analyticsSummary.liveActiveSessions.length;

  const navItems: {
    id: AdminTabId;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[] = [
    { id: 'overview', label: 'Traffic Overview', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'sessions',
      label: 'Live & Sessions',
      icon: <Activity className="w-4 h-4" />,
      badge: liveCount > 0 ? `${liveCount} live` : undefined,
    },
    { id: 'funnels', label: 'Tool Funnels & Errors', icon: <TrendingUp className="w-4 h-4" /> },
    {
      id: 'users',
      label: 'Users & Team RBAC',
      icon: <Users className="w-4 h-4" />,
      badge: users.length || undefined,
    },
    {
      id: 'tools',
      label: 'Tools & Site Config',
      icon: <Sliders className="w-4 h-4" />,
      badge: toolOverrides.length > 0 ? toolOverrides.length : undefined,
    },
    {
      id: 'cms',
      label: 'Blog CMS & Media',
      icon: <FileText className="w-4 h-4" />,
      badge: articles.length || undefined,
    },
    {
      id: 'feedback',
      label: 'Inbox, SEO & Audit',
      icon: <Inbox className="w-4 h-4" />,
      badge: unreadInbox > 0 ? unreadInbox : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Control Header */}
      <header className="panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-dark-bg border border-dark-border flex items-center justify-center"
            style={{ color: 'var(--accent)' }}
          >
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold text-dark-text">
                FixLanka Control Center
              </h2>
              <span className="chip chip-accent py-0.5 px-2.5 text-[10px]">
                {adminRole}
              </span>
            </div>
            <p className="text-dark-muted font-mono text-[11px]">
              {sessionUser.email} {lastSyncedAt ? `• Synced ${lastSyncedAt}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Global Time Window Selector */}
          <div className="flex rounded-full p-0.5 bg-dark-bg border border-dark-border font-mono text-[11px]">
            {(['24h', '7d', '30d', '90d', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded-full uppercase transition-colors ${
                  range === r ? 'bg-dark-card text-dark-text font-semibold' : 'text-dark-muted hover:text-dark-text'
                }`}
                style={range === r ? { color: 'var(--accent)' } : undefined}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={loadAllAdminData}
            className="btn btn-ghost btn-sm"
            title="Refresh dashboard telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="btn btn-ghost btn-sm"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </header>

      {/* Main Layout: Responsive Sidebar + Module Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <aside className="xl:col-span-3 panel p-2.5 xl:sticky xl:top-20">
          <nav className="flex xl:flex-col gap-1 overflow-x-auto" aria-label="Admin sections">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-dark-bg text-dark-text border border-dark-border-strong'
                      : 'text-dark-secondary hover:text-dark-text hover:bg-dark-raised/50 border border-transparent'
                  }`}
                  style={active ? { color: 'var(--accent)' } : undefined}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-dark-card border border-dark-border font-mono text-[10px] text-dark-text">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="xl:col-span-9 min-w-0 space-y-4">
          {migrationPending && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-dark-text">
              <strong>Supabase migration pending:</strong> Run{' '}
              <code className="font-mono">supabase/migrations/003_tracking_accounts_admin.sql</code>{' '}
              in your Supabase SQL Editor to activate live tracking sessions, user profiles, tool overrides, feedback inbox, and audit logs.
            </div>
          )}

          <TabErrorBoundary tabKey={tab}>
            {tab === 'overview' && (
              <OverviewAnalyticsTab
                summary={analyticsSummary}
                sessions={sessions}
                events={events}
                registeredUsersCount={users.length}
                range={range}
              />
            )}

            {tab === 'sessions' && (
              <LiveSessionsTab
                supabase={supabase}
                actor={sessionUser}
                adminRole={adminRole}
                sessions={sessions}
                events={events}
                liveSessions={analyticsSummary.liveActiveSessions}
                users={users}
                autoRefresh={autoRefresh}
                onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
                onRefresh={loadAllAdminData}
              />
            )}

            {tab === 'funnels' && <ToolFunnelsTab summary={analyticsSummary} />}

            {tab === 'users' && (
              <UsersRolesTab
                supabase={supabase}
                actor={sessionUser}
                adminRole={adminRole}
                users={users}
                admins={admins}
                onReload={loadAllAdminData}
              />
            )}

            {tab === 'tools' && (
              <ToolsConfigTab
                supabase={supabase}
                actor={sessionUser}
                adminRole={adminRole}
                siteSettings={siteSettings}
                toolOverrides={toolOverrides}
                onReload={loadAllAdminData}
              />
            )}

            {tab === 'cms' && (
              <CmsStudioTab
                supabase={supabase}
                actor={sessionUser}
                adminRole={adminRole}
                articles={articles}
                onReloadArticles={loadAllAdminData}
              />
            )}

            {tab === 'feedback' && (
              <FeedbackAuditTab
                supabase={supabase}
                actor={sessionUser}
                adminRole={adminRole}
                submissions={submissions}
                auditLogs={auditLogs}
                articles={articles}
                sitemapUrlCount={sitemapUrlCount}
                onReload={loadAllAdminData}
              />
            )}
          </TabErrorBoundary>
        </div>
      </div>
    </div>
  );
}
