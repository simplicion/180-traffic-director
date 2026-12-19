'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Briefcase,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { LogoLoader } from '@workspace/ui';
import {
  adminFetch,
  clearAdminSession,
  getAdminToken,
  getStoredAdminUser,
  type AdminUserProfile,
} from '@/lib/admin-api';

interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/courses', label: 'Courses & Revenue', icon: GraduationCap },
  { href: '/services', label: 'Services & Leads', icon: Briefcase },
  { href: '/support', label: 'Support Tickets', icon: LifeBuoy },
  { href: '/users', label: 'Users & Moderation', icon: Users },
];

export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const token = getAdminToken();
    if (!token) {
      router.replace('/login');
      return;
    }
    const cached = getStoredAdminUser();
    if (cached) setAdminUser(cached);

    adminFetch<AdminUserProfile>('/api/v1/admin/auth/me')
      .then((profile) => {
        setAdminUser(profile);
        setReady(true);
      })
      .catch(() => {
        // adminFetch redirects to /login on 401/403
      });
  }, [router]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('180_theme', next ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    router.replace('/login');
  };

  const isNavActive = (item: (typeof NAV_ITEMS)[number]) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#fafafa] dark:bg-[#090a0f] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-sm font-medium text-zinc-500 dark:text-zinc-400">
          <LogoLoader size={36} className="w-9 h-9 text-primary-600" />
          <span>Verifying Administrator Session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]">
        <div className="px-5 py-5 border-b border-zinc-200/80 dark:border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-sm">
            <Shield className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black tracking-tight text-zinc-950 dark:text-white truncate">
              180 Ops Admin
            </p>
            <p className="font-mono text-[10px] font-semibold text-primary-600 dark:text-primary-400 truncate">
              admin.180trafficdirector.pro
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? 'bg-primary-600/10 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-200/80 dark:border-white/10 space-y-3">
          <div className="rounded-xl bg-zinc-50 dark:bg-[#151620] px-3 py-2.5 border border-zinc-200/70 dark:border-white/10">
            <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
              {adminUser?.name || 'Operations Admin'}
            </p>
            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {adminUser?.email}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 transition cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 border-b border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary-600 text-white flex items-center justify-center">
            <Shield className="w-4 h-4" />
          </div>
          <span className="text-sm font-black text-zinc-950 dark:text-white">180 Ops Admin</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-zinc-600 dark:text-zinc-300"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg text-zinc-700 dark:text-zinc-300"
            aria-label="Toggle mobile navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="lg:hidden border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold ${
                  active
                    ? 'bg-primary-600/10 text-primary-600 dark:text-primary-400'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="relative flex-1 lg:pl-64 min-w-0">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark opacity-60 [mask-image:radial-gradient(ellipse_90%_50%_at_50%_0%,#000_50%,transparent_100%)]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200/80 dark:border-white/10 pb-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
