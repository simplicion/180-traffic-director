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
  return COMPARISONS_CATALOG.filter((c) => c.routeType === 'alternatives').map((c) => ({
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
  if (!item || item.routeType !== 'alternatives') return { title: 'Alternative Not Found | 180' };
  return {
    title: item.seoTitle,
    description: item.seoDescription,
    alternates: { canonical: `${SITE_URL}/alternatives/${item.slug}` },
    openGraph: {
      title: item.seoTitle,
      description: item.seoDescription,
      url: `${SITE_URL}/alternatives/${item.slug}`,
      type: 'article',
    },
  };
}

export default async function AlternativesDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getComparisonBySlug(slug);
  if (!item || item.routeType !== 'alternatives') notFound();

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
              { name: `${item.competitorName} Alternatives`, path: `/alternatives/${item.slug}` },
            ]),
          ],
        }}
      />
      <ComparisonPageView item={item} />
    </>
  );
}
