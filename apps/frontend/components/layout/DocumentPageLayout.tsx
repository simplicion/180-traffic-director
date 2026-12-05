'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MarketingNavbar } from './MarketingNavbar';
import { MarketingFooter } from './MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export interface DocumentSection {
  heading: string;
  body: string[];
}

interface DocumentPageLayoutProps {
  category: string;
  title: string;
  subtitle: string;
  lastUpdated?: string;
  sections: DocumentSection[];
}

export function DocumentPageLayout({
  category,
  title,
  subtitle,
  lastUpdated = 'December 2026',
  sections,
}: DocumentPageLayoutProps) {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[120px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1 py-12 sm:py-16 md:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 hover:text-primary-600 dark:hover:text-primary-400 transition mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>

          <div className="mb-10 pb-8 border-b border-zinc-200/80 dark:border-white/10">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-3">
              {category}
            </p>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-zinc-950 dark:text-white mb-4">
              {title}
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed mb-4">
              {subtitle}
            </p>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
              Effective Date: {lastUpdated} &middot; SIMPLICION PRIVATE LIMITED (CIN: U62099DL2026PTC469027)
            </p>
          </div>

          <div className="space-y-8">
            {sections.map((sec) => (
              <section
                key={sec.heading}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-3"
              >
                <h2 className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
                  {sec.heading}
                </h2>
                <div className="space-y-3 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {sec.body.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
