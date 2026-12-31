import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');
  const allowPublicPaths = [
    '/',
    '/services',
    '/courses',
    '/utm-builder',
    '/metadata-remover',
    '/capi-checker',
    '/templates',
    '/capabilities',
    '/docs',
    '/pricing',
    '/vs',
    '/alternatives',
    '/for',
    '/blog',
    '/glossary',
    '/research',
    '/press',
    '/partners',
    '/security',
    '/contact',
    '/privacy',
    '/terms',
    '/cookies',
    '/dpa',
    '/acceptable-use',
    '/refund-policy',
    '/llms.txt',
    '/llms-full.txt',
    '/pricing.md',
    '/pricing.txt',
    '/og-image.png',
  ];
  const disallowSoftwarePaths = [
    '/traffic-director/',
    '/website-builder/',
    '/advertising/',
    '/forms/',
    '/image-manipulation/',
    '/callback',
    '/api/',
    '/viewer',
    '/r/',
    '/evaluate/',
    '/tag/',
    '/pixel/',
    '/shield/',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'ChatGPT-User',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'PerplexityBot',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'Claude-SearchBot',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'Claude-User',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'facebookexternalhit',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'meta-webindexer',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'Googlebot',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'Bingbot',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
