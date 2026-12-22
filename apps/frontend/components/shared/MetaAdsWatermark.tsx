'use client';

import React from 'react';

interface MetaAdsWatermarkProps {
  className?: string;
}

export function MetaAdsWatermark({ className = '' }: MetaAdsWatermarkProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none inline-flex items-center gap-2.5 sm:gap-3 select-none opacity-100 ${className}`}
    >
      <svg
        className="w-8 h-8 sm:w-11 sm:h-11 lg:w-12 lg:h-12 shrink-0 text-[#0866FF] dark:text-[#4F9CF9]"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M16.92 5.25c-2.06 0-3.56 1.38-4.92 3.39-1.36-2.01-2.86-3.39-4.92-3.39C3.59 5.25 1 8.43 1 12.7c0 3.74 2.13 6.05 4.86 6.05 1.88 0 3.19-1.08 4.92-3.83l1.22-1.95 1.22 1.95c1.73 2.75 3.04 3.83 4.92 3.83 2.73 0 4.86-2.31 4.86-6.05 0-4.27-2.59-7.45-6.08-7.45zm-11.06 11.2c-1.48 0-2.56-1.35-2.56-3.75 0-2.97 1.48-5.15 3.78-5.15 1.46 0 2.57 1.13 3.91 3.31l.13.21-.94 1.52c-1.46 2.34-2.46 3.86-4.32 3.86zm12.28 0c-1.86 0-2.86-1.52-4.32-3.86l-.94-1.52.13-.21c1.34-2.18 2.45-3.31 3.91-3.31 2.3 0 3.78 2.18 3.78 5.15 0 2.4-1.08 3.75-2.56 3.75z" />
      </svg>
      <span className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-[-0.04em] leading-none text-zinc-900 dark:text-white uppercase whitespace-nowrap">
        META ADS
      </span>
    </div>
  );
}
