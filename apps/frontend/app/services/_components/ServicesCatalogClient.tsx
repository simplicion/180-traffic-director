'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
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
import { ServiceProofShowcase } from './ServiceProofShowcase';

interface RailServiceMeta {
  badgeId: string;
  offeringSlug: 'sales-leads' | 'sales-generation-services';
  title: string;
  subtitle: string;
  priceTag: string;
  summary: string;
  highlights: string[];
  sla: string;
}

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

  const openRequestSheet = (slug: string) => {
    setActiveSlug(slug);
    setSheetOpen(true);
  };

  const toggleServiceCardFlip = (slug: string) => {
    setFlippedCards((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  const railServiceMeta: RailServiceMeta[] = useMemo(
    () => [
      {
        badgeId: 'svc-sales-leads',
        offeringSlug: 'sales-leads',
        title: 'Sales Leads',
        subtitle: 'Qualified Pipeline · Server CAPI Included',
        priceTag: '₹24,999 ($299/mo)',
        summary:
          'Done-for-you Meta & Google lead-gen campaigns, multi-step 180 Forms qualification, WhatsApp/CRM routing, Hinglish hooks & Server CAPI deduplication.',
        highlights: [
          'Managed Lead, Schedule & CompleteRegistration campaigns',
          'Multi-step 180 Forms budget qualification + CRM webhooks',
          'All Server-Side Meta CAPI + EMQ 9.0+ matching included',
        ],
        sla: 'Audit in 48h · Live lead engine in 4–6 days',
      },
      {
        badgeId: 'svc-sales-generation',
        offeringSlug: 'sales-generation-services',
        title: 'Sales Generation Services',
        subtitle: 'Full-Funnel Revenue · All-Inclusive',
        priceTag: '₹29,999 ($359/mo)',
        summary:
          'Complete D2C & online sales growth engine merging Advantage+/CBO media buying, Razorpay/Shopify S2S Purchase CAPI, CRO storefronts, UGC scripts & compliance.',
        highlights: [
          'Full Meta, Instagram & Google Ads scaling architecture',
          'Razorpay / Stripe / Shopify S2S Purchase CAPI webhooks',
          'Sub-1.5s CRO landing funnel + Hinglish creative sprints',
        ],
        sla: 'Audit in 48h · Revenue stack live in 5–7 days',
      },
      {
        badgeId: 'svc-server-capi',
        offeringSlug: 'sales-generation-services',
        title: 'Server CAPI & Payment Webhooks',
        subtitle: 'Included Inside Both Plans',
        priceTag: 'Included (EMQ 9.0+)',
        summary:
          'Eliminate iOS ITP, ad-blocker & closed UPI tab blind spots with dual Browser Pixel + Meta Server CAPI (`event_id` dedup) and Test Event Code proof.',
        highlights: [
          'Cryptographic event_id browser + server deduplication',
          'Persistent first-party external_id (_td_eid), _fbp & _fbc',
          'Custom Cloudflare CNAME domain tracking + AES-256 token safety',
        ],
        sla: 'Deployed & verified inside Week 1 onboarding',
      },
      {
        badgeId: 'svc-approvals-cro',
        offeringSlug: 'sales-leads',
        title: 'Ad Approvals, Creatives & CRO Funnels',
        subtitle: 'Audit + Scripts + Funnels Included',
        priceTag: 'Included (48-Hr Audit)',
        summary:
          '48-hour Business Manager forensic audit, policy-safe claim rewrites, Hinglish UGC scripts & sub-1.5s mobile landing funnels wired to 180 Forms.',
        highlights: [
          '40-point compliance check + privacy-safe CAPI filtering',
          'Hinglish UGC video briefs, static concepts & clean EXIF assets',
          'Sub-1.5s mobile landing funnel with embedded 180 Forms',
        ],
        sla: 'Audit in 48h · Creatives & funnel in 5–8 days',
      },
    ],
    []
  );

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
        links: [
          {
            label: 'See Full Stack',
            href: '/services/sales-generation-services',
          },
        ],
      },
      {
        id: 'svc-approvals-cro',
        name: 'Approvals & CRO',
        role: 'Included · 48-Hr SLA',
        team: 'AUDIT · CREATIVES · FUNNELS',
        tone: 4,
        drop: 12,
        image: '',
        badgeIcon: (
          <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <ShieldCheck className="w-8 h-8" />
            <FileCode2 className="w-6 h-6" />
          </div>
        ),
        bio: '48-hour BM audit, policy-safe claim rewrites, Hinglish creative scripts & sub-1.5s mobile landing funnels wired to 180 Forms.',
        tags: ['48h Audit', 'UGC & Statics', '180 Forms'],
        links: [{ label: 'Explore Scope', href: '/services/sales-leads' }],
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
  const inspectedMeta = railServiceMeta[inspectedIdx] ?? railServiceMeta[0];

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
              <div className="w-full max-w-4xl mt-2 rounded-2xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#0d0f16] p-5 sm:p-6 text-left shadow-lg transition-all">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 text-[11px] font-bold text-primary-700 dark:text-primary-300">
                        {inspectedMeta.subtitle}
                      </span>
                      <span className="font-mono text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        {inspectedMeta.priceTag}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white tracking-tight">
                      {inspectedMeta.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {inspectedMeta.summary}
                    </p>

                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {inspectedMeta.highlights.map((pt) => (
                        <li
                          key={pt}
                          className="flex items-start gap-1.5 text-xs text-zinc-700 dark:text-zinc-300 rounded-xl border border-zinc-200/70 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3 py-2"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0 md:w-52 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        openRequestSheet(inspectedMeta.offeringSlug)
                      }
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer"
                    >
                      <span>Get Service Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <Link
                      href={`/services/${inspectedMeta.offeringSlug}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:border-primary-500/40 px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Full Scope &amp; SLA</span>
                    </Link>
                    <span className="inline-flex items-center justify-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <Clock className="w-3 h-3 text-primary-500" />
                      {inspectedMeta.sla}
                    </span>
                  </div>
                </div>
              </div>
            }
          />
        </section>

        {/* Big Interactive 3D Flip Service Cards Row */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                Complete Service Retainers
              </p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white mt-0.5">
                Sales Leads &amp; Sales Generation Services
              </h2>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Click any card to flip between Deliverables &amp; Execution Workflow
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {SERVICE_OFFERINGS.map((service, idx) => {
              const isFlipped = Boolean(flippedCards[service.slug]);
              return (
                <div
                  key={service.slug}
                  className="group relative min-h-[700px] sm:min-h-[670px] [perspective:1400px]"
                >
                  <div
                    onClick={() => toggleServiceCardFlip(service.slug)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isFlipped}
                    aria-label={`${service.title} card — click to flip between deliverables and execution workflow`}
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
                    {/* FRONT FACE — Service Overview, Pricing & Deliverables */}
                    <article
                      className={`absolute inset-0 flex flex-col rounded-3xl p-6 sm:p-8 bg-white dark:bg-[#101117] [backface-visibility:hidden] transition-shadow ${
                        idx === 1
                          ? 'border-2 border-primary-600/80 dark:border-primary-500/70 shadow-xl shadow-primary-600/[0.08]'
                          : 'border border-zinc-200/80 dark:border-white/10 shadow-md hover:border-primary-500/40'
                      }`}
                      style={{ transform: 'translateZ(1px)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <span className="inline-flex items-center rounded-md bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-1 text-[11px] font-bold text-primary-700 dark:text-primary-300">
                          {service.category}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full border border-zinc-200 dark:border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                            {service.badge}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
                            <RotateCw className="w-3 h-3" />
                            Flip
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 mb-5">
                        <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                          {service.title}
                        </h3>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                          {service.summary}
                        </p>
                      </div>

                      {/* Retainer Fee Block */}
                      <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] px-5 py-4 mb-5">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-3xl font-black text-zinc-950 dark:text-white">
                            {service.priceInr}
                          </span>
                          <span className="font-mono text-sm font-bold text-primary-600 dark:text-primary-400">
                            ({service.priceUsd})
                          </span>
                        </div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1">
                          {service.billingCycle}
                        </p>
                      </div>

                      {/* Included Deliverables */}
                      <div className="space-y-2 mb-5 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Included Deliverables &amp; Server Stack
                        </p>
                        <ul className="space-y-2">
                          {service.deliverables.slice(0, 5).map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300"
                            >
                              <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 pb-4 mb-4 border-b border-zinc-200/80 dark:border-white/10">
                        <Clock className="w-4 h-4 text-primary-500 shrink-0" />
                        <span>{service.deliverySla}</span>
                      </div>

                      {/* Card Actions */}
                      <div
                        className="grid grid-cols-2 gap-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/services/${service.slug}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-4 py-3 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 transition"
                        >
                          <Layers className="w-4 h-4" />
                          <span>View Full Scope</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openRequestSheet(service.slug)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-md transition cursor-pointer"
                        >
                          <span>Get Service Now</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </article>

                    {/* BACK FACE — 4-Step Execution Workflow, Ideal Fit & Terms */}
                    <article
                      className={`absolute inset-0 flex flex-col rounded-3xl p-6 sm:p-8 bg-white dark:bg-[#101117] [backface-visibility:hidden] ${
                        idx === 1
                          ? 'border-2 border-primary-600/80 dark:border-primary-500/70 shadow-xl shadow-primary-600/[0.08]'
                          : 'border border-zinc-200/80 dark:border-white/10 shadow-md'
                      }`}
                      style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                          {service.title} &middot; Execution Blueprint
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                          <RotateCw className="w-3 h-3" />
                          Flip Front
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                        {service.workflow.map((stage) => (
                          <div
                            key={stage.step}
                            className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-3.5 space-y-1"
                          >
                            <span className="font-mono text-[10px] font-bold text-primary-600 dark:text-primary-400">
                              STEP {stage.step}
                            </span>
                            <h4 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white">
                              {stage.title}
                            </h4>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                              {stage.detail}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2 mb-5 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Included Team &amp; Guarantees
                        </p>
                        <ul className="space-y-1.5">
                          {service.whatsIncluded.map((inc) => (
                            <li
                              key={inc}
                              className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300"
                            >
                              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-2">
                          {service.onboardingFeeNote}
                        </p>
                      </div>

                      <div
                        className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-200/80 dark:border-white/10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/services/${service.slug}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-4 py-3 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 transition"
                        >
                          <Layers className="w-4 h-4" />
                          <span>Full Details</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => openRequestSheet(service.slug)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-md transition cursor-pointer"
                        >
                          <span>Get Service Now</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  </div>
                </div>
              );
            })}
          </div>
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
                onClick={() => openRequestSheet(inspectedMeta.offeringSlug)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer shrink-0"
              >
                <span>Get the Service Now</span>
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
