import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CourseDetailClient from '../_components/CourseDetailClient';
import {
  COURSE_OFFERINGS,
  getCourseBySlug,
} from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export function generateStaticParams() {
  return COURSE_OFFERINGS.map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) {
    return {
      title: 'Course Not Found | 180 Traffic Director',
    };
  }

  return {
    title: course.seoTitle,
    description: course.seoDescription,
    keywords: course.keywords,
    alternates: {
      canonical: `${BASE_URL}/courses/${course.slug}`,
    },
    openGraph: {
      title: course.seoTitle,
      description: course.seoDescription,
      url: `${BASE_URL}/courses/${course.slug}`,
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: course.title,
      description: course.seoDescription,
    },
  };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = getCourseBySlug(slug);
  if (!course) {
    notFound();
  }

  const courseJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.seoDescription,
    url: `${BASE_URL}/courses/${course.slug}`,
    inLanguage: ['en', 'hi'],
    educationalLevel: course.skillLevel,
    provider: {
      '@type': 'Organization',
      name: 'SIMPLICION PRIVATE LIMITED (180 Advertising Masterclass)',
      sameAs: BASE_URL,
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: course.priceInr.replace(/[^\d]/g, ''),
      availability: 'https://schema.org/InStock',
      url: `${BASE_URL}/courses/${course.slug}`,
    },
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: course.faqs.map((faq) => ({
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <CourseDetailClient course={course} />
    </>
  );
}

