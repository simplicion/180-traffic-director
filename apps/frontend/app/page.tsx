'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  GitFork, ShieldCheck, Zap, Globe, Smartphone, Activity, 
  ArrowRight, CheckCircle2, Lock, Terminal, Shield, RefreshCw,
  Server, Cpu, Play, Check, ChevronDown, Sparkles, ExternalLink,
  Users, Bot, Layers
} from 'lucide-react';
import { use180Identity } from '../lib/identity';
import { getAuthToken } from '../lib/api';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { OrbitingPlatformBadges } from '@/components/shared/OrbitingPlatformBadges';
import { SimulationMetricsCard } from '@/components/shared/SimulationMetricsCard';

export default function TrafficDirectorLandingPage() {
  const { launch180Identity, isOpeningIdentity } = use180Identity();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [activeHeroTab, setActiveHeroTab] = useState<'track' | 'analyze' | 'optimize' | 'scale'>('track');

  const [isDev, setIsDev] = useState<boolean>(false);
  const [isDevLoggingIn, setIsDevLoggingIn] = useState<boolean>(false);

  const handleLogin = () => {
    launch180Identity({
      clientId: process.env.NEXT_PUBLIC_180_CLIENT_ID || '',
      authServerUrl: process.env.NEXT_PUBLIC_180_AUTH_URL || '',
      redirectUri: typeof window !== 'undefined'
        ? `${window.location.origin}/callback`
        : process.env.NEXT_PUBLIC_APP_URL
        ? `${process.env.NEXT_PUBLIC_APP_URL}/callback`
        : '/callback',
      onSuccess: async (res: any) => {
        let token = res?.authToken || res?.accessToken || res?.token;
        if (!token && res?.code) {
          try {
            const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '') || (typeof window !== 'undefined' ? window.location.origin : '');
            const tokenRes = await fetch(`${apiBase}/oauth/exchange`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                code: res.code,
                client_id: process.env.NEXT_PUBLIC_180_CLIENT_ID || '',
                redirect_uri: window.location.origin + '/callback',
              }),
            });
            const data = await tokenRes.json();
            token = data?.access_token || data?.token;
            if (data?.user) res.user = data.user;
          } catch (_) {}
        }
        if (token) {
          localStorage.setItem('platform_auth_token', token);
          localStorage.setItem('token', token);
          const isProd = window.location.protocol === 'https:';
          document.cookie = `platform_auth_token=${token}; path=/; max-age=604800; SameSite=Lax${isProd ? '; Secure' : ''}`;
          if (res?.user) {
            localStorage.setItem('user', JSON.stringify(res.user));
          }
          window.location.href = '/traffic-director/links';
        }
      },
      onError: (err: any) => {
        console.error('180 Identity Sign-In Error:', err);
      }
    });
  };

  const handleDevLogin = async () => {
    try {
      setIsDevLoggingIn(true);
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '') || (typeof window !== 'undefined' ? window.location.origin : '');
      const res = await fetch(`${apiBase}/oauth/dev-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data?.success && data?.token) {
        localStorage.setItem('platform_auth_token', data.token);
        localStorage.setItem('token', data.token);
        const isProd = window.location.protocol === 'https:';
        const secureAttr = isProd ? '; Secure' : '';
        document.cookie = `platform_auth_token=${data.token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
        if (data.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
        }
        window.location.href = '/traffic-director/links';
      } else {
        alert(data?.error || 'Failed to authenticate dev user');
      }
    } catch (e: any) {
      alert(`Dev login error: ${e.message}`);
    } finally {
      setIsDevLoggingIn(false);
    }
  };

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      setIsAuthenticated(true);
      window.location.href = '/traffic-director/links';
      return;
    }
    setIsAuthenticated(false);

    if (typeof window !== 'undefined') {
      setIsDev(process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true');
    }

    if (typeof window !== 'undefined' && window.location.search.includes('login=true')) {
      handleLogin();
    }

    const storedTheme = localStorage.getItem('180_theme');
    const isDarkMode = storedTheme ? storedTheme === 'dark' : false;
    setIsDark(isDarkMode);
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('180_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('180_theme', 'light');
    }
  };

  const heroTabContent = {
    track: {
      headline: 'Everything Starts Here',
      description: '180 Traffic Director is your single source of truth for marketing attribution. Connecting every channel, campaign, and touchpoint in real time with the sub-5ms precision your business demands.',
    },
    analyze: {
      headline: 'Inspect Every Click In-Depth',
      description: 'Uncover 25+ real-time client signals: IP reputation, autonomous systems (ASN), WebGL hardware rasterizer, touch points, battery levels, and clock synchronization.',
    },
    optimize: {
      headline: 'Shield Ad Spend & Boost Conversions',
      description: 'Instantly isolate bot traffic, ad account review inspectors, and competitor scrapers, delivering compliant editorial pages without impacting high-converting real buyers.',
    },
    scale: {
      headline: 'Global Anycast Performance',
      description: 'Route millions of clicks per day across 300+ worldwide Cloudflare Anycast edge locations with zero database bottleneck and 99.99% operational uptime.',
    },
  };

  const trackingFeatures = [
    {
      title: 'Every Channel, Every Visitor',
      description: 'Whether it is paid search, Meta ads, TikTok influencer traffic, or organic search. Smart webhooks and edge redirects connect directly to your landing pages, Shopify stores, and marketing funnels.',
      tag: 'Omni-Channel Flow',
    },
    {
      title: 'Custom Parameters That Fit Your Business',
      description: 'Track exactly what matters: UTM parameters, Click IDs (fbclid, gclid, ttclid), product SKUs, partner IDs, and custom segments. Pass parameters through edge proxies without URL stripping.',
      tag: 'Dynamic Tokens',
    },
    {
      title: 'Recognize Returning Visitors & LTV',
      description: 'Identify repeat visitors and high-value buyers across multiple sessions. Understand how customers interact with multi-touch campaigns from first click to closed deal.',
      tag: 'Fingerprint Identity',
    },
    {
      title: 'Organic & Direct Traffic Cloaking',
      description: 'See the complete picture with full click attribution. Shield ad platform reviewers and bots from accessing unapproved creative variants with transparent HTTP 200 reverse proxying.',
      tag: 'Zero-Flicker Cloak',
    },
  ];

  const pillars = [
    {
      badge: 'Sub-5ms Latency',
      badgeColor: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
      title: 'Zero-Overhead Edge Traffic Evaluation',
      description: 'Evaluate incoming clicks in under 5 milliseconds directly on the edge network before routing visitors to destination offers or safe pages.',
      bullets: [
        'Real-time IP, user-agent, and header fingerprinting',
        'Dynamic rule engine (Geo-location, device, ISP, referrer)',
        'Zero redirect lag preserving maximum ad quality scores',
      ],
    },
    {
      badge: 'Anti-Fraud Shield',
      badgeColor: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-800',
      title: 'Bot Shielding & Ad Review Cloaking',
      description: 'Protect your ad spend from click fraud, competitor spy tools, and ad platform review bots. Serve clean compliance pages to crawlers and high-converting pages to real buyers.',
      bullets: [
        'Automated detection of Meta, Google, TikTok & crawler bots',
        'Dynamic shield endpoints (/shield/:slug) with fallback modes',
        'Protects ad accounts from aggressive false-positive bans',
      ],
    },
    {
      badge: 'Universal Tag',
      badgeColor: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
      title: 'Dynamic Client Tag Injection & Verification',
      description: 'Install one lightweight JS tag on external WordPress, Shopify, or Webflow landing pages to enable dynamic cloaking, headless lead capture, and visitor tracking.',
      bullets: [
        'One-line script tag (/tag/:slug) for external sites',
        'Automated tag installation verifier in dashboard',
        'Zero dependency on WordPress plugins or CMS code changes',
      ],
    },
    {
      badge: 'Reverse Proxy',
      badgeColor: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800',
      title: 'Seamless In-Place Proxy Streaming (200 OK)',
      description: 'Stream target offer content directly through the edge proxy (/r/_proxy/stream) without domain redirects, preserving complete URL integrity on the safe page domain.',
      bullets: [
        'In-memory stream proxying with real-time HTML rewriting',
        'Preserves original display URL for Facebook & Google Ads',
        'Custom HTTP header overrides & SSL masking',
      ],
    },
    {
      badge: 'Server-Side CAPI',
      badgeColor: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
      title: 'Full-Funnel Click & Revenue Attribution',
      description: 'Track every ad click from initial impression to closed CRM deal revenue. Dispatch hashed conversions directly via Meta Conversions API (CAPI) and Google Enhanced.',
      bullets: [
        'UTM, Click ID (fbclid, gclid, ttclid) auto-capture',
        'Postback webhook support for Meta CAPI & Google Offline',
        'Direct connection to 180 CRM Deals and Lead Management',
      ],
    },
    {
      badge: 'Custom Domains',
      badgeColor: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
      title: 'Automated Custom Domain Routing & SSL',
      description: 'Deploy unlimited tracking domains, custom shortlinks, and dynamic routing endpoints under your own branded CNAMEs with automatic Cloudflare SSL.',
      bullets: [
        'Unlimited custom CNAME routing domains',
        'Automated Cloudflare SSL provisioning in under 60 seconds',
        'Isolated routing rules per domain and campaign',
      ],
    },
  ];

  const playbookSteps = [
    {
      stepNumber: '01',
      title: 'Create a Dynamic Smart Link',
      description: 'Navigate to Traffic Director → Create Link. Define your Campaign Slug, Safe Page URL (for bots/crawlers), and Offer Page URL (for real target visitors).',
      actionSnippet: 'Traffic Director → Links → + New Link',
    },
    {
      stepNumber: '02',
      title: 'Configure Evaluation & Bot Shield Rules',
      description: 'Select your filtering criteria: allow target countries (e.g. US, UK, CA), block VPN/Datacenter IPs, and enable Automatic Ad Review Cloaking.',
      actionSnippet: 'Rules: Block Review Crawlers = ON • Allow Mobile = ON',
    },
    {
      stepNumber: '03',
      title: 'Deploy via Shortlink or Dynamic Tag',
      description: 'Use the generated shortlink as your ad destination, or inject the 1-line dynamic script tag on your Shopify, WordPress, or Webflow header.',
      actionSnippet: '<script src="https://180trafficdirector.pro/tag/offer.js" async></script>',
    },
    {
      stepNumber: '04',
      title: 'Monitor Real-Time Clicks & Conversions',
      description: 'Watch live incoming traffic logs, blocked bot attempts, conversion rates, and automatically dispatched CAPI events in real-time.',
      actionSnippet: 'Live Telemetry • Sub-5ms Latency • Instant CAPI Dispatch',
    },
  ];

  const faqs = [
    {
      question: 'What is 180 Traffic Director and how does it protect my ad spend?',
      answer: '180 Traffic Director is an institutional-grade edge routing and click attribution engine. When someone clicks your ad, Traffic Director analyzes their IP, user-agent, hardware rasterizer, and touch telemetry in under 5ms. Real customers are instantly routed to your high-converting offer, while ad review crawlers, competitor spy tools, and click fraud bots are shown a compliant safe page.',
    },
    {
      question: 'Does Traffic Director cause redirect lag for real visitors?',
      answer: 'No. Traffic Director runs directly on Cloudflare Anycast edge network across 300+ global points of presence. Evaluation takes less than 5 milliseconds, ensuring your visitors experience instantaneous page delivery with zero noticeable lag or quality score drops.',
    },
    {
      question: 'What is In-Place Reverse Proxy (HTTP 200 OK) mode?',
      answer: 'In-Place Reverse Proxy mode streams the target landing page directly onto the safe page URL without changing the browser address bar. This eliminates cross-origin redirects, bypasses strict ad platform domain matching checks, and delivers maximum conversion rates.',
    },
    {
      question: 'Can I use 180 Traffic Director on existing WordPress or Shopify stores?',
      answer: 'Yes. In addition to direct redirect links (/r/:slug), Traffic Director provides a 1-line Universal Tracking Script (/tag/:slug.js) that you paste into your Shopify theme, WordPress header, or Google Tag Manager without touching backend code.',
    },
    {
      question: 'How does Traffic Director identify Meta, Google, and TikTok ad review bots?',
      answer: 'Traffic Director maintains an active threat intelligence feed of known ad platform review subnets, residential proxy exit nodes, and automated headless browser signatures. Review bots are dynamically identified and served the clean, compliant safe page to prevent false-positive ad account bans.',
    },
    {
      question: 'Can I connect my own custom branded domains?',
      answer: 'Yes. You can connect unlimited custom domains (e.g. track.yourbrand.com) directly from Link Settings. Cloudflare SSL certificates are provisioned automatically within seconds of pointing your CNAME record.',
    },
  ];

  return (
    <div className="relative min-h-screen bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased selection:bg-violet-600 selection:text-white transition-colors duration-200">
      
      {/* Background Architectural Grid Pattern (Keitaro Standard) */}
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/12 via-purple-600/8 to-emerald-500/8 blur-[140px]" />

      {/* Standalone Reusable Corporate Navbar */}
      <MarketingNavbar 
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
        isDev={isDev}
        handleDevLogin={handleDevLogin}
        isDevLoggingIn={isDevLoggingIn}
      />

      {/* Hero Section (Inspired by Keitaro Benchmark) */}
      <section className="relative pt-16 pb-16 md:pt-24 md:pb-20 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 max-w-5xl text-center">
          
          {/* Segmented Pill Switcher (Track / Analyze / Optimize / Scale) */}
          <div className="inline-block mb-8">
            <div className="pill-switcher-container">
              <button
                type="button"
                onClick={() => setActiveHeroTab('track')}
                className={`pill-switcher-btn ${activeHeroTab === 'track' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
              >
                Track
              </button>
              <button
                type="button"
                onClick={() => setActiveHeroTab('analyze')}
                className={`pill-switcher-btn ${activeHeroTab === 'analyze' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
              >
                Analyze
              </button>
              <button
                type="button"
                onClick={() => setActiveHeroTab('optimize')}
                className={`pill-switcher-btn ${activeHeroTab === 'optimize' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
              >
                Optimize
              </button>
              <button
                type="button"
                onClick={() => setActiveHeroTab('scale')}
                className={`pill-switcher-btn ${activeHeroTab === 'scale' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
              >
                Scale
              </button>
            </div>
          </div>

          {/* Dynamic Gradient Title */}
          <h1 className="display-h1 max-w-4xl mx-auto mb-6">
            <span className="bg-gradient-to-r from-violet-600 via-purple-600 to-emerald-500 bg-clip-text text-transparent">
              {heroTabContent[activeHeroTab].headline}
            </span>
            <span className="block mt-2 text-zinc-950 dark:text-white text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight">
              Attribution & Ad Performance Tracker
            </span>
          </h1>

          {/* Subtitle Description */}
          <p className="body-lead max-w-3xl mx-auto mb-10 text-zinc-600 dark:text-zinc-400">
            {heroTabContent[activeHeroTab].description}
          </p>

          {/* Dual Pill Action CTAs (Keitaro Standard) */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            {isAuthenticated ? (
              <Link
                href="/traffic-director/links"
                className="btn-primary"
              >
                <span>Launch Platform Dashboard</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  onClick={handleLogin}
                  disabled={isOpeningIdentity}
                  className="btn-primary"
                >
                  <span>Start Tracking Free</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </button>
                <a
                  href="#simulator"
                  className="btn-secondary"
                >
                  <Play className="mr-2 w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span>Live Demo & Telemetry</span>
                </a>
              </div>
            )}
          </div>

          {/* Orbiting Omni-Channel Integration Badges (Google, Meta, TikTok, Shopify, etc.) */}
          <OrbitingPlatformBadges />

        </div>
      </section>

      {/* "What 180 Traffic Director Tracks" Section (Keitaro 4-Card Benchmark) */}
      <section className="py-16 md:py-24 border-t border-zinc-200/80 dark:border-white/10 bg-white/50 dark:bg-zinc-950/40">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="section-h2 mb-4">
              What 180 Traffic Director Tracks
            </h2>
            <p className="body-lead text-base sm:text-lg">
              Precision conditional routing for high-volume advertisers, media buyers, and affiliate networks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            {trackingFeatures.map((feat) => (
              <div 
                key={feat.title}
                className="glass-card-interactive p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="inline-flex px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800/60 mb-4">
                    {feat.tag}
                  </div>
                  <h3 className="card-h3 mb-3 text-xl font-bold">
                    {feat.title}
                  </h3>
                  <p className="body-standard text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Interactive Live Telemetry Sandbox Section */}
      <section id="simulator" className="py-16 md:py-24 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-4 border border-emerald-200 dark:border-emerald-800">
            <Activity className="w-3.5 h-3.5" />
            Live Edge Simulation
          </div>
          <h2 className="section-h2 mb-3">
            Real-Time Decision Engine
          </h2>
          <p className="body-lead text-base">
            See how the 180 Edge isolates ad review crawlers from verified human shoppers in sub-5ms latency.
          </p>
        </div>

        <SimulationMetricsCard />
      </section>

      {/* Core Capabilities (6 Pillars) */}
      <section id="capabilities" className="py-20 md:py-28 bg-white/70 dark:bg-zinc-950/40 border-y border-zinc-200/80 dark:border-white/10">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-4 border border-violet-200 dark:border-violet-800">
              Core Capabilities
            </div>
            <h2 className="section-h2 mb-4">
              Enterprise-Grade Traffic Precision
            </h2>
            <p className="body-lead">
              Every tool performance advertisers need to eliminate ad account bans, cloak tracking links, and maximize conversion rates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {pillars.map((pillar, idx) => (
              <div 
                key={pillar.title} 
                className="glass-card-interactive p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white flex items-center justify-center font-black text-xs font-mono">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${pillar.badgeColor}`}>
                      {pillar.badge}
                    </span>
                  </div>

                  <h3 className="card-h3 mb-3 text-lg font-bold">
                    {pillar.title}
                  </h3>

                  <p className="body-standard text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
                    {pillar.description}
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-zinc-100 dark:border-white/10 pt-5 text-xs text-zinc-600 dark:text-zinc-300 font-medium">
                  {pillar.bullets.map((bullet, bIdx) => (
                    <li key={bIdx} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* 4-Step Playbook ("How It Works") */}
      <section id="playbook" className="py-20 md:py-28 relative overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6 max-w-6xl">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-4 border border-violet-200 dark:border-violet-800">
              Step-by-Step Playbook
            </div>
            <h2 className="section-h2 mb-4">
              How It Works & Quickstart Guide
            </h2>
            <p className="body-lead">
              Deploy your first high-converting conditional Smart Link campaign in under 2 minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            {playbookSteps.map((step) => (
              <div 
                key={step.stepNumber}
                className="flex gap-5 bg-white dark:bg-[#101117] p-6 sm:p-8 rounded-3xl border border-zinc-200/80 dark:border-white/10 shadow-sm hover:border-violet-400/50 dark:hover:border-violet-500/50 transition-all"
              >
                <div className="w-12 h-12 rounded-2xl bg-violet-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow-lg shadow-violet-600/30">
                  {step.stepNumber}
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="body-standard text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                    {step.description}
                  </p>
                  <div className="font-mono text-[11px] bg-zinc-100 dark:bg-zinc-900 px-3 py-1.5 rounded-xl text-zinc-700 dark:text-zinc-300 inline-block border border-zinc-200 dark:border-white/10 font-medium">
                    {step.actionSnippet}
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section id="faqs" className="py-20 md:py-28 bg-white dark:bg-[#090a0f] border-t border-zinc-200/80 dark:border-white/10">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl">
          
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-4 border border-emerald-200 dark:border-emerald-800">
              Got Questions?
            </div>
            <h2 className="section-h2 mb-4">
              Frequently Asked Questions
            </h2>
            <p className="body-lead text-base sm:text-lg">
              Everything you need to know about setting up and scaling with 180 Traffic Director.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <details 
                key={index}
                className="group bg-zinc-50 dark:bg-[#101117] rounded-2xl border border-zinc-200/80 dark:border-white/10 p-6 transition-all duration-200 open:shadow-lg open:bg-white dark:open:bg-[#151620] open:border-violet-300 dark:open:border-violet-800"
              >
                <summary className="flex items-center justify-between font-bold text-base text-zinc-900 dark:text-white cursor-pointer list-none select-none">
                  <span>{faq.question}</span>
                  <span className="w-8 h-8 rounded-full bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center shrink-0 transition-transform duration-200 group-open:rotate-180 group-open:bg-violet-600 group-open:text-white">
                    <ChevronDown className="w-4 h-4" />
                  </span>
                </summary>
                <div className="mt-4 pt-4 border-t border-zinc-200/60 dark:border-white/10 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed font-normal">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>

        </div>
      </section>

      {/* Bottom CTA Banner (Keitaro Standard) */}
      <section className="py-20 md:py-28 px-4 sm:px-6 max-w-6xl mx-auto relative">
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-[#101117]/90 backdrop-blur-2xl p-8 sm:p-14 lg:p-16 shadow-2xl text-center">
          
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[550px] h-[300px] bg-gradient-to-tr from-violet-600/15 via-purple-600/10 to-emerald-500/10 blur-[110px] rounded-full pointer-events-none -z-10" />

          <div className="max-w-3xl mx-auto relative z-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10 shadow-xs mb-6">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                Unlocked & Free For 180 Workspace Users
              </span>
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-zinc-950 dark:text-white mb-6">
              Ready to shield your ad spend on the 180 Edge?
            </h2>

            <p className="body-lead text-base sm:text-lg max-w-2xl mx-auto mb-10 text-zinc-600 dark:text-zinc-400">
              Eliminate account suspensions, competitor scraping, and wasted click spend. Route verified buyers directly to your offer with zero latency.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
              {isAuthenticated ? (
                <Link
                  href="/traffic-director/links"
                  className="btn-primary w-full"
                >
                  <span>Go to Smart Links Directory</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              ) : (
                <button
                  onClick={handleLogin}
                  disabled={isOpeningIdentity}
                  className="btn-primary w-full"
                >
                  <span>Start Tracking with 180 Traffic Director</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </button>
              )}
            </div>
          </div>

        </div>
      </section>

      {/* Standalone Reusable Corporate 6-Column Watermark Footer */}
      <MarketingFooter />

    </div>
  );
}
