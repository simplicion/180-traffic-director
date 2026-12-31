'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Info,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Terminal,
  Globe,
  Server,
  Code2,
  Layers,
  AlertTriangle,
  Copy,
  Check,
  Download,
  Sparkles,
  FileCode2,
  RefreshCw,
} from 'lucide-react';

export type PlatformGuideId =
  | 'smart_link'
  | 'wordpress_php'
  | 'standalone_php'
  | 'vercel_edge'
  | 'node_express'
  | 'html_script'
  | 'pixel_s2s';

interface PlatformGuideSpec {
  id: PlatformGuideId;
  name: string;
  shortName: string;
  badge: string;
  badgeTone: 'emerald' | 'violet' | 'amber';
  stealthLevel: string;
  bestFor: string;
  fileTarget: string;
  summary: string;
  steps: Array<{ title: string; detail: string; code?: string }>;
  troubleshooting: Array<{ symptom: string; cause: string; fix: string }>;
}

const PLATFORM_GUIDES: PlatformGuideSpec[] = [
  {
    id: 'wordpress_php',
    name: '180 Plugin (.zip + Auto-Pixel)',
    shortName: 'Plugin',
    badge: 'Stealth 100% · Plugin .zip v1.4',
    badgeTone: 'emerald',
    stealthLevel: 'Server-Side Zero-Footprint',
    bestFor: 'WordPress 5+, WooCommerce, Elementor/Divi/Bricks/Brizy, WP.com Business, ClassicPress',
    fileTarget: 'WP Admin -> Plugins -> Upload Plugin (.zip) OR active theme functions.php',
    summary:
      'Choose Plugin when creating your project. The 1-Click .zip plugin works across WordPress, WooCommerce, Elementor, Divi, Bricks, WP.com Business, and ClassicPress — hooking template_redirect (-9999), sending DONOTCACHEPAGE + anti-CDN headers, and auto-injecting your Pixel on verified Target visitors only. (For Shopify/Wix/Webflow use Script Tag; for raw cPanel/Laravel/Joomla/Magento use PHP index.php.)',
    steps: [
      {
        title: '1. Create Project in "Plugin" Mode',
        detail:
          'In Create Smart Link, pick "Plugin" from the deployment dropdown. No separate Safe URL is required (your existing page is used automatically), and you can attach a 1-Click Starter Ad Rule (TikTok, Meta/IG, Google Ads, or All Humans) immediately.',
      },
      {
        title: '2. Download & Activate Plugin (.zip)',
        detail:
          'Open Connect & Deploy -> click "Download Plugin .zip". Inside WP Admin -> Plugins -> Add New -> Upload Plugin -> Install & Activate. Never rename WordPress core index.php.',
      },
      {
        title: '3. Automatic Target-Only Pixel Injection (No Double Pasting)',
        detail:
          'Configure your Meta Pixel / CAPI Token or Google Tag in Pixel Manager with "Auto-Inject on Target: ON". When bots inspect your Safe Page, zero Pixel scripts appear; when qualified human buyers match Target rules, the plugin automatically injects your Pixel in wp_head or Target HTML.',
      },
      {
        title: '4. Clear WordPress Cache & Cloudflare Once (If Proxied)',
        detail:
          'If your WordPress domain sits behind WP Rocket, LiteSpeed Cache, W3 Total Cache, or Cloudflare, purge cache once and add a Cloudflare Cache Rule to bypass HTML caching (see the Cloudflare Checklist on the right).',
      },
      {
        title: 'Alternative: Theme Hook (functions.php)',
        detail:
          'If plugin uploads are disabled by your host, copy the WordPress PHP Theme Hook snippet from Connect & Deploy -> "Show All Methods" and paste it at the bottom of your child theme functions.php.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Verify Tag scanner says "Tag Not Found" on WordPress',
        cause:
          'Server-side PHP hooks intentionally emit zero <script> tags so ad review bots see completely clean HTML.',
        fix: 'Verify with a mobile browser, whitelisted IP, or paid click ID parameter (?ttclid=test / ?fbclid=test) in live logs.',
      },
      {
        symptom: 'Real users still see the Safe Page HTML after activating',
        cause:
          'An upstream cache (Cloudflare "Cache Everything", LiteSpeed LSCache, or WP Rocket) served a cached bot response before PHP executed.',
        fix: 'Purge WordPress cache and set Cloudflare Cache Rule: Hostname -> Bypass Cache for HTML pages.',
      },
    ],
  },
  {
    id: 'standalone_php',
    name: 'PHP / cPanel Gateway (index.php + Auto-Pixel)',
    shortName: 'Standalone PHP',
    badge: 'Stealth 100% · index.php v2.2',
    badgeTone: 'emerald',
    stealthLevel: 'Server-Side Zero-Footprint',
    bestFor: 'cPanel, Plesk, Hostinger, Namecheap, PHP VPS, static HTML + PHP landers',
    fileTarget: 'public_html/index.php (document root)',
    summary:
      'Choose PHP / cPanel Gateway when creating your project. Drop our standalone index.php into public_html/ for Apache, Nginx, LiteSpeed, or cPanel hosting. Synchronizes Safe Page modes (Live URL, Hosted HTML, or local safe.html) and Target modes (Redirect, 200 OK Proxy, or local offer.html / inde.php) with Target-only Auto-Pixel Injection.',
    steps: [
      {
        title: '1. Download index.php Directly from Connect & Deploy',
        detail:
          'Create your project in "PHP / cPanel Gateway" mode, open Connect & Deploy, and click "Download index.php". It connects directly to api.180trafficdirector.pro so it never hits Cloudflare Worker rate limits.',
      },
      {
        title: '2A. Hosting Safe Page + External Offer URL',
        detail:
          'Upload your Safe Page as safe.html (or choose "Hosted Safe HTML" / "Live Safe URL"), and upload our gateway file as index.php in public_html/. Qualifying human clicks are routed to your Target URL.',
      },
      {
        title: '2B. Hosting Offer Directly on the Same Domain (inde.php / offer.html)',
        detail:
          'If your Target Offer already lives in public_html/: rename your existing offer index.php -> inde.php (or index.html -> offer.html), upload our cloaking index.php to public_html/, set Target Source = "Local Folder File" (inde.php or offer.html), and configure Auto-Pixel in Pixel Manager.',
      },
      {
        title: '3. Verify DirectoryIndex Priority (Apache / LiteSpeed)',
        detail:
          'If public_html/ contains both index.html and index.php, Apache may serve index.html first unless renamed. Ensure .htaccess includes DirectoryIndex index.php index.html.',
        code: 'DirectoryIndex index.php index.html',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Domain shows the old static page instead of executing index.php',
        cause: 'An index.html file exists in the same folder with higher priority, or Nginx/Cloudflare cached it.',
        fix: 'Rename the old index.html (e.g., to safe.html or offer.html) and set DirectoryIndex index.php.',
      },
      {
        symptom: 'Client IP always shows server IP or ::ffff: prefix',
        cause: 'Reverse proxy placed a local address ahead of the real client IP.',
        fix: 'index.php automatically skips private/reserved IPs in X-Forwarded-For, prefers CF-Connecting-IP, and strips ::ffff:.',
      },
    ],
  },
  {
    id: 'smart_link',
    name: 'Cloaked Redirect Link & Custom Domains',
    shortName: 'Redirect Link',
    badge: 'Zero Code · Custom CNAME',
    badgeTone: 'emerald',
    stealthLevel: 'Sub-5ms Edge Routing + HTTP 200 Proxy',
    bestFor: 'Affiliate offers, third-party checkouts, quick ad campaigns on custom domains',
    fileTarget: 'Custom Domain (go.yourdomain.com) or Edge URL (/r/<slug>)',
    summary:
      'Choose Cloaked Redirect Link when you do not need to upload files or install plugins on the destination site. Send ad traffic directly through your bound Custom Domain or edge Smart Link URL.',
    steps: [
      {
        title: '1. Create Project in "Cloaked Redirect Link" Mode',
        detail:
          'Enter your Safe Page (live URL or Hosted Safe HTML) and optionally select a Starter Target Rule (TikTok, Meta/IG, Google Ads, or All Humans) pointing to your Offer URL.',
      },
      {
        title: '2. Bind a Custom Domain (Recommended for Paid Ads)',
        detail:
          'Open Connect & Deploy -> Configure Custom Domain -> point your domain CNAME in Cloudflare (Proxied / Orange Cloud) directly to the backend target shown so 100% of ad traffic routes cleanly with SSL and zero Worker quota limits.',
      },
      {
        title: '3. Track Conversions via S2S Postback or Hosted Target Pixel',
        detail:
          'Because 302 redirects go to external URLs you may not control, copy your S2S Conversion Postback URL (/r/postback/<slug>) from Connect & Deploy or Pixel Manager for Meta CAPI purchases/leads. If you use Hosted Target HTML or 200 OK Proxy, Auto-Pixel injects automatically.',
        code: 'https://api.180trafficdirector.pro/r/postback/<slug>?click_id={click_id}&event=Purchase&value=49.99&currency=USD',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Browser Pixel does not fire on an external affiliate offer',
        cause: 'Third-party checkout pages outside your domain cannot run your domain script.',
        fix: 'Fire conversions from your affiliate network or checkout webhook to /r/postback/<slug> so Meta CAPI still receives verified Purchase/Lead signals.',
      },
    ],
  },
  {
    id: 'vercel_edge',
    name: 'Vercel, Next.js & Edge Middleware',
    shortName: 'Next.js / Vercel',
    badge: 'Stealth 100% · Edge Runtime',
    badgeTone: 'emerald',
    stealthLevel: 'Edge-Executed Zero-Footprint',
    bestFor: 'Next.js App/Pages Router, Vercel deployments, Nuxt Edge, modern React apps',
    fileTarget: 'middleware.ts / middleware.js (or src/middleware.ts)',
    summary:
      'Executes at the CDN edge before Next.js renders any HTML or React bundle. Bots stay on your compliant Next.js Safe Page (200 OK); qualified visitors are cleanly routed or reverse-proxied without flashing.',
    steps: [
      {
        title: '1. Select "Vercel / Next.js Edge Middleware"',
        detail:
          'Copy the generated middleware snippet from Connect & Deploy -> Vercel / Next.js Edge Middleware.',
      },
      {
        title: '2. Save at Project Root',
        detail:
          'Paste into middleware.js (or middleware.ts in project root / src/middleware.ts if using a src directory). Ensure the matcher excludes /_next, /assets, and file extensions.',
        code: "export const config = {\n  matcher: ['/((?!assets|_next|favicon.ico|.*\\\\..*).*)'],\n};",
      },
      {
        title: '3. Redeploy on Vercel / Hosting Provider',
        detail:
          'Push to Git or deploy via Vercel CLI. Every non-static page request now runs sub-5ms evaluation against /api/v1/traffic-director/evaluate/:slug with 1200ms fail-open protection.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Static export (output: "export") ignores middleware.ts',
        cause: 'Next.js middleware only runs when deployed with Edge/Node runtime or Cloudflare Pages _worker.js.',
        fix: 'For static exports, use Cloudflare Pages Functions/_worker.js or use our Standalone HTML Tag fallback.',
      },
    ],
  },
  {
    id: 'node_express',
    name: 'Node.js, Express, Fastify & NestJS',
    shortName: 'Node.js / Express',
    badge: 'Stealth 100% · Server Middleware',
    badgeTone: 'emerald',
    stealthLevel: 'Server-Side Zero-Footprint',
    bestFor: 'Custom Express, Fastify, NestJS, Render, Railway, Fly.io, AWS ECS servers',
    fileTarget: 'server.js / app.js (before express.static and page routes)',
    summary:
      'Intercepts HTTP navigation requests before express.static or SSR route handlers run, streaming target offers in-place or performing clean 302 redirects.',
    steps: [
      {
        title: '1. Ensure Trust Proxy is Enabled',
        detail:
          'If your Node server runs behind Cloudflare, Nginx, or a load balancer, set app.set("trust proxy", 1) so req.headers resolves visitor IPs accurately.',
        code: "app.set('trust proxy', 1);",
      },
      {
        title: '2. Paste Middleware Before Static & Page Routes',
        detail:
          'Copy the Node.js / Express snippet from Connect & Deploy and mount app.use(...) BEFORE app.use(express.static(...)) and your page routes.',
      },
      {
        title: '3. Verify Health & Restart Server',
        detail:
          'Static files (/assets, extensions) and /api routes pass straight through via next(); document requests evaluate with automatic fail-open.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Safe page flashes or middleware never executes',
        cause: 'express.static() or another route handler matched "/" before the cloaking middleware.',
        fix: 'Move the 180 Traffic Director app.use(...) middleware block above express.static(...) and root route handlers.',
      },
    ],
  },
  {
    id: 'html_script',
    name: 'Shopify, Webflow, Wix, Squarespace & Static HTML',
    shortName: 'Shopify / Webflow / HTML',
    badge: 'Client-Side · Zero-Flash Curtain',
    badgeTone: 'amber',
    stealthLevel: 'Browser Preload Curtain + Obfuscated Tag',
    bestFor: 'Shopify, Webflow, Wix, Squarespace, ClickFunnels, GoHighLevel, S3/Netlify static sites',
    fileTarget: 'Top of <head> (theme.liquid / Custom Head Code / index.html)',
    summary:
      'For hosted SaaS builders without server-side PHP/Node execution, paste the Fallback Quick Tag (or Inline Ad Shield) at the very top of <head>. Keeps the page locked behind a white veil from byte 1 until evaluation resolves.',
    steps: [
      {
        title: '1. Open Theme or Page <head> Settings',
        detail:
          'Shopify: Online Store -> Themes -> Edit Code -> layout/theme.liquid (right after <head>). Webflow/GHL/Wix: Site Settings -> Custom Code -> Head Code.',
      },
      {
        title: '2. Paste the Fallback Quick Tag BEFORE CSS & Body',
        detail:
          'Copy "Dynamic HTML Script Tag" (or "Standalone Inline Ad Shield") from Connect & Deploy. Do NOT add async or defer attributes to /tag/:slug.js so anti-flicker lock executes synchronously.',
      },
      {
        title: '3. Verify Installation with the Built-In Scanner',
        detail:
          'Enter your live landing page URL inside Connect & Deploy -> Test Safe Page Installation -> click Verify to confirm <script src=".../tag/:slug.js"> is active.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Non-JS bots or curl inspect raw host HTML on Shopify/Webflow',
        cause: 'SaaS page builders only allow JavaScript in <head>, not server-side routing.',
        fix: 'For strict ad-compliance campaigns, point your ad traffic to a Smart Link domain (/r/:slug) or host the Safe Page behind PHP/Cloudflare Worker.',
      },
    ],
  },
  {
    id: 'pixel_s2s',
    name: 'Analytics & Pixel / CAPI Only + S2S Postbacks',
    shortName: 'Pixel-Only & CAPI',
    badge: 'No Cloaking · Meta CAPI + Google',
    badgeTone: 'violet',
    stealthLevel: 'Target-Only Auto-Pixel + Bot-Filtered CAPI',
    bestFor: 'E-commerce stores, direct landing pages, Checkout/Thank-You pages, Stripe/180Pay webhooks',
    fileTarget: 'Analytics & Pixel/CAPI Only project mode OR <head> of own pages',
    summary:
      'Use "Analytics & Pixel / CAPI Only" mode when you want full visitor attribution, bot-suppressed analytics, and Meta CAPI / Google Ads deduplication with ZERO cloaking blocks or safe-page redirects. Or rely on Auto-Pixel Injection inside WordPress/PHP/Script modes.',
    steps: [
      {
        title: 'Option A: Create an "Analytics & Pixel / CAPI Only" Project',
        detail:
          'Select "Analytics & Pixel / CAPI Only" in Create Link. It opens directly to Pixel Manager, skips cloaking rule blocking, and gives you a single Async Pixel Script to paste once in <head> of your site.',
        code: '<script src="https://api.180trafficdirector.pro/pixel/<slug>.js" async></script>',
      },
      {
        title: 'Option B: Automatic Target-Only Pixel Injection (Cloaked Campaigns)',
        detail:
          'When using Plugin, PHP Gateway, or Script Tag cloaking, leave "Auto-Inject on Target: ON" inside Pixel Manager. Verified humans automatically receive the Pixel script on Target pages; Safe Page crawlers never see it.',
      },
      {
        title: 'Option C: Wire S2S Postbacks for Checkouts & Affiliate Trackers',
        detail:
          'Send server-to-server GET/POST conversion callbacks from Shopify/CRM webhooks, Keitaro, Binom, or Voluum to the link postback endpoint:',
        code: 'https://api.180trafficdirector.pro/r/postback/<slug>?click_id={subid}&event=Purchase&value=49.99&currency=USD',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Do I still paste /pixel/:slug.js if I already installed the Plugin or index.php?',
        cause: 'With Auto-Inject on Target enabled (default ON), WordPress, index.php, and /tag/:slug.js already load your Pixel on Target traffic.',
        fix: 'Only paste /pixel/:slug.js manually on external thank-you pages or inside "Analytics & Pixel / CAPI Only" projects.',
      },
    ],
  },
];

const QUICK_COMPARISON = [
  {
    platform: 'Cloaked Redirect Link',
    mode: 'Edge 302 / 200 Proxy',
    stealth: 'Zero Code on Offer',
    cacheControl: 'Edge dynamic (no-store)',
    renameRequired: 'No (bind domain / S2S postback)',
    id: 'smart_link' as PlatformGuideId,
  },
  {
    platform: 'Plugin (.zip v1.4 — WP/Woo/Elementor/ClassicPress)',
    mode: 'Server-Side Hook',
    stealth: '100% Zero-Footprint',
    cacheControl: 'Auto DONOTCACHEPAGE + wp_headers',
    renameRequired: 'No (upload .zip & activate)',
    id: 'wordpress_php' as PlatformGuideId,
  },
  {
    platform: 'cPanel / Apache / Nginx (index.php)',
    mode: 'Server-Side PHP Gateway',
    stealth: '100% Zero-Footprint',
    cacheControl: 'Auto no-store + CDN headers',
    renameRequired: 'Only if hosting offer in same folder (inde.php)',
    id: 'standalone_php' as PlatformGuideId,
  },
  {
    platform: 'Vercel / Next.js',
    mode: 'Edge Middleware',
    stealth: '100% Zero-Footprint',
    cacheControl: 'Edge dynamic execution',
    renameRequired: 'No (middleware.ts)',
    id: 'vercel_edge' as PlatformGuideId,
  },
  {
    platform: 'Node.js / Express',
    mode: 'Express Middleware',
    stealth: '100% Zero-Footprint',
    cacheControl: 'Response no-store',
    renameRequired: 'No (mount before static)',
    id: 'node_express' as PlatformGuideId,
  },
  {
    platform: 'Shopify / Webflow / Static HTML',
    mode: 'Client <head> Quick Tag',
    stealth: 'Zero-Flash Curtain + Auto-Pixel',
    cacheControl: 'Dynamic client eval',
    renameRequired: 'No (paste in <head>)',
    id: 'html_script' as PlatformGuideId,
  },
  {
    platform: 'Analytics & Pixel / CAPI Only',
    mode: 'Non-Cloaking Tracking Mode',
    stealth: 'Bot-Filtered CAPI',
    cacheControl: 'Async non-blocking tag',
    renameRequired: 'No (1 <script> in <head>)',
    id: 'pixel_s2s' as PlatformGuideId,
  },
];

export function PluginSetupGuideView({
  initialPlatform,
}: {
  initialPlatform?: string | null;
}) {
  const normalizePlatform = (raw?: string | null): PlatformGuideId => {
    const val = (raw || '').toLowerCase().trim();
    if (val === 'smart_link' || val === 'redirect') return 'smart_link';
    if (val === 'wordpress' || val === 'wordpress_php' || val === 'wordpress_plugin' || val === 'wp') return 'wordpress_php';
    if (val === 'standalone_php' || val === 'php_gateway' || val === 'php' || val === 'cpanel') return 'standalone_php';
    if (val === 'vercel_edge' || val === 'vercel' || val === 'nextjs') return 'vercel_edge';
    if (val === 'node_express' || val === 'node' || val === 'express') return 'node_express';
    if (val === 'html_script' || val === 'script_tag' || val === 'inline_shield' || val === 'shopify' || val === 'html') return 'html_script';
    if (val === 'pixel_s2s' || val === 'pixel_only' || val === 'pixel' || val === 's2s') return 'pixel_s2s';
    return 'wordpress_php';
  };

  const [selectedId, setSelectedId] = useState<PlatformGuideId>(() => normalizePlatform(initialPlatform));
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (initialPlatform) {
      setSelectedId(normalizePlatform(initialPlatform));
    }
  }, [initialPlatform]);

  const activeGuide = PLATFORM_GUIDES.find((g) => g.id === selectedId) || PLATFORM_GUIDES[0];

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCode(key);
      setTimeout(() => setCopiedCode(null), 1800);
    }
  };

  const getBadgeClasses = (tone: PlatformGuideSpec['badgeTone']) => {
    if (tone === 'emerald') {
      return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25';
    }
    if (tone === 'amber') {
      return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25';
    }
    return 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/25';
  };

  const getPlatformIcon = (id: PlatformGuideId) => {
    switch (id) {
      case 'smart_link':
      case 'wordpress_php':
        return <Globe className="w-4 h-4 shrink-0" />;
      case 'standalone_php':
        return <Terminal className="w-4 h-4 shrink-0" />;
      case 'vercel_edge':
        return <Zap className="w-4 h-4 shrink-0" />;
      case 'node_express':
        return <Server className="w-4 h-4 shrink-0" />;
      case 'html_script':
        return <Code2 className="w-4 h-4 shrink-0" />;
      case 'pixel_s2s':
        return <Sparkles className="w-4 h-4 shrink-0" />;
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Page Header */}
      <div className="p-6 rounded-2xl bg-white/85 dark:bg-[#101117]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Link
                href="/traffic-director/links"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Links
              </Link>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25 text-[11px] font-bold">
                <Info className="w-3.5 h-3.5" />
                Integration Playbook
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white pt-1">
              How to Use Plugins &amp; Connectors Across All Supported Platforms
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-3xl leading-relaxed">
              Up-to-date setup playbook for all 5 Project Modes (Cloaked Redirect Links, Plugin, PHP/cPanel Gateway, Script Tag, and Analytics &amp; Pixel/CAPI Only), Target-only Auto-Pixel Injection, Cloudflare cache bypass, and diagnostics.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/traffic-director/integrations"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold border border-zinc-200 dark:border-zinc-700 transition"
            >
              <Layers className="w-3.5 h-3.5 text-violet-500" />
              API Keys &amp; Health Monitor
            </Link>
          </div>
        </div>

        {/* Platform Switcher Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-200/80 dark:border-white/10">
          {PLATFORM_GUIDES.map((g) => {
            const active = g.id === activeGuide.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedId(g.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                  active
                    ? 'bg-violet-600 text-white border-violet-600 shadow-sm shadow-violet-600/20'
                    : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-violet-400 dark:hover:border-violet-500'
                }`}
              >
                {getPlatformIcon(g.id)}
                <span>{g.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Platform Deep-Dive */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="p-6 rounded-2xl bg-white/85 dark:bg-[#101117]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="p-2 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20">
                    {getPlatformIcon(activeGuide.id)}
                  </span>
                  <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
                    {activeGuide.name}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {activeGuide.summary}
                </p>
              </div>
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${getBadgeClasses(
                  activeGuide.badgeTone
                )}`}
              >
                {activeGuide.badge}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Target Location
                </span>
                <p className="font-mono text-zinc-800 dark:text-zinc-200 break-words">
                  {activeGuide.fileTarget}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Best For
                </span>
                <p className="text-zinc-800 dark:text-zinc-200">{activeGuide.bestFor}</p>
              </div>
            </div>

            {/* Numbered Step Cards */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                Step-by-Step Setup Checklist
              </h3>
              <div className="space-y-3">
                {activeGuide.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-zinc-50/90 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 space-y-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="text-sm font-bold text-zinc-900 dark:text-white">
                          {step.title}
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                    {step.code && (
                      <div className="mt-2 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden">
                        <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 border-b border-zinc-800">
                          <span className="text-[10px] font-mono text-zinc-400 flex items-center gap-1.5">
                            <FileCode2 className="w-3 h-3 text-violet-400" />
                            Snippet / Config
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${activeGuide.id}-${idx}`, step.code || '')}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-violet-400 hover:text-violet-300 cursor-pointer"
                          >
                            {copiedCode === `${activeGuide.id}-${idx}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="p-3 text-[11px] font-mono text-emerald-300 overflow-x-auto select-all">
                          <code>{step.code}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Anti-Cache Rules + Troubleshooting */}
        <div className="space-y-5">
          {/* Cloudflare & Server Anti-Cache Critical Note */}
          <div className="p-5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 space-y-3">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold text-sm">
              <RefreshCw className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              One-Time Cloudflare / CDN Cache Bypass
            </div>
            <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
              Our WordPress plugin and <code className="font-mono">index.php</code> automatically send{' '}
              <code className="font-mono">Cloudflare-CDN-Cache-Control: no-store</code>,{' '}
              <code className="font-mono">CDN-Cache-Control: no-store</code>, and{' '}
              <code className="font-mono">DONOTCACHEPAGE</code>.
            </p>
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1.5 pt-1">
              <div className="font-semibold">If your client domain sits behind Cloudflare:</div>
              <ol className="list-decimal list-inside space-y-1 text-[11.5px] leading-relaxed">
                <li>Open Cloudflare Dashboard for the client domain.</li>
                <li>
                  Go to <strong>Caching -&gt; Cache Rules</strong> and add{' '}
                  <code className="font-mono">Bypass Cache</code> (or Respect Origin Headers).
                </li>
                <li>
                  Go to <strong>Caching -&gt; Configuration</strong> and click{' '}
                  <strong>Purge Everything</strong> once to evict stale cached HTML.
                </li>
              </ol>
            </div>
          </div>

          {/* Platform Troubleshooting */}
          <div className="p-5 rounded-2xl bg-white/85 dark:bg-[#101117]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <AlertTriangle className="w-4 h-4 text-violet-500 shrink-0" />
              Troubleshooting ({activeGuide.shortName})
            </div>
            <div className="space-y-3">
              {activeGuide.troubleshooting.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 space-y-1.5 text-xs"
                >
                  <div className="font-bold text-zinc-900 dark:text-white">{item.symptom}</div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    <strong>Cause:</strong> {item.cause}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    <strong>Fix:</strong> {item.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Pre-Flight Checklist */}
          <div className="p-5 rounded-2xl bg-white/85 dark:bg-[#101117]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              Pre-Launch Verification
            </div>
            <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>Smart Link status is Active and has at least 1 Target Rule.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>Test with a mobile or whitelisted IPv4/IPv6 in Link Logs.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>Confirm response headers show CF-Cache-Status: DYNAMIC (not HIT).</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* All Supported Platforms Comparison Matrix */}
      <div className="p-6 rounded-2xl bg-white/85 dark:bg-[#101117]/90 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Supported Platforms Matrix
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Click any platform row to jump directly to its installation instructions above.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-2.5 pr-4 font-bold">Platform</th>
                <th className="py-2.5 pr-4 font-bold">Execution Mode</th>
                <th className="py-2.5 pr-4 font-bold">Bot / View-Source Stealth</th>
                <th className="py-2.5 pr-4 font-bold">Cache Bypass</th>
                <th className="py-2.5 font-bold">File Rename Needed?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {QUICK_COMPARISON.map((row) => (
                <tr
                  key={row.platform}
                  onClick={() => setSelectedId(row.id)}
                  className={`cursor-pointer transition ${
                    selectedId === row.id
                      ? 'bg-violet-50/70 dark:bg-violet-950/30'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <td className="py-3 pr-4 font-semibold text-zinc-900 dark:text-white">
                    {row.platform}
                  </td>
                  <td className="py-3 pr-4 text-zinc-600 dark:text-zinc-300">{row.mode}</td>
                  <td className="py-3 pr-4">
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      {row.stealth}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-zinc-600 dark:text-zinc-300">{row.cacheControl}</td>
                  <td className="py-3 text-zinc-600 dark:text-zinc-300">{row.renameRequired}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
