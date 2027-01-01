import { getSupabaseClient } from '../supabase/client';

export interface UsdCreditPack {
  id: 'usd_starter_25' | 'usd_pro_100' | 'usd_agency_300';
  name: string;
  credits: number;
  priceUsd: number;
  badge?: string;
  description: string;
}

export const USD_CREDIT_PACKS: UsdCreditPack[] = [
  {
    id: 'usd_starter_25',
    name: 'Starter Pack',
    credits: 25,
    priceUsd: 5,
    description: 'Great for occasional bank statements, redactions, or batches.',
  },
  {
    id: 'usd_pro_100',
    name: 'Pro Pack',
    credits: 100,
    priceUsd: 15,
    badge: 'Most Popular',
    description: 'Best value for freelancers, bookkeepers, and agencies.',
  },
  {
    id: 'usd_agency_300',
    name: 'Agency Pack',
    credits: 300,
    priceUsd: 39,
    badge: 'Best Rate',
    description: 'High-volume credits shared across all FixLanka Pro tools.',
  },
];

export interface CreditWalletSummary {
  freeCredits: number;
  paidCredits: number;
  totalCredits: number;
  totalUsed: number;
}

export const PRO_TOOL_LIMITS = {
  bankStatement: {
    freeMaxPages: 3,
    pagesPerCredit: 5,
  },
  pdfRedactor: {
    freeMaxPages: 2,
    creditsPerProDocument: 1,
  },
} as const;

export function calculateBankStatementCredits(totalPages: number): number {
  if (totalPages <= PRO_TOOL_LIMITS.bankStatement.freeMaxPages) return 0;
  return Math.max(1, Math.ceil(totalPages / PRO_TOOL_LIMITS.bankStatement.pagesPerCredit));
}

export async function getAuthSessionToken(): Promise<{
  token: string | null;
  email: string | null;
}> {
  const client = getSupabaseClient();
  if (!client) return { token: null, email: null };
  const { data } = await client.auth.getSession();
  return {
    token: data.session?.access_token ?? null,
    email: data.session?.user?.email ?? null,
  };
}

export async function fetchWalletBalance(): Promise<{
  wallet: CreditWalletSummary | null;
  signedIn: boolean;
  email: string | null;
  error?: string;
}> {
  const { token, email } = await getAuthSessionToken();
  if (!token) {
    return { wallet: null, signedIn: false, email: null };
  }

  try {
    const res = await fetch('/api/captions/balance', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = await res.json();
    if (!res.ok) {
      return {
        wallet: null,
        signedIn: true,
        email,
        error: payload?.error || 'Could not load credit balance.',
      };
    }
    return {
      wallet: payload.wallet as CreditWalletSummary,
      signedIn: true,
      email,
    };
  } catch {
    return {
      wallet: null,
      signedIn: true,
      email,
      error: 'Network error while loading credits.',
    };
  }
}

export async function debitProToolCredits(params: {
  toolSlug: string;
  credits: number;
  note: string;
  metadata?: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  wallet?: CreditWalletSummary;
  error?: string;
  code?: string;
}> {
  const { token } = await getAuthSessionToken();
  if (!token) {
    return {
      ok: false,
      code: 'auth_required',
      error: 'Please sign in to unlock Pro exports with your FixLanka credits.',
    };
  }

  try {
    const res = await fetch('/api/credits/debit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const payload = await res.json();
    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        code: payload?.code || 'debit_failed',
        error: payload?.error || 'Could not debit credits.',
      };
    }
    return {
      ok: true,
      wallet: payload.wallet as CreditWalletSummary,
    };
  } catch {
    return {
      ok: false,
      code: 'network_error',
      error: 'Network error while verifying credits. Please try again.',
    };
  }
}
