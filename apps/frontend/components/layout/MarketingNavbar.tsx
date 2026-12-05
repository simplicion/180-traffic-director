'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { 
  ArrowRight, Lock, RefreshCw, Sun, Moon, ChevronDown, 
  ShieldCheck, Zap, Layers, Activity, Server, Cpu, Menu, X
} from 'lucide-react';

interface MarketingNavbarProps {
  isAuthenticated: boolean | null;
  isDark: boolean;
  toggleTheme: () => void;
  handleLogin: () => void;
  isOpeningIdentity: boolean;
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
  isDev = false,
  handleDevLogin,
  isDevLoggingIn = false,
}: MarketingNavbarProps) {
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProductMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-[#090a0f]/85 backdrop-blur-xl transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 h-16 sm:h-18">
        
        {/* Left: Brand Identity */}
        <div className="flex items-center min-w-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 group cursor-pointer min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl sm:rounded-2xl flex items-center justify-center bg-white dark:bg-[#101117] border border-zinc-200 dark:border-white/10 shadow-sm group-hover:border-violet-500/50 transition-all">
              <img 
                src="/traffic-director-icon.svg" 
                alt="180 Traffic Director" 
                className="w-5 h-5 sm:w-6 sm:h-6 object-contain" 
              />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="text-[15px] sm:text-lg font-black tracking-tight text-zinc-950 dark:text-white whitespace-nowrap truncate">
                <span className="text-violet-600 dark:text-violet-400 font-black">180</span> Traffic Director
              </span>
              <span className="hidden sm:inline-flex shrink-0 rounded-full bg-violet-50 dark:bg-violet-950/60 px-2 py-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800 whitespace-nowrap">
                EDGE V2
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Navigation Links (Keitaro Standard) */}
        <nav className="hidden lg:flex items-center space-x-7 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
          
          {/* Product Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProductMenuOpen(!productMenuOpen)}
              className="flex items-center gap-1 hover:text-violet-600 dark:hover:text-violet-400 transition cursor-pointer"
            >
              <span>Product</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${productMenuOpen ? 'rotate-180 text-violet-600' : 'text-zinc-400'}`} />
            </button>

            {productMenuOpen && (
              <div className="absolute top-full left-0 mt-3 w-72 rounded-2xl bg-white dark:bg-[#101117] border border-zinc-200 dark:border-white/10 shadow-2xl p-2 z-50">
                <a 
                  href="/#capabilities" 
                  onClick={() => setProductMenuOpen(false)}
                  className="flex items-start gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition group cursor-pointer"
                >
                  <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      Edge Cloaking Engine
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                      Sub-5ms bot and review crawler mitigation
                    </div>
                  </div>
                </a>

                <a 
                  href="/#capabilities" 
                  onClick={() => setProductMenuOpen(false)}
                  className="flex items-start gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition group cursor-pointer"
                >
                  <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-violet-600 dark:group-hover:text-violet-400">
                      In-Place Reverse Proxy
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                      Zero-flicker transparent content delivery
                    </div>
                  </div>
                </a>

                <a 
                  href="/#capabilities" 
                  onClick={() => setProductMenuOpen(false)}
                  className="flex items-start gap-3 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition group cursor-pointer"
                >
                  <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-violet-600">
                      Universal Tag Script
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight">
                      1-line integration for Shopify & WordPress
                    </div>
                  </div>
                </a>
              </div>
            )}
          </div>

          <a href="/#capabilities" className="hover:text-violet-600 dark:hover:text-violet-400 transition">Capabilities</a>
          <a href="/#playbook" className="hover:text-violet-600 dark:hover:text-violet-400 transition">How It Works</a>
          <a href="/#simulator" className="hover:text-violet-600 dark:hover:text-violet-400 transition">Live Simulator</a>
          <a href="/#faqs" className="hover:text-violet-600 dark:hover:text-violet-400 transition">FAQs</a>
          <Link href="/about" className="hover:text-violet-600 dark:hover:text-violet-400 transition">About Us</Link>
        </nav>

        {/* Right: Actions & Theme Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={toggleTheme}
            className="p-2 sm:p-2.5 rounded-full border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun className="w-4 h-4 text-zinc-100" /> : <Moon className="w-4 h-4 text-zinc-700" />}
          </button>

          {isAuthenticated ? (
            <Link
              href="/traffic-director/links"
              className="inline-flex h-9 sm:h-11 items-center justify-center rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-6 shadow-md shadow-violet-600/25 transition-all whitespace-nowrap"
            >
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">Open Dashboard</span>
              <ArrowRight className="ml-1.5 sm:ml-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              {isDev && handleDevLogin && (
                <button
                  onClick={handleDevLogin}
                  disabled={isDevLoggingIn}
                  className="hidden sm:inline-flex items-center space-x-1.5 rounded-full bg-violet-50 hover:bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:hover:bg-violet-900/60 dark:text-violet-300 border border-violet-300 dark:border-violet-800 px-3.5 py-2 text-xs font-bold transition-all cursor-pointer shadow-xs"
                  title="Direct Dev Login for Localhost"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Quick Dev Login</span>
                </button>
              )}

              <button
                onClick={handleLogin}
                disabled={isOpeningIdentity}
                className="hidden sm:inline-flex text-sm font-bold text-zinc-700 dark:text-zinc-300 hover:text-violet-600 dark:hover:text-violet-400 px-3 py-2 transition cursor-pointer whitespace-nowrap"
              >
                Log in
              </button>

              <button
                onClick={handleLogin}
                disabled={isOpeningIdentity}
                className="inline-flex h-9 sm:h-11 items-center justify-center rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-6 shadow-md shadow-violet-600/25 transition-all cursor-pointer whitespace-nowrap"
              >
                {isOpeningIdentity ? (
                  <>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">Start Free</span>
                    <span className="hidden sm:inline">Start Tracking Free</span>
                    <ArrowRight className="ml-1.5 sm:ml-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#090a0f]/95 backdrop-blur-xl px-4 py-4 space-y-2">
          <a href="/#capabilities" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5">Capabilities</a>
          <a href="/#playbook" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5">How It Works</a>
          <a href="/#simulator" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5">Live Simulator</a>
          <a href="/#faqs" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5">FAQs</a>
          <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/5">About Us</Link>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => { setMobileMenuOpen(false); handleLogin(); }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/30"
            >
              Log in to Existing Account →
            </button>
          )}
        </div>
      )}
    </header>
  );
}
