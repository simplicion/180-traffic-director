'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Maximize2, X } from 'lucide-react';
import type { CreativeBannerItem } from '@/lib/creatives-gallery-catalog';

export interface CreativeShowcaseFilter {
  id: string;
  label: string;
  count?: number;
}

interface CreativeShowcaseGalleryProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  items: CreativeBannerItem[];
  filters?: CreativeShowcaseFilter[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
  actionLabel?: string;
  onItemAction: (item: CreativeBannerItem) => void;
  columns?: 2 | 3 | 4;
  autoScroll?: boolean;
}

export function CreativeShowcaseGallery({
  eyebrow,
  heading,
  description,
  items,
  filters,
  activeFilter,
  onFilterChange,
  actionLabel = 'Get Now',
  onItemAction,
  columns = 4,
  autoScroll = false,
}: CreativeShowcaseGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    setLightboxIndex(null);
  }, [activeFilter, items.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % items.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + items.length) % items.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, items.length]);

  const activeLightbox =
    lightboxIndex !== null ? items[lightboxIndex] ?? null : null;

  const gridColsClass =
    columns === 2
      ? 'lg:grid-cols-2'
      : columns === 3
        ? 'lg:grid-cols-3'
        : 'lg:grid-cols-4';

  return (
    <>
      <div className="w-full border-y border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] px-3 sm:px-6 py-6 sm:py-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            {eyebrow && (
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                {eyebrow}
              </p>
            )}
            <h2 className="text-xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
              {heading}
            </h2>
            {description && (
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          {filters && filters.length > 0 && onFilterChange && (
            <div className="flex flex-wrap items-center gap-2">
              {filters.map((f) => {
                const active = activeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onFilterChange(f.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#141722] text-zinc-700 dark:text-zinc-300 hover:border-primary-500/40'
                    }`}
                  >
                    <span>{f.label}</span>
                    {typeof f.count === 'number' && (
                      <span
                        className={`font-mono text-[10px] px-1.5 rounded-full ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-zinc-200/70 dark:bg-white/10 text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {f.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {autoScroll ? (
          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)] pb-1">
            <div className="animate-marquee-ltr flex items-stretch gap-4">
              {[0, 1].map((dupIdx) => {
                const halfItems = items.length < 4 ? [...items, ...items] : items;
                return (
                  <div key={dupIdx} className="flex items-stretch gap-4 pr-4">
                    {halfItems.map((item, copyIdx) => {
                      const originalIdx = copyIdx % items.length;
                      return (
                        <article
                          key={`${item.id}-${dupIdx}-${copyIdx}`}
                          onClick={() => setLightboxIndex(originalIdx)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setLightboxIndex(originalIdx);
                            }
                          }}
                          className="group w-[290px] sm:w-[330px] shrink-0 flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#141722] overflow-hidden shadow-sm hover:border-primary-500/50 hover:shadow-md transition-all cursor-pointer"
                        >
                          {/* Clean Light Top Strip */}
                          <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-zinc-50/80 dark:bg-[#181c29] border-b border-zinc-200/70 dark:border-white/10">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300 truncate">
                              {item.badge}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 group-hover:text-primary-600 dark:group-hover:text-primary-400 shrink-0">
                              <Maximize2 className="w-2.5 h-2.5" />
                              <span>Zoom</span>
                            </span>
                          </div>

                          {/* Clean Uncropped Creative Image */}
                          <div className="aspect-[16/9] w-full bg-zinc-50 dark:bg-[#0d1018] p-1.5 overflow-hidden border-b border-zinc-200/70 dark:border-white/10 flex items-center justify-center">
                            <img
                              src={item.src}
                              alt={item.title}
                              loading="lazy"
                              className="w-full h-full object-contain rounded-lg transition-transform duration-500 group-hover:scale-[1.02]"
                            />
                          </div>

                          {/* Concise Caption & Action */}
                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1">
                              <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition leading-snug line-clamp-1">
                                {item.title}
                              </h3>
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug line-clamp-2">
                                {item.subtitle}
                              </p>
                            </div>

                            <div className="pt-2.5 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                Click to inspect
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onItemAction(item);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-primary-600 hover:bg-primary-700 px-3 py-1.5 text-[11px] font-bold text-white transition cursor-pointer shrink-0"
                              >
                                <span>{actionLabel}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        <div
          className={`flex flex-row gap-4 overflow-x-auto snap-x snap-mandatory pb-2 lg:grid ${gridColsClass} lg:gap-4 lg:overflow-visible [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
        >
          {items.map((item, idx) => (
            <article
              key={item.id}
              onClick={() => setLightboxIndex(idx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLightboxIndex(idx);
                }
              }}
              className="group w-[82%] sm:w-[60%] shrink-0 snap-start lg:w-auto flex flex-col rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#141722] overflow-hidden shadow-sm hover:border-primary-500/50 hover:shadow-md transition-all cursor-pointer"
            >
              {/* Clean Light Top Strip */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-zinc-50/80 dark:bg-[#181c29] border-b border-zinc-200/70 dark:border-white/10">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300 truncate">
                  {item.badge}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 group-hover:text-primary-600 dark:group-hover:text-primary-400 shrink-0">
                  <Maximize2 className="w-2.5 h-2.5" />
                  <span>Zoom</span>
                </span>
              </div>

              {/* Clean Uncropped Creative Image */}
              <div className="aspect-[16/9] w-full bg-zinc-50 dark:bg-[#0d1018] p-1.5 overflow-hidden border-b border-zinc-200/70 dark:border-white/10 flex items-center justify-center">
                <img
                  src={item.src}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-contain rounded-lg transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>

              {/* Concise Caption & Action */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition leading-snug line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug line-clamp-2">
                    {item.subtitle}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Click to inspect
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onItemAction(item);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary-600 hover:bg-primary-700 px-3 py-1.5 text-[11px] font-bold text-white transition cursor-pointer shrink-0"
                  >
                    <span>{actionLabel}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {activeLightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-3xl border border-white/15 bg-white dark:bg-[#0d0f16] text-zinc-950 dark:text-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-white/10">
              <div className="min-w-0">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  {activeLightbox.badge}
                </span>
                <h4 className="text-base sm:text-lg font-extrabold truncate">
                  {activeLightbox.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close creative lightbox"
                className="p-2 rounded-xl border border-zinc-200 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-zinc-100 dark:bg-black/60 flex items-center justify-center p-3 sm:p-6 max-h-[70vh] overflow-auto">
              <img
                src={activeLightbox.src}
                alt={activeLightbox.title}
                className="max-h-[60vh] w-auto rounded-xl border border-zinc-200 dark:border-white/10 object-contain"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[#10131c]">
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-xl">
                {activeLightbox.subtitle}
              </p>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null
                        ? 0
                        : (prev - 1 + items.length) % items.length
                    )
                  }
                  className="p-2 rounded-xl border border-zinc-200 dark:border-white/15 hover:bg-zinc-200/70 dark:hover:bg-white/10 transition cursor-pointer"
                  aria-label="Previous creative"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % items.length
                    )
                  }
                  className="p-2 rounded-xl border border-zinc-200 dark:border-white/15 hover:bg-zinc-200/70 dark:hover:bg-white/10 transition cursor-pointer"
                  aria-label="Next creative"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const current = activeLightbox;
                    setLightboxIndex(null);
                    onItemAction(current);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
                >
                  <span>{actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
