import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Users } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { USE_CASES_CATALOG } from '@/lib/use-cases-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Solutions by Industry & Team | 180 Traffic Director',
  description:
    'Explore tailored Meta CAPI, bot screening, HTTP 200 routing, and 180 Forms workflows for performance agencies, media buyers, D2C brands, Ayurveda/wellness, EdTech, and lead-gen clinics.',
  alternates: { canonical: `${SITE_URL}/for` },
};

export default function ForIndexPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Solutions', path: '/for' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <Users className="w-3.5 h-3.5" />
            <span>Solutions by Audience</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Built Around How Your Team Runs Paid Traffic
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Pick your vertical or role to see the exact routing, tracking, compliance, and recommended plan or managed package.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {USE_CASES_CATALOG.map((uc) => (
            <Link
              key={uc.slug}
              href={`/for/${uc.slug}`}
              className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between gap-5 hover:border-primary-500/50 transition"
            >
              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  {uc.badge}
                </span>
                <h2 className="text-xl font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                  {uc.audience}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                  {uc.problemStatement}
                </p>
              </div>
              <div className="pt-4 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between text-xs font-semibold">
                <span className="text-zinc-500 dark:text-zinc-400 truncate pr-2">{uc.recommendedTier.name}</span>
                <span className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 shrink-0">
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
