import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Privacy Policy | 180 Traffic Director',
  description: 'How 180 Traffic Director and SIMPLICION PRIVATE LIMITED collect, protect, and process personal and campaign telemetry data.',
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
