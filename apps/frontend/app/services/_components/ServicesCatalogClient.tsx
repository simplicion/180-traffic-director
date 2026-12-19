'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import {
  ALL_AD_PLATFORMS_CATALOG_SUMMARY,
  SERVICE_OFFERINGS,
} from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';

export default function ServicesCatalogClient() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState<string>(SERVICE_OFFERINGS[0].slug);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(SERVICE_OFFERINGS.map((s) => s.category)))],
    []
  );

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'All') return SERVICE_OFFERINGS;
    return SERVICE_OFFERINGS.filter((s) => s.category === selectedCategory);
  }, [selectedCategory]);

  const openRequestSheet = (slug: string) => {
    setActiveSlug(slug);
    setSheetOpen(true);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-primary-600/12 blur-[120px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 sm:pt-20 sm:pb-14">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-500/25 bg-primary-600/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300">
              <Sparkles className="w-3.5 h-3.5" />
              180 Growth Services &middot; Done-For-You Execution
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              Managed Performance Ads, Server CAPI & High-Converting Funnels.
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Partner directly with senior performance media buyers and tracking engineers. Choose a specialized retainer or fixed-scope technical build—transparent deliverables, clear SLAs, and policy-compliant execution across Indian & global markets.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openRequestSheet(SERVICE_OFFERINGS[0].slug)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
              >
                <span>Request Custom Growth Proposal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] px-5 py-3 text-sm font-semibold text-zinc-800 dark:text-zinc-200 hover:border-primary-500/50 transition"
              >
                <GraduationCap className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                <span>Prefer DIY? Explore Courses</span>
              </Link>
            </div>
          </div>

          {/* Supported Ecosystem Strip */}
          <div className="mt-10 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-2">
              Supported Stack:
            </span>
            {ALL_AD_PLATFORMS_CATALOG_SUMMARY.map((platform) => (
              <span
                key={platform}
                className="rounded-lg border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-[#101117] px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
              >
                {platform}
              </span>
            ))}
          </div>
        </section>

        {/* Category Filter Bar */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-6">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] text-zinc-600 dark:text-zinc-300 hover:border-primary-500/40'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Services Cards Grid */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map((service) => (
              <article
                key={service.slug}
                className="group relative flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 shadow-sm hover:border-primary-500/40 hover:shadow-xl hover:shadow-primary-600/[0.06] transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center rounded-md bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-1 text-[11px] font-bold text-primary-700 dark:text-primary-300">
                    {service.category}
                  </span>
                  <span className="rounded-full border border-zinc-200 dark:border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                    {service.badge}
                  </span>
                </div>

                <Link href={`/services/${service.slug}`} className="block space-y-2 mb-4">
                  <h2 className="text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                    {service.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                    {service.summary}
                  </p>
                </Link>

                {/* Market Pricing Box */}
                <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] px-4 py-3 mb-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-zinc-950 dark:text-white">
                        {service.priceInr}
                      </span>
                      <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        ({service.priceUsd})
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {service.billingCycle}
                  </p>
                </div>

                {/* Top Deliverables */}
                <div className="space-y-2 mb-6 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Key Deliverables
                  </p>
                  <ul className="space-y-1.5">
                    {service.deliverables.slice(0, 3).map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 pb-4 mb-4 border-b border-zinc-200/80 dark:border-white/10">
                  <Clock className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                  <span>{service.deliverySla}</span>
                </div>

                {/* Card Actions */}
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href={`/services/${service.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-3 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>View Scope</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openRequestSheet(service.slug)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-3 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span>Request Service</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Compliance & Engagement Standards */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                Transparent Standards & Policy-First Delivery
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-zinc-950 dark:text-white">
                100% Account Ownership. Zero Blackhat Promises.
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Every service engagement keeps your Business Manager, Meta Pixels, Server CAPI tokens, and first-party domains strictly inside your legal control. We never promise guaranteed platform approvals or fake review evasion—instead we engineer compliant copy, resilient server-side signal matching, and measurable contribution margins.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <button
                type="button"
                onClick={() => openRequestSheet(SERVICE_OFFERINGS[0].slug)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3 text-sm font-semibold text-white transition cursor-pointer"
              >
                <span>Open Service Request Form</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/terms"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/15 px-5 py-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5 transition"
              >
                Review Service Terms & Privacy
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />

      <OfferingBottomSheetForm
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        offeringType="service"
        initialSlug={activeSlug}
        sourceLabel="Services Directory"
      />
    </div>
  );
}

