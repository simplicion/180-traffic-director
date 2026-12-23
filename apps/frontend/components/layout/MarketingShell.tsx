'use client';

import React from 'react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export function MarketingShell({ children }: { children: React.ReactNode }) {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col transition-colors duration-200">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[700px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[120px]" />

      <MarketingNavbar
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
      />

      <main className="flex-1">{children}</main>

      <MarketingFooter />
    </div>
  );
}
