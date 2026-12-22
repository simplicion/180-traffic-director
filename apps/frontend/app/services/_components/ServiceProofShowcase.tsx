'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Cpu,
  Layers,
  Maximize2,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Workflow,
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
    title: '$345,156 Tracked Ad Revenue',
    market: 'Global E-Com · USD',
    primaryMetric: '$345,156 Revenue',
    secondaryMetric: '15.51x ROAS · $0.31 CPC · $7 CPM · $6.69 CPA',
    adSpend: '+23.72% Growth',
    caption:
      'Consistent high-return scaling maintaining $0.31 average CPC and $6.69 CPA over the 30-day optimization window.',
  },
  {
    id: 'us-conversions',
    category: 'sales',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/us-conversions-scale.jpg',
    title: '12,537 First-Deposit Conversions',
    market: 'US Market · USD',
    primaryMetric: '12,537 Conversions',
    secondaryMetric: '$90,739.28 Spend · $7.24 CPA · 9.96M Impr.',
    adSpend: '3.1M+ Reach',
    caption:
      'High-budget multi-campaign conversion scale reaching 3.1M+ users with disciplined cost-per-acquisition stability.',
  },
  {
    id: 'yoy-975',
    category: 'sales',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/yoy-975-growth.jpg',
    title: '+975% YoY Website Purchases',
    market: 'D2C Growth · USD',
    primaryMetric: '+975% YoY Surge',
    secondaryMetric: 'Year-over-Year · 16 → 172 · 210,806 Reach',
    adSpend: 'Server CAPI Scale',
    caption:
      'Comparative period-over-period audit showing structured creative testing and Server CAPI scaling conversions nearly 10x.',
  },
  {
    id: 'lead-vol-2083',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/lead-volume-2083.jpg',
    title: '2,083 Website Leads ($1.15 Avg CPL)',
    market: 'International · USD',
    primaryMetric: '2,083 Website Leads',
    secondaryMetric: '$1.15 Avg CPL · Top Adset $0.35 CPL',
    adSpend: '$2,394.15 Spend',
    caption:
      '12 synchronized lead campaigns pairing Reels & static variations with winning ad sets dropping as low as $0.35–$0.39 per lead.',
  },
  {
    id: 'india-d2c-inr',
    category: 'india',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/india-d2c-purchases.jpg',
    title: 'India D2C Purchases @ ₹39.39 CPA',
    market: 'India · INR',
    primaryMetric: '₹39.39 / Purchase',
    secondaryMetric: '18 Live Website Purchases · 7-Day Click',
    adSpend: '₹708.92 Spend',
    caption:
      'Active domestic Indian e-commerce purchase campaign converting directly from Meta Ads under ₹40 CPA.',
  },
  {
    id: 'leads-054-cpl',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/leads-054-cpl.jpg',
    title: '658 Website Leads at $0.54 CPL',
    market: 'Performance Lead Gen · USD',
    primaryMetric: '658 Website Leads',
    secondaryMetric: '$0.54 Avg CPL · $386.37 Spend · 125K Impr.',
    adSpend: '$0.37 Best Creative',
    caption:
      'Aggressive split-test winner achieving 125,440+ impressions and $0.37–$0.43 CPL across top-converting creative variations.',
  },
  {
    id: 'eu-leads-2eur',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/eu-leads-2eur.jpg',
    title: '256 European Leads at €2.00 CPL',
    market: 'Europe · EUR',
    primaryMetric: '256 Website Leads',
    secondaryMetric: '€2.00 Avg CPL · 340K Impressions',
    adSpend: '€512.81 Spend',
    caption:
      'Multi-adset European lead generation setup delivering predictable €1.84–€2.03 CPL across localized landing funnels.',
  },
  {
    id: 'eu-leads-325',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/eu-leads-325.jpg',
    title: '325 European Leads at €2.33 CPL',
    market: 'Europe · EUR',
    primaryMetric: '325 Website Leads',
    secondaryMetric: '€2.33 Avg CPL · 379K Impressions',
    adSpend: '€756.24 Spend',
    caption:
      'Sustained horizontal adset scaling across 4 EU segments keeping acquisition tightly controlled between €2.08 and €2.69.',
  },
  {
    id: 'intl-leads-480',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/intl-leads-480.jpg',
    title: '480 Website Leads at $1.78 CPL',
    market: 'International · USD',
    primaryMetric: '480 Website Leads',
    secondaryMetric: '$1.78 Avg CPL · 115K Reach',
    adSpend: '$853.29 Spend',
    caption:
      'Consistent website conversion leads split evenly across parallel test campaigns with steady sub-$2 lead efficiency.',
  },
  {
    id: 'mobile-form-leads',
    category: 'leads',
    offeringSlug: 'sales-leads',
    image: '/proofs/mobile-form-leads.jpg',
    title: 'Mobile Lead Forms ($0.05–$0.13 CPL)',
    market: 'High-Volume Forms · USD',
    primaryMetric: '407+ Form Leads',
    secondaryMetric: '$0.0503 – $0.13 Cost Per Lead · $40.03 Test',
    adSpend: 'Rapid Split Test',
    caption:
      'High-intent mobile lead-form creatives tested across rapid copy iterations (127, 108, 95, and 77 leads per ad).',
  },
  {
    id: 'india-reach-inr',
    category: 'india',
    offeringSlug: 'sales-generation-services',
    image: '/proofs/india-brand-reach.jpg',
    title: '78,556 India Brand Reach at ₹2.00 CPM',
    market: 'India D2C · INR',
    primaryMetric: '78,556 Reach',
    secondaryMetric: '₹1.80 – ₹2.00 Per 1,000 Reached',
    adSpend: '₹156.78 Spend',
    caption:
      'Ultra-efficient top-of-funnel awareness distribution feeding warm remarketing audiences for conversion campaigns.',
  },
];

const EXECUTION_PILLARS = [
  {
    step: '01 · UNIT ECONOMICS & SCALE',
    badgeClass: 'bg-primary-600/10 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300',
    body: 'Performance marketing at 180 Traffic Director Services unites policy discipline with aggressive unit economics. Backed by 4+ years across D2C, e-commerce, and B2B brands spanning 12+ industries in USD, EUR & INR—including US lead-gen accounts exceeding $90,739 spend and $345,156 tracked Meta revenue.',
  },
  {
    step: '02 · APPROVALS & RECOVERY',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    body: 'Where most campaigns stall—rejected ads, disabled ad accounts, and strict-vertical blocks—our compliance & creative engineers re-work creatives, pre-landers, and funnels across Sexual Wellness, Health Industry, Ayurvedic, Stock Market, Gambling, Black Hat World Ads, CBD, Adult Toys, Bitcoin/Crypto & Digital E-Books.',
  },
  {
    step: '03 · CAPI, BRANDING & SYSTEMS',
    badgeClass: 'bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
    body: 'Alongside paid media buying, we deploy high-converting landing pages, Hinglish AI creative workflows, Server-Side Meta CAPI + event_id deduplication, and 180 Forms WhatsApp/CRM automation—handled end-to-end from 48-hour audit to scale.',
  },
];

const AUTHORITY_CHIPS = [
  {
    title: '180 Traffic Director Services',
    subtitle: 'Rejected Ads Approved & Scaled Safely',
  },
  {
    title: 'Meta & Google Ads Manager',
    subtitle: 'CBO / ABO · Advantage+ Scaling',
  },
  {
    title: 'Server CAPI & Brand Stack',
    subtitle: '9.0+ EMQ · event_id Deduplication',
  },
  {
    title: 'Funnels, AI & WhatsApp',
    subtitle: '180 Forms & CRM Lead Automation',
  },
];

const NICHES_ROW_1 = [
  { name: 'Sexual Wellness', tag: 'AGE-GATED & COMPLIANT', accent: 'text-emerald-500' },
  { name: 'Health Industry', tag: 'CLINICS & SUPPLEMENTS', accent: 'text-emerald-500' },
  { name: 'Ayurvedic & Herbal', tag: 'AYUSH SAFE CLAIMS', accent: 'text-emerald-500' },
  { name: 'Stock Market & Trading', tag: 'LEAD GEN & WEBINARS', accent: 'text-primary-500' },
  { name: 'Gambling & Skill Gaming', tag: 'FIRST-DEPOSIT SCALE', accent: 'text-emerald-500' },
  { name: 'Black Hat World Ads', tag: 'HIGH-RISK & EDGE SHIELD', accent: 'text-primary-500' },
];

const NICHES_ROW_2 = [
  { name: 'CBD & Hemp Wellness', tag: 'RESTRICTED APPROVALS', accent: 'text-emerald-500' },
  { name: 'Adult & Sex Toys', tag: 'DISCREET INTIMATE D2C', accent: 'text-emerald-500' },
  { name: 'Bitcoin & Crypto', tag: 'WEB3 & FINTECH ADS', accent: 'text-primary-500' },
  { name: 'Digital Products & E-Books', tag: 'INSTANT CHECKOUT ROAS', accent: 'text-primary-500' },
  { name: 'E-Commerce & D2C', tag: '15.51X ROAS CATALOGS', accent: 'text-primary-500' },
  { name: 'Real Estate & B2B', tag: 'HIGH-TICKET PIPELINES', accent: 'text-primary-500' },
];

const WORKFLOW_PIPELINE = [
  { step: '01', title: 'AUDIT', detail: 'Account health, pixel & rejects', Icon: Search },
  { step: '02', title: 'APPROVE', detail: 'Policy-safe copy & appeal fixes', Icon: ShieldCheck },
  { step: '03', title: 'STRUCTURE', detail: 'CBO / ABO & audience tiers', Icon: Layers },
  { step: '04', title: 'BRAND', detail: 'Positioning & high-CTR hooks', Icon: Sparkles },
  { step: '05', title: 'AUTOMATE', detail: 'Server CAPI & 180 Forms sync', Icon: Workflow },
  { step: '06', title: 'SCALE', detail: 'Safe budget ramp & ROAS lock', Icon: TrendingUp },
];

const TESTIMONIALS_ROW_1 = [
  {
    initials: 'EC',
    avatarBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    client: 'E-Commerce Founder',
    role: 'Meta Ads Revenue Scale',
    quote:
      '180 Traffic Director Services cut our CPC down to $0.31 and pushed tracked Meta Ads revenue to $345,156 at 15.51x ROAS—completely transforming our unit economics.',
    metric: '15.51x ROAS',
    offeringSlug: 'sales-generation-services' as const,
  },
  {
    initials: 'AA',
    avatarBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    client: 'Ayurvedic Wellness Team',
    role: 'Nutra & Wellness Promotion',
    quote:
      'In strict Ayurvedic & supplement categories where reckless claims get rejected fast, 180 Traffic Director Services rebuilt our creatives and funnels for steady daily approvals.',
    metric: 'Zero BM Blocks',
    offeringSlug: 'sales-leads' as const,
  },
  {
    initials: 'B2',
    avatarBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    client: 'B2B Services Founder',
    role: 'B2B Branding & Lead Gen',
    quote:
      'From positioning and fast mobile landing pages to 180 Forms WhatsApp lead automation, their team built our entire B2B pipeline end-to-end without agency delays.',
    metric: 'CRM + WhatsApp Sync',
    offeringSlug: 'sales-leads' as const,
  },
];

const TESTIMONIALS_ROW_2 = [
  {
    initials: 'EU',
    avatarBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    client: 'European D2C Client',
    role: 'EUR Market Campaigns',
    quote:
      'Consistent €2.00 to €2.33 website leads across multiple European countries with transparent daily reporting, structured ABO-to-CBO scaling, and zero wasted spend.',
    metric: '€2.00–€2.33 CPL',
    offeringSlug: 'sales-leads' as const,
  },
  {
    initials: 'US',
    avatarBg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
    client: 'US Acquisition Partner',
    role: 'Lead Gen · $90,739 Spend',
    quote:
      '180 Traffic Director Services scaled our US conversion campaigns to 12,537 tracked actions while holding a rock-solid $7.24 average CPA across 9.96M+ impressions.',
    metric: '12,537 Conversions',
    offeringSlug: 'sales-generation-services' as const,
  },
  {
    initials: 'ID',
    avatarBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    client: 'Indian D2C Brand',
    role: 'Domestic INR Sales Scale',
    quote:
      'Once dual Browser + Server CAPI deduplication went live with Hinglish hooks, our live Indian website purchases settled at ₹39.39 CPA and scaled profitably.',
    metric: '₹39.39 / Purchase',
    offeringSlug: 'sales-generation-services' as const,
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

  const categories: Array<{ id: ProofCategory; label: string; count: number }> = [
    { id: 'all', label: 'All Proofs', count: PROOF_ITEMS.length },
    {
      id: 'sales',
      label: 'Sales & ROAS',
      count: PROOF_ITEMS.filter((i) => i.category === 'sales').length,
    },
    {
      id: 'leads',
      label: 'Lead Gen (USD/EUR)',
      count: PROOF_ITEMS.filter((i) => i.category === 'leads').length,
    },
    {
      id: 'india',
      label: 'India INR',
      count: PROOF_ITEMS.filter((i) => i.category === 'india').length,
    },
  ];

  return (
    <>
      <section className="w-full px-0 pb-8 sm:pb-10 space-y-6 sm:space-y-8">
        {/* 1. 180 TRAFFIC DIRECTOR SERVICES — Execution Pillars, Metrics & Proven Niches */}
        <div className="w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 sm:px-6 py-6 sm:py-10 shadow-sm space-y-10">
          {/* Heading */}
          <div className="text-center space-y-2">
            <p className="font-mono text-xs sm:text-sm font-semibold italic text-sky-700 dark:text-sky-400">
              @180trafficdirector · Performance Division
            </p>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white uppercase">
              180 Traffic Director Services
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto">
              Real Ads Manager execution, rejected-ad approvals, Server-Side CAPI &amp; full-funnel scaling across strict &amp; mainstream industries.
            </p>
          </div>

          {/* 3 Pillars Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {EXECUTION_PILLARS.map((pillar) => (
              <div
                key={pillar.step}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] p-6 shadow-sm space-y-3"
              >
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${pillar.badgeClass}`}
                >
                  {pillar.step}
                </span>
                <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>

          {/* 4 Authority Strip Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {AUTHORITY_CHIPS.map((chip) => (
              <div
                key={chip.title}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#141722] px-4 py-3.5 flex items-center gap-3 shadow-sm"
              >
                <span className="h-9 w-9 rounded-xl bg-primary-600/10 dark:bg-primary-500/15 flex items-center justify-center text-primary-600 dark:text-primary-400 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-zinc-950 dark:text-white truncate">
                    {chip.title}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {chip.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 3 Headline Proof Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto">
            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101420] p-6 text-center shadow-sm space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                CONVERSIONS
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-tight text-primary-600 dark:text-primary-400">
                12,537
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                First-deposit conversions on $90,739 spend
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101420] p-6 text-center shadow-sm space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                EXPERIENCE
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-700 dark:text-emerald-400">
                4+ Yrs
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                USD, EUR &amp; INR across 12+ strict niches
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101420] p-6 text-center shadow-sm space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                PEAK ROAS
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-tight text-indigo-600 dark:text-indigo-400">
                15.51x
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                $345,156 tracked revenue at $0.31 CPC
              </p>
            </div>
          </div>

          {/* Proven Across 12+ Niches */}
          <div className="space-y-5 pt-2">
            <div className="text-center space-y-1">
              <p className="text-xs sm:text-sm italic text-zinc-600 dark:text-zinc-400">
                Rejected Ads Approved &amp; Scaled Safely
              </p>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white uppercase">
                Proven Across 12+ Industries &amp; Strict Niches
              </h3>
            </div>

            <div className="space-y-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
              {/* Row 1 — Auto-scrolls Right (LTR) */}
              <div className="animate-marquee-ltr flex items-center gap-3">
                {[0, 1].map((dupIdx) => (
                  <div key={dupIdx} className="flex items-center gap-2.5 pr-2.5">
                    {NICHES_ROW_1.map((niche) => (
                      <div
                        key={`${niche.name}-${dupIdx}`}
                        className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101420] px-3.5 py-2 shadow-sm"
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${niche.accent}`} />
                        <span className="text-xs font-bold text-zinc-900 dark:text-white">
                          {niche.name}
                        </span>
                        <span className="rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-primary-700 dark:text-primary-300">
                          {niche.tag}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* Row 2 — Auto-scrolls Left (RTL) */}
              <div className="animate-marquee-rtl flex items-center gap-3">
                {[0, 1].map((dupIdx) => (
                  <div key={dupIdx} className="flex items-center gap-2.5 pr-2.5">
                    {NICHES_ROW_2.map((niche) => (
                      <div
                        key={`${niche.name}-${dupIdx}`}
                        className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101420] px-3.5 py-2 shadow-sm"
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${niche.accent}`} />
                        <span className="text-xs font-bold text-zinc-900 dark:text-white">
                          {niche.name}
                        </span>
                        <span className="rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-primary-700 dark:text-primary-300">
                          {niche.tag}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 2. WHITE-THEME CAMPAIGN PROOF ARCHIVE & 6-STEP PIPELINE */}
        <div className="relative overflow-hidden w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] text-zinc-900 dark:text-white px-3 sm:px-6 py-6 sm:py-10 shadow-sm space-y-9">
          {/* Header */}
          <div className="relative text-center space-y-3 max-w-3xl mx-auto">
            <p className="font-mono text-xs sm:text-sm italic text-primary-600 dark:text-primary-400">
              Live Ads Manager Snapshots · 180 Traffic Director Services
            </p>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white">
              Proof Archive<span className="text-primary-600 dark:text-primary-400">.</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Verified Meta Ads Manager screenshots across US, European, and Indian campaigns—tracking conversions, ROAS, CPL, and impression scale. Click any snapshot to inspect.
            </p>
          </div>

          {/* 6-Step Execution Strip */}
          <div className="space-y-2.5">
            <p className="text-center font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500 dark:text-zinc-400">
              How 180 Services Executes
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-white/10 overflow-hidden">
              {WORKFLOW_PIPELINE.map((item) => {
                const Icon = item.Icon;
                return (
                  <div
                    key={item.step}
                    className="relative p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="h-7 w-7 rounded-lg border border-primary-500/25 bg-primary-600/10 flex items-center justify-center text-primary-600 dark:text-primary-400">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="font-mono text-lg font-black text-zinc-200 dark:text-white/10">
                        {item.step}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-extrabold tracking-wider text-zinc-950 dark:text-white">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug mt-0.5">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter Divider & Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-zinc-200/80 dark:border-white/10">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-zinc-800 dark:text-zinc-200">
              <BarChart3 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span>Dashboard Results ({visibleProofs.length})</span>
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
                        ? 'bg-primary-600 text-white shadow-md shadow-primary-600/20'
                        : 'border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] text-zinc-700 dark:text-zinc-300 hover:border-primary-500/40'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className="font-mono text-[10px] opacity-80">
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Scrolling Proof Gallery (Continuous Marquee, pauses on hover) */}
          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)] pb-1">
            <div className="animate-marquee-rtl flex items-stretch gap-4">
              {[0, 1].map((dupIdx) => {
                const halfProofs =
                  visibleProofs.length < 4
                    ? [...visibleProofs, ...visibleProofs]
                    : visibleProofs;
                return (
                  <div key={dupIdx} className="flex items-stretch gap-4 pr-4">
                    {halfProofs.map((proof, copyIdx) => {
                      const originalIdx = copyIdx % visibleProofs.length;
                      return (
                        <article
                          key={`${proof.id}-${dupIdx}-${copyIdx}`}
                          onClick={() => setLightboxIndex(originalIdx)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setLightboxIndex(originalIdx);
                            }
                          }}
                          className="group w-[295px] sm:w-[340px] shrink-0 flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#141722] overflow-hidden shadow-sm hover:border-primary-500/50 hover:shadow-lg transition-all cursor-pointer"
                        >
                          {/* Clean Light Header Above Screenshot */}
                          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-zinc-50/80 dark:bg-[#171b28] border-b border-zinc-200/80 dark:border-white/10">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{proof.market}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                              <Maximize2 className="w-2.5 h-2.5" />
                              <span>Inspect</span>
                            </span>
                          </div>

                          {/* Unobstructed Crisp Ads Manager Screenshot */}
                          <div className="h-44 bg-zinc-50 dark:bg-[#0d1018] p-1.5 overflow-hidden border-b border-zinc-200/70 dark:border-white/10">
                            <img
                              src={proof.image}
                              alt={proof.title}
                              loading="lazy"
                              className="w-full h-full object-cover object-top rounded-lg border border-zinc-200/60 dark:border-white/10 transition-transform duration-500 group-hover:scale-[1.02]"
                            />
                          </div>

                          {/* Concise Metric Summary Below Screenshot */}
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1">
                              <h4 className="text-sm sm:text-base font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition leading-snug">
                                {proof.title}
                              </h4>
                              <p className="font-mono text-[11px] font-semibold text-primary-600 dark:text-primary-400 leading-snug">
                                {proof.secondaryMetric}
                              </p>
                            </div>

                            <div className="pt-2.5 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                {proof.adSpend}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRequestService(proof.offeringSlug);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-primary-600 hover:bg-primary-700 px-3 py-1.5 text-[11px] font-bold text-white transition cursor-pointer"
                              >
                                <span>Get Now</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. CLIENT TESTIMONIALS — 2 Opposing Auto-Scrolling Marquee Rows */}
        <div className="w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 sm:px-6 py-6 sm:py-10 shadow-sm space-y-8">
          <div className="text-center space-y-1.5">
            <p className="font-mono text-xs sm:text-sm italic text-primary-600 dark:text-primary-400">
              Testimonials
            </p>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
              &ldquo;From the Brands &amp; Teams We&apos;ve Scaled&rdquo;
            </h2>
          </div>

          <div className="space-y-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
            {/* Row 1 — Auto-scrolls Right (LTR) */}
            <div className="animate-marquee-ltr flex items-stretch gap-4">
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} className="flex items-stretch gap-4 pr-4">
                  {TESTIMONIALS_ROW_1.map((t) => (
                    <article
                      key={`${t.client}-${dupIdx}`}
                      className="w-[300px] sm:w-[350px] shrink-0 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#101420] p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${t.avatarBg}`}
                            >
                              {t.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-white truncate">
                                {t.client}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {t.role}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 shrink-0">
                            {t.metric}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-normal">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-200/70 dark:border-white/10">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          <Cpu className="w-3 h-3 text-primary-500" />
                          180 Services Client
                        </span>
                        <button
                          type="button"
                          onClick={() => onRequestService(t.offeringSlug)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
                        >
                          <span>Get Now</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </div>

            {/* Row 2 — Auto-scrolls Left (RTL) */}
            <div className="animate-marquee-rtl flex items-stretch gap-4">
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} className="flex items-stretch gap-4 pr-4">
                  {TESTIMONIALS_ROW_2.map((t) => (
                    <article
                      key={`${t.client}-${dupIdx}`}
                      className="w-[300px] sm:w-[350px] shrink-0 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#101420] p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${t.avatarBg}`}
                            >
                              {t.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-white truncate">
                                {t.client}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {t.role}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 shrink-0">
                            {t.metric}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-normal">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-zinc-200/70 dark:border-white/10">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          <Cpu className="w-3 h-3 text-primary-500" />
                          180 Services Client
                        </span>
                        <button
                          type="button"
                          onClick={() => onRequestService(t.offeringSlug)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
                        >
                          <span>Get Now</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ))}
            </div>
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
                >
                  <span>Get Now</span>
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
