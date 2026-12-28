import React, { useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  MailWarning,
  Search,
  Shield,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminRole,
  CmsAdminRow,
  UserProfileRow,
} from '../../../lib/supabase/client';
import {
  formatRelativeTime,
  isFullAdmin,
  logAdminAction,
} from '../adminUtils';
import AdminCreditsPanel from '../components/AdminCreditsPanel';

export default function UsersRolesTab({
  supabase,
  actor,
  adminRole,
  users,
  admins,
  onReload,
}: {
  supabase: SupabaseClient | null;
  actor: { id: string; email: string };
  adminRole: AdminRole | null;
  users: UserProfileRow[];
  admins: CmsAdminRow[];
  onReload: () => Promise<void>;
}) {
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'verified' | 'unverified' | 'active' | 'suspended'
  >('all');
  const [newAdminUuid, setNewAdminUuid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('editor');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const canManageRoles = isFullAdmin(adminRole);
  const adminMap = useMemo(() => new Map(admins.map((a) => [a.user_id, a])), [admins]);

  const verifiedUsersCount = useMemo(
    () => users.filter((u) => Boolean(u.email_verified)).length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    return users.filter((u) => {
      if (statusFilter === 'active' && u.status !== 'active') return false;
      if (statusFilter === 'suspended' && u.status !== 'suspended') return false;
      if (statusFilter === 'verified' && !u.email_verified) return false;
      if (statusFilter === 'unverified' && u.email_verified) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.display_name || '').toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter]);

  const handleToggleUserStatus = async (user: UserProfileRow) => {
    if (!supabase || !canManageRoles) return;
    if (user.id === actor.id) {
      setMsg('Safety lock: You cannot suspend your own active admin account.');
      return;
    }
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    setBusy(true);
    const { error } = await supabase
      .from('user_profiles')
      .update({ status: nextStatus })
      .eq('id', user.id);
    setBusy(false);
    if (error) {
      setMsg(`Failed to update user status: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'user.status_change',
      'user_profiles',
      user.id,
      `Set user ${user.email} status to ${nextStatus}`,
      { email: user.email, status: nextStatus }
    );
    setMsg(`Updated ${user.email} to ${nextStatus}.`);
    await onReload();
  };

  const handlePromoteUser = (u: UserProfileRow) => {
    setNewAdminUuid(u.id);
    setNewAdminEmail(u.email);
    setNewAdminName(u.display_name || u.email.split('@')[0]);
    setNewAdminRole('editor');
    setMsg(`Prefilled ${u.email} in Team Role Assignment below. Confirm role and click Save Role.`);
  };

  const handleUpsertAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !canManageRoles) return;
    setBusy(true);
    setMsg('');
    const payload = {
      user_id: newAdminUuid.trim(),
      email: newAdminEmail.trim().toLowerCase(),
      display_name: newAdminName.trim() || null,
      role: newAdminRole,
    };
    const { error } = await supabase.from('cms_admins').upsert(payload, { onConflict: 'user_id' });
    setBusy(false);
    if (error) {
      setMsg(`Role assignment failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'admin.role_upsert',
      'cms_admins',
      payload.user_id,
      `Assigned ${payload.role} role to ${payload.email}`,
      payload
    );
    setNewAdminUuid('');
    setNewAdminEmail('');
    setNewAdminName('');
    setMsg(`Saved ${payload.email} as ${payload.role}.`);
    await onReload();
  };

  const handleChangeExistingRole = async (row: CmsAdminRow, nextRole: AdminRole) => {
    if (!supabase || !canManageRoles) return;
    setBusy(true);
    const { error } = await supabase
      .from('cms_admins')
      .update({ role: nextRole })
      .eq('user_id', row.user_id);
    setBusy(false);
    if (error) {
      setMsg(`Failed to change role: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'admin.role_change',
      'cms_admins',
      row.user_id,
      `Changed ${row.email} role from ${row.role} to ${nextRole}`,
      { previous: row.role, next: nextRole }
    );
    setMsg(`Updated ${row.email} role to ${nextRole}.`);
    await onReload();
  };

  const handleRevokeAdmin = async (row: CmsAdminRow) => {
    if (!supabase || !canManageRoles) return;
    if (row.user_id === actor.id) {
      setMsg('Safety lock: You cannot revoke your own active admin access.');
      return;
    }
    if (!confirm(`Revoke admin/CMS access for ${row.email}?`)) return;
    setBusy(true);
    const { error } = await supabase.from('cms_admins').delete().eq('user_id', row.user_id);
    setBusy(false);
    if (error) {
      setMsg(`Revoke failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'admin.role_revoke',
      'cms_admins',
      row.user_id,
      `Revoked admin access for ${row.email}`,
      { email: row.email, role: row.role }
    );
    setMsg(`Revoked admin access for ${row.email}.`);
    await onReload();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-dark-text">
          {msg}
        </div>
      )}

      {/* 1. Registered Workspace Users Directory */}
      <div className="panel overflow-hidden">
        <div className="p-5 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Registered Workspace Users ({users.length} total · {verifiedUsersCount} verified)
            </h2>
            <p className="text-xs text-dark-muted mt-0.5">
              Users who created optional accounts at /account/ to sync favorite tools and usage history
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-dark-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search email or name..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'all' | 'verified' | 'unverified' | 'active' | 'suspended'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-xs text-dark-text"
            >
              <option value="all">All users ({users.length})</option>
              <option value="verified">Email Verified ({verifiedUsersCount})</option>
              <option value="unverified">
                Pending Email ({Math.max(0, users.length - verifiedUsersCount)})
              </option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-dark-bg border-b border-dark-border font-mono text-[10.5px] uppercase text-dark-muted">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Role / Status</th>
                <th className="py-3 px-3 text-right">Favorites</th>
                <th className="py-3 px-3 text-right">Tool Runs</th>
                <th className="py-3 px-3 text-right">Last Seen</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {filteredUsers.map((u) => {
                const staffRole = adminMap.get(u.id)?.role;
                return (
                  <tr key={u.id} className="hover:bg-dark-raised/40">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-dark-text">
                        {u.display_name || u.email.split('@')[0]}
                      </div>
                      <div className="text-[11px] font-mono text-dark-muted">{u.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                        <span
                          className={`px-2 py-0.5 rounded uppercase ${
                            u.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {u.status}
                        </span>
                        {u.email_verified ? (
                          <span
                            title={
                              u.email_verified_at
                                ? `Verified ${new Date(u.email_verified_at).toLocaleString()}`
                                : 'Email verified'
                            }
                            className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 inline-flex items-center gap-1 uppercase"
                          >
                            <BadgeCheck className="w-3 h-3" />
                            verified
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-400 inline-flex items-center gap-1 uppercase">
                            <MailWarning className="w-3 h-3" />
                            pending email
                          </span>
                        )}
                        {staffRole && (
                          <span
                            className="px-2 py-0.5 rounded bg-dark-bg border border-dark-border uppercase"
                            style={{ color: 'var(--accent)' }}
                          >
                            {staffRole}
                          </span>
                        )}
                        {u.preferences?.analytics_opt_out && (
                          <span className="px-1.5 py-0.5 rounded bg-dark-bg text-dark-muted">
                            opt-out
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {(u.favorite_tools || []).length}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {u.tool_runs_count || 0}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[11px] text-dark-muted">
                      {formatRelativeTime(u.last_seen_at)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canManageRoles ? (
                        <div className="inline-flex items-center gap-1.5">
                          {!staffRole && (
                            <button
                              type="button"
                              onClick={() => handlePromoteUser(u)}
                              className="px-2 py-1 rounded border border-dark-border hover:border-dark-border-strong text-[11px] text-dark-text"
                            >
                              Promote
                            </button>
                          )}
                          {u.id !== actor.id ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleUserStatus(u)}
                              className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 ${
                                u.status === 'active'
                                  ? 'border-rose-500/30 text-rose-400'
                                  : 'border-emerald-500/30 text-emerald-400'
                              }`}
                            >
                              {u.status === 'active' ? (
                                <>
                                  <Ban className="w-3 h-3" /> Suspend
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3 h-3" /> Activate
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="text-[10.5px] font-mono text-emerald-400 px-1.5">
                              (You)
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-dark-muted font-mono text-[11px]">View only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-dark-muted">
                    No registered public users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Admin & Editorial Team RBAC */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 panel overflow-hidden">
          <div className="p-5 border-b border-dark-border">
            <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
              <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Admin &amp; Editorial Team ({admins.length})
            </h3>
            <p className="text-xs text-dark-muted mt-0.5">
              Role-based access control via <code className="font-mono">public.cms_admins</code>
            </p>
          </div>

          <div className="divide-y divide-dark-border text-xs">
            {admins.map((a) => (
              <div key={a.user_id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-dark-text">
                    {a.display_name || a.email}
                    {a.user_id === actor.id && (
                      <span className="ml-2 text-[10px] font-mono text-emerald-400">(You)</span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-dark-muted">
                    {a.email} • {a.user_id.slice(0, 12)}…
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canManageRoles ? (
                    <>
                      <select
                        value={a.role}
                        disabled={busy}
                        onChange={(e) => handleChangeExistingRole(a, e.target.value as AdminRole)}
                        className="px-2.5 py-1 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono text-[11px]"
                      >
                        <option value="super_admin">super_admin</option>
                        <option value="admin">admin</option>
                        <option value="editor">editor</option>
                        <option value="analyst">analyst</option>
                      </select>
                      {a.user_id !== actor.id && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRevokeAdmin(a)}
                          className="px-2.5 py-1 rounded-lg border border-rose-500/30 text-rose-400 text-[11px]"
                        >
                          Revoke
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="chip">{a.role}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add Team Member & Role Matrix */}
        <div className="lg:col-span-5 space-y-6">
          {canManageRoles ? (
            <form onSubmit={handleUpsertAdmin} className="panel p-5 space-y-4 text-xs">
              <h3 className="text-sm font-semibold text-dark-text flex items-center gap-2">
                <UserPlus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Team Role Assignment
              </h3>
              <div>
                <label className="block font-medium text-dark-text mb-1">Supabase Auth User UUID</label>
                <input
                  type="text"
                  required
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={newAdminUuid}
                  onChange={(e) => setNewAdminUuid(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Email</label>
                <input
                  type="email"
                  required
                  placeholder="editor@fixlanka.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-dark-text mb-1">Display Name</label>
                  <input
                    type="text"
                    placeholder="Dilan"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                  />
                </div>
                <div>
                  <label className="block font-medium text-dark-text mb-1">Role</label>
                  <select
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                    className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                  >
                    <option value="analyst">analyst (Read-only)</option>
                    <option value="editor">editor (CMS &amp; Tools)</option>
                    <option value="admin">admin (Full Admin)</option>
                    <option value="super_admin">super_admin (Owner)</option>
                  </select>
                </div>
              </div>
              <button type="submit" disabled={busy} className="btn btn-primary w-full">
                Save Role
              </button>
            </form>
          ) : (
            <div className="panel p-5 text-xs text-dark-secondary flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <span>
                Your account has the <strong className="text-dark-text">{adminRole}</strong> role. Only <code className="font-mono">admin</code> and <code className="font-mono">super_admin</code> members can modify team permissions.
              </span>
            </div>
          )}

          <div className="panel p-5 space-y-2.5 text-xs">
            <h4 className="mono-label">RBAC Permission Matrix</h4>
            <ul className="space-y-1.5 text-dark-secondary">
              <li>
                <strong className="text-dark-text font-mono">analyst:</strong> Read traffic analytics, session journeys, tool funnels, SEO checks, and audit logs.
              </li>
              <li>
                <strong className="text-dark-text font-mono">editor:</strong> All analyst rights + create/publish CMS articles, upload media, toggle tool notices, and resolve feedback inbox tickets.
              </li>
              <li>
                <strong className="text-dark-text font-mono">admin / super_admin:</strong> Full control including global announcement banners, telemetry switches, user suspension, team RBAC, and data retention purges.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* AI Caption Credits & Manual Bank Transfer Approval Panel */}
      <AdminCreditsPanel supabase={supabase} canManage={canManageRoles} users={users} />
    </div>
  );
}
