import React from 'react';
import { OfferingDetailManager } from '@/components/offerings/OfferingDetailManager';

export function generateStaticParams() {
  return [
    { slug: 'end-to-end-meta-ads-management' },
    { slug: 'performance-creative-and-funnel-build' },
    { slug: 'compliant-high-scrutiny-advertising' },
    { slug: 'account-audit-policy-recovery' },
  ];
}

export default async function AdminServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <OfferingDetailManager offeringType="service" slug={slug} />;
}
