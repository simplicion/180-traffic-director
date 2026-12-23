'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Calculator, ShieldCheck } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { ExitIntentOfferDrawer } from '@/components/marketing/ExitIntentOfferDrawer';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { trackEvent } from '@/lib/analytics';

interface PricingTier {
  name: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
  oneTime?: boolean;
  inrHintMonthly: string;
  inrHintAnnual?: string;
  period: string;
  summary: string;
  whoItsFor: string;
  featured: boolean;
  badge?: string;
  features: string[];
}

const TIERS: PricingTier[] = [
  {
    name: 'Starter Edge',
    monthlyUsd: 24,
    annualMonthlyUsd: 19,
    inrHintMonthly: '~₹2,000/mo',
    inrHintAnnual: '~₹1,600/mo billed annually',
    period: '/month',
    summary: 'Solo media buyers running one dedicated campaign end-to-end.',
    whoItsFor: 'Best for: Freelancers & single-offer tests',
    featured: false,
    features: [
      '1 Active Smart Link with sub-5ms edge evaluation',
      '1 180 Form, 1 Website & 1 Creative Cloaking Frame',
      'Meta, Google, TikTok & datacenter bot screening',
      'HTTP 200 In-Place Reverse Proxy & Universal JS Tag',
    ],
  },
  {
    name: 'Pro Armor',
    monthlyUsd: 35,
    annualMonthlyUsd: 28,
    inrHintMonthly: '~₹3,000/mo',
    inrHintAnnual: '~₹2,400/mo billed annually',
    period: '/month',
    summary: 'Performance buyers scaling multiple offers & ad accounts.',
    whoItsFor: 'Best for: Active Meta/Google buyers & D2C brands',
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
    monthlyUsd: 119,
    annualMonthlyUsd: 95,
    inrHintMonthly: '~₹10,000/mo',
    inrHintAnnual: '~₹8,000/mo billed annually',
    period: '/month',
    summary: 'High-volume teams & agencies scaling 11 full-stack funnels.',
    whoItsFor: 'Best for: Performance agencies managing 5–11 funnels',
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
    monthlyUsd: 1199,
    annualMonthlyUsd: 1199,
    oneTime: true,
    inrHintMonthly: '~₹1,00,000 one-time',
    period: ' lifetime',
    summary: 'One-time sovereign license with 33 of every core module.',
    whoItsFor: 'Best for: Established teams cutting recurring SaaS bills',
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

const PRICING_FAQS = [
  {
    question: 'Do I get local INR billing at checkout?',
    answer:
      'Yes. Checkout displays live INR conversion alongside USD tiers so Indian agencies and founders can pay transparently.',
  },
  {
    question: 'Which plan includes Server-Side Meta CAPI?',
    answer:
      'Pro Armor ($35/mo), Enterprise Sovereign ($119/mo), and Lifetime Sovereign ($1,199 one-time) include encrypted Server-Side Meta CAPI with event_id deduplication.',
  },
  {
    question: 'Do you lock my ad accounts or pixels?',
    answer:
      'Never. You connect your own Pixel/Dataset IDs, run ads from your own billing accounts, and retain full ownership of domains and exported click logs.',
  },
  {
    question: 'Can you set up CAPI and run campaigns for me instead?',
    answer:
      'Yes. Visit 180 Growth Services for our ₹16,000 Lead Generation and ₹21,000 Sales Generation packages with 50/50 split terms.',
  },
];

export function PricingInteractiveClient() {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [monthlyAdSpendInr, setMonthlyAdSpendInr] = useState(200000);
  const [botRatePct, setBotRatePct] = useState(12);

  const estSavings = useMemo(() => {
    const botWaste = Math.round((monthlyAdSpendInr * botRatePct) / 100);
    const proCost = 3000;
    const netDiff = botWaste - proCost;
    return { botWaste, netDiff };
  }, [monthlyAdSpendInr, botRatePct]);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[120px]" />

      <MarketingNavbar
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
      />

      <main className="flex-1 py-14 sm:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-16">
          {/* Header + Billing Toggle */}
          <div className="text-center max-w-2xl mx-auto space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400">
              Transparent Infrastructure Pricing
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white">
              Simple Plans Built for ROI
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              One workspace replacing separate link trackers, CAPI hosts, and form tools — with live INR conversion at checkout.
            </p>

            {/* Billing Switcher */}
            <div className="flex flex-col items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    setBilling('monthly');
                    trackEvent('pricing_billing_toggled', { cycle: 'monthly' });
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    billing === 'monthly'
                      ? 'bg-primary-600 text-white shadow'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBilling('annual');
                    trackEvent('pricing_billing_toggled', { cycle: 'annual' });
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition inline-flex items-center gap-1.5 ${
                    billing === 'annual'
                      ? 'bg-primary-600 text-white shadow'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <span>Annual</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                      billing === 'annual'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    Save 20%
                  </span>
                </button>
              </div>
              {billing === 'annual' && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Annual 20%-off invoicing is provisioned through our onboarding desk (<a href="mailto:simplicion.com@gmail.com" className="text-primary-600 dark:text-primary-400 underline">request annual invoice</a>). Self-serve checkout bills monthly or one-time lifetime.
                </p>
              )}
            </div>
          </div>

          {/* 4-Tier Pricing Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {TIERS.map((tier) => {
              const displayUsd =
                tier.oneTime || billing === 'monthly' ? tier.monthlyUsd : tier.annualMonthlyUsd;
              const inrLine =
                tier.oneTime || billing === 'monthly'
                  ? tier.inrHintMonthly
                  : tier.inrHintAnnual || tier.inrHintMonthly;

              return (
                <div
                  key={tier.name}
                  className={`rounded-2xl p-6 flex flex-col justify-between bg-white dark:bg-[#101117] transition-colors ${
                    tier.featured
                      ? 'border-2 border-primary-600 dark:border-primary-500 shadow-[0_0_50px_-18px_rgba(0,96,253,0.24)]'
                      : 'border border-zinc-200/80 dark:border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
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
                          ${displayUsd.toLocaleString()}
                        </span>
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {tier.period}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {inrLine} (auto-converted INR)
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-3">
                      {tier.summary}
                    </p>
                    <p className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 mb-5">
                      {tier.whoItsFor}
                    </p>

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
                      onClick={() =>
                        trackEvent('pricing_tier_selected', {
                          tier: tier.name,
                          billing,
                          price_usd: displayUsd,
                        })
                      }
                      className={tier.featured ? 'btn-primary w-full' : 'btn-secondary w-full'}
                    >
                      <span>Manage Plan</span>
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('pricing_tier_selected', {
                          tier: tier.name,
                          billing,
                          price_usd: displayUsd,
                        });
                        handleLogin();
                      }}
                      disabled={isOpeningIdentity}
                      className={tier.featured ? 'btn-primary w-full' : 'btn-secondary w-full'}
                    >
                      <span>Get Started</span>
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Risk Reversal & Machine-Readable Note */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5 text-zinc-700 dark:text-zinc-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong>100% Client Account Ownership.</strong> Cancel renewals anytime, keep your own Pixels &amp; domains, and see full terms in our{' '}
                <Link href="/refund-policy" className="text-primary-600 dark:text-primary-400 underline">
                  Refund Policy
                </Link>
                .
              </span>
            </div>
            <Link
              href="/vs"
              className="font-semibold text-primary-600 dark:text-primary-400 hover:underline whitespace-nowrap"
            >
              Compare vs Stape, RedTrack &amp; Voluum →
            </Link>
          </div>

          {/* Interactive Ad-Spend Bot Waste Estimator */}
          <section className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 inline-flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Illustrative Estimator</span>
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                  Estimate Your Monthly Bot-Click Exposure
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                  Adjust your monthly paid ad spend and an illustrative invalid/bot click share (actual rates vary by vertical and geo).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
              <div className="lg:col-span-2 space-y-5">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-2">
                    <span className="text-zinc-700 dark:text-zinc-300">Monthly Ad Spend (INR)</span>
                    <span className="font-mono text-primary-600 dark:text-primary-400">
                      ₹{monthlyAdSpendInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25000}
                    max={2000000}
                    step={25000}
                    value={monthlyAdSpendInr}
                    onChange={(e) => {
                      setMonthlyAdSpendInr(Number(e.target.value));
                      trackEvent('roi_estimator_used', { spend_inr: Number(e.target.value) });
                    }}
                    aria-label="Monthly ad spend in INR"
                    className="w-full accent-[#0060FD]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-2">
                    <span className="text-zinc-700 dark:text-zinc-300">Assumed Invalid / Bot Click Share</span>
                    <span className="font-mono text-primary-600 dark:text-primary-400">
                      {botRatePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={25}
                    step={1}
                    value={botRatePct}
                    onChange={(e) => setBotRatePct(Number(e.target.value))}
                    aria-label="Assumed bot click share percentage"
                    className="w-full accent-[#0060FD]"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-primary-500/25 bg-primary-50/40 dark:bg-primary-950/20 p-5 space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  Illustrative Exposure / Mo
                </p>
                <p className="text-3xl font-black text-zinc-950 dark:text-white">
                  ₹{estSavings.botWaste.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {estSavings.netDiff > 0
                    ? `Pro Armor (~₹3,000/mo) costs less than this illustrative exposure by ₹${estSavings.netDiff.toLocaleString('en-IN')}/mo before counting CAPI match gains.`
                    : 'Starter Edge (~₹2,000/mo) gives clean routing and bot screening as spend scales.'}
                </p>
              </div>
            </div>
          </section>

          {/* Pricing FAQs */}
          <section className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
              Pricing Questions
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PRICING_FAQS.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-1.5"
                >
                  <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white">
                    {faq.question}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <MarketingFooter />
      <ExitIntentOfferDrawer source="pricing_exit" />
    </div>
  );
}
