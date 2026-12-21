import type { Metadata } from 'next';
import ServicesCatalogClient from './_components/ServicesCatalogClient';
import { SERVICE_OFFERINGS } from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: '180 Growth Services — Sales Leads & Sales Generation Services (Server Tracking Included)',
  description:
    'Two all-inclusive growth services: Sales Leads and Sales Generation Services. Includes full Meta & Google Ads management, Server-Side CAPI, CRO landing pages, Hinglish creative scripts, and policy compliance audits.',
  keywords: [
    'sales leads generation service india',
    'sales generation services meta ads',
    'conversions api setup service included',
    'high converting landing page cro agency',
    '180 growth services',
  ],
  alternates: {
    canonical: `${BASE_URL}/services`,
  },
  openGraph: {
    title: 'Sales Leads & Sales Generation Services | 180 Traffic Director',
    description:
      'All services and Server-Side CAPI tracking included in two dedicated retainers: Sales Leads and Sales Generation Services.',
    url: `${BASE_URL}/services`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '180 Growth Services — Sales Leads & Sales Generation Services',
    description:
      'Managed Meta Ads, Server CAPI setup, performance scripts, and CRO funnels included in two simple services.',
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

