import type { Metadata } from 'next';
import { SITE_URL } from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Cookie Policy | 180 Traffic Director',
  description: 'Cookie and local-storage technologies used by 180 Traffic Director for session integrity, theme preference, and attribution.',
  alternates: { canonical: `${SITE_URL}/cookies` },
};

export default function CookiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
