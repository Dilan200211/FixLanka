import React, { useState } from 'react';
import { Building2, Check, CheckCircle2, Coins, Copy, X } from 'lucide-react';
import {
  CREDIT_PACKS,
  formatLkr,
  getPublicBankDetails,
  type CreditPack,
} from '../../../lib/captions/packs';
import type { CreditOrderRow } from '../../../lib/supabase/client';

interface BuyCreditsModalProps {
  open: boolean;
  accessToken: string | null;
  orders: CreditOrderRow[];
  onClose: () => void;
  onOrderCreated: () => void;
}

export default function BuyCreditsModal({
  open,
  accessToken,
  orders,
  onClose,
  onOrderCreated,
}: BuyCreditsModalProps) {
  const [selectedPack, setSelectedPack] = useState<CreditPack>(CREDIT_PACKS[1]);
  const [transferReference, setTransferReference] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const bank = getPublicBankDetails();

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(bank.accountNumber);
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      setError('Please sign in first.');
      return;
    }
    if (transferReference.trim().length < 3) {
      setError('Please enter your bank transfer reference / receipt number.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/captions/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          packId: selectedPack.id,
          transferReference: transferReference.trim(),
          customerNote: customerNote.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit bank transfer order.');
      }

      setSuccessMsg(
        `Top-up request submitted for ${selectedPack.credits} credits! Once our admin verifies your transfer, credits will appear in your wallet automatically.`
      );
      setTransferReference('');
      setCustomerNote('');
      onOrderCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Buy AI Caption Credits"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-dark-surface border border-dark-border shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-dark-border">
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-dark-text">Top Up AI Caption Credits</h2>
              <p className="text-xs text-dark-secondary">
                1 credit = 1 minute of Sinhala / Singlish AI transcription · Paid credits never expire
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-dark-secondary hover:text-dark-text hover:bg-dark-raised transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Pack selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {CREDIT_PACKS.map((pack) => {
              const active = pack.id === selectedPack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setSelectedPack(pack)}
                  className={`text-left p-3.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-brand-500/10 border-brand-500 ring-1 ring-brand-500/40'
                      : 'bg-dark-raised/60 border-dark-border hover:border-dark-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-xs font-semibold text-dark-text">{pack.name}</span>
                    {pack.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-300 font-semibold">
                        {pack.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xl font-extrabold text-dark-text tabular-nums">
                    {pack.credits} <span className="text-xs font-medium text-dark-secondary">credits</span>
                  </p>
                  <p className="text-xs font-semibold text-amber-400 mt-1">
                    {formatLkr(pack.priceLkr)}{' '}
                    <span className="text-[11px] font-normal text-dark-secondary">(~${pack.priceUsd})</span>
                  </p>
                  <p className="text-[11px] text-dark-secondary mt-1.5 leading-snug">{pack.description}</p>
                </button>
              );
            })}
          </div>

          {/* Bank Transfer Details */}
          <div className="p-4 rounded-xl bg-dark-raised border border-dark-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-dark-text">
              <Building2 className="w-4 h-4 text-brand-400" />
              Step 1: Transfer {formatLkr(selectedPack.priceLkr)} via Bank Transfer
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-dark-surface border border-dark-border">
                <span className="text-[11px] text-dark-secondary block">Bank &amp; Branch</span>
                <span className="font-semibold text-dark-text">
                  {bank.bankName} ({bank.branch})
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-dark-surface border border-dark-border">
                <span className="text-[11px] text-dark-secondary block">Account Name</span>
                <span className="font-semibold text-dark-text">{bank.accountName}</span>
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-dark-surface border border-dark-border flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-dark-secondary block">Account Number</span>
                  <span className="font-mono font-bold text-dark-text">{bank.accountNumber}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-dark-raised hover:bg-dark-border text-dark-text transition-colors"
                >
                  {copiedAcc ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedAcc ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            {bank.whatsapp && (
              <p className="text-[11px] text-dark-secondary">
                Need faster verification? Send your receipt on WhatsApp: <span className="text-dark-text font-medium">{bank.whatsapp}</span>
              </p>
            )}
          </div>

          {/* Submit Reference Form */}
          <form onSubmit={handleSubmitOrder} className="space-y-3">
            <p className="text-xs font-semibold text-dark-text">
              Step 2: Submit your transfer reference for admin approval
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-dark-secondary mb-1">
                  Transfer Reference / Receipt No. *
                </label>
                <input
                  type="text"
                  required
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="e.g. TXN-8849201 or CEFT Ref"
                  className="w-full px-3 py-2 rounded-lg bg-dark-raised border border-dark-border text-xs text-dark-text focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-dark-secondary mb-1">
                  Sender Name / Note (optional)
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="e.g. Paid from HNB account"
                  className="w-full px-3 py-2 rounded-lg bg-dark-raised border border-dark-border text-xs text-dark-text focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-white transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Submitting Order...'
                : `Submit ${selectedPack.name} (${selectedPack.credits} Credits — ${formatLkr(selectedPack.priceLkr)})`}
            </button>
          </form>

          {/* Recent Orders */}
          {orders.length > 0 && (
            <div className="pt-3 border-t border-dark-border space-y-2">
              <p className="text-xs font-semibold text-dark-text">Your Recent Top-Up Requests</p>
              <div className="space-y-1.5">
                {orders.slice(0, 5).map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-dark-raised/60 border border-dark-border text-xs"
                  >
                    <div>
                      <span className="font-semibold text-dark-text">+{ord.credits_amount} credits</span>
                      <span className="text-dark-secondary ml-2">Ref: {ord.transfer_reference || '—'}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        ord.status === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : ord.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
