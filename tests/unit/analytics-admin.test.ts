import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  extractReferrerDomain,
  extractUtmParams,
  hashIpPrivacySafe,
  parseUserAgent,
  sanitizeSearchQuery,
} from '../../src/lib/analytics/parser';
import {
  clearLocalDeviceLock,
  hasLocalDeviceLock,
  saveLocalDeviceLock,
} from '../../src/lib/analytics/suspension';
import { computeAnalyticsSummary } from '../../src/features/admin/adminUtils';
import CmsStudioTab from '../../src/features/admin/tabs/CmsStudioTab';
import FeedbackAuditTab from '../../src/features/admin/tabs/FeedbackAuditTab';
import ToolsConfigTab from '../../src/features/admin/tabs/ToolsConfigTab';
import UsersRolesTab from '../../src/features/admin/tabs/UsersRolesTab';
import UserAccountPortal from '../../src/features/account/UserAccountPortal';
import {
  DEFAULT_GLOBAL_SETTINGS,
  type TrackingEventRow,
  type TrackingSessionRow,
  type UserProfileRow,
} from '../../src/lib/supabase/client';

describe('User Tracking Parser & Privacy Helpers', () => {
  it('parses desktop, mobile, and bot user agents accurately', () => {
    const desktop = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    );
    expect(desktop).toEqual({
      deviceType: 'desktop',
      browser: 'Chrome',
      os: 'Windows',
    });

    const mobile = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
    );
    expect(mobile).toEqual({
      deviceType: 'mobile',
      browser: 'Safari',
      os: 'iOS',
    });

    const bot = parseUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    expect(bot.deviceType).toBe('bot');
  });

  it('normalizes external referrer domains and ignores self-referrals', () => {
    expect(extractReferrerDomain('https://www.google.com/search?q=fixlanka')).toBe('google.com');
    expect(extractReferrerDomain('https://news.ycombinator.com/item?id=1')).toBe('news.ycombinator.com');
    expect(extractReferrerDomain('https://fixlanka.com/tools/')).toBeNull();
    expect(extractReferrerDomain('http://localhost:4321/tools/')).toBeNull();
  });

  it('extracts UTM campaign parameters', () => {
    const utm = extractUtmParams('?utm_source=reddit&utm_medium=social&utm_campaign=launch_2026');
    expect(utm).toEqual({
      utmSource: 'reddit',
      utmMedium: 'social',
      utmCampaign: 'launch_2026',
    });
  });

  it('redacts emails, JWTs, and long tokens from search queries', () => {
    expect(sanitizeSearchQuery('  compress   pdf  ')).toBe('compress pdf');
    expect(sanitizeSearchQuery('send to alice@example.com')).toBe('send to [email]');
    expect(
      sanitizeSearchQuery(
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
      )
    ).toBe('[jwt]');
    expect(sanitizeSearchQuery('secret_1234567890abcdefghijklmnopqrstuvwxyzABCD')).toBe('[token]');
  });

  it('hashes IP addresses with a daily salt so raw IPs are never stored', async () => {
    const h1 = await hashIpPrivacySafe('203.94.70.12', '2026-12-27');
    const h2 = await hashIpPrivacySafe('203.94.70.12', '2026-12-27');
    const hNextDay = await hashIpPrivacySafe('203.94.70.12', '2026-12-28');
    expect(h1).toBeTruthy();
    expect(h1?.length).toBe(16);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hNextDay);
  });
});

describe('Admin Analytics Summary Engine', () => {
  it('aggregates live sessions, tool conversion funnels, zero-result searches, and errors', () => {
    const nowIso = new Date().toISOString();
    const tenMinAgoIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const sessions: TrackingSessionRow[] = [
      {
        session_id: 's_live_12345',
        visitor_id: 'v_visitor_1',
        user_id: '11111111-1111-1111-1111-111111111111',
        entry_path: '/',
        current_path: '/tools/image-compressor/',
        referrer: 'https://www.google.com/',
        referrer_domain: 'google.com',
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: 'desktop',
        browser: 'Chrome',
        os: 'Windows',
        screen_size: '1920x1080',
        language: 'en-US',
        timezone: 'Asia/Colombo',
        country: 'LK',
        region: 'Western',
        city: 'Colombo',
        ip_hash: 'abcdef0123456789',
        page_views: 2,
        events_count: 5,
        tool_runs: 1,
        errors_count: 0,
        started_at: nowIso,
        last_seen_at: nowIso,
      },
      {
        session_id: 's_older_67890',
        visitor_id: 'v_visitor_2',
        user_id: null,
        entry_path: '/tools/pdf-merger/',
        current_path: '/tools/pdf-merger/',
        referrer: null,
        referrer_domain: null,
        utm_source: 'github',
        utm_medium: 'readme',
        utm_campaign: 'oss',
        device_type: 'mobile',
        browser: 'Safari',
        os: 'iOS',
        screen_size: '390x844',
        language: 'en-US',
        timezone: 'UTC',
        country: 'US',
        region: null,
        city: null,
        ip_hash: null,
        page_views: 1,
        events_count: 3,
        tool_runs: 0,
        errors_count: 1,
        started_at: tenMinAgoIso,
        last_seen_at: tenMinAgoIso,
      },
    ];

    const events: TrackingEventRow[] = [
      {
        id: 'e1',
        session_id: 's_live_12345',
        visitor_id: 'v_visitor_1',
        user_id: '11111111-1111-1111-1111-111111111111',
        event_name: 'page_view',
        path: '/tools/image-compressor/',
        tool_slug: null,
        article_slug: null,
        search_query: null,
        search_results_count: null,
        duration_ms: null,
        error_message: null,
        metadata: {},
        created_at: nowIso,
      },
      {
        id: 'e2',
        session_id: 's_live_12345',
        visitor_id: 'v_visitor_1',
        user_id: '11111111-1111-1111-1111-111111111111',
        event_name: 'tool_opened',
        path: '/tools/image-compressor/',
        tool_slug: 'image-compressor',
        article_slug: null,
        search_query: null,
        search_results_count: null,
        duration_ms: null,
        error_message: null,
        metadata: {},
        created_at: nowIso,
      },
      {
        id: 'e3',
        session_id: 's_live_12345',
        visitor_id: 'v_visitor_1',
        user_id: '11111111-1111-1111-1111-111111111111',
        event_name: 'tool_used',
        path: '/tools/image-compressor/',
        tool_slug: 'image-compressor',
        article_slug: null,
        search_query: null,
        search_results_count: null,
        duration_ms: null,
        error_message: null,
        metadata: {},
        created_at: nowIso,
      },
      {
        id: 'e4',
        session_id: 's_live_12345',
        visitor_id: 'v_visitor_1',
        user_id: '11111111-1111-1111-1111-111111111111',
        event_name: 'tool_completed',
        path: '/tools/image-compressor/',
        tool_slug: 'image-compressor',
        article_slug: null,
        search_query: null,
        search_results_count: null,
        duration_ms: 840,
        error_message: null,
        metadata: { action: 'download' },
        created_at: nowIso,
      },
      {
        id: 'e5',
        session_id: 's_older_67890',
        visitor_id: 'v_visitor_2',
        user_id: null,
        event_name: 'search_query',
        path: '/',
        tool_slug: null,
        article_slug: null,
        search_query: 'heic to jpg',
        search_results_count: 0,
        duration_ms: null,
        error_message: null,
        metadata: {},
        created_at: tenMinAgoIso,
      },
      {
        id: 'e6',
        session_id: 's_older_67890',
        visitor_id: 'v_visitor_2',
        user_id: null,
        event_name: 'tool_error',
        path: '/tools/pdf-merger/',
        tool_slug: 'pdf-merger',
        article_slug: null,
        search_query: null,
        search_results_count: null,
        duration_ms: null,
        error_message: 'Encrypted PDF cannot be merged without password',
        metadata: {},
        created_at: tenMinAgoIso,
      },
    ];

    const summary = computeAnalyticsSummary(sessions, events, '7d');
    expect(summary.liveActiveSessions).toHaveLength(1);
    expect(summary.uniqueVisitors).toBe(2);
    expect(summary.totalSessions).toBe(2);
    expect(summary.totalToolCompletions).toBe(1);
    expect(summary.authenticatedSessions).toBe(1);

    const imgFunnel = summary.toolFunnels.find((f) => f.toolSlug === 'image-compressor');
    expect(imgFunnel).toBeDefined();
    expect(imgFunnel?.opened).toBe(1);
    expect(imgFunnel?.used).toBe(1);
    expect(imgFunnel?.completed).toBe(1);
    expect(imgFunnel?.completionRate).toBe(100);
    expect(imgFunnel?.avgDurationMs).toBe(840);

    expect(summary.zeroResultSearches).toEqual([
      { query: 'heic to jpg', count: 1, avgResults: 0 },
    ]);
    expect(summary.errorGroups).toHaveLength(1);
    expect(summary.errorGroups[0].toolSlug).toBe('pdf-merger');
  });

  it('renders CmsStudioTab, FeedbackAuditTab, ToolsConfigTab, and UsersRolesTab without runtime errors', () => {
    const actor = { id: '11111111-1111-1111-1111-111111111111', email: 'admin@fixlanka.com' };
    const noop = async () => {};

    const cmsHtml = renderToStaticMarkup(
      React.createElement(CmsStudioTab, {
        supabase: null,
        actor,
        adminRole: 'super_admin',
        articles: [],
        onReloadArticles: noop,
      })
    );
    expect(cmsHtml).toContain('Articles (0)');
    expect(cmsHtml).toContain('Media Library');

    const feedbackHtml = renderToStaticMarkup(
      React.createElement(FeedbackAuditTab, {
        supabase: null,
        actor,
        adminRole: 'super_admin',
        submissions: [],
        auditLogs: [],
        articles: [],
        sitemapUrlCount: 57,
        onReload: noop,
      })
    );
    expect(feedbackHtml).toContain('Feedback Inbox');

    const toolsHtml = renderToStaticMarkup(
      React.createElement(ToolsConfigTab, {
        supabase: null,
        actor,
        adminRole: 'super_admin',
        siteSettings: DEFAULT_GLOBAL_SETTINGS,
        toolOverrides: [],
        onReload: noop,
      })
    );
    expect(toolsHtml).toContain('Dynamic Tool Registry');

    const sampleUsers: UserProfileRow[] = [
      {
        id: '11111111-1111-1111-1111-111111111111',
        email: 'verified@fixlanka.com',
        display_name: 'Verified User',
        avatar_url: null,
        status: 'active',
        email_verified: true,
        email_verified_at: '2026-12-27T06:00:00Z',
        favorite_tools: ['image-compressor'],
        recent_tools: [],
        preferences: {},
        tool_runs_count: 4,
        last_seen_at: '2026-12-27T06:00:00Z',
        created_at: '2026-12-27T05:00:00Z',
        updated_at: '2026-12-27T06:00:00Z',
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        email: 'pending@fixlanka.com',
        display_name: 'Pending User',
        avatar_url: null,
        status: 'active',
        email_verified: false,
        email_verified_at: null,
        favorite_tools: [],
        recent_tools: [],
        preferences: {},
        tool_runs_count: 0,
        last_seen_at: '2026-12-27T06:00:00Z',
        created_at: '2026-12-27T05:30:00Z',
        updated_at: '2026-12-27T05:30:00Z',
      },
    ];

    const usersHtml = renderToStaticMarkup(
      React.createElement(UsersRolesTab, {
        supabase: null,
        actor,
        adminRole: 'super_admin',
        users: sampleUsers,
        admins: [],
        onReload: noop,
      })
    );
    expect(usersHtml).toContain('2 total · 1 verified');
    expect(usersHtml).toContain('pending email');

    const accountHtml = renderToStaticMarkup(React.createElement(UserAccountPortal));
    expect(accountHtml).toContain('Your FixLanka Workspace');
  });

  it('persists and clears suspended device locks and protects admin own row from self-suspension', () => {
    const actor = { id: '11111111-1111-1111-1111-111111111111', email: 'admin@fixlanka.com' };
    const noop = async () => {};

    const usersHtml = renderToStaticMarkup(
      React.createElement(UsersRolesTab, {
        supabase: null,
        actor,
        adminRole: 'super_admin',
        users: [
          {
            id: actor.id,
            email: actor.email,
            display_name: 'Admin Self',
            avatar_url: null,
            status: 'active',
            email_verified: true,
            email_verified_at: '2026-12-27T06:00:00Z',
            favorite_tools: [],
            recent_tools: [],
            preferences: {},
            tool_runs_count: 1,
            last_seen_at: '2026-12-27T06:00:00Z',
            created_at: '2026-12-27T05:00:00Z',
            updated_at: '2026-12-27T06:00:00Z',
          },
        ],
        admins: [],
        onReload: noop,
      })
    );
    expect(usersHtml).toContain('(You)');
    expect(usersHtml).not.toContain('lucide-ban');

    // Device lock helpers operate safely in non-browser test runtime too
    saveLocalDeviceLock('22222222-2222-2222-2222-222222222222', 'banned@example.com');
    clearLocalDeviceLock();
    expect(hasLocalDeviceLock()).toBe(false);
  });
});
