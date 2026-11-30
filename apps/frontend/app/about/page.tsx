'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { AboutSection } from '@/components/shared/AboutSection';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export default function AboutPage() {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
    isDev,
    handleDevLogin,
    isDevLoggingIn,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  return (
    <div className="relative min-h-screen bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased selection:bg-violet-600 selection:text-white transition-colors duration-200 flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/12 via-purple-600/8 to-emerald-500/8 blur-[140px]" />

      <MarketingNavbar
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
        isDev={isDev}
        handleDevLogin={handleDevLogin}
        isDevLoggingIn={isDevLoggingIn}
      />

      <main className="flex-1">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl pt-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <AboutSection />
      </main>

      <MarketingFooter />
    </div>
  );
}
