import React, { useEffect, useState } from 'react';
import { Coins, Lock, Sparkles, CheckCircle2, X, ExternalLink } from 'lucide-react';
import {
  fetchWalletBalance,
  USD_CREDIT_PACKS,
  type CreditWalletSummary,
} from '../../lib/credits/pro-credits';

interface ProCreditBarProps {
  freeTierSummary: string;
  proTierSummary: string;
  wallet: CreditWalletSummary | null;
  onWalletLoaded: (wallet: CreditWalletSummary | null, signedIn: boolean) => void;
}

export default function ProCreditBar({
  freeTierSummary,
  proTierSummary,
  wallet,
  onWalletLoaded,
}: ProCreditBarProps) {
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPacks, setShowPacks] = useState(false);

  useEffect(() => {
    let active = true;
    fetchWalletBalance().then((res) => {
      if (!active) return;
      setSignedIn(res.signedIn);
      setEmail(res.email);
      onWalletLoaded(res.wallet, res.signedIn);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/60 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>100% Local Processing • Freemium + Credits</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-zinc-400">
            <strong className="text-slate-900 dark:text-zinc-200">Free:</strong> {freeTierSummary}{' '}
            <span className="mx-1 text-slate-400">•</span>
            <strong className="text-slate-900 dark:text-zinc-200">Pro:</strong> {proTierSummary}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {loading ? (
            <span className="text-xs text-slate-500 dark:text-zinc-500">Checking credits…</span>
          ) : signedIn && wallet ? (
            <>
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-200"
                title={email ? `Signed in as ${email}` : undefined}
              >
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>{wallet.totalCredits} credits</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPacks(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                Top Up
              </button>
            </>
          ) : (
            <>
              <a
                href="/account"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign In (5 Free Credits)</span>
              </a>
              <button
                type="button"
                onClick={() => setShowPacks(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Pricing
              </button>
            </>
          )}
        </div>
      </div>

      {showPacks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  FixLanka Universal Credits
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                  One balance works across Bank Statement Converter, PDF Redactor, PDF Signer, Bulk Image Studio, and Dynamic QR Codes. Credits never expire.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPacks(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
                aria-label="Close pricing modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {USD_CREDIT_PACKS.map((pack) => (
                <div
                  key={pack.id}
                  className={`relative rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    pack.badge === 'Most Popular'
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/40'
                  }`}
                >
                  <div>
                    {pack.badge && (
                      <span className="inline-block mb-2 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-emerald-600 text-white">
                        {pack.badge}
                      </span>
                    )}
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{pack.name}</div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                        ${pack.priceUsd}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400">USD</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {pack.credits} Credits (${(pack.priceUsd / pack.credits).toFixed(2)}/credit)
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-zinc-400">{pack.description}</p>
                  </div>

                  <a
                    href={`/account?pack=${pack.id}`}
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
                  >
                    <span>Get {pack.credits} Credits</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Every new account gets 5 free starter credits
              </span>
              <a href="/account" className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline">
                Manage Wallet →
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
