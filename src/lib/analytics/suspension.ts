import { getSupabaseClient } from '../supabase/client';
import { getVisitorId } from './tracker';

const SUSPENDED_DEVICE_KEY = 'fl_suspended_device';

export interface SuspensionStatus {
  suspended: boolean;
  email?: string;
}

interface StoredSuspensionLock {
  uid: string;
  email: string;
  ts: number;
}

function readLocalDeviceLock(): StoredSuspensionLock | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SUSPENDED_DEVICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSuspensionLock;
    return parsed && parsed.uid ? parsed : null;
  } catch {
    return null;
  }
}

export function hasLocalDeviceLock(): boolean {
  return Boolean(readLocalDeviceLock());
}

export function saveLocalDeviceLock(uid: string, email: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      SUSPENDED_DEVICE_KEY,
      JSON.stringify({ uid, email, ts: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearLocalDeviceLock(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SUSPENDED_DEVICE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function checkSiteSuspension(): Promise<SuspensionStatus> {
  if (typeof window === 'undefined') return { suspended: false };
  // Never lock /admin so administrators can always sign in and manage users
  if (window.location.pathname.startsWith('/admin')) {
    return { suspended: false };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    const lock = readLocalDeviceLock();
    return lock ? { suspended: true, email: lock.email } : { suspended: false };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;

    // 1. Authenticated user: check cms_admins bypass + user_profiles.status directly
    if (user) {
      const [{ data: adminRow }, { data: profRow }] = await Promise.all([
        supabase.from('cms_admins').select('role').eq('user_id', user.id).maybeSingle(),
        supabase
          .from('user_profiles')
          .select('status, email')
          .eq('id', user.id)
          .maybeSingle(),
      ]);

      if (adminRow) {
        clearLocalDeviceLock();
        return { suspended: false };
      }

      if (profRow?.status === 'suspended') {
        const email = profRow.email || user.email || '';
        saveLocalDeviceLock(user.id, email);
        return { suspended: true, email };
      }

      // Active authenticated user clears any stale local lock on this browser
      clearLocalDeviceLock();
      return { suspended: false };
    }

    // 2. Signed-out visitor: check server-side visitor_id suspension RPC first (auto-clears when admin reactivates!)
    const visitorId = getVisitorId();
    if (visitorId) {
      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        'is_visitor_suspended',
        { p_visitor_id: visitorId }
      );

      if (!rpcErr && rpcData && typeof rpcData === 'object') {
        const result = rpcData as { suspended?: boolean; email?: string };
        if (result.suspended) {
          return { suspended: true, email: result.email || '' };
        }
        // Server confirmed visitor is NOT suspended (e.g. admin clicked Activate!)
        clearLocalDeviceLock();
        return { suspended: false };
      }
    }

    // 3. Fallback if 005_enforce_suspended_users.sql hasn't been executed yet
    const localLock = readLocalDeviceLock();
    if (localLock) {
      return { suspended: true, email: localLock.email };
    }
  } catch {
    const localLock = readLocalDeviceLock();
    if (localLock) {
      return { suspended: true, email: localLock.email };
    }
  }

  return { suspended: false };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Replaces <main> interactive content so a suspended user cannot bypass the lock via DevTools
 * to access any tool, contact form, or page content.
 * Allows `?switch=1` on `/account/` strictly for signing into an active non-suspended account.
 */
export async function enforceSiteSuspension(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (path.startsWith('/admin')) return false;

  const status = await checkSiteSuspension();
  if (!status.suspended) return false;

  // Allow /account/?switch=1 ONLY when signed out so an admin/legitimate user on a shared browser can sign into an active account
  const supabase = getSupabaseClient();
  const params = new URLSearchParams(window.location.search);
  if (path.startsWith('/account') && params.get('switch') === '1' && supabase) {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) {
      return false;
    }
  }

  const mainEl = document.querySelector('main');
  const searchBackdrop = document.getElementById('search-modal-backdrop');
  const searchTrigger = document.getElementById('search-modal-trigger');
  if (searchBackdrop) searchBackdrop.remove();
  if (searchTrigger) searchTrigger.remove();

  if (mainEl && mainEl.getAttribute('data-suspended-locked') !== 'true') {
    const safeEmail = status.email ? escapeHtml(status.email) : '';
    mainEl.setAttribute('data-suspended-locked', 'true');
    mainEl.innerHTML = `
      <section class="max-w-lg mx-auto px-5 py-20 sm:py-28">
        <div class="panel p-7 sm:p-9 border border-rose-500/35 text-center space-y-5">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 font-mono text-[10.5px] uppercase tracking-wider text-rose-400">
            <span>Access Restricted · Account Suspended</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-semibold text-dark-text tracking-tight">
            Your access to FixLanka has been suspended
          </h1>
          <p class="text-xs sm:text-sm text-dark-secondary leading-relaxed">
            An administrator has suspended ${
              safeEmail ? `the account <strong class="text-dark-text font-mono">${safeEmail}</strong>` : 'this account'
            }. Interactive tools, downloads, and workspace sync are disabled while this suspension is active.
          </p>
          <div class="pt-2 flex flex-wrap items-center justify-center gap-3">
            <a href="mailto:contact@fixlanka.com?subject=Account%20Suspension%20Appeal" class="btn btn-primary">
              Contact Support
            </a>
            <button id="fl-suspended-switch-btn" type="button" class="btn btn-ghost">
              Sign in with another account
            </button>
          </div>
        </div>
      </section>
    `;

    const switchBtn = document.getElementById('fl-suspended-switch-btn');
    switchBtn?.addEventListener('click', async () => {
      if (supabase) {
        await supabase.auth.signOut();
      }
      window.location.href = '/account/?switch=1';
    });
  }

  return true;
}
