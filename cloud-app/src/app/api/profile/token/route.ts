import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Rotate the authenticated user's personal Studio API Token (`ph_...`).
 * Uses the user's RLS-scoped Supabase client (non-billing column).
 */
export async function POST() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const nextToken = `ph_${crypto.randomBytes(24).toString('hex')}`;
  const { error } = await supabase
    .from('profiles')
    .update({ api_token: nextToken })
    .eq('id', user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, apiToken: nextToken });
}
