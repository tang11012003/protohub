import Link from 'next/link';
import { ArrowRight, CheckCircle2, Cloud, Lock, MessageSquare, ShieldCheck } from 'lucide-react';

export default function HomePage() {
  const proUrl =
    process.env.NEXT_PUBLIC_PRO_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/jdhhg';
  const earlyBirdUrl =
    process.env.NEXT_PUBLIC_EARLY_BIRD_CHECKOUT_URL || 'https://tangyun2.gumroad.com/l/puowlg';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              P
            </div>
            <span className="text-base font-bold tracking-tight">ProtoHub Cloud</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-300">
            <Cloud className="h-3.5 w-3.5" />
            Next.js + Supabase Postgres/RLS + Automated Gumroad Billing
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Host &amp; Review AI-Generated Prototypes in One Click
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-400">
            Publish interactive HTML specs directly from ProtoHub Studio. Protect links with
            passcodes, collect stakeholder comments, and pull feedback straight back into Cursor,
            Claude Code, or Antigravity.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={earlyBirdUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              Early Bird Lifetime Pro
            </a>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <Lock className="h-6 w-6 text-blue-400" />
            <h2 className="mt-4 text-base font-bold text-white">Passcode &amp; Private Storage</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Prototypes live in a private Supabase Storage bucket gated by SHA-256 passcodes and
              expiration checks.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <MessageSquare className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 text-base font-bold text-white">Comment → AI Agent Loop</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Stakeholders comment right on the hosted prototype; export unresolved feedback as a
              ready-to-paste prompt.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <ShieldCheck className="h-6 w-6 text-violet-400" />
            <h2 className="mt-4 text-base font-bold text-white">RLS &amp; Webhook Entitlements</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Row Level Security isolates every account, while idempotent Gumroad webhooks sync Pro
              upgrades and cancellations automatically.
            </p>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-7">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Free</div>
            <div className="mt-2 text-3xl font-extrabold text-white">$0</div>
            <p className="mt-2 text-sm text-slate-400">Great for quick demos and local prototyping.</p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-slate-500" />
                7-day hosted prototype preview links
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-slate-500" />
                Personal Studio API Token &amp; Dashboard
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-slate-500" />
                100% compatible with open-source ProtoHub Studio
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-blue-500/40 bg-gradient-to-b from-blue-950/40 to-slate-900/60 p-7">
            <div className="inline-flex rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-semibold text-blue-300">
              Pro Cloud
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">Pro</span>
              <span className="text-sm text-slate-400">Monthly or Early Bird Lifetime</span>
            </div>
            <p className="mt-2 text-sm text-slate-300">
              Built for PMs, founders, and AI product teams shipping specs daily.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                Permanent links (no 7-day expiry) &amp; watermark removal
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                SHA-256 password-protected client review links
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                Online stakeholder feedback drawer + AI prompt export
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={proUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                Subscribe Monthly
              </a>
              <a
                href={earlyBirdUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-blue-400/40 bg-blue-500/10 px-4 py-2.5 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/20"
              >
                Grab Early Bird
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
