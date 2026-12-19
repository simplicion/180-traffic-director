import React from 'react';
import { OfferingDetailManager } from '@/components/offerings/OfferingDetailManager';

export function generateStaticParams() {
  return [
    { slug: 'end-to-end-meta-ads-management' },
    { slug: 'compliant-high-scrutiny-advertising' },
    { slug: 'tracking-capi-attribution-setup' },
    { slug: 'performance-creative-ad-scripting' },
    { slug: 'landing-page-cro-funnel-build' },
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
