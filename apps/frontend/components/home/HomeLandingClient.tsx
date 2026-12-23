'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { OrbitingPlatformBadges } from '@/components/shared/OrbitingPlatformBadges';
import { HOME_SHOWCASE_BANNERS } from '@/lib/creatives-gallery-catalog';
import { ExitIntentOfferDrawer } from '@/components/marketing/ExitIntentOfferDrawer';
import { trackEvent } from '@/lib/analytics';

export function HomeLandingClient() {
  const {
    isAuthenticated,
    isDark,
    toggleTheme,
    handleLogin,
    isOpeningIdentity,
  } = useMarketingAuth({ redirectIfAuthenticated: false });

  const telemetryPillars = [
    {
      index: '01',
      label: 'Channel & Click Attribution',
      metric: 'fbclid · gclid · ttclid · UTM',
      title: 'Full-Funnel Source Normalization',
      description:
        'Classifies Meta Ads, Instagram, Google Ads, TikTok Ads, and organic referrals automatically while preserving every click ID and UTM token across HTTP 200 reverse proxies with zero URL stripping.',
    },
    {
      index: '02',
      label: 'ASN, Carrier & Threat Screening',
      metric: '<0.5ms Bloom Gate',
      title: 'Automated Reviewer & Datacenter Isolation',
      description:
        'Screens incoming ASN, ISP, residential vs. cellular carrier, Tor exit nodes, and Meta, Google, and ByteDance review subnets before serving a single byte of your offer page.',
    },
    {
      index: '03',
      label: 'Hardware & Browser Forensics',
      metric: '25+ Client Signals',
      title: 'Headless Bot & Timezone Spoof Detection',
      description:
        'Verifies WebGL GPU rasterizer, TouchPoints, WebDriver flags, Sec-Fetch headers, and IP-vs-browser timezone deltas to separate genuine buyers from automated crawlers.',
    },
    {
      index: '04',
      label: 'Conversion & Session Correlation',
      metric: 'Server-Side CAPI',
      title: 'End-to-End ROAS & Returning Visitor LTV',
      description:
        'Tracks unique vs. repeat visitor hashes and correlates Meta CAPI and Google server-side conversions directly against campaign, geo, ISP, and rule match outcomes.',
    },
  ];

  const deploymentStages = [
    {
      step: '01',
      title: 'Provision Your Smart Link',
      description:
        'Define your compliant safe page (URL, hosted HTML, or local file) alongside your primary offer endpoint.',
      spec: 'Custom CNAME or /r/:slug edge route',
    },
    {
      step: '02',
      title: 'Configure Rule & Threat Matrix',
      description:
        'Set geo, device, click-ID, and ASN policies with pre-loaded Meta, Google, TikTok, and datacenter threat feeds.',
      spec: 'Sub-5ms RAM + Bloom evaluation',
    },
    {
      step: '03',
      title: 'Attach Edge Gateway or Reverse Proxy',
      description:
        'Stream your target store or funnel transparently at HTTP 200 OK—keeping checkout flows, APIs, and cookies intact.',
      spec: 'Reverse Proxy · Edge Middleware · JS Tag',
    },
    {
      step: '04',
      title: 'Audit Telemetry & Dispatch CAPI',
      description:
        'Inspect live P95 edge latency, channel attribution, and fraud scores while firing deduplicated server-side conversions.',
      spec: 'Real-Time Forensics & CAPI Sync',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased selection:bg-primary-600 selection:text-white transition-colors duration-200">
      
      {/* Architectural Grid + Subtle Glow */}
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[440px] w-[760px] -translate-x-1/2 rounded-full bg-primary-600/12 dark:bg-primary-500/14 blur-[130px]" />

      {/* Minimalist Corporate Header */}
      <MarketingNavbar
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
      />

      {/* Hero Section */}
      <section className="relative pt-10 pb-12 sm:pt-16 sm:pb-16 md:pt-20 md:pb-20 overflow-hidden">
        {/* Crisp Hero Graph Grid + Subtle Blue Ambient Spotlight */}
        <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_85%_75%_at_50%_40%,#000_60%,transparent_100%)] pointer-events-none z-0" />
        <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 h-72 w-[90%] max-w-3xl rounded-full bg-primary-600/12 dark:bg-primary-500/16 blur-[100px] z-0" />

        {/* Translucent "CLOAKING" Architectural Watermark Behind Hero Card (Mobile & Desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1 sm:top-0 md:-top-3 flex items-center justify-center select-none overflow-hidden z-0"
        >
          <span className="text-[21vw] sm:text-[20vw] lg:text-[280px] xl:text-[310px] font-black tracking-[-0.05em] leading-none text-black/[0.11] dark:text-white/[0.10] uppercase whitespace-nowrap">
            CLOAKING
          </span>
        </div>

        <div className="relative z-10 container mx-auto px-4 sm:px-6 max-w-4xl">
          {/* Minimalist Frosted Glass Card with Subtle Translucent Blue Glow */}
          <div className="relative rounded-3xl border border-primary-500/25 dark:border-primary-400/25 bg-white/20 dark:bg-[#090c14]/25 backdrop-blur-sm px-5 py-10 sm:px-10 sm:py-14 md:px-14 md:py-16 text-center shadow-[0_0_55px_-18px_rgba(0,96,253,0.22)] dark:shadow-[0_0_65px_-18px_rgba(40,130,255,0.24)]">
            <h1 className="text-[28px] leading-[1.15] sm:text-[44px] sm:leading-[1.12] lg:text-[56px] lg:leading-[1.08] font-bold tracking-[-0.03em] text-zinc-950 dark:text-white max-w-3xl mx-auto mb-4 sm:mb-5">
              <span className="text-primary-600 dark:text-primary-400 block">
                Protect Your Ad Spend.
              </span>
              <span className="block mt-1.5 text-zinc-950 dark:text-white text-[22px] leading-[1.2] sm:text-3xl lg:text-[40px] font-semibold tracking-[-0.02em]">
                Scale Every Winning Campaign.
              </span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-zinc-600 dark:text-zinc-400 font-normal leading-relaxed max-w-2xl mx-auto mb-7 sm:mb-9">
              Built for Meta Ads, Google Ads, and TikTok media buyers. Shield your ad accounts from review bots, spy tools, and click fraud in under 5ms—while routing real buyers straight to your highest-converting offers.
            </p>

            {/* Primary + Free Tool Path (Phone-first clarity) */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  href="/traffic-director/links"
                  onClick={() => trackEvent('cta_clicked', { location: 'hero_dashboard' })}
                  className="btn-primary"
                >
                  <span>Launch Platform Dashboard</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    trackEvent('signup_started', { location: 'hero_cta' });
                    handleLogin();
                  }}
                  disabled={isOpeningIdentity}
                  className="btn-primary"
                >
                  <span>Get Started</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </button>
              )}
              <Link
                href="/utm-builder"
                onClick={() => trackEvent('cta_clicked', { location: 'hero_free_tool' })}
                className="btn-secondary"
              >
                <span>Try Free UTM Builder</span>
              </Link>
            </div>
            <p className="mt-5 font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Sub-5ms edge evaluation &middot; HTTP 200 reverse proxy &middot; AES-256-GCM Server CAPI &middot; From $24/mo (~₹2,000)
            </p>
          </div>
        </div>

        {/* Full-Width Edge-to-Edge Official Platform Marquee */}
        <OrbitingPlatformBadges />
      </section>

      {/* Enterprise Telemetry & Tracking Architecture */}
      <section
        id="tracks"
        className="py-20 md:py-28 border-t border-zinc-200/80 dark:border-white/10 bg-white/70 dark:bg-zinc-950/40"
      >
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
                Edge Telemetry &amp; Attribution
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                What 180 Traffic Director Tracks
              </h2>
            </div>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-md leading-relaxed">
              Deterministic signal inspection across every click, network ASN, and conversion event—engineered for institutional media buying.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {telemetryPillars.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-7 sm:p-8 flex flex-col justify-between hover:border-primary-500/40 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-zinc-200/70 dark:border-white/10">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                      {item.index} &middot; {item.label}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {item.metric}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white mb-3">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 flex justify-center sm:justify-start">
            <Link
              href="/capabilities"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
            >
              <span>Explore full technical &amp; traffic precision architecture</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Enterprise Deployment Workflow */}
      <section
        id="playbook"
        className="py-20 md:py-28 border-t border-zinc-200/80 dark:border-white/10"
      >
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
                Deployment Workflow
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-tight">
                From Ad Click to Verified Conversion
              </h2>
            </div>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-md leading-relaxed">
              Four deterministic stages from provisioning your protected domain to streaming real-time server-side conversions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {deploymentStages.map((stage) => (
              <div
                key={stage.step}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400">
                      STAGE {stage.step}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-primary-600/80" />
                  </div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white mb-2">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-5">
                    {stage.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-zinc-200/70 dark:border-white/10">
                  <span className="font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {stage.spec}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Managed Services & Masterclasses Cross-Link */}
      <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-7 sm:p-10 space-y-7">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400">
                Growth Services &amp; Masterclass
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                Done-For-You Ads Scaling, Server CAPI &amp; Operator Training
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Hire our performance engineers to manage your Meta &amp; Google campaigns, CRO funnels, and Server-Side CAPI—or train your in-house team with our step-by-step ₹999 masterclass on ad approvals, creatives, and scaling.
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href="/services"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-700 px-6 py-3 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-primary-600/20 transition whitespace-nowrap"
              >
                <span>Explore Services &amp; Courses</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Highlighted Creative Track Previews */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-zinc-200/70 dark:border-white/10">
            {HOME_SHOWCASE_BANNERS.map((banner) => (
              <Link
                key={banner.id}
                href={banner.scope === 'course' ? '/courses' : '/services'}
                className="group rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] overflow-hidden hover:border-primary-500/40 transition"
              >
                <div className="aspect-[16/9] overflow-hidden bg-zinc-100 dark:bg-[#0d1018]">
                  <img
                    src={banner.src}
                    alt={banner.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-zinc-950 dark:text-white truncate group-hover:text-primary-600 dark:group-hover:text-primary-400 transition">
                      {banner.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {banner.badge}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-primary-600 shrink-0 transition" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Enterprise Bottom CTA */}
      <section className="py-16 md:py-24 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-8 sm:p-14 text-center">
          <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[260px] bg-primary-600/10 blur-[100px] rounded-full -z-10" />
          <div className="max-w-2xl mx-auto">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-3">
              Sovereign Edge Architecture
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-950 dark:text-white mb-4">
              Built for High-Volume Performance Advertisers
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed mb-8">
              Protect ad accounts, eliminate bot click waste, and keep every checkout and conversion signal intact on your own domain.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link href="/traffic-director/links" className="btn-primary">
                  <span>Open Dashboard</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={isOpeningIdentity}
                  className="btn-primary"
                >
                  <span>Get Started</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </button>
              )}
              <Link href="/capabilities" className="btn-secondary">
                <span>Read Architecture Overview</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stack Consolidation Strip */}
      <section className="py-12 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-9 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-1.5">
                Stack Consolidation
              </p>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
                One Workspace Replacing Five Separate Tools
              </h2>
            </div>
            <Link
              href="/vs"
              className="text-xs sm:text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline whitespace-nowrap"
            >
              Compare vs Stape, RedTrack &amp; Voluum →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            {[
              { name: 'Link Tracker', replaces: 'External redirect trackers' },
              { name: 'Bot & ASN Shield', replaces: 'Standalone filter add-ons' },
              { name: 'Server Meta CAPI', replaces: 'Separate sGTM / Gateway host' },
              { name: '180 Forms', replaces: 'Disconnected form builders' },
              { name: 'Metadata Cleaner', replaces: 'Manual EXIF/C2PA scripts' },
            ].map((slot) => (
              <div
                key={slot.name}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-zinc-50/70 dark:bg-[#141722] p-4"
              >
                <p className="font-bold text-zinc-950 dark:text-white">{slot.name}</p>
                <p className="text-zinc-500 dark:text-zinc-400 mt-1">{slot.replaces}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <MarketingFooter />
      <ExitIntentOfferDrawer source="home_exit" />
    </div>
  );
}
