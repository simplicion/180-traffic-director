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
  title: 'Ad Tracker & Filtering Alternatives (Zero VPS Ops) | 180 Traffic Director',
  description:
    'Honest alternative guides for buyers evaluating replacements to Keitaro, CloakingHouse, RedTrack, Stape, Voluum, and ClickMagick.',
  alternates: { canonical: `${SITE_URL}/alternatives` },
};

export default function AlternativesIndexPage() {
  const alts = COMPARISONS_CATALOG.filter((c) => c.routeType === 'alternatives');
  const vsList = COMPARISONS_CATALOG.filter((c) => c.routeType === 'vs');

  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Alternatives', path: '/alternatives' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Scale className="w-3.5 h-3.5" />
            <span>Alternative Guides</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Managed Cloud-Edge Alternatives
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Compare managed cloud-edge tracking, HTTP 200 reverse proxy routing, Server-Side Meta CAPI, and built-in lead forms against self-hosted trackers and standalone filters.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {alts.map((item) => (
            <Link
              key={item.slug}
              href={`/alternatives/${item.slug}`}
              className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-3 hover:border-primary-500/50 transition"
            >
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                Alternative Guide · {item.asOfDate}
              </span>
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                {item.competitorName} Alternatives
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3">{item.tldr}</p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 pt-1">
                <span>Read comparison</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>

        <section className="space-y-4 pt-4 border-t border-zinc-200/80 dark:border-white/10">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            Direct Head-to-Head Comparisons
          </h2>
          <div className="flex flex-wrap gap-2">
            {vsList.map((v) => (
              <Link
                key={v.slug}
                href={`/vs/${v.slug}`}
                className="rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 transition"
              >
                180 vs {v.competitorName}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </MarketingShell>
  );
}
