# Connecting Supabase CMS, User Tracking & Advanced Admin Panel

FixLanka Tools includes an enterprise **Supabase Control Center (`/admin/`)**, privacy-safe **First-Party User Tracking (`/api/track`)**, and optional **User Workspace Accounts (`/account/`)** while keeping all file processing 100% client-side.

## 1. Run Database Migrations in Supabase
1. Open your Supabase project's **SQL Editor** at [supabase.com](https://supabase.com/).
2. Run the migrations in order:
   1. `supabase/migrations/001_blog_cms.sql` — Blog CMS (`articles`, `authors`, `blog_categories`, `cms_admins`, `blog-images` Storage bucket).
   2. `supabase/migrations/002_grants.sql` — Base PostgreSQL API role grants.
   3. `supabase/migrations/003_tracking_accounts_admin.sql` — Adds:
      - **RBAC Roles** on `public.cms_admins` (`super_admin`, `admin`, `editor`, `analyst`).
      - **Optional User Accounts** (`public.user_profiles` + `on_auth_user_created` trigger for synced favorite tools, recent tool runs, and telemetry opt-out).
      - **First-Party Telemetry** (`public.tracking_sessions`, `public.tracking_events`, and the `public.ingest_tracking_event` `SECURITY DEFINER` RPC so visitors can write events without reading other visitors' sessions).
      - **Dynamic Tool Registry & Site Config** (`public.tool_overrides` and `public.site_settings` for live announcement banners, maintenance mode, and per-tool notices/badges).
      - **Feedback Inbox & Immutable Audit Log** (`public.contact_submissions` and `public.admin_audit_logs`).
   4. `supabase/migrations/004_email_verification.sql` — Syncs `auth.users.email_confirmed_at` to `public.user_profiles` (`email_verified` & `email_verified_at`) for user & admin verification badges. See [docs/email-verification-setup.md](./email-verification-setup.md) for \$0 Custom SMTP (Resend/Brevo) and branded HTML templates.
   5. `supabase/migrations/005_enforce_suspended_users.sql` — Enforces site-wide suspension via `public.is_visitor_suspended` RPC (even if a suspended user signs out) and blocks suspended accounts from submitting `/contact/` forms.

## 2. Grant Yourself `super_admin` Access
1. Sign up at `/account/` or create a user in **Supabase → Authentication → Users**.
2. Copy your user UUID and run:
   ```sql
   insert into public.cms_admins (user_id, email, display_name, role)
   values ('YOUR-USER-UUID', 'your-email@example.com', 'Your Name', 'super_admin')
   on conflict (user_id) do update set role = 'super_admin';
   ```

## 3. Environment Variables
Set these public variables in `.env` and in your Netlify / Cloudflare deployment settings:
```env
PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```
*(Never expose `SUPABASE_SERVICE_ROLE_KEY` in `PUBLIC_*` client variables.)*

## 4. What You Can Manage in `/admin/`
- **Traffic Overview**: Live active visitors, unique visitors, sessions, page views, interactive time-series charts, top pages, referrers/UTMs, countries, devices/browsers, and CSV/JSON exports.
- **Live & Sessions**: Real-time active visitor strip (15s auto-refresh) + chronological per-session event journey drawer + 90-day data retention purge.
- **Tool Funnels & Errors**: Per-tool `Open → Interact → Complete` conversion rates, processing times, top search queries, **zero-result search demand**, and grouped client runtime errors.
- **Users & Team RBAC**: Manage registered `/account/` users (suspend/activate, promote to staff) and manage `super_admin`, `admin`, `editor`, and `analyst` team permissions.
- **Tools & Site Config**: Publish live site-wide announcement banners, toggle maintenance mode, control telemetry flags, or place individual tools into maintenance mode with custom notices and live badges.
- **Blog CMS & Media**: Split-pane Markdown editor with live rendered HTML preview, SEO readiness score, structured FAQ & reference builders, Author/Category CRUD, and `blog-images` media library.
- **Inbox, SEO & Audit**: Triage `/contact/` messages, run live metadata/internal-link diagnostics, and review the immutable admin audit trail.
