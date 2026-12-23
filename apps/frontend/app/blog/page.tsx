import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { BLOG_POSTS } from '@/lib/blog-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Blog & Performance Ad-Tech Guides | 180 Traffic Director',
  description:
    'Actionable guides on Meta Conversions API (CAPI), HTTP 200 reverse proxies, UTM dynamic macros, bot click defense, ad policy compliance, and creative metadata.',
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    title: '180 Traffic Director Blog — CAPI, Attribution & Paid Ads Guides',
    description: 'Deep technical playbooks written for media buyers, agencies, and growth engineers.',
    url: `${SITE_URL}/blog`,
    type: 'website',
  },
};

export default function BlogIndexPage() {
  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blog', path: '/blog' },
            ]),
          ],
        }}
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Engineering &amp; Growth Guides · {BLOG_POSTS.length} Articles</span>
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            Attribution, Meta CAPI &amp; Paid Traffic Playbooks
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Practical, zero-fluff articles designed to help agencies and D2C brands fix signal loss, cut bot skew, and scale cleanly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {BLOG_POSTS.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between gap-5 hover:border-primary-500/50 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold uppercase tracking-wider">
                  <span className="text-primary-600 dark:text-primary-400">{post.category}</span>
                  <span className="text-zinc-400">{post.readTime}</span>
                </div>
                <h2 className="text-lg font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition leading-snug">
                  {post.h1}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                  {post.directAnswer}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 pt-2 border-t border-zinc-200/70 dark:border-white/10">
                <span>Read article</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
