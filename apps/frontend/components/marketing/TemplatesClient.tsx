'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Copy, Check, Code2, ArrowRight } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { trackEvent } from '@/lib/analytics';

interface SnippetTemplate {
  id: string;
  category: string;
  title: string;
  description: string;
  code: string;
}

const TEMPLATES: SnippetTemplate[] = [
  {
    id: 'meta-utm',
    category: 'UTM Template',
    title: 'Meta Ads Dynamic URL Parameters',
    description: 'Preserves live Campaign, Ad Set, and Ad names/IDs cleanly without breaking braces.',
    code: 'utm_source=meta&utm_medium=paid-social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}&utm_id={{campaign.id}}',
  },
  {
    id: 'google-utm',
    category: 'UTM Template',
    title: 'Google Ads ValueTrack Suffix',
    description: 'Standard lowercase hyphenated Google Search & PMax tracking parameters.',
    code: 'utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}',
  },
  {
    id: 'tiktok-utm',
    category: 'UTM Template',
    title: 'TikTok Ads Dynamic Macros',
    description: 'Clean macro template for TikTok Spark & In-Feed ads.',
    code: 'utm_source=tiktok&utm_medium=paid-social&utm_campaign=__CAMPAIGN_NAME__&utm_content=__CID__&utm_term=__AID_NAME__',
  },
  {
    id: 'newsletter-utm',
    category: 'Partner UTM',
    title: 'Newsletter Sponsorship Link',
    description: 'Separate sponsored newsletter sends from owned email campaigns cleanly.',
    code: '?utm_source={partner}&utm_medium=newsletter&utm_campaign={partner}-{yyyy}-{mm}&utm_content={slot}-{yyyy-mm-dd}',
  },
  {
    id: 'creator-utm',
    category: 'Partner UTM',
    title: 'Creator / YouTube / Influencer Link',
    description: 'Track creators under medium=creator so GA4 does not mix them into organic social.',
    code: '?utm_source=youtube&utm_medium=creator&utm_campaign={creator-slug}&utm_content={video-id}',
  },
  {
    id: 'affiliate-utm',
    category: 'Partner UTM',
    title: 'Affiliate / Agency Partner Link',
    description: 'Pair with ?ref=CODE on 180 Traffic Director Partner links.',
    code: '?ref={partner-code}&utm_source={partner}&utm_medium=affiliate&utm_campaign={partner}-affiliate',
  },
  {
    id: 'capi-json',
    category: 'Meta CAPI JSON',
    title: 'Deduplicated Server-Side Purchase Payload',
    description: 'Reference structure using identical event_id across browser fbq() and server POST.',
    code: `{
  "data": [
    {
      "event_name": "Purchase",
      "event_time": 1734940800,
      "event_id": "purchase_ORDER_UUID_SHARED_WITH_PIXEL",
      "action_source": "website",
      "event_source_url": "https://track.yourdomain.com/thank-you",
      "user_data": {
        "em": ["<sha256_lowercased_email>"],
        "ph": ["<sha256_e164_digits_no_plus>"],
        "client_ip_address": "203.0.113.10",
        "client_user_agent": "Mozilla/5.0...",
        "fbp": "fb.1.1734940700.123456789",
        "fbc": "fb.1.1734940700.<fbclid>"
      },
      "custom_data": {
        "currency": "INR",
        "value": 999
      }
    }
  ]
}`,
  },
];

export function TemplatesClient() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      trackEvent('tool_used', { tool: 'templates', template: id });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <MarketingShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="space-y-4 max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5" />
            <span>Copy-Paste Templates &middot; Zero Signup</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            UTM Campaign &amp; Meta CAPI Templates
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Ready-to-paste dynamic tracking templates for Meta, Google, TikTok, creators, newsletters, affiliates, and deduplicated Server-Side Meta CAPI payloads.
          </p>
        </div>

        <div className="space-y-5">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                    {tpl.category}
                  </span>
                  <h2 className="text-lg font-bold text-zinc-950 dark:text-white">{tpl.title}</h2>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(tpl.id, tpl.code)}
                  className="btn-secondary text-xs px-4 h-9 shrink-0"
                >
                  {copiedId === tpl.id ? (
                    <>
                      <Check className="mr-1.5 w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1.5 w-3.5 h-3.5" />
                      <span>Copy Template</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-zinc-200/70 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950 p-4 text-xs font-mono text-zinc-800 dark:text-zinc-200 leading-relaxed">
                <code>{tpl.code}</code>
              </pre>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/utm-builder" className="btn-primary">
            <span>Customize in Free UTM Builder</span>
            <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
          <Link href="/capi-checker" className="btn-secondary">
            <span>Run Free CAPI Checker</span>
          </Link>
        </div>
      </div>
    </MarketingShell>
  );
}
