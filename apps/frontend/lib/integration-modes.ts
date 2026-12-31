export type TrafficIntegrationMode =
  | 'smart_link'
  | 'wordpress_plugin'
  | 'php_gateway'
  | 'script_tag'
  | 'pixel_only';

export type StarterRulePresetKey =
  | 'none'
  | 'tiktok_mobile'
  | 'meta_buyers'
  | 'google_buyers'
  | 'all_humans';

export interface IntegrationModeSpec {
  id: TrafficIntegrationMode;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  badge: string;
  supportsLocalFiles: boolean;
  supportsServerCloaking: boolean;
  usesBrowserPixelAutoInject: boolean;
  isPixelOnly: boolean;
  recommendedFor: string;
  pixelGuidanceTitle: string;
  pixelGuidanceBody: string;
}

export const INTEGRATION_MODE_SPECS: Record<TrafficIntegrationMode, IntegrationModeSpec> = {
  smart_link: {
    id: 'smart_link',
    label: 'Cloaked Redirect Link',
    shortLabel: 'Redirect Link',
    tagline: 'Share link or custom domain directly in ads',
    description:
      'Use a cloaked tracking URL (/r/slug or custom domain). No PHP or script upload needed. Ideal when sending paid clicks to an external or affiliate offer URL.',
    badge: 'Zero Code',
    supportsLocalFiles: false,
    supportsServerCloaking: true,
    usesBrowserPixelAutoInject: false,
    isPixelOnly: false,
    recommendedFor: 'Affiliate offers, third-party checkouts, quick ad links',
    pixelGuidanceTitle: 'External Redirect Links & Pixel/CAPI Tracking',
    pixelGuidanceBody:
      'When redirecting visitors (302) to a third-party page you do not own, browser Pixel scripts cannot load on that external site. Use the S2S Conversion Postback webhook below (or paste the Async Pixel Script only on your own Checkout / Thank-You pages).',
  },
  wordpress_plugin: {
    id: 'wordpress_plugin',
    label: 'Plugin',
    shortLabel: 'Plugin',
    tagline: '1-click .zip upload inside wp-admin (WP, WooCommerce, Elementor)',
    description:
      'Cloaks your live WordPress, WooCommerce, or ClassicPress site directly on your domain (HTTP 200 OK). Keeps your live pages as the Safe Page for bots and auto-injects your Pixel onto verified Target traffic.',
    badge: 'Stealth 200 OK',
    supportsLocalFiles: true,
    supportsServerCloaking: true,
    usesBrowserPixelAutoInject: true,
    isPixelOnly: false,
    recommendedFor: 'WordPress 5+, WooCommerce, Elementor, Divi, Bricks, WP.com Business, ClassicPress',
    pixelGuidanceTitle: 'Auto-Injected on Target Traffic Only',
    pixelGuidanceBody:
      'Your Plugin automatically injects the Universal Pixel inside <head> for verified human Target visitors (when Auto-Inject is enabled) — ad review bots on your Safe Page never see your Pixel ID.',
  },
  php_gateway: {
    id: 'php_gateway',
    label: 'PHP / cPanel Gateway',
    shortLabel: 'PHP Gateway',
    tagline: 'Drop index.php next to safe.html & offer.html',
    description:
      'Executes server-side PHP on Apache, Nginx, LiteSpeed, or cPanel before any HTML renders. Supports local files (safe.html / offer.html), live URLs, and Hosted HTML at HTTP 200 OK.',
    badge: 'Stealth PHP',
    supportsLocalFiles: true,
    supportsServerCloaking: true,
    usesBrowserPixelAutoInject: true,
    isPixelOnly: false,
    recommendedFor: 'Custom HTML hosting, cPanel, Hostinger File Manager, VPS',
    pixelGuidanceTitle: 'Auto-Injected in Target HTML (PHP Gateway)',
    pixelGuidanceBody:
      'When your PHP gateway serves local offer HTML, Hosted HTML, or Reverse-Proxied Target pages, it automatically injects your Pixel script cleanly before </head> — Safe Page bots stay 100% clean.',
  },
  script_tag: {
    id: 'script_tag',
    label: 'HTML / Script Injection',
    shortLabel: 'Script Tag',
    tagline: 'Paste zero-flash <script> in page <head> (or Next.js)',
    description:
      'Client-side anti-flicker tag for static site builders (Shopify, Webflow, Wix, ClickFunnels) — plus optional Next.js/Vercel/Express Edge Middleware code.',
    badge: 'Any Builder',
    supportsLocalFiles: false,
    supportsServerCloaking: false,
    usesBrowserPixelAutoInject: true,
    isPixelOnly: false,
    recommendedFor: 'Shopify, Webflow, ClickFunnels, Wix, Next.js',
    pixelGuidanceTitle: 'Target-Gated Dynamic Pixel Loading',
    pixelGuidanceBody:
      'Your Cloaking Tag dynamically loads the Conversion Pixel only after our edge confirms a verified human Target visitor (when Auto-Inject is enabled), shielding Pixel IDs from crawlers.',
  },
  pixel_only: {
    id: 'pixel_only',
    label: 'Analytics & Pixel / CAPI Only',
    shortLabel: 'Pixel & Analytics',
    tagline: 'Full traffic stats + Meta/Google CAPI without cloaking',
    description:
      'Track clean visitor analytics and fire deduplicated Meta Conversions API & Google Ads events on your own website without blocking or redirecting traffic.',
    badge: 'No Cloaking',
    supportsLocalFiles: false,
    supportsServerCloaking: false,
    usesBrowserPixelAutoInject: false,
    isPixelOnly: true,
    recommendedFor: 'E-commerce stores, direct landing pages, clean CAPI tracking',
    pixelGuidanceTitle: 'Direct Website Analytics & Hybrid CAPI Active',
    pixelGuidanceBody:
      'Paste the single Universal Async Pixel Script below into your website <head>. All visits are logged to Analytics with bot-filtered Meta/Google CAPI deduplication and zero redirects.',
  },
};

export const INTEGRATION_MODE_LIST: IntegrationModeSpec[] = [
  INTEGRATION_MODE_SPECS.smart_link,
  INTEGRATION_MODE_SPECS.wordpress_plugin,
  INTEGRATION_MODE_SPECS.php_gateway,
  INTEGRATION_MODE_SPECS.script_tag,
  INTEGRATION_MODE_SPECS.pixel_only,
];

/**
 * Resolves the effective integration mode for a link (supports legacy links where `integrationMode` is null).
 */
export function resolveLinkIntegrationMode(link: any): {
  mode: TrafficIntegrationMode;
  isExplicit: boolean;
} {
  const raw = String(link?.integrationMode || '').trim().toLowerCase();
  if (raw && raw in INTEGRATION_MODE_SPECS) {
    return { mode: raw as TrafficIntegrationMode, isExplicit: true };
  }
  if (link?.shieldMode === 'client_shield') {
    return { mode: 'script_tag', isExplicit: false };
  }
  if (link?.safePageSourceMode === 'local_file') {
    return { mode: 'php_gateway', isExplicit: false };
  }
  return { mode: 'smart_link', isExplicit: false };
}

export const STARTER_RULE_PRESET_OPTIONS: Array<{
  id: StarterRulePresetKey;
  label: string;
  hint: string;
}> = [
  {
    id: 'tiktok_mobile',
    label: 'TikTok Ads Buyers',
    hint: 'Routes human TikTok ad clicks (ttclid)',
  },
  {
    id: 'meta_buyers',
    label: 'Meta / IG Ads Buyers',
    hint: 'Routes clean Meta & Instagram click IDs',
  },
  {
    id: 'google_buyers',
    label: 'Google Ads Buyers',
    hint: 'Routes human Google Ads clicks (gclid/wbraid/gbraid)',
  },
  {
    id: 'all_humans',
    label: 'All Real Humans',
    hint: 'Filters out bots, VPNs, and datacenters',
  },
  {
    id: 'none',
    label: 'Start with 0 Rules (Safe Only)',
    hint: 'Add custom targeting rules later',
  },
];
