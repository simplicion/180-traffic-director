'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  GraduationCap,
  PlayCircle,
  X,
} from 'lucide-react';
import { DedicatedPortalHeader } from '@/components/layout/DedicatedPortalHeader';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { COURSE_OFFERINGS } from '@/lib/offerings-catalog';
import { OfferingBottomSheetForm } from '@/components/shared/OfferingBottomSheetForm';
import { CreativeShowcaseGallery } from '@/components/shared/CreativeShowcaseGallery';
import { HeroAutoplayVideo } from '@/components/shared/HeroAutoplayVideo';
import { COURSE_PROMO_BANNERS } from '@/lib/creatives-gallery-catalog';
import { getApiBase } from '@/lib/api';

const COURSE_HERO_VIDEO_URL =
  'https://pub-f546a9b37bdd4c7d94addceab429e7f7.r2.dev/ADFIXER_BY_RAHUL_ANDROMEDA_REEL.mp4';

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
  const [redirectConfirmation, setRedirectConfirmation] = useState<{
    orderId: string;
    studentEmail?: string;
    welcomeEmailSent?: boolean;
    whatsappGroupUrl?: string;
  } | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    'Module 01': true,
    'Module 04': true,
    'Module 05': true,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tdSub = params.get('td_sub');
    const sid = params.get('session_id') || params.get('sessionId');
    if (!tdSub || !sid) return;

    const apiBase = getApiBase();
    fetch(`${apiBase}/api/public/offerings/confirm-course-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submissionId: tdSub, sessionId: sid }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (json?.success && json?.data?.paymentStatus === 'paid') {
          setRedirectConfirmation({
            orderId: json.data.orderId || sid,
            studentEmail: json.data.studentEmail,
            welcomeEmailSent: Boolean(json.data.welcomeEmailSent),
            whatsappGroupUrl: json.data.whatsappGroupUrl,
          });
          const url = new URL(window.location.href);
          url.searchParams.delete('td_sub');
          url.searchParams.delete('session_id');
          url.searchParams.delete('sessionId');
          url.searchParams.delete('status');
          window.history.replaceState({}, '', url.toString());
        }
      })
      .catch(() => {});
  }, []);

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
        {redirectConfirmation && (
          <div className="w-full px-3 sm:px-6 pt-3">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-zinc-900 dark:text-zinc-100">
                  <p className="font-bold">
                    ₹999 Course Payment Confirmed! (Order: <span className="font-mono">{redirectConfirmation.orderId}</span>)
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-300 mt-0.5">
                    {redirectConfirmation.welcomeEmailSent && redirectConfirmation.studentEmail
                      ? `Welcome email sent to ${redirectConfirmation.studentEmail}.`
                      : 'Enrollment verified in #ecmxay55mh. Message +91 6205170591 / +91 9540136589 on WhatsApp for group access.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {redirectConfirmation.whatsappGroupUrl && (
                  <a
                    href={redirectConfirmation.whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition"
                  >
                    <span>Join WhatsApp Group</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setRedirectConfirmation(null)}
                  aria-label="Dismiss payment confirmation"
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Curriculum Hub Header — Studio Portrait Reel + Rich Desktop Layout */}
        <section className="relative w-full px-3 sm:px-6 pt-3 pb-8 overflow-hidden">
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-center">
            {/* Hero Course Reel Card (Top on Mobile, Balanced Right Panel on PC) */}
            <div className="lg:col-span-5 order-first lg:order-last">
              <div className="rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-3.5 sm:p-4 shadow-xl">
                <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-4">
                  {/* True 9:16 Portrait Reel — Zero Black Pillarboxes */}
                  <div className="w-[240px] sm:w-[205px] xl:w-[230px] shrink-0 mx-auto sm:mx-0">
                    <HeroAutoplayVideo
                      src={COURSE_HERO_VIDEO_URL}
                      poster={heroCourseBanner.src}
                      title={heroCourseBanner.title}
                      aspectRatio="reel"
                      className="shadow-md ring-1 ring-black/10 dark:ring-white/10"
                    />
                  </div>

                  {/* Clean Course Pass Summary Beside Portrait Reel */}
                  <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3 py-1">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300">
                          {heroCourseBanner.badge}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <Clock className="w-3 h-3" />
                          6 Hours
                        </span>
                      </div>

                      <div>
                        <p className="text-base sm:text-lg font-black text-zinc-950 dark:text-white leading-tight">
                          {heroCourseBanner.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                          10 Modules &middot; 65 Lessons &middot; English &amp; Hindi
                        </p>
                      </div>

                      <div className="flex items-baseline gap-2 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3 py-2">
                        <span className="text-2xl font-black text-zinc-950 dark:text-white">
                          {course.priceInr}
                        </span>
                        <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                          ({course.priceUsd})
                        </span>
                        <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                          Lifetime
                        </span>
                      </div>

                      <ul className="space-y-1.5 pt-0.5">
                        {[
                          'Ad Approvals & Safe Appeals',
                          'Website Edge Cloaking Setup',
                          'Nutra, Wellness & Health Rules',
                          'Lead & Sales Server CAPI',
                        ].map((point) => (
                          <li
                            key={point}
                            className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span className="truncate">{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSheetOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-primary-600/20 transition cursor-pointer"
                    >
                      <span>Enroll Now ({course.priceInr})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Left Scannable Course Title, Pills & Actions */}
            <div className="lg:col-span-7 order-last lg:order-first space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600/10 dark:bg-primary-500/15 border border-primary-500/20 px-3 py-1 text-xs font-bold text-primary-700 dark:text-primary-300">
                  <Clock className="w-3.5 h-3.5" />
                  6 Hours · English &amp; Hindi Course
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  10 Modules &middot; Lifetime Access
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl xl:text-[46px] font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
                {course.title}
              </h1>
              <p className="text-sm sm:text-base font-medium text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                Focused 6-hour step-by-step English &amp; Hindi training covering everything needed to get ads approved, shield landing funnels at the edge, craft winning creatives, and scale Leads &amp; Sales cleanly.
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

              {/* Inline Desktop CTA Row */}
              <div className="hidden lg:flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
                >
                  <span>Enroll Now — {course.priceInr} ({course.priceUsd})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#course-syllabus"
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] hover:border-primary-500/40 px-5 py-3 text-sm font-semibold text-zinc-800 dark:text-zinc-200 transition"
                >
                  <BookOpen className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  <span>Explore 10-Module Syllabus</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Course Visual Tracks (Placed Directly Below Hero Video) */}
        <section className="w-full px-0 pb-8">
          <CreativeShowcaseGallery
            eyebrow="Included Inside The ₹999 English & Hindi Masterclass"
            heading="Core Track, Operator Blueprint & Mastery Pass"
            description="Step-by-step video walkthroughs, policy compliance checklists, edge cloaking & bot-shielding playbooks, and Server CAPI scaling systems."
            items={COURSE_PROMO_BANNERS}
            actionLabel="Enroll ₹999"
            onItemAction={() => setSheetOpen(true)}
            columns={3}
            autoScroll={true}
          />
        </section>

        {/* Full-Width Interactive 10-Module Curriculum */}
        <section id="course-syllabus" className="w-full px-3 sm:px-6 pb-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <PlayCircle className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white">
                  Interactive 10-Module Curriculum ({course.curriculum.length} Modules &middot; 6 Hours)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Click any module below to inspect the exact lessons &amp; execution playbooks taught in English &amp; Hindi
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/courses/${course.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#141722] hover:border-primary-500/40 px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                <span>Course Terms &amp; Details</span>
              </Link>
              <button
                type="button"
                onClick={() => setAllModules(!allExpanded)}
                className="rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-primary-500/40 transition cursor-pointer"
              >
                {allExpanded ? 'Collapse All' : 'Expand All 10 Modules'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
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
        </section>

        {/* Student Testimonials */}
        <section className="w-full px-0 pb-8">
          <div className="w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 sm:px-6 py-6 sm:py-10 shadow-sm space-y-8">
            <div className="text-center space-y-1.5 max-w-2xl mx-auto">
              <p className="font-mono text-xs sm:text-sm italic text-primary-600 dark:text-primary-400">
                Student Testimonials
              </p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                &ldquo;From Students Who Scaled With the Masterclass&rdquo;
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                Founders, media buyers, and engineers applying our ₹999 English &amp; Hindi playbooks across ad approvals, creatives, edge protection &amp; Server CAPI.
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
        <section className="w-full px-0">
          <div className="w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 sm:px-6 py-6 sm:py-8 space-y-4">
            <h2 className="text-xl font-extrabold text-zinc-950 dark:text-white">
              Common Questions About the ₹999 English &amp; Hindi Masterclass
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
              6 Hours &middot; 10 Modules &middot; Instant Syllabus Access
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
