'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { ToolUpsellBanner } from '@/components/marketing/ToolUpsellBanner';
import CreativeSanitizerWorkbench from '@/components/creative-sanitizer/CreativeSanitizerWorkbench';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

export default function CreativeSanitizerClient() {
  const auth = useMarketingAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100">
      <MarketingNavbar {...auth} />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Hero Header */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs font-semibold text-violet-600 dark:text-violet-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Free Privacy &amp; Ad Creative Sanitizer (Images + Video)</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Ad Creative Metadata Remover &amp; Variant Studio
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            Inspect and strip hidden EXIF camera logs, GPS coordinates, Adobe XMP edit history, IPTC attribution,
            PNG AI prompts, and C2PA manifests from image and video creatives. Images sanitize locally in your browser
            with zero server uploads; videos support both browser re-encoding and bitexact FFmpeg MP4 scrubbing.
          </p>
        </section>

        <CreativeSanitizerWorkbench />

        {/* Educational Crawlable SEO Documentation */}
        <section className="pt-6 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-zinc-600 dark:text-zinc-400">
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              What Hidden Metadata Lives in Ad Creatives?
            </h2>
            <p>
              Cameras, design suites, and AI image generators embed EXIF camera serials, GPS coordinates, Adobe XMP
              DocumentID edit trees, PNG text prompt chunks, and C2PA Content Credentials directly inside JPEG,
              PNG, WebP, and MP4/MOV headers.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Metadata Stripping vs. Perceptual Hashing (PDQ &amp; TMK)
            </h2>
            <p>
              Removing file headers changes the cryptographic SHA-256 digest and eliminates tool/GPS trails, while
              visual perceptual hashes (dHash, pHash, PDQ, TMK) measure actual rendered pixel and frame gradients.
              Clean re-encoding with subtle grain, crop shift, and color normalization refreshes both container structure
              and visual signatures.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Compliance &amp; Privacy Best Practices
            </h2>
            <p>
              Use metadata sanitization for privacy protection, asset hygiene, broken ICC color fixes, and clean A/B
              creative variation testing. Always ensure rendered text overlays, spoken audio, and landing pages comply
              with advertising network policies.
            </p>
          </div>
        </section>
      </main>

      <ToolUpsellBanner
        toolSlug="metadata-remover"
        headline="Want Clean Creatives + Protected Funnels + Server Meta CAPI?"
        body="Go beyond metadata cleaning. Scale campaigns with Creative Cloaking Frames, sub-5ms bot screening, and deduplicated Meta CAPI attribution — or learn our full workflow in the ₹999 Masterclass."
        primaryLabel="Explore Plans"
        primaryHref="/pricing"
      />

      <MarketingFooter />
    </div>
  );
}
