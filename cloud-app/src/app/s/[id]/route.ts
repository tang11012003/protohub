import { createSupabaseAdminClient, getStorageBucketName } from '@/lib/supabase/admin';
import {
  injectCloudCommentWidget,
  renderPasswordGateHtml,
  sha256Hex,
} from '@/lib/share-html';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const admin = createSupabaseAdminClient();

  const { data: share, error } = await admin
    .from('shares')
    .select('id, title, storage_path, plan, password_hash, remove_watermark, expires_at')
    .eq('id', id)
    .maybeSingle();

  if (error || !share) {
    return new Response('Prototype link not found or expired.', { status: 404 });
  }

  const meta = share as {
    id: string;
    title: string;
    storage_path: string;
    plan: 'free' | 'pro';
    password_hash: string | null;
    remove_watermark: boolean;
    expires_at: string | null;
  };

  if (meta.expires_at && new Date(meta.expires_at) < new Date()) {
    return new Response('This prototype share link has expired.', { status: 410 });
  }

  if (meta.password_hash) {
    const pass = url.searchParams.get('pass');
    if (!pass) {
      return new Response(renderPasswordGateHtml(meta.id, meta.title, false), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    if (sha256Hex(pass) !== meta.password_hash) {
      return new Response(renderPasswordGateHtml(meta.id, meta.title, true), {
        status: 401,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
  }

  const { data: blob, error: downloadError } = await admin.storage
    .from(getStorageBucketName())
    .download(meta.storage_path);

  if (downloadError || !blob) {
    return new Response('Prototype HTML asset missing.', { status: 404 });
  }

  // Fire-and-forget view count increment
  void admin.rpc('increment_share_views', { p_share_id: meta.id } as never);

  const rawHtml = await blob.text();
  const enhancedHtml = injectCloudCommentWidget(
    rawHtml,
    meta.id,
    !meta.remove_watermark,
    meta.plan === 'pro'
  );

  return new Response(enhancedHtml, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, max-age=60',
    },
  });
}
