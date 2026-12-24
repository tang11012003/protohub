import { createClient } from '@supabase/supabase-js';

let cachedAdmin: ReturnType<typeof createClient> | null = null;

/**
 * Server-only Supabase client using the Service Role Key.
 * Bypasses RLS for trusted server workflows:
 *   - Gumroad Webhook subscription updates
 *   - Serving /s/[id] after password & expiration checks
 *   - Resolving X-ProtoHub-License / API tokens from ProtoHub Studio
 */
export function createSupabaseAdminClient() {
  if (cachedAdmin) return cachedAdmin;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  cachedAdmin = createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedAdmin;
}

export function getStorageBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'protohub-shares';
}
