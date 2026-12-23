import type { Metadata } from 'next';
import UtmBuilderClient from './UtmBuilderClient';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Free UTM Builder & Query Explorer | 180 Traffic Director',
  description:
    'Free campaign URL & UTM builder with dynamic ad platform presets (Google Ads, Meta, TikTok), custom tracking parameters, and a live URL Query Explorer.',
  keywords: [
    'utm builder',
    'free utm builder',
    'campaign url builder',
    'google analytics utm generator',
    'meta ads utm parameters',
    'query parameter explorer',
    'utm link checker',
  ],
  alternates: {
    canonical: `${SITE_URL}/utm-builder`,
  },
  openGraph: {
    title: 'Free Campaign UTM Builder & Query Explorer | 180 Traffic Director',
    description:
      'Generate consistent UTM campaign URLs with Google Ads, Meta Ads & TikTok dynamic macros and debug tracking parameters in real time.',
    url: `${SITE_URL}/utm-builder`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free UTM Builder & Query Explorer | 180 Traffic Director',
    description:
      'Build clean campaign tracking URLs with utm_source, utm_medium, utm_campaign, utm_id, and custom query parameters.',
  },
};

const UTM_GRAPH_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: '180 Traffic Director UTM Builder & Query Explorer',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: `${SITE_URL}/utm-builder`,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      description:
        'Free online UTM link generator and URL query explorer supporting standard GA4 UTM parameters and dynamic ad macros.',
    },
    buildBreadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Free UTM Builder', path: '/utm-builder' },
    ]),
  ],
};

export default function UtmBuilderPage() {
  return (
    <>
      <StructuredData data={UTM_GRAPH_JSON_LD} />
      <UtmBuilderClient />
    </>
  );
}
