import React, { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CheckCircle2, Coins, RefreshCw, XCircle } from 'lucide-react';
import type {
  CreditOrderRow,
  UserCreditWalletRow,
  UserProfileRow,
} from '../../../lib/supabase/client';
import { formatRelativeTime } from '../adminUtils';

interface AdminCreditsPanelProps {
  supabase: SupabaseClient | null;
  canManage: boolean;
  users: UserProfileRow[];
}

export default function AdminCreditsPanel({
  supabase,
  canManage,
  users,
}: AdminCreditsPanelProps) {
  const [orders, setOrders] = useState<CreditOrderRow[]>([]);
  const [wallets, setWallets] = useState<UserCreditWalletRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  // Manual Grant form state
  const [targetUserId, setTargetUserId] = useState('');
  const [delta, setDelta] = useState('30');
  const [bucket, setBucket] = useState<'paid' | 'free'>('paid');
  const [reason, setReason] = useState('Manual bank transfer / admin grant');

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.user_id, w])), [wallets]);

  const loadData = async () => {
    if (!supabase) return;
    setLoading(true);
    const [{ data: ordData }, { data: walData }] = await Promise.all([
      supabase
        .from('credit_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('user_credit_wallets').select('*').limit(200),
    ]);
    setOrders((ordData as CreditOrderRow[]) ?? []);
    setWallets((walData as UserCreditWalletRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [supabase]);

  const handleApproveOrder = async (order: CreditOrderRow) => {
    if (!supabase || !canManage) return;
    setBusyId(order.id);
    setFeedback('');
    const { data, error } = await supabase.rpc('admin_approve_credit_order', {
      p_order_id: order.id,
      p_admin_notes: 'Verified bank transfer',
    });
    setBusyId(null);
    if (error || !data?.ok) {
      setFeedback(`Approval failed: ${error?.message || data?.error || 'Unknown error'}`);
      return;
    }
    setFeedback(`Approved order and credited +${order.credits_amount} paid credits!`);
    await loadData();
  };

  const handleRejectOrder = async (order: CreditOrderRow) => {
    if (!supabase || !canManage) return;
    setBusyId(order.id);
    setFeedback('');
    const { data, error } = await supabase.rpc('admin_reject_credit_order', {
      p_order_id: order.id,
      p_admin_notes: 'Transfer not verified',
    });
    setBusyId(null);
    if (error || !data?.ok) {
      setFeedback(`Rejection failed: ${error?.message || data?.error || 'Unknown error'}`);
      return;
    }
    setFeedback(`Rejected order ${order.id.slice(0, 8)}.`);
    await loadData();
  };

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !canManage || !targetUserId) return;
    const numDelta = Number(delta);
    if (!Number.isInteger(numDelta) || numDelta === 0) {
      setFeedback('Enter a non-zero whole number of credits.');
      return;
    }

    setBusyId('manual_grant');
    setFeedback('');
    const { data, error } = await supabase.rpc('admin_grant_credits', {
      p_target_user_id: targetUserId,
      p_delta: numDelta,
      p_bucket: bucket,
      p_reason: reason.trim() || 'Admin grant',
    });
    setBusyId(null);

    if (error || !data?.ok) {
      setFeedback(`Grant failed: ${error?.message || 'Ensure migration 006 is applied.'}`);
      return;
    }

    const email = userMap.get(targetUserId)?.email || targetUserId;
    setFeedback(
      `Updated ${email}: ${numDelta > 0 ? `+${numDelta}` : numDelta} ${bucket} credits (New total: ${data.total_credits}).`
    );
    await loadData();
  };

  const pendingOrders = orders.filter((o) => o.status === 'pending');

  return (
    <div className="panel p-5 space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Coins className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-dark-text">
            AI Caption Credits &amp; Bank Transfer Orders
          </h3>
          {pendingOrders.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold text-[11px]">
              {pendingOrders.length} pending
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-dark-bg border border-dark-border text-dark-secondary hover:text-dark-text"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/30 text-brand-300">
          {feedback}
        </div>
      )}

      {/* Pending & Recent Manual Bank Transfer Orders */}
      <div className="space-y-2">
        <p className="font-semibold text-dark-text">Bank Transfer Top-Up Requests</p>
        {orders.length === 0 ? (
          <p className="text-dark-muted">No top-up orders submitted yet.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {orders.map((ord) => {
              const user = userMap.get(ord.user_id);
              return (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-dark-bg border border-dark-border"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-dark-text">
                        {user?.email || ord.user_id.slice(0, 8)}
                      </span>
                      <span className="font-mono font-bold text-amber-400">
                        +{ord.credits_amount} credits
                      </span>
                      <span className="text-dark-muted">
                        ({ord.currency} {(ord.amount_minor / 100).toLocaleString()})
                      </span>
                    </div>
                    <p className="text-[11px] text-dark-secondary">
                      Ref: <span className="font-mono text-dark-text">{ord.transfer_reference}</span>
                      {ord.customer_note ? ` · "${ord.customer_note}"` : ''} ·{' '}
                      {formatRelativeTime(ord.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {ord.status === 'pending' && canManage ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={() => handleApproveOrder(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Credit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ord.id}
                          onClick={() => handleRejectOrder(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-semibold disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          ord.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : ord.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {ord.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Direct Admin Credit Grant / Adjust */}
      {canManage && (
        <form onSubmit={handleManualGrant} className="pt-4 border-t border-dark-border space-y-3">
          <p className="font-semibold text-dark-text">Grant or Adjust User Credits Directly</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              required
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
            >
              <option value="">Select user...</option>
              {users.map((u) => {
                const w = walletMap.get(u.id);
                const bal = w ? w.free_credits_balance + w.paid_credits_balance : 5;
                return (
                  <option key={u.id} value={u.id}>
                    {u.email} ({bal} cr)
                  </option>
                );
              })}
            </select>

            <input
              type="number"
              required
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              placeholder="+30 or -5"
              className="px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
            />

            <select
              value={bucket}
              onChange={(e) => setBucket(e.target.value as 'paid' | 'free')}
              className="px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
            >
              <option value="paid">Paid Bucket</option>
              <option value="free">Free Bucket</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (logged in audit trail)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
            />
            <button
              type="submit"
              disabled={busyId === 'manual_grant' || !targetUserId}
              className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              {busyId === 'manual_grant' ? 'Saving...' : 'Apply Credit Change'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
