'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Lock, ArrowRight, Check, X } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export interface UpgradePaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  resourceName: string;
  currentUsage: number;
  limit: number;
  recommendedPlan?: string;
  recommendedPrice?: string;
}

export function UpgradePaywallModal({
  isOpen,
  onClose,
  resourceName,
  currentUsage,
  limit,
  recommendedPlan = 'Pro Armor',
  recommendedPrice = '$35/mo (~₹3,000/mo)',
}: UpgradePaywallModalProps) {
  useEffect(() => {
    if (isOpen) {
      trackEvent('paywall_viewed', {
        resource: resourceName,
        usage: currentUsage,
        limit,
      });
    }
  }, [isOpen, resourceName, currentUsage, limit]);

  if (!isOpen) return null;

  const pct = limit > 0 ? Math.min(100, Math.round((currentUsage / limit) * 100)) : 100;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] p-6 sm:p-8 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close upgrade prompt"
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-700 dark:hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 text-primary-600 dark:text-primary-400">
          <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200/70 dark:border-primary-800/60 flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
            Plan Limit Reached
          </span>
        </div>

        <div className="space-y-1.5">
          <h3 id="paywall-modal-title" className="text-xl font-black text-zinc-950 dark:text-white">
            Unlock More {resourceName}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            You are using <strong>{currentUsage}</strong> of <strong>{limit}</strong> {resourceName.toLowerCase()} on your current plan.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div className="h-full rounded-full bg-primary-600" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{pct}% quota used</p>
        </div>

        <ul className="space-y-2 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
            <span>Upgrade to <strong>{recommendedPlan}</strong> ({recommendedPrice}) for immediate capacity</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
            <span>Keep existing live links, pixels, and forensic logs untouched</span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
            <span>Full Server-Side Meta CAPI &amp; custom CNAME SSL support</span>
          </li>
        </ul>

        <div className="flex flex-col gap-2 pt-1">
          <Link href="/traffic-director/subscription" onClick={onClose} className="btn-primary w-full">
            <span>Upgrade to {recommendedPlan}</span>
            <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 py-2"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
