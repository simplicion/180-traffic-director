import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ServiceDetailClient from '../_components/ServiceDetailClient';
import {
  SERVICE_OFFERINGS,
  getServiceBySlug,
} from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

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
      canonical: `${BASE_URL}/services/${service.slug}`,
    },
    openGraph: {
      title: service.seoTitle,
      description: service.seoDescription,
      url: `${BASE_URL}/services/${service.slug}`,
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

  const serviceJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    serviceType: service.category,
    description: service.seoDescription,
    url: `${BASE_URL}/services/${service.slug}`,
    provider: {
      '@type': 'Organization',
      name: 'SIMPLICION PRIVATE LIMITED (180 Traffic Director)',
      url: BASE_URL,
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: service.priceInr.replace(/[^\d]/g, ''),
      availability: 'https://schema.org/InStock',
      url: `${BASE_URL}/services/${service.slug}`,
    },
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: service.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <ServiceDetailClient service={service} />
    </>
  );
}

