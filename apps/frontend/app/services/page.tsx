import type { Metadata } from 'next';
import ServicesCatalogClient from './_components/ServicesCatalogClient';
import { SERVICE_OFFERINGS } from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: '180 Growth Services — Managed Meta Ads, Server CAPI & Compliant Funnels',
  description:
    'Done-for-you Meta Ads management, specialized wellness/fintech compliance funnels, server-side Conversions API (CAPI) implementation, performance creative scripting, and CRO landing pages.',
  keywords: [
    'meta ads management agency india',
    'conversions api setup service',
    'ayurvedic wellness meta ads agency',
    'high converting landing page cro agency',
    'performance ad creative scripting service',
    '180 growth services',
  ],
  alternates: {
    canonical: `${BASE_URL}/services`,
  },
  openGraph: {
    title: '180 Growth Services — Managed Performance Ads & Tracking Engineering',
    description:
      'Transparent deliverables, market-calibrated pricing, and policy-compliant execution across Meta Ads, Google Ads, Server CAPI & CRO.',
    url: `${BASE_URL}/services`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '180 Growth Services | 180 Traffic Director',
    description:
      'Managed Meta Ads, Server CAPI setup, performance scripts, and CRO funnels engineered for real contribution margin.',
  },
};

const SERVICES_ITEM_LIST_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: '180 Growth Services',
  url: `${BASE_URL}/services`,
  itemListElement: SERVICE_OFFERINGS.map((service, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'Service',
      name: service.title,
      description: service.seoDescription,
      serviceType: service.category,
      url: `${BASE_URL}/services/${service.slug}`,
      provider: {
        '@type': 'Organization',
        name: 'SIMPLICION PRIVATE LIMITED (180 Traffic Director)',
        url: BASE_URL,
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: service.priceInr.replace(/[^\d]/g, ''),
        url: `${BASE_URL}/services/${service.slug}`,
      },
    },
  })),
};

export default function ServicesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SERVICES_ITEM_LIST_JSON_LD) }}
      />
      <ServicesCatalogClient />
    </>
  );
}

