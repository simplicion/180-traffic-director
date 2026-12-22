'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Globe,
  GraduationCap,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DedicatedPortalHeader } from '@/components/layout/DedicatedPortalHeader';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { COURSE_OFFERINGS } from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';

export default function CoursesCatalogClient() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    'Module 01': true,
    'Module 04': true,
    'Module 05': true,
  });

  const course = COURSE_OFFERINGS[0];

  const topicBadges = [
    'Ad Approvals',
    'Image Creatives',
    'Video Creatives',
    'Website Edge Cloaking',
    'Nutra & Sexual Wellness Rules',
    'Health Industry Compliance',
    'Lead Generation Campaigns',
    'Sales Generation Campaigns',
    'Server-Side Meta CAPI',
  ];

  const toggleModule = (modNum: string) => {
    setExpandedModules((prev) => ({ ...prev, [modNum]: !prev[modNum] }));
  };

  const setAllModules = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const m of course.curriculum) {
      next[m.moduleNumber] = expand;
    }
    setExpandedModules(next);
  };

  const allExpanded = course.curriculum.every((m) => Boolean(expandedModules[m.moduleNumber]));

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-primary-600/12 blur-[120px]" />

      <DedicatedPortalHeader activeTab="courses" isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1 pb-24">
        {/* Curriculum Hub Header */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-10 sm:pt-16">
          <div className="max-w-4xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <GraduationCap className="w-3.5 h-3.5" />
              Self-Paced English Academy &middot; {course.priceInr} ({course.priceUsd}) Lifetime
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              {course.title}
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {course.summary}
            </p>

            {/* Skill Matrix Tags */}
            <div className="flex flex-wrap gap-2 pt-1">
              {topicBadges.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive 2-Column Syllabus Explorer + Sticky Enrollment Card */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Interactive 10-Module Accordion */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <PlayCircle className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white">
                      Interactive 10-Module Curriculum ({course.curriculum.length} Modules)
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Click any module below to inspect the exact lessons &amp; execution playbooks taught
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAllModules(!allExpanded)}
                  className="rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-primary-500/40 transition cursor-pointer"
                >
                  {allExpanded ? 'Collapse All' : 'Expand All 10 Modules'}
                </button>
              </div>

              <div className="space-y-3">
                {course.curriculum.map((mod) => {
                  const isOpen = Boolean(expandedModules[mod.moduleNumber]);
                  return (
                    <div
                      key={mod.moduleNumber}
                      className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.moduleNumber)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                              {mod.moduleNumber}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              &middot; {mod.duration}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white">
                            {mod.title}
                          </h3>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-primary-600 dark:text-primary-400' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="border-t border-zinc-200/70 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722]/70 px-5 py-4 space-y-2">
                          {mod.topics.map((topic) => (
                            <div
                              key={topic}
                              className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed"
                            >
                              <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{topic}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Sticky Enrollment Pass */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="rounded-3xl border-2 border-primary-600/80 dark:border-primary-500/70 bg-white dark:bg-[#101117] p-6 shadow-xl space-y-5">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    All-Inclusive Lifetime Pass
                  </span>
                  <div className="flex items-baseline gap-2 pt-1">
                    <span className="text-4xl font-black text-zinc-950 dark:text-white">
                      {course.priceInr}
                    </span>
                    <span className="font-mono text-base font-bold text-primary-600 dark:text-primary-400">
                      ({course.priceUsd})
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {course.billingCycle} &middot; Zero monthly subscriptions
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">
                      Language
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-zinc-900 dark:text-white mt-0.5">
                      <Globe className="w-3.5 h-3.5 text-primary-500" />
                      English
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">
                      Duration
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-zinc-900 dark:text-white mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-primary-500" />
                      24+ Hours
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Included Inside Enrollment
                  </p>
                  <ul className="space-y-2">
                    {course.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer"
                  >
                    <span>Enroll Now ({course.priceInr})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <Link
                    href={`/courses/${course.slug}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:border-primary-500/40 px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Open Full Course Terms &amp; Details</span>
                  </Link>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>7-Day Fair Refund Policy &middot; Instant Syllabus Access</span>
                </div>
              </div>

              {/* Done-For-You Alternative Nudge */}
              <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2">
                <p className="text-xs font-bold text-zinc-950 dark:text-white">
                  Prefer our team to execute everything for you?
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Explore our Done-For-You <strong>Sales Leads</strong> &amp; <strong>Sales Generation Services</strong>.
                </p>
                <Link
                  href="/services"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  <span>Switch to Services</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </aside>
          </div>
        </section>

        {/* Course FAQs */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
              Common Questions About the ₹999 English Masterclass
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {course.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] p-5 space-y-2"
                >
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {faq.question}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <OfferingBottomSheetForm
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        offeringType="course"
        initialSlug={course.slug}
        sourceLabel="Courses Curriculum Hub"
      />
    </div>
  );
}
