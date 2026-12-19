'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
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
import { COURSE_OFFERINGS } from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';

export default function CoursesCatalogClient() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState<string>(COURSE_OFFERINGS[0].slug);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(COURSE_OFFERINGS.map((c) => c.category)))],
    []
  );

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'All') return COURSE_OFFERINGS;
    return COURSE_OFFERINGS.filter((c) => c.category === selectedCategory);
  }, [selectedCategory]);

  const openCourseSheet = (slug: string) => {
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
              <GraduationCap className="w-3.5 h-3.5" />
              180 Advertising Masterclass &middot; Cohort & Self-Paced Tracks
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              Master Meta Ads, Server-Side CAPI Tracking & High-Converting Creatives.
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Practical, operator-taught advertising masterclasses built for Indian & global D2C founders, performance buyers, and growth engineers. Zero recycled theory—just proven frameworks, live Events Manager teardowns, and SOPs you can deploy the same day.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openCourseSheet(COURSE_OFFERINGS[0].slug)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
              >
                <span>Reserve Seat / Get Full Syllabus</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/services"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] px-5 py-3 text-sm font-semibold text-zinc-800 dark:text-zinc-200 hover:border-primary-500/50 transition"
              >
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                <span>Need Done-For-You? View Services</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Category Filter */}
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

        {/* Courses Grid */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCourses.map((course) => (
              <article
                key={course.slug}
                className="group flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-7 shadow-sm hover:border-primary-500/40 hover:shadow-xl hover:shadow-primary-600/[0.06] transition-all"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center rounded-md bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-1 text-[11px] font-bold text-primary-700 dark:text-primary-300">
                    {course.category}
                  </span>
                  <span className="rounded-full border border-zinc-200 dark:border-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                    {course.badge}
                  </span>
                </div>

                <Link href={`/courses/${course.slug}`} className="block space-y-2 mb-4">
                  <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                    {course.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {course.summary}
                  </p>
                </Link>

                {/* Metadata Specs Row */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] p-4 mb-5 text-xs">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Duration
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                      {course.duration}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Language
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                      {course.language}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Market Price
                    </span>
                    <span className="font-black text-base text-zinc-950 dark:text-white">
                      {course.priceInr}{' '}
                      <span className="font-mono text-xs font-semibold text-primary-600 dark:text-primary-400">
                        ({course.priceUsd})
                      </span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Format
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                      {course.billingCycle}
                    </span>
                  </div>
                </div>

                {/* Key Deliverables */}
                <div className="space-y-2 mb-6 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    What Is Included
                  </p>
                  <ul className="space-y-1.5">
                    {course.deliverables.slice(0, 4).map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-zinc-200/80 dark:border-white/10">
                  <Link
                    href={`/courses/${course.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:bg-zinc-100 dark:hover:bg-white/10 px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>View Syllabus</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => openCourseSheet(course.slug)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span>Enroll / Enquire</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* All-Access Masterclass Bundle Banner */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
          <div className="rounded-3xl border border-primary-500/25 bg-white dark:bg-[#101117] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                <Layers className="w-4 h-4" />
                Team & Agency All-Access Bundle
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-zinc-950 dark:text-white">
                Need Full-Team Access Across Both Masterclass Tracks?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Bundle both flagship masterclasses (Meta Ads Scaling + Server CAPI Lab AND Creative Hooks + Ad Policy Compliance) plus multi-seat agency SOPs. Request team seat pricing inside our quick bottom sheet.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-primary-500" />
                  36+ Hours Total Training
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  7-Day Fair Refund Policy
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openCourseSheet(COURSE_OFFERINGS[0].slug)}
              className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
            >
              <span>Request Enrollment / Team Bundle</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <MarketingFooter />

      <OfferingBottomSheetForm
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        offeringType="course"
        initialSlug={activeSlug}
        sourceLabel="Courses Directory"
      />
    </div>
  );
}

