import type { Metadata } from 'next';
import CoursesCatalogClient from './_components/CoursesCatalogClient';
import { COURSE_OFFERINGS } from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: '180 Advertising Masterclass — Meta Ads, Server CAPI & Creative Strategy Courses',
  description:
    'Hands-on Meta Ads scaling bootcamp, Server-Side Conversions API (CAPI) lab, Hinglish UGC creative hook strategy, and advertising compliance courses by 180 Traffic Director.',
  keywords: [
    'meta ads course india',
    'facebook ads masterclass',
    'conversions api training course',
    'performance marketing course hinglish',
    'ugc ad script copywriting course',
    '180 advertising masterclass',
  ],
  alternates: {
    canonical: `${BASE_URL}/courses`,
  },
  openGraph: {
    title: '180 Advertising Masterclass — Performance Ads & Tracking Courses',
    description:
      'Operator-led courses in Meta Ads scaling, Pixel + Server CAPI deduplication, creative hooks, and ad policy compliance.',
    url: `${BASE_URL}/courses`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '180 Advertising Masterclass | 180 Traffic Director',
    description:
      'Learn modern Meta Ads architecture, Server-Side CAPI, and high-CTR creative scripting.',
  },
};

const COURSES_ITEM_LIST_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: '180 Advertising Masterclass Catalog',
  url: `${BASE_URL}/courses`,
  itemListElement: COURSE_OFFERINGS.map((course, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'Course',
      name: course.title,
      description: course.seoDescription,
      url: `${BASE_URL}/courses/${course.slug}`,
      provider: {
        '@type': 'Organization',
        name: '180 Traffic Director Academy',
        sameAs: BASE_URL,
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: course.priceInr.replace(/[^\d]/g, ''),
        category: course.category,
      },
    },
  })),
};

export default function CoursesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(COURSES_ITEM_LIST_JSON_LD) }}
      />
      <CoursesCatalogClient />
    </>
  );
}

