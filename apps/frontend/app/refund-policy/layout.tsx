import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Refund & Billing Policy | 180 Traffic Director',
  description: 'Refund, cancellation, and 50/50 service split billing terms for 180 Traffic Director SaaS plans, Growth Services, and the ₹999 Masterclass.',
  alternates: { canonical: `${SITE_URL}/refund-policy` },
};

export default function RefundPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
