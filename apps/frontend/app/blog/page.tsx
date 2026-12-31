import type { Metadata } from 'next';
import { DocsSeriesLayout } from '@/components/docs/DocsSeriesLayout';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export const metadata: Metadata = {
  title: 'Documentation & Setup Playbooks | 180 Traffic Director',
  description:
    'Complete 180 Traffic Director documentation with 2D architecture visuals: Smart Link cloaking, WordPress & PHP gateways, Meta CAPI deduplication, 180 Forms, and Creative Cloaking.',
  alternates: { canonical: `${SITE_URL}/docs` },
  openGraph: {
    title: '180 Traffic Director Documentation & Integration Playbooks',
    description: 'Interactive documentation covering Cloaking, Pixels, Meta CAPI, 180 Forms, and Creative Cloaking.',
    url: `${SITE_URL}/blog`,
    type: 'website',
  },
};

export default function BlogConvertedToDocsPage() {
  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Docs', path: '/docs' },
            ]),
          ],
        }}
      />
      <DocsSeriesLayout activeTopicId="overview" convertedFromBlog />
    </>
  );
}
