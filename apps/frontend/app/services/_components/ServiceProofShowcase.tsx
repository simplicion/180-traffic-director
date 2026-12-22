'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Globe,
  Maximize2,
  Quote,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';

type ProofCategory = 'all' | 'sales' | 'leads' | 'india';

interface CampaignProofItem {
  id: string;
  category: Exclude<ProofCategory, 'all'>;
  offeringSlug: 'sales-leads' | 'sales-generation-services';
  image: string;
  title: string;
  market: string;
  primaryMetric: string;
  secondaryMetric: string;
  adSpend: string;
  caption: string;
  featured?: boolean;
}

interface ServiceProofShowcaseProps {
  onRequestService: (slug: string) => void;
}

const PROOF_ITEMS: CampaignProofItem[] = [
  {
    id: 'roas-15x',
    category: 'sales',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/roas-15x-revenue.jpg',
    title: '15.51x ROAS & $345,156 Tracked Meta Revenue',
    market: 'Global E-Com · USD',
    primaryMetric: '$345,156 Revenue',
    secondaryMetric: '15.51x ROAS · $0.31 CPC · $6.69 CPA',
    adSpend: '$7 CPM · +23.72% Growth',
    caption:
      'Consistent high-return scaling maintaining $0.31 average CPC and $6.69 CPA over the 30-day optimization window.',
    featured: true,
  },
  {
    id: 'us-conversions',
    category: 'sales',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/us-conversions-scale.jpg',
    title: '12,537 First-Deposit Conversions at $7.24 CPA',
    market: 'United States · USD',
    primaryMetric: '12,537 Conversions',
    secondaryMetric: '$7.24 Avg CPA · 9.96M Impressions',
    adSpend: '$90,739.28 Ad Spend',
    caption:
      'High-budget multi-campaign conversion scale reaching 3.1M+ people with disciplined cost-per-acquisition stability.',
    featured: true,
  },
  {
    id: 'yoy-975',
    category: 'sales',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/yoy-975-growth.jpg',
    title: '+975.00% YoY Increase in Website Purchases',
    market: 'D2C Growth · USD',
    primaryMetric: '+975% Purchase Surge',
    secondaryMetric: '16 → 172 & 121 Purchases',
    adSpend: '210K+ Reach Window',
    caption:
      'Comparative period-over-period audit proving structured creative testing and Server CAPI optimization scaling conversions nearly 10x.',
  },
  {
    id: 'lead-vol-2083',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/lead-volume-2083.jpg',
    title: '2,083 Website Leads Across 12 Campaigns at $1.15/Lead',
    market: 'International · USD',
    primaryMetric: '2,083 Website Leads',
    secondaryMetric: '$1.15 Avg CPL · Best Adset $0.35',
    adSpend: '$2,394.15 Total Spend',
    caption:
      '12 synchronized lead campaigns pairing Reels & static variations with winning ad sets dropping as low as $0.35–$0.39 per lead.',
  },
  {
    id: 'india-d2c-inr',
    category: 'india',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/india-d2c-purchases.jpg',
    title: 'India D2C Store Purchases at ₹39.39 Per Purchase',
    market: 'India · INR',
    primaryMetric: '₹39.39 / Purchase',
    secondaryMetric: '18 Live Website Purchases (Active)',
    adSpend: '₹708.92 Spend · 7-Day Click',
    caption:
      'Active domestic Indian e-commerce purchase campaign converting directly from Meta Ads under ₹40 CPA.',
  },
  {
    id: 'leads-054-cpl',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/leads-054-cpl.jpg',
    title: '658 Website Leads at $0.54 Per Lead',
    market: 'Performance Lead Gen · USD',
    primaryMetric: '658 Website Leads',
    secondaryMetric: '$0.54 Avg CPL · $0.37 Top Creative',
    adSpend: '$386.37 Total Spend',
    caption:
      'Aggressive split-test winner achieving 100K+ impressions and $0.37–$0.43 CPL across top-converting creative variations.',
  },
  {
    id: 'eu-leads-2eur',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/eu-leads-2eur.jpg',
    title: '256 European Website Leads at €2.00 Per Lead',
    market: 'Europe · EUR',
    primaryMetric: '256 Website Leads',
    secondaryMetric: '€2.00 Avg CPL · 340K Impressions',
    adSpend: '€512.81 Total Spend',
    caption:
      'Multi-adset European lead generation setup delivering predictable €1.84–€2.03 CPL across localized landing funnels.',
  },
  {
    id: 'eu-leads-325',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/eu-leads-325.jpg',
    title: '325 European Website Leads at €2.33 Per Lead',
    market: 'Europe · EUR',
    primaryMetric: '325 Website Leads',
    secondaryMetric: '€2.33 Avg CPL · 379K Impressions',
    adSpend: '€756.24 Total Spend',
    caption:
      'Sustained horizontal adset scaling across 4 EU segments keeping acquisition tightly controlled between €2.08 and €2.69.',
  },
  {
    id: 'intl-leads-480',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/intl-leads-480.jpg',
    title: '480 Website Leads at $1.78 Per Lead',
    market: 'International · USD',
    primaryMetric: '480 Website Leads',
    secondaryMetric: '$1.78 Avg CPL · 115K Reach',
    adSpend: '$853.29 Total Spend',
    caption:
      'Consistent website conversion leads split evenly across parallel test campaigns with steady sub-$2 lead efficiency.',
  },
  {
    id: 'mobile-form-leads',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/mobile-form-leads.jpg',
    title: 'Mobile Instant-Form Sprint: $0.05 – $0.13 Per Lead',
    market: 'High-Volume Forms · USD',
    primaryMetric: '407+ Form Leads',
    secondaryMetric: '$0.0503 – $0.13 Cost Per Lead',
    adSpend: '$40.03 Combined Test',
    caption:
      'High-intent mobile lead-form creatives tested across rapid copy iterations (127, 108, 95, and 77 leads per ad).',
  },
  {
    id: 'india-reach-inr',
    category: 'india',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/india-brand-reach.jpg',
    title: '78,556 Local Brand Reach at ₹2.00 CPM',
    market: 'India D2C · INR',
    primaryMetric: '78,556 Reach',
    secondaryMetric: '₹1.80 – ₹2.00 Per 1,000 Reached',
    adSpend: '₹156.78 Ad Spend',
    caption:
      'Ultra-efficient top-of-funnel awareness distribution feeding warm remarketing audiences for conversion campaigns.',
  },
];

const CLIENT_REVIEWS = [
  {
    quote:
      'Our previous agency burned spend on random broad ad sets with zero pixel visibility. Within two weeks of wiring dual Server CAPI and fresh hooks, website purchases dropped under ₹40 CPA and scaled consistently.',
    clientLabel: 'Founder · Indian D2C E-Commerce Store',
    vertical: 'D2C Consumer Brand (INR)',
    verifiedStat: '₹39.39 Cost Per Purchase',
    offeringSlug: 'sales-generation-services' as const,
  },
  {
    quote:
      'We operate in a high-scrutiny Ayurvedic & wellness category where reckless ad claims trigger nonstop rejections. Their 48-hour audit, policy-safe landing structure, and compliance copy kept our campaigns live and converting.',
    clientLabel: 'Growth Head · Ayurvedic & Wellness Brand',
    vertical: 'Ayurveda & Nutraceuticals',
    verifiedStat: 'Zero Unresolved BM Disruptions',
    offeringSlug: 'sales-leads' as const,
  },
  {
    quote:
      'Scaling across USD and European markets used to destroy our lead cost past €5. Their structured ABO-to-CBO testing matrix locked us at €2.00–€2.33 per qualified website lead across multiple countries simultaneously.',
    clientLabel: 'Performance Lead · International Lead-Gen Account',
    vertical: 'US & EU Multi-Market Leads',
    verifiedStat: '2,083+ Leads · €2.00 EU CPL',
    offeringSlug: 'sales-leads' as const,
  },
];

export function ServiceProofShowcase({
  onRequestService,
}: ServiceProofShowcaseProps) {
  const [filter, setFilter] = useState<ProofCategory>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visibleProofs = useMemo(() => {
    if (filter === 'all') return PROOF_ITEMS;
    return PROOF_ITEMS.filter((item) => item.category === filter);
  }, [filter]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % visibleProofs.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + visibleProofs.length) % visibleProofs.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, visibleProofs.length]);

  const activeLightbox =
    lightboxIndex !== null ? visibleProofs[lightboxIndex] ?? null : null;

  const headlineStats = [
    {
      label: 'Tracked Ad Revenue',
      value: '$345,156',
      note: '15.51x ROAS · $0.31 CPC',
    },
    {
      label: 'Verified Conversions',
      value: '12,537+',
      note: '$7.24 Avg CPA on $90.7K Spend',
    },
    {
      label: 'Multi-Market Leads',
      value: '3,800+',
      note: '$0.54 – $1.78 USD · €2.00 EUR',
    },
    {
      label: 'India D2C Purchases',
      value: '₹39.39',
      note: 'Cost Per Website Purchase (Active)',
    },
  ];

  const categories: Array<{ id: ProofCategory; label: string; count: number }> = [
    { id: 'all', label: 'All Verified Proofs', count: PROOF_ITEMS.length },
    {
      id: 'sales',
      label: 'Sales, ROAS & Scale',
      count: PROOF_ITEMS.filter((i) => i.category === 'sales').length,
    },
    {
      id: 'leads',
      label: 'Lead Generation (USD / EUR)',
      count: PROOF_ITEMS.filter((i) => i.category === 'leads').length,
    },
    {
      id: 'india',
      label: 'India INR Purchases & Reach',
      count: PROOF_ITEMS.filter((i) => i.category === 'india').length,
    },
  ];

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14 space-y-12">
        {/* 1. Verified Performance Authority Ledger */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <BadgeCheck className="w-3.5 h-3.5" />
                Verified Live Ad Account Track Record &middot; USD &middot; EUR &middot; INR
              </div>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                Real Ads Manager Proofs — Backed by Numbers, Not Hype
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Every screenshot below is taken from real live Meta Ads Manager accounts across US, European, and Indian markets—spanning lead generation, e-commerce purchases, high-scrutiny verticals, and business manager recovery. Click any proof to zoom in.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3 py-2 font-semibold">
                <Globe className="w-3.5 h-3.5 text-primary-500" />
                10+ Industries Served
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3 py-2 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                4+ Years Execution
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {headlineStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-4 sm:p-5 space-y-1"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {stat.label}
                </span>
                <p className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                  {stat.value}
                </p>
                <p className="font-mono text-[11px] font-semibold text-primary-600 dark:text-primary-400">
                  {stat.note}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Filterable Bento Gallery of Live Ads Manager Screenshots */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <h3 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
                Campaign Screenshot Proofs ({visibleProofs.length})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => {
                const active = filter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setFilter(cat.id);
                      setLightboxIndex(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] text-zinc-700 dark:text-zinc-300 hover:border-primary-500/40'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-zinc-100 dark:bg-white/10 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleProofs.map((proof, idx) => (
              <article
                key={proof.id}
                onClick={() => setLightboxIndex(idx)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setLightboxIndex(idx);
                  }
                }}
                className={`group flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden shadow-sm hover:border-primary-500/50 hover:shadow-xl hover:shadow-primary-600/[0.08] transition-all cursor-pointer ${
                  proof.featured && filter === 'all' ? 'md:col-span-1 lg:col-span-1' : ''
                }`}
              >
                {/* Screenshot Frame */}
                <div className="relative h-52 bg-zinc-100 dark:bg-[#090b10] overflow-hidden border-b border-zinc-200/70 dark:border-white/10">
                  <img
                    src={proof.image}
                    alt={proof.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/20 to-transparent pointer-events-none" />
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-2.5 py-1 text-[10px] font-bold text-white border border-white/15">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>{proof.market}</span>
                  </div>
                  <div className="absolute top-3 right-3 rounded-full bg-black/70 backdrop-blur-md p-1.5 text-white opacity-80 group-hover:opacity-100 transition">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-white">
                    <span className="font-mono text-xs font-extrabold tracking-tight bg-primary-600 px-2.5 py-0.5 rounded-md shadow-sm">
                      {proof.primaryMetric}
                    </span>
                    <span className="font-mono text-[10px] font-semibold bg-black/70 px-2 py-0.5 rounded-md">
                      {proof.adSpend}
                    </span>
                  </div>
                </div>

                {/* Proof Summary */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {proof.secondaryMetric}
                    </p>
                    <h4 className="text-base font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition leading-snug">
                      {proof.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {proof.caption}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between text-xs font-semibold">
                    <span className="text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition">
                      Click to inspect screenshot
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestService(proof.offeringSlug);
                      }}
                      className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
                    >
                      <span>Scale Like This</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* 3. Client Outcomes & Authority Pillars */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                <Award className="w-3.5 h-3.5" />
                Client Outcomes &amp; Authority
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white mt-0.5">
                Why Performance Brands Trust Our Execution Team
              </h3>
            </div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Verified across D2C, Wellness, US Lead-Gen &amp; European Markets
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CLIENT_REVIEWS.map((review) => (
              <div
                key={review.clientLabel}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between space-y-5 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Quote className="w-5 h-5 text-primary-600 dark:text-primary-400 opacity-80" />
                    <span className="font-mono text-[11px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-2.5 py-0.5">
                      {review.verifiedStat}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>

                <div className="pt-4 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-zinc-950 dark:text-white">
                      {review.clientLabel}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {review.vertical}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestService(review.offeringSlug)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary-600/10 hover:bg-primary-600 text-primary-700 dark:text-primary-300 hover:text-white px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer shrink-0"
                  >
                    <TrendingUp className="w-3 h-3" />
                    <span>Book</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Authority & Operational Guarantees Bar */}
          <div className="rounded-2xl border border-primary-500/25 bg-primary-600/[0.04] dark:bg-primary-500/[0.07] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-primary-500" />
                Ad Account &amp; BM Health Recovery Experience
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Policy-Safe Creatives &amp; Appeals Workflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary-500" />
                Direct WhatsApp &amp; Weekly Margin Reporting
              </span>
            </div>
            <button
              type="button"
              onClick={() => onRequestService('sales-generation-services')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
            >
              <span>Get Service Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Fullscreen Lightbox Modal for Raw Ads Manager Proof Inspection */}
      {activeLightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-5xl rounded-3xl border border-white/15 bg-[#0d0f16] text-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
              <div className="min-w-0">
                <span className="font-mono text-[11px] font-bold text-emerald-400">
                  {activeLightbox.market} &middot; {activeLightbox.secondaryMetric}
                </span>
                <h4 className="text-base sm:text-lg font-extrabold truncate">
                  {activeLightbox.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close proof lightbox"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-black/60 flex items-center justify-center p-3 sm:p-6 max-h-[70vh] overflow-auto">
              <img
                src={activeLightbox.image}
                alt={activeLightbox.title}
                className="max-h-[64vh] w-auto rounded-xl border border-white/10 object-contain"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 border-t border-white/10 bg-[#10131c]">
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-2xl">
                {activeLightbox.caption}
              </p>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null
                        ? 0
                        : (prev - 1 + visibleProofs.length) % visibleProofs.length
                    )
                  }
                  className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 transition cursor-pointer"
                  aria-label="Previous proof"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % visibleProofs.length
                    )
                  }
                  className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 transition cursor-pointer"
                  aria-label="Next proof"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetSlug = activeLightbox.offeringSlug;
                    setLightboxIndex(null);
                    onRequestService(targetSlug);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
                >
                  <span>Get Service Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
