import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, getStorageBucketName } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // RLS ensures the user can only select/delete their own share
  const { data: share, error: fetchError } = await supabase
    .from('shares')
    .select('id, storage_path')
    .eq('id', id)
    .maybeSingle();

  if (fetchError || !share) {
    return NextResponse.json({ error: 'Share not found or forbidden' }, { status: 404 });
  }

  const { error: deleteError } = await supabase.from('shares').delete().eq('id', id);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  const storagePath = (share as { storage_path: string }).storage_path;
  if (storagePath) {
    const admin = createSupabaseAdminClient();
    await admin.storage.from(getStorageBucketName()).remove([storagePath]);
  }

  return NextResponse.json({ ok: true, id });
}
