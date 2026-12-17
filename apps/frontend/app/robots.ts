import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/utm-builder', '/metadata-remover', '/capabilities', '/docs', '/pricing', '/security', '/contact'],
        disallow: ['/traffic-director/', '/advertising/', '/forms/', '/image-manipulation/', '/callback', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
