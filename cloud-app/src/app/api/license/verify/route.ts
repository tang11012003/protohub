import { NextResponse } from 'next/server';
import { resolveLicenseOrToken } from '@/lib/entitlements';
import { CORS_HEADERS } from '@/lib/share-html';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const licenseKey = typeof body?.licenseKey === 'string' ? body.licenseKey : '';

  const result = await resolveLicenseOrToken(licenseKey);
  const isValidPro = result.valid && result.plan === 'pro';

  return NextResponse.json(
    {
      valid: isValidPro,
      plan: result.plan,
      status: result.status,
      provider: result.provider,
      email: result.email,
      reason: isValidPro
        ? undefined
        : result.reason || (result.valid ? 'Account is currently on the Free plan.' : 'Invalid key or token'),
    },
    { status: isValidPro ? 200 : 400, headers: CORS_HEADERS }
  );
}
