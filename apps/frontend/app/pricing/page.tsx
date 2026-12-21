'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export default function PricingPage() {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  const unifiedPlan = {
    name: 'All-in-One Sovereign',
    price: '$35',
    inrHint: '~₹3,000/mo',
    period: '/month',
    badge: 'All Server & Tracking Included',
    summary:
      'Every core module, server-side CAPI pipeline, and forensic analytics feature merged into one transparent plan.',
    features: [
      '11 Active Smart Links with sub-5ms edge evaluation',
      '11 180 Forms, 11 Websites & 11 Creative Cloaking Frames',
      '11 Custom CNAME Domains & HTTP 200 In-Place Reverse Proxy',
      'All Server-Side Tracking Included (Meta CAPI, S2S Postbacks & Universal Pixel)',
      'Full Forensic Analytics (ISP, ASN, Risk Score, Visitor Journeys & CSV Export)',
      'Scoped Developer API Keys, Threat Intel Feeds & Multi-Channel UTM Attribution',
    ],
  };

  const valueDrivers = [
    {
      code: '01',
      title: 'Eliminate Wasted Bot & Spy Clicks',
      detail:
        'Automated crawlers, competitor scrapers, and datacenter proxies eat 15–30% of paid ad clicks. Blocking them at the edge immediately lowers your effective CPA.',
    },
    {
      code: '02',
      title: 'Protect High-Spending Ad Accounts',
      detail:
        'A single ad account ban costs weeks of warm-up history and lost revenue. Clean HTTP 200 safe-page delivery keeps compliance checks smooth without redirect flags.',
    },
    {
      code: '03',
      title: 'Stronger Pixel & CAPI Optimization',
      detail:
        'When only verified human buyers trigger your conversion events, Meta and Google algorithms optimize toward real purchasers instead of automated traffic.',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[120px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1 py-14 sm:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-3">
              Unified Infrastructure Pricing
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white mb-4">
              One All-Inclusive Plan. Zero Tier Locks.
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Every module, forensic inspector, and server-side CAPI tracking pipeline included under one simple plan—automatically converted to INR or your local currency at checkout.
            </p>
          </div>

          {/* Single Unified Plan Card */}
          <div className="max-w-3xl mx-auto mb-16">
            <div className="rounded-3xl border-2 border-primary-600 dark:border-primary-500 bg-white dark:bg-[#101117] p-7 sm:p-10 shadow-[0_0_60px_-20px_rgba(0,96,253,0.28)]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-2xl font-black text-zinc-950 dark:text-white">
                    {unifiedPlan.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                    {unifiedPlan.summary}
                  </p>
                </div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-primary-600 text-white shrink-0">
                  {unifiedPlan.badge}
                </span>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-6 border-b border-zinc-200/80 dark:border-white/10">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white">
                      {unifiedPlan.price}
                    </span>
                    <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                      {unifiedPlan.period}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-1">
                    {unifiedPlan.inrHint} (auto-converted INR at checkout)
                  </p>
                </div>

                {isAuthenticated ? (
                  <Link href="/traffic-director/subscription" className="btn-primary px-6 py-3">
                    <span>Manage Plan</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={handleLogin}
                    disabled={isOpeningIdentity}
                    className="btn-primary px-6 py-3"
                  >
                    <span>Activate All-in-One Plan</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
                {unifiedPlan.features.map((feat) => (
                  <div key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Concise Value Section */}
          <div className="border-t border-zinc-200/80 dark:border-white/10 pt-14">
            <div className="max-w-xl mb-8">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
                How It Delivers Value
              </p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                Built to Protect Margin &amp; Scale Profitably
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {valueDrivers.map((v) => (
                <div
                  key={v.code}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6"
                >
                  <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400 block mb-2">
                    {v.code}
                  </span>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white mb-2">
                    {v.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {v.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
