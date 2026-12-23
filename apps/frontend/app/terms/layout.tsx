import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Terms & Conditions | 180 Traffic Director',
  description: 'Terms and conditions governing use of 180 Traffic Director SaaS, free tools, Growth Services, and the Advertising Masterclass.',
  alternates: { canonical: `${SITE_URL}/terms` },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
