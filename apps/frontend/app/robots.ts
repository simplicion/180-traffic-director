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
    '/capabilities',
    '/docs',
    '/pricing',
    '/security',
    '/contact',
    '/privacy',
    '/terms',
    '/cookies',
    '/dpa',
    '/acceptable-use',
    '/refund-policy',
  ];
  const disallowSoftwarePaths = [
    '/traffic-director/',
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
        userAgent: 'facebookexternalhit',
        allow: allowPublicPaths,
        disallow: disallowSoftwarePaths,
      },
      {
        userAgent: 'meta-externalagent',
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
