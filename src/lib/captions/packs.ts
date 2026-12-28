export interface CreditPack {
  id: 'starter_30' | 'creator_100' | 'studio_300';
  name: string;
  credits: number;
  minutesLabel: string;
  priceLkr: number;
  priceUsd: number;
  badge?: string;
  description: string;
}

export const FREE_STARTER_CREDITS = 5;
export const MAX_AI_AUDIO_DURATION_SECONDS = 600; // 10 minutes per clip for free Gemini API stability

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'starter_30',
    name: 'Starter Pack',
    credits: 30,
    minutesLabel: '30 mins of AI captions',
    priceLkr: 750,
    priceUsd: 2.5,
    description: 'Ideal for 20–30 TikToks, Reels, or YouTube Shorts.',
  },
  {
    id: 'creator_100',
    name: 'Creator Pack',
    credits: 100,
    minutesLabel: '100 mins of AI captions',
    priceLkr: 2000,
    priceUsd: 6.5,
    badge: 'Most Popular',
    description: 'Best value for regular Sri Lankan creators & agencies.',
  },
  {
    id: 'studio_300',
    name: 'Studio Pack',
    credits: 300,
    minutesLabel: '300 mins of AI captions',
    priceLkr: 5000,
    priceUsd: 16,
    badge: 'Best Rate',
    description: 'High-volume pack for podcasts, YouTube channels & teams.',
  },
];

export function getCreditPackById(id: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.id === id);
}

/**
 * 1 credit = 1 minute of AI transcription (rounded up, minimum 1 credit).
 */
export function calculateCreditsForSeconds(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 1;
  return Math.max(1, Math.ceil(durationSeconds / 60));
}

export function formatLkr(amount: number): string {
  return `LKR ${amount.toLocaleString('en-LK')}`;
}

export interface BankTransferDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  whatsapp: string;
}

export function getPublicBankDetails(): BankTransferDetails {
  const env = (typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env
    : {}) as Record<string, string | undefined>;
  return {
    bankName: env.PUBLIC_BANK_NAME || 'Commercial Bank of Ceylon',
    accountName: env.PUBLIC_BANK_ACCOUNT_NAME || 'FixLanka Digital',
    accountNumber: env.PUBLIC_BANK_ACCOUNT_NUMBER || 'Contact admin for account number',
    branch: env.PUBLIC_BANK_BRANCH || 'Colombo',
    whatsapp: env.PUBLIC_BANK_WHATSAPP || '',
  };
}
