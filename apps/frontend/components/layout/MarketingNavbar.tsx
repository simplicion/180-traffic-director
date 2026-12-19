'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Sun, Moon, Menu, X, ArrowRight, ChevronDown, Link2, ShieldOff } from 'lucide-react';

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
  isAuthenticated,
  isDark,
  toggleTheme,
  handleLogin,
  isOpeningIdentity,
}: MarketingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolsOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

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
        <nav className="hidden lg:flex items-center space-x-6 text-sm font-medium text-zinc-600 dark:text-zinc-300">
          <Link href="/capabilities" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Capabilities
          </Link>
          <Link href="/services" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Services
          </Link>
          <Link href="/courses" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Courses
          </Link>

          {/* Tools Dropdown Menu (Hover + Click) */}
          <div
            ref={toolsRef}
            className="relative"
            onMouseEnter={() => setToolsOpen(true)}
            onMouseLeave={() => setToolsOpen(false)}
          >
            <button
              type="button"
              onClick={() => setToolsOpen((prev) => !prev)}
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 py-2 hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap cursor-pointer"
            >
              <span>Tools</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${toolsOpen ? 'rotate-180 text-primary-600 dark:text-primary-400' : ''}`}
              />
            </button>

            {toolsOpen && (
              <div className="absolute left-0 top-full pt-1.5 w-72 z-50">
                <div
                  role="menu"
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-xl shadow-xl p-2 space-y-1"
                >
                  <Link
                    href="/utm-builder"
                    role="menuitem"
                    onClick={() => setToolsOpen(false)}
                    className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-100/90 dark:hover:bg-white/5 transition group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-950/60 border border-primary-200/60 dark:border-primary-800/50 flex items-center justify-center shrink-0 mt-0.5">
                      <Link2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                        UTM Builder
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                        Build &amp; parse dynamic ad tracking tags
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/metadata-remover"
                    role="menuitem"
                    onClick={() => setToolsOpen(false)}
                    className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-zinc-100/90 dark:hover:bg-white/5 transition group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-950/60 border border-primary-200/60 dark:border-primary-800/50 flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldOff className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                        Metadata Remover
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                        Strip EXIF, XMP, C2PA &amp; creative headers
                      </p>
                    </div>
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Link href="/pricing" className="hover:text-primary-600 dark:hover:text-primary-400 transition whitespace-nowrap">
            Pricing
          </Link>
        </nav>

        {/* Right: Dashboard / Sign In + System Theme Toggle & Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthenticated === true ? (
            <Link
              href="/traffic-director/links"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold transition shadow-xs whitespace-nowrap"
            >
              <span>Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : isAuthenticated === false && handleLogin ? (
            <button
              type="button"
              onClick={handleLogin}
              disabled={isOpeningIdentity}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <span>{isOpeningIdentity ? 'Opening...' : 'Sign In'}</span>
            </button>
          ) : null}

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
            className="lg:hidden p-2 text-zinc-700 dark:text-zinc-300 hover:text-primary-600 dark:hover:text-primary-400 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#090a0f]/95 backdrop-blur-xl px-4 py-3 space-y-1">
          <Link
            href="/capabilities"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Capabilities
          </Link>
          <Link
            href="/services"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Services
          </Link>
          <Link
            href="/courses"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Courses
          </Link>
          <div className="px-3 pt-2 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Tools
            </p>
          </div>
          <Link
            href="/utm-builder"
            onClick={() => setMobileMenuOpen(false)}
            className="block pl-6 pr-3 py-2 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            UTM Builder
          </Link>
          <Link
            href="/metadata-remover"
            onClick={() => setMobileMenuOpen(false)}
            className="block pl-6 pr-3 py-2 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Metadata Remover
          </Link>
          <Link
            href="/pricing"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            Pricing
          </Link>
          {isAuthenticated === true ? (
            <Link
              href="/traffic-director/links"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-primary-600 dark:text-primary-400 hover:bg-zinc-100 dark:hover:bg-white/5"
            >
              Dashboard →
            </Link>
          ) : isAuthenticated === false && handleLogin ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleLogin();
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-primary-600 dark:text-primary-400 hover:bg-zinc-100 dark:hover:bg-white/5 cursor-pointer"
            >
              Sign In
            </button>
          ) : null}
        </div>
      )}
    </header>
  );
}
