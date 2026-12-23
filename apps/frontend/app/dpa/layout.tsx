import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Data Processing Agreement (DPA) | 180 Traffic Director',
  description: 'Data processing terms, tenant isolation, encryption controls, and subprocessor governance for 180 Traffic Director customers.',
  alternates: { canonical: `${SITE_URL}/dpa` },
};

export default function DpaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
