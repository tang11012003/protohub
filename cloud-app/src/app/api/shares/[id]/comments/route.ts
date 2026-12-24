import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CORS_HEADERS } from '@/lib/share-html';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from('comments')
    .select('id, author, body, resolved, created_at')
    .eq('share_id', id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: CORS_HEADERS });
  }

  const comments = (data || []).map((c: Record<string, unknown>) => ({
    id: c.id,
    author: c.author,
    body: c.body,
    resolved: Boolean(c.resolved),
    createdAt: c.created_at,
  }));

  return NextResponse.json({ ok: true, shareId: id, comments }, { headers: CORS_HEADERS });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  if (!body.body || !String(body.body).trim()) {
    return NextResponse.json(
      { error: 'Comment body is required' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const admin = createSupabaseAdminClient();

  const { data: share } = await admin
    .from('shares')
    .select('id, plan')
    .eq('id', id)
    .maybeSingle();

  if (!share) {
    return NextResponse.json({ error: 'Share not found' }, { status: 404, headers: CORS_HEADERS });
  }

  const cleanAuthor = String(body.author || 'Anonymous')
    .slice(0, 60)
    .replace(/[<>]/g, '');
  const cleanBody = String(body.body).slice(0, 2000).replace(/[<>]/g, '');

  const { data: created, error } = await admin
    .from('comments')
    .insert({
      share_id: id,
      author: cleanAuthor,
      body: cleanBody,
    } as never)
    .select('id, author, body, resolved, created_at')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'Failed to save comment' },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const row = created as Record<string, unknown>;
  return NextResponse.json(
    {
      ok: true,
      comment: {
        id: row.id,
        author: row.author,
        body: row.body,
        resolved: Boolean(row.resolved),
        createdAt: row.created_at,
      },
    },
    { status: 201, headers: CORS_HEADERS }
  );
}

/**
 * Toggle resolved status for a comment (authenticated share owner only, enforced by RLS).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  if (!body.commentId || typeof body.resolved !== 'boolean') {
    return NextResponse.json(
      { error: 'Missing commentId or resolved boolean' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { error } = await supabase
    .from('comments')
    .update({ resolved: body.resolved })
    .eq('id', body.commentId)
    .eq('share_id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
