import React from 'react';
import { Coins, LogIn, PlusCircle, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import type { CreditBalanceSummary } from '../../../lib/captions/types';
import { FREE_STARTER_CREDITS } from '../../../lib/captions/packs';

interface CreditBarProps {
  loadingAuth: boolean;
  userEmail: string | null;
  emailVerified: boolean;
  wallet: CreditBalanceSummary | null;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenBuyModal: () => void;
}

export default function CreditBar({
  loadingAuth,
  userEmail,
  emailVerified,
  wallet,
  refreshing,
  onRefresh,
  onOpenBuyModal,
}: CreditBarProps) {
  if (loadingAuth) {
    return (
      <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-dark-surface border border-dark-border text-xs text-dark-secondary">
        <span className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-400 animate-pulse" />
          Checking AI caption credits...
        </span>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-dark-surface border border-dark-border">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          <div className="w-8 h-8 rounded-lg bg-brand-500/15 border border-brand-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-brand-400" />
          </div>
          <div>
            <p className="font-semibold text-dark-text">
              Get {FREE_STARTER_CREDITS} free AI caption credits on signup
            </p>
            <p className="text-xs text-dark-secondary">
              1 credit = 1 min of Sinhala / Singlish AI transcription. Manual &amp; SRT editing + video burn-in is always free.
            </p>
          </div>
        </div>
        <a
          href="/account/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white transition-colors"
        >
          <LogIn className="w-3.5 h-3.5" />
          Sign in / Create Account
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-dark-surface border border-dark-border">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-dark-text tabular-nums">
                {wallet ? `${wallet.totalCredits} credit${wallet.totalCredits === 1 ? '' : 's'} left` : '—'}
              </span>
              {wallet && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-dark-raised border border-dark-border text-dark-secondary tabular-nums">
                  {wallet.freeCredits} free · {wallet.paidCredits} paid
                </span>
              )}
            </div>
            <p className="text-[11px] text-dark-secondary">
              Signed in as <span className="text-dark-text">{userEmail}</span> · 1 credit = 1 min AI audio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Refresh credit balance"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-dark-raised hover:bg-dark-border text-dark-secondary transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenBuyModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Buy Credits
          </button>
        </div>
      </div>

      {!emailVerified && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Please verify your email address in your Account Portal to unlock your {FREE_STARTER_CREDITS} free AI credits.
          </span>
          <a href="/account/" className="underline font-semibold hover:text-amber-200">
            Verify now →
          </a>
        </div>
      )}
    </div>
  );
}
