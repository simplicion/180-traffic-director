'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe,
  Server,
  Activity,
  Lock,
  Cpu,
  Code2,
  Check,
  Layers,
} from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export default function CapabilitiesPage() {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  const businessOutcomes = [
    {
      title: 'Stop Ad Account Suspensions Before They Start',
      summary:
        'Ad network review crawlers, automated policy bots, and headless scanners are isolated at the network edge and served clean, compliant editorial pages—while real human buyers see your high-converting funnel.',
      metric: '99.4% Bot Mitigation',
    },
    {
      title: 'Preserve Every Click ID & Attribution Token',
      summary:
        'Never lose fbclid, gclid, ttclid, or UTM parameters across hops. Our HTTP 200 In-Place Reverse Proxy streams your offer directly under your ad domain so Meta and Google see zero redirect mismatch.',
      metric: '0ms Redirect Loss',
    },
    {
      title: 'Feed Clean Conversion Signals Back to Ad Algorithms',
      summary:
        'Server-side Meta CAPI and Google conversion dispatches fire only for verified human sessions, preventing bot traffic from polluting your pixel optimization and lowering your CPA.',
      metric: 'Server-Side CAPI',
    },
  ];

  const technicalPillars = [
    {
      id: 'edge-engine',
      code: '01',
      badge: 'Sub-5ms Latency',
      icon: Zap,
      title: 'Zero-Overhead Edge Traffic Evaluation',
      businessNote:
        'Every visitor is evaluated in under 5 milliseconds before a single byte of your landing page is delivered—preserving ad quality scores and page speed.',
      technicalSpecs: [
        'In-memory Bloom Filter negative screening rejects unknown scanner probes in <0.5ms',
        '15-second TTL link/rule cache eliminates blocking database roundtrips on hot redirect paths',
        'Non-blocking asynchronous telemetry ingestion via event queue after response dispatch',
      ],
    },
    {
      id: 'threat-shield',
      code: '02',
      badge: 'Threat Intelligence',
      icon: ShieldCheck,
      title: 'Hardware, ASN & Ad-Reviewer Fingerprinting',
      businessNote:
        'Detects Meta, Google, and TikTok review teams, residential proxy farms, competitor spy tools, and headless automation before they inspect your offer.',
      technicalSpecs: [
        'ASN & CIDR screening across Meta (AS32934/63293), Google (AS15169), ByteDance, AWS, GCP, Azure, and Hetzner',
        'Client-side WebGL/GPU renderer, TouchPoints, WebDriver, and IP-vs-Browser timezone delta checks',
        'Live Tor exit node synchronization and custom IP/ASN blocklists per Smart Link',
      ],
    },
    {
      id: 'reverse-proxy',
      code: '03',
      badge: 'HTTP 200 OK',
      icon: Globe,
      title: 'Full-App In-Place Reverse Proxy',
      businessNote:
        'Keep visitors on your approved ad domain from first click through checkout and thank-you pages, with full payment gateway and API compatibility.',
      technicalSpecs: [
        'Rewrites scripts, stylesheets, fonts, and media (with Accept-Ranges byte streaming) seamlessly',
        'Patches runtime fetch, XMLHttpRequest, sendBeacon, EventSource, and dynamic chunk loaders',
        'HMAC-SHA256 signed sticky route cookies + upstream Set-Cookie/Origin normalization for stateful apps',
      ],
    },
    {
      id: 'universal-tag',
      code: '04',
      badge: '1-Line Integration',
      icon: Code2,
      title: 'Universal Client Tag & Edge Gateways',
      businessNote:
        'Deploy on Shopify, WordPress, Next.js, Vercel Edge Middleware, or cPanel PHP without rebuilding your existing storefront or funnel.',
      technicalSpecs: [
        'Server-side PHP, Node/Express, and Edge Middleware snippets keep view-source 100% clean',
        'Anti-flicker client tag (/tag/:slug) with automatic installation verification in dashboard',
        'Automatic SSL provisioning for connected custom CNAME subdomains',
      ],
    },
    {
      id: 'capi',
      code: '05',
      badge: 'Server-Side CAPI',
      icon: Server,
      title: 'Meta CAPI & Multi-Touch Conversion Sync',
      businessNote:
        'Bypass iOS 14+ browser tracking restrictions and ad blockers by sending hashed conversion events directly from our edge server to Meta and Google.',
      technicalSpecs: [
        'Automatic SHA-256 PII normalization with _fbp, _fbc, and event_id deduplication',
        'Daily automated CAPI access token health sweeps and delivery failure telemetry',
        'Correlates conversion value directly against ISP, ASN, Geo, and Traffic Channel',
      ],
    },
    {
      id: 'technical',
      code: '06',
      badge: 'Forensic Analytics',
      icon: Activity,
      title: 'Real-Time Click Forensics & SQL Indexing',
      businessNote:
        'Audit every single click—see exactly why a visitor was routed to your offer or safe page, which ISP they used, and which campaigns drive real buyers.',
      technicalSpecs: [
        'Composite-indexed PostgreSQL telemetry across Channel, Country, ASN, Gateway, and Unique hash',
        'P50/P95 edge latency tracking, 24x7 hourly threat heatmaps, and weighted 0-100 fraud scoring',
        '25-column forensic CSV exports and 1-click ASN blocking from live analytics tables',
      ],
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[130px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1">
        {/* Hero Header */}
        <section className="pt-16 pb-14 sm:pt-24 sm:pb-18 px-4 sm:px-6 max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-5 border border-primary-200 dark:border-primary-800">
            <Cpu className="w-3.5 h-3.5" />
            <span>Platform Architecture &amp; Capabilities</span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08] mb-5">
            Enterprise-Grade Traffic Precision
          </h1>
          <p className="text-base sm:text-xl text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed max-w-3xl mx-auto mb-8">
            Designed for performance advertisers who demand both measurable ROAS protection and transparent, low-latency systems engineering.
          </p>
          <div className="flex justify-center">
            {isAuthenticated ? (
              <Link href="/traffic-director/links" className="btn-primary">
                <span>Open Dashboard</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                disabled={isOpeningIdentity}
                className="btn-primary"
              >
                <span>Start Protecting Ads Free</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Business / Media Buyer Perspective */}
        <section className="py-14 sm:py-20 border-y border-zinc-200/80 dark:border-white/10 bg-white/70 dark:bg-zinc-950/40">
          <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
                For Media Buyers &amp; Growth Teams
              </p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                How 180 Traffic Director Makes Your Ads More Profitable
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {businessOutcomes.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-7 flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block font-mono text-xs font-bold text-primary-600 dark:text-primary-400 mb-3">
                      {item.metric}
                    </span>
                    <h3 className="text-lg font-bold text-zinc-950 dark:text-white mb-2.5 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Deep Technical Architecture */}
        <section className="py-16 sm:py-24">
          <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
                Under The Hood
              </p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                Technical Architecture &amp; Edge Specifications
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              {technicalPillars.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.id}
                    id={pillar.id}
                    className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="font-mono text-xs font-bold text-zinc-400">
                            MODULE {pillar.code}
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10">
                          {pillar.badge}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold text-zinc-950 dark:text-white mb-2">
                        {pillar.title}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-5">
                        {pillar.businessNote}
                      </p>
                    </div>

                    <ul className="space-y-2.5 pt-5 border-t border-zinc-200/70 dark:border-white/10 text-xs text-zinc-600 dark:text-zinc-300">
                      {pillar.technicalSpecs.map((spec) => (
                        <li key={spec} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-20 px-4 sm:px-6 max-w-5xl mx-auto">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-8 sm:p-12 text-center">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-primary-600 dark:text-primary-400 mb-3">
              <Lock className="w-3.5 h-3.5" />
              <span>7-DAY FREE TRIAL INCLUDED</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white mb-4">
              Deploy Your First Protected Link in Minutes
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto mb-7">
              Start with 1 Smart Link free for 7 days, or scale to Starter, Pro, and Enterprise quotas anytime.
            </p>
            {isAuthenticated ? (
              <Link href="/traffic-director/links" className="btn-primary">
                <span>Go to Smart Links</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                disabled={isOpeningIdentity}
                className="btn-primary"
              >
                <span>Start Protecting Ads Free</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </button>
            )}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
