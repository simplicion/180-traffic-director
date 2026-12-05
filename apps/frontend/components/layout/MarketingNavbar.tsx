'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sun, Moon, Menu, X } from 'lucide-react';

interface MarketingNavbarProps {
  isAuthenticated?: boolean | null;
  isDark: boolean;
  toggleTheme: () => void;
  handleLogin?: () => void;
  isOpeningIdentity?: boolean;
  isDev?: boolean;
  handleDevLogin?: () => void;
  isDevLoggingIn?: boolean;
}

export function MarketingNavbar({
  isDark,
  toggleTheme,
}: MarketingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-[#090a0f]/85 backdrop-blur-xl transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
        
        {/* Left: Brand Identity */}
        <Link href="/" className="flex items-center gap-3 group cursor-pointer min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center bg-white dark:bg-[#101117] border border-zinc-200 dark:border-white/10 shadow-xs group-hover:border-primary-500/50 transition-all">
            <img
              src="/traffic-director-icon.svg"
              alt="180 Traffic Director"
              className="w-5 h-5 object-contain"
            />
          </div>
          <span className="text-[15px] sm:text-base font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap truncate">
            <span className="text-primary-600 dark:text-primary-400 font-extrabold">180</span> Traffic Director
          </span>
        </Link>

        {/* Center: Clean Page Navigation */}
        <nav className="hidden md:flex items-center space-x-8 text-sm font-medium text-zinc-600 dark:text-zinc-300">
          <Link href="/capabilities" className="hover:text-primary-600 dark:hover:text-primary-400 transition">
            Capabilities
          </Link>
          <a href="/#tracks" className="hover:text-primary-600 dark:hover:text-primary-400 transition">
            Telemetry
          </a>
          <a href="/#playbook" className="hover:text-primary-600 dark:hover:text-primary-400 transition">
            How It Works
          </a>
          <Link href="/traffic-director/links" className="hover:text-primary-600 dark:hover:text-primary-400 transition">
            Dashboard
          </Link>
        </nav>

        {/* Right: Borderless System Theme Toggle & Mobile Menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 text-zinc-600 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 transition cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-zinc-700 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#090a0f]/95 backdrop-blur-xl px-4 py-3 space-y-1">
          <Link
            href="/capabilities"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Capabilities
          </Link>
          <a
            href="/#tracks"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Telemetry
          </a>
          <a
            href="/#playbook"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            How It Works
          </a>
          <Link
            href="/traffic-director/links"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Dashboard
          </Link>
        </div>
      )}
    </header>
  );
}
