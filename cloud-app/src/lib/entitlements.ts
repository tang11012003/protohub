import { createSupabaseAdminClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';

export interface EntitlementResult {
  valid: boolean;
  plan: 'free' | 'pro';
  status: string;
  userId: string | null;
  email: string | null;
  provider: 'supabase' | 'gumroad' | 'anonymous';
  reason?: string;
}

export async function verifyGumroadLicenseKey(licenseKey: string): Promise<EntitlementResult> {
  const trimmed = licenseKey.trim();
  const productIds = String(process.env.GUMROAD_PRODUCT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (productIds.length === 0) {
    return {
      valid: false,
      plan: 'free',
      status: 'unconfigured',
      userId: null,
      email: null,
      provider: 'gumroad',
      reason: 'GUMROAD_PRODUCT_IDS is not configured on the server.',
    };
  }

  try {
    for (const productId of productIds) {
      const form = new URLSearchParams();
      form.set('product_id', productId);
      form.set('license_key', trimmed);
      form.set('increment_uses_count', 'false');

      const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });

      const data = await res.json().catch(() => ({}));
      const p = data.purchase || {};
      const revoked = Boolean(
        p.refunded || p.chargebacked || p.subscription_ended_at || p.subscription_failed_at
      );

      if (data.success && !revoked) {
        return {
          valid: true,
          plan: 'pro',
          status: p.recurrence ? 'active' : 'lifetime',
          userId: null,
          email: typeof p.email === 'string' ? p.email.toLowerCase() : null,
          provider: 'gumroad',
        };
      }
    }

    return {
      valid: false,
      plan: 'free',
      status: 'invalid',
      userId: null,
      email: null,
      provider: 'gumroad',
      reason: 'Invalid, refunded, or expired Gumroad license key',
    };
  } catch (err) {
    return {
      valid: false,
      plan: 'free',
      status: 'error',
      userId: null,
      email: null,
      provider: 'gumroad',
      reason: `License validation error: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify a credential string from ProtoHub Studio:
 *   1. If it starts with `ph_`, look it up as a personal API Token in `public.profiles`.
 *   2. Otherwise, check if it matches a stored `gumroad_license_key` in `public.profiles`,
 *      falling back to live Gumroad License Verification API.
 */
export async function resolveLicenseOrToken(tokenOrKey: string): Promise<EntitlementResult> {
  const trimmed = (tokenOrKey || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      plan: 'free',
      status: 'inactive',
      userId: null,
      email: null,
      provider: 'anonymous',
      reason: 'Missing API token or license key',
    };
  }

  const admin = createSupabaseAdminClient();

  if (trimmed.startsWith('ph_')) {
    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, email, plan, subscription_status, plan_expires_at')
      .eq('api_token', trimmed)
      .maybeSingle();

    if (error || !profile) {
      return {
        valid: false,
        plan: 'free',
        status: 'invalid',
        userId: null,
        email: null,
        provider: 'supabase',
        reason: 'Invalid ProtoHub API Token',
      };
    }

    const row = profile as {
      id: string;
      email: string;
      plan: 'free' | 'pro';
      subscription_status: string;
      plan_expires_at: string | null;
    };
    const isExpired = row.plan_expires_at ? new Date(row.plan_expires_at) < new Date() : false;
    const isPro = row.plan === 'pro' && !isExpired;

    return {
      valid: true,
      plan: isPro ? 'pro' : 'free',
      status: isPro ? row.subscription_status : 'inactive',
      userId: row.id,
      email: row.email,
      provider: 'supabase',
    };
  }

  // Check if this Gumroad license key is already bound to a synced Pro profile
  const { data: synced } = await admin
    .from('profiles')
    .select('id, email, plan, subscription_status, plan_expires_at')
    .eq('gumroad_license_key', trimmed)
    .maybeSingle();

  if (synced) {
    const row = synced as {
      id: string;
      email: string;
      plan: 'free' | 'pro';
      subscription_status: string;
      plan_expires_at: string | null;
    };
    const isExpired = row.plan_expires_at ? new Date(row.plan_expires_at) < new Date() : false;
    const isPro = row.plan === 'pro' && !isExpired;
    if (isPro) {
      return {
        valid: true,
        plan: 'pro',
        status: row.subscription_status,
        userId: row.id,
        email: row.email,
        provider: 'supabase',
      };
    }
  }

  // Fallback to live Gumroad license verification (100% compatible with legacy Studio keys)
  return verifyGumroadLicenseKey(trimmed);
}

/**
 * Resolve caller entitlement from Request headers (Studio / CLI) or Supabase Auth session (Web).
 */
export async function resolveRequestEntitlement(
  request: Request,
  bodyLicenseKey?: string
): Promise<EntitlementResult> {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const headerKey = (request.headers.get('x-protohub-license') || '').trim();
  const credential = bearer || headerKey || (bodyLicenseKey || '').trim();

  if (credential) {
    return resolveLicenseOrToken(credential);
  }

  // Try authenticated browser session via Supabase SSR cookie
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const admin = createSupabaseAdminClient();
      const { data: profile } = await admin
        .from('profiles')
        .select('id, email, plan, subscription_status, plan_expires_at')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        const row = profile as {
          id: string;
          email: string;
          plan: 'free' | 'pro';
          subscription_status: string;
          plan_expires_at: string | null;
        };
        const isExpired = row.plan_expires_at ? new Date(row.plan_expires_at) < new Date() : false;
        const isPro = row.plan === 'pro' && !isExpired;
        return {
          valid: true,
          plan: isPro ? 'pro' : 'free',
          status: isPro ? row.subscription_status : 'inactive',
          userId: row.id,
          email: row.email,
          provider: 'supabase',
        };
      }
    }
  } catch {
    // No browser cookie or unconfigured SSR context; fall through as anonymous free tier
  }

  return {
    valid: false,
    plan: 'free',
    status: 'inactive',
    userId: null,
    email: null,
    provider: 'anonymous',
  };
}
