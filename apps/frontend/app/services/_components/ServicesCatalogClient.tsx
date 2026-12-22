'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  FileCode2,
  Layers,
  RotateCw,
  ShieldCheck,
  Target,
  TrendingUp,
  Webhook,
} from 'lucide-react';
import { DedicatedPortalHeader } from '@/components/layout/DedicatedPortalHeader';
import {
  TeamLanyardRail,
  type LanyardMember,
} from '@/components/ui/team-lanyard-rail';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import {
  ALL_AD_PLATFORMS_CATALOG_SUMMARY,
  SERVICE_OFFERINGS,
} from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';
import {
  CreativeShowcaseGallery,
  type CreativeShowcaseFilter,
} from '@/components/shared/CreativeShowcaseGallery';
import {
  INDUSTRY_SERVICE_BANNERS,
  SERVICE_CORE_BANNERS,
  SERVICE_PROMO_BANNERS,
} from '@/lib/creatives-gallery-catalog';
import { ServiceProofShowcase } from './ServiceProofShowcase';

const BADGE_TARGET_SLUGS: Array<'sales-leads' | 'sales-generation-services'> = [
  'sales-leads',
  'sales-generation-services',
  'sales-generation-services',
  'sales-leads',
  'sales-generation-services',
];

export default function ServicesCatalogClient() {
  const { isDark, toggleTheme } = useMarketingAuth({
    redirectIfAuthenticated: false,
  });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState<string>(
    SERVICE_OFFERINGS[0].slug
  );
  const [activeBadge, setActiveBadge] = useState<number | null>(null);
  const [flippedBadge, setFlippedBadge] = useState<number | null>(null);
  const [lastInspectedIdx, setLastInspectedIdx] = useState<number>(0);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [coreDeskFilter, setCoreDeskFilter] = useState<string>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');

  const allServiceDeskCreatives = useMemo(
    () => [...SERVICE_CORE_BANNERS, ...SERVICE_PROMO_BANNERS],
    []
  );

  const visibleServiceDeskCreatives = useMemo(() => {
    if (coreDeskFilter === 'compliance') {
      return allServiceDeskCreatives.filter(
        (b) =>
          b.id.startsWith('core-01') ||
          b.id.startsWith('core-02') ||
          b.id.startsWith('core-03') ||
          b.id.startsWith('core-04') ||
          b.id.startsWith('promo-s1')
      );
    }
    if (coreDeskFilter === 'recovery') {
      return allServiceDeskCreatives.filter(
        (b) =>
          b.id.startsWith('core-05') ||
          b.id.startsWith('core-06') ||
          b.id.startsWith('promo-s2')
      );
    }
    if (coreDeskFilter === 'growth') {
      return allServiceDeskCreatives.filter(
        (b) => b.id.startsWith('core-07') || b.id.startsWith('core-08')
      );
    }
    return allServiceDeskCreatives;
  }, [allServiceDeskCreatives, coreDeskFilter]);

  const serviceDeskFilters: CreativeShowcaseFilter[] = useMemo(
    () => [
      { id: 'all', label: 'All Tracks', count: allServiceDeskCreatives.length },
      { id: 'compliance', label: 'Compliance & Shield', count: 7 },
      { id: 'recovery', label: 'Rejection & Account Fix', count: 5 },
      { id: 'growth', label: 'Leads & Sales Growth', count: 2 },
    ],
    [allServiceDeskCreatives.length]
  );

  const visibleIndustryServiceBanners = useMemo(() => {
    if (industryFilter === 'all') return INDUSTRY_SERVICE_BANNERS;
    return INDUSTRY_SERVICE_BANNERS.filter((b) => b.industry === industryFilter);
  }, [industryFilter]);

  const industryFilters: CreativeShowcaseFilter[] = useMemo(
    () => [
      { id: 'all', label: 'All 7 Industries', count: INDUSTRY_SERVICE_BANNERS.length },
      { id: 'ayurvedic', label: 'Ayurvedic', count: 2 },
      { id: 'ecommerce', label: 'E-Commerce', count: 2 },
      { id: 'beauty', label: 'Beauty', count: 2 },
      { id: 'stock', label: 'Stock & Finance', count: 2 },
      { id: 'crypto', label: 'Crypto', count: 2 },
      { id: 'gaming', label: 'Gaming', count: 2 },
      { id: 'wellness18', label: '18+ Wellness', count: 2 },
    ],
    []
  );

  const openRequestSheet = (slug: string) => {
    setActiveSlug(slug);
    setSheetOpen(true);
  };

  const toggleServiceCardFlip = (slug: string) => {
    setFlippedCards((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  const lanyardItems: LanyardMember[] = useMemo(
    () => [
      {
        id: 'svc-sales-leads',
        name: 'Sales Leads',
        role: '₹24,999 / $299/mo',
        team: 'LEAD GEN · CAPI INCLUDED',
        tone: 1,
        drop: 4,
        image: '',
        badgeIcon: (
          <Target className="w-10 h-10 text-primary-600 dark:text-primary-400" />
        ),
        bio: 'Qualified Lead, Schedule & CRM pipelines across Meta & Google Ads with 180 Forms qualification and Server CAPI included.',
        tags: ['Sales Leads', '180 Forms', 'Server CAPI'],
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet('sales-leads'),
        links: [{ label: 'Scope & Details', href: '/services/sales-leads' }],
      },
      {
        id: 'svc-sales-generation',
        name: 'Sales Generation',
        role: '₹29,999 / $359/mo',
        team: 'FULL REVENUE · ALL INCLUDED',
        tone: 2,
        drop: 16,
        image: '',
        badgeIcon: (
          <TrendingUp className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
        ),
        bio: 'All-in-one D2C revenue engine uniting Ads Manager scaling, Razorpay/Shopify Purchase CAPI, CRO funnels & compliance.',
        tags: ['D2C Scale', 'S2S Webhooks', 'CRO Funnel'],
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet('sales-generation-services'),
        links: [
          {
            label: 'Scope & Details',
            href: '/services/sales-generation-services',
          },
        ],
      },
      {
        id: 'svc-server-capi',
        name: 'Server CAPI',
        role: 'Included · EMQ 9.0+',
        team: 'TRACKING & WEBHOOKS',
        tone: 3,
        drop: 2,
        image: '',
        badgeIcon: (
          <Webhook className="w-10 h-10 text-violet-600 dark:text-violet-400" />
        ),
        bio: 'Dual Browser + Server CAPI with event_id deduplication, _td_eid persistence, CNAME subdomain & Test Event Code proof.',
        tags: ['event_id Dedup', 'S2S Purchase', 'EMQ 9.0+'],
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet('sales-generation-services'),
        links: [
          {
            label: 'See Full Stack',
            href: '/services/sales-generation-services',
          },
        ],
      },
      {
        id: 'svc-approvals-cro',
        name: 'Creatives & CRO',
        role: 'Included · Mobile Speed',
        team: 'UGC · STATICS · 180 FORMS',
        tone: 4,
        drop: 12,
        image: '',
        badgeIcon: (
          <FileCode2 className="w-9 h-9 text-amber-600 dark:text-amber-400" />
        ),
        bio: 'Hinglish UGC scripts, static ad packs & sub-1.5s mobile landing funnels wired directly to 180 Forms.',
        tags: ['UGC Scripts', 'Statics', '180 Forms'],
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet('sales-leads'),
        links: [{ label: 'Explore Scope', href: '/services/sales-leads' }],
      },
      {
        id: 'svc-rejected-ads-approval',
        name: 'Rejected Ads Fix',
        role: 'Nutra · Health · Finance',
        team: 'ALL SENSITIVE INDUSTRIES',
        tone: 5,
        drop: 6,
        image: '',
        badgeIcon: (
          <div className="flex items-center gap-1 text-pink-600 dark:text-pink-400">
            <BadgeCheck className="w-8 h-8" />
            <ShieldCheck className="w-6 h-6" />
          </div>
        ),
        bio: 'Compliant ad approvals, claim rewrites & appeals across Nutra, Health, Wellness, Skill Gaming & Stock Market Education.',
        tags: ['Nutra & Health', 'Skill Gaming', 'Stock Market'],
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet('sales-generation-services'),
        links: [
          {
            label: 'Policy Compliance Scope',
            href: '/services/sales-generation-services',
          },
        ],
      },
    ],
    []
  );

  const handleActiveChange = (index: number | null) => {
    setActiveBadge(index);
    if (index !== null) {
      setLastInspectedIdx(index);
    }
  };

  const handleFlippedChange = (index: number | null) => {
    setFlippedBadge(index);
    if (index !== null) {
      setLastInspectedIdx(index);
    }
  };

  const inspectedIdx = activeBadge ?? flippedBadge ?? lastInspectedIdx;
  const inspectedSlug = BADGE_TARGET_SLUGS[inspectedIdx] ?? 'sales-leads';
  const hasActiveRailSelection = activeBadge !== null || flippedBadge !== null;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-primary-600/12 blur-[120px]" />

      <DedicatedPortalHeader
        activeTab="services"
        isDark={isDark}
        toggleTheme={toggleTheme}
      />

      <main className="flex-1 pb-24">
        {/* Big Interactive Hanger Rail Showcase */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-10">
          <TeamLanyardRail
            items={lanyardItems}
            maxCardWidth={210}
            cardAspectRatio={1.38}
            eyebrow="180 Growth Services · Done-For-You Execution"
            heading="Sales Leads & Sales Generation Services"
            caption="All Paid Ads Management, Server-Side Meta CAPI, CRO Funnels & Compliance Audits Included"
            autoplay={false}
            active={activeBadge}
            onActiveChange={handleActiveChange}
            flipped={flippedBadge}
            onFlippedChange={handleFlippedChange}
            labels={{
              flip: 'Server-Side CAPI & Growth Execution Included',
              back: 'Click card again or press Esc to flip back',
              show: 'Select',
            }}
            className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101117]/80 backdrop-blur-xl shadow-sm"
            action={
              <div className="w-full max-w-6xl mt-3 text-left">
                <div className="flex flex-row gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 lg:grid lg:grid-cols-2 lg:gap-6 lg:overflow-visible [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden items-stretch">
                  {SERVICE_OFFERINGS.map((service, idx) => {
                    const isFlipped = Boolean(flippedCards[service.slug]);
                    const isHighlighted =
                      hasActiveRailSelection && inspectedSlug === service.slug;
                    return (
                      <div
                        key={service.slug}
                        className="group relative w-[86%] sm:w-[82%] shrink-0 snap-start lg:w-auto min-h-[415px] sm:min-h-[425px] [perspective:1400px]"
                      >
                        <div
                          onClick={() => toggleServiceCardFlip(service.slug)}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isFlipped}
                          aria-label={`${service.title} card — click to flip between overview and workflow`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleServiceCardFlip(service.slug);
                            }
                          }}
                          className="relative w-full h-full cursor-pointer [transform-style:preserve-3d] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
                          style={{
                            transform: isFlipped
                              ? 'rotateY(180deg)'
                              : 'rotateY(0deg)',
                          }}
                        >
                          {/* FRONT FACE — Concise Overview, Price & 3 Core Highlights */}
                          <article
                            className={`absolute inset-0 flex flex-col rounded-2xl sm:rounded-3xl p-5 sm:p-6 bg-white dark:bg-[#0d0f16] [backface-visibility:hidden] transition-all ${
                              isHighlighted
                                ? 'border-2 border-primary-600 ring-4 ring-primary-600/15 shadow-xl'
                                : idx === 1
                                  ? 'border-2 border-primary-600/80 dark:border-primary-500/70 shadow-lg shadow-primary-600/[0.08]'
                                  : 'border border-zinc-200/90 dark:border-white/10 shadow-md hover:border-primary-500/40'
                            }`}
                            style={{ transform: 'translateZ(1px)' }}
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="inline-flex items-center rounded-md bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 text-[11px] font-bold text-primary-700 dark:text-primary-300 truncate">
                                {service.badge}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 shrink-0">
                                <RotateCw className="w-3 h-3" />
                                Flip
                              </span>
                            </div>

                            <div className="space-y-1.5 mb-3.5">
                              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                                {service.title}
                              </h3>
                              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-snug line-clamp-2">
                                {service.summary}
                              </p>
                            </div>

                            {/* Compact Retainer Fee Pill */}
                            <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] px-4 py-2.5 mb-3.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                              <div className="flex items-baseline gap-2">
                                <span className="text-2xl font-black text-zinc-950 dark:text-white">
                                  {service.priceInr}
                                </span>
                                <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                                  ({service.priceUsd}/mo)
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                All Server CAPI Included
                              </span>
                            </div>

                            {/* Short Top Highlights */}
                            <ul className="space-y-2 mb-4 flex-1">
                              {service.deliverables.slice(0, 3).map((item) => (
                                <li
                                  key={item}
                                  className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300 leading-snug"
                                >
                                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                  <span className="line-clamp-2">{item}</span>
                                </li>
                              ))}
                            </ul>

                            {/* Side-by-Side Actions: View Details & Get Now */}
                            <div
                              className="grid grid-cols-2 gap-2.5 mt-auto pt-3 border-t border-zinc-200/80 dark:border-white/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Link
                                href={`/services/${service.slug}`}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-3 py-2.5 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap transition"
                              >
                                <Layers className="w-3.5 h-3.5 shrink-0" />
                                <span>View Details</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => openRequestSheet(service.slug)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md whitespace-nowrap transition cursor-pointer"
                              >
                                <span>Get Now</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            </div>
                          </article>

                          {/* BACK FACE — Compact 4-Step Workflow & SLA */}
                          <article
                            className={`absolute inset-0 flex flex-col rounded-2xl sm:rounded-3xl p-5 sm:p-6 bg-white dark:bg-[#0d0f16] [backface-visibility:hidden] ${
                              isHighlighted
                                ? 'border-2 border-primary-600 ring-4 ring-primary-600/15 shadow-xl'
                                : idx === 1
                                  ? 'border-2 border-primary-600/80 dark:border-primary-500/70 shadow-lg shadow-primary-600/[0.08]'
                                  : 'border border-zinc-200/90 dark:border-white/10 shadow-md'
                            }`}
                            style={{
                              transform: 'rotateY(180deg) translateZ(1px)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 truncate">
                                {service.title} &middot; Workflow
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 shrink-0">
                                <RotateCw className="w-3 h-3" />
                                Flip Front
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mb-3 flex-1">
                              {service.workflow.map((stage) => (
                                <div
                                  key={stage.step}
                                  className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-2.5 space-y-0.5"
                                >
                                  <span className="font-mono text-[10px] font-bold text-primary-600 dark:text-primary-400">
                                    STEP {stage.step}
                                  </span>
                                  <h4 className="text-xs font-bold text-zinc-950 dark:text-white line-clamp-1">
                                    {stage.title}
                                  </h4>
                                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug line-clamp-2">
                                    {stage.detail}
                                  </p>
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mb-3">
                              <Clock className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                              <span className="truncate">{service.deliverySla}</span>
                            </div>

                            <div
                              className="grid grid-cols-2 gap-2.5 mt-auto pt-3 border-t border-zinc-200/80 dark:border-white/10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Link
                                href={`/services/${service.slug}`}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-3 py-2.5 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap transition"
                              >
                                <Layers className="w-3.5 h-3.5 shrink-0" />
                                <span>View Details</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => openRequestSheet(service.slug)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-3 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md whitespace-nowrap transition cursor-pointer"
                              >
                                <span>Get Now</span>
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            </div>
                          </article>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            }
          />
        </section>

        {/* Service Solution & Industry Creatives Showcase */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12 space-y-10">
          <CreativeShowcaseGallery
            eyebrow="Service Tracks · Review, Recovery & Managed Growth"
            heading="Core Service Capabilities & Account Desks"
            description="Every creative below maps directly to our done-for-you execution—from pre-launch compliance audits and rejection troubleshooting to full Leads & D2C Sales management."
            items={visibleServiceDeskCreatives}
            filters={serviceDeskFilters}
            activeFilter={coreDeskFilter}
            onFilterChange={setCoreDeskFilter}
            actionLabel="Get Now"
            onItemAction={(item) => openRequestSheet(item.targetSlug)}
            columns={4}
          />

          <CreativeShowcaseGallery
            eyebrow="Vertical Expertise · Claims Review + Campaign Management"
            heading="Industry-Specific Ad Review & Management"
            description="Dedicated compliance frameworks and scalable campaign architectures across 7 specialized verticals—pairing Policy & Eligibility Review with Ongoing Campaign Execution."
            items={visibleIndustryServiceBanners}
            filters={industryFilters}
            activeFilter={industryFilter}
            onFilterChange={setIndustryFilter}
            actionLabel="Get Now"
            onItemAction={(item) => openRequestSheet(item.targetSlug)}
            columns={4}
          />
        </section>

        {/* Work Proofs, Verified Ads Manager Screenshots & Client Reviews */}
        <ServiceProofShowcase onRequestService={openRequestSheet} />

        {/* Bottom Inquiry Strip + Supported Stack */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  100% Client Account Ownership
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
                  Ready to Launch? Get Your Service Inquiry Submitted in 30 Seconds
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openRequestSheet(inspectedSlug)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer shrink-0"
              >
                <span>Get Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ALL_AD_PLATFORMS_CATALOG_SUMMARY.map((platform) => (
                <span
                  key={platform}
                  className="rounded-lg border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  {platform}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>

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
