'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { DedicatedPortalHeader } from '@/components/layout/DedicatedPortalHeader';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { getApiBase } from '@/lib/api';

const DEFAULT_WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/J25ruKeNBRWBv6gz7PGEUm';
export const COURSE_CHECKOUT_CTX_KEY = 'td_course_checkout_ctx';
export const COURSE_RECEIPT_STORAGE_KEY = 'td_course_confirmed_receipt';

interface ConfirmedEnrollmentState {
  status: 'verifying' | 'paid' | 'pending' | 'missing';
  submissionId: string;
  sessionId: string;
  orderId?: string;
  courseTitle?: string;
  amount?: number;
  originalAmount?: number;
  couponCode?: string;
  currency?: string;
  studentName?: string;
  studentEmail?: string;
  welcomeEmailSent?: boolean;
  welcomeEmailError?: string;
  alreadyPaid?: boolean;
  whatsappGroupUrl?: string;
  errorMsg?: string;
}

export default function CourseThankYouClient() {
  const { isDark, toggleTheme } = useMarketingAuth({ redirectIfAuthenticated: false });
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [state, setState] = useState<ConfirmedEnrollmentState>({
    status: 'verifying',
    submissionId: '',
    sessionId: '',
    whatsappGroupUrl: DEFAULT_WHATSAPP_GROUP_URL,
  });

  const persistReceipt = (next: ConfirmedEnrollmentState) => {
    try {
      window.sessionStorage.setItem(COURSE_RECEIPT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const verifyPayment = useCallback(async (submissionId: string, sessionId: string, attempt = 0) => {
    if (!submissionId || !sessionId) {
      // Check if we already have a confirmed receipt cached cleanly in sessionStorage (e.g. browser refresh on /thank-you)
      try {
        const cachedRaw = window.sessionStorage.getItem(COURSE_RECEIPT_STORAGE_KEY);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && parsed.status === 'paid') {
            setState(parsed);
            return;
          }
        }
      } catch {
        // Ignore parse errors
      }

      setState((prev) => ({
        ...prev,
        status: 'missing',
        submissionId,
        sessionId,
        whatsappGroupUrl: DEFAULT_WHATSAPP_GROUP_URL,
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      status: 'verifying',
      submissionId,
      sessionId,
      errorMsg: undefined,
    }));

    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/api/public/offerings/confirm-course-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId, sessionId }),
      });
      const json = await res.json().catch(() => ({}));

      if (res.ok && json?.success && json?.data?.paymentStatus === 'paid') {
        const d = json.data;
        if (typeof window !== 'undefined' && typeof (window as any).fbq === 'function') {
          try {
            (window as any).fbq(
              'track',
              'Purchase',
              {
                value: Number(d.amount ?? 999),
                currency: d.currency || 'INR',
                content_name: d.courseTitle || '180 Advertising & Growth Masterclass',
                order_id: d.orderId || sessionId,
              },
              { eventID: `purchase_${submissionId}` }
            );
          } catch {
            // Ignore optional pixel errors
          }
        }

        // Preserve previously captured welcomeEmailSent state if this was an idempotent refresh
        let priorEmailSent = false;
        try {
          const prevRaw = window.sessionStorage.getItem(COURSE_RECEIPT_STORAGE_KEY);
          if (prevRaw) {
            const prevParsed = JSON.parse(prevRaw);
            if (prevParsed?.submissionId === submissionId && prevParsed?.welcomeEmailSent) {
              priorEmailSent = true;
            }
          }
        } catch {
          // Ignore
        }

        const confirmedState: ConfirmedEnrollmentState = {
          status: 'paid',
          submissionId,
          sessionId,
          orderId: d.orderId || sessionId,
          courseTitle: d.courseTitle || '180 Advertising & Growth Masterclass',
          amount: Number(d.amount ?? 999),
          originalAmount: Number(d.originalAmount ?? 999),
          couponCode: d.couponCode,
          currency: d.currency || 'INR',
          studentName: d.studentName,
          studentEmail: d.studentEmail,
          welcomeEmailSent: Boolean(d.welcomeEmailSent || priorEmailSent),
          welcomeEmailError: d.welcomeEmailError,
          alreadyPaid: Boolean(d.alreadyPaid),
          whatsappGroupUrl: d.whatsappGroupUrl || DEFAULT_WHATSAPP_GROUP_URL,
        };
        setState(confirmedState);
        persistReceipt(confirmedState);
        return;
      }

      if (res.status === 402 && attempt < 3) {
        setTimeout(() => {
          verifyPayment(submissionId, sessionId, attempt + 1);
        }, 1600);
        return;
      }

      setState({
        status: 'pending',
        submissionId,
        sessionId,
        whatsappGroupUrl: DEFAULT_WHATSAPP_GROUP_URL,
        errorMsg:
          json?.error ||
          'Payment confirmation is still syncing. Click Re-Verify Payment Status in a few seconds.',
      });
    } catch (err: any) {
      setState({
        status: 'pending',
        submissionId,
        sessionId,
        whatsappGroupUrl: DEFAULT_WHATSAPP_GROUP_URL,
        errorMsg: err?.message || 'Unable to verify payment right now.',
      });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    let subId = (params.get('td_sub') || params.get('submissionId') || '').trim();
    let sid = (
      params.get('session_id') ||
      params.get('sessionId') ||
      params.get('session') ||
      ''
    ).trim();

    try {
      const ctxRaw = window.sessionStorage.getItem(COURSE_CHECKOUT_CTX_KEY);
      if (ctxRaw) {
        const ctx = JSON.parse(ctxRaw);
        if (!subId && typeof ctx?.submissionId === 'string') subId = ctx.submissionId.trim();
        if (!sid && typeof ctx?.sessionId === 'string') sid = ctx.sessionId.trim();
      }
    } catch {
      // Ignore storage parse error
    }

    // Keep URL strictly clean (`/thank-you` with ZERO query parameters or IDs) for pixel matching
    if (window.location.pathname !== '/thank-you' || window.location.search || window.location.hash) {
      window.history.replaceState({}, '', '/thank-you');
    }

    verifyPayment(subId, sid);
  }, [verifyPayment]);

  const handleResendWelcomeEmail = async () => {
    if (!state.submissionId || resendingEmail) return;
    setResendingEmail(true);
    setResendFeedback(null);
    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/api/public/offerings/resend-welcome-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: state.submissionId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.data?.sent) {
        setResendFeedback({
          ok: true,
          msg: `Welcome email with WhatsApp group link sent to ${json.data.studentEmail || state.studentEmail}.`,
        });
        const nextState = { ...state, welcomeEmailSent: true, welcomeEmailError: undefined };
        setState(nextState);
        persistReceipt(nextState);
      } else {
        setResendFeedback({
          ok: false,
          msg: json?.data?.error || json?.error || 'Could not dispatch welcome email right now.',
        });
      }
    } catch (err: any) {
      setResendFeedback({ ok: false, msg: err?.message || 'Network error while sending email.' });
    } finally {
      setResendingEmail(false);
    }
  };

  const whatsappUrl = state.whatsappGroupUrl || DEFAULT_WHATSAPP_GROUP_URL;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[380px] w-[700px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]" />

      <DedicatedPortalHeader
        activeTab="courses"
        backHref="/courses"
        isDark={isDark}
        toggleTheme={toggleTheme}
      />

      <main className="flex-1 w-full px-3 sm:px-6 pt-3 pb-16 flex items-start justify-center">
        <div className="w-full max-w-3xl rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-10 shadow-xl space-y-6">
          {state.status === 'verifying' && (
            <div className="py-12 text-center space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-primary-600/10 border border-primary-500/20 flex items-center justify-center text-primary-600 dark:text-primary-400">
                <Loader2 className="w-7 h-7 animate-spin" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                Verifying Your Payment...
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                Confirming your 180 Pay transaction and preparing your welcome email &amp; WhatsApp invite.
              </p>
            </div>
          )}

          {state.status === 'paid' && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Payment Verified &middot; Enrollment Confirmed
                </div>
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white">
                  Thank You{state.studentName ? `, ${state.studentName}` : ''}!
                </h1>
                {state.studentEmail && (
                  <div className="space-y-2 max-w-xl mx-auto">
                    <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
                      {state.welcomeEmailSent
                        ? `Your welcome email with onboarding details and the WhatsApp community link has been sent to ${state.studentEmail}.`
                        : `Your enrollment for ${state.studentEmail} is verified inside #ecmxay55mh.`}
                    </p>
                    {!state.welcomeEmailSent && (
                      <div className="inline-flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          disabled={resendingEmail}
                          onClick={handleResendWelcomeEmail}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
                        >
                          {resendingEmail ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mail className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {resendingEmail ? 'Sending Welcome Email...' : 'Send Welcome Email Now'}
                          </span>
                        </button>
                      </div>
                    )}
                    {resendFeedback && (
                      <p
                        className={`text-xs font-semibold ${
                          resendFeedback.ok
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {resendFeedback.msg}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* WhatsApp Group Immediate Join Box */}
              <div className="rounded-2xl border-2 border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.09] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <MessageCircle className="w-4 h-4" />
                    <span>Step 1 · Join Student Community</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white">
                    Private Student WhatsApp Group
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    Join now for course access instructions, Hindi &amp; English updates, and live Q&amp;A support.
                  </p>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition"
                >
                  <span>Join WhatsApp Group</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              {/* Order & Access Receipt Grid */}
              <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] p-5 space-y-3 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-200/80 dark:border-white/10">
                  <span className="font-bold text-zinc-950 dark:text-white">
                    {state.courseTitle}
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    PAID ({state.currency || 'INR'} &#8377;{state.amount ?? 999}
                    {state.couponCode ? ` · Coupon ${state.couponCode}` : ''})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-400">Order Reference</span>
                    <strong className="text-zinc-900 dark:text-zinc-200 break-all">{state.orderId}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-zinc-400">180 Forms Record</span>
                    <strong className="text-zinc-900 dark:text-zinc-200 break-all">
                      #ecmxay55mh ({state.submissionId})
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-zinc-200/80 dark:border-white/10 text-xs text-zinc-600 dark:text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-primary-500" />
                    6 Hours &middot; 10 Modules &middot; Lifetime Access
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-primary-500" />
                    English &amp; Hindi
                  </span>
                </div>
              </div>
            </div>
          )}

          {state.status === 'pending' && (
            <div className="py-6 text-center space-y-5 max-w-lg mx-auto">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-black text-zinc-950 dark:text-white">
                  Payment Verification Pending
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {state.errorMsg}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => verifyPayment(state.submissionId, state.sessionId, 0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-5 py-2.5 text-sm font-bold text-white transition cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Re-Verify Payment Status</span>
                </button>
              </div>
            </div>
          )}

          {state.status === 'missing' && (
            <div className="py-6 text-center space-y-4">
              <h1 className="text-2xl font-black text-zinc-950 dark:text-white">
                Thank You for Enrolling with 180 Academy
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Need access or onboarding assistance? Join our WhatsApp community or message support directly below.
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow-md transition"
              >
                <span>Join Student WhatsApp Group</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          {/* Student Support & Back Footer */}
          <div className="pt-4 border-t border-zinc-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-600 dark:text-zinc-400">
              <a href="tel:+916205170591" className="inline-flex items-center gap-1 hover:text-primary-600">
                <Phone className="w-3.5 h-3.5 text-emerald-500" /> +91 6205170591
              </a>
              <a href="tel:+919540136589" className="inline-flex items-center gap-1 hover:text-primary-600">
                <Phone className="w-3.5 h-3.5 text-emerald-500" /> +91 9540136589
              </a>
              <a href="mailto:simplicion.com@gmail.com" className="inline-flex items-center gap-1 hover:text-primary-600">
                <Mail className="w-3.5 h-3.5 text-primary-500" /> simplicion.com@gmail.com
              </a>
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-[#141722] hover:border-primary-500/40 px-4 py-2 text-xs font-bold text-zinc-900 dark:text-white transition"
            >
              <span>Back to Masterclass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
