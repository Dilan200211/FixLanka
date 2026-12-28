import React, { useEffect, useState } from 'react';
import { Coins, ExternalLink, RefreshCw } from 'lucide-react';
import {
  getSupabaseClient,
  type CreditOrderRow,
  type CreditTransactionRow,
} from '../../lib/supabase/client';
import type { CreditBalanceSummary } from '../../lib/captions/types';

interface AccountCreditsCardProps {
  userId: string;
}

export default function AccountCreditsCard({ userId }: AccountCreditsCardProps) {
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState<CreditBalanceSummary | null>(null);
  const [transactions, setTransactions] = useState<CreditTransactionRow[]>([]);
  const [orders, setOrders] = useState<CreditOrderRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadCredits = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        setLoading(false);
        return;
      }
      const res = await fetch('/api/captions/balance', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Could not load credits.');
      }
      const data = await res.json();
      setWallet(data.wallet ?? null);
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credits unavailable');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCredits();
  }, [userId]);

  return (
    <div className="panel p-6 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-dark-text flex items-center gap-2">
          <Coins className="w-4 h-4 text-amber-400" />
          AI Caption Credits
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadCredits}
            disabled={loading}
            className="p-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-muted hover:text-dark-text"
            title="Refresh credits"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <a
            href="/tools/sinhala-captions/"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold"
          >
            Open Studio <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {error ? (
        <p className="text-dark-muted">{error}</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border">
              <span className="text-dark-muted block">Total Left</span>
              <span className="text-lg font-mono font-bold text-amber-400">
                {wallet ? wallet.totalCredits : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border">
              <span className="text-dark-muted block">Free Quota</span>
              <span className="text-lg font-mono font-bold text-dark-text">
                {wallet ? wallet.freeCredits : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-dark-bg border border-dark-border">
              <span className="text-dark-muted block">Paid Credits</span>
              <span className="text-lg font-mono font-bold text-emerald-400">
                {wallet ? wallet.paidCredits : '—'}
              </span>
            </div>
          </div>

          {orders.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-dark-text">Recent Top-Up Orders</p>
              {orders.slice(0, 4).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-dark-bg border border-dark-border"
                >
                  <span>
                    +{o.credits_amount} credits · <span className="text-dark-muted">Ref {o.transfer_reference}</span>
                  </span>
                  <span
                    className={`uppercase font-mono text-[10px] font-semibold ${
                      o.status === 'paid'
                        ? 'text-emerald-400'
                        : o.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {o.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {transactions.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-dark-text">Recent Credit Activity</p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {transactions.slice(0, 8).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-dark-bg/70 border border-dark-border"
                  >
                    <span className="text-dark-secondary truncate pr-2">{tx.note || tx.type}</span>
                    <span
                      className={`font-mono font-bold shrink-0 ${
                        tx.delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
