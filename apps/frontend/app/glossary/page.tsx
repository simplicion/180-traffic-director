import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { GLOSSARY_TERMS } from '@/lib/glossary-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Ad-Tech, Meta CAPI & Edge Routing Glossary | 180 Traffic Director',
  description:
    'Plain-English definitions for performance advertisers: Meta CAPI event deduplication, EMQ score, _fbc/_fbp cookies, HTTP 200 reverse proxy, C2PA credentials, and Bloom filter screening.',
  alternates: { canonical: `${SITE_URL}/glossary` },
};

export default function GlossaryIndexPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Glossary', path: '/glossary' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Reference Glossary · {GLOSSARY_TERMS.length} Terms</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Ad Attribution, CAPI &amp; Edge Routing Glossary
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Clear, technical definitions written for performance media buyers, agencies, and growth engineers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {GLOSSARY_TERMS.map((entry) => (
            <Link
              key={entry.slug}
              href={`/glossary/${entry.slug}`}
              className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between gap-4 hover:border-primary-500/50 transition"
            >
              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  {entry.category}
                </span>
                <h2 className="text-lg font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                  {entry.term}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                  {entry.shortDefinition}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400">
                <span>Read definition</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
