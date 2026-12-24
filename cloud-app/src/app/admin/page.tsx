import { redirect } from 'next/navigation';
import { requireAdminUser } from '@/lib/admin-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import AdminClient from '@/components/AdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const adminUser = await requireAdminUser();
  if (!adminUser) {
    redirect('/dashboard');
  }

  const admin = createSupabaseAdminClient();

  const [
    { data: profiles },
    { data: shares },
    { count: commentsCount },
    { data: webhooks },
  ] = await Promise.all([
    admin
      .from('profiles')
      .select('id, email, display_name, plan, subscription_status, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    admin
      .from('shares')
      .select('id, user_id, title, plan, view_count, password_hash, expires_at, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    admin.from('comments').select('*', { count: 'exact', head: true }),
    admin
      .from('webhook_events')
      .select('id, provider, event_type, email, processed_at')
      .order('processed_at', { ascending: false })
      .limit(30),
  ]);

  const profileRows = (profiles || []) as Array<{
    id: string;
    email: string;
    display_name: string | null;
    plan: 'free' | 'pro';
    subscription_status: string;
    created_at: string;
  }>;

  const shareRows = (shares || []) as Array<{
    id: string;
    user_id: string | null;
    title: string;
    plan: 'free' | 'pro';
    view_count: number;
    password_hash: string | null;
    expires_at: string | null;
    created_at: string;
  }>;

  const webhookRows = (webhooks || []) as Array<{
    id: string;
    provider: string;
    event_type: string;
    email: string | null;
    processed_at: string;
  }>;

  const emailByUserId = new Map<string, string>();
  const shareCountByUserId = new Map<string, number>();

  for (const p of profileRows) {
    emailByUserId.set(p.id, p.email);
  }
  for (const s of shareRows) {
    if (s.user_id) {
      shareCountByUserId.set(s.user_id, (shareCountByUserId.get(s.user_id) || 0) + 1);
    }
  }

  const totalViews = shareRows.reduce((sum, s) => sum + (s.view_count || 0), 0);
  const proUsers = profileRows.filter((p) => p.plan === 'pro').length;

  return (
    <AdminClient
      adminEmail={adminUser.email || ''}
      stats={{
        totalUsers: profileRows.length,
        proUsers,
        totalShares: shareRows.length,
        totalViews,
        totalComments: commentsCount || 0,
      }}
      initialUsers={profileRows.map((p) => ({
        id: p.id,
        email: p.email,
        displayName: p.display_name || p.email,
        plan: p.plan,
        subscriptionStatus: p.subscription_status,
        shareCount: shareCountByUserId.get(p.id) || 0,
        createdAt: p.created_at,
      }))}
      recentShares={shareRows.slice(0, 30).map((s) => ({
        id: s.id,
        title: s.title,
        ownerEmail: s.user_id ? emailByUserId.get(s.user_id) || s.user_id : 'Anonymous',
        plan: s.plan,
        viewCount: s.view_count || 0,
        passwordProtected: Boolean(s.password_hash),
        expiresAt: s.expires_at,
        createdAt: s.created_at,
      }))}
      recentWebhooks={webhookRows}
    />
  );
}
