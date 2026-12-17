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
        
        {/* Left: Professional Brand Identity */}
        <Link href="/" className="flex items-center gap-2.5 group cursor-pointer min-w-0">
          <img
            src="/traffic-director-icon.svg"
            alt="180 Traffic Director"
            className="w-8 h-8 shrink-0 object-contain"
          />
          <span className="text-[15px] sm:text-[17px] font-bold tracking-[-0.02em] text-black dark:text-white whitespace-nowrap truncate">
            180 Traffic Director
          </span>
        </Link>

        {/* Center: Dedicated Page Navigation */}
        <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-zinc-600 dark:text-zinc-300">
          <Link href="/capabilities" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Capabilities
          </Link>
          <Link href="/utm-builder" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            UTM Builder
          </Link>
          <Link href="/metadata-remover" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Metadata Remover
          </Link>
          <Link href="/docs" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Docs
          </Link>
          <Link href="/pricing" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Pricing
          </Link>
          <Link href="/security" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Security
          </Link>
          <Link href="/contact" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Contact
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
          <Link
            href="/utm-builder"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            UTM Builder
          </Link>
          <Link
            href="/metadata-remover"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Metadata Remover
          </Link>
          <Link
            href="/docs"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Docs
          </Link>
          <Link
            href="/pricing"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Pricing
          </Link>
          <Link
            href="/security"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Security
          </Link>
          <Link
            href="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Contact
          </Link>
        </div>
      )}
    </header>
  );
}
