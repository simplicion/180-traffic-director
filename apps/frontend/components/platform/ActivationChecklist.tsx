'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Rocket, X, ArrowRight } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

interface ActivationChecklistProps {
  linksCount: number;
  hasCustomDomainOrTag?: boolean;
  hasPixelConfigured?: boolean;
  onCreateFirstLink: () => void;
}

const DISMISS_KEY = '180_activation_checklist_dismissed';

export function ActivationChecklist({
  linksCount,
  hasCustomDomainOrTag = false,
  hasPixelConfigured = false,
  onCreateFirstLink,
}: ActivationChecklistProps) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  const steps = [
    {
      id: 'account_created',
      label: 'Workspace provisioned & isolated',
      done: true, // Endowed progress head start
      actionLabel: undefined,
    },
    {
      id: 'first_link',
      label: 'Create your first Smart Link',
      done: linksCount > 0,
      actionLabel: 'Create Link',
      onClick: () => {
        trackEvent('activation_step_completed', { step: 'first_link_clicked' });
        onCreateFirstLink();
      },
    },
    {
      id: 'install_tag',
      label: 'Connect a custom CNAME or install the 1-line async tag',
      done: hasCustomDomainOrTag || (linksCount > 0 && hasPixelConfigured),
      actionLabel: 'Setup Guide',
      href: '/docs',
    },
    {
      id: 'pixel_capi',
      label: 'Add Meta Pixel / CAPI Token & fire a verified test event',
      done: hasPixelConfigured,
      actionLabel: 'Read CAPI Guide',
      href: '/docs/meta-ads',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const pct = Math.round((completed / steps.length) * 100);

  if (dismissed || completed === steps.length) return null;

  return (
    <section
      aria-label="Quick start setup checklist"
      className="rounded-2xl border border-primary-500/25 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-primary-600 dark:text-primary-400">
            <Rocket className="w-4 h-4" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
              Quick Setup &middot; {completed}/{steps.length} Complete
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">
            Reach Your First Verified Conversion Event
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            try {
              window.localStorage.setItem(DISMISS_KEY, '1');
            } catch {
              // ignore
            }
          }}
          aria-label="Dismiss setup checklist"
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 hover:text-zinc-700 dark:hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-primary-600 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {steps.map((step) => (
          <li
            key={step.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              step.done
                ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300'
                : 'border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-zinc-950/40 text-zinc-700 dark:text-zinc-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {step.done ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-zinc-400 shrink-0" />
              )}
              <span className={step.done ? 'line-through opacity-80 truncate' : 'font-medium truncate'}>
                {step.label}
              </span>
            </div>

            {!step.done && step.actionLabel && step.href && (
              <Link
                href={step.href}
                className="inline-flex items-center gap-1 font-bold text-primary-600 dark:text-primary-400 hover:underline shrink-0 whitespace-nowrap"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
            {!step.done && step.actionLabel && step.onClick && (
              <button
                type="button"
                onClick={step.onClick}
                className="inline-flex items-center gap-1 font-bold text-primary-600 dark:text-primary-400 hover:underline shrink-0 whitespace-nowrap"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
