import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  LogOut,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  type TrackingEventRow,
  type UserProfileRow,
} from '../../lib/supabase/client';
import {
  fetchGlobalSiteSettings,
  getLocalFavoriteTools,
  getLocalRecentTools,
  getVisitorId,
  isTrackingOptedOut,
  setLocalFavoriteTools,
  setTrackingOptOut,
} from '../../lib/analytics/tracker';
import { TOOLS } from '../../data/tools';

export default function UserAccountPortal() {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [authChecked, setAuthChecked] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [allowSignups, setAllowSignups] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [sessionUser, setSessionUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<UserProfileRow | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [cloudEvents, setCloudEvents] = useState<TrackingEventRow[]>([]);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentTools, setRecentTools] = useState<{ slug: string; used_at: string; action?: string }[]>([]);
  const [optOut, setOptOut] = useState(false);
  const [visitorId, setVisitorId] = useState('');

  const toolMap = useMemo(() => new Map(TOOLS.map((t) => [t.slug, t])), []);

  useEffect(() => {
    setFavorites(getLocalFavoriteTools());
    setRecentTools(getLocalRecentTools());
    setOptOut(isTrackingOptedOut());
    setVisitorId(getVisitorId());

    fetchGlobalSiteSettings().then((s) => {
      setAllowSignups(s.allow_public_signups);
    });
  }, []);

  const loadUserProfile = async (uid: string, userEmail: string) => {
    if (!supabase) return;

    const [{ data: profData }, { data: adminData }, { data: eventsData }] = await Promise.all([
      supabase.from('user_profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('cms_admins').select('role').eq('user_id', uid).maybeSingle(),
      supabase
        .from('tracking_events')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

    setIsAdminUser(Boolean(adminData));
    if (eventsData) {
      setCloudEvents(eventsData as TrackingEventRow[]);
    }

    if (profData) {
      const row = profData as UserProfileRow;
      // Merge local favorites with cloud favorites
      const mergedFavs = Array.from(new Set([...(row.favorite_tools || []), ...getLocalFavoriteTools()]));
      if (mergedFavs.length !== (row.favorite_tools || []).length) {
        await supabase.from('user_profiles').update({ favorite_tools: mergedFavs }).eq('id', uid);
        row.favorite_tools = mergedFavs;
      }
      setLocalFavoriteTools(mergedFavs);
      setFavorites(mergedFavs);

      if (Array.isArray(row.recent_tools) && row.recent_tools.length > 0) {
        setRecentTools(row.recent_tools);
      }

      if (typeof row.preferences?.analytics_opt_out === 'boolean') {
        setTrackingOptOut(row.preferences.analytics_opt_out);
        setOptOut(row.preferences.analytics_opt_out);
      }

      setProfile(row);
      setDisplayNameInput(row.display_name || userEmail.split('@')[0]);
    } else {
      // Fallback insert if trigger wasn't run yet
      const defaultName = userEmail.split('@')[0];
      const localFavs = getLocalFavoriteTools();
      const localRecent = getLocalRecentTools();
      const { data: created } = await supabase
        .from('user_profiles')
        .upsert({
          id: uid,
          email: userEmail,
          display_name: defaultName,
          favorite_tools: localFavs,
          recent_tools: localRecent,
        })
        .select('*')
        .maybeSingle();

      if (created) {
        setProfile(created as UserProfileRow);
        setDisplayNameInput((created as UserProfileRow).display_name || defaultName);
      }
    }
  };

  useEffect(() => {
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user;
      if (u && u.email) {
        setSessionUser({ id: u.id, email: u.email });
        await loadUserProfile(u.id, u.email);
      }
      setAuthChecked(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_evt, session) => {
      const u = session?.user;
      if (u && u.email) {
        setSessionUser({ id: u.id, email: u.email });
        await loadUserProfile(u.id, u.email);
      } else {
        setSessionUser(null);
        setProfile(null);
        setIsAdminUser(false);
        setCloudEvents([]);
      }
      setAuthChecked(true);
    });

    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setFeedback(null);

    if (authMode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) {
        setFeedback({ type: 'err', text: error.message });
      } else {
        setFeedback({ type: 'ok', text: 'Signed in. Your favorites and history are synced.' });
      }
    } else {
      if (!allowSignups) {
        setBusy(false);
        setFeedback({ type: 'err', text: 'Public registrations are currently paused by the administrator.' });
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayNameInput.trim() || email.split('@')[0],
          },
        },
      });
      setBusy(false);
      if (error) {
        setFeedback({ type: 'err', text: error.message });
      } else if (data.session) {
        setFeedback({ type: 'ok', text: 'Account created and signed in!' });
      } else {
        setFeedback({
          type: 'ok',
          text: 'Account created! Check your email inbox to confirm your address before signing in.',
        });
      }
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !sessionUser) return;
    setBusy(true);
    const { error } = await supabase
      .from('user_profiles')
      .update({ display_name: displayNameInput.trim() })
      .eq('id', sessionUser.id);
    setBusy(false);
    if (error) {
      setFeedback({ type: 'err', text: error.message });
    } else {
      setProfile((prev) => (prev ? { ...prev, display_name: displayNameInput.trim() } : prev));
      setFeedback({ type: 'ok', text: 'Profile display name updated.' });
    }
  };

  const handleRemoveFavorite = async (slug: string) => {
    const next = favorites.filter((s) => s !== slug);
    setFavorites(next);
    setLocalFavoriteTools(next);
    if (supabase && sessionUser) {
      await supabase.from('user_profiles').update({ favorite_tools: next }).eq('id', sessionUser.id);
    }
  };

  const handleToggleOptOut = async (nextVal: boolean) => {
    setOptOut(nextVal);
    setTrackingOptOut(nextVal);
    if (supabase && sessionUser) {
      await supabase
        .from('user_profiles')
        .update({ preferences: { ...(profile?.preferences || {}), analytics_opt_out: nextVal } })
        .eq('id', sessionUser.id);
    }
  };

  const handleClearLocalData = () => {
    try {
      localStorage.removeItem('fl_recent_tools');
      localStorage.removeItem('fl_favorite_tools');
      setFavorites([]);
      setRecentTools([]);
      setFeedback({ type: 'ok', text: 'Cleared local browser tool history and saved favorites.' });
    } catch {
      // ignore
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setFeedback({ type: 'ok', text: 'Signed out.' });
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="panel p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-accent">
              <span className="dot" />
              Zero-Upload Workspace
            </span>
            {isAdminUser && (
              <a
                href="/admin/"
                className="chip hover:border-brand-500/50 transition-colors"
                style={{ color: 'var(--accent)' }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Open Admin Control Center →
              </a>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-dark-text tracking-tight">
            {sessionUser
              ? `Welcome back, ${profile?.display_name || sessionUser.email.split('@')[0]}`
              : 'Your FixLanka Workspace'}
          </h2>
          <p className="text-xs sm:text-sm text-dark-secondary max-w-2xl leading-relaxed">
            Every FixLanka utility runs 100% free on your device without registration. Sign in optionally to sync your bookmarked tools, usage history, and privacy preferences across browsers.
          </p>
        </div>

        {sessionUser && (
          <div className="flex items-center gap-3">
            <div className="text-right text-xs">
              <div className="font-medium text-dark-text">{sessionUser.email}</div>
              <div className="font-mono text-dark-muted">
                {profile?.tool_runs_count ?? 0} cloud tool runs
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="btn btn-ghost"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Auth or Account Settings + Privacy Controls */}
        <div className="lg:col-span-5 space-y-6">
          {!authChecked ? (
            <div className="panel p-6 text-xs text-dark-muted">Checking session...</div>
          ) : !sessionUser ? (
            <div className="panel p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
                  <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  {authMode === 'signin' ? 'Sign In' : 'Create Optional Account'}
                </h3>
                <div className="flex rounded-full p-0.5 bg-dark-bg border border-dark-border text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setAuthMode('signin')}
                    className={`px-3 py-1 rounded-full transition-colors ${
                      authMode === 'signin' ? 'bg-dark-card text-dark-text font-semibold' : 'text-dark-muted'
                    }`}
                  >
                    Sign in
                  </button>
                  {allowSignups && (
                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className={`px-3 py-1 rounded-full transition-colors ${
                        authMode === 'signup' ? 'bg-dark-card text-dark-text font-semibold' : 'text-dark-muted'
                      }`}
                    >
                      Register
                    </button>
                  )}
                </div>
              </div>

              {!isSupabaseConfigured ? (
                <p className="text-xs text-dark-secondary leading-relaxed">
                  Cloud sync is not configured in this local build yet (`PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY`). Your favorite tools and recent history below still work automatically in local browser storage.
                </p>
              ) : (
                <form onSubmit={handleAuthSubmit} className="space-y-4 text-xs">
                  {authMode === 'signup' && (
                    <div>
                      <label htmlFor="acc-name" className="block font-medium text-dark-text mb-1">
                        Display name
                      </label>
                      <input
                        id="acc-name"
                        type="text"
                        placeholder="Alex"
                        value={displayNameInput}
                        onChange={(e) => setDisplayNameInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="acc-email" className="block font-medium text-dark-text mb-1">
                      Email address
                    </label>
                    <input
                      id="acc-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                    />
                  </div>
                  <div>
                    <label htmlFor="acc-pass" className="block font-medium text-dark-text mb-1">
                      Password
                    </label>
                    <input
                      id="acc-pass"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="btn btn-primary w-full">
                    <Sparkles className="w-3.5 h-3.5" />
                    {busy
                      ? 'Please wait...'
                      : authMode === 'signin'
                        ? 'Sign in & sync tools'
                        : 'Create free account'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleUpdateProfile} className="panel p-6 space-y-4 text-xs">
              <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
                <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Profile Settings
              </h3>
              <div>
                <label htmlFor="prof-name" className="block font-medium text-dark-text mb-1">
                  Display name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-dark-bg border border-dark-border">
                  <span className="text-dark-muted block">Status</span>
                  <span className="font-mono font-semibold text-emerald-500 uppercase">
                    {profile?.status || 'active'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-dark-bg border border-dark-border">
                  <span className="text-dark-muted block">Saved Favorites</span>
                  <span className="font-mono font-semibold text-dark-text">{favorites.length}</span>
                </div>
              </div>
              <button type="submit" disabled={busy} className="btn btn-primary">
                Save profile
              </button>
            </form>
          )}

          {/* Privacy & Telemetry Transparency Card */}
          <div className="panel p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h3 className="text-base font-semibold text-dark-text">Privacy &amp; Telemetry Control</h3>
            </div>
            <p className="text-dark-secondary leading-relaxed">
              FixLanka never uploads your files, images, PDFs, or generated passwords. First-party usage telemetry only records anonymous page views, tool completion counts, and error diagnostics to help us improve reliability.
            </p>
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border space-y-1 font-mono text-[11px]">
              <div className="text-dark-muted">Anonymous Device ID</div>
              <div className="text-dark-text break-all">{visitorId || 'Not assigned'}</div>
            </div>
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-dark-bg border border-dark-border cursor-pointer">
              <div>
                <div className="font-medium text-dark-text">Opt out of usage telemetry</div>
                <div className="text-[11px] text-dark-muted">Disables anonymous analytics events from this browser</div>
              </div>
              <input
                type="checkbox"
                checked={optOut}
                onChange={(e) => handleToggleOptOut(e.target.checked)}
                className="w-4 h-4 accent-lime-500"
              />
            </label>
            <button
              type="button"
              onClick={handleClearLocalData}
              className="inline-flex items-center gap-1.5 text-rose-500 hover:underline font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear local favorites &amp; recent tool history
            </button>
          </div>
        </div>

        {/* Right Column: Favorite Tools & Recent Activity */}
        <div className="lg:col-span-7 space-y-6">
          {/* Saved Favorite Tools */}
          <div className="panel p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
                <Heart className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Saved Favorite Tools ({favorites.length})
              </h3>
              <a href="/tools/" className="text-xs font-mono hover:underline" style={{ color: 'var(--accent)' }}>
                Browse all tools →
              </a>
            </div>

            {favorites.length === 0 ? (
              <div className="p-8 rounded-xl bg-dark-bg border border-dark-border text-center space-y-2">
                <Bookmark className="w-6 h-6 text-dark-muted mx-auto" />
                <p className="text-xs font-medium text-dark-text">No favorite tools saved yet</p>
                <p className="text-xs text-dark-muted">
                  Click the <strong>Save tool</strong> button on any tool page to pin it here for instant access.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favorites.map((slug) => {
                  const tool = toolMap.get(slug);
                  if (!tool) return null;
                  return (
                    <div
                      key={slug}
                      className="p-3.5 rounded-xl bg-dark-bg border border-dark-border flex items-start justify-between gap-3 group"
                    >
                      <a href={`/tools/${tool.slug}/`} className="space-y-1 flex-grow">
                        <div className="text-xs font-semibold text-dark-text group-hover:underline flex items-center gap-1.5">
                          {tool.name}
                          <ExternalLink className="w-3 h-3 text-dark-muted" />
                        </div>
                        <p className="text-[11px] text-dark-secondary line-clamp-1">{tool.shortDescription}</p>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveFavorite(slug)}
                        title="Remove from favorites"
                        className="p-1 text-dark-muted hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Tool Runs */}
          <div className="panel p-6 space-y-4">
            <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Recent Tool Activity
            </h3>

            {recentTools.length === 0 && cloudEvents.length === 0 ? (
              <div className="p-6 rounded-xl bg-dark-bg border border-dark-border text-center text-xs text-dark-muted">
                Tools you run in this browser will appear here for quick re-opening.
              </div>
            ) : (
              <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border overflow-hidden text-xs">
                {recentTools.slice(0, 10).map((item, idx) => {
                  const tool = toolMap.get(item.slug);
                  return (
                    <a
                      key={`${item.slug}-${idx}`}
                      href={`/tools/${item.slug}/`}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-dark-raised/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                        <div>
                          <div className="font-medium text-dark-text">{tool?.name || item.slug}</div>
                          {item.action && (
                            <div className="text-[11px] text-dark-muted font-mono">Action: {item.action}</div>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-dark-muted">
                        {new Date(item.used_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </a>
                  );
                })}
              </div>
            )}

            {sessionUser && cloudEvents.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="mono-label">Synced Account Event Log (Last {cloudEvents.length})</div>
                <div className="max-h-56 overflow-y-auto divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border text-[11px]">
                  {cloudEvents.map((ev) => (
                    <div key={ev.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-dark-card border border-dark-border font-mono text-dark-text">
                          {ev.event_name}
                        </span>
                        <span className="text-dark-secondary font-mono truncate max-w-[220px]">
                          {ev.tool_slug || ev.path}
                        </span>
                      </div>
                      <span className="text-dark-muted font-mono">
                        {new Date(ev.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
