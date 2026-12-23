'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, AlertTriangle, ShieldCheck, ArrowRight, RotateCcw } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { ToolUpsellBanner } from '@/components/marketing/ToolUpsellBanner';
import { trackEvent } from '@/lib/analytics';

interface CheckItem {
  id: string;
  group: string;
  label: string;
  points: number;
  fix: string;
}

const CHECKS: CheckItem[] = [
  { id: 'capi', group: 'Delivery Path', label: 'Server-side Conversions API (CAPI) enabled alongside browser Pixel', points: 18, fix: 'Enable Server-Side CAPI to recover conversions dropped by ad blockers and browser limits.' },
  { id: 'event_id', group: 'Deduplication', label: 'Identical event_id sent in both browser fbq() and server POST', points: 18, fix: 'Generate one UUID per conversion and reuse it in both fbq(..., { eventID }) and CAPI data[0].event_id.' },
  { id: 'confirmed', group: 'Signal Integrity', label: 'Events fire on backend-confirmed success (not submit clicks or raw refreshes)', points: 14, fix: 'Trigger Lead after DB write and Purchase only after verified payment webhook.' },
  { id: 'fbclid', group: 'Click Matching', label: 'fbclid preserved across every hop and synthesized into _fbc cookie', points: 12, fix: 'Eliminate 302 redirect hops that strip query strings; prefer HTTP 200 reverse proxy.' },
  { id: 'fbp', group: 'Click Matching', label: '_fbp browser cookie passed unhashed in server payload', points: 8, fix: 'Forward the _fbp cookie with every backend conversion event.' },
  { id: 'pii_hash', group: 'Match Quality', label: 'Email & E.164 phone normalized (lowercase/digits+country) and SHA-256 hashed', points: 12, fix: 'Trim/lowercase emails, add country code to phone digits, then SHA-256 hash before POST.' },
  { id: 'ip_ua', group: 'Match Quality', label: 'Real client_ip_address & client_user_agent forwarded unhashed', points: 6, fix: 'Read the visitor IP & User-Agent headers rather than your server IP.' },
  { id: 'cname', group: 'First-Party Setup', label: 'First-party custom CNAME subdomain configured with SSL', points: 6, fix: 'Map a subdomain under your brand domain for cleaner first-party cookie longevity.' },
  { id: 'test_evt', group: 'Verification', label: 'Deduplicated arrival verified inside Meta Events Manager Test Events', points: 6, fix: 'Always send one test event with Meta Test Event Code before scaling ad spend.' },
];

export function CapiCheckerClient() {
  const [checked, setChecked] = useState<Record<string, boolean>>({
    capi: false,
    event_id: false,
    confirmed: true,
    fbclid: true,
    fbp: false,
    pii_hash: false,
    ip_ua: true,
    cname: false,
    test_evt: false,
  });

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      trackEvent('tool_used', { tool: 'capi_checker', toggled: id });
      return next;
    });
  };

  const { score, missing, band } = useMemo(() => {
    const total = CHECKS.reduce((acc, c) => acc + (checked[c.id] ? c.points : 0), 0);
    const missingItems = CHECKS.filter((c) => !checked[c.id]);
    const label =
      total >= 85
        ? { text: 'Strong CAPI Readiness', cls: 'text-emerald-600 dark:text-emerald-400' }
        : total >= 55
          ? { text: 'Partial — Missing Key Match Signals', cls: 'text-amber-600 dark:text-amber-400' }
          : { text: 'At Risk — Signal Loss / Double-Counting Likely', cls: 'text-rose-600 dark:text-rose-400' };
    return { score: total, missing: missingItems, band: label };
  }, [checked]);

  return (
    <MarketingShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="space-y-4 max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Free Interactive Grader &middot; Zero Signup</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Meta CAPI &amp; EMQ Readiness Checker
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Toggle the tracking safeguards currently live on your funnel to get an instant readiness score and exact prioritized fixes before spending more on Meta Ads.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Checklist */}
          <div className="lg:col-span-2 space-y-2.5">
            {CHECKS.map((item) => {
              const isOn = Boolean(checked[item.id]);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition ${
                    isOn
                      ? 'border-emerald-300/80 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isOn}
                    onChange={() => toggle(item.id)}
                    className="mt-1 accent-[#0060FD]"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {item.group}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-primary-600 dark:text-primary-400">
                        +{item.points} pts
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
                      {item.label}
                    </p>
                  </div>
                </label>
              );
            })}
            <button
              type="button"
              onClick={() => setChecked({})}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white pt-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset checklist</span>
            </button>
          </div>

          {/* Live Score Panel */}
          <div className="lg:sticky lg:top-24 rounded-3xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#101117] p-6 space-y-5 shadow-sm">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Readiness Score
              </p>
              <p className="text-5xl font-black text-zinc-950 dark:text-white mt-1">
                {score}
                <span className="text-xl text-zinc-400">/100</span>
              </p>
              <p className={`text-xs font-bold mt-1 ${band.cls}`}>{band.text}</p>
            </div>

            <div className="h-2.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary-600 transition-all duration-300"
                style={{ width: `${score}%` }}
              />
            </div>

            {missing.length > 0 ? (
              <div className="space-y-2.5 pt-2 border-t border-zinc-200/70 dark:border-white/10">
                <p className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  <span>Top Fixes ({missing.length})</span>
                </p>
                <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {missing.slice(0, 4).map((m) => (
                    <li key={m.id} className="leading-relaxed">
                      • {m.fix}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 pt-2 border-t border-zinc-200/70 dark:border-white/10">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All 9 core safeguards checked! Verify live arrival in Meta Test Events.</span>
              </div>
            )}

            <Link href="/pricing" className="btn-primary w-full text-xs">
              <span>Automate All 9 in 180</span>
              <ArrowRight className="ml-2 w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <ToolUpsellBanner
        toolSlug="capi-checker"
        headline="Skip Manual sGTM & Webhook Plumbing"
        body="Pro Armor ($35/mo, ~₹3,000) ships encrypted AES-256-GCM Server CAPI, event_id deduplication, custom CNAME SSL, and HTTP 200 reverse proxy routing out of the box."
        primaryLabel="View Pro Armor"
        primaryHref="/pricing"
      />
    </MarketingShell>
  );
}
