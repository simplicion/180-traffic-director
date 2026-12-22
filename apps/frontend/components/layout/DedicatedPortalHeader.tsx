'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MetaAdsWatermark } from '@/components/shared/MetaAdsWatermark';

export type PortalTab = 'services' | 'courses';

interface DedicatedPortalHeaderProps {
  activeTab?: PortalTab;
  isDark?: boolean;
  toggleTheme?: () => void;
  backHref?: string;
}

export function DedicatedPortalHeader({
  backHref = '/',
}: DedicatedPortalHeaderProps) {
  return (
    <div className="relative z-30 w-full px-3 sm:px-6 pt-3.5 sm:pt-4 pb-2.5 flex items-center justify-between sm:justify-start gap-3 sm:gap-6">
      <Link
        href={backHref}
        aria-label="Back to main site"
        className="inline-flex items-center gap-2 rounded-full border border-zinc-200/90 dark:border-white/15 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-xl hover:border-primary-500/60 hover:text-primary-600 dark:hover:text-primary-400 px-4 py-2 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-100 shadow-lg shadow-zinc-950/5 dark:shadow-black/30 transition shrink-0"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" />
        <span>Back</span>
      </Link>

      <MetaAdsWatermark />
    </div>
  );
}
