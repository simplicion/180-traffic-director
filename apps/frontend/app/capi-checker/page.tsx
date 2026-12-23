import type { Metadata } from 'next';
import { CapiCheckerClient } from '@/components/marketing/CapiCheckerClient';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Free Meta CAPI & EMQ Readiness Checker | 180 Traffic Director',
  description:
    'Interactive Meta Conversions API (CAPI) and Event Match Quality readiness grader. Check deduplication, _fbc/_fbp forwarding, SHA-256 PII normalization, and first-party CNAME setup.',
  keywords: [
    'meta capi checker',
    'emq readiness checklist',
    'meta pixel deduplication test',
    'capi audit tool free',
  ],
  alternates: { canonical: `${SITE_URL}/capi-checker` },
  openGraph: {
    title: 'Free Meta CAPI & EMQ Readiness Checker | 180 Traffic Director',
    description: 'Audit your Meta Pixel + Server CAPI setup in 60 seconds and get prioritized fixes.',
    url: `${SITE_URL}/capi-checker`,
    type: 'website',
  },
};

export default function CapiCheckerPage() {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebApplication',
              name: '180 Meta CAPI & EMQ Readiness Checker',
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web',
              url: `${SITE_URL}/capi-checker`,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Free CAPI Checker', path: '/capi-checker' },
            ]),
          ],
        }}
      />
      <CapiCheckerClient />
    </>
  );
}
