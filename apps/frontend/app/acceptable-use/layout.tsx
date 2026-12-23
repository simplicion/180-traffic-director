import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Acceptable Use Policy | 180 Traffic Director',
  description: 'Permitted use standards and compliance requirements for 180 Traffic Director Smart Links, reverse proxies, forms, and ad services.',
  alternates: { canonical: `${SITE_URL}/acceptable-use` },
};

export default function AcceptableUseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
