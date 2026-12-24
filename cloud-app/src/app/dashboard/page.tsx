import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isAdminEmail } from '@/lib/admin-auth';
import DashboardClient, { type DashboardProfile, type DashboardShare } from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Both queries run under the user's authenticated JWT — RLS guarantees strict tenant isolation.
  const [{ data: profile }, { data: shares }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, display_name, plan, subscription_status, api_token, plan_expires_at')
      .eq('id', user.id)
      .single(),
    supabase
      .from('shares')
      .select('id, title, plan, remove_watermark, view_count, expires_at, created_at, password_hash, comments(count)')
      .order('created_at', { ascending: false }),
  ]);

  const safeProfile: DashboardProfile = profile
    ? {
        id: profile.id,
        email: profile.email,
        displayName: profile.display_name || profile.email,
        plan: profile.plan === 'pro' ? 'pro' : 'free',
        subscriptionStatus: profile.subscription_status || 'inactive',
        apiToken: profile.api_token,
        planExpiresAt: profile.plan_expires_at,
      }
    : {
        id: user.id,
        email: user.email || '',
        displayName: user.email || 'User',
        plan: 'free',
        subscriptionStatus: 'inactive',
        apiToken: '',
        planExpiresAt: null,
      };

  const safeShares: DashboardShare[] = (shares || []).map((s: Record<string, unknown>) => ({
    id: String(s.id),
    title: String(s.title || 'Untitled Prototype'),
    plan: s.plan === 'pro' ? 'pro' : 'free',
    removeWatermark: Boolean(s.remove_watermark),
    viewCount: Number(s.view_count || 0),
    expiresAt: s.expires_at ? String(s.expires_at) : null,
    createdAt: String(s.created_at || ''),
    passwordProtected: Boolean(s.password_hash),
    commentCount:
      Array.isArray(s.comments) && s.comments[0] && typeof s.comments[0].count === 'number'
        ? s.comments[0].count
        : 0,
  }));

  const proCheckoutUrl =
    process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/jdhhg';
  const earlyBirdCheckoutUrl =
    process.env.NEXT_PUBLIC_EARLY_BIRD_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/puowlg';

  return (
    <DashboardClient
      initialProfile={safeProfile}
      initialShares={safeShares}
      proCheckoutUrl={proCheckoutUrl}
      earlyBirdCheckoutUrl={earlyBirdCheckoutUrl}
      isAdmin={isAdminEmail(user.email)}
    />
  );
}
