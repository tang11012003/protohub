'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup' | 'magic'>('signin');
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'pro' | 'early_bird' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plan = params.get('plan');
    if (plan === 'free' || plan === 'pro' || plan === 'early_bird') {
      setSelectedPlan(plan);
      setMode('signup');
    }
  }, []);

  const nextPath =
    selectedPlan === 'pro' || selectedPlan === 'early_bird'
      ? `/dashboard?upgrade=${selectedPlan}`
      : '/dashboard';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const normalizedEmail = email.trim().toLowerCase();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      if (mode === 'magic') {
        const { error: magicErr } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            emailRedirectTo: callbackUrl,
          },
        });
        if (magicErr) throw magicErr;
        setMessage('Magic sign-in link sent! Check your inbox.');
      } else if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: callbackUrl,
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage('Account created! Please check your email to confirm and continue.');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signInErr) throw signInErr;
        router.push(nextPath);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold">
              P
            </span>
            <span className="font-bold">ProtoHub Cloud</span>
          </Link>
          <span className="text-xs text-slate-400">Supabase Auth</span>
        </div>

        {selectedPlan && (
          <div className="mb-4 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2.5 text-xs text-blue-200">
            {selectedPlan === 'free' ? (
              <>
                <strong>Free Forever:</strong> Create your free account to launch{' '}
                <strong>ProtoHub Studio</strong> and unlock 7-day cloud prototype sharing.
              </>
            ) : (
              <>
                <strong>Step 1 of 2:</strong> Create your free account (or sign in) to continue to{' '}
                <strong>
                  {selectedPlan === 'early_bird'
                    ? 'Early Bird Lifetime ($49)'
                    : 'Pro Monthly ($15/mo)'}
                </strong>{' '}
                checkout.
              </>
            )}
          </div>
        )}

        <h1 className="text-xl font-bold text-white">
          {mode === 'signin'
            ? 'Sign in to your workspace'
            : mode === 'signup'
              ? 'Create your ProtoHub account'
              : 'Sign in with Magic Link'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Your account email automatically links your Pro subscription and cloud shares.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-950 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`rounded-lg py-2 transition ${
              mode === 'signin' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`rounded-lg py-2 transition ${
              mode === 'signup' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => setMode('magic')}
            className={`rounded-lg py-2 transition ${
              mode === 'magic' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Magic Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {mode !== 'magic' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? selectedPlan
                    ? 'Create Account & Continue'
                    : 'Create Account'
                  : 'Send Magic Link'}
          </button>
        </form>
      </div>
    </div>
  );
}
