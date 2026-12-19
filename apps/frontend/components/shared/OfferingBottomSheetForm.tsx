'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  AlertCircle,
} from 'lucide-react';
import CustomSelect from '@/components/ui/CustomSelect';
import CountryPhoneInput from '@/components/ui/CountryPhoneInput';
import {
  COURSE_OFFERINGS,
  SERVICE_OFFERINGS,
  type CourseOffering,
  type OfferingType,
  type ServiceOffering,
} from '@/lib/offerings-catalog';
import { getApiBase } from '@/lib/api';

export interface OfferingBottomSheetFormProps {
  isOpen: boolean;
  onClose: () => void;
  offeringType: OfferingType;
  initialSlug?: string;
  sourceLabel?: string;
}

const SERVICE_BUDGET_OPTIONS = [
  'Exploring / Under ₹50,000 ($600/mo)',
  '₹50,000 – ₹1,50,000 ($600 – $1,800/mo)',
  '₹1,50,000 – ₹5,00,000 ($1,800 – $6,000/mo)',
  '₹5,00,000 – ₹15,00,000 ($6,000 – $18,000/mo)',
  '₹15,00,000+ ($18,000+/mo)',
  'One-Time Engineering / Audit Setup Only',
];

const SERVICE_VERTICAL_OPTIONS = [
  'D2C E-Commerce & Consumer Brands',
  'Ayurvedic, Wellness, Nutrition & Skincare',
  'SaaS, Software & B2B Services',
  'EdTech, Coaching & Digital Products',
  'Financial Education, Fintech & Advisory',
  'Permitted Skill Gaming & Web3 Utilities',
  'Clinics, Real Estate & High-Ticket Local',
  'Performance Agency / Multi-Brand Partner',
  'Other Compliant Category',
];

const COURSE_EXPERIENCE_OPTIONS = [
  'Founder / Business Owner Launching First Campaigns',
  'Beginner Marketer Learning Paid Social & CAPI',
  'Freelancer / Media Buyer Scaling Client Accounts',
  'Developer / Growth Engineer Implementing Tracking',
  'Agency Team Enrollment (Multiple Seats)',
];

function readAttributionFromUrl(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    return {
      sourcePage: `${window.location.pathname}${window.location.search}`,
      eventSourceUrl: window.location.href,
      utmSource: params.get('utm_source') || '',
      utmMedium: params.get('utm_medium') || '',
      utmCampaign: params.get('utm_campaign') || '',
      utmContent: params.get('utm_content') || '',
      utmTerm: params.get('utm_term') || '',
      fbclid: params.get('fbclid') || '',
      gclid: params.get('gclid') || '',
      ttclid: params.get('ttclid') || '',
    };
  } catch {
    return {};
  }
}

export function OfferingBottomSheetForm({
  isOpen,
  onClose,
  offeringType,
  initialSlug,
  sourceLabel,
}: OfferingBottomSheetFormProps) {
  const [mounted, setMounted] = useState(false);

  const offeringsList: Array<ServiceOffering | CourseOffering> = useMemo(
    () => (offeringType === 'course' ? COURSE_OFFERINGS : SERVICE_OFFERINGS),
    [offeringType]
  );

  const [selectedSlug, setSelectedSlug] = useState<string>(
    initialSlug || offeringsList[0]?.slug || ''
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState(SERVICE_BUDGET_OPTIONS[1]);
  const [targetVertical, setTargetVertical] = useState(SERVICE_VERTICAL_OPTIONS[0]);
  const [experienceLevel, setExperienceLevel] = useState(COURSE_EXPERIENCE_OPTIONS[0]);
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    submissionId: string;
    formSlug: string;
    message: string;
    offeringTitle: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSelectedSlug(initialSlug || offeringsList[0]?.slug || '');
      setErrorMsg(null);
      setSubmittedResult(null);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, initialSlug, offeringsList]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeOffering = useMemo(
    () => offeringsList.find((item) => item.slug === selectedSlug) || offeringsList[0],
    [offeringsList, selectedSlug]
  );

  const selectOptions = useMemo(
    () =>
      offeringsList.map((item) => ({
        value: item.slug,
        label: `${item.title} (${item.priceInr} / ${item.priceUsd})`,
        displayLabel: item.title,
      })),
    [offeringsList]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOffering) return;
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (phoneDigits.length < 7) {
      setErrorMsg('Please enter a valid mobile or WhatsApp number.');
      return;
    }
    if (!agreedToTerms) {
      setErrorMsg('Please accept the Terms & Conditions and Privacy Policy before submitting.');
      return;
    }

    const eventId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `td_evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const attribution = readAttributionFromUrl();

    setSubmitting(true);
    try {
      const apiBase = getApiBase();
      const response = await fetch(`${apiBase}/api/public/forms/inquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          formSlug:
            activeOffering.vanityFormSlug ||
            (offeringType === 'course' ? 'ecmxay55mh' : 'dashw592sn'),
          offeringType,
          selectedOffering: activeOffering.slug,
          offeringTitle: activeOffering.title,
          category: activeOffering.category,
          priceTier: `${activeOffering.priceInr} / ${activeOffering.priceUsd} (${activeOffering.billingCycle})`,
          fullName: trimmedName,
          email: trimmedEmail,
          phone: phone.trim(),
          company: company.trim(),
          websiteUrl: websiteUrl.trim(),
          monthlyBudget: offeringType === 'service' ? monthlyBudget : undefined,
          targetVertical: offeringType === 'service' ? targetVertical : undefined,
          experienceLevel: offeringType === 'course' ? experienceLevel : undefined,
          goal: goal.trim() || sourceLabel || activeOffering.badge,
          notes: notes.trim(),
          agreedToTerms,
          eventId,
          _gotcha: honeypot,
          ...attribution,
        }),
      });

      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json?.success) {
        throw new Error(json?.error || 'Could not submit inquiry. Please verify your details and retry.');
      }

      // Optional browser pixel Lead tracking with matching eventID for CAPI dedup
      if (typeof window !== 'undefined' && typeof (window as any).fbq === 'function') {
        try {
          (window as any).fbq(
            'track',
            'Lead',
            {
              content_name: activeOffering.title,
              content_category: activeOffering.category,
            },
            { eventID: json.data?.eventId || eventId }
          );
        } catch {
          // Ignore optional pixel errors
        }
      }

      setSubmittedResult({
        submissionId: json.data?.submissionId || eventId.slice(0, 12),
        formSlug:
          json.data?.formSlug || (offeringType === 'course' ? 'ecmxay55mh' : 'dashw592sn'),
        message:
          json.data?.message ||
          'Thank you! Your inquiry is logged in our team queue. Expect a reply via WhatsApp or Email shortly.',
        offeringTitle: activeOffering.title,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach server. Please email simplicion.com@gmail.com.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[99990] flex items-end justify-center px-0 sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bottom-sheet-offering-title"
        >
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-zinc-950/65 dark:bg-black/80 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />

          {/* Bottom Sheet Surface (Mobile + PC) */}
          <motion.div
            className="relative z-10 w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl border border-b-0 border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#0e1017] shadow-2xl overflow-hidden"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34, mass: 0.78 }}
          >
            {/* Visual Drag Pill */}
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="h-1.5 w-12 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            {/* Sticky Header */}
            <div className="px-5 sm:px-7 py-4 border-b border-zinc-200/80 dark:border-white/10 flex items-start justify-between gap-4 shrink-0 bg-zinc-50/70 dark:bg-[#12141e]/80">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600/10 dark:bg-primary-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300">
                    <Sparkles className="w-3 h-3" />
                    {offeringType === 'course' ? '180 Advertising Masterclass' : '180 Growth Services'}
                  </span>
                  {activeOffering && (
                    <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {activeOffering.priceInr} &middot; {activeOffering.priceUsd}
                    </span>
                  )}
                </div>
                <h2
                  id="bottom-sheet-offering-title"
                  className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white truncate"
                >
                  {submittedResult
                    ? 'Request Logged Successfully'
                    : offeringType === 'course'
                    ? 'Reserve Seat / Request Course Syllabus'
                    : 'Request Service Proposal & Onboarding'}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Powered by 180 Vanity Forms &middot; Context payload auto-attached from current page
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close inquiry sheet"
                className="p-2 rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6">
              {submittedResult ? (
                <div className="py-6 text-center space-y-5 max-w-lg mx-auto">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-zinc-950 dark:text-white">
                      {submittedResult.offeringTitle}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {submittedResult.message}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] p-4 text-left font-mono text-xs space-y-1.5 text-zinc-600 dark:text-zinc-400">
                    <div className="flex justify-between gap-2">
                      <span>180 Forms Endpoint:</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-200">{submittedResult.formSlug}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Submission Ref:</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-200">{submittedResult.submissionId}</span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition"
                    >
                      Done & Continue Browsing
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Hidden bot trap */}
                  <input
                    type="text"
                    name="_gotcha"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />

                  {errorMsg && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Centralized Dropdown pre-selected for this Service/Course */}
                  <div className="rounded-2xl border border-primary-500/25 bg-primary-600/[0.04] dark:bg-primary-500/[0.06] p-4 space-y-2">
                    <CustomSelect
                      label={offeringType === 'course' ? 'Selected Course Track *' : 'Selected Growth Service *'}
                      value={selectedSlug}
                      onChange={(val: string) => setSelectedSlug(val)}
                      options={selectOptions}
                      searchable={true}
                      required
                      activeHighlight={true}
                    />
                    {activeOffering && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 pt-1">
                        <span>Category: <strong className="text-zinc-900 dark:text-zinc-200">{activeOffering.category}</strong></span>
                        <span className="font-mono">
                          {activeOffering.priceInr} / {activeOffering.priceUsd} &middot; {activeOffering.billingCycle}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Contact Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Work / Contact Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                        WhatsApp / Mobile Number *
                      </label>
                      <CountryPhoneInput
                        value={phone}
                        onChange={(fullVal) => setPhone(fullVal)}
                        required
                        companyCountry="IN"
                        autoDetectLocation={true}
                        placeholder="98765 43210"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {offeringType === 'course' ? 'Current Role / Brand' : 'Brand / Company Name'}
                      </label>
                      <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder={offeringType === 'course' ? 'e.g. D2C Founder / Freelancer' : 'e.g. Velora Labs Pvt Ltd'}
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  </div>

                  {offeringType === 'service' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <CustomSelect
                        label="Monthly Ad Budget / Scope"
                        value={monthlyBudget}
                        onChange={(val: string) => setMonthlyBudget(val)}
                        options={SERVICE_BUDGET_OPTIONS}
                        searchable={false}
                      />
                      <CustomSelect
                        label="Business Category"
                        value={targetVertical}
                        onChange={(val: string) => setTargetVertical(val)}
                        options={SERVICE_VERTICAL_OPTIONS}
                        searchable={true}
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <CustomSelect
                        label="Experience & Seat Type"
                        value={experienceLevel}
                        onChange={(val: string) => setExperienceLevel(val)}
                        options={COURSE_EXPERIENCE_OPTIONS}
                        searchable={false}
                      />
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                          Primary Learning Goal
                        </label>
                        <input
                          type="text"
                          value={goal}
                          onChange={(e) => setGoal(e.target.value)}
                          placeholder="e.g. Scale Meta Ads + fix CAPI EMQ"
                          className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>
                  )}

                  {offeringType === 'service' && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Website / Store / Landing URL
                      </label>
                      <input
                        type="url"
                        value={websiteUrl}
                        onChange={(e) => setWebsiteUrl(e.target.value)}
                        placeholder="https://yourstore.com"
                        className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Requirements, Funnel Context or Questions
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        offeringType === 'course'
                          ? 'Share your target ad platforms, team size, or any syllabus questions...'
                          : 'Share your current CPA/ROAS challenges, ad platforms used, or desired launch timeline...'
                      }
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-y"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#12151f] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      I accept the offering’s Terms & Conditions,{' '}
                      <Link href="/terms" className="text-primary-600 dark:text-primary-400 underline" target="_blank">
                        Platform Terms
                      </Link>
                      , and{' '}
                      <Link href="/privacy" className="text-primary-600 dark:text-primary-400 underline" target="_blank">
                        Privacy Policy
                      </Link>{' '}
                      and consent to SIMPLICION PRIVATE LIMITED contacting me via Email or WhatsApp regarding this inquiry.
                    </span>
                  </label>

                  <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      DPDP 2025 Consent-Logged &middot; Zero Spam Guarantee
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Submitting Request...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>
                            {offeringType === 'course' ? 'Request Seat & Syllabus' : 'Submit Service Request'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

