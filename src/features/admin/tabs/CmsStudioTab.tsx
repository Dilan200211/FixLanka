import React, { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { AUTHORS } from '../../../data/authors';
import { BLOG_CATEGORIES } from '../../../data/blogCategories';
import { TOOLS } from '../../../data/tools';
import { renderMarkdown } from '../../../lib/blog/markdown';
import type {
  AdminRole,
  ArticleStatus,
  SupabaseArticleRow,
  SupabaseAuthorRow,
  SupabaseBlogCategoryRow,
} from '../../../lib/supabase/client';
import { canWriteCms, logAdminAction } from '../adminUtils';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const EMPTY_ARTICLE_FORM = {
  id: '',
  title: '',
  slug: '',
  seo_title: '',
  meta_description: '',
  excerpt: '',
  body_markdown: '',
  status: 'draft' as ArticleStatus,
  category_slug: BLOG_CATEGORIES[0].slug,
  author_id: 'dilan-vinod',
  tags_csv: '',
  featured_image: '/blog-covers/default.svg',
  image_alt: '',
  canonical_url: '',
  noindex: false,
  related_tools: [] as string[],
  related_articles_csv: '',
  scheduled_for: '',
  faqs: [] as { question: string; answer: string }[],
  references: [] as { title: string; url: string }[],
};

export default function CmsStudioTab({
  supabase,
  actor,
  adminRole,
  articles,
  onReloadArticles,
}: {
  supabase: SupabaseClient | null;
  actor: { id: string; email: string };
  adminRole: AdminRole | null;
  articles: SupabaseArticleRow[];
  onReloadArticles: () => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'articles' | 'editor' | 'taxonomy' | 'media'>('articles');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [form, setForm] = useState(EMPTY_ARTICLE_FORM);
  const [editorLayout, setEditorLayout] = useState<'split' | 'write' | 'preview'>('split');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Taxonomy & Media state
  const [authors, setAuthors] = useState<SupabaseAuthorRow[]>([]);
  const [categories, setCategories] = useState<SupabaseBlogCategoryRow[]>([]);
  const [authorDraft, setAuthorDraft] = useState({
    id: '',
    name: '',
    role: '',
    bio: '',
    profile_url: 'https://fixlanka.com/about/',
  });
  const [catDraft, setCatDraft] = useState({ slug: '', name: '', description: '' });
  const [mediaFiles, setMediaFiles] = useState<{ name: string; url: string; created_at?: string | null }[]>([]);

  const canWrite = canWriteCms(adminRole);

  const loadTaxonomyAndMedia = async () => {
    if (!supabase) return;
    try {
      const [{ data: authRows }, { data: catRows }, { data: storageRows }] = await Promise.all([
        supabase.from('authors').select('*').order('name'),
        supabase.from('blog_categories').select('*').order('name'),
        supabase.storage.from('blog-images').list('covers', { limit: 100 }),
      ]);
      if (authRows) setAuthors(authRows as SupabaseAuthorRow[]);
      if (catRows) setCategories(catRows as SupabaseBlogCategoryRow[]);
      if (storageRows) {
        const files = storageRows
          .filter((f) => f && f.name && f.name !== '.emptyFolderPlaceholder')
          .map((f) => ({
            name: f.name,
            created_at: f.created_at ?? null,
            url: supabase.storage.from('blog-images').getPublicUrl(`covers/${f.name}`).data.publicUrl,
          }));
        setMediaFiles(files);
      }
    } catch {
      // Keep fallback static authors & categories if storage/tables are unavailable
    }
  };

  useEffect(() => {
    loadTaxonomyAndMedia();
  }, [supabase]);

  const effectiveCategories = categories.length > 0 ? categories : BLOG_CATEGORIES;
  const effectiveAuthors: SupabaseAuthorRow[] =
    authors.length > 0
      ? authors
      : Object.values(AUTHORS).map((a) => ({
          id: a.id,
          name: a.name,
          role: a.role,
          bio: a.bio,
          profile_url: a.url,
          same_as: a.sameAs || [],
          created_at: '',
        }));

  const filteredArticles = useMemo(() => {
    const q = searchText.toLowerCase().trim();
    return articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (a.title || '').toLowerCase().includes(q) ||
        (a.slug || '').toLowerCase().includes(q) ||
        (a.category_slug || '').toLowerCase().includes(q)
      );
    });
  }, [articles, statusFilter, searchText]);

  // Live Markdown render & Editorial SEO Score
  const renderedPreview = useMemo(
    () => renderMarkdown(form.body_markdown),
    [form.body_markdown]
  );

  const editorialChecks = useMemo(() => {
    const words = form.body_markdown.trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.ceil(words / 200));
    const effSeoTitle = (form.seo_title || form.title).trim();
    const h2Count = renderedPreview.headings.filter((h) => h.depth === 2).length;

    const checks = [
      { label: 'SEO title 30–65 chars', ok: effSeoTitle.length >= 30 && effSeoTitle.length <= 65 },
      {
        label: 'Meta description 100–160 chars',
        ok: form.meta_description.trim().length >= 100 && form.meta_description.trim().length <= 160,
      },
      { label: 'Image alt text provided', ok: form.image_alt.trim().length >= 5 },
      { label: 'At least 2 H2 sections', ok: h2Count >= 2 },
      { label: '300+ words depth', ok: words >= 300 },
      { label: 'Linked ≥1 related tool', ok: form.related_tools.length >= 1 },
      { label: 'Structured FAQ items', ok: form.faqs.length >= 1 },
    ];
    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { words, readMin, score, checks };
  }, [form, renderedPreview]);

  const handleEditArticle = (art: SupabaseArticleRow) => {
    setForm({
      id: art.id || '',
      title: art.title || '',
      slug: art.slug || '',
      seo_title: art.seo_title ?? '',
      meta_description: art.meta_description ?? '',
      excerpt: art.excerpt ?? '',
      body_markdown: art.body_markdown ?? '',
      status: art.status || 'draft',
      category_slug: art.category_slug || BLOG_CATEGORIES[0].slug,
      author_id: art.author_id || 'dilan-vinod',
      tags_csv: (Array.isArray(art.tags) ? art.tags : []).join(', '),
      featured_image: art.featured_image || '/blog-covers/default.svg',
      image_alt: art.image_alt ?? '',
      canonical_url: art.canonical_url ?? '',
      noindex: Boolean(art.noindex),
      related_tools: Array.isArray(art.related_tools) ? art.related_tools : [],
      related_articles_csv: (Array.isArray(art.related_articles) ? art.related_articles : []).join(', '),
      scheduled_for: art.scheduled_for ? art.scheduled_for.slice(0, 16) : '',
      faqs: Array.isArray(art.faqs_json) ? art.faqs_json : [],
      references: Array.isArray(art.references_json) ? art.references_json : [],
    });
    setSubTab('editor');
  };

  const handleDuplicateArticle = (art: SupabaseArticleRow) => {
    handleEditArticle({
      ...art,
      id: '',
      title: `${art.title} (Copy)`,
      slug: `${art.slug}-copy`,
      status: 'draft',
    });
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>, applyToForm = true) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !canWrite) return;
    setBusy(true);
    setMsg('');
    const ext = file.name.split('.').pop() || 'png';
    const cleanName = `${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, ''))}.${ext}`;
    const path = `covers/${cleanName}`;
    const { error } = await supabase.storage.from('blog-images').upload(path, file, { upsert: true });
    if (error) {
      setBusy(false);
      setMsg(`Image upload failed: ${error.message}`);
      return;
    }
    const { data } = supabase.storage.from('blog-images').getPublicUrl(path);
    if (applyToForm) {
      setForm((prev) => ({ ...prev, featured_image: data.publicUrl }));
    }
    await logAdminAction(
      supabase,
      actor,
      'media.upload',
      'blog-images',
      path,
      `Uploaded blog image ${cleanName}`
    );
    setBusy(false);
    setMsg('Image uploaded to Supabase Storage.');
    await loadTaxonomyAndMedia();
  };

  const handleDeleteMedia = async (name: string) => {
    if (!supabase || !canWrite || !confirm(`Delete covers/${name} from storage?`)) return;
    setBusy(true);
    const { error } = await supabase.storage.from('blog-images').remove([`covers/${name}`]);
    setBusy(false);
    if (error) {
      setMsg(`Delete failed: ${error.message}`);
      return;
    }
    setMsg(`Deleted ${name}.`);
    await loadTaxonomyAndMedia();
  };

  const handleSaveArticle = async (overrideStatus?: ArticleStatus) => {
    if (!supabase || !canWrite) return;
    setBusy(true);
    setMsg('');
    const targetStatus = overrideStatus ?? form.status;
    const payload = {
      title: form.title.trim(),
      slug: (form.slug || slugify(form.title)).trim(),
      seo_title: form.seo_title.trim() || null,
      meta_description: form.meta_description.trim(),
      excerpt: form.excerpt.trim(),
      body_markdown: form.body_markdown,
      status: targetStatus,
      category_slug: form.category_slug,
      author_id: form.author_id,
      tags: form.tags_csv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      featured_image: form.featured_image.trim() || '/blog-covers/default.svg',
      image_alt: form.image_alt.trim() || form.title.trim(),
      canonical_url: form.canonical_url.trim() || null,
      noindex: form.noindex,
      related_tools: form.related_tools,
      related_articles: form.related_articles_csv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      faqs_json: form.faqs.filter((f) => f.question.trim() && f.answer.trim()),
      references_json: form.references.filter((r) => r.title.trim() && r.url.trim()),
      scheduled_for: form.scheduled_for ? new Date(form.scheduled_for).toISOString() : null,
      published_at: targetStatus === 'published' ? new Date().toISOString() : null,
    };

    const res = form.id
      ? await supabase.from('articles').update(payload).eq('id', form.id).select().single()
      : await supabase.from('articles').insert(payload).select().single();

    setBusy(false);
    if (res.error) {
      setMsg(`Save failed: ${res.error.message}`);
      return;
    }

    await logAdminAction(
      supabase,
      actor,
      `article.${targetStatus}`,
      'articles',
      res.data?.id || payload.slug,
      `${form.id ? 'Updated' : 'Created'} article "${payload.title}" (${targetStatus})`,
      { slug: payload.slug, status: targetStatus }
    );

    setMsg(`Saved "${payload.title}" (${targetStatus}).`);
    setForm(EMPTY_ARTICLE_FORM);
    setSubTab('articles');
    await onReloadArticles();
  };

  const handleDeleteArticle = async (art: SupabaseArticleRow) => {
    if (!supabase || !canWrite || !confirm(`Delete "${art.title}" permanently?`)) return;
    setBusy(true);
    const { error } = await supabase.from('articles').delete().eq('id', art.id);
    setBusy(false);
    if (error) {
      setMsg(`Delete failed: ${error.message}`);
      return;
    }
    await logAdminAction(
      supabase,
      actor,
      'article.delete',
      'articles',
      art.id,
      `Deleted article "${art.title}" (/${art.slug}/)`
    );
    setMsg(`Deleted "${art.title}".`);
    await onReloadArticles();
  };

  const handleSaveAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !canWrite) return;
    setBusy(true);
    const id = slugify(authorDraft.id || authorDraft.name);
    const { error } = await supabase.from('authors').upsert(
      {
        id,
        name: authorDraft.name.trim(),
        role: authorDraft.role.trim(),
        bio: authorDraft.bio.trim(),
        profile_url: authorDraft.profile_url.trim() || 'https://fixlanka.com/about/',
      },
      { onConflict: 'id' }
    );
    setBusy(false);
    if (error) {
      setMsg(`Author save failed: ${error.message}`);
      return;
    }
    await logAdminAction(supabase, actor, 'author.upsert', 'authors', id, `Saved author ${authorDraft.name}`);
    setAuthorDraft({ id: '', name: '', role: '', bio: '', profile_url: 'https://fixlanka.com/about/' });
    setMsg(`Saved author "${authorDraft.name}".`);
    await loadTaxonomyAndMedia();
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !canWrite) return;
    setBusy(true);
    const slug = slugify(catDraft.slug || catDraft.name);
    const { error } = await supabase.from('blog_categories').upsert(
      {
        slug,
        name: catDraft.name.trim(),
        description: catDraft.description.trim(),
      },
      { onConflict: 'slug' }
    );
    setBusy(false);
    if (error) {
      setMsg(`Category save failed: ${error.message}`);
      return;
    }
    await logAdminAction(supabase, actor, 'category.upsert', 'blog_categories', slug, `Saved blog category ${catDraft.name}`);
    setCatDraft({ slug: '', name: '', description: '' });
    setMsg(`Saved category "${catDraft.name}".`);
    await loadTaxonomyAndMedia();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/25 text-xs text-dark-text">
          {msg}
        </div>
      )}

      {/* CMS Studio Sub-Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['articles', `Articles (${articles.length})`, <FileText key="a" className="w-3.5 h-3.5" />],
              ['editor', form.id ? 'Editing Article' : 'New Article', <Edit3 key="e" className="w-3.5 h-3.5" />],
              ['taxonomy', 'Authors & Categories', <FolderKanban key="t" className="w-3.5 h-3.5" />],
              ['media', `Media Library (${mediaFiles.length})`, <ImageIcon key="m" className="w-3.5 h-3.5" />],
            ] as const
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`btn btn-sm ${subTab === key ? 'btn-primary' : 'btn-ghost'}`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {canWrite && subTab !== 'editor' && (
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_ARTICLE_FORM);
              setSubTab('editor');
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Article
          </button>
        )}
      </div>

      {/* SUB-TAB 1: ARTICLES DIRECTORY */}
      {subTab === 'articles' && (
        <div className="panel overflow-hidden text-xs">
          <div className="p-4 border-b border-dark-border flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-grow max-w-sm">
              <Search className="w-3.5 h-3.5 text-dark-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search title, slug, or category..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
            >
              <option value="all">All statuses ({articles.length})</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="in_review">In Review</option>
              <option value="scheduled">Scheduled</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div className="divide-y divide-dark-border">
            {filteredArticles.map((art) => (
              <div key={art.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-dark-raised/30">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-dark-text text-sm">{art.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                        art.status === 'published'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : art.status === 'scheduled'
                            ? 'bg-sky-500/15 text-sky-400'
                            : 'bg-dark-bg border border-dark-border text-dark-muted'
                      }`}
                    >
                      {art.status}
                    </span>
                    {art.noindex && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 font-mono text-[10px]">
                        NOINDEX
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-dark-muted">
                    /blog/{art.slug}/ • {art.category_slug} • by {art.author_id} •{' '}
                    {(art.related_tools || []).length} tools • {(art.faqs_json || []).length} FAQs
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {art.status === 'published' && (
                    <a
                      href={`/blog/${art.slug}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View
                    </a>
                  )}
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEditArticle(art)}
                        className="btn btn-ghost btn-sm"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateArticle(art)}
                        className="btn btn-ghost btn-sm"
                        title="Clone article"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteArticle(art)}
                        className="btn btn-ghost btn-sm text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {filteredArticles.length === 0 && (
              <div className="p-8 text-center text-dark-muted">
                No Supabase CMS articles match this filter yet. Static Markdown guides in{' '}
                <code className="font-mono">src/content/blog/</code> continue serving automatically.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SPLIT-PANE ARTICLE STUDIO */}
      {subTab === 'editor' && (
        <div className="space-y-6 text-xs">
          {/* Editorial SEO Readiness Bar */}
          <div className="panel p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl bg-dark-bg border border-dark-border flex items-center justify-center font-mono font-bold text-sm"
                style={{ color: 'var(--accent)' }}
              >
                {editorialChecks.score}%
              </div>
              <div>
                <div className="font-semibold text-dark-text">
                  Editorial &amp; SEO Readiness • {editorialChecks.words} words (~{editorialChecks.readMin} min read)
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[11px]">
                  {editorialChecks.checks.map((c) => (
                    <span
                      key={c.label}
                      className={`inline-flex items-center gap-1 ${
                        c.ok ? 'text-emerald-400' : 'text-dark-muted'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex rounded-full p-0.5 bg-dark-bg border border-dark-border font-mono text-[11px]">
              {(['split', 'write', 'preview'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEditorLayout(mode)}
                  className={`px-3 py-1 rounded-full uppercase ${
                    editorLayout === mode ? 'bg-dark-card text-dark-text font-semibold' : 'text-dark-muted'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Metadata Form */}
          <div className="panel p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-dark-text mb-1">H1 Article Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      title: e.target.value,
                      slug: p.id ? p.slug : slugify(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">URL Slug</label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">
                  SEO Title ({form.seo_title.length}/60)
                </label>
                <input
                  type="text"
                  value={form.seo_title}
                  onChange={(e) => setForm((p) => ({ ...p, seo_title: e.target.value }))}
                  placeholder="Optional custom <title> override..."
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-dark-text mb-1">Category</label>
                  <select
                    value={form.category_slug}
                    onChange={(e) => setForm((p) => ({ ...p, category_slug: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                  >
                    {effectiveCategories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-dark-text mb-1">Author</label>
                  <select
                    value={form.author_id}
                    onChange={(e) => setForm((p) => ({ ...p, author_id: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                  >
                    {effectiveAuthors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-dark-text mb-1">
                  Meta Description ({form.meta_description.length}/160)
                </label>
                <textarea
                  rows={2}
                  value={form.meta_description}
                  onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Card Excerpt</label>
                <textarea
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block font-medium text-dark-text mb-1">Featured Image URL</label>
                <input
                  type="text"
                  value={form.featured_image}
                  onChange={(e) => setForm((p) => ({ ...p, featured_image: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e, true)}
                  className="mt-1.5 text-[11px]"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Image Alt Text</label>
                <input
                  type="text"
                  value={form.image_alt}
                  onChange={(e) => setForm((p) => ({ ...p, image_alt: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={form.tags_csv}
                  onChange={(e) => setForm((p) => ({ ...p, tags_csv: e.target.value }))}
                  placeholder="webp, image compression, performance"
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Canonical Override</label>
                <input
                  type="url"
                  value={form.canonical_url}
                  onChange={(e) => setForm((p) => ({ ...p, canonical_url: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                />
              </div>
            </div>

            {/* Split-Pane Markdown & Live Rendered HTML Preview */}
            <div
              className={`grid gap-4 ${
                editorLayout === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {editorLayout !== 'preview' && (
                <div>
                  <label className="block font-medium text-dark-text mb-1">
                    Markdown Body
                  </label>
                  <textarea
                    rows={18}
                    value={form.body_markdown}
                    onChange={(e) => setForm((p) => ({ ...p, body_markdown: e.target.value }))}
                    placeholder="## Overview&#10;&#10;Write clean technical guidance using Markdown..."
                    className="w-full px-3.5 py-3 rounded-xl bg-dark-bg border border-dark-border text-dark-text font-mono leading-relaxed"
                  />
                </div>
              )}

              {editorLayout !== 'write' && (
                <div>
                  <span className="block font-medium text-dark-text mb-1">
                    Rendered HTML Preview ({renderedPreview.headings.length} headings)
                  </span>
                  <div
                    className="p-4 rounded-xl bg-dark-bg border border-dark-border max-h-[430px] overflow-y-auto blog-prose text-sm text-dark-secondary space-y-3"
                    dangerouslySetInnerHTML={{
                      __html:
                        renderedPreview.html ||
                        '<p class="text-dark-muted">Start typing Markdown to see the live rendered article preview...</p>',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Related Tools Picker */}
            <div>
              <label className="block font-medium text-dark-text mb-1.5">
                Related Tools ({form.related_tools.length} selected)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TOOLS.map((t) => {
                  const active = form.related_tools.includes(t.slug);
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          related_tools: active
                            ? p.related_tools.filter((s) => s !== t.slug)
                            : [...p.related_tools, t.slug],
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                        active
                          ? 'bg-brand-600 border-brand-600 text-white font-medium'
                          : 'bg-dark-bg border-dark-border text-dark-secondary hover:text-dark-text'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Structured FAQ & References Builders */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              {/* FAQs Builder */}
              <div className="p-4 rounded-xl bg-dark-bg border border-dark-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-dark-text">
                    Structured Q&amp;A / FAQs ({form.faqs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        faqs: [...p.faqs, { question: '', answer: '' }],
                      }))
                    }
                    className="btn btn-ghost btn-sm"
                  >
                    <Plus className="w-3 h-3" /> Add FAQ
                  </button>
                </div>
                {form.faqs.map((faq, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-dark-card border border-dark-border space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Question..."
                        value={faq.question}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            faqs: p.faqs.map((item, i) =>
                              i === idx ? { ...item, question: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-dark-bg border border-dark-border text-dark-text"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            faqs: p.faqs.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Concise, helpful answer..."
                      value={faq.answer}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          faqs: p.faqs.map((item, i) =>
                            i === idx ? { ...item, answer: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-dark-bg border border-dark-border text-dark-text"
                    />
                  </div>
                ))}
              </div>

              {/* References Builder */}
              <div className="p-4 rounded-xl bg-dark-bg border border-dark-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-dark-text">
                    Technical References ({form.references.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        references: [...p.references, { title: '', url: '' }],
                      }))
                    }
                    className="btn btn-ghost btn-sm"
                  >
                    <Plus className="w-3 h-3" /> Add Reference
                  </button>
                </div>
                {form.references.map((ref, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-dark-card border border-dark-border space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        placeholder="Specification or MDN title..."
                        value={ref.title}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            references: p.references.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-dark-bg border border-dark-border text-dark-text"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            references: p.references.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="url"
                      placeholder="https://developer.mozilla.org/..."
                      value={ref.url}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          references: p.references.map((item, i) =>
                            i === idx ? { ...item, url: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-dark-bg border border-dark-border text-dark-text font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Workflow Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pt-2 border-t border-dark-border">
              <div>
                <label className="block font-medium text-dark-text mb-1">Workflow Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as ArticleStatus }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                >
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-dark-text mb-1">Schedule Date (optional)</label>
                <input
                  type="datetime-local"
                  value={form.scheduled_for}
                  onChange={(e) => setForm((p) => ({ ...p, scheduled_for: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-dark-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.noindex}
                  onChange={(e) => setForm((p) => ({ ...p, noindex: e.target.checked }))}
                  className="w-4 h-4 accent-lime-500"
                />
                <span>Set robots noindex</span>
              </label>
            </div>

            {canWrite && (
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveArticle('draft')}
                  className="btn btn-ghost"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveArticle()}
                  className="btn btn-ghost"
                >
                  Save ({form.status})
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveArticle('published')}
                  className="btn btn-primary"
                >
                  Publish Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: AUTHORS & BLOG CATEGORIES */}
      {subTab === 'taxonomy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="panel p-5 space-y-4">
            <h3 className="text-sm font-semibold text-dark-text">
              Authors ({effectiveAuthors.length})
            </h3>
            <div className="divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border">
              {effectiveAuthors.map((a) => (
                <div key={a.id} className="p-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-dark-text">{a.name}</div>
                    <div className="text-[11px] text-dark-muted font-mono">
                      {a.id} • {a.role}
                    </div>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        setAuthorDraft({
                          id: a.id,
                          name: a.name,
                          role: a.role,
                          bio: a.bio,
                          profile_url: a.profile_url,
                        })
                      }
                      className="text-dark-secondary hover:text-dark-text underline"
                    >
                      Edit
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canWrite && (
              <form onSubmit={handleSaveAuthor} className="space-y-3 pt-2">
                <div className="mono-label">Add / Update Author</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={authorDraft.name}
                    onChange={(e) => setAuthorDraft((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                  />
                  <input
                    type="text"
                    placeholder="Slug ID (auto)"
                    value={authorDraft.id}
                    onChange={(e) => setAuthorDraft((p) => ({ ...p, id: e.target.value }))}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Role / Title"
                  value={authorDraft.role}
                  onChange={(e) => setAuthorDraft((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Short author bio..."
                  value={authorDraft.bio}
                  onChange={(e) => setAuthorDraft((p) => ({ ...p, bio: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
                <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                  Save Author
                </button>
              </form>
            )}
          </div>

          <div className="panel p-5 space-y-4">
            <h3 className="text-sm font-semibold text-dark-text">
              Blog Categories ({effectiveCategories.length})
            </h3>
            <div className="max-h-72 overflow-y-auto divide-y divide-dark-border rounded-xl bg-dark-bg border border-dark-border">
              {effectiveCategories.map((c) => (
                <div key={c.slug} className="p-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-dark-text">{c.name}</div>
                    <div className="text-[11px] text-dark-muted font-mono">/{c.slug}/</div>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        setCatDraft({ slug: c.slug, name: c.name, description: c.description })
                      }
                      className="text-dark-secondary hover:text-dark-text underline"
                    >
                      Edit
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canWrite && (
              <form onSubmit={handleSaveCategory} className="space-y-3 pt-2">
                <div className="mono-label">Add / Update Category</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Category Name"
                    value={catDraft.name}
                    onChange={(e) => setCatDraft((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                  />
                  <input
                    type="text"
                    placeholder="Slug (auto)"
                    value={catDraft.slug}
                    onChange={(e) => setCatDraft((p) => ({ ...p, slug: e.target.value }))}
                    className="px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text font-mono"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Category SEO description..."
                  value={catDraft.description}
                  onChange={(e) => setCatDraft((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-dark-bg border border-dark-border text-dark-text"
                />
                <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                  Save Category
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: SUPABASE STORAGE MEDIA BROWSER */}
      {subTab === 'media' && (
        <div className="panel p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-dark-text">
                Supabase Storage Media Library (`blog-images/covers`)
              </h3>
              <p className="text-dark-muted">
                Upload cover graphics and copy public CDN URLs into articles
              </p>
            </div>
            {canWrite && (
              <label className="btn btn-primary btn-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImage(e, false)}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {mediaFiles.length === 0 ? (
            <div className="p-10 rounded-xl bg-dark-bg border border-dark-border text-center text-dark-muted">
              No uploaded files in `blog-images/covers` yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {mediaFiles.map((file) => (
                <div
                  key={file.name}
                  className="rounded-xl bg-dark-bg border border-dark-border overflow-hidden flex flex-col justify-between"
                >
                  <img
                    src={file.url}
                    alt={file.name}
                    className="w-full h-32 object-cover bg-dark-card"
                    loading="lazy"
                  />
                  <div className="p-3 space-y-2">
                    <div className="font-mono text-[11px] text-dark-text truncate" title={file.name}>
                      {file.name}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(file.url);
                          setMsg(`Copied URL for ${file.name}`);
                        }}
                        className="btn btn-ghost btn-sm"
                      >
                        <Copy className="w-3 h-3" /> Copy URL
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(file.name)}
                          className="text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
