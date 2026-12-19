'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Moon, Sun } from 'lucide-react';
import { getAdminApiBase, getAdminToken, setAdminSession } from '@/lib/admin-api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@180trafficdirector.pro');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    if (getAdminToken()) {
      router.replace('/');
    }
  }, [router]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('180_theme', next ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${getAdminApiBase()}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success || !json?.data?.token) {
        throw new Error(json?.error || 'Invalid administrator credentials.');
      }

      setAdminSession(json.data.token, json.data.admin);
      router.replace('/');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to authenticate administrator.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 bg-[#fafafa] dark:bg-[#090a0f] transition-colors duration-200">
      <div className="pointer-events-none absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)]" />
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-80 w-[560px] rounded-full bg-primary-600/15 blur-[120px]" />

      {/* Theme Toggle matching main software */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="fixed top-5 right-5 z-20 p-2.5 rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-white/10 text-zinc-700 dark:text-zinc-200 shadow-sm hover:border-primary-500/40 transition cursor-pointer"
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-700" />}
      </button>

      <div className="relative z-10 w-full max-w-md glass-card p-7 sm:p-9 space-y-6">
        <div className="space-y-3 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200/90 dark:border-white/10 flex items-center justify-center shadow-sm overflow-hidden">
            <img
              src="/traffic-director-icon.svg"
              alt="180 Traffic Director"
              className="w-7 h-7 object-contain"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <span className="text-xl font-black tracking-tight text-slate-950 dark:text-white">
                <span className="text-primary-600 dark:text-primary-400">180</span> Traffic
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary-50 text-primary-600 dark:bg-primary-950/70 dark:text-primary-400 border border-primary-200/60 dark:border-primary-800/60">
                ADMIN PORTAL
              </span>
            </div>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              admin.180trafficdirector.pro
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
              Administrator Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#151620] pl-10 pr-3.5 py-2.5 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Enter administrator password"
                className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-[#151620] pl-10 pr-10 py-2.5 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full btn-primary gap-2 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <span>Access Admin Console</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
          Restricted access. All administrative sessions and actions are audit-logged.
        </p>
      </div>
    </div>
  );
}
