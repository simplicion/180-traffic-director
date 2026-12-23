import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { GLOSSARY_TERMS, getGlossaryTermBySlug } from '@/lib/glossary-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return GLOSSARY_TERMS.map((t) => ({ term: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ term: string }>;
}): Promise<Metadata> {
  const { term } = await params;
  const entry = getGlossaryTermBySlug(term);
  if (!entry) return { title: 'Term Not Found | 180' };
  return {
    title: `What is ${entry.term}? | 180 Traffic Director Glossary`,
    description: entry.shortDefinition,
    alternates: { canonical: `${SITE_URL}/glossary/${entry.slug}` },
    openGraph: {
      title: `What is ${entry.term}?`,
      description: entry.shortDefinition,
      url: `${SITE_URL}/glossary/${entry.slug}`,
      type: 'article',
    },
  };
}

export default async function GlossaryTermPage({
  params,
}: {
  params: Promise<{ term: string }>;
}) {
  const { term } = await params;
  const entry = getGlossaryTermBySlug(term);
  if (!entry) notFound();

  const related = GLOSSARY_TERMS.filter((t) => entry.relatedTerms.includes(t.slug));

  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'DefinedTerm',
              name: entry.term,
              description: entry.shortDefinition,
              url: `${SITE_URL}/glossary/${entry.slug}`,
              inDefinedTermSet: `${SITE_URL}/glossary`,
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Glossary', path: '/glossary' },
              { name: entry.term, path: `/glossary/${entry.slug}` },
            ]),
          ],
        }}
      />
      <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="space-y-4">
          <Link
            href="/glossary"
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-primary-600 dark:text-zinc-400 dark:hover:text-primary-400 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Glossary</span>
          </Link>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400">
            {entry.category}
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            {entry.term}
          </h1>
          <div className="rounded-2xl border border-primary-500/25 bg-primary-50/50 dark:bg-primary-950/20 p-5 sm:p-6">
            <p className="text-sm sm:text-base font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {entry.shortDefinition}
            </p>
          </div>
        </div>

        <div className="space-y-8 text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">How It Works</h2>
            <p>{entry.detailedExplanation}</p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white">Why It Matters for Paid Ads</h2>
            <p>{entry.whyItMatters}</p>
          </section>
          <section className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-3">
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
              How 180 Traffic Director Implements It
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{entry.how180HandlesIt}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {entry.relatedHref && (
                <Link href={entry.relatedHref.href} className="btn-primary text-xs px-5 py-2.5">
                  <span>{entry.relatedHref.label}</span>
                  <ArrowRight className="ml-1.5 w-3.5 h-3.5" />
                </Link>
              )}
              <Link href="/pricing" className="btn-secondary text-xs px-5 py-2.5">
                <span>View Pricing</span>
              </Link>
            </div>
          </section>
        </div>

        {related.length > 0 && (
          <section className="pt-6 border-t border-zinc-200/80 dark:border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">Related Terms</h2>
            <div className="flex flex-wrap gap-2">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/glossary/${r.slug}`}
                  className="rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 transition"
                >
                  {r.term}
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </MarketingShell>
  );
}
