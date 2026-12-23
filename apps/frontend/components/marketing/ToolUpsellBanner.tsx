'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, ShieldCheck } from 'lucide-react';
import { LeadMagnetModal } from './LeadMagnetModal';
import { trackEvent } from '@/lib/analytics';

interface ToolUpsellBannerProps {
  toolSlug: 'utm-builder' | 'metadata-remover' | 'capi-checker';
  headline: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  poweredByLabel?: string;
}

export function ToolUpsellBanner({
  toolSlug,
  headline,
  body,
  primaryLabel,
  primaryHref,
}: ToolUpsellBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 sm:px-6 mt-12 mb-6">
        <div className="rounded-3xl border border-primary-500/25 bg-white dark:bg-[#101117] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Powered by 180 Traffic Director</span>
            </p>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
              {headline}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {body}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                trackEvent('cta_clicked', { location: `${toolSlug}_banner_checklist` });
                setModalOpen(true);
              }}
              className="btn-secondary text-xs sm:text-sm px-5"
            >
              <Download className="mr-2 w-4 h-4" />
              <span>Free CAPI Checklist</span>
            </button>
            <Link
              href={primaryHref}
              onClick={() => trackEvent('cta_clicked', { location: `${toolSlug}_banner_primary` })}
              className="btn-primary text-xs sm:text-sm px-5"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="ml-2 w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <LeadMagnetModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        source={toolSlug}
      />
    </>
  );
}
