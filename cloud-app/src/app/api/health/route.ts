import { NextResponse } from 'next/server';
import { CORS_HEADERS } from '@/lib/share-html';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: 'protohub-cloud-saas',
      architecture: 'nextjs-supabase-postgres-rls',
      checkoutUrl:
        process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/jdhhg',
    },
    { headers: CORS_HEADERS }
  );
}
