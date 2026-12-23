import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Handshake } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { PartnerLinkGenerator } from '@/components/marketing/PartnerLinkGenerator';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Partner, Agency & Referral Program | 180 Traffic Director',
  description:
    'Earn recurring commissions onboarding performance agencies, media buyers, and D2C brands to 180 Traffic Director, plus double-sided student & referral perks.',
  alternates: { canonical: `${SITE_URL}/partners` },
};

export default function PartnersPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Partners & Referrals', path: '/partners' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="space-y-4 max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Handshake className="w-3.5 h-3.5" />
            <span>Agency Partners &amp; Referrals</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Recommend 180 Traffic Director. Earn Recurring Rewards.
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Whether you are an agency setting up Meta CAPI for clients, a media-buying educator, or an active customer referring another founder, our partner track aligns payouts with real long-term retention.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border-2 border-primary-600/80 dark:border-primary-500 bg-white dark:bg-[#101117] p-7 space-y-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              Agencies &amp; Creators
            </span>
            <h2 className="text-2xl font-black text-zinc-950 dark:text-white">
              Up to 25% Recurring Commission
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              For digital agencies, YouTubers, newsletter operators, and performance marketing coaches sending qualified SaaS buyers.
            </p>
            <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>Tracked `?ref=` parameter persisted across anonymous visits</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>Direct WhatsApp partner desk &amp; co-marketing webinar options</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>Clear commission &amp; disclosure terms (#ad / affiliate)</span>
              </li>
            </ul>
            <Link href="/contact" className="btn-primary inline-flex">
              <span>Apply as Partner</span>
              <ArrowRight className="ml-2 w-4 h-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-7 space-y-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Active Customers &amp; Students
            </span>
            <h2 className="text-2xl font-black text-zinc-950 dark:text-white">
              Double-Sided Refer-a-Friend
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Share your handle or link with a fellow media buyer. When they activate their first paid plan, both accounts qualify for onboarding support and plan credit (subject to written program terms).
            </p>
            <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>Share free `/utm-builder` or `/metadata-remover` with your tag</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>₹999 Masterclass graduates receive priority onboarding review</span>
              </li>
            </ul>
            <Link href="/utm-builder" className="btn-secondary inline-flex">
              <span>Share Free UTM Tool</span>
            </Link>
          </div>
        </div>

        <PartnerLinkGenerator />
      </div>
    </MarketingShell>
  );
}
