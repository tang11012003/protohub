import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

/**
 * Parse Gumroad Ping / Resource Subscription webhook payloads.
 * Gumroad sends `application/x-www-form-urlencoded` by default (sometimes JSON in tests).
 */
async function parseGumroadPayload(request: Request): Promise<Record<string, string>> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await request.json().catch(() => ({}));
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(json || {})) {
      out[k] = v == null ? '' : String(v);
    }
    return out;
  }

  const text = await request.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  params.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function isTruthyFlag(value: string | undefined): boolean {
  return value === 'true' || value === '1';
}

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Gumroad Ping Webhook Endpoint
 * Configure in Gumroad -> Settings -> Advanced -> Ping:
 *   https://your-domain.vercel.app/api/webhooks/gumroad?token=YOUR_GUMROAD_WEBHOOK_SECRET
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const expectedSecret = process.env.GUMROAD_WEBHOOK_SECRET || '';
  const providedSecret =
    url.searchParams.get('token') || request.headers.get('x-webhook-secret') || '';

  if (expectedSecret && (!providedSecret || !safeCompareSecret(providedSecret, expectedSecret))) {
    return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
  }

  const payload = await parseGumroadPayload(request);

  // Optional seller_id check
  const expectedSellerId = (process.env.GUMROAD_SELLER_ID || '').trim();
  if (expectedSellerId && payload.seller_id && payload.seller_id !== expectedSellerId) {
    return NextResponse.json({ error: 'Seller ID mismatch' }, { status: 403 });
  }

  // Verify product_id belongs to ProtoHub Pro products (if configured)
  const allowedProducts = String(process.env.GUMROAD_PRODUCT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const productId = (payload.product_id || '').trim();
  if (allowedProducts.length > 0 && productId && !allowedProducts.includes(productId)) {
    return NextResponse.json({ ok: true, ignored: true, reason: 'Unrelated product_id' });
  }

  const email = (payload.email || payload.purchaser_email || '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: 'Missing buyer email in webhook payload' }, { status: 400 });
  }

  // Classify event type
  const resourceName = (payload.resource_name || '').toLowerCase();
  const refunded = isTruthyFlag(payload.refunded);
  const disputed = isTruthyFlag(payload.disputed);
  const cancelled = isTruthyFlag(payload.cancelled) || resourceName === 'cancellation';
  const ended =
    isTruthyFlag(payload.ended) ||
    resourceName === 'subscription_ended' ||
    Boolean(payload.ended_at);
  const restarted = resourceName === 'subscription_restarted';
  const isRecurring = Boolean(payload.recurrence || payload.subscription_id);

  let eventType = resourceName || 'sale';
  let targetPlan: 'free' | 'pro' = 'pro';
  let targetStatus: 'active' | 'lifetime' | 'canceled' | 'refunded' = isRecurring
    ? 'active'
    : 'lifetime';

  if (refunded || disputed) {
    eventType = refunded ? 'refund' : 'dispute';
    targetPlan = 'free';
    targetStatus = 'refunded';
  } else if (ended || cancelled) {
    eventType = ended ? 'subscription_ended' : 'cancellation';
    targetPlan = 'free';
    targetStatus = 'canceled';
  } else if (restarted) {
    eventType = 'subscription_restarted';
    targetPlan = 'pro';
    targetStatus = 'active';
  }

  // Deterministic idempotency key so duplicate Gumroad retries are safely ignored
  const eventId =
    payload.sale_id && eventType === 'sale'
      ? `gumroad:sale:${payload.sale_id}`
      : `gumroad:${eventType}:${payload.sale_id || payload.subscription_id || email}:${payload.sale_timestamp || payload.ended_at || payload.cancelled_at || 'v1'}`;

  const admin = createSupabaseAdminClient();

  const { error: logError } = await admin.from('webhook_events').insert({
    provider: 'gumroad',
    event_id: eventId,
    event_type: eventType,
    email,
    payload,
  } as never);

  if (logError) {
    // Unique constraint violation (23505) => already processed, return 200 idempotently
    if (logError.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true, eventId });
    }
    return NextResponse.json(
      { error: `Failed to log webhook event: ${logError.message}` },
      { status: 500 }
    );
  }

  const subscriberId = payload.subscription_id || payload.subscriber_id || null;
  const licenseKey = payload.license_key || null;

  // 1. Try matching an existing user profile by email (or gumroad_subscriber_id)
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id, email')
    .ilike('email', email)
    .maybeSingle();

  if (existingProfile) {
    const profileId = (existingProfile as { id: string }).id;
    const updateData: Record<string, unknown> = {
      plan: targetPlan,
      subscription_status: targetStatus,
      plan_expires_at: null,
    };
    if (subscriberId) updateData.gumroad_subscriber_id = subscriberId;
    if (licenseKey) updateData.gumroad_license_key = licenseKey;
    if (productId) updateData.gumroad_product_id = productId;

    const { error: updateErr } = await admin
      .from('profiles')
      .update(updateData as never)
      .eq('id', profileId);

    if (updateErr) {
      return NextResponse.json(
        { error: `Failed to update profile entitlement: ${updateErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      matchedUser: true,
      eventType,
      plan: targetPlan,
      status: targetStatus,
    });
  }

  // 2. Buyer hasn't signed up yet — store in pending_entitlements so on_auth_user_created claims it automatically!
  const { error: pendingErr } = await admin.from('pending_entitlements').upsert(
    {
      email,
      plan: targetPlan,
      subscription_status: targetStatus,
      gumroad_subscriber_id: subscriberId,
      gumroad_license_key: licenseKey,
      gumroad_product_id: productId || null,
      claimed_at: null,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: 'email' }
  );

  if (pendingErr) {
    return NextResponse.json(
      { error: `Failed to save pending entitlement: ${pendingErr.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    matchedUser: false,
    pendingStored: true,
    eventType,
    plan: targetPlan,
    status: targetStatus,
  });
}
