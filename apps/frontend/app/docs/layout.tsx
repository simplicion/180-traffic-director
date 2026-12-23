import type { Metadata } from 'next';
import React from 'react';
import { StructuredData, SITE_URL, buildBreadcrumbSchema } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Technical Documentation & Ad Setup Guides | 180 Traffic Director',
  description:
    'Production setup playbooks for Meta Conversions API (CAPI), HTTP 200 reverse proxies, Smart Links, custom CNAME SSL, and AES-256-GCM security governance.',
  alternates: { canonical: `${SITE_URL}/docs` },
  openGraph: {
    title: '180 Traffic Director Documentation',
    description: 'Technical guides for Meta Ads CAPI, edge routing, and 180 Forms tracking.',
    url: `${SITE_URL}/docs`,
    type: 'website',
  },
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Docs', path: '/docs' },
            ]),
          ],
        }}
      />
      {children}
    </>
  );
}
