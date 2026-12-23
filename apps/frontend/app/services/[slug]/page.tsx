import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ServiceDetailClient from '../_components/ServiceDetailClient';
import {
  SERVICE_OFFERINGS,
  getServiceBySlug,
} from '@/lib/offerings-catalog';
import {
  StructuredData,
  SITE_URL,
  buildBreadcrumbSchema,
} from '@/components/seo/StructuredData';

export function generateStaticParams() {
  return SERVICE_OFFERINGS.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) {
    return {
      title: 'Service Not Found | 180 Traffic Director',
    };
  }

  return {
    title: service.seoTitle,
    description: service.seoDescription,
    keywords: service.keywords,
    alternates: {
      canonical: `${SITE_URL}/services/${service.slug}`,
    },
    openGraph: {
      title: service.seoTitle,
      description: service.seoDescription,
      url: `${SITE_URL}/services/${service.slug}`,
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: service.title,
      description: service.seoDescription,
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) {
    notFound();
  }

  const graphJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: service.title,
        serviceType: service.category,
        description: service.seoDescription,
        url: `${SITE_URL}/services/${service.slug}`,
        provider: {
          '@type': 'Organization',
          name: 'SIMPLICION PRIVATE LIMITED (180 Traffic Director)',
          url: SITE_URL,
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: service.priceInr.replace(/[^\d]/g, ''),
          availability: 'https://schema.org/InStock',
          url: `${SITE_URL}/services/${service.slug}`,
        },
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Growth Services', path: '/services' },
        { name: service.title, path: `/services/${service.slug}` },
      ]),
    ],
  };

  return (
    <>
      <StructuredData data={graphJsonLd} />
      <ServiceDetailClient service={service} />
    </>
  );
}
