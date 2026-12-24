'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface DashboardProfile {
  id: string;
  email: string;
  displayName: string;
  plan: 'free' | 'pro';
  subscriptionStatus: string;
  apiToken: string;
  planExpiresAt: string | null;
}

export interface DashboardShare {
  id: string;
  title: string;
  plan: 'free' | 'pro';
  removeWatermark: boolean;
  viewCount: number;
  expiresAt: string | null;
  createdAt: string;
  passwordProtected: boolean;
  commentCount: number;
}

interface ShareComment {
  id: string;
  author: string;
  body: string;
  resolved: boolean;
  createdAt: string;
}

function appendEmailParam(baseUrl: string, email: string): string {
  if (!email) return baseUrl;
  try {
    const u = new URL(baseUrl);
    u.searchParams.set('email', email);
    return u.toString();
  } catch {
    return baseUrl;
  }
}

export default function DashboardClient({
  initialProfile,
  initialShares,
  proCheckoutUrl,
  earlyBirdCheckoutUrl,
  isAdmin = false,
}: {
  initialProfile: DashboardProfile;
  initialShares: DashboardShare[];
  proCheckoutUrl: string;
  earlyBirdCheckoutUrl: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<DashboardProfile>(initialProfile);
  const [shares, setShares] = useState<DashboardShare[]>(initialShares);
  const [origin, setOrigin] = useState('');
  const [upgradeIntent, setUpgradeIntent] = useState<'pro' | 'early_bird' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [rotatingToken, setRotatingToken] = useState(false);

  // Quick Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadPassword, setUploadPassword] = useState('');
  const [uploadRemoveWatermark, setUploadRemoveWatermark] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Comments modal state
  const [activeShare, setActiveShare] = useState<DashboardShare | null>(null);
  const [comments, setComments] = useState<ShareComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    const u = new URLSearchParams(window.location.search).get('upgrade');
    if (u === 'pro' || u === 'early_bird') {
      setUpgradeIntent(u);
    }
  }, []);

  const isPro = profile.plan === 'pro';

  async function copyText(text: string, tag: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(tag);
    setTimeout(() => setCopiedId((prev) => (prev === tag ? null : prev)), 1600);
  }

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  async function handleRotateToken() {
    setRotatingToken(true);
    try {
      const res = await fetch('/api/profile/token', { method: 'POST' });
      const data = await res.json();
      if (data.ok && data.apiToken) {
        setProfile((prev) => ({ ...prev, apiToken: data.apiToken }));
      }
    } finally {
      setRotatingToken(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);

    try {
      const html = await file.text();
      const title = uploadTitle.trim() || file.name.replace(/\.html?$/i, '');
      const res = await fetch('/api/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          html,
          password: uploadPassword.trim() || undefined,
          removeWatermark: uploadRemoveWatermark,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Upload failed (${res.status})`);
      }

      setShares((prev) => [
        {
          id: data.id,
          title,
          plan: data.plan,
          removeWatermark: Boolean(isPro && uploadRemoveWatermark),
          viewCount: 0,
          expiresAt: data.expiresAt,
          createdAt: new Date().toISOString(),
          passwordProtected: Boolean(data.passwordProtected),
          commentCount: 0,
        },
        ...prev,
      ]);
      setUploadTitle('');
      setUploadPassword('');
      e.target.value = '';
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteShare(id: string) {
    if (!confirm('Delete this hosted prototype and its comments?')) return;
    const res = await fetch(`/api/shares/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setShares((prev) => prev.filter((s) => s.id !== id));
      if (activeShare?.id === id) setActiveShare(null);
    }
  }

  async function openComments(share: DashboardShare) {
    setActiveShare(share);
    setLoadingComments(true);
    try {
      const res = await fetch(`/api/shares/${share.id}/comments`);
      const data = await res.json();
      setComments(data.comments || []);
    } finally {
      setLoadingComments(false);
    }
  }

  async function toggleResolveComment(comment: ShareComment) {
    if (!activeShare) return;
    const nextResolved = !comment.resolved;
    const res = await fetch(`/api/shares/${activeShare.id}/comments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commentId: comment.id, resolved: nextResolved }),
    });
    if (res.ok) {
      setComments((prev) =>
        prev.map((c) => (c.id === comment.id ? { ...c, resolved: nextResolved } : c))
      );
    }
  }

  function buildAiPromptForActiveShare() {
    if (!activeShare) return '';
    const openComments = comments.filter((c) => !c.resolved);
    const list = openComments.length ? openComments : comments;
    if (!list.length) return 'No stakeholder comments yet.';
    return (
      `Apply the following stakeholder review feedback to ${activeShare.title}:\n\n` +
      list
        .map(
          (c, i) =>
            `${i + 1}. [${c.author}] (${(c.createdAt || '').slice(0, 10)}): ${c.body}`
        )
        .join('\n')
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              P
            </div>
            <div>
              <div className="text-sm font-bold text-white">ProtoHub Cloud</div>
              <div className="text-xs text-slate-400">{profile.email}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://protohub.soulab.abrdns.com/studio/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/20"
            >
              Open Studio
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isPro
                  ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {isPro && <Crown className="h-3.5 w-3.5" />}
              {isPro ? `Pro (${profile.subscriptionStatus})` : 'Free Plan'}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {!isPro && upgradeIntent && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-500/40 bg-blue-950/50 px-6 py-4">
            <div>
              <div className="text-sm font-bold text-white">
                Step 2 of 2: Complete your{' '}
                {upgradeIntent === 'early_bird'
                  ? 'Early Bird Lifetime ($49)'
                  : 'ProtoHub Pro Monthly ($15/mo)'}{' '}
                upgrade
              </div>
              <p className="mt-0.5 text-xs text-blue-200/80">
                Your account ({profile.email}) is prefilled — Pro unlocks automatically right after
                checkout.
              </p>
            </div>
            <a
              href={appendEmailParam(
                upgradeIntent === 'early_bird' ? earlyBirdCheckoutUrl : proCheckoutUrl,
                profile.email
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
            >
              Continue to Gumroad Checkout
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Row 1: Studio Connection + Subscription Card */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-bold text-white">Connect ProtoHub Studio</h2>
              </div>
              <button
                type="button"
                onClick={handleRotateToken}
                disabled={rotatingToken}
                className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rotatingToken ? 'animate-spin' : ''}`} />
                Rotate Token
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Paste these into ProtoHub Studio → Share → Cloud Share. Your uploads will automatically
              sync to this dashboard.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 text-[11px] font-medium text-slate-400">Cloud Endpoint URL</div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-blue-300">
                    {origin || 'https://your-app.vercel.app'}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(origin, 'endpoint')}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    {copiedId === 'endpoint' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-medium text-slate-400">
                  Personal API Token (License / Token field)
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-emerald-300">
                    {profile.apiToken || 'Unavailable'}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(profile.apiToken, 'token')}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    {copiedId === 'token' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center gap-2">
              <Crown className={`h-4 w-4 ${isPro ? 'text-emerald-400' : 'text-amber-400'}`} />
              <h2 className="text-sm font-bold text-white">Subscription &amp; Billing</h2>
            </div>
            {isPro ? (
              <div className="mt-3 space-y-2 text-xs text-slate-300">
                <p>
                  Your account is unlocked with <strong className="text-emerald-300">ProtoHub Pro</strong>{' '}
                  (status: <code>{profile.subscriptionStatus}</code>).
                </p>
                <p className="text-slate-400">
                  Permanent share links, SHA-256 password gates, white-label delivery, and stakeholder
                  feedback drawers are active.
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-xs leading-relaxed text-slate-400">
                  You are on the <strong className="text-slate-200">Free plan</strong> (7-day links).
                  Upgrade via Gumroad using your account email ({profile.email}) — our webhook
                  automatically unlocks Pro within seconds.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <a
                    href={appendEmailParam(proCheckoutUrl, profile.email)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
                  >
                    Upgrade Monthly Pro
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={appendEmailParam(earlyBirdCheckoutUrl, profile.email)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/10 px-4 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/20"
                  >
                    Early Bird Lifetime
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Row 2: Quick Direct HTML Upload */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Upload className="h-4 w-4 text-blue-400" />
                Upload Single-File HTML Prototype
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Upload an exported <code>.html</code> prototype directly from your browser.{' '}
                {!isPro && (
                  <span className="text-blue-300">
                    Free plan works right away — just click &ldquo;Choose .html File&rdquo; to get a
                    7-day public link.
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <input
              type="text"
              placeholder="Prototype title (optional)"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <input
              type="password"
              disabled={!isPro}
              placeholder={isPro ? 'Optional passcode (Pro)' : 'Passcode (Pro only)'}
              value={uploadPassword}
              onChange={(e) => setUploadPassword(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-50"
            />
            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
              <input
                type="checkbox"
                disabled={!isPro}
                checked={uploadRemoveWatermark}
                onChange={(e) => setUploadRemoveWatermark(e.target.checked)}
                className="rounded border-slate-600"
              />
              Remove watermark {!isPro && '(Pro)'}
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Choose .html File'}
              <input
                type="file"
                accept=".html,.htm"
                disabled={uploading}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
          {uploadError && (
            <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {uploadError}
            </div>
          )}
        </section>

        {/* Row 3: Hosted Shares Table */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              My Hosted Prototypes ({shares.length})
            </h2>
          </div>

          {shares.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 py-12 text-center text-xs text-slate-400">
              No hosted prototypes yet. Upload an HTML file above or publish from ProtoHub Studio.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="pb-3 font-medium">Prototype</th>
                    <th className="pb-3 font-medium">Access</th>
                    <th className="pb-3 font-medium">Views</th>
                    <th className="pb-3 font-medium">Comments</th>
                    <th className="pb-3 font-medium">Expires</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {shares.map((s) => {
                    const shareUrl = `${origin}/s/${s.id}`;
                    return (
                      <tr key={s.id} className="hover:bg-slate-800/30">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-white">{s.title}</div>
                          <div className="font-mono text-[11px] text-slate-500">/s/{s.id}</div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                s.plan === 'pro'
                                  ? 'bg-blue-500/15 text-blue-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {s.plan.toUpperCase()}
                            </span>
                            {s.passwordProtected && (
                              <span
                                title="Password protected"
                                className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300"
                              >
                                <Lock className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-300">{s.viewCount}</td>
                        <td className="py-3.5 pr-4">
                          <button
                            type="button"
                            onClick={() => openComments(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-200 transition hover:border-blue-500 hover:text-white"
                          >
                            <MessageSquare className="h-3 w-3 text-blue-400" />
                            {s.commentCount}
                          </button>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-400">
                          {s.expiresAt ? s.expiresAt.slice(0, 10) : 'Never'}
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyText(shareUrl, `share-${s.id}`)}
                              className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                              title="Copy share URL"
                            >
                              {copiedId === `share-${s.id}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <a
                              href={`/s/${s.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                              title="Open hosted prototype"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteShare(s.id)}
                              className="rounded-lg border border-slate-800 px-2.5 py-1 text-slate-400 hover:border-red-500/40 hover:text-red-300"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Stakeholder Comments Drawer Modal */}
      {activeShare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-white">{activeShare.title}</h3>
                <p className="text-xs text-slate-400">Stakeholder Feedback</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveShare(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close ✕
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {loadingComments ? (
                <div className="text-xs text-slate-400">Loading feedback...</div>
              ) : comments.length === 0 ? (
                <div className="text-xs text-slate-400">No comments yet.</div>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3 text-xs ${
                      c.resolved
                        ? 'border-slate-800 bg-slate-950/40 opacity-60'
                        : 'border-slate-700 bg-slate-950'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{c.author}</span>
                      <button
                        type="button"
                        onClick={() => toggleResolveComment(c)}
                        className="text-[11px] text-blue-400 hover:underline"
                      >
                        {c.resolved ? 'Reopen' : 'Mark Resolved'}
                      </button>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-slate-300">{c.body}</p>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3">
              <span className="text-[11px] text-slate-400">
                Paste unresolved feedback directly into your AI agent
              </span>
              <button
                type="button"
                onClick={() => copyText(buildAiPromptForActiveShare(), 'ai-prompt')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {copiedId === 'ai-prompt' ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Copied Prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy as AI Prompt
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
