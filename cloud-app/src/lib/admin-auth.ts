import { createSupabaseServerClient } from './supabase/server';

const DEFAULT_ADMIN_EMAILS = ['tangyunlizb@gmail.com', '3043386243@qq.com'];

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allowlist = configured.length > 0 ? configured : DEFAULT_ADMIN_EMAILS;
  return allowlist.includes(normalized);
}

export async function requireAdminUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return null;
  }
  return user;
}
