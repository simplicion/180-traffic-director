import type { MetadataRoute } from 'next';
import { COURSE_OFFERINGS, SERVICE_OFFERINGS } from '@/lib/offerings-catalog';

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
    { path: '/utm-builder', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/metadata-remover', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/capabilities', priority: 0.85, changeFrequency: 'monthly' as const },
    { path: '/docs', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/docs/meta-ads', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/pricing', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/security', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/terms', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/acceptable-use', priority: 0.4, changeFrequency: 'yearly' as const },
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
