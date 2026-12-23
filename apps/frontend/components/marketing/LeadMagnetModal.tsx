'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle2, FileCheck2, Loader2, ArrowRight, AlertCircle } from 'lucide-react';
import { getApiBase } from '@/lib/api';
import {
  getSelfReportedOptions,
  getStoredAttribution,
  trackEvent,
} from '@/lib/analytics';

export interface LeadMagnetModalProps {
  isOpen: boolean;
  onClose: () => void;
  source?: string;
  title?: string;
  subtitle?: string;
}

export function LeadMagnetModal({
  isOpen,
  onClose,
  source = 'free_tool',
  title = 'Get the 180 Tracking & Ad-Safety Starter Kit',
  subtitle = 'Free checklist covering Meta CAPI Event Match Quality, HTTP 200 reverse proxy QA, and compliant Hinglish ad hooks. Delivered straight to your inbox.',
}: LeadMagnetModalProps) {
  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [heardFrom, setHeardFrom] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      trackEvent('lead_magnet_opened', { source });
      setErrorMsg(null);
    }
  }, [isOpen, source]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid work or personal email address.');
      return;
    }

    try {
      setSubmitting(true);
      const attribution = getStoredAttribution();
      const base = getApiBase();
      const res = await fetch(`${base}/api/v1/marketing/lead-magnet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || undefined,
          whatsapp: whatsapp.trim() || undefined,
          source,
          heardFrom: heardFrom || undefined,
          anonymousId: attribution.anonymousId || undefined,
          firstTouch: attribution.firstTouch || undefined,
          lastTouch: attribution.lastTouch || undefined,
          referralCode: attribution.referralCode || undefined,
          pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.error || 'Could not send checklist right now. Please try again.');
      }
      setSubmitted(true);
      trackEvent('lead_magnet_submitted', {
        source,
        heard_from: heardFrom || 'unspecified',
      });
      try {
        window.localStorage.setItem('180_lead_magnet_done', '1');
      } catch {
        // Ignore storage restrictions
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-magnet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-700 dark:hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-xl font-black text-zinc-950 dark:text-white">
              Starter Kit Sent
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Check <span className="font-semibold text-zinc-900 dark:text-white">{email}</span> for the Meta CAPI EMQ checklist, proxy launch QA sheet, and compliant hook guide.
            </p>
            <button type="button" onClick={onClose} className="btn-primary w-full">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-primary-600 dark:text-primary-400">
              <FileCheck2 className="w-4 h-4" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
                Free Operator Checklist
              </span>
            </div>
            <div className="space-y-1.5">
              <h3
                id="lead-magnet-title"
                className="text-xl font-black tracking-tight text-zinc-950 dark:text-white"
              >
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {subtitle}
              </p>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="lm-email" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Email address <span className="text-red-500">*</span>
                </label>
                <input
                  id="lm-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@agency.com"
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus:border-primary-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lm-name" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    First name (optional)
                  </label>
                  <input
                    id="lm-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rahul"
                    className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus:border-primary-600"
                  />
                </div>
                <div>
                  <label htmlFor="lm-wa" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    WhatsApp (optional)
                  </label>
                  <input
                    id="lm-wa"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+91..."
                    className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus:border-primary-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lm-heard" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  How did you hear about 180? (optional)
                </label>
                <select
                  id="lm-heard"
                  value={heardFrom}
                  onChange={(e) => setHeardFrom(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus:border-primary-600"
                >
                  <option value="">Select source...</option>
                  {getSelfReportedOptions().map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <span>Send Me the Starter Kit</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
              One practical email delivery. Unsubscribe anytime.
            </p>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
