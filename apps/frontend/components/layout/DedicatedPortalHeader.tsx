'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Briefcase, Moon, Sun } from 'lucide-react';

export type PortalTab = 'services' | 'courses';

interface DedicatedPortalHeaderProps {
  activeTab: PortalTab;
  isDark: boolean;
  toggleTheme: () => void;
  backHref?: string;
}

export function DedicatedPortalHeader({
  activeTab,
  isDark,
  toggleTheme,
  backHref = '/',
}: DedicatedPortalHeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-[#090a0f]/90 backdrop-blur-xl transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 h-16">
        {/* Left: Back to Main Platform */}
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#101117] hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 transition shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back</span>
        </Link>

        {/* Center: Strictly Two Dedicated Nav Items — Services (Primary) & Courses (Secondary) */}
        <nav
          aria-label="Services and Courses Navigation"
          className="flex items-center gap-1.5 sm:gap-2 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-100/80 dark:bg-[#101117] p-1"
        >
          {/* Primary Navigation: Services */}
          <Link
            href="/services"
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 sm:px-5 py-1.5 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              activeTab === 'services'
                ? 'bg-primary-600 text-white shadow-md shadow-primary-600/25'
                : 'bg-primary-600/10 text-primary-700 dark:text-primary-300 hover:bg-primary-600 hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>Services</span>
          </Link>

          {/* Secondary Navigation: Courses */}
          <Link
            href="/courses"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
              activeTab === 'courses'
                ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-xs'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-white/80 dark:hover:bg-white/5'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Courses</span>
          </Link>
        </nav>

        {/* Right: Theme Toggle Only */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#101117] text-zinc-600 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 transition cursor-pointer shrink-0"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
