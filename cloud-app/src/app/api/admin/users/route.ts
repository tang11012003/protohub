import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

/**
 * Admin-only endpoint to manually grant or revoke Pro plan for any registered user.
 */
export async function PATCH(request: Request) {
  const adminUser = await requireAdminUser();
  if (!adminUser) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  const plan = body?.plan === 'pro' ? 'pro' : body?.plan === 'free' ? 'free' : null;

  if (!userId || !plan) {
    return NextResponse.json({ error: 'Missing userId or valid plan (free|pro)' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('profiles')
    .update({
      plan,
      subscription_status: plan === 'pro' ? 'lifetime' : 'inactive',
      plan_expires_at: null,
    } as never)
    .eq('id', userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, userId, plan });
}
