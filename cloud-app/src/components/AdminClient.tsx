'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Crown,
  ExternalLink,
  Eye,
  FileCode2,
  Lock,
  MessageSquare,
  Shield,
  Users,
  Webhook,
} from 'lucide-react';

interface AdminUserRow {
  id: string;
  email: string;
  displayName: string;
  plan: 'free' | 'pro';
  subscriptionStatus: string;
  shareCount: number;
  createdAt: string;
}

interface AdminShareRow {
  id: string;
  title: string;
  ownerEmail: string;
  plan: 'free' | 'pro';
  viewCount: number;
  passwordProtected: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface WebhookRow {
  id: string;
  provider: string;
  event_type: string;
  email: string | null;
  processed_at: string;
}

export default function AdminClient({
  adminEmail,
  stats,
  initialUsers,
  recentShares,
  recentWebhooks,
}: {
  adminEmail: string;
  stats: {
    totalUsers: number;
    proUsers: number;
    totalShares: number;
    totalViews: number;
    totalComments: number;
  };
  initialUsers: AdminUserRow[];
  recentShares: AdminShareRow[];
  recentWebhooks: WebhookRow[];
}) {
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedEmails, setCopiedEmails] = useState(false);

  const proCount = users.filter((u) => u.plan === 'pro').length;
  const freeEmails = users.filter((u) => u.plan !== 'pro').map((u) => u.email);

  async function copyFreeEmails() {
    if (!freeEmails.length) return;
    await navigator.clipboard.writeText(freeEmails.join(', '));
    setCopiedEmails(true);
    setTimeout(() => setCopiedEmails(false), 1800);
  }

  async function toggleUserPlan(user: AdminUserRow) {
    const nextPlan = user.plan === 'pro' ? 'free' : 'pro';
    setUpdatingId(user.id);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, plan: nextPlan }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? {
                  ...u,
                  plan: nextPlan,
                  subscriptionStatus: nextPlan === 'pro' ? 'lifetime' : 'inactive',
                }
              : u
          )
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">ProtoHub Admin Console</div>
              <div className="text-xs text-slate-400">Signed in as {adminEmail}</div>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Users className="h-4 w-4 text-blue-400" />
              Total Users
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{stats.totalUsers}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Crown className="h-4 w-4 text-emerald-400" />
              Pro Users
            </div>
            <div className="mt-2 text-2xl font-extrabold text-emerald-300">{proCount}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <FileCode2 className="h-4 w-4 text-violet-400" />
              Hosted Shares
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{stats.totalShares}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Eye className="h-4 w-4 text-amber-400" />
              Total Views
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{stats.totalViews}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <MessageSquare className="h-4 w-4 text-sky-400" />
              Comments
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">{stats.totalComments}</div>
          </div>
        </div>

        {/* Registered Users Table */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Registered Users ({users.length})</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={freeEmails.length === 0}
                onClick={copyFreeEmails}
                className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1 text-[11px] font-semibold text-blue-200 transition hover:bg-blue-500/20 disabled:opacity-40"
              >
                {copiedEmails
                  ? 'Copied!'
                  : `Copy Free User Emails (${freeEmails.length})`}
              </button>
              <span className="text-xs text-slate-400">1-click grant / revoke Pro Lifetime</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="pb-3 font-medium">Email</th>
                  <th className="pb-3 font-medium">Plan</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium">Shares</th>
                  <th className="pb-3 font-medium">Joined</th>
                  <th className="pb-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-medium text-white">{u.email}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          u.plan === 'pro'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {u.plan.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{u.subscriptionStatus}</td>
                    <td className="py-3 pr-4 text-slate-300">{u.shareCount}</td>
                    <td className="py-3 pr-4 text-slate-400">{(u.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={updatingId === u.id}
                        onClick={() => toggleUserPlan(u)}
                        className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                          u.plan === 'pro'
                            ? 'border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-emerald-600 text-white hover:bg-emerald-500'
                        }`}
                      >
                        {updatingId === u.id
                          ? 'Saving...'
                          : u.plan === 'pro'
                            ? 'Set Free'
                            : 'Grant Pro'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Hosted Shares */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-4 text-sm font-bold text-white">
            Recent Hosted Prototypes ({recentShares.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="pb-3 font-medium">Title</th>
                  <th className="pb-3 font-medium">Owner</th>
                  <th className="pb-3 font-medium">Tier</th>
                  <th className="pb-3 font-medium">Views</th>
                  <th className="pb-3 font-medium">Created</th>
                  <th className="pb-3 text-right font-medium">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentShares.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-medium text-white">{s.title}</td>
                    <td className="py-3 pr-4 text-slate-400">{s.ownerEmail}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {s.plan.toUpperCase()}
                        </span>
                        {s.passwordProtected && <Lock className="h-3 w-3 text-amber-400" />}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{s.viewCount}</td>
                    <td className="py-3 pr-4 text-slate-400">{(s.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 text-right">
                      <a
                        href={`/s/${s.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                      >
                        /s/{s.id}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Webhook Events */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-4 flex items-center gap-2">
            <Webhook className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-bold text-white">
              Recent Billing Webhook Events ({recentWebhooks.length})
            </h2>
          </div>
          {recentWebhooks.length === 0 ? (
            <div className="text-xs text-slate-400">
              No Gumroad webhook events received yet.
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              {recentWebhooks.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-blue-500/15 px-2 py-0.5 font-mono text-[10px] text-blue-300">
                      {w.provider}:{w.event_type}
                    </span>
                    <span className="text-slate-200">{w.email || 'unknown'}</span>
                  </div>
                  <span className="text-slate-500">
                    {(w.processed_at || '').slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
