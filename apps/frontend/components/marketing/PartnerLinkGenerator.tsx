'use client';

import React, { useState } from 'react';
import { Copy, Check, Link2 } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export function PartnerLinkGenerator() {
  const [code, setCode] = useState('my-agency');
  const [target, setTarget] = useState('/');
  const [copied, setCopied] = useState(false);

  const safeCode = code
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
  const fullUrl = `https://180trafficdirector.pro${target}${safeCode ? `?ref=${safeCode}` : ''}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      trackEvent('partner_cta_clicked', { action: 'copy_ref_link', target });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  return (
    <section className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-5">
      <div className="space-y-1">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5" />
          <span>Referral Link Builder</span>
        </p>
        <h2 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
          Generate Your Tracked Share Link
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
          Pick your approved partner handle and a destination page (our free UTM Builder and Metadata Remover convert cold visitors naturally).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ref-code" className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
            Partner / Referral Code
          </label>
          <input
            id="ref-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. apex-media"
            className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/70 px-3.5 py-2.5 text-sm font-mono text-zinc-950 dark:text-white outline-none focus:border-primary-600"
          />
        </div>
        <div>
          <label htmlFor="ref-dest" className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
            Destination Page
          </label>
          <select
            id="ref-dest"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-zinc-900/70 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus:border-primary-600"
          >
            <option value="/">Homepage (180 Traffic Director)</option>
            <option value="/pricing">Pricing Page</option>
            <option value="/utm-builder">Free UTM Builder</option>
            <option value="/metadata-remover">Free Metadata Remover</option>
            <option value="/courses">₹999 Masterclass</option>
            <option value="/services">Growth Services</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <code className="flex-1 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950 px-4 py-3 text-xs sm:text-sm font-mono text-zinc-900 dark:text-zinc-100 break-all">
          {fullUrl}
        </code>
        <button type="button" onClick={copyLink} className="btn-primary shrink-0">
          {copied ? (
            <>
              <Check className="mr-2 w-4 h-4" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="mr-2 w-4 h-4" />
              <span>Copy Link</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
