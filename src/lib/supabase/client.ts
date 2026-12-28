import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type ArticleStatus = 'draft' | 'in_review' | 'scheduled' | 'published' | 'archived';
export type AdminRole = 'super_admin' | 'admin' | 'editor' | 'analyst';

export interface SupabaseArticleRow {
  id: string;
  slug: string;
  title: string;
  seo_title: string | null;
  meta_description: string;
  excerpt: string;
  body_markdown: string;
  status: ArticleStatus;
  category_slug: string;
  author_id: string;
  tags: string[];
  featured_image: string;
  image_alt: string;
  canonical_url: string | null;
  noindex: boolean;
  related_tools: string[];
  related_articles: string[];
  references_json: { title: string; url: string }[];
  faqs_json: { question: string; answer: string }[];
  published_at: string | null;
  scheduled_for: string | null;
  updated_at: string;
  created_at: string;
}

export interface SupabaseAuthorRow {
  id: string;
  name: string;
  role: string;
  bio: string;
  profile_url: string;
  same_as: string[];
  created_at: string;
}

export interface SupabaseBlogCategoryRow {
  slug: string;
  name: string;
  description: string;
  created_at: string;
}

export interface CmsAdminRow {
  user_id: string;
  email: string;
  role: AdminRole;
  display_name: string | null;
  created_at: string;
  updated_at?: string;
}

export interface RecentToolEntry {
  slug: string;
  used_at: string;
  action?: string;
}

export interface UserProfileRow {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  status: 'active' | 'suspended';
  email_verified?: boolean;
  email_verified_at?: string | null;
  favorite_tools: string[];
  recent_tools: RecentToolEntry[];
  preferences: {
    analytics_opt_out?: boolean;
  };
  tool_runs_count: number;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface TrackingSessionRow {
  session_id: string;
  visitor_id: string;
  user_id: string | null;
  entry_path: string;
  current_path: string;
  referrer: string | null;
  referrer_domain: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device_type: string;
  browser: string | null;
  os: string | null;
  screen_size: string | null;
  language: string | null;
  timezone: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  ip_hash: string | null;
  page_views: number;
  events_count: number;
  tool_runs: number;
  errors_count: number;
  started_at: string;
  last_seen_at: string;
}

export interface TrackingEventRow {
  id: string;
  session_id: string;
  visitor_id: string;
  user_id: string | null;
  event_name: string;
  path: string;
  tool_slug: string | null;
  article_slug: string | null;
  search_query: string | null;
  search_results_count: number | null;
  duration_ms: number | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ToolOverrideRow {
  tool_slug: string;
  availability_status: 'available' | 'maintenance' | 'hidden';
  featured: boolean | null;
  badge_text: string | null;
  notice_message: string | null;
  max_file_size_mb: number | null;
  updated_by: string | null;
  updated_at: string;
}

export interface GlobalSiteSettings {
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_link_url: string;
  announcement_link_label: string;
  announcement_variant: 'accent' | 'info' | 'warning';
  tracking_enabled: boolean;
  track_searches: boolean;
  track_errors: boolean;
  allow_public_signups: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
}

export const DEFAULT_GLOBAL_SETTINGS: GlobalSiteSettings = {
  announcement_enabled: false,
  announcement_text: '',
  announcement_link_url: '',
  announcement_link_label: 'Learn more',
  announcement_variant: 'accent',
  tracking_enabled: true,
  track_searches: true,
  track_errors: true,
  allow_public_signups: true,
  maintenance_mode: false,
  maintenance_message: 'Scheduled maintenance in progress. Client-side tools remain available.',
};

export interface ContactSubmissionRow {
  id: string;
  name: string;
  email: string;
  subject: 'feature' | 'bug' | 'partnership' | 'other';
  message: string;
  page_url: string | null;
  visitor_id: string | null;
  user_id: string | null;
  status: 'new' | 'in_progress' | 'resolved' | 'archived';
  priority: 'low' | 'normal' | 'high';
  admin_notes: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminAuditLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface UserCreditWalletRow {
  user_id: string;
  free_credits_balance: number;
  paid_credits_balance: number;
  total_credits_used: number;
  updated_at: string;
  created_at: string;
}

export interface CreditTransactionRow {
  id: string;
  user_id: string;
  delta: number;
  bucket: 'free' | 'paid';
  type:
    | 'signup_bonus'
    | 'transcription_debit'
    | 'transcription_refund'
    | 'purchase'
    | 'admin_grant'
    | 'admin_adjust';
  reference_id: string | null;
  note: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CreditOrderRow {
  id: string;
  user_id: string;
  pack_id: string;
  credits_amount: number;
  amount_minor: number;
  currency: 'LKR' | 'USD';
  provider: 'manual_bank' | 'payhere' | 'stripe' | 'lemonsqueezy';
  provider_order_id: string | null;
  transfer_reference: string;
  customer_note: string;
  admin_notes: string;
  status: 'pending' | 'paid' | 'rejected' | 'refunded';
  reviewed_by: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export function getServerSupabaseCredentials(): { url: string; anonKey: string } | null {
  const url =
    (typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_SUPABASE_URL) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_URL : '') ||
    '';
  const anonKey =
    (typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_SUPABASE_ANON_KEY) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_ANON_KEY : '') ||
    '';
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ''), anonKey };
}

export function createServerSupabaseClient(): SupabaseClient | null {
  const creds = getServerSupabaseCredentials();
  if (!creds) return null;
  const wsTransport =
    typeof WebSocket !== 'undefined'
      ? WebSocket
      : (class NoopWebSocket {} as unknown as typeof WebSocket);
  return createClient(creds.url, creds.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      transport: wsTransport,
    },
  });
}
