import { NextResponse } from 'next/server';
import { resolveRequestEntitlement } from '@/lib/entitlements';
import { createSupabaseAdminClient, getStorageBucketName } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CORS_HEADERS, generateShareId, sha256Hex } from '@/lib/share-html';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * List shares owned by the currently authenticated user (RLS enforced via server client).
 */
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: shares, error } = await supabase
    .from('shares')
    .select('id, title, plan, remove_watermark, view_count, expires_at, created_at, password_hash, comments(count)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    shares: (shares || []).map((s: Record<string, unknown>) => ({
      id: s.id,
      title: s.title,
      plan: s.plan,
      removeWatermark: s.remove_watermark,
      viewCount: s.view_count,
      expiresAt: s.expires_at,
      createdAt: s.created_at,
      passwordProtected: Boolean(s.password_hash),
      commentCount:
        Array.isArray(s.comments) && s.comments[0] && typeof s.comments[0].count === 'number'
          ? s.comments[0].count
          : 0,
    })),
  });
}

/**
 * Upload a self-contained HTML prototype to Supabase Storage and create a Postgres share record.
 * Compatible with ProtoHub Studio (`X-ProtoHub-License` / `Authorization: Bearer`) and Dashboard cookies.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.html !== 'string' || !body.html.trim()) {
    return NextResponse.json(
      { error: 'Missing required field: html' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const entitlement = await resolveRequestEntitlement(request, body.licenseKey);

  // Require a free account (Personal API Token / Auth session) or valid Pro License Key
  if (!entitlement.valid) {
    return NextResponse.json(
      {
        error:
          'Free ProtoHub Cloud account required. Sign up free at https://protohub-cloud.vercel.app/login?plan=free to copy your personal API Token.',
        authRequired: true,
        loginUrl: 'https://protohub-cloud.vercel.app/login?plan=free',
      },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  const isPro = entitlement.plan === 'pro';
  const checkoutUrl =
    process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/jdhhg';

  if (body.password && !isPro) {
    return NextResponse.json(
      {
        error: 'Password protection requires ProtoHub Pro.',
        upgradeRequired: true,
        checkoutUrl,
      },
      { status: 403, headers: CORS_HEADERS }
    );
  }

  if (body.removeWatermark && !isPro) {
    return NextResponse.json(
      {
        error: 'Removing watermark requires ProtoHub Pro.',
        upgradeRequired: true,
        checkoutUrl,
      },
      { status: 403, headers: CORS_HEADERS }
    );
  }

  const shareId = generateShareId();
  const freeDays = Number(process.env.FREE_TTL_DAYS || 7);
  const ttlDays = isPro ? (body.ttlDays ? Number(body.ttlDays) : null) : freeDays;
  const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 86400 * 1000).toISOString() : null;
  const passwordHash = body.password ? sha256Hex(String(body.password)) : null;
  const storagePath = `shares/${shareId}.html`;

  const admin = createSupabaseAdminClient();
  const bucket = getStorageBucketName();

  const { error: uploadError } = await admin.storage
    .from(bucket)
    .upload(storagePath, Buffer.from(body.html, 'utf8'), {
      contentType: 'text/html; charset=utf-8',
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: `Storage upload failed: ${uploadError.message}` },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const { error: insertError } = await admin.from('shares').insert({
    id: shareId,
    user_id: entitlement.userId,
    title: String(body.title || 'Untitled Prototype').slice(0, 120),
    storage_path: storagePath,
    plan: isPro ? 'pro' : 'free',
    password_hash: passwordHash,
    remove_watermark: Boolean(isPro && body.removeWatermark),
    expires_at: expiresAt,
  } as never);

  if (insertError) {
    await admin.storage.from(bucket).remove([storagePath]);
    return NextResponse.json(
      { error: `Database insert failed: ${insertError.message}` },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const origin = new URL(request.url).origin;
  return NextResponse.json(
    {
      ok: true,
      id: shareId,
      shareUrl: `${origin}/s/${shareId}`,
      commentsApiUrl: `${origin}/api/shares/${shareId}/comments`,
      plan: isPro ? 'pro' : 'free',
      expiresAt,
      passwordProtected: Boolean(passwordHash),
    },
    { headers: CORS_HEADERS }
  );
}
