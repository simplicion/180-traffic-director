import type { Metadata } from 'next';
import { TemplatesClient } from '@/components/marketing/TemplatesClient';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Free UTM Campaign & Meta CAPI Payload Templates | 180 Traffic Director',
  description:
    'Copy-paste dynamic UTM templates for Meta Ads, Google Ads, TikTok, newsletters, creators, and affiliates, plus deduplicated Meta CAPI Purchase JSON payloads.',
  keywords: [
    'utm templates meta google tiktok',
    'meta capi json payload template',
    'ga4 partner utm naming template',
  ],
  alternates: { canonical: `${SITE_URL}/templates` },
};

export default function TemplatesPage() {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Templates', path: '/templates' },
            ]),
          ],
        }}
      />
      <TemplatesClient />
    </>
  );
}
