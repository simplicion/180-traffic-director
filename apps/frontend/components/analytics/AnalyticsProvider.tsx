'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureTouchAttribution, trackEvent } from '@/lib/analytics';

export function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    const touch = captureTouchAttribution();
    trackEvent('page_viewed', {
      ai_assistant: touch?.ai_assistant || undefined,
    });
  }, [pathname]);

  return null;
}
