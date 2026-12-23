import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BarChart3 } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Meta CAPI, Browser Signal Loss & Ad-Tech Pricing Benchmarks (2026) | 180',
  description:
    'Reference statistics on browser-vs-server conversion loss, ad-tech pricing bands across 18 platforms, and 180 Traffic Director edge architecture targets.',
  alternates: { canonical: `${SITE_URL}/research/meta-capi-emq-benchmarks` },
};

const PRICING_BANDS = [
  { band: 'Basic traffic filtering', range: '₹2,600 – ₹12,000 / month ($29–$129)', examples: 'JustCloakIt.app, CloakingHouse.com' },
  { band: 'Tracking & CAPI attribution', range: '₹4,000 – ₹27,000 / month ($49–$299)', examples: 'BeMob, ClickMagick, FunnelFlux, TrafficArmor' },
  { band: 'Enterprise CAPI / attribution suites', range: '₹10,600 – ₹90,000+ / month ($118–$999+)', examples: 'RedTrack, Voluum, Adspect' },
  { band: '180 Traffic Director consolidated workspace', range: '₹2,000 – ₹10,000 / month ($24–$119) · ₹1L Lifetime', examples: 'Links + Reverse Proxy + CAPI + Forms + Websites' },
];

export default function MetaCapiBenchmarksPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'TechArticle',
              headline: 'Meta CAPI, Browser Signal Loss & Ad-Tech Pricing Benchmarks (2026)',
              url: `${SITE_URL}/research/meta-capi-emq-benchmarks`,
              datePublished: '2026-12-23',
              dateModified: '2026-12-23',
              author: {
                '@type': 'Organization',
                name: '180 Traffic Director Research',
                url: SITE_URL,
              },
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Docs', path: '/docs' },
              { name: 'CAPI & Pricing Benchmarks', path: '/research/meta-capi-emq-benchmarks' },
            ]),
          ],
        }}
      />
      <article className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-12">
        <div className="space-y-4 max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Reference Data · Last Reviewed Dec 2026</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Meta CAPI Signal Loss &amp; Ad-Tech Pricing Benchmarks
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            A citable snapshot of published tracking-stack pricing across 18 ad-tech vendors, browser-side conversion tracking ceilings, and server-side architecture design specs.
          </p>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6">
            <p className="text-3xl font-black text-primary-600 dark:text-primary-400">10%–30%</p>
            <p className="text-sm font-bold text-zinc-950 dark:text-white mt-2">Typical Browser Tag Drop-Off</p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
              Observed range lost to ad blockers, Safari cookie limits, and cross-device journeys (higher on desktop B2B; lower on mobile consumer).
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6">
            <p className="text-3xl font-black text-primary-600 dark:text-primary-400">&lt;5 ms</p>
            <p className="text-sm font-bold text-zinc-950 dark:text-white mt-2">Edge Evaluation Target</p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
              RAM-resident link cache (15s TTL) plus Bloom filter negative screening (&lt;0.5ms) avoids blocking DB calls in the redirect path.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6">
            <p className="text-3xl font-black text-primary-600 dark:text-primary-400">18 Platforms</p>
            <p className="text-sm font-bold text-zinc-950 dark:text-white mt-2">Benchmarked Vendors</p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
              Compared across traffic filtering, attribution, server-GTM hosting, and product analytics tiers (approx. ₹90/USD baseline).
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
            Market Pricing Bands (Dec 2026 Snapshot)
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50/80 dark:bg-white/[0.03]">
                  <th className="py-3.5 px-4 font-bold text-zinc-900 dark:text-white">Category Band</th>
                  <th className="py-3.5 px-4 font-bold text-zinc-900 dark:text-white">Published Range</th>
                  <th className="py-3.5 px-4 font-bold text-zinc-900 dark:text-white">Examples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-white/10">
                {PRICING_BANDS.map((row) => (
                  <tr key={row.band}>
                    <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-white">{row.band}</td>
                    <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-200">{row.range}</td>
                    <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400">{row.examples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Methodology: Published pricing figures compiled from vendor pricing pages and indicated third-party sources as of Nov–Dec 2026 before taxes, FX fees, or seasonal promotions.
          </p>
        </section>

        <section className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-zinc-950 dark:text-white">
              Inspect Your Own Funnel Signals
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Use the free UTM Builder or compare 180 against Stape, RedTrack, Voluum, and ClickMagick.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link href="/vs" className="btn-primary">
              <span>View Comparisons</span>
              <ArrowRight className="ml-2 w-4 h-4" />
            </Link>
            <Link href="/pricing" className="btn-secondary">
              <span>See Plans</span>
            </Link>
          </div>
        </section>
      </article>
    </MarketingShell>
  );
}
