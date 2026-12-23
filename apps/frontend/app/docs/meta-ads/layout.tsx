import type { Metadata } from 'next';
import React from 'react';
import { StructuredData, SITE_URL, buildBreadcrumbSchema } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Meta Ads & Conversions API (CAPI) Setup Guide | 180 Traffic Director',
  description:
    'Step-by-step Meta Conversions API integration: SHA-256 PII normalization, _fbc synthesis from fbclid, browser Pixel + server event_id deduplication, and EMQ tuning.',
  keywords: [
    'meta conversions api setup guide',
    'meta capi event_id deduplication',
    'how to increase emq meta ads',
    'sha 256 pii hashing meta capi',
    'fbc fbp cookie synthesis',
  ],
  alternates: { canonical: `${SITE_URL}/docs/meta-ads` },
  openGraph: {
    title: 'Meta Ads & Conversions API (CAPI) Integration Guide | 180',
    description: 'Configure deduplicated Browser + Server Meta CAPI tracking cleanly.',
    url: `${SITE_URL}/docs/meta-ads`,
    type: 'article',
  },
};

export default function MetaAdsDocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'TechArticle',
              headline: 'Meta Ads & Conversions API (CAPI) Integration Guide',
              url: `${SITE_URL}/docs/meta-ads`,
              author: { '@type': 'Organization', name: '180 Traffic Director', url: SITE_URL },
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Docs', path: '/docs' },
              { name: 'Meta Ads & CAPI Guide', path: '/docs/meta-ads' },
            ]),
          ],
        }}
      />
      {children}
    </>
  );
}
