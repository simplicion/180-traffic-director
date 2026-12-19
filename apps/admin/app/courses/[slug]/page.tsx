import React from 'react';
import { OfferingDetailManager } from '@/components/offerings/OfferingDetailManager';

export function generateStaticParams() {
  return [
    { slug: 'meta-ads-mastery-bootcamp' },
    { slug: 'server-side-capi-attribution-course' },
    { slug: 'creative-hooks-ad-psychology-course' },
    { slug: 'compliant-advertising-policy-playbook' },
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
