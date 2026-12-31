'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Shield, Sliders, Layers, Code } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export default function DocsIndexPage() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });

  const guides = [
    {
      badge: '5-Mode Playbook · Auto-Pixel',
      title: 'Plugins, Connectors & 5-Mode Deployment Guide',
      desc: 'Step-by-step setup for WordPress (.zip), PHP Gateway (index.php), HTML/Script Tags, Cloaked Redirect Links, and Target-only Auto-Pixel Injection.',
      href: '/traffic-director/plugin-guide',
      icon: Layers,
      cta: 'Open Deployment Playbook',
    },
    {
      badge: 'Primary Guide · Graph v22.0',
      title: 'Meta Ads & Conversions API (CAPI) Integration',
      desc: 'Step-by-step setup to push SHA-256 hashed customer data, synthesize _fbc click IDs, deduplicate browser Pixel events via event_id, and raise EMQ above 9.0.',
      href: '/docs/meta-ads',
      icon: Layers,
      cta: 'Read Meta Ads Guide',
    },
    {
      badge: 'Architecture',
      title: 'Edge Cloaking & Traffic Precision',
      desc: 'Understand sub-5ms edge filtering, Ad-Reviewer ASN shielding, WebDriver/GPU hardware verification, and 200 OK reverse proxy execution.',
      href: '/capabilities',
      icon: Sliders,
      cta: 'Explore Capabilities',
    },
    {
      badge: 'Security & Compliance',
      title: 'AES-256-GCM Encryption & Data Governance',
      desc: 'Inspect how CAPI access tokens, API keys, and visitor telemetry are isolated per tenant and protected across edge gateways.',
      href: '/security',
      icon: Shield,
      cta: 'View Security Model',
    },
    {
      badge: 'Plans & Quotas',
      title: 'Pricing, Smart Links & Form Limits',
      desc: 'Compare Starter, Growth, and Enterprise resource allocations across Smart Links, 180 Forms, Custom CNAME domains, and Websites.',
      href: '/pricing',
      icon: Code,
      cta: 'View Pricing',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[400px] w-[700px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[130px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1 py-16 sm:py-20 px-4 sm:px-6 max-w-5xl mx-auto w-full space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>180 Documentation &amp; Setup Guides</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Technical Documentation &amp; Ad Integration Guides
          </h1>
          <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Production playbooks for connecting Meta Ads, Google Ads, custom checkouts, and Smart Link gateways with 180 Traffic Director and 180 Forms.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {guides.map((guide) => (
            <Link
              key={guide.title}
              href={guide.href}
              className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-primary-600/50 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                    {guide.badge}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-primary-600/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                    <guide.icon className="w-4 h-4" />
                  </div>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                  {guide.title}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {guide.desc}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 dark:text-primary-400">
                <span>{guide.cta}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
