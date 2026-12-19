import React from 'react';
import { OfferingDetailManager } from '@/components/offerings/OfferingDetailManager';

export function generateStaticParams() {
  return [
    { slug: 'meta-ads-mastery-bootcamp' },
    { slug: 'creative-hooks-and-compliance-masterclass' },
  ];
}

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <OfferingDetailManager offeringType="course" slug={slug} />;
}
