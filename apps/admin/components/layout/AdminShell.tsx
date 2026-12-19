'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import clsx from 'clsx';
import {
  Briefcase,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Pin,
  PinOff,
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

const RAIL_WIDTH = 72;
const EXPANDED_WIDTH = 256;

const DRAWER_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 30,
  mass: 0.72,
};

const ACTIVE_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.6,
};

const OPS_NAV_ITEMS = [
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

  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isExpanded = isPinned || isHovered;

  useEffect(() => {
    try {
      const savedPinned = localStorage.getItem('td_admin_sidebar_pinned');
      if (savedPinned === 'true') setIsPinned(true);

      const storedTheme = localStorage.getItem('180_theme');
      const isDarkMode = storedTheme
        ? storedTheme === 'dark'
        : document.documentElement.classList.contains('dark');
      setIsDark(isDarkMode);
      document.documentElement.classList.toggle('dark', isDarkMode);
    } catch {
      // ignore storage errors
    }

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
        // adminFetch clears session & redirects to /login
      });
  }, [router]);

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 110);
  };

  const togglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('td_admin_sidebar_pinned', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('180_theme', nextDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    clearAdminSession();
    router.replace('/login');
  };

  const isNavActive = (item: (typeof OPS_NAV_ITEMS)[number]) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const adminInitial = (adminUser?.name?.[0] || adminUser?.email?.[0] || 'A').toUpperCase();

  const renderSidebarContent = (expanded: boolean, isMobileDrawer = false) => {
    const layoutScope = isMobileDrawer ? 'admin-mobile' : 'admin-desktop';
    return (
      <div className="relative flex flex-col h-full bg-white/95 dark:bg-[#090a0f]/95 backdrop-blur-2xl border-r border-zinc-200/80 dark:border-white/[0.08] overflow-hidden transition-colors">
        <motion.div
          initial={false}
          animate={{ opacity: expanded && !isPinned && !isMobileDrawer ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none absolute top-0 right-0 bottom-0 w-px bg-gradient-to-b from-transparent via-violet-500/40 to-transparent"
        />

        {/* Brand Header (Exact Match to TrafficDirectorSidebar) */}
        <div className="h-16 flex items-center px-3.5 border-b border-zinc-200/80 dark:border-white/[0.07] shrink-0 overflow-hidden">
          <Link href="/" className="flex items-center min-w-0 flex-1 group" title="180 Operations Admin">
            <div className="w-[44px] flex items-center justify-center shrink-0">
              <motion.div
                whileHover={{ scale: 1.08, rotate: -2 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                className="w-9 h-9 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200/90 dark:border-white/10 flex items-center justify-center shadow-xs overflow-hidden"
              >
                <img
                  src="/traffic-director-icon.svg"
                  alt="180 Traffic Director"
                  className="w-6 h-6 object-contain"
                />
              </motion.div>
            </div>

            <motion.div
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -8,
              }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="ml-1.5 min-w-0 flex flex-col whitespace-nowrap"
            >
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm tracking-tight text-zinc-950 dark:text-white">
                  <span className="text-violet-600 dark:text-violet-400">180</span> Traffic
                </span>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-violet-50 text-violet-600 dark:bg-violet-950/70 dark:text-violet-400 border border-violet-200/60 dark:border-violet-800/60 shrink-0">
                  ADMIN
                </span>
              </div>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium tracking-wide flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                Operations Console
              </span>
            </motion.div>
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <motion.button
              type="button"
              onClick={togglePin}
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                scale: expanded ? 1 : 0.8,
              }}
              transition={{ duration: 0.18 }}
              className={clsx(
                'p-1.5 rounded-lg transition cursor-pointer shrink-0',
                isPinned
                  ? 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-100 dark:hover:bg-violet-900/50'
                  : 'text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06]',
                !expanded && 'pointer-events-none'
              )}
              title={isPinned ? 'Unpin sidebar (auto-collapse on leave)' : 'Pin sidebar open'}
              aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar'}
            >
              {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
            </motion.button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3.5 space-y-1">
          <div className="h-5 px-3 flex items-center overflow-hidden">
            <motion.span
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -6,
              }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500 whitespace-nowrap select-none"
            >
              Operations
            </motion.span>
          </div>

          {OPS_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (isMobileDrawer) setMobileOpen(false);
                }}
                title={!expanded ? item.label : undefined}
                className="block relative group focus:outline-none"
              >
                <motion.div
                  whileHover={{ x: expanded ? 2 : 0 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  className={clsx(
                    'relative flex items-center h-10 rounded-xl text-xs font-semibold overflow-hidden transition-colors duration-200',
                    active
                      ? 'text-violet-600 dark:text-violet-400'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-white/[0.05]'
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId={`td-active-pill-${layoutScope}`}
                      transition={ACTIVE_PILL_SPRING}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-500/15 via-purple-500/10 to-transparent dark:from-violet-500/20 dark:via-purple-500/10 dark:to-transparent border border-violet-500/25 dark:border-violet-400/25 shadow-[0_2px_12px_-4px_rgba(124,58,237,0.25)]"
                    />
                  )}
                  {active && (
                    <motion.div
                      layoutId={`td-active-bar-${layoutScope}`}
                      transition={ACTIVE_PILL_SPRING}
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-violet-500 to-purple-600 shadow-[0_0_8px_rgba(124,58,237,0.65)]"
                    />
                  )}

                  <div className="relative z-10 w-[44px] h-10 flex items-center justify-center shrink-0">
                    <div className="relative flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                      <Icon
                        className={clsx(
                          'w-[18px] h-[18px] transition-colors duration-200',
                          active
                            ? 'text-violet-600 dark:text-violet-400'
                            : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white'
                        )}
                      />
                    </div>
                  </div>

                  <motion.span
                    initial={false}
                    animate={{
                      opacity: expanded ? 1 : 0,
                      x: expanded ? 0 : -6,
                    }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 flex-1 pr-3 truncate whitespace-nowrap"
                  >
                    {item.label}
                  </motion.span>
                </motion.div>
              </Link>
            );
          })}
        </nav>

        {/* Footer: Theme Toggle + Admin Profile + Logout */}
        <div className="border-t border-zinc-200/80 dark:border-white/[0.07] p-3.5 space-y-2 shrink-0 overflow-hidden">
          <motion.button
            type="button"
            onClick={toggleTheme}
            whileTap={{ scale: 0.97 }}
            className="w-full h-10 flex items-center rounded-xl bg-zinc-100/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 hover:border-violet-500/40 transition-colors cursor-pointer text-xs font-semibold overflow-hidden"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle Theme"
          >
            <div className="w-[44px] h-10 flex items-center justify-center shrink-0">
              <motion.div
                key={isDark ? 'sun' : 'moon'}
                initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-zinc-700" />
                )}
              </motion.div>
            </div>
            <motion.span
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -8,
              }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="whitespace-nowrap pr-3"
            >
              {isDark ? 'Light Mode' : 'Dark Mode'}
            </motion.span>
          </motion.button>

          <div className="w-full h-11 flex items-center rounded-xl bg-zinc-100/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden">
            <div className="w-[44px] h-11 flex items-center justify-center shrink-0">
              <div className="w-7 h-7 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-bold text-xs shadow-xs border border-zinc-800 dark:border-white/20">
                {adminInitial}
              </div>
            </div>
            <motion.div
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -8,
              }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col min-w-0 pr-3 text-left whitespace-nowrap flex-1"
            >
              <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                {adminUser?.name || 'Operations Admin'}
              </span>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                {adminUser?.email}
              </span>
            </motion.div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={!expanded ? 'Sign Out' : undefined}
            className="w-full h-10 flex items-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer text-xs font-semibold overflow-hidden"
          >
            <div className="w-[44px] h-10 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4" />
            </div>
            <motion.span
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -8,
              }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="whitespace-nowrap pr-3"
            >
              Sign Out
            </motion.span>
          </button>
        </div>
      </div>
    );
  };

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
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col lg:flex-row min-h-screen bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 selection:bg-primary-500/20 selection:text-primary-500 transition-colors duration-200">
        {/* Mobile Header Bar (< lg) */}
        <div className="lg:hidden sticky top-0 z-40 h-14 w-full bg-white/95 dark:bg-[#090a0f]/95 backdrop-blur-xl border-b border-zinc-200/80 dark:border-white/10 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10 text-zinc-700 dark:text-zinc-200"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <Link href="/" className="flex items-center gap-2">
              <img
                src="/traffic-director-icon.svg"
                alt="180 Traffic Director"
                className="w-6 h-6 object-contain"
              />
              <span className="font-extrabold text-sm text-zinc-950 dark:text-white">
                <span className="text-violet-600 dark:text-violet-400">180</span> Admin
              </span>
            </Link>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10"
            aria-label="Toggle Theme"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-700" />
            )}
          </button>
        </div>

        {/* Mobile Slide-Over Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 bg-black/60 backdrop-blur-xs"
                onClick={() => setMobileOpen(false)}
              />
              <motion.aside
                initial={{ x: -EXPANDED_WIDTH }}
                animate={{ x: 0 }}
                exit={{ x: -EXPANDED_WIDTH }}
                transition={DRAWER_SPRING}
                className="relative z-10 w-[256px] max-w-[82vw] h-full shadow-2xl"
              >
                {renderSidebarContent(true, true)}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Desktop Spacer */}
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{ width: isPinned ? EXPANDED_WIDTH : RAIL_WIDTH }}
          transition={DRAWER_SPRING}
          className="hidden lg:block shrink-0"
        />

        {/* Desktop Hover-to-Expand Sidebar */}
        <motion.aside
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          initial={false}
          animate={{ width: isExpanded ? EXPANDED_WIDTH : RAIL_WIDTH }}
          transition={DRAWER_SPRING}
          className={clsx(
            'hidden lg:block fixed left-0 top-0 bottom-0 z-40 will-change-[width]',
            isExpanded && !isPinned
              ? 'shadow-[16px_0_48px_-12px_rgba(0,0,0,0.16)] dark:shadow-[22px_0_64px_-12px_rgba(0,0,0,0.78)]'
              : 'shadow-none'
          )}
        >
          {renderSidebarContent(isExpanded, false)}
        </motion.aside>

        {/* Main Full-Width Content View (Exact Match to PlatformLayoutInner) */}
        <main className="relative flex-1 w-full flex flex-col min-w-0 overflow-x-hidden transition-all duration-300 ease-in-out">
          <div className="pointer-events-none absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_90%_55%_at_50%_0%,#000_55%,transparent_100%)] z-0" />
          <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-64 w-[85%] max-w-4xl rounded-full bg-primary-600/10 dark:bg-primary-500/12 blur-[110px] z-0" />

          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 p-4 sm:p-6 md:p-8 w-full max-w-7xl mx-auto space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200/80 dark:border-white/10 pb-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1">
                    {subtitle}
                  </p>
                )}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
            </div>
            {children}
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}
