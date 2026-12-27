import { getCollection, type CollectionEntry } from 'astro:content';
import { BLOG_CATEGORIES, type BlogCategory } from '../../data/blogCategories';
import {
  getServerSupabaseCredentials,
  type SupabaseArticleRow,
} from '../supabase/client';

type BlogCategorySlug = BlogCategory['slug'];

export type LocalBlogEntry = CollectionEntry<'blog'>;

export interface BlogArticleData {
  title: string;
  seoTitle?: string;
  metaDescription: string;
  excerpt: string;
  status: 'draft' | 'in-review' | 'scheduled' | 'published' | 'archived';
  publishDate: Date;
  updatedDate?: Date;
  author: string;
  category: BlogCategorySlug;
  tags: string[];
  featuredImage: string;
  imageAlt: string;
  canonicalUrl?: string;
  noindex: boolean;
  relatedTools: string[];
  relatedArticles: string[];
  references: { title: string; url: string }[];
  faqs: { question: string; answer: string }[];
}

export interface BlogEntry {
  slug: string;
  body: string;
  data: BlogArticleData;
  source: 'local' | 'supabase';
  scheduledFor?: Date | null;
  localEntry?: LocalBlogEntry;
}

const VALID_CATEGORIES = new Set<string>(BLOG_CATEGORIES.map((c) => c.slug));

function normalizeCategory(slug: string): BlogCategorySlug {
  return VALID_CATEGORIES.has(slug) ? (slug as BlogCategorySlug) : 'tutorials';
}

function normalizeStatus(status: string): BlogArticleData['status'] {
  if (status === 'in_review') return 'in-review';
  if (
    status === 'draft' ||
    status === 'in-review' ||
    status === 'scheduled' ||
    status === 'published' ||
    status === 'archived'
  ) {
    return status;
  }
  return 'draft';
}

export function mapSupabaseRowToBlogEntry(row: SupabaseArticleRow): BlogEntry {
  const publishDate = new Date(row.published_at || row.scheduled_for || row.created_at || Date.now());
  const updatedDate = row.updated_at ? new Date(row.updated_at) : undefined;

  return {
    slug: row.slug,
    body: row.body_markdown || '',
    source: 'supabase',
    scheduledFor: row.scheduled_for ? new Date(row.scheduled_for) : null,
    data: {
      title: row.title,
      seoTitle: row.seo_title || undefined,
      metaDescription: row.meta_description || row.excerpt || row.title,
      excerpt: row.excerpt || row.meta_description || '',
      status: normalizeStatus(row.status),
      publishDate,
      updatedDate,
      author: row.author_id || 'dilan-vinod',
      category: normalizeCategory(row.category_slug),
      tags: Array.isArray(row.tags) ? row.tags : [],
      featuredImage: row.featured_image || '/blog-covers/default.svg',
      imageAlt: row.image_alt || row.title,
      canonicalUrl: row.canonical_url || undefined,
      noindex: Boolean(row.noindex),
      relatedTools: Array.isArray(row.related_tools) ? row.related_tools : [],
      relatedArticles: Array.isArray(row.related_articles) ? row.related_articles : [],
      references: Array.isArray(row.references_json) ? row.references_json : [],
      faqs: Array.isArray(row.faqs_json) ? row.faqs_json : [],
    },
  };
}

// Short TTL cache (15s) to coalesce multiple calls within one SSR render or build pass
// while keeping live Supabase CMS updates visible right away.
const CACHE_TTL_MS = 15_000;
let cachedSupabase: { expiresAt: number; promise: Promise<BlogEntry[]> } | null = null;

async function fetchPublishedSupabaseArticles(): Promise<BlogEntry[]> {
  const now = Date.now();
  if (cachedSupabase && now < cachedSupabase.expiresAt) {
    return cachedSupabase.promise;
  }

  const creds = getServerSupabaseCredentials();
  if (!creds) {
    return [];
  }

  const promise = (async () => {
    try {
      const endpoint = `${creds.url}/rest/v1/articles?select=*&status=eq.published&order=published_at.desc.nullslast`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: creds.anonKey,
          Authorization: `Bearer ${creds.anonKey}`,
          Accept: 'application/json',
        },
      });

      if (!res.ok) {
        console.warn('[blog] Failed to fetch Supabase articles: HTTP', res.status);
        return [];
      }
      const data = (await res.json()) as SupabaseArticleRow[];
      if (!Array.isArray(data)) return [];
      return data.map(mapSupabaseRowToBlogEntry);
    } catch (err) {
      console.warn('[blog] Supabase fetch error:', err);
      return [];
    }
  })();

  cachedSupabase = { expiresAt: now + CACHE_TTL_MS, promise };
  return promise;
}

function wrapLocalEntry(entry: LocalBlogEntry): BlogEntry {
  return {
    slug: entry.slug,
    body: entry.body,
    data: entry.data,
    source: 'local',
    localEntry: entry,
  };
}

export function estimateReadingTimeMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function isArticlePublished(entry: BlogEntry, now = new Date()): boolean {
  if (entry.data.status !== 'published') return false;
  if (entry.source === 'supabase') {
    if (entry.scheduledFor && entry.scheduledFor.getTime() > now.getTime()) {
      return false;
    }
    return true;
  }
  return entry.data.publishDate.getTime() <= now.getTime();
}

export async function getPublishedArticles(): Promise<BlogEntry[]> {
  const [localEntries, supabaseEntries] = await Promise.all([
    getCollection('blog'),
    fetchPublishedSupabaseArticles(),
  ]);

  const bySlug = new Map<string, BlogEntry>();
  for (const entry of localEntries) {
    bySlug.set(entry.slug, wrapLocalEntry(entry));
  }
  // Supabase articles override local entries with the same slug
  for (const entry of supabaseEntries) {
    bySlug.set(entry.slug, entry);
  }

  const now = new Date();
  return Array.from(bySlug.values())
    .filter((entry) => isArticlePublished(entry, now))
    .sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime());
}

export async function getPublishedArticleBySlug(slug: string): Promise<BlogEntry | undefined> {
  const published = await getPublishedArticles();
  return published.find((entry) => entry.slug === slug);
}

export async function getAllArticles(): Promise<BlogEntry[]> {
  const [localEntries, supabaseEntries] = await Promise.all([
    getCollection('blog'),
    fetchPublishedSupabaseArticles(),
  ]);

  const bySlug = new Map<string, BlogEntry>();
  for (const entry of localEntries) {
    bySlug.set(entry.slug, wrapLocalEntry(entry));
  }
  for (const entry of supabaseEntries) {
    bySlug.set(entry.slug, entry);
  }

  return Array.from(bySlug.values()).sort(
    (a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime()
  );
}

export async function getArticlesByCategory(categorySlug: string): Promise<BlogEntry[]> {
  const published = await getPublishedArticles();
  return published.filter((entry) => entry.data.category === categorySlug);
}

export async function getArticlesForTool(toolSlug: string): Promise<BlogEntry[]> {
  const published = await getPublishedArticles();
  return published.filter((entry) => entry.data.relatedTools.includes(toolSlug));
}

export async function getRelatedArticles(current: BlogEntry, limit = 3): Promise<BlogEntry[]> {
  const published = await getPublishedArticles();
  const explicitSlugs = new Set(current.data.relatedArticles);

  const explicit = published.filter(
    (entry) => entry.slug !== current.slug && explicitSlugs.has(entry.slug)
  );
  if (explicit.length >= limit) {
    return explicit.slice(0, limit);
  }

  const sameCategory = published.filter(
    (entry) =>
      entry.slug !== current.slug &&
      !explicitSlugs.has(entry.slug) &&
      entry.data.category === current.data.category
  );

  const fallback = published.filter(
    (entry) =>
      entry.slug !== current.slug &&
      !explicitSlugs.has(entry.slug) &&
      entry.data.category !== current.data.category
  );

  return [...explicit, ...sameCategory, ...fallback].slice(0, limit);
}
