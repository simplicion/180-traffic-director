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

  const tiers = [
    {
      name: 'Starter Edge',
      price: '$24',
      inrHint: '~₹2,000/mo',
      period: '/month',
      summary: 'For solo media buyers running one dedicated campaign end-to-end.',
      quota: '1 Smart Link · 1 Form · 1 Website · 1 Creative Cloaking',
      featured: false,
      badge: undefined,
      features: [
        '1 Active Smart Link with sub-5ms edge evaluation',
        '1 180 Form, 1 Website & 1 Creative Cloaking Frame',
        'Meta, Google, TikTok & datacenter bot shielding',
        'HTTP 200 In-Place Reverse Proxy & Universal JS Tag',
      ],
    },
    {
      name: 'Pro Armor',
      price: '$35',
      inrHint: '~₹3,000/mo',
      period: '/month',
      summary: 'For performance buyers scaling multiple offers & ad accounts.',
      quota: '3 Smart Links · 3 Forms · 3 Websites · 3 Creative Cloaking',
      featured: true,
      badge: 'Most Popular',
      features: [
        '3 Active Smart Links & 3 Custom CNAME Domains',
        '3 180 Forms, 3 Websites & 3 Creative Cloaking Frames',
        'Full Forensic Analytics (ISP, ASN, Heatmap, Risk Score)',
        'Server-Side Meta CAPI & Google conversion dispatching',
      ],
    },
    {
      name: 'Enterprise Sovereign',
      price: '$119',
      inrHint: '~₹10,000/mo',
      period: '/month',
      summary: 'For high-volume teams & agencies scaling 11 full-stack funnels.',
      quota: '11 Smart Links · 11 Forms · 11 Websites · 11 Creative Cloaking',
      featured: false,
      badge: 'Agency Scale',
      features: [
        '11 Active Smart Links & 11 Custom Domains / Safe Pages',
        '11 180 Forms, 11 Websites & 11 Creative Cloaking Frames',
        'Full forensic logs, infinite scroll inspector & CSV export',
        'Multi-pixel CAPI deduplication & Team RBAC access',
      ],
    },
    {
      name: 'Lifetime Sovereign',
      price: '$1,199',
      inrHint: '~₹1,00,000 one-time',
      period: ' lifetime',
      summary: 'One-time sovereign license with 33 of every core module forever.',
      quota: '33 Smart Links · 33 Forms · 33 Websites · 33 Creative Cloaking',
      featured: false,
      badge: 'Lifetime',
      features: [
        'One-time payment — zero recurring monthly renewals',
        '33 Smart Links, 33 Forms, 33 Websites & 33 Creative Cloaking',
        '33 Custom Domains + Full Enterprise Analytics & API Keys',
        'Priority edge throughput & lifetime platform updates',
      ],
    },
  ];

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
          <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-3">
              Transparent Infrastructure Pricing
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white mb-4">
              Simple Plans Built for ROI
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Start with a <span className="font-semibold text-zinc-900 dark:text-white">7-day free trial</span> (1 Smart Link, 1 Form, 1 Website &amp; 1 Creative Cloaking), then scale with live INR &amp; local currency conversion at checkout.
            </p>
          </div>

          {/* 4-Tier Pricing Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-16">
            {tiers.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl p-6 flex flex-col justify-between bg-white dark:bg-[#101117] transition-colors ${
                  tier.featured
                    ? 'border-2 border-primary-600 dark:border-primary-500 shadow-[0_0_50px_-18px_rgba(0,96,253,0.24)]'
                    : 'border border-zinc-200/80 dark:border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                      {tier.name}
                    </h2>
                    {tier.badge && (
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                          tier.featured
                            ? 'bg-primary-600 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {tier.badge}
                      </span>
                    )}
                  </div>

                  <div className="mb-2">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                        {tier.price}
                      </span>
                      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {tier.period}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {tier.inrHint} (auto-converted INR)
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-5">
                    {tier.summary}
                  </p>

                  <div className="font-mono text-xs font-semibold text-primary-600 dark:text-primary-400 py-2.5 px-3 rounded-xl bg-primary-50/70 dark:bg-primary-950/40 border border-primary-200/70 dark:border-primary-800/50 mb-6">
                    {tier.quota}
                  </div>

                  <ul className="space-y-3 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mb-8">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {isAuthenticated ? (
                  <Link
                    href="/traffic-director/subscription"
                    className={tier.featured ? 'btn-primary w-full' : 'btn-secondary w-full'}
                  >
                    <span>Manage Plan</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={handleLogin}
                    disabled={isOpeningIdentity}
                    className={tier.featured ? 'btn-primary w-full' : 'btn-secondary w-full'}
                  >
                    <span>Start 7-Day Free Trial</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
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
