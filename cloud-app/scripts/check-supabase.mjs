import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false } });

async function main() {
  for (const table of ['profiles', 'pending_entitlements', 'shares', 'comments', 'webhook_events']) {
    const { error } = await admin.from(table).select('*').limit(1);
    console.log(`[admin] ${table}:`, error ? `ERROR: ${error.message}` : 'OK');
  }

  // Verify RLS blocks anonymous reads on protected tables
  const { data: anonWebhook, error: anonWebhookErr } = await anon.from('webhook_events').select('*').limit(1);
  console.log('[anon RLS] webhook_events:', anonWebhookErr ? `BLOCKED (${anonWebhookErr.message})` : `OK (${anonWebhook.length} rows visible to anon)`);

  const { data: buckets, error: bucketErr } = await admin.storage.listBuckets();
  console.log('[storage] buckets:', bucketErr ? `ERROR: ${bucketErr.message}` : (buckets || []).map((b) => `${b.id}(public=${b.public})`).join(', '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
