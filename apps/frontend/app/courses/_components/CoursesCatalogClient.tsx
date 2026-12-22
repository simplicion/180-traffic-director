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
import { CreativeShowcaseGallery } from '@/components/shared/CreativeShowcaseGallery';
import { MetaAdsWatermark } from '@/components/shared/MetaAdsWatermark';
import { COURSE_PROMO_BANNERS } from '@/lib/creatives-gallery-catalog';

const STUDENT_TESTIMONIALS_ROW_1 = [
  {
    initials: 'AM',
    avatarBg: 'bg-primary-600/10 text-primary-700 dark:text-primary-300',
    student: 'Arjun M.',
    track: 'D2C Founder · Sales Generation Track',
    quote:
      'For ₹999 this covered things agency courses charge ₹25K for—the Server CAPI deduplication module alone fixed our dropped UPI purchases and stabilized our 4.2x ROAS scale.',
    outcome: 'Server CAPI Fixed',
  },
  {
    initials: 'PS',
    avatarBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    student: 'Priya S.',
    track: 'Health & Nutra Marketer',
    quote:
      'Our wellness ads kept getting rejected for vague policy flags. After applying Module 4 claim rewrites and compliant landing structures, our new ad sets approved on the first review.',
    outcome: 'First-Try Approvals',
  },
  {
    initials: 'RK',
    avatarBg: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    student: 'Rohan K.',
    track: 'Freelance Media Buyer',
    quote:
      'The Hinglish/English 3-second hook breakdown and static creative hierarchy helped me cut a clinic client lead cost by half within 10 days of finishing the videos.',
    outcome: '2x Lower CPL',
  },
];

const STUDENT_TESTIMONIALS_ROW_2 = [
  {
    initials: 'NJ',
    avatarBg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    student: 'Nikhil J.',
    track: 'Performance Lead-Gen Buyer',
    quote:
      'Clear English walkthroughs with zero fluff. Configuring edge bot filtering stopped scrapers from cloning our winning landing pages while keeping real mobile visitors fast.',
    outcome: 'Cleaner Click Traffic',
  },
  {
    initials: 'VK',
    avatarBg: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
    student: 'Vikram K.',
    track: 'Agency Owner · Team Training',
    quote:
      'Every junior buyer on my team completed the 10 modules in one weekend. Having SOPs for ABO-to-CBO scaling, UTMs, and CAPI events saved weeks of live ad spend mistakes.',
    outcome: 'Team Onboarding SOP',
  },
  {
    initials: 'SD',
    avatarBg: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    student: 'Sneha D.',
    track: 'E-Commerce Brand Builder',
    quote:
      'Best ₹999 investment I made this year. The step-by-step creative testing matrix and pixel match quality checklist gave me full confidence running ads in-house.',
    outcome: '9.0+ EMQ Setup',
  },
];

export default function CoursesCatalogClient() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    'Module 01': true,
    'Module 04': true,
    'Module 05': true,
  });

  const course = COURSE_OFFERINGS[0];
  const heroCourseBanner = COURSE_PROMO_BANNERS[2];

  const topicHighlights = [
    { label: 'Website Cloaking', note: 'Edge Shields & Bot Filters' },
    { label: 'Ad Approvals', note: 'Compliance & Appeals' },
    { label: 'Lead Generation', note: '180 Forms & CRM' },
    { label: 'Sales Generation', note: 'D2C ROAS & Webhooks' },
    { label: 'Rejected Ads Running', note: 'Strict Niche Recovery' },
    { label: 'Sexual Wellness & Health Ads', note: 'Policy-Safe Copy & Pre-Landers' },
    { label: 'Image & Video Creatives', note: 'UGC Hooks & Metadata Clean' },
    { label: 'Server-Side Meta CAPI', note: 'EMQ 9.0+ & Dedup' },
  ];

  const compactDeliverables = [
    '65 HD English lessons across 10 practical modules (24+ hours)',
    'Website edge cloaking, bot shielding & Cloudflare CNAME setup',
    'Rejected ads recovery + Sexual Wellness, Health & Nutra rules',
    '50+ tested Image/Video hooks, UGC scripts & Metadata SOPs',
    'Lead & Sales campaign templates + Server CAPI EMQ 9.0+ QA',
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

      <main className="flex-1 pb-28">
        {/* Curriculum Hub Header — Image at Top on Mobile, Side-by-Side on Desktop */}
        <section className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-10 overflow-hidden">
          <MetaAdsWatermark className="top-2 sm:top-4" />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Hero Course Visual Preview Card (Top on Mobile, Right on Desktop) */}
            <div className="lg:col-span-5 order-first lg:order-last">
              <div className="rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-4 shadow-xl space-y-3.5">
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                    {heroCourseBanner.badge}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    24+ Hours &middot; 10 Modules &middot; English
                  </span>
                </div>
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
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-2 overflow-hidden cursor-pointer group"
                >
                  <img
                    src={heroCourseBanner.src}
                    alt={heroCourseBanner.title}
                    className="w-full h-auto rounded-xl object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 px-1">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-950 dark:text-white truncate">
                      {heroCourseBanner.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {course.billingCycle} &middot; {course.priceInr} ({course.priceUsd})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSheetOpen(true)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2.5 text-xs font-bold text-white shadow-md transition cursor-pointer"
                  >
                    <span>Enroll {course.priceInr}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Scannable Course Highlights & Title */}
            <div className="lg:col-span-7 order-last lg:order-first space-y-5">
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
                {course.title}
              </h1>
              <p className="text-sm sm:text-base font-medium text-zinc-600 dark:text-zinc-400">
                Practical English walkthroughs covering everything needed to get ads approved, protect landing funnels, and scale Leads &amp; Sales cleanly.
              </p>

              {/* Highlighted Core Skills Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {topicHighlights.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 py-2.5 shadow-2xs"
                  >
                    <p className="text-xs font-extrabold text-zinc-950 dark:text-white leading-tight">
                      {item.label}
                    </p>
                    <p className="text-[10px] font-medium text-primary-600 dark:text-primary-400 mt-0.5 truncate">
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>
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
                    {compactDeliverables.map((item) => (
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
                  Explore our Done-For-You <strong>Lead Generation</strong> &amp; <strong>Sales Generation</strong>.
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

        {/* Course Visual Tracks (3 Clean Promo Cards Only) */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-10">
          <CreativeShowcaseGallery
            eyebrow="Included Inside The ₹999 English Masterclass"
            heading="Core Track, Operator Blueprint & Mastery Pass"
            description="Step-by-step video walkthroughs, policy compliance checklists, edge cloaking & bot-shielding playbooks, and Server CAPI scaling systems."
            items={COURSE_PROMO_BANNERS}
            actionLabel="Enroll ₹999"
            onItemAction={() => setSheetOpen(true)}
            columns={3}
            autoScroll={true}
          />
        </section>

        {/* Student Testimonials */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-10">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-10 shadow-sm space-y-8">
            <div className="text-center space-y-1.5 max-w-2xl mx-auto">
              <p className="font-mono text-xs sm:text-sm italic text-primary-600 dark:text-primary-400">
                Student Testimonials
              </p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                &ldquo;From Students Who Scaled With the Masterclass&rdquo;
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                Founders, media buyers, and engineers applying our ₹999 English playbooks across ad approvals, creatives, edge protection &amp; Server CAPI.
              </p>
            </div>

            <div className="space-y-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]">
              {/* Row 1 — Auto-scrolls Right (LTR) */}
              <div className="animate-marquee-ltr flex items-stretch gap-4">
                {[0, 1].map((dupIdx) => (
                  <div key={dupIdx} className="flex items-stretch gap-4 pr-4">
                    {STUDENT_TESTIMONIALS_ROW_1.map((t) => (
                      <article
                        key={`${t.student}-${dupIdx}`}
                        className="w-[300px] sm:w-[350px] shrink-0 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#141722] p-5 shadow-sm flex flex-col justify-between gap-4"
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
                                  {t.student}
                                </p>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                  {t.track}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 shrink-0">
                              {t.outcome}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-normal">
                            &ldquo;{t.quote}&rdquo;
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-zinc-200/70 dark:border-white/10">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            <GraduationCap className="w-3.5 h-3.5 text-primary-500" />
                            Verified Student
                          </span>
                          <button
                            type="button"
                            onClick={() => setSheetOpen(true)}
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
                    {STUDENT_TESTIMONIALS_ROW_2.map((t) => (
                      <article
                        key={`${t.student}-${dupIdx}`}
                        className="w-[300px] sm:w-[350px] shrink-0 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/60 dark:bg-[#141722] p-5 shadow-sm flex flex-col justify-between gap-4"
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
                                  {t.student}
                                </p>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                  {t.track}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 shrink-0">
                              {t.outcome}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-normal">
                            &ldquo;{t.quote}&rdquo;
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-zinc-200/70 dark:border-white/10">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            <GraduationCap className="w-3.5 h-3.5 text-primary-500" />
                            Verified Student
                          </span>
                          <button
                            type="button"
                            onClick={() => setSheetOpen(true)}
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

      {/* Sticky Floating Enroll Now Pill */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl">
        <div className="rounded-2xl border border-zinc-200/90 dark:border-white/15 bg-white/95 dark:bg-[#0e1017]/95 backdrop-blur-xl px-4 py-3 shadow-2xl flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-zinc-950 dark:text-white truncate">
              {course.priceInr} ({course.priceUsd}) &middot; Lifetime Masterclass
            </p>
            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              10 Modules &middot; 65 Lessons &middot; Instant Syllabus Access
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-primary-600/25 transition cursor-pointer"
          >
            <span>Enroll Now ({course.priceInr})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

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
