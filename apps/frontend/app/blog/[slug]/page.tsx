import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { MarketingShell } from '@/components/layout/MarketingShell';
import { BLOG_POSTS, getBlogPostBySlug } from '@/lib/blog-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) return { title: 'Article Not Found | 180' };
  return {
    title: `${post.seoTitle} | 180 Traffic Director`,
    description: post.seoDescription,
    keywords: post.keywords,
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
    openGraph: {
      title: post.seoTitle,
      description: post.seoDescription,
      url: `${SITE_URL}/blog/${post.slug}`,
      type: 'article',
      publishedTime: post.publishedDate,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) notFound();

  return (
    <MarketingShell>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'BlogPosting',
              headline: post.h1,
              description: post.seoDescription,
              datePublished: post.publishedDate,
              dateModified: post.publishedDate,
              url: `${SITE_URL}/blog/${post.slug}`,
              image: `${SITE_URL}/og-image.png`,
              author: {
                '@type': 'Organization',
                name: '180 Traffic Director',
                url: SITE_URL,
              },
              publisher: {
                '@type': 'Organization',
                name: 'SIMPLICION PRIVATE LIMITED',
                url: SITE_URL,
                logo: {
                  '@type': 'ImageObject',
                  url: `${SITE_URL}/traffic-director-icon.svg`,
                },
              },
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Blog', path: '/blog' },
              { name: post.h1, path: `/blog/${post.slug}` },
            ]),
          ],
        }}
      />
      <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div className="space-y-4">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 hover:text-primary-600 dark:text-zinc-400 dark:hover:text-primary-400 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Blog</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-500 dark:text-zinc-400">
            <span className="font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              {post.category}
            </span>
            <span>&middot;</span>
            <span>Updated {post.publishedDate}</span>
            <span>&middot;</span>
            <span>{post.readTime}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
            {post.h1}
          </h1>

          {/* Direct Answer Block (GEO / AI-Overview extractable) */}
          <div className="rounded-2xl border border-primary-500/25 bg-primary-50/50 dark:bg-primary-950/20 p-5 sm:p-6">
            <p className="text-sm sm:text-base font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {post.directAnswer}
            </p>
          </div>
        </div>

        <div className="space-y-8 text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {post.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
                {section.heading}
              </h2>
              {section.paragraphs?.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {section.bullets && (
                <ul className="space-y-2 pl-5 list-disc text-zinc-700 dark:text-zinc-300">
                  {section.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Contextual CTA */}
        <section className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1 max-w-lg">
            <h2 className="text-xl font-black text-zinc-950 dark:text-white">Put This Into Practice</h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">{post.cta.note}</p>
          </div>
          <Link href={post.cta.href} className="btn-primary shrink-0">
            <span>{post.cta.label}</span>
            <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
        </section>

        {/* Internal Cluster Links */}
        <section className="pt-4 border-t border-zinc-200/80 dark:border-white/10 space-y-3">
          <h2 className="text-base font-bold text-zinc-950 dark:text-white">Related Guides &amp; Tools</h2>
          <div className="flex flex-wrap gap-2">
            {post.internalLinks.map((lnk) => (
              <Link
                key={lnk.href}
                href={lnk.href}
                className="rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#101117] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-primary-500/50 hover:text-primary-600 dark:hover:text-primary-400 transition"
              >
                {lnk.label}
              </Link>
            ))}
          </div>
        </section>
      </article>
    </MarketingShell>
  );
}
