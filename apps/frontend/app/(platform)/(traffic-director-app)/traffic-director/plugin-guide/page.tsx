'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PluginSetupGuideView } from '@/components/platform/PluginSetupGuideView';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';

function PluginGuideInner() {
  const searchParams = useSearchParams();
  const platform = searchParams?.get('platform') || null;
  return <PluginSetupGuideView initialPlatform={platform} />;
}

export default function PluginGuidePage() {
  return (
    <Suspense fallback={<AdaptiveSkeleton variant="analytics" />}>
      <PluginGuideInner />
    </Suspense>
  );
}
