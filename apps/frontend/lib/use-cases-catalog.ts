export interface UseCasePage {
  slug: string;
  audience: string;
  badge: string;
  seoTitle: string;
  seoDescription: string;
  h1: string;
  problemStatement: string;
  recommendedTier: {
    name: string;
    price: string;
    href: string;
    cta: string;
  };
  secondaryPath: {
    label: string;
    href: string;
  };
  workflows: Array<{
    title: string;
    detail: string;
  }>;
  metricsWeImprove: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const USE_CASES_CATALOG: UseCasePage[] = [
  {
    slug: 'performance-agencies',
    audience: 'Performance Agencies',
    badge: 'Primary ICP · Multi-Client',
    seoTitle: 'Ad Attribution, Bot Shield & CAPI for Performance Agencies | 180 Traffic Director',
    seoDescription:
      'Replace fragmented Stape, UTM sheets, form builders, and link trackers across 11–33 client funnels with one tenant-isolated INR/USD workspace.',
    h1: 'One Sovereign Workspace for Multi-Client Performance Agencies',
    problemStatement:
      'Agencies running 10–30 client accounts waste hours stitching Stape containers, Google Sheets UTMs, external form builders, and separate trackers — paying USD on every tool while clients ask why Meta reports fewer purchases than their CRM.',
    recommendedTier: {
      name: 'Enterprise Sovereign',
      price: '$119/mo (~₹10,000/mo)',
      href: '/pricing',
      cta: 'View Agency Plan',
    },
    secondaryPath: {
      label: 'Join Agency Partner Program',
      href: '/partners',
    },
    workflows: [
      {
        title: 'Strict Tenant & Client Isolation',
        detail: 'Separate Smart Links, custom CNAME domains, 180 Forms, and Pixel/CAPI tokens cleanly inside one agency seat.',
      },
      {
        title: 'Live CAPI Health & Deduplication Proof',
        detail: 'Show clients Meta Test Event Code deliveries, HTTP status logs, and shared event_id match rates in seconds.',
      },
      {
        title: '1-Click Global Threat & ASN Lists',
        detail: 'Maintain reusable bot/datacenter blocklists and attach them across every new client launch instantly.',
      },
      {
        title: 'Free Client-Facing Utility Tools',
        detail: 'Standardize agency UTMs with /utm-builder and strip duplicate EXIF/C2PA metadata via /metadata-remover.',
      },
    ],
    metricsWeImprove: [
      'Lower SaaS overhead per client compared to stacking USD trackers',
      'Cleaner Signal-to-Noise on client Meta & Google Pixel optimization',
      'Faster client onboarding from DNS CNAME to verified test event',
    ],
    faqs: [
      {
        question: 'Can agencies invite team members with role permissions?',
        answer: 'Yes. Enterprise Sovereign includes team RBAC access and multi-pixel CAPI deduplication.',
      },
    ],
  },
  {
    slug: 'meta-media-buyers',
    audience: 'Meta Media Buyers',
    badge: 'Andromeda & CAPI Ready',
    seoTitle: 'Meta Ads Edge Protection, UTMs & Server CAPI for Media Buyers | 180',
    seoDescription:
      'Keep fbclid intact across HTTP 200 reverse proxies, screen automated bots, clean creative metadata, and send deduplicated Server-Side Meta CAPI events.',
    h1: 'Built for Meta Ads Media Buyers Scaling on Clean Signals',
    problemStatement:
      'Post-Andromeda Meta scaling depends on clean creative signals and verified conversion data. Bot clicks, broken redirects that drop fbclid, and iOS/ad-blocker event loss starve your Pixel of the purchases it needs to optimize.',
    recommendedTier: {
      name: 'Pro Armor',
      price: '$35/mo (~₹3,000/mo)',
      href: '/pricing',
      cta: 'Start with Pro Armor',
    },
    secondaryPath: {
      label: 'Read Meta CAPI Guide',
      href: '/docs/meta-ads',
    },
    workflows: [
      {
        title: 'Preserve fbclid & Dynamic Macros',
        detail: 'Keep {{campaign.id}}, {{adset.id}}, {{ad.id}}, and fbclid unmangled through HTTP 200 reverse proxies.',
      },
      {
        title: 'Dual Browser + Server CAPI Dedup',
        detail: 'Share identical event_id across browser fbq() and encrypted AES-256-GCM server POST dispatches.',
      },
      {
        title: 'Ad Creative Metadata Sanitization',
        detail: 'Strip EXIF, XMP, Adobe edit history, PNG prompts, and C2PA manifests before uploading creative variations.',
      },
    ],
    metricsWeImprove: [
      'Higher conversion event capture despite browser blockers',
      'Stronger Event Match Quality inputs (_fbp, _fbc, SHA-256 PII)',
      'Less bot pollution skewing ad-set learning',
    ],
    faqs: [
      {
        question: 'Does this guarantee my Meta ad sets will never be rejected?',
        answer: 'No tool can guarantee Meta approvals. 180 protects traffic quality, keeps URLs clean, and improves attribution accuracy while final review stays with Meta.',
      },
    ],
  },
  {
    slug: 'd2c-ecommerce',
    audience: 'D2C & E-Commerce Brands',
    badge: 'Revenue Attribution',
    seoTitle: 'Server-Side Purchase CAPI & Bot Filtering for D2C Brands | 180',
    seoDescription:
      'Stop losing 10–30% of checkout attribution on Shopify or custom D2C stores. Keep domains intact via HTTP 200 proxy and send verified Purchase events via CAPI.',
    h1: 'Recover Missing Checkout Attribution for D2C Brands',
    problemStatement:
      'D2C founders spend heavily on Meta and Google shopping/video ads while browser-only pixels miss repeat orders, iOS checkouts, and ad-blocked buyers — causing profitable ad sets to look unprofitable in Ads Manager.',
    recommendedTier: {
      name: 'Sales Generation (Managed) or Pro Armor',
      price: '₹21,000 service · $35/mo SaaS',
      href: '/services/sales-generation-services',
      cta: 'Explore Sales Generation',
    },
    secondaryPath: {
      label: 'Compare vs Stape',
      href: '/vs/stape',
    },
    workflows: [
      {
        title: 'Verified Purchase Webhook Sync',
        detail: 'Only trigger server Purchase events after verified payment confirmation rather than thank-you page refreshes.',
      },
      {
        title: 'In-Place Checkout Continuity',
        detail: 'Stream landing pages and stores at HTTP 200 OK while keeping cookies, carts, and payment gateways intact.',
      },
      {
        title: 'Bot & Competitor Scraper Shielding',
        detail: 'Prevent spy tools and automated datacenter probes from skewing add-to-cart and checkout analytics.',
      },
    ],
    metricsWeImprove: [
      'Zero double counting between browser Pixel and backend Purchase webhook',
      'Cleaner ROAS visibility by campaign, geo, and ISP',
    ],
    faqs: [
      {
        question: 'Do I have to rebuild my Shopify or custom store?',
        answer: 'No. You can deploy via a single async JS tag, Edge Middleware, PHP snippet, or custom CNAME reverse proxy.',
      },
    ],
  },
  {
    slug: 'ayurveda-and-wellness',
    audience: 'Ayurveda, Wellness & Health',
    badge: 'Policy-Aligned Vertical',
    seoTitle: 'Compliant Ad Funnels, CAPI & Tracking for Ayurveda & Wellness | 180',
    seoDescription:
      'Structured landing disclosures, safe-word copy reviews, bot screening, and Server-Side Meta CAPI tracking for Ayurveda, skincare, and wellness brands.',
    h1: 'Policy-Aligned Advertising & Tracking for Wellness Brands',
    problemStatement:
      'Wellness, skincare, and Ayurvedic brands face strict ad-policy reviews around medical claims, before/after visuals, and personal-attribute language — while needing reliable lead/purchase attribution to scale profitably.',
    recommendedTier: {
      name: 'Lead Generation (Managed)',
      price: '₹16,000 (50/50 split)',
      href: '/services/sales-leads',
      cta: 'View Lead Generation Service',
    },
    secondaryPath: {
      label: 'Explore ₹999 Masterclass',
      href: '/courses',
    },
    workflows: [
      {
        title: 'Claim & Disclosure Audits (48-Hr SLA)',
        detail: 'Review landing copy, disclaimers, and creative hooks to remove unsupported cure claims before scaling spend.',
      },
      {
        title: '180 Forms Qualification for Consultation Calls',
        detail: 'Capture high-intent wellness inquiries with automatic Pixel Manager & CAPI sync.',
      },
      {
        title: 'Clean Attribution on Sensitive Verticals',
        detail: 'Keep tracking tokens and server events structured without exposing raw PII in browser URLs.',
      },
    ],
    metricsWeImprove: [
      'Stronger policy hygiene before submitting campaigns for review',
      'Higher qualified-lead rates via structured qualification questions',
    ],
    faqs: [
      {
        question: 'Can you run ads promising medical cures?',
        answer: 'No. We strictly require compliant product positioning and proper disclaimers on all managed campaigns and training.',
      },
    ],
  },
  {
    slug: 'edtech-and-coaching',
    audience: 'EdTech, Courses & Coaching',
    badge: 'Lead & Enrollment Funnels',
    seoTitle: 'Lead Qualification Forms & CAPI Attribution for EdTech & Coaching | 180',
    seoDescription:
      'Turn workshop registrations and course inquiries into verified Meta CAPI events with 180 Forms, WhatsApp routing, and clean UTM attribution.',
    h1: 'Fill Qualified Webinars & Course Cohorts with Clean Attribution',
    problemStatement:
      'Course creators and coaching teams often optimize Meta Instant Forms or web pages for raw cheap leads — filling WhatsApp groups with uninterested clicks instead of paying students.',
    recommendedTier: {
      name: 'Starter Edge or Pro Armor',
      price: '$24–$35/mo (~₹2,000–₹3,000)',
      href: '/pricing',
      cta: 'View Plans',
    },
    secondaryPath: {
      label: 'See ₹999 Course Funnel',
      href: '/courses',
    },
    workflows: [
      {
        title: 'Qualification Forms Connected to Pixels',
        detail: 'Embed 180 Forms and fire deduplicated Lead or CompleteRegistration events directly into your Pixel Manager.',
      },
      {
        title: 'Clean Thank-You Verification',
        detail: 'Fire Purchase events exclusively on verified backend payment confirmation rather than unguarded URLs.',
      },
      {
        title: 'Free UTM Builder for YouTube, Reels & Ads',
        detail: 'Track exact webinar registrations across WhatsApp, Instagram, YouTube, and Meta Ads without broken casing.',
      },
    ],
    metricsWeImprove: [
      'Higher show-up and buyer-intent quality per Rupee spent',
      'Exact campaign-to-enrollment attribution without spreadsheet guesswork',
    ],
    faqs: [
      {
        question: 'Can I launch a ₹999 course funnel with 180?',
        answer: 'Yes. Our own ₹999 English & Hindi Masterclass runs on 180 Forms, verified payment callbacks, and automated SMTP welcome emails.',
      },
    ],
  },
  {
    slug: 'lead-gen-clinics',
    audience: 'Clinics, Real Estate & High-Ticket Local',
    badge: 'High-Intent Leads',
    seoTitle: 'High-Intent Lead Generation & Bot Protection for Clinics & B2B | 180',
    seoDescription:
      'Filter spam form fills, capture verified buyer leads with 180 Forms, and track cost per qualified inquiry across Meta & Google Ads.',
    h1: 'Filter Out Junk Form Spam & Scale Qualified Inquiries',
    problemStatement:
      'Local clinics, real estate desks, and B2B consultants lose sales-rep hours calling fake numbers generated by automated form bots and accidental mobile clicks.',
    recommendedTier: {
      name: 'Lead Generation (Managed)',
      price: '₹16,000 (50/50 split)',
      href: '/services/sales-leads',
      cta: 'Request Service',
    },
    secondaryPath: {
      label: 'Try Free UTM Builder',
      href: '/utm-builder',
    },
    workflows: [
      {
        title: 'Pre-Form Bot & Datacenter Screening',
        detail: 'Block known automated crawlers and datacenter proxies before they reach your lead capture page.',
      },
      {
        title: 'Webhook + WhatsApp Speed-to-Lead',
        detail: 'Push real inquiries directly to CRM/webhooks so reps contact buyers within minutes.',
      },
    ],
    metricsWeImprove: [
      'Fewer junk/bot submissions reaching your sales desk',
      'Clearer visibility on Cost Per Qualified Lead (CPQL)',
    ],
    faqs: [
      {
        question: 'How fast can a managed lead campaign launch?',
        answer: 'Forensic audit completes in 48 hours; Server CAPI, lead funnel, and live ads deploy in 4–6 business days.',
      },
    ],
  },
];

export function getUseCaseBySlug(slug: string): UseCasePage | undefined {
  return USE_CASES_CATALOG.find((item) => item.slug === slug);
}
