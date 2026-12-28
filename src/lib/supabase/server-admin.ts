import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

export function getServerEnv(name: string): string {
  const fromMeta =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)[name]
      : undefined;
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  return (fromMeta || fromProcess || '').trim();
}

export function createServiceRoleSupabaseClient(): SupabaseClient | null {
  const url = getServerEnv('PUBLIC_SUPABASE_URL');
  const serviceKey = getServerEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return null;

  const wsTransport =
    typeof WebSocket !== 'undefined'
      ? WebSocket
      : (class NoopWebSocket {} as unknown as typeof WebSocket);

  return createClient(url.replace(/\/+$/, ''), serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      transport: wsTransport,
    },
  });
}

export async function verifyBearerUser(
  request: Request
): Promise<{ user: User; adminClient: SupabaseClient } | { error: string; status: number }> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return { error: 'Please sign in to use AI transcription credits.', status: 401 };
  }

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return {
      error: 'Server credit service is not configured yet (missing SUPABASE_SERVICE_ROLE_KEY).',
      status: 503,
    };
  }

  const { data, error } = await adminClient.auth.getUser(match[1].trim());
  if (error || !data?.user) {
    return { error: 'Your session expired. Please sign in again.', status: 401 };
  }

  return { user: data.user, adminClient };
}
