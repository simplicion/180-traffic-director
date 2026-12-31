import type { MetadataRoute } from 'next';
import { COURSE_OFFERINGS, SERVICE_OFFERINGS } from '@/lib/offerings-catalog';
import { COMPARISONS_CATALOG } from '@/lib/comparisons-catalog';
import { USE_CASES_CATALOG } from '@/lib/use-cases-catalog';
import { GLOSSARY_TERMS } from '@/lib/glossary-catalog';
import { BLOG_POSTS } from '@/lib/blog-catalog';
import { DOCS_TOPICS } from '@/lib/docs-catalog';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');
  const now = new Date();

  const publicRoutes = [
    { path: '', priority: 1.0, changeFrequency: 'weekly' as const },
    { path: '/services', priority: 0.95, changeFrequency: 'weekly' as const },
    { path: '/courses', priority: 0.95, changeFrequency: 'weekly' as const },
    ...SERVICE_OFFERINGS.map((service) => ({
      path: `/services/${service.slug}`,
      priority: 0.9,
      changeFrequency: 'weekly' as const,
    })),
    ...COURSE_OFFERINGS.map((course) => ({
      path: `/courses/${course.slug}`,
      priority: 0.9,
      changeFrequency: 'weekly' as const,
    })),
    { path: '/vs', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/alternatives', priority: 0.85, changeFrequency: 'monthly' as const },
    ...COMPARISONS_CATALOG.map((item) => ({
      path: item.routeType === 'alternatives' ? `/alternatives/${item.slug}` : `/vs/${item.slug}`,
      priority: 0.85,
      changeFrequency: 'monthly' as const,
    })),
    { path: '/for', priority: 0.85, changeFrequency: 'monthly' as const },
    ...USE_CASES_CATALOG.map((uc) => ({
      path: `/for/${uc.slug}`,
      priority: 0.85,
      changeFrequency: 'monthly' as const,
    })),
    { path: '/blog', priority: 0.9, changeFrequency: 'weekly' as const },
    ...BLOG_POSTS.map((post) => ({
      path: `/blog/${post.slug}`,
      priority: 0.85,
      changeFrequency: 'monthly' as const,
    })),
    { path: '/glossary', priority: 0.8, changeFrequency: 'monthly' as const },
    ...GLOSSARY_TERMS.map((t) => ({
      path: `/glossary/${t.slug}`,
      priority: 0.75,
      changeFrequency: 'monthly' as const,
    })),
    { path: '/research/meta-capi-emq-benchmarks', priority: 0.85, changeFrequency: 'monthly' as const },
    { path: '/utm-builder', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/metadata-remover', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/capi-checker', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/templates', priority: 0.85, changeFrequency: 'monthly' as const },
    { path: '/capabilities', priority: 0.85, changeFrequency: 'monthly' as const },
    { path: '/docs', priority: 0.9, changeFrequency: 'weekly' as const },
    ...DOCS_TOPICS.filter((t) => t.id !== 'overview').map((t) => ({
      path: t.href,
      priority: 0.85,
      changeFrequency: 'weekly' as const,
    })),
    { path: '/pricing', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/partners', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/press', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/security', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/terms', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/acceptable-use', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/llms.txt', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/llms-full.txt', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/pricing.md', priority: 0.7, changeFrequency: 'monthly' as const },
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
