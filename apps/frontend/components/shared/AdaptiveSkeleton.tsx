'use client';

import React from 'react';

export type AdaptiveSkeletonVariant =
  | 'auto'
  | 'page'
  | 'dashboard'
  | 'analytics'
  | 'table'
  | 'card-grid'
  | 'modal'
  | 'drawer'
  | 'sidebar'
  | 'form'
  | 'list';

export interface AdaptiveSkeletonProps {
  /** Adapts the skeleton structure to match the target UI container */
  variant?: AdaptiveSkeletonVariant;
  /** Number of list/table/form rows to render */
  rows?: number;
  /** Number of columns for table or grid layouts */
  columns?: number;
  /** Number of cards for card-grid or KPI rows */
  cards?: number;
  /** Whether to include a header skeleton bar */
  hasHeader?: boolean;
  /** Compact density for drawers, modals, and sidebars */
  compact?: boolean;
  /** Optional className merged on outer wrapper */
  className?: string;
  /** When false, renders children directly instead of skeleton */
  loading?: boolean;
  /** Optional children for auto-wrapping loading states */
  children?: React.ReactNode;
}

function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-xl bg-zinc-200/80 dark:bg-white/[0.08] ${className}`}
    />
  );
}

/**
 * Single Universal Adaptive Skeleton Loader
 * Automatically adapts to pages, dashboards, analytics matrices, tables,
 * modals, drawers, sidebars, forms, and card grids using centralized theme tokens.
 */
export function AdaptiveSkeleton({
  variant = 'auto',
  rows = 5,
  columns = 4,
  cards = 4,
  hasHeader = true,
  compact = false,
  className = '',
  loading = true,
  children,
}: AdaptiveSkeletonProps) {
  if (!loading) {
    return <>{children}</>;
  }

  const surfaceClass =
    'rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]';

  if (variant === 'sidebar') {
    return (
      <div className={`flex flex-col gap-3 p-3 ${className}`} aria-busy="true" aria-label="Loading navigation">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <SkeletonBlock className="w-8 h-8 rounded-lg shrink-0" />
          <SkeletonBlock className="h-4 w-28" />
        </div>
        <div className="space-y-1.5 pt-2">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-2.5 px-2 py-2">
              <SkeletonBlock className="w-4 h-4 rounded-md shrink-0" />
              <SkeletonBlock className={`h-3.5 ${i % 2 === 0 ? 'w-28' : 'w-20'}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'modal' || variant === 'drawer') {
    const isDrawer = variant === 'drawer';
    return (
      <div
        className={`flex flex-col gap-4 ${isDrawer ? 'p-5' : 'p-6'} ${className}`}
        aria-busy="true"
        aria-label={`Loading ${variant}`}
      >
        {hasHeader && (
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200/80 dark:border-white/10">
            <div className="space-y-2">
              <SkeletonBlock className="h-5 w-44" />
              <SkeletonBlock className="h-3 w-64" />
            </div>
            <SkeletonBlock className="w-8 h-8 rounded-lg shrink-0" />
          </div>
        )}
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className={compact ? 'h-9 w-full' : 'h-10 w-full'} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200/80 dark:border-white/10">
          <SkeletonBlock className="h-9 w-20 rounded-full" />
          <SkeletonBlock className="h-9 w-28 rounded-full bg-primary-600/15 dark:bg-primary-500/20" />
        </div>
      </div>
    );
  }

  if (variant === 'table') {
    return (
      <div className={`${surfaceClass} overflow-hidden ${className}`} aria-busy="true" aria-label="Loading table">
        {hasHeader && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-zinc-200/80 dark:border-white/10">
            <SkeletonBlock className="h-5 w-40" />
            <div className="flex items-center gap-2">
              <SkeletonBlock className="h-8 w-28 rounded-full" />
              <SkeletonBlock className="h-8 w-24 rounded-full" />
            </div>
          </div>
        )}
        <div className="divide-y divide-zinc-200/60 dark:divide-white/5">
          {Array.from({ length: rows }).map((_, rIdx) => (
            <div key={rIdx} className="flex items-center gap-4 px-4 py-3.5">
              {Array.from({ length: columns }).map((__, cIdx) => (
                <SkeletonBlock
                  key={cIdx}
                  className={`h-3.5 ${cIdx === 0 ? 'w-1/4' : cIdx === columns - 1 ? 'w-16 ml-auto' : 'flex-1'}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'form') {
    return (
      <div className={`${surfaceClass} p-5 sm:p-6 space-y-4 ${className}`} aria-busy="true" aria-label="Loading form">
        {hasHeader && <SkeletonBlock className="h-6 w-48 mb-2" />}
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <SkeletonBlock className="h-3 w-28" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
        ))}
        <SkeletonBlock className="h-10 w-36 rounded-full bg-primary-600/15 dark:bg-primary-500/20" />
      </div>
    );
  }

  if (variant === 'card-grid' || variant === 'list') {
    const isList = variant === 'list';
    return (
      <div
        className={`${isList ? 'flex flex-col gap-3' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'} ${className}`}
        aria-busy="true"
        aria-label="Loading items"
      >
        {Array.from({ length: isList ? rows : cards }).map((_, i) => (
          <div key={i} className={`${surfaceClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-5 w-36" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <SkeletonBlock className="h-3.5 w-full" />
            <SkeletonBlock className="h-3.5 w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'analytics') {
    return (
      <div className={`space-y-5 ${className}`} aria-busy="true" aria-label="Loading analytics">
        {hasHeader && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-9 w-24 rounded-full" />
              ))}
            </div>
            <SkeletonBlock className="h-9 w-32 rounded-full" />
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${surfaceClass} p-4 space-y-2.5`}>
              <SkeletonBlock className="h-3 w-20" />
              <SkeletonBlock className="h-7 w-16" />
              <SkeletonBlock className="h-2.5 w-24" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className={`${surfaceClass} p-5 lg:col-span-2 space-y-3`}>
            <SkeletonBlock className="h-5 w-52" />
            <SkeletonBlock className="h-52 w-full" />
          </div>
          <div className={`${surfaceClass} p-5 space-y-3`}>
            <SkeletonBlock className="h-5 w-40" />
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-7 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Default: 'auto' | 'dashboard' | 'page'
  return (
    <div className={`space-y-6 ${className}`} aria-busy="true" aria-label="Loading content">
      {hasHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBlock className="h-7 w-56" />
            <SkeletonBlock className="h-4 w-80 max-w-full" />
          </div>
          <SkeletonBlock className="h-10 w-36 rounded-full bg-primary-600/15 dark:bg-primary-500/20" />
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className={`${surfaceClass} p-5 space-y-2.5`}>
            <SkeletonBlock className="h-3.5 w-24" />
            <SkeletonBlock className="h-7 w-20" />
            <SkeletonBlock className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className={`${surfaceClass} p-5 space-y-3`}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <SkeletonBlock className="w-9 h-9 rounded-xl shrink-0" />
            <div className="flex-1 space-y-1.5">
              <SkeletonBlock className="h-4 w-48 max-w-full" />
              <SkeletonBlock className="h-3 w-72 max-w-full" />
            </div>
            <SkeletonBlock className="h-7 w-20 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
