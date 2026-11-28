'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, MotionConfig } from 'framer-motion';
import toast from 'react-hot-toast';
import { getAuthToken, clearAuthTokens } from '@/lib/api';
import { TrafficDirectorSidebar } from '@/components/layout/TrafficDirectorSidebar';
import { TrialBanner } from '@/components/shared/TrialBanner';
import { LinkDetailNavProvider, useLinkDetailNav } from '@/context/LinkDetailNavContext';
import { EASE_FLUID } from '@/components/ui/MotionPrimitives';
import { WEBSITE_BUILDER_COMING_SOON } from '@/lib/feature-flags';

function PlatformLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLinkDetail } = useLinkDetailNav();

  useEffect(() => {
    // Sync initial theme (Obsidian Dark is the canonical default)
    try {
      const storedTheme = localStorage.getItem('180_theme');
      if (storedTheme === 'dark' || !storedTheme) {
        document.documentElement.classList.add('dark');
      } else if (storedTheme === 'light') {
        document.documentElement.classList.remove('dark');
      }
    } catch (_) {}

    const token = getAuthToken();
    if (!token) {
      router.replace('/');
      return;
    }

    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        const payload = JSON.parse(json);
        if (payload.exp && payload.exp * 1000 < Date.now()) {
          clearAuthTokens();
          toast.error('Your session has expired. Please sign in again.');
          router.replace('/');
          return;
        }
      }
    } catch (_) {}
  }, [router]);

  const isFullBleedEditor =
    (!WEBSITE_BUILDER_COMING_SOON && pathname.startsWith('/advertising/') && pathname.endsWith('/edit')) ||
    (pathname.startsWith('/forms/') && pathname !== '/forms');

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 selection:bg-violet-500/20 selection:text-violet-500 transition-colors duration-200">
      {/* 180 Traffic Director Collapsible Side Menu Navigation */}
      {!isFullBleedEditor && <TrafficDirectorSidebar />}

      {/* Main Full-Width Content View */}
      <main className="flex-1 w-full flex flex-col min-w-0 transition-all duration-300 ease-in-out">
        {!isFullBleedEditor && <TrialBanner />}
        {/* Page Body - Organic spring-eased page entry on route transitions */}
        <motion.div
          key={pathname}
          initial={isFullBleedEditor ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: EASE_FLUID }}
          className={
            isFullBleedEditor
              ? 'w-full flex-1'
              : `p-4 sm:p-6 md:p-8 w-full ${isLinkDetail ? 'max-w-[1680px]' : 'max-w-7xl'} mx-auto`
          }
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <LinkDetailNavProvider>
        <PlatformLayoutInner>{children}</PlatformLayoutInner>
      </LinkDetailNavProvider>
    </MotionConfig>
  );
}
