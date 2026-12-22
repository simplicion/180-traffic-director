import type { Metadata } from 'next';
import CoursesCatalogClient from './_components/CoursesCatalogClient';
import { COURSE_OFFERINGS } from '@/lib/offerings-catalog';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');

export const metadata: Metadata = {
  title:
    '180 Advertising Masterclass (₹999 English & Hindi) — Ad Approvals, Creatives, Website Cloaking & Lead/Sales Generation',
  description:
    'One complete ₹999 English & Hindi masterclass covering Meta & Google ad approvals, image & video creatives, website edge cloaking & bot filtering, Nutra/Sexual Wellness/Health vertical rules, Lead Generation, and Sales Generation with Server CAPI.',
  keywords: [
    'meta ads approval course english hindi',
    'image and video creatives course',
    'website cloaking and bot shielding training',
    'nutra wellness health ads compliance',
    'lead generation and sales generation course',
    '180 advertising masterclass',
  ],
  alternates: {
    canonical: `${BASE_URL}/courses`,
  },
  openGraph: {
    title: 'All-in-One Advertising & Growth Masterclass (₹999 English & Hindi) | 180 Traffic Director',
    description:
      'Learn Ad Approvals, Image & Video Creatives, Website Edge Cloaking, High-Scrutiny Health/Wellness Ads, Lead Generation & Sales Generation in one ₹999 English & Hindi course.',
    url: `${BASE_URL}/courses`,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'All-in-One Advertising Masterclass (₹999 English & Hindi) | 180 Traffic Director',
    description:
      'Ad approvals, creatives, website edge cloaking, nutra/wellness rules, lead gen & sales scaling in English & Hindi.',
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

