'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import {
  SERVICE_OFFERINGS,
  type ServiceOffering,
} from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';
import { CreativeShowcaseGallery } from '@/components/shared/CreativeShowcaseGallery';
import { SERVICE_PROMO_BANNERS } from '@/lib/creatives-gallery-catalog';

interface ServiceDetailClientProps {
  service: ServiceOffering;
}

export default function ServiceDetailClient({ service }: ServiceDetailClientProps) {
  useMarketingAuth({ redirectIfAuthenticated: false });
  const [sheetOpen, setSheetOpen] = useState(false);

  const otherServices = SERVICE_OFFERINGS.filter((item) => item.slug !== service.slug).slice(0, 3);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[700px] -translate-x-1/2 rounded-full bg-primary-600/12 blur-[120px]" />

      <main className="flex-1 pb-24">
        {/* Top Breadcrumb + Hero */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-10">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-6">
            <Link href="/services" className="inline-flex items-center gap-1.5 font-semibold hover:text-primary-600 dark:hover:text-primary-400 transition">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Growth Services</span>
            </Link>
            <span>/</span>
            <span>{service.category}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Intro */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-3 py-1 text-xs font-bold text-primary-700 dark:text-primary-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  {service.badge}
                </span>
                <span className="rounded-full border border-zinc-200 dark:border-white/10 px-3 py-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {service.category}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
                {service.title}
              </h1>
              <p className="text-base sm:text-lg font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {service.headline}
              </p>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {service.summary}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary-500" />
                  {service.deliverySla}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  100% Client Account Ownership
                </span>
              </div>
            </div>

            {/* Right Pricing + CTA Box */}
            <aside className="lg:col-span-5 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-7 shadow-xl space-y-5">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Service Package Pricing
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                    {service.priceInr}
                  </span>
                  <span className="font-mono text-base font-bold text-primary-600 dark:text-primary-400">
                    / {service.priceUsd}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {service.billingCycle}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-3.5 text-xs text-zinc-700 dark:text-zinc-300">
                <strong className="block font-semibold text-zinc-900 dark:text-white mb-0.5">
                  Onboarding Note:
                </strong>
                {service.onboardingFeeNote}
              </div>

              <ul className="space-y-2">
                {service.whatsIncluded.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer"
              >
                <span>Request This Service</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                Opens quick bottom sheet &middot; Pre-selected to {service.title}
              </p>
            </aside>
          </div>
        </section>

        {/* Deliverables & Ideal Fit */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-5">
              <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
                Exact Deliverables You Receive
              </h2>
              <ul className="grid grid-cols-1 gap-3">
                {service.deliverables.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 rounded-xl border border-zinc-200/70 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722]/70 p-3.5 text-sm text-zinc-800 dark:text-zinc-200"
                  >
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-zinc-950 dark:text-white">
                  <Users className="w-4 h-4 text-primary-500" />
                  <h2>Who This Service Is Built For</h2>
                </div>
                <ul className="space-y-2.5">
                  {service.idealFor.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-zinc-600 dark:text-zinc-300">
                      <CheckCircle2 className="w-4 h-4 text-primary-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] dark:bg-amber-500/[0.06] p-6 space-y-3">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  <h2>Explicit Scope Boundaries & Exclusions</h2>
                </div>
                <ul className="space-y-2">
                  {service.scopeExclusions.map((item) => (
                    <li key={item} className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      &bull; {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 4-Step Workflow */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-6">
            <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
              Execution Blueprint & Timeline
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {service.workflow.map((stage) => (
                <div
                  key={stage.step}
                  className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-4 space-y-2"
                >
                  <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                    STEP {stage.step}
                  </span>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {stage.title}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {stage.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Service Track Visual Overview */}
          <CreativeShowcaseGallery
            eyebrow="Service Execution Visuals"
            heading={`${service.title} · Execution Highlights`}
            items={SERVICE_PROMO_BANNERS.filter((b) =>
              service.slug === 'sales-leads'
                ? ['promo-s1-b2', 'promo-s2-b1', 'promo-s2-b2'].includes(b.id)
                : ['promo-s1-b1', 'promo-s1-b3', 'promo-s2-b3'].includes(b.id)
            )}
            actionLabel="Get Now"
            onItemAction={() => setSheetOpen(true)}
            columns={3}
          />

          {/* Terms & Conditions Section */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-lg font-extrabold text-zinc-950 dark:text-white">
              <FileText className="w-5 h-5 text-primary-500" />
              <h2>Service Terms, Compliance & Billing Conditions</h2>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {service.termsAndConditions.map((term, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-zinc-400 mt-0.5">
                    0{i + 1}.
                  </span>
                  <span>{term}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* FAQs */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {service.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {faq.question}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Other Services */}
          <div className="space-y-4 pt-2">
            <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white">
              Explore Our Complementary Growth Service
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {otherServices.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/services/${rel.slug}`}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 hover:border-primary-500/40 transition space-y-2"
                >
                  <span className="text-[11px] font-bold text-primary-600 dark:text-primary-400">
                    {rel.category}
                  </span>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {rel.title}
                  </h3>
                  <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {rel.priceInr} / {rel.priceUsd}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Sticky Bottom Action Bar on Mobile & Desktop */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-3xl">
        <div className="rounded-2xl border border-zinc-200/90 dark:border-white/15 bg-white/95 dark:bg-[#0e1017]/95 backdrop-blur-xl px-4 py-3 shadow-2xl flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
              {service.title}
            </p>
            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {service.priceInr} ({service.priceUsd}) &middot; {service.billingCycle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition cursor-pointer"
          >
            <span>Request Service</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <OfferingBottomSheetForm
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        offeringType="service"
        initialSlug={service.slug}
        sourceLabel={service.title}
      />
    </div>
  );
}

