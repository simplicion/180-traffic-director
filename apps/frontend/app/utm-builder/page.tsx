import type { Metadata } from 'next';
import UtmBuilderClient from './UtmBuilderClient';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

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
    canonical: `${BASE_URL}/utm-builder`,
  },
  openGraph: {
    title: 'Free Campaign UTM Builder & Query Explorer | 180 Traffic Director',
    description:
      'Generate consistent UTM campaign URLs with Google Ads, Meta Ads & TikTok dynamic macros and debug tracking parameters in real time.',
    url: `${BASE_URL}/utm-builder`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free UTM Builder & Query Explorer | 180 Traffic Director',
    description:
      'Build clean campaign tracking URLs with utm_source, utm_medium, utm_campaign, utm_id, and custom query parameters.',
  },
};

const JSON_LD_APP = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: '180 Traffic Director UTM Builder & Query Explorer',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  url: `${BASE_URL}/utm-builder`,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  description:
    'Free online UTM link generator and URL query explorer supporting standard GA4 UTM parameters and dynamic ad macros.',
};

const JSON_LD_FAQ = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Does this UTM Builder preserve dynamic platform macros?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. Dynamic ad macros such as {{campaign.id}}, {keyword}, and __CAMPAIGN_ID__ remain unmangled so Meta Ads, Google Ads, and TikTok substitute live values cleanly.',
      },
    },
    {
      '@type': 'Question',
      name: 'Should UTM values use lowercase and underscores?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. Analytics tools are case-sensitive. Enabling automatic lowercase normalization and underscore spacing prevents fragmented campaign reporting rows.',
      },
    },
  ],
};

export default function UtmBuilderPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_APP) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_FAQ) }}
      />
      <UtmBuilderClient />
    </>
  );
}
