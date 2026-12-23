'use client';

import React, { useEffect, useState } from 'react';
import { X, FileCheck2, ArrowRight } from 'lucide-react';
import { LeadMagnetModal } from './LeadMagnetModal';
import { trackEvent } from '@/lib/analytics';

const COOLDOWN_KEY = '180_exit_offer_dismissed_at';
const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14-day cooldown

export function ExitIntentOfferDrawer({
  source = 'pricing_exit',
}: {
  source?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem('180_lead_magnet_done') === '1') return;
      const last = Number(window.localStorage.getItem(COOLDOWN_KEY) || '0');
      if (last && Date.now() - last < COOLDOWN_MS) return;
    } catch {
      return;
    }

    let fired = false;
    const trigger = () => {
      if (fired) return;
      fired = true;
      setVisible(true);
      trackEvent('exit_offer_shown', { source });
    };

    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 8) trigger();
    };

    const mobileTimer = window.setTimeout(() => {
      if (window.innerWidth < 768) trigger();
    }, 45000);

    document.addEventListener('mouseleave', onMouseLeave);
    return () => {
      document.removeEventListener('mouseleave', onMouseLeave);
      window.clearTimeout(mobileTimer);
    };
  }, [source]);

  const dismiss = () => {
    setVisible(false);
    trackEvent('exit_offer_dismissed', { source });
    try {
      window.localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  return (
    <>
      {visible && (
        <div
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[360px] z-[90] rounded-2xl border border-zinc-200 dark:border-white/15 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-xl p-5 shadow-2xl"
          role="complementary"
          aria-label="Free Tracking Checklist"
        >
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss checklist offer"
            className="absolute right-3 top-3 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-700 dark:hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="space-y-3 pr-5">
            <div className="inline-flex items-center gap-1.5 text-primary-600 dark:text-primary-400 font-mono text-[10px] font-bold uppercase tracking-wider">
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Before You Go</span>
            </div>
            <p className="text-sm font-bold text-zinc-950 dark:text-white leading-snug">
              Want the Meta CAPI EMQ &amp; Bot-Screening Checklist?
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Keep our 1-page setup QA sheet for your next launch even if you are not switching tools today.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setVisible(false);
                  setModalOpen(true);
                }}
                className="btn-primary text-xs px-4 h-9"
              >
                <span>Send Free Checklist</span>
                <ArrowRight className="ml-1.5 w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 px-2"
              >
                No thanks
              </button>
            </div>
          </div>
        </div>
      )}

      <LeadMagnetModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        source={source}
      />
    </>
  );
}
