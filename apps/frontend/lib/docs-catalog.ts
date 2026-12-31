export type DocsTopicId =
  | 'overview'
  | 'deployment-modes'
  | 'cloaking-rules'
  | 'wordpress-and-php'
  | 'script-and-edge'
  | 'meta-ads'
  | 's2s-postbacks'
  | '180-forms'
  | 'creative-cloaking'
  | 'playbooks';

export interface DocsTocItem {
  id: string;
  label: string;
}

export interface DocsTopicMeta {
  id: DocsTopicId;
  category: string;
  title: string;
  shortTitle: string;
  href: string;
  readTime: string;
  description: string;
  keywords: string[];
  toc: DocsTocItem[];
}

export interface DocsCategoryGroup {
  category: string;
  items: DocsTopicMeta[];
}

export const DOCS_TOPICS: DocsTopicMeta[] = [
  {
    id: 'overview',
    category: 'Getting Started',
    title: 'Platform Overview & Architecture',
    shortTitle: 'Overview & Architecture',
    href: '/docs',
    readTime: '4 min read',
    description:
      'Complete architecture overview of 180 Traffic Director: Edge Cloaking, Threat Shield, Auto-Injected Pixels, Meta CAPI, 180 Forms, and Creative Cloaking.',
    keywords: ['180 traffic director docs', 'getting started', 'cloaking architecture', 'meta capi'],
    toc: [
      { id: 'architecture-map', label: '2D Ecosystem Map' },
      { id: 'quick-start', label: '5-Minute Quick Start' },
      { id: 'core-modules', label: 'Core Modules' },
      { id: 'security-model', label: 'Security & Isolation' },
    ],
  },
  {
    id: 'deployment-modes',
    category: 'Getting Started',
    title: '5 Deployment Modes Explained',
    shortTitle: '5 Deployment Modes',
    href: '/docs/deployment-modes',
    readTime: '5 min read',
    description:
      'Choose the right deployment mode when creating a project: Cloaked Redirect Link, Plugin, PHP / cPanel Gateway, HTML / Script Injection, or Analytics & Pixel/CAPI Only.',
    keywords: ['deployment modes', 'smart link', 'wordpress plugin', 'php gateway', 'pixel only'],
    toc: [
      { id: 'modes-visual', label: '5 Modes Visual Map' },
      { id: 'mode-breakdown', label: 'When to Use Each Mode' },
      { id: 'comparison-table', label: 'Feature & Pixel Matrix' },
    ],
  },
  {
    id: 'cloaking-rules',
    category: 'Cloaking & Routing',
    title: 'Routing Rules, Priority Matrix & Threat Shield',
    shortTitle: 'Rules & Threat Shield',
    href: '/docs/cloaking-rules',
    readTime: '6 min read',
    description:
      'How Threat Shield (IPv4 allow/blocklists, ASN/bot screening) and top-to-bottom Priority Matrix Rules decide Safe Fallback vs Target Offer in under 5ms.',
    keywords: ['routing rules', 'threat shield', 'ipv4 whitelist', 'http 200 proxy', '302 redirect'],
    toc: [
      { id: 'decision-flow', label: '2D Decision Pipeline' },
      { id: 'threat-shield', label: 'Threat Shield & IPv4' },
      { id: 'priority-matrix', label: 'Priority Rules & Split Tests' },
      { id: 'proxy-vs-redirect', label: 'HTTP 200 Proxy vs 302' },
    ],
  },
  {
    id: 'wordpress-and-php',
    category: 'Integrations',
    title: 'Plugin (.zip) & PHP / cPanel Gateway',
    shortTitle: 'Plugin & PHP Gateway',
    href: '/docs/wordpress-and-php',
    readTime: '7 min read',
    description:
      'Step-by-step installation for 1-Click Plugin (.zip v1.4), supported vs unsupported plugin platforms, cPanel/Apache index.php Gateway, offer.html/inde.php setups, and Cloudflare Cache Bypass.',
    keywords: ['plugin', 'wordpress plugin', 'woocommerce', 'index.php', 'cpanel cloaking', 'cloudflare bypass cache'],
    toc: [
      { id: 'stealth-loop', label: '2D Stealth HTTP 200 Loop' },
      { id: 'wordpress-setup', label: 'Plugin (.zip) & Supported Platforms' },
      { id: 'php-cpanel-setup', label: 'PHP / cPanel Gateway' },
      { id: 'cloudflare-cache', label: 'Cloudflare Cache Bypass' },
      { id: 'troubleshooting-wp-php', label: 'Troubleshooting' },
    ],
  },
  {
    id: 'script-and-edge',
    category: 'Integrations',
    title: 'Shopify, Webflow, Next.js & Node.js Setup',
    shortTitle: 'Script Tag, Next.js & Node',
    href: '/docs/script-and-edge',
    readTime: '5 min read',
    description:
      'Integrate HTML/Script zero-flash tags on Shopify, Webflow, Wix, and ClickFunnels, or deploy sub-5ms Edge Middleware on Vercel/Next.js and Node.js/Express.',
    keywords: ['shopify cloaking', 'webflow tag', 'nextjs middleware', 'express middleware'],
    toc: [
      { id: 'html-builders', label: 'Shopify / Webflow / HTML' },
      { id: 'nextjs-vercel', label: 'Vercel & Next.js Edge' },
      { id: 'node-express', label: 'Node.js & Express' },
    ],
  },
  {
    id: 'meta-ads',
    category: 'Pixels, Meta Ads & CAPI',
    title: 'Meta Ads, Pixel & Server CAPI Guide',
    shortTitle: 'Meta Ads & CAPI',
    href: '/docs/meta-ads',
    readTime: '9 min read',
    description:
      'Complete production guide for Meta Conversions API (Graph v22.0): Auto-Injected Pixels, event_id deduplication, SHA-256 PII normalization, _fbc synthesis, multi-dataset CAPI, and EMQ 9.0+.',
    keywords: ['meta ads docs', 'meta capi', 'pixel deduplication', 'event match quality', '180pay'],
    toc: [
      { id: 'capi-visual', label: '2D Deduplication Pipeline' },
      { id: 'setup-steps', label: '6-Step Setup Checklist' },
      { id: 'universal-tag', label: 'Universal Async Tag & Auto-Inject' },
      { id: 'signed-webhooks', label: 'Signed Payment & 180Pay Webhooks' },
      { id: 'dataset-quality', label: 'Meta Dataset Quality API' },
      { id: 'emq-matrix', label: 'EMQ Signal Matrix' },
      { id: 'headless-snippets', label: 'Custom Checkout Code' },
    ],
  },
  {
    id: 's2s-postbacks',
    category: 'Pixels, Meta Ads & CAPI',
    title: 'S2S Conversion Postbacks & UTM Macros',
    shortTitle: 'S2S Postbacks & Macros',
    href: '/docs/s2s-postbacks',
    readTime: '4 min read',
    description:
      'Wire server-to-server affiliate/checkout postbacks (/r/postback/:slug) and preserve dynamic click IDs and UTM parameters across Meta, Google Ads, and TikTok.',
    keywords: ['s2s postback', 'click_id', 'utm macros', 'google valuetrack', 'tiktok ttclid'],
    toc: [
      { id: 's2s-diagram', label: '2D S2S Postback Flow' },
      { id: 'postback-endpoint', label: 'Postback URL Format' },
      { id: 'ad-network-macros', label: 'Meta, Google & TikTok Macros' },
    ],
  },
  {
    id: '180-forms',
    category: 'Forms & Creatives',
    title: '180 Forms: Lead Capture, Webhooks & CAPI',
    shortTitle: '180 Forms Guide',
    href: '/docs/180-forms',
    readTime: '5 min read',
    description:
      'Build conversion-ready forms on /f/:slug or custom embeds with _gotcha spam traps, lead-to-CAPI attribution, custom webhooks, and verified Purchase callbacks.',
    keywords: ['180 forms', 'lead capture', 'meta capi lead', 'form webhook'],
    toc: [
      { id: 'forms-diagram', label: '2D Capture & Payment Loop' },
      { id: 'form-studio', label: 'Creating & Embedding Forms' },
      { id: 'lead-to-purchase', label: 'Lead vs Verified Purchase' },
    ],
  },
  {
    id: 'creative-cloaking',
    category: 'Forms & Creatives',
    title: 'Creative Cloaking & Metadata Remover',
    shortTitle: 'Creative Cloaking',
    href: '/docs/creative-cloaking',
    readTime: '5 min read',
    description:
      'Inspect and strip EXIF GPS, Adobe XMP, PNG prompts, and C2PA manifests from images & MP4 videos, generate unique dHash variants, and save directly into Live Cloaked Frames.',
    keywords: ['creative cloaking', 'metadata remover', 'c2pa remover', 'dhash', 'bitmorph'],
    toc: [
      { id: 'creative-diagram', label: '2D Sanitizer & Frame Loop' },
      { id: 'metadata-sanitizer', label: 'Auto vs Manual Sanitizer' },
      { id: 'cloaked-frames', label: 'Live Cloaked Frames & Tokens' },
    ],
  },
  {
    id: 'playbooks',
    category: 'Playbooks & Guides',
    title: 'Attribution, Bot Defense & Compliance Playbooks',
    shortTitle: 'Growth Playbooks',
    href: '/docs/playbooks',
    readTime: '8 min read',
    description:
      'Deep technical playbooks covering ad tracking comparisons, bot click defense, paid health/wellness policy checklists, and C2PA metadata hygiene.',
    keywords: ['ad tracking playbooks', 'bot fraud prevention', 'meta compliance checklist'],
    toc: [
      { id: 'playbook-index', label: 'All Playbooks' },
      { id: 'playbook-deep-dives', label: 'Full Playbook Notes' },
    ],
  },
];

export const DOCS_CATEGORY_ORDER = [
  'Getting Started',
  'Cloaking & Routing',
  'Integrations',
  'Pixels, Meta Ads & CAPI',
  'Forms & Creatives',
  'Playbooks & Guides',
] as const;

export function getGroupedDocs(): DocsCategoryGroup[] {
  return DOCS_CATEGORY_ORDER.map((category) => ({
    category,
    items: DOCS_TOPICS.filter((t) => t.category === category),
  })).filter((g) => g.items.length > 0);
}

export function getDocsTopicById(id: string): DocsTopicMeta | undefined {
  return DOCS_TOPICS.find((t) => t.id === id);
}

export function getAdjacentDocsTopics(id: DocsTopicId): {
  prev: DocsTopicMeta | null;
  next: DocsTopicMeta | null;
} {
  const idx = DOCS_TOPICS.findIndex((t) => t.id === id);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? DOCS_TOPICS[idx - 1] : null,
    next: idx < DOCS_TOPICS.length - 1 ? DOCS_TOPICS[idx + 1] : null,
  };
}
