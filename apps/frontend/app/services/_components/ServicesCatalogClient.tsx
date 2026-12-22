'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bitcoin,
  BookOpen,
  CandlestickChart,
  Check,
  Clock,
  Gamepad2,
  HeartPulse,
  Layers,
  Leaf,
  Lock,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Stethoscope,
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
import { SERVICE_PROMO_BANNERS } from '@/lib/creatives-gallery-catalog';
import { MetaAdsWatermark } from '@/components/shared/MetaAdsWatermark';
import { ServiceProofShowcase } from './ServiceProofShowcase';

interface IndustryCardMeta {
  id: string;
  name: string;
  role: string;
  team: string;
  tone: 1 | 2 | 3 | 4 | 5;
  drop: number;
  summary: string;
  tags: string[];
  targetSlug: 'sales-leads' | 'sales-generation-services';
  icon: React.ReactNode;
  smallIcon: React.ReactNode;
}

const HERO_INDUSTRIES: IndustryCardMeta[] = [
  {
    id: 'ind-sexual-wellness',
    name: 'Sexual Wellness',
    role: 'Age-Gated & Compliant',
    team: 'WELLNESS · D2C · LEADS',
    tone: 5,
    drop: 4,
    summary:
      'Policy-safe pre-landers, discreet messaging & Server CAPI purchase/lead scaling for personal wellness brands.',
    tags: ['Age-Gated', 'Pre-Landers', 'Server CAPI'],
    targetSlug: 'sales-generation-services',
    icon: <HeartPulse className="w-10 h-10 text-rose-600 dark:text-rose-400" />,
    smallIcon: <HeartPulse className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
  },
  {
    id: 'ind-health-industry',
    name: 'Health Industry',
    role: 'Clinics & Supplements',
    team: 'MEDICAL · HEALTH · CARE',
    tone: 2,
    drop: 14,
    summary:
      'Personal-attribute safe copy, clinic appointment funnels, 180 Forms qualification & HIPAA/DPDP privacy hygiene.',
    tags: ['Clinics', 'Supplements', '180 Forms'],
    targetSlug: 'sales-leads',
    icon: <Stethoscope className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />,
    smallIcon: <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: 'ind-ayurvedic',
    name: 'Ayurvedic & Herbal',
    role: 'AYUSH & Herbal D2C',
    team: 'AYURVEDIC · SAFE CLAIMS',
    tone: 2,
    drop: 6,
    summary:
      'Compliant herbal benefit framing, ASCI/AYUSH aligned landing pages & Hinglish UGC hooks driving sub-₹40 CPA purchases.',
    tags: ['Ayurvedic', 'UGC Hooks', 'D2C Scale'],
    targetSlug: 'sales-generation-services',
    icon: <Leaf className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />,
    smallIcon: <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: 'ind-stock-market',
    name: 'Stock Market',
    role: 'Trading & Advisory',
    team: 'FINANCE · WEBINARS · LEADS',
    tone: 1,
    drop: 12,
    summary:
      'High-intent webinar & financial education pipelines replacing banned ROI promises with verified 180 Forms leads.',
    tags: ['Webinars', 'Fintech Ed', 'Lead Quality'],
    targetSlug: 'sales-leads',
    icon: <CandlestickChart className="w-10 h-10 text-primary-600 dark:text-primary-400" />,
    smallIcon: <CandlestickChart className="w-4 h-4 text-primary-600 dark:text-primary-400" />,
  },
  {
    id: 'ind-gambling',
    name: 'Gambling & Gaming',
    role: 'Betting & Skill Gaming',
    team: 'DEPOSIT · APP · ELIGIBLE',
    tone: 3,
    drop: 2,
    summary:
      'First-deposit Server CAPI tracking, geo-restricted routing & multi-market conversion scaling across permitted regions.',
    tags: ['First-Deposit', 'Geo Routing', 'Server CAPI'],
    targetSlug: 'sales-generation-services',
    icon: <Gamepad2 className="w-10 h-10 text-violet-600 dark:text-violet-400" />,
    smallIcon: <Gamepad2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />,
  },
  {
    id: 'ind-blackhat-world',
    name: 'Black Hat World Ads',
    role: 'Strict & High-Risk Niches',
    team: 'EDGE SHIELD · APPROVALS',
    tone: 4,
    drop: 16,
    summary:
      'Hardened edge bot shielding, safe review-path architecture, creative rotation & strict-vertical recovery workflows.',
    tags: ['Edge Shield', 'Bot Filter', 'High-Scrutiny'],
    targetSlug: 'sales-generation-services',
    icon: <ShieldAlert className="w-10 h-10 text-amber-600 dark:text-amber-400" />,
    smallIcon: <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
  },
  {
    id: 'ind-cbd',
    name: 'CBD & Hemp',
    role: 'Botanical & Wellness',
    team: 'RESTRICTED · COMPLIANT',
    tone: 2,
    drop: 8,
    summary:
      'Eligible hemp/topical positioning, editorial pre-landers & non-flagged creative angles for restricted wellness brands.',
    tags: ['Topicals', 'Safe Angles', 'Approval Fix'],
    targetSlug: 'sales-generation-services',
    icon: <Sprout className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />,
    smallIcon: <Sprout className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
  },
  {
    id: 'ind-sex-toys',
    name: 'Adult & Sex Toys',
    role: 'Intimate Retail D2C',
    team: 'DISCREET · AGE-GATED · CAPI',
    tone: 5,
    drop: 14,
    summary:
      'Discreet adult-wellness store funnels, policy-safe static framing & server-side checkout attribution for intimate products.',
    tags: ['Discreet CRO', 'Safe Creatives', 'S2S CAPI'],
    targetSlug: 'sales-generation-services',
    icon: <Lock className="w-9 h-9 text-pink-600 dark:text-pink-400" />,
    smallIcon: <Lock className="w-4 h-4 text-pink-600 dark:text-pink-400" />,
  },
  {
    id: 'ind-bitcoin',
    name: 'Bitcoin & Crypto',
    role: 'Web3 & Exchanges',
    team: 'CRYPTO · FINTECH · ED',
    tone: 4,
    drop: 4,
    summary:
      'Platform-aligned Web3 tooling, exchange signup funnels & crypto education lead capture across compliant ad channels.',
    tags: ['Web3 Tools', 'Education', 'Global Leads'],
    targetSlug: 'sales-leads',
    icon: <Bitcoin className="w-10 h-10 text-amber-500 dark:text-amber-400" />,
    smallIcon: <Bitcoin className="w-4 h-4 text-amber-500 dark:text-amber-400" />,
  },
  {
    id: 'ind-digital-ebooks',
    name: 'Digital E-Books',
    role: 'Info Products & Guides',
    team: 'INSTANT CHECKOUT · ROAS',
    tone: 1,
    drop: 10,
    summary:
      'Instant Razorpay/Stripe checkout Purchase CAPI, UPI closed-tab recovery & direct-response creatives for e-books.',
    tags: ['E-Books', 'UPI Webhook', 'High ROAS'],
    targetSlug: 'sales-generation-services',
    icon: <BookOpen className="w-10 h-10 text-primary-600 dark:text-primary-400" />,
    smallIcon: <BookOpen className="w-4 h-4 text-primary-600 dark:text-primary-400" />,
  },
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

  const visibleServiceDeskCreatives = useMemo(() => {
    if (coreDeskFilter === 'shield') {
      return SERVICE_PROMO_BANNERS.filter((b) => b.id.startsWith('promo-s1'));
    }
    if (coreDeskFilter === 'recovery') {
      return SERVICE_PROMO_BANNERS.filter((b) => b.id.startsWith('promo-s2'));
    }
    return SERVICE_PROMO_BANNERS;
  }, [coreDeskFilter]);

  const serviceDeskFilters: CreativeShowcaseFilter[] = useMemo(
    () => [
      { id: 'all', label: 'All Desks', count: SERVICE_PROMO_BANNERS.length },
      { id: 'shield', label: 'Edge Shield & Protection', count: 3 },
      { id: 'recovery', label: 'Rejection & BM Recovery', count: 3 },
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
    () =>
      HERO_INDUSTRIES.map((ind) => ({
        id: ind.id,
        name: ind.name,
        role: ind.role,
        team: ind.team,
        tone: ind.tone,
        drop: ind.drop,
        image: '',
        badgeIcon: ind.icon,
        bio: ind.summary,
        tags: ind.tags,
        ctaLabel: 'Get Now',
        onCtaClick: () => openRequestSheet(ind.targetSlug),
        links: [
          {
            label:
              ind.targetSlug === 'sales-leads'
                ? 'Lead Gen (₹16,000)'
                : 'Sales Gen (₹21,000)',
            href: `/services/${ind.targetSlug}`,
          },
        ],
      })),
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
  const inspectedIndustry = HERO_INDUSTRIES[inspectedIdx] ?? HERO_INDUSTRIES[0];
  const inspectedSlug = inspectedIndustry.targetSlug;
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
        {/* Big Interactive Hanger Rail Showcase — All 10 Specialized Industries + 2 Service Packs */}
        <section className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 sm:pt-14 pb-10 overflow-hidden">
          <TeamLanyardRail
            items={lanyardItems}
            maxCardWidth={185}
            cardAspectRatio={1.36}
            backdrop={<MetaAdsWatermark className="top-3 sm:top-2" />}
            heading="Industries We Scale & Protect"
            caption="Sexual Wellness · Health · Ayurvedic · Stock Market · Gambling · Black Hat World · CBD · Sex Toys · Bitcoin · Digital E-Books"
            autoplay={true}
            interval={2400}
            active={activeBadge}
            onActiveChange={handleActiveChange}
            flipped={flippedBadge}
            onFlippedChange={handleFlippedChange}
            labels={{
              flip: 'Full Ad Management, Compliance, Funnels & Server CAPI Included',
              back: 'Click card again or press Esc to flip back',
              show: 'Select',
            }}
            className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101117]/80 backdrop-blur-xl shadow-sm"
            action={
              <div className="w-full min-w-0 max-w-6xl mt-3 text-left space-y-6">
                {/* 2 Auto-Scrolling Opposing Marquee Rows for All 10 Industries (Row 1 -> Right, Row 2 -> Left) */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                      All 10 Specialized Industries We Serve
                    </p>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      2 Service Packs · 50% Upfront · 50% After 15 Days
                    </span>
                  </div>

                  <div className="space-y-2.5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
                    {/* Row 1 — Auto-scrolls Right (LTR) */}
                    <div className="animate-marquee-ltr flex items-stretch gap-3">
                      {[0, 1].map((dupIdx) => (
                        <div key={dupIdx} className="flex items-stretch gap-3 pr-3">
                          {HERO_INDUSTRIES.slice(0, 5).map((ind, localIdx) => {
                            const globalIdx = localIdx;
                            const isSelected = inspectedIdx === globalIdx;
                            return (
                              <button
                                key={`${ind.id}-${dupIdx}`}
                                type="button"
                                onClick={() => {
                                  setActiveBadge(globalIdx);
                                  setFlippedBadge(null);
                                  setLastInspectedIdx(globalIdx);
                                }}
                                className={`group w-[225px] sm:w-[245px] shrink-0 text-left rounded-2xl border p-3 transition cursor-pointer flex flex-col justify-between gap-2 ${
                                  isSelected
                                    ? 'border-primary-600 bg-primary-600/[0.06] dark:bg-primary-500/[0.12] shadow-sm'
                                    : 'border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#121520] hover:border-primary-500/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="h-7 w-7 rounded-lg bg-zinc-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                                    {ind.smallIcon}
                                  </span>
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                                    {ind.role}
                                  </span>
                                </div>
                                <div>
                                  <h3 className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 leading-tight truncate">
                                    {ind.name}
                                  </h3>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-snug mt-0.5">
                                    {ind.summary}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>

                    {/* Row 2 — Auto-scrolls Left (RTL) */}
                    <div className="animate-marquee-rtl flex items-stretch gap-3">
                      {[0, 1].map((dupIdx) => (
                        <div key={dupIdx} className="flex items-stretch gap-3 pr-3">
                          {HERO_INDUSTRIES.slice(5, 10).map((ind, localIdx) => {
                            const globalIdx = 5 + localIdx;
                            const isSelected = inspectedIdx === globalIdx;
                            return (
                              <button
                                key={`${ind.id}-${dupIdx}`}
                                type="button"
                                onClick={() => {
                                  setActiveBadge(globalIdx);
                                  setFlippedBadge(null);
                                  setLastInspectedIdx(globalIdx);
                                }}
                                className={`group w-[225px] sm:w-[245px] shrink-0 text-left rounded-2xl border p-3 transition cursor-pointer flex flex-col justify-between gap-2 ${
                                  isSelected
                                    ? 'border-primary-600 bg-primary-600/[0.06] dark:bg-primary-500/[0.12] shadow-sm'
                                    : 'border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#121520] hover:border-primary-500/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="h-7 w-7 rounded-lg bg-zinc-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                                    {ind.smallIcon}
                                  </span>
                                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                                    {ind.role}
                                  </span>
                                </div>
                                <div>
                                  <h3 className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 leading-tight truncate">
                                    {ind.name}
                                  </h3>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-snug mt-0.5">
                                    {ind.summary}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Two Service Packages in One Row — Flow-height Front Face prevents button clipping */}
                <div className="flex flex-row gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 lg:grid lg:grid-cols-2 lg:gap-6 lg:overflow-visible [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden items-stretch">
                  {SERVICE_OFFERINGS.map((service, idx) => {
                    const isFlipped = Boolean(flippedCards[service.slug]);
                    const isHighlighted =
                      hasActiveRailSelection && inspectedSlug === service.slug;
                    return (
                      <div
                        key={service.slug}
                        className="group relative w-[86%] sm:w-[82%] shrink-0 snap-start lg:w-auto [perspective:1400px]"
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
                          {/* FRONT FACE — Natural Flow Height so buttons never clip */}
                          <article
                            className={`relative h-full flex flex-col rounded-2xl sm:rounded-3xl p-4 sm:p-6 bg-white dark:bg-[#0d0f16] [backface-visibility:hidden] transition-all ${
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

                            {/* Compact Package Fee Pill + 50/50 Milestone Split */}
                            <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] px-4 py-2.5 mb-3.5 space-y-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                <div className="flex items-baseline gap-2">
                                  <span className="text-2xl font-black text-zinc-950 dark:text-white">
                                    {service.priceInr}
                                  </span>
                                  <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                                    ({service.priceUsd})
                                  </span>
                                </div>
                                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                  All Server CAPI Included
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200">
                                {service.billingCycle}
                              </p>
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
                            className={`absolute inset-0 flex flex-col rounded-2xl sm:rounded-3xl p-4 sm:p-6 bg-white dark:bg-[#0d0f16] [backface-visibility:hidden] overflow-y-auto ${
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

        {/* Core Service Solution Desks Showcase (6 Promo Banners) */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
          <CreativeShowcaseGallery
            eyebrow="Service Tracks · Edge Shield, Rejection Fix & BM Recovery"
            heading="Core Service Capabilities & Account Desks"
            description="Every creative below maps directly to our done-for-you execution—from Edge Shield and Account Protection to Rejection Troubleshooting, BM Recovery, and High-Scrutiny Growth."
            items={visibleServiceDeskCreatives}
            filters={serviceDeskFilters}
            activeFilter={coreDeskFilter}
            onFilterChange={setCoreDeskFilter}
            actionLabel="Get Now"
            onItemAction={(item) => openRequestSheet(item.targetSlug)}
            columns={3}
            autoScroll={true}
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
