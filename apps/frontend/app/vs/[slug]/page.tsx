import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COMPARISONS_CATALOG, getComparisonBySlug } from '@/lib/comparisons-catalog';
import { ComparisonPageView } from '@/components/seo/ComparisonPageView';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
  buildSoftwareOffers,
} from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return COMPARISONS_CATALOG.filter((c) => c.routeType === 'vs').map((c) => ({
    slug: c.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = getComparisonBySlug(slug);
  if (!item || item.routeType !== 'vs') return { title: 'Comparison Not Found | 180' };
  return {
    title: item.seoTitle,
    description: item.seoDescription,
    alternates: { canonical: `${SITE_URL}/vs/${item.slug}` },
    openGraph: {
      title: item.seoTitle,
      description: item.seoDescription,
      url: `${SITE_URL}/vs/${item.slug}`,
      type: 'article',
    },
  };
}

export default async function VsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getComparisonBySlug(slug);
  if (!item || item.routeType !== 'vs') notFound();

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
              url: SITE_URL,
              offers: buildSoftwareOffers(),
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Comparisons', path: '/vs' },
              { name: `180 vs ${item.competitorName}`, path: `/vs/${item.slug}` },
            ]),
          ],
        }}
      />
      <ComparisonPageView item={item} />
    </>
  );
}
