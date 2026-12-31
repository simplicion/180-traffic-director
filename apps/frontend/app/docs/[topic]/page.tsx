import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsSeriesLayout } from '@/components/docs/DocsSeriesLayout';
import { DOCS_TOPICS, getDocsTopicById } from '@/lib/docs-catalog';
import { SITE_URL, StructuredData, buildBreadcrumbSchema } from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return DOCS_TOPICS.filter((t) => t.id !== 'overview' && t.id !== 'meta-ads').map((t) => ({
    topic: t.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic } = await params;
  const item = getDocsTopicById(topic);
  if (!item) return { title: 'Documentation | 180 Traffic Director' };
  return {
    title: `${item.title} | 180 Traffic Director Docs`,
    description: item.description,
    keywords: item.keywords,
    alternates: { canonical: `${SITE_URL}${item.href}` },
    openGraph: {
      title: `${item.title} | 180 Traffic Director Docs`,
      description: item.description,
      url: `${SITE_URL}${item.href}`,
      type: 'article',
    },
  };
}

export default async function DocsTopicPage({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic } = await params;
  const item = getDocsTopicById(topic);
  if (!item || item.id === 'overview' || item.id === 'meta-ads') {
    notFound();
  }

  return (
    <>
      <StructuredData
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'TechArticle',
              headline: item.title,
              description: item.description,
              url: `${SITE_URL}${item.href}`,
              author: { '@type': 'Organization', name: '180 Traffic Director', url: SITE_URL },
            },
            buildBreadcrumbSchema([
              { name: 'Home', path: '/' },
              { name: 'Docs', path: '/docs' },
              { name: item.shortTitle, path: item.href },
            ]),
          ],
        }}
      />
      <DocsSeriesLayout activeTopicId={item.id} />
    </>
  );
}
