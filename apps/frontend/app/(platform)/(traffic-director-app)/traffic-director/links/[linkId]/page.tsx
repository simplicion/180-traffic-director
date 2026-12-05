import React, { Suspense } from 'react';
import LinkDetailClient from './LinkDetailClient';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';

export function generateStaticParams() {
  return [{ linkId: 'default' }];
}

export default function Page() {
  return (
    <Suspense fallback={<AdaptiveSkeleton variant="analytics" />}>
      <LinkDetailClient />
    </Suspense>
  );
}
