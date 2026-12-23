'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  Send,
  ShieldCheck,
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
import { OneEightyPay } from '@/lib/pay';
import { getSelfReportedOptions, getStoredAttribution } from '@/lib/analytics';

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
  const [monthlyBudget, setMonthlyBudget] = useState(SERVICE_BUDGET_OPTIONS[1]);
  const [targetVertical, setTargetVertical] = useState(SERVICE_VERTICAL_OPTIONS[0]);
  const [experienceLevel, setExperienceLevel] = useState(COURSE_EXPERIENCE_OPTIONS[0]);
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [heardFrom, setHeardFrom] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingCourseCheckout, setPendingCourseCheckout] = useState<{
    submissionId: string;
    courseSlug: string;
    offeringTitle: string;
    studentEmail: string;
    formSlug: string;
  } | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    submissionId: string;
    formSlug: string;
    message: string;
    offeringTitle: string;
    paid?: boolean;
    orderId?: string;
    amountInr?: number;
    studentEmail?: string;
    welcomeEmailSent?: boolean;
    whatsappGroupUrl?: string;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSelectedSlug(initialSlug || offeringsList[0]?.slug || '');
      setErrorMsg(null);
      setSubmittedResult(null);
      setPendingCourseCheckout(null);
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

  const launchCourseInstantPayment = async (ctx: {
    submissionId: string;
    courseSlug: string;
    offeringTitle: string;
    studentEmail: string;
    formSlug: string;
  }) => {
    const apiBase = getApiBase();
    setErrorMsg(null);
    setCheckoutBusy(true);

    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://180trafficdirector.pro';
      const returnUrl = `${origin}/thank-you`;
      const cancelUrl = `${origin}/courses`;

      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(
            'td_course_checkout_ctx',
            JSON.stringify({
              submissionId: ctx.submissionId,
              courseSlug: ctx.courseSlug,
              offeringTitle: ctx.offeringTitle,
              studentEmail: ctx.studentEmail,
            })
          );
        } catch {
          // Ignore storage quota errors
        }
      }

      const sessionRes = await fetch(`${apiBase}/api/public/offerings/course-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: ctx.submissionId,
          courseSlug: ctx.courseSlug,
          returnUrl,
          cancelUrl,
        }),
      });

      const sessionJson = await sessionRes.json().catch(() => ({}));
      if (!sessionRes.ok || !sessionJson?.success || !sessionJson?.data) {
        throw new Error(sessionJson?.error || 'Could not initialize ₹999 instant checkout.');
      }

      const sessionData = sessionJson.data;
      const sessionId = sessionData.sessionId || sessionData.orderId || '';
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(
            'td_course_checkout_ctx',
            JSON.stringify({
              submissionId: ctx.submissionId,
              sessionId,
              courseSlug: ctx.courseSlug,
              offeringTitle: ctx.offeringTitle,
              studentEmail: ctx.studentEmail,
            })
          );
        } catch {
          // Ignore
        }
      }

      if (sessionData.alreadyPaid) {
        setPendingCourseCheckout(null);
        if (typeof window !== 'undefined') {
          onClose();
          window.location.assign(`${origin}/thank-you`);
        }
        return;
      }

      await OneEightyPay.checkout({
        sessionId,
        amount: sessionData.amount || 999,
        currency: sessionData.currency || 'INR',
        planCode: `course-${ctx.courseSlug}`,
        title: `${ctx.offeringTitle} (₹999)`,
        description: '6 Hours · English & Hindi · 10 Modules · Lifetime Access',
        returnUrl,
        cancelUrl,
        uxMode: 'popup',
        onSuccess: async (paymentResult: any) => {
          const confirmedSid = paymentResult?.sessionId || sessionId;
          try {
            const confirmRes = await fetch(`${apiBase}/api/public/offerings/confirm-course-payment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                submissionId: ctx.submissionId,
                sessionId: confirmedSid,
              }),
            });
            const confirmJson = await confirmRes.json().catch(() => ({}));
            const confirmData = confirmJson?.data || {};

            if (typeof window !== 'undefined' && typeof (window as any).fbq === 'function') {
              try {
                (window as any).fbq(
                  'track',
                  'Purchase',
                  {
                    value: 999,
                    currency: 'INR',
                    content_name: ctx.offeringTitle,
                    order_id: confirmData.orderId || confirmedSid,
                  },
                  { eventID: `purchase_${ctx.submissionId}` }
                );
              } catch {
                // Ignore optional pixel errors
              }
            }

            setPendingCourseCheckout(null);
            setSubmittedResult({
              submissionId: ctx.submissionId,
              formSlug: ctx.formSlug,
              offeringTitle: ctx.offeringTitle,
              paid: true,
              orderId: confirmData.orderId || confirmedSid,
              amountInr: Number(confirmData.amount ?? 999),
              studentEmail: ctx.studentEmail,
              welcomeEmailSent: Boolean(confirmData.welcomeEmailSent),
              whatsappGroupUrl: confirmData.whatsappGroupUrl,
              message: confirmData.welcomeEmailSent
                ? `Payment confirmed! Welcome email with course access & WhatsApp community invite has been sent to ${ctx.studentEmail}.`
                : 'Payment confirmed! Redirecting to your thank-you page...',
            });
            if (typeof window !== 'undefined') {
              try {
                window.sessionStorage.setItem(
                  'td_course_checkout_ctx',
                  JSON.stringify({
                    submissionId: ctx.submissionId,
                    sessionId: confirmedSid,
                    courseSlug: ctx.courseSlug,
                    offeringTitle: ctx.offeringTitle,
                    studentEmail: ctx.studentEmail,
                  })
                );
                window.sessionStorage.setItem(
                  'td_course_confirmed_receipt',
                  JSON.stringify({
                    status: 'paid',
                    submissionId: ctx.submissionId,
                    sessionId: confirmedSid,
                    orderId: confirmData.orderId || confirmedSid,
                    courseTitle: confirmData.courseTitle || ctx.offeringTitle,
                    amount: Number(confirmData.amount ?? 999),
                    originalAmount: Number(confirmData.originalAmount ?? 999),
                    couponCode: confirmData.couponCode,
                    currency: confirmData.currency || 'INR',
                    studentName: confirmData.studentName,
                    studentEmail: confirmData.studentEmail || ctx.studentEmail,
                    welcomeEmailSent: Boolean(confirmData.welcomeEmailSent),
                    welcomeEmailError: confirmData.welcomeEmailError,
                    alreadyPaid: Boolean(confirmData.alreadyPaid),
                    whatsappGroupUrl: confirmData.whatsappGroupUrl,
                  })
                );
              } catch {
                // Ignore
              }
              onClose();
              window.location.assign(`${origin}/thank-you`);
            }
          } catch (confirmErr: any) {
            setErrorMsg(
              confirmErr?.message ||
                'Payment was captured, but confirmation sync had a brief delay. Contact support with your submission ref.'
            );
          } finally {
            setCheckoutBusy(false);
          }
        },
        onCancel: () => {
          setPendingCourseCheckout(ctx);
          setCheckoutBusy(false);
          setErrorMsg(
            'Your registration details are saved! Complete the ₹999 payment below whenever you are ready.'
          );
        },
        onError: (payErr: Error) => {
          setPendingCourseCheckout(ctx);
          setCheckoutBusy(false);
          setErrorMsg(payErr?.message || 'Payment was not completed. Retry below anytime.');
        },
      });
    } catch (err: any) {
      setPendingCourseCheckout(ctx);
      setErrorMsg(err?.message || 'Unable to launch ₹999 instant checkout.');
    } finally {
      setCheckoutBusy(false);
    }
  };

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
    const storedAttr = getStoredAttribution();
    const composedNotes = [
      notes.trim(),
      heardFrom ? `[Heard From: ${heardFrom}]` : '',
      storedAttr.referralCode ? `[Ref: ${storedAttr.referralCode}]` : '',
      storedAttr.firstTouch?.ai_assistant ? `[AI Ref: ${storedAttr.firstTouch.ai_assistant}]` : '',
    ]
      .filter(Boolean)
      .join(' ');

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
          monthlyBudget: offeringType === 'service' ? monthlyBudget : undefined,
          targetVertical: offeringType === 'service' ? targetVertical : undefined,
          experienceLevel: offeringType === 'course' ? experienceLevel : undefined,
          goal: goal.trim() || sourceLabel || activeOffering.badge,
          notes: composedNotes,
          heardFrom: heardFrom || undefined,
          anonymousId: storedAttr.anonymousId || undefined,
          referralCode: storedAttr.referralCode || undefined,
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

      const savedSubmissionId = json.data?.submissionId || eventId.slice(0, 12);
      const savedFormSlug =
        json.data?.formSlug || (offeringType === 'course' ? 'ecmxay55mh' : 'dashw592sn');

      if (offeringType === 'course') {
        const checkoutCtx = {
          submissionId: savedSubmissionId,
          courseSlug: activeOffering.slug,
          offeringTitle: activeOffering.title,
          studentEmail: trimmedEmail,
          formSlug: savedFormSlug,
        };
        setPendingCourseCheckout(checkoutCtx);
        setSubmitting(false);
        await launchCourseInstantPayment(checkoutCtx);
        return;
      }

      setSubmittedResult({
        submissionId: savedSubmissionId,
        formSlug: savedFormSlug,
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
          className="fixed inset-0 z-[9500] flex items-end justify-center px-0 sm:px-4"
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

            {/* Compact Header — Form Name Only */}
            <div className="px-5 sm:px-7 py-3.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-4 shrink-0 bg-zinc-50/70 dark:bg-[#12141e]/80">
              <h2
                id="bottom-sheet-offering-title"
                className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-snug"
              >
                {submittedResult?.paid
                  ? 'Payment Verified & Enrolled (₹999)'
                  : submittedResult
                    ? 'Request Logged Successfully'
                    : pendingCourseCheckout
                      ? 'Complete Instant Payment (₹999)'
                      : activeOffering?.title ||
                        (offeringType === 'course'
                          ? 'Masterclass Enrollment'
                          : 'Service Inquiry')}
              </h2>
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
                <div className="py-5 text-center space-y-5 max-w-lg mx-auto">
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
                    {submittedResult.paid && (
                      <div className="flex justify-between gap-2">
                        <span>Payment Status:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          PAID · ₹{submittedResult.amountInr || 999} INR (180 Pay)
                        </span>
                      </div>
                    )}
                    {submittedResult.orderId && (
                      <div className="flex justify-between gap-2">
                        <span>Order Ref:</span>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-200 break-all">
                          {submittedResult.orderId}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span>180 Forms Endpoint:</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-200">{submittedResult.formSlug}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Submission Ref:</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-200">{submittedResult.submissionId}</span>
                    </div>
                  </div>

                  {submittedResult.paid && submittedResult.whatsappGroupUrl && (
                    <a
                      href={submittedResult.whatsappGroupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md transition"
                    >
                      <span>Join Private Student WhatsApp Group</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}

                  <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300 space-y-1.5">
                    <p className="font-bold text-zinc-900 dark:text-white">Direct Onboarding &amp; Support</p>
                    <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[11px]">
                      <a href="tel:+916205170591" className="inline-flex items-center gap-1 hover:text-primary-600">
                        <Phone className="w-3 h-3 text-emerald-500" /> +91 6205170591
                      </a>
                      <a href="tel:+919540136589" className="inline-flex items-center gap-1 hover:text-primary-600">
                        <Phone className="w-3 h-3 text-emerald-500" /> +91 9540136589
                      </a>
                      <a href="mailto:simplicion.com@gmail.com" className="inline-flex items-center gap-1 hover:text-primary-600">
                        <Mail className="w-3 h-3 text-primary-500" /> simplicion.com@gmail.com
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition cursor-pointer"
                    >
                      Done &amp; Continue Browsing
                    </button>
                  </div>
                </div>
              ) : pendingCourseCheckout ? (
                <div className="py-5 text-center space-y-5 max-w-lg mx-auto">
                  {errorMsg && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left text-xs sm:text-sm text-amber-800 dark:text-amber-300">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                  <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141620] p-5 space-y-2 text-left">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                      Step 2 of 2 · 180 Pay Instant Checkout
                    </p>
                    <h3 className="text-lg font-black text-zinc-950 dark:text-white">
                      {pendingCourseCheckout.offeringTitle}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Your form entry (<span className="font-mono">{pendingCourseCheckout.submissionId}</span>) is saved in #{pendingCourseCheckout.formSlug}. Complete your one-time ₹999 payment to receive your welcome email &amp; WhatsApp group invite.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={checkoutBusy}
                      onClick={() => launchCourseInstantPayment(pendingCourseCheckout)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
                    >
                      {checkoutBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Opening 180 Pay...</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>Pay ₹999 Now via 180 Pay</span>
                        </>
                      )}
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

                  {/* Directly render Contact Grid (form type/slug is auto-selected in payload) */}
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

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      How did you first hear about 180? (Optional)
                    </label>
                    <select
                      value={heardFrom}
                      onChange={(e) => setHeardFrom(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    >
                      <option value="">Select source...</option>
                      {getSelfReportedOptions().map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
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
                      disabled={submitting || checkoutBusy}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-600/20 transition cursor-pointer"
                    >
                      {submitting || checkoutBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>
                            {offeringType === 'course'
                              ? 'Launching ₹999 Checkout...'
                              : 'Submitting Request...'}
                          </span>
                        </>
                      ) : (
                        <>
                          {offeringType === 'course' ? (
                            <CreditCard className="w-4 h-4" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          <span>
                            {offeringType === 'course'
                              ? 'Continue to Pay ₹999'
                              : 'Submit Service Request'}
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

