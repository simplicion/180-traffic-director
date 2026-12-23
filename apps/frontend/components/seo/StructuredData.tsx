import React from 'react';

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro'
).replace(/\/+$/, '');

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function StructuredData({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http')
        ? item.path
        : `${SITE_URL}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
    })),
  };
}

export function buildOrganizationSchema() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: '180 Traffic Director',
    legalName: 'SIMPLICION PRIVATE LIMITED',
    url: SITE_URL,
    logo: `${SITE_URL}/traffic-director-icon.svg`,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        url: `${SITE_URL}/contact`,
        availableLanguage: ['English', 'Hindi'],
      },
    ],
  };
}

export function buildWebSiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: '180 Traffic Director',
    url: SITE_URL,
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

export function buildSoftwareOffers() {
  return [
    {
      '@type': 'Offer',
      name: 'Starter Edge',
      price: '24',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/pricing`,
      description: '1 Active Smart Link, 1 180 Form, 1 Website, 1 Creative Cloaking Frame, HTTP 200 Reverse Proxy.',
    },
    {
      '@type': 'Offer',
      name: 'Pro Armor',
      price: '35',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/pricing`,
      description: '3 Active Smart Links, 3 Custom CNAME Domains, 3 Forms, 3 Websites, 3 Creative Cloaking Frames, Server-Side Meta CAPI.',
    },
    {
      '@type': 'Offer',
      name: 'Enterprise Sovereign',
      price: '119',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/pricing`,
      description: '11 Active Smart Links, 11 Custom Domains, 11 Forms, 11 Websites, 11 Creative Cloaking Frames, Multi-Pixel CAPI Deduplication & Team RBAC.',
    },
    {
      '@type': 'Offer',
      name: 'Lifetime Sovereign',
      price: '1199',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/pricing`,
      description: 'One-time lifetime license with 33 Smart Links, 33 Forms, 33 Websites, 33 Creative Cloaking Frames & 33 Custom Domains.',
    },
  ];
}
