import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, Users } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { USE_CASES_CATALOG, getUseCaseBySlug } from '@/lib/use-cases-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return USE_CASES_CATALOG.map((u) => ({ slug: u.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const uc = getUseCaseBySlug(slug);
  if (!uc) return { title: 'Solution Not Found | 180' };
  return {
    title: uc.seoTitle,
    description: uc.seoDescription,
    alternates: { canonical: `${SITE_URL}/for/${uc.slug}` },
    openGraph: {
      title: uc.seoTitle,
      description: uc.seoDescription,
      url: `${SITE_URL}/for/${uc.slug}`,
      type: 'website',
    },
  };
}

export default async function UseCasePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const uc = getUseCaseBySlug(slug);
  if (!uc) notFound();

  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Solutions', path: '/capabilities' },
              { name: uc.audience, path: `/for/${uc.slug}` },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-12">
        <div className="space-y-4 max-w-3xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Users className="w-3.5 h-3.5" />
            <span>{uc.badge}</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            {uc.h1}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {uc.problemStatement}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href={uc.recommendedTier.href} className="btn-primary">
              <span>{uc.recommendedTier.cta}</span>
              <ArrowRight className="ml-2 w-4 h-4" />
            </Link>
            <Link href={uc.secondaryPath.href} className="btn-secondary">
              <span>{uc.secondaryPath.label}</span>
            </Link>
          </div>
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
            Recommended Starting Option: {uc.recommendedTier.name} — {uc.recommendedTier.price}
          </p>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {uc.workflows.map((wf) => (
            <div
              key={wf.title}
              className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-2"
            >
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white">{wf.title}</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{wf.detail}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
            Outcomes This Setup Targets
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-zinc-600 dark:text-zinc-300">
            {uc.metricsWeImprove.map((m) => (
              <li key={m} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-950 dark:text-white">Explore Other Solutions</h2>
          <div className="flex flex-wrap gap-2">
            {USE_CASES_CATALOG.filter((o) => o.slug !== uc.slug).map((other) => (
              <Link
                key={other.slug}
                href={`/for/${other.slug}`}
                className="rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 transition"
              >
                {other.audience}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </MarketingShell>
  );
}
