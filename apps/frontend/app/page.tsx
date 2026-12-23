import type { Metadata } from 'next';
import { HomeLandingClient } from '@/components/home/HomeLandingClient';
import {
  StructuredData,
  SITE_URL,
  buildSoftwareOffers,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: '180 Traffic Director | Edge Bot Screening, HTTP 200 Proxy & Server Meta CAPI',
  description:
    'Protect Meta, Google, and TikTok ad spend with sub-5ms edge bot screening, HTTP 200 in-place reverse proxy routing, deduplicated Server-Side Meta CAPI, 180 Forms, and free UTM/C2PA tools. Plans from $24/month (~₹2,000).',
  keywords: [
    'meta capi server side tracking',
    'http 200 reverse proxy ad tracking',
    'bot click protection meta ads',
    'ad attribution platform india',
    'redtrack alternative india',
    'stape alternative',
    'smart links cloaking alternative',
    '180 traffic director',
  ],
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: {
    title: '180 Traffic Director | Protect Ad Spend & Scale Winning Campaigns',
    description:
      'Edge traffic intelligence, HTTP 200 reverse proxy, Server-Side Meta CAPI, 180 Forms, and free marketer utilities in one workspace from $24/mo.',
    url: `${SITE_URL}/`,
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: '180 Traffic Director' }],
  },
};

export default function HomePage() {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'SoftwareApplication',
              name: '180 Traffic Director',
              applicationCategory: 'BusinessApplication',
              operatingSystem: 'Web',
              url: SITE_URL,
              description:
                'Edge traffic protection, HTTP 200 reverse proxy routing, Server-Side Meta CAPI attribution, lead qualification forms, and creative metadata sanitization.',
              offers: buildSoftwareOffers(),
            },
          ],
        }}
      />
      <HomeLandingClient />
    </>
  );
}
