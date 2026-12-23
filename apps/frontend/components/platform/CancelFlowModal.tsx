'use client';

import React, { useState } from 'react';
import { X, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';

const CANCEL_REASONS = [
  'Too expensive for current ad spend',
  'Not using it enough yet',
  'Missing a feature or integration',
  'Switching to another tool',
  'Technical or tracking setup issue',
  'Temporary / seasonal campaign pause',
  'Other',
];

const SAVE_OFFERS: Record<string, { title: string; detail: string; action: string }> = {
  'Too expensive for current ad spend': {
    title: 'Right-size to Starter Edge ($24/mo)',
    detail: 'Keep 1 Smart Link, 1 Form, 1 Website, and HTTP 200 proxy live without losing your setup.',
    action: 'Request Starter Edge Switch',
  },
  'Not using it enough yet': {
    title: 'Request a 1–2 Month Account Pause',
    detail: 'Keep your Smart Links, domains, and rule lists saved while campaigns are paused.',
    action: 'Request Pause Window',
  },
  'Technical or tracking setup issue': {
    title: 'Free 1-on-1 CAPI & Tag Setup Help',
    detail: 'Our team will verify your async tag, custom CNAME, and Meta Test Event Code directly.',
    action: 'Book Setup Check',
  },
};

export function CancelFlowModal({
  isOpen,
  onClose,
  currentPlanName,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentPlanName: string;
}) {
  const [step, setStep] = useState<'survey' | 'offer' | 'done'>('survey');
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [acceptedAction, setAcceptedAction] = useState<string | null>(null);

  if (!isOpen) return null;

  const matchedOffer = SAVE_OFFERS[reason] || null;

  const submitFeedback = async (outcome: 'save_accepted' | 'continue_cancel') => {
    try {
      setSubmitting(true);
      await api.post('/api/v1/marketing/cancel-feedback', {
        planName: currentPlanName,
        reason,
        details: details.trim() || undefined,
        outcome,
      });
      trackEvent('cancel_survey_submitted', { reason, outcome });
      setAcceptedAction(outcome);
      setStep('done');
    } catch {
      setAcceptedAction(outcome);
      setStep('done');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-flow-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] p-6 sm:p-8 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-700 dark:hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>

        {step === 'survey' && (
          <div className="space-y-4">
            <div>
              <h3 id="cancel-flow-title" className="text-xl font-black text-zinc-950 dark:text-white">
                Before You Change or Cancel {currentPlanName}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                Help us improve — what is the main reason you want to pause or cancel?
              </p>
            </div>
            <div className="space-y-2">
              {CANCEL_REASONS.map((opt) => (
                <label
                  key={opt}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer transition ${
                    reason === opt
                      ? 'border-primary-600 bg-primary-50/50 dark:bg-primary-950/25 text-zinc-950 dark:text-white font-semibold'
                      : 'border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancel_reason"
                    value={opt}
                    checked={reason === opt}
                    onChange={() => setReason(opt)}
                    className="accent-[#0060FD]"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional note or missing feature..."
              className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-900/70 px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-primary-600"
            />
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!reason || submitting}
                onClick={() => (matchedOffer ? setStep('offer') : submitFeedback('continue_cancel'))}
                className="btn-primary w-full disabled:opacity-50"
              >
                <span>Continue</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 py-1.5"
              >
                Never mind, keep my plan
              </button>
            </div>
          </div>
        )}

        {step === 'offer' && matchedOffer && (
          <div className="space-y-4">
            <h3 className="text-xl font-black text-zinc-950 dark:text-white">
              {matchedOffer.title}
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {matchedOffer.detail}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitFeedback('save_accepted')}
                className="btn-primary w-full"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                <span>{matchedOffer.action}</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitFeedback('continue_cancel')}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 py-2"
              >
                No thanks, continue cancellation request
              </button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="text-center space-y-4 py-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h3 className="text-lg font-black text-zinc-950 dark:text-white">
              {acceptedAction === 'save_accepted'
                ? 'Request Logged — Our Team Will Follow Up'
                : 'Cancellation Feedback Recorded'}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {acceptedAction === 'save_accepted'
                ? 'Your account remains active while our support team applies your option. You can also message +91 6205170591 anytime.'
                : 'To finalize billing renewal changes immediately, manage your wallet subscription directly at 180 Pay or contact simplicion.com@gmail.com.'}
            </p>
            <button type="button" onClick={onClose} className="btn-primary w-full">
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
