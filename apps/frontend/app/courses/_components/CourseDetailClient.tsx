'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import {
  COURSE_OFFERINGS,
  type CourseOffering,
} from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';
import { CreativeShowcaseGallery } from '@/components/shared/CreativeShowcaseGallery';
import { MetaAdsWatermark } from '@/components/shared/MetaAdsWatermark';
import { COURSE_PROMO_BANNERS } from '@/lib/creatives-gallery-catalog';

interface CourseDetailClientProps {
  course: CourseOffering;
}

export default function CourseDetailClient({ course }: CourseDetailClientProps) {
  useMarketingAuth({ redirectIfAuthenticated: false });
  const [sheetOpen, setSheetOpen] = useState(false);

  const otherCourses = COURSE_OFFERINGS.filter((c) => c.slug !== course.slug);
  const heroCourseBanner = COURSE_PROMO_BANNERS[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[700px] -translate-x-1/2 rounded-full bg-primary-600/12 blur-[120px]" />

      {/* Top Back + Crisp Meta Ads Header */}
      <div className="relative z-30 w-full px-3 sm:px-6 pt-3.5 sm:pt-4 pb-2 flex items-center justify-between sm:justify-start gap-3 sm:gap-6">
        <Link
          href="/courses"
          aria-label="Back to All Courses"
          className="inline-flex items-center gap-2 rounded-full border border-zinc-200/90 dark:border-white/15 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-xl hover:border-primary-500/60 hover:text-primary-600 dark:hover:text-primary-400 px-4 py-2 text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-100 shadow-lg shadow-zinc-950/5 dark:shadow-black/30 transition shrink-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back</span>
        </Link>
        <MetaAdsWatermark />
      </div>

      <main className="flex-1 pb-28">
        {/* SECTION 1 (FIRST): Relevant Course Visual Showcase First, Then Text Content */}
        <section className="w-full px-3 sm:px-6 pt-2 pb-6">
          <div className="rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-3.5 sm:p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-3 py-1 text-[11px] sm:text-xs font-bold text-primary-700 dark:text-primary-300">
                <GraduationCap className="w-3.5 h-3.5" />
                {course.badge}
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {course.duration} &middot; {course.language}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
              <div
                onClick={() => setSheetOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSheetOpen(true);
                  }
                }}
                className="lg:col-span-8 group relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/10 bg-zinc-950 cursor-pointer"
              >
                <img
                  src={heroCourseBanner.src}
                  alt={heroCourseBanner.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end justify-between px-4 pb-3">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {course.title} &middot; {course.priceInr} ({course.priceUsd})
                  </p>
                  <span className="shrink-0 rounded-full bg-primary-600 px-3 py-1 text-[11px] font-bold text-white shadow">
                    Enroll Now
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
                {COURSE_PROMO_BANNERS.slice(1, 3).map((banner) => (
                  <div
                    key={banner.id}
                    onClick={() => setSheetOpen(true)}
                    className="relative aspect-[16/10] lg:aspect-auto lg:flex-1 rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/10 bg-zinc-950 cursor-pointer"
                  >
                    <img
                      src={banner.src}
                      alt={banner.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-black/75 px-3 py-1.5">
                      <p className="text-[10px] sm:text-xs font-bold text-white truncate">
                        {banner.title}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2 (SECOND): Course Text Content & Enrollment Box */}
        <section className="w-full px-3 sm:px-6 pt-2 pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5 rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 sm:p-7 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-zinc-200 dark:border-white/10 px-3 py-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {course.skillLevel}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
                {course.title}
              </h1>
              <p className="text-base sm:text-lg font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {course.headline}
              </p>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {course.summary}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary-500" />
                  {course.duration}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-primary-500" />
                  {course.language}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  {course.billingCycle}
                </span>
              </div>
            </div>

            <aside className="lg:col-span-5 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-5 sm:p-7 shadow-xl space-y-5">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Enrollment Fee
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                    {course.priceInr}
                  </span>
                  <span className="font-mono text-base font-bold text-primary-600 dark:text-primary-400">
                    / {course.priceUsd}
                  </span>
                </div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {course.format}
                </p>
              </div>

              <ul className="space-y-2">
                {course.deliverables.map((item) => (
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
                <span>Reserve Seat / Request Syllabus</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                Opens quick bottom sheet &middot; Pre-selected to {course.title}
              </p>
            </aside>
          </div>
        </section>

        {/* Full Syllabus */}
        <section className="w-full px-3 sm:px-6 py-4 space-y-6">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-primary-500" />
                <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
                  Detailed Curriculum & Module Breakdown
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {course.curriculum.length} Core Modules &middot; {course.duration}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {course.curriculum.map((mod) => (
                <div
                  key={mod.moduleNumber}
                  className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                      {mod.moduleNumber}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      {mod.duration}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {mod.title}
                  </h3>
                  <ul className="space-y-1.5">
                    {mod.topics.map((topic) => (
                      <li key={topic} className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        &bull; {topic}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Ideal For & Prerequisites */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-extrabold text-zinc-950 dark:text-white">
                <Users className="w-4 h-4 text-primary-500" />
                <h2>Who Should Join This Track</h2>
              </div>
              <ul className="space-y-2.5">
                {course.idealFor.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-zinc-600 dark:text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-extrabold text-zinc-950 dark:text-white">
                <FileText className="w-4 h-4 text-primary-500" />
                <h2>Prerequisites & Course Terms</h2>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Prerequisites
                </p>
                {course.prerequisites.map((pre) => (
                  <p key={pre} className="text-sm text-zinc-600 dark:text-zinc-300">
                    &bull; {pre}
                  </p>
                ))}
              </div>
              <div className="space-y-2 pt-2 border-t border-zinc-200/80 dark:border-white/10">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Enrollment & Refund Conditions
                </p>
                {course.termsAndConditions.map((term, i) => (
                  <p key={i} className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                    0{i + 1}. {term}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* Core Training Visuals */}
          <CreativeShowcaseGallery
            eyebrow="Inside The Curriculum"
            heading="Core Track & Operator Blueprint Preview"
            items={COURSE_PROMO_BANNERS}
            actionLabel="Enroll Now"
            onItemAction={() => setSheetOpen(true)}
            columns={3}
          />

          {/* FAQs */}
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
              Course FAQs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {course.faqs.map((faq) => (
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

          {/* Other Tracks or Done-For-You Link */}
          {otherCourses.length > 0 ? (
            <div className="space-y-4 pt-2">
              <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white">
                Companion Masterclass Track
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {otherCourses.map((rel) => (
                  <Link
                    key={rel.slug}
                    href={`/courses/${rel.slug}`}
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
          ) : (
            <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  Prefer Done-For-You Execution?
                </span>
                <h2 className="text-lg font-extrabold text-zinc-950 dark:text-white mt-0.5">
                  Explore Lead Generation &amp; Sales Generation
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                  Want our team to build your creatives, configure Server CAPI, and run your Lead or Sales campaigns?
                </p>
              </div>
              <Link
                href="/services"
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:border-primary-500/40 px-4 py-2.5 text-xs font-bold text-zinc-900 dark:text-white transition"
              >
                <span>View Growth Services</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-3xl">
        <div className="rounded-2xl border border-zinc-200/90 dark:border-white/15 bg-white/95 dark:bg-[#0e1017]/95 backdrop-blur-xl px-4 py-3 shadow-2xl flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
              {course.title}
            </p>
            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {course.priceInr} ({course.priceUsd}) &middot; {course.duration}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition cursor-pointer"
          >
            <span>Enroll / Enquire</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <OfferingBottomSheetForm
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        offeringType="course"
        initialSlug={course.slug}
        sourceLabel={course.title}
      />
    </div>
  );
}

