import type { Metadata } from 'next';
import React from 'react';
import { StructuredData, SITE_URL, buildBreadcrumbSchema } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Capabilities & Edge Architecture | 180 Traffic Director',
  description:
    'Explore sub-5ms edge traffic evaluation, Bloom-filter bot screening, HTTP 200 in-place reverse proxy routing, AES-256-GCM Server-Side Meta CAPI, and forensic click analytics.',
  keywords: [
    'edge traffic evaluation',
    'http 200 reverse proxy',
    'meta capi server side architecture',
    'bloom filter bot screening',
    'ad click forensics',
  ],
  alternates: { canonical: `${SITE_URL}/capabilities` },
  openGraph: {
    title: 'Capabilities & Technical Architecture | 180 Traffic Director',
    description: 'Sub-5ms screening, reverse proxy, universal JS tag, and deduplicated Meta CAPI.',
    url: `${SITE_URL}/capabilities`,
    type: 'website',
  },
};

export default function CapabilitiesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Capabilities', path: '/capabilities' },
            ]),
          ],
        }}
      />
      {children}
    </>
  );
}
