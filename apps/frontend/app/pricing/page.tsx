import type { Metadata } from 'next';
import { PricingInteractiveClient } from '@/components/pricing/PricingInteractiveClient';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
  buildSoftwareOffers,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Pricing — Starter Edge ($24), Pro Armor ($35), Agency ($119) & Lifetime | 180 Traffic Director',
  description:
    'Transparent pricing with live INR conversion: Starter Edge ($24/mo), Pro Armor ($35/mo with Server-Side Meta CAPI), Enterprise Sovereign ($119/mo), and Lifetime Sovereign ($1,199 one-time).',
  alternates: { canonical: `${SITE_URL}/pricing` },
  openGraph: {
    title: '180 Traffic Director Pricing — INR & USD Plans',
    description:
      'Replace separate trackers, CAPI hosts, and form tools with one workspace starting at $24/month (~₹2,000).',
    url: `${SITE_URL}/pricing`,
    type: 'website',
  },
};

export default function PricingPage() {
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
              url: `${SITE_URL}/pricing`,
              offers: buildSoftwareOffers(),
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Pricing', path: '/pricing' },
            ]),
          ],
        }}
      />
      <PricingInteractiveClient />
    </>
  );
}
