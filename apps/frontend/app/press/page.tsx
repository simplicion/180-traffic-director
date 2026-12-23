import type { Metadata } from 'next';
import Link from 'next/link';
import { Download, Mail, Newspaper } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Press & Media Kit | 180 Traffic Director',
  description:
    'Official company boilerplate, brand assets, story angles, and press contact for 180 Traffic Director (SIMPLICION PRIVATE LIMITED).',
  alternates: { canonical: `${SITE_URL}/press` },
};

export default function PressPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Press & Media Kit', path: '/press' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Newspaper className="w-3.5 h-3.5" />
            <span>Newsroom &amp; Media Kit</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Press, Brand Assets &amp; Company Facts
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            For interview requests, product screenshots, or commentary on Meta CAPI, ad-click attribution loss, and INR ad-tech tooling, email{' '}
            <a
              href="mailto:simplicion.com@gmail.com"
              className="text-primary-600 dark:text-primary-400 font-semibold hover:underline"
            >
              simplicion.com@gmail.com
            </a>
            . We respond within one business day.
          </p>
        </div>

        <section className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-3">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">Copy-Paste Boilerplate</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            <strong>180 Traffic Director</strong> (operated by SIMPLICION PRIVATE LIMITED, New Delhi) is an advertising infrastructure platform combining edge traffic screening, HTTP 200 in-place reverse proxy routing, Server-Side Meta CAPI deduplication, lead qualification forms, and creative metadata sanitization in one workspace. Priced in USD and INR from $24/month (~₹2,000), 180 serves performance marketing agencies, media buyers, D2C brands, and educators alongside managed Lead/Sales Generation services and its ₹999 English &amp; Hindi Masterclass.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-3">
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">Company Facts</h2>
            <dl className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">Legal Entity</dt>
                <dd className="font-semibold text-zinc-900 dark:text-white text-right">SIMPLICION PRIVATE LIMITED</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">CIN</dt>
                <dd className="font-mono text-zinc-900 dark:text-white">U62099DL2026PTC469027</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">Headquarters</dt>
                <dd className="font-semibold text-zinc-900 dark:text-white">New Delhi, India</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">Domain</dt>
                <dd className="font-mono text-primary-600 dark:text-primary-400">180trafficdirector.pro</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">Downloadable Assets</h2>
            <div className="space-y-2.5 text-sm">
              <a
                href="/traffic-director-icon.svg"
                download
                className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-white/10 px-4 py-2.5 hover:border-primary-500/50 transition"
              >
                <span className="font-medium text-zinc-900 dark:text-white">Official Brand Emblem (SVG)</span>
                <Download className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              </a>
              <Link
                href="/pricing.md"
                className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-white/10 px-4 py-2.5 hover:border-primary-500/50 transition"
              >
                <span className="font-medium text-zinc-900 dark:text-white">Pricing Sheet (Markdown)</span>
                <Download className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              </Link>
              <a
                href="mailto:simplicion.com@gmail.com"
                className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-white/10 px-4 py-2.5 hover:border-primary-500/50 transition"
              >
                <span className="font-medium text-zinc-900 dark:text-white">Media Contact Email</span>
                <Mail className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </MarketingShell>
  );
}
