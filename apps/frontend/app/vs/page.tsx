import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Scale } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { COMPARISONS_CATALOG } from '@/lib/comparisons-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Compare 180 Traffic Director vs Stape, RedTrack, Voluum & Alternatives',
  description:
    'Honest, dated comparisons of 180 Traffic Director against Stape, RedTrack, Voluum, ClickMagick, Keitaro, and CloakingHouse for Server-Side CAPI, edge routing, and INR/USD pricing.',
  alternates: { canonical: `${SITE_URL}/vs` },
  openGraph: {
    title: '180 Traffic Director Comparison Hub',
    description: 'Side-by-side pricing, CAPI, HTTP 200 proxy, and workflow comparisons.',
    url: `${SITE_URL}/vs`,
    type: 'website',
  },
};

export default function ComparisonsHubPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Comparisons', path: '/vs' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Scale className="w-3.5 h-3.5" />
            <span>Platform Comparisons · Updated Dec 2026</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            How 180 Traffic Director Compares
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Transparent breakdowns showing where 180 wins on unified stack value and INR-friendly pricing, and where dedicated specialists remain the stronger fit.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {COMPARISONS_CATALOG.map((item) => {
            const href =
              item.routeType === 'alternatives'
                ? `/alternatives/${item.slug}`
                : `/vs/${item.slug}`;
            return (
              <Link
                key={item.slug}
                href={href}
                className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between gap-5 hover:border-primary-500/50 transition"
              >
                <div className="space-y-2.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                    {item.routeType === 'alternatives' ? 'Alternative Guide' : 'Head-to-Head'}
                  </span>
                  <h2 className="text-xl font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                    {item.routeType === 'alternatives'
                      ? `${item.competitorName} Alternatives`
                      : `180 vs ${item.competitorName}`}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                    {item.tldr}
                  </p>
                </div>
                <div className="pt-4 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between text-xs font-semibold">
                  <span className="text-zinc-500 dark:text-zinc-400">{item.competitorPriceRange}</span>
                  <span className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 shrink-0">
                    <span>Read</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </MarketingShell>
  );
}
