import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Scale } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import type { ComparisonItem } from '@/lib/comparisons-catalog';

export function ComparisonPageView({ item }: { item: ComparisonItem }) {
  return (
    <MarketingShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-14">
        {/* Breadcrumb + Eyebrow */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <Link
              href="/vs"
              className="inline-flex items-center gap-1 hover:text-primary-600 dark:hover:text-primary-400 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Comparisons</span>
            </Link>
            <span>/</span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-primary-600 dark:text-primary-400">
              {item.categoryLabel} · Verified {item.asOfDate}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            {item.h1}
          </h1>

          {/* TL;DR Extractable Answer Block */}
          <div className="rounded-2xl border border-primary-500/25 bg-primary-50/50 dark:bg-primary-950/20 p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 mb-2">
              <Scale className="w-3.5 h-3.5" />
              <span>TL;DR Summary</span>
            </div>
            <p className="text-sm sm:text-base text-zinc-700 dark:text-zinc-200 leading-relaxed">
              {item.tldr}
            </p>
          </div>
        </div>

        {/* Pricing Anchor Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border-2 border-primary-600/80 dark:border-primary-500 bg-white dark:bg-[#101117] p-6">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 mb-1">
              180 Traffic Director
            </p>
            <p className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
              {item.ourPriceAnchor}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Smart Links, HTTP 200 Proxy, CAPI, 180 Forms &amp; Websites in one login.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
              {item.competitorName} (Published Benchmark, {item.asOfDate})
            </p>
            <p className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
              {item.competitorPriceRange}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Prices reflect published benchmark snapshot before taxes/FX/promos; verify vendor site for live changes.
            </p>
          </div>
        </div>

        {/* Feature Comparison Matrix */}
        <section className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
            Side-by-Side Comparison
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-white/[0.03]">
                  <th className="py-3.5 px-4 font-bold text-zinc-900 dark:text-white">Capability</th>
                  <th className="py-3.5 px-4 font-bold text-primary-600 dark:text-primary-400">180 Traffic Director</th>
                  <th className="py-3.5 px-4 font-bold text-zinc-700 dark:text-zinc-300">{item.competitorName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/10">
                {item.rows.map((row) => (
                  <tr key={row.feature} className="align-top">
                    <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-white whitespace-normal min-w-[160px]">
                      {row.feature}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-200">{row.ours}</td>
                    <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400">{row.theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Evidence note: Features marked &ldquo;not listed on public pricing benchmark&rdquo; indicate absence in our {item.asOfDate} snapshot rather than proof a capability does not exist privately or via add-on.
          </p>
        </section>

        {/* Honest Fit Breakdown */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
              Choose 180 Traffic Director when
            </h2>
            <ul className="space-y-3 text-sm text-zinc-600 dark:text-zinc-300">
              {item.bestForUs.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
              Choose {item.competitorName} when
            </h2>
            <ul className="space-y-3 text-sm text-zinc-600 dark:text-zinc-300">
              {item.bestForThem.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Migration Path */}
        <section className="space-y-4">
          <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
            Zero-Downtime Migration Steps
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {item.migrationSteps.map((step, idx) => (
              <div
                key={step}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2"
              >
                <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                  STEP 0{idx + 1}
                </span>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Visible FAQs (Plain HTML for readers & AI extraction) */}
        {item.faqs.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {item.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-1.5"
                >
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {faq.question}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bottom CTA */}
        <section className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
              Test 180 Traffic Director Side-by-Side
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Start with our free UTM Builder and Creative Metadata Remover, or explore Starter Edge ($24/mo) and Pro Armor ($35/mo).
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link href="/pricing" className="btn-primary">
              <span>View Pricing</span>
              <ArrowRight className="ml-2 w-4 h-4" />
            </Link>
            <Link href="/utm-builder" className="btn-secondary">
              <span>Try Free Tools</span>
            </Link>
          </div>
        </section>
      </div>
    </MarketingShell>
  );
}
