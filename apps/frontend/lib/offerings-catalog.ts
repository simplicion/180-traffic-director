export type OfferingType = 'service' | 'course';

export interface OfferingFaq {
  question: string;
  answer: string;
}

export interface OfferingWorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface ServiceOffering {
  slug: string;
  type: 'service';
  category: string;
  badge: string;
  title: string;
  headline: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  summary: string;
  priceInr: string;
  priceUsd: string;
  billingCycle: string;
  onboardingFeeNote: string;
  deliverySla: string;
  idealFor: string[];
  deliverables: string[];
  whatsIncluded: string[];
  scopeExclusions: string[];
  workflow: OfferingWorkflowStep[];
  termsAndConditions: string[];
  faqs: OfferingFaq[];
  vanityFormSlug?: string;
}

export interface CourseModule {
  moduleNumber: string;
  title: string;
  duration: string;
  topics: string[];
}

export interface CourseOffering {
  slug: string;
  type: 'course';
  category: string;
  badge: string;
  title: string;
  headline: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  summary: string;
  priceInr: string;
  priceUsd: string;
  billingCycle: string;
  format: string;
  duration: string;
  skillLevel: string;
  language: string;
  idealFor: string[];
  deliverables: string[];
  curriculum: CourseModule[];
  prerequisites: string[];
  termsAndConditions: string[];
  faqs: OfferingFaq[];
  vanityFormSlug?: string;
}

export const SERVICE_OFFERINGS: ServiceOffering[] = [
  {
    slug: 'sales-leads',
    type: 'service',
    category: 'Lead Generation · Server Tracking Included',
    badge: 'Qualified Pipeline Engine',
    title: 'Lead Generation',
    headline:
      'Done-For-You High-Intent Lead Generation with Managed Meta & Google Ads, CRO Lead Funnels, Hinglish Creative Scripting & Server-Side CAPI Included',
    seoTitle:
      'Lead Generation Service (Managed Ads, Funnels & Server CAPI Included) | 180 Traffic Director',
    seoDescription:
      'Predictable qualified sales leads across Meta Ads, Google Ads, WhatsApp & CRM funnels. Includes full media buying, mobile CRO lead pages, 180 Forms qualification, Hinglish hooks, policy compliance & Server-Side CAPI attribution.',
    keywords: [
      'sales leads generation agency india',
      'b2b high intent lead generation meta ads',
      'qualified whatsapp and crm lead funnels',
      'lead generation with server capi tracking',
      '180 forms lead capture and qualification service',
    ],
    summary:
      'Built for service businesses, high-ticket clinics, EdTech/coaching funnels, real estate, SaaS, and B2B teams that want qualified buyer inquiries instead of cheap junk clicks. Every service & server tracking layer is included in one retainer: full campaign management, mobile CRO lead pages, 180 Forms routing, Hinglish creative scripts, policy-safe compliance audits, and dual Browser + Server CAPI Lead/Schedule deduplication.',
    priceInr: '₹16,000',
    priceUsd: '$189',
    billingCycle: '50% Before Starting (₹8,000) · 50% After 15 Days (₹8,000)',
    onboardingFeeNote:
      'Flexible 50/50 split: Pay ₹8,000 (50%) before starting for Week 1 audit, Server CAPI & launch — remaining ₹8,000 (50%) after 15 days. Zero hidden fees (excl. ad spend).',
    deliverySla:
      'Forensic audit in 48 hours · Server CAPI, lead funnel & live ads deployed in 4–6 business days',
    idealFor: [
      'High-ticket service brands, B2B teams, clinics & agencies needing sales-ready calls and WhatsApp/CRM leads',
      'Coaches, EdTech, SaaS & consulting teams filtering out low-intent clicks with multi-step budget qualification',
      'Advertisers in strict/sensitive categories needing compliant pre-landers, safe-word copywriting & clean attribution',
    ],
    deliverables: [
      'Full Meta & Google Ads campaign management engineered for qualified Lead, CompleteRegistration & Booked-Call intent',
      'All Server-Side Tracking included: 180 Async Tag + dual Browser Pixel & Meta CAPI with event_id deduplication & _td_eid matching',
      'High-converting mobile-first Lead Funnel + embedded 180 Forms qualification with WhatsApp/email & CRM webhook sync',
      'Hinglish & English direct-response video scripts, static lead-magnet creatives & compliant ad copy variations included',
      '48-hour Ad Account & Business Manager forensic audit + policy-safe landing disclosures & DPDP Act 2025 compliance review',
      'Dynamic UTM taxonomy, custom Cloudflare CNAME routing, bot click shielding & weekly cost-per-qualified-lead reporting',
    ],
    whatsIncluded: [
      'Dedicated Senior Lead-Gen Buyer + Server Tracking Engineer + Conversion Copywriter',
      'Full CRM / Zapier / Webhook / WhatsApp lead routing with live Meta Test Event Code proof',
      'Automated click-fraud & datacenter bot filtering protecting lead form budgets',
      'Sensitive-category claim screening & ongoing policy health monitoring included',
    ],
    scopeExclusions: [
      'Direct Meta/Google ad spend budget (paid directly from your own ad account billing card)',
      'On-location physical studio shoots (scripted founder/UGC teleprompter briefs & static creatives are included)',
      'Automated platform approval promises (we engineer strict policy alignment while platform systems govern final review)',
    ],
    workflow: [
      {
        step: '01',
        title: 'Forensic Lead-Funnel & CAPI Audit',
        detail:
          'Diagnose ad account quality, Business Manager hygiene, Events Manager warnings, and lead-quality bottlenecks within 48 hours.',
      },
      {
        step: '02',
        title: 'Server CAPI, 180 Forms & CRO Build',
        detail:
          'Deploy first-party CNAME domain tracking, AES-encrypted Server CAPI tokens, event_id dedup, and high-intent 180 Lead Forms.',
      },
      {
        step: '03',
        title: 'Hinglish Creative Drop & Lead Launch',
        detail:
          'Launch scroll-stopping hooks, static concepts, and policy-compliant lead-gen campaigns with dynamic UTM attribution.',
      },
      {
        step: '04',
        title: 'SQL Quality Optimization & Scale',
        detail:
          'Feed qualified CRM lead signals back to Meta/Google algorithms weekly to push cost-per-booked-call steadily downward.',
      },
    ],
    termsAndConditions: [
      'All ad accounts, pixels, domains, creatives, and lead databases remain 100% owned by the client.',
      'Milestone billing split: 50% (₹8,000) due before starting onboarding, and remaining 50% (₹8,000) payable after 15 days of live execution.',
      'Package covers all campaign execution, CRO funnel/form setup, creative scripting, compliance reviews, and server CAPI engineering (excluding ad spend).',
      'Credentials and Meta CAPI tokens are stored AES-256-GCM encrypted at rest and never used for deceptive bait-and-switch.',
    ],
    faqs: [
      {
        question: 'Is Server-Side CAPI, funnel building, and creative scripting really included in Lead Generation?',
        answer:
          'Yes! Instead of charging extra for Server CAPI setup, 180 Forms integration, or landing-page copy/CRO, Lead Generation (₹16,000 / $189 — 50% upfront, 50% after 15 days) bundles media buying, mobile lead funnel setup, Hinglish ad scripts, compliance review, and Server CAPI deduplication into one transparent package.',
      },
      {
        question: 'How do you stop fake bots or low-intent users from flooding our sales team?',
        answer:
          'We combine 180 Traffic Director edge bot shielding on your landing URLs with multi-step budget/intent questions inside 180 Forms and Server CAPI filtering so your sales reps only speak with verified prospects.',
      },
    ],
  },
  {
    slug: 'sales-generation-services',
    type: 'service',
    category: 'Full-Funnel Revenue · All Services & Server Included',
    badge: 'All-Inclusive Growth Flagship',
    title: 'Sales Generation',
    headline:
      'Complete End-to-End Revenue Scaling: Managed Meta & Google Ads, Server-Side Purchase CAPI & Checkout Webhooks, CRO Stores, UGC Creatives & High-Scrutiny Compliance Included',
    seoTitle:
      'Sales Generation — End-to-End Ads, Server CAPI, CRO & Creatives Included | 180 Traffic Director',
    seoDescription:
      'Complete D2C & revenue growth service merging performance media buying, dual Browser + Server CAPI + Razorpay/Shopify webhooks, custom CRO landing pages, Hinglish creative sprints, and sensitive-category compliance audits.',
    keywords: [
      'sales generation services meta ads',
      'end to end d2c revenue scaling agency india',
      'server side capi razorpay shopify purchase webhook setup',
      'ayurvedic skincare high scrutiny ads compliance agency',
      'performance creative and cro funnel agency',
    ],
    summary:
      'Our flagship all-in-one revenue engine uniting everything needed to scale D2C stores, digital products, and high-scrutiny verticals (Ayurvedic, wellness, skincare, fintech education, skill gaming). One engagement covers full-funnel media buying, complete Server-Side CAPI + Razorpay/Stripe/Shopify Purchase webhooks, conversion-engineered landing/checkout CRO, Hinglish UGC creative packs, and 48-hour forensic policy audits.',
    priceInr: '₹21,000',
    priceUsd: '$249',
    billingCycle: '50% Before Starting (₹10,500) · 50% After 15 Days (₹10,500)',
    onboardingFeeNote:
      'Flexible 50/50 split: Pay ₹10,500 (50%) before starting for Week 1 CAPI, webhook & creative build — remaining ₹10,500 (50%) after 15 days (excl. ad spend).',
    deliverySla:
      'Account & CAPI audit within 48 hours · Live revenue stack, creatives & server webhooks in 5–7 business days',
    idealFor: [
      'D2C e-commerce & digital product brands losing 30–50% of Purchase attribution to Safari ITP, ad blockers & UPI checkout drops',
      'Ayurvedic, nutraceutical, beauty, financial-education & permitted gaming brands needing strict policy-aligned scaling',
      'Founders replacing fragmented 3-agency retainers (media buyer + tracking freelancer + CRO/creative team) with one execution partner',
    ],
    deliverables: [
      'End-to-end Meta, Instagram & Google Ads scaling (Advantage+, CBO, ABO & retargeting architecture)',
      'All Server-Side Tracking included: Dual Browser Pixel + Server CAPI + Razorpay / Stripe / Cashfree / Shopify S2S Purchase webhooks',
      'High-speed mobile CRO product/checkout landing pages + Hinglish UGC video scripts & 1:1 / 4:5 / 9:16 static creative packs included',
      'High-scrutiny ad policy screening, pre-landing editorial copy, privacy-safe CAPI parameter filtering & DPDP Act 2025 disclosures included',
      'Deep 48-hour Ad Account & Business Manager forensic audit + ongoing EMQ (9.0+) & Customer Feedback Score protection',
      'Custom Cloudflare CNAME edge routing, Visitor Journey scroll/drop diagnostics & weekly MER/contribution-margin reporting',
    ],
    whatsIncluded: [
      'Dedicated Senior Growth Strategist + Server CAPI Engineer + Creative/CRO Specialist',
      'Unlimited CAPI Test Event Code QA & Purchase deduplication reconciliation',
      'Up to 4 concurrent revenue funnels / product lines managed under one retainer',
      'Real-time 180 Traffic Director attribution & click-fraud shielding included',
    ],
    scopeExclusions: [
      'Direct ad network spend budget (billed directly by Meta/Google to client payment method)',
      'Physical actor/inventory shipping or studio rental (complete creative scripts & static/ad concepts included)',
      'Deceptive cloaking or policy-circumvention hacks (100% policy-aligned, client-owned long-term assets)',
    ],
    workflow: [
      {
        step: '01',
        title: '48-Hour Forensic Account & Revenue Audit',
        detail:
          'Audit Events Manager EMQ scores, checkout drop-offs, creative fatigue curves, and compliance trigger risks across active assets.',
      },
      {
        step: '02',
        title: 'Full Server CAPI & Payment Webhook Wiring',
        detail:
          'Deploy first-party CNAME domain routing, hashed PII enrichment (_td_eid, _fbp, _fbc), and S2S Purchase webhooks for 100% order recovery.',
      },
      {
        step: '03',
        title: 'CRO Funnel, UGC Hooks & Compliance Launch',
        detail:
          'Ship fast mobile product/checkout landing experience, compliant copy rewrites, and fresh Hinglish creative test matrices.',
      },
      {
        step: '04',
        title: 'Compounding Revenue & MER Scaling',
        detail:
          'Scale profitable winning creative-offer clusters horizontally and vertically while protecting ROAS, EMQ health, and BM longevity.',
      },
    ],
    termsAndConditions: [
      'Client retains 100% legal ownership of Business Managers, ad accounts, pixels, payment webhooks, domains, and custom landing code.',
      'Milestone billing split: 50% (₹10,500) due before starting setup, and remaining 50% (₹10,500) payable after 15 days of delivery.',
      'All services—ads management, server CAPI/webhook engineering, CRO landing optimization, creative scripting, and compliance audits—are included inside the package (excluding ad spend).',
      'Clients remain responsible for statutory product compliance (FSSAI, AYUSH, ASCI, SEBI, DPDP Act 2025).',
    ],
    faqs: [
      {
        question: 'How does Sales Generation differ from Lead Generation?',
        answer:
          'Lead Generation (₹16,000 / $189 — 50% upfront, 50% after 15 days) is optimized for service businesses, B2B teams, clinics, and lead-form/WhatsApp pipelines, whereas Sales Generation (₹21,000 / $249 — 50% upfront, 50% after 15 days) is built for direct online purchases, D2C carts, Razorpay/Shopify S2S Purchase webhooks, CRO storefronts, and high-scrutiny revenue scaling. Both include all core services and Server CAPI tracking.',
      },
      {
        question: 'Does this cover Razorpay/UPI checkout redirects and regulated wellness/fintech verticals?',
        answer:
          'Yes! Full server-to-server Purchase webhook attribution (so closed UPI tabs still fire verified CAPI purchases), compliant copy/pre-landers, and privacy-safe parameter sanitization are all included at zero extra setup cost.',
      },
    ],
  },
];

export const COURSE_OFFERINGS: CourseOffering[] = [
  {
    slug: 'meta-ads-mastery-bootcamp',
    type: 'course',
    category: 'All-in-One Ads, Creatives & Edge Routing',
    badge: 'Complete ₹999 Masterclass',
    title:
      'Complete Ad Approvals, Image & Video Creatives, Website Cloaking & Lead/Sales Generation Masterclass',
    headline:
      'One Unified English & Hindi Masterclass Covering Fast Ad Approvals, Image & Video Creatives, Website Edge Cloaking & Bot Filtering, High-Scrutiny Health/Nutra/Wellness Campaigns, Lead Generation & Full-Funnel Sales Generation',
    seoTitle:
      'Ad Approvals, Image/Video Creatives, Website Cloaking & Lead/Sales Ads Course (₹999 English & Hindi) | 180 Academy',
    seoDescription:
      'All-in-one ₹999 English & Hindi masterclass teaching Meta & Google ad approvals, high-converting image & video creatives, website edge cloaking & bot shielding, running nutra/wellness/health ads compliantly, Lead Generation, and Sales Generation with Server CAPI.',
    keywords: [
      'meta ads approval and creatives course english hindi',
      'website cloaking and bot filtering training',
      'nutra sexual wellness health ads compliance course',
      'lead generation and sales generation meta ads course',
      'image and video ad creative masterclass india',
      'server side capi and pixel deduplication course',
    ],
    summary:
      'Every ad buying, creative, technical edge-routing, and campaign scaling skill merged into one accessible ₹999 English & Hindi masterclass. Learn step-by-step how ad approvals work, craft winning image & video creatives, configure website edge cloaking and bot/spy-tool shields, structure high-scrutiny campaigns for Nutraceutical, Sexual Wellness & Health verticals cleanly, and scale Lead Generation and Sales Generation campaigns with Server-Side CAPI.',
    priceInr: '₹999',
    priceUsd: '$12',
    billingCycle: 'one-time lifetime access',
    format: 'HD English & Hindi Video Modules + Swipe Files + CAPI & Edge Routing Blueprints',
    duration: '6 Hours (10 Modules · 65 Lessons)',
    skillLevel: 'Beginners, D2C Founders, Performance Buyers & Agencies',
    language: 'English & Hindi (Clear Step-by-Step Walkthroughs)',
    idealFor: [
      'Media buyers and founders wanting one complete blueprint for ad approvals, creatives, edge routing & scaling at ₹999',
      'Health, Nutraceutical, Ayurvedic, Cosmetic & Sexual Wellness brands navigating strict automated ad policies',
      'Performance teams running both high-intent Lead Generation campaigns and direct Sales Generation (D2C) funnels',
    ],
    deliverables: [
      'Lifetime access to all 65 HD English & Hindi lessons covering Ad Approvals, Image/Video Creatives & Edge Routing',
      '50+ tested Image & Video Creative hooks, UGC scripts, typography hierarchy & Metadata hygiene SOPs',
      'Website Edge Cloaking, Bot/Spy-Tool Filtering, HTTP 200 Reverse Proxy & Cloudflare CNAME setup walkthroughs',
      'High-Scrutiny Vertical Playbooks for Health, Nutraceuticals & Wellness (Compliant claims + 40-point approval checklist)',
      'Lead Generation + Sales Generation Campaign Templates, Server CAPI EMQ 9.0+ QA & Checkout Webhook Blueprints',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Ad Approvals, Automated Policy Scanners & Business Manager Hygiene',
        duration: '35m',
        topics: [
          'How Meta & Google OCR, audio transcription, landing DOM checks & risk scoring actually work',
          'Bulletproof Business Manager, Domain Verification, Pages & billing resilience to avoid false rejections',
          'Pre-launch 40-point ad approval checklist & safe appeal protocols',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'High-Converting Image Creatives & Static Design Systems',
        duration: '35m',
        topics: [
          '5 proven static image ad layouts (Before/After-safe comparison, Us-vs-Them, Native UI & Social Proof)',
          'Ad-safe visual hierarchy, headline contrast, safe-zone ratios (1:1, 4:5, 9:16) & policy-safe framing',
          'Removing EXIF/XMP/C2PA traces & refreshing asset variants cleanly via 180 Metadata Remover',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'Scroll-Stopping Video Creatives, Hooks & UGC Scripting',
        duration: '40m',
        topics: [
          'Engineering 40%+ 3-Second Hook Rates, pattern interrupts & retention pacing',
          'Teleprompter-ready UGC, founder-led & problem-solution video scripts without prohibited claims',
          'Batching 10 image + video creative variations from one shoot cleanly',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Website Cloaking, Edge Traffic Filtering & HTTP 200 Routing Architecture',
        duration: '40m',
        topics: [
          'Configuring Smart Links, IPv4/IPv6 CIDR & ASN datacenter/bot/spy-tool shields on 180 Traffic Director',
          'Serving clean HTTP 200 In-Place Reverse Proxy & Cloudflare Worker edge routes on first-party domains',
          'Safe-page compliance, zero redirect-chain hygiene & why deceptive bait-and-switch violates platform policy',
        ],
      },
      {
        moduleNumber: 'Module 05',
        title: 'Running High-Scrutiny Campaigns: Nutra, Sexual Wellness & Health Industry',
        duration: '40m',
        topics: [
          'Structuring compliant campaigns in sensitive health, nutraceutical, wellness & personal-care verticals',
          'Safe-word claim rewrites: turning flagged medical/personal-attribute copy into approved educational angles',
          'Building editorial pre-sell landing pages with FSSAI/AYUSH/DPDP disclosures & privacy-safe CAPI filtering',
        ],
      },
      {
        moduleNumber: 'Module 06',
        title: 'Lead Generation Campaigns: High-Intent Funnels & CRM Qualification',
        duration: '35m',
        topics: [
          'Structuring Lead Campaigns for services, clinics, coaching, B2B & high-ticket bookings',
          'Filtering junk leads with multi-step 180 Forms qualification, WhatsApp verification & instant CRM webhooks',
          'Optimizing Cost Per Qualified Lead (CPQL) and feeding SQL signals back into Meta/Google',
        ],
      },
      {
        moduleNumber: 'Module 07',
        title: 'Sales Generation Campaigns: D2C Funnel Architecture & Scaling Math',
        duration: '35m',
        topics: [
          'Advantage+ Shopping, ABO creative testing sandboxes vs. CBO scaling budgets cleanly',
          'CRO product/offer landing pages engineered for Meta & Instagram in-app mobile browsers',
          'Calculating break-even ROAS, Blended MER & vertical vs. horizontal scaling thresholds',
        ],
      },
      {
        moduleNumber: 'Module 08',
        title: 'Server-Side Meta CAPI, EMQ 9.0+ & S2S Checkout Webhooks',
        duration: '35m',
        topics: [
          'Why browser pixels drop UPI/iOS conversions & wiring first-party _td_eid, _fbp & _fbc cookies',
          'Dual Browser + Server CAPI deduplication (`event_id`) & SHA-256 PII matching verified via Test Event Code',
          'Connecting Razorpay, Stripe & Shopify S2S webhooks so 100% of closed-tab purchases attribute accurately',
        ],
      },
      {
        moduleNumber: 'Module 09',
        title: 'Dynamic UTMs, Visitor Journey Telemetry & Post-Click Diagnostics',
        duration: '30m',
        topics: [
          'Dynamic Meta/Google/TikTok UTM governance & reading real Visitor Journey scroll/drop heatmaps',
          'Diagnosing why good-CTR ads fail to convert on the landing page and fixing drop-offs fast',
        ],
      },
      {
        moduleNumber: 'Module 10',
        title: 'Live Account Teardowns, Offer Packaging & Profitable Growth Systems',
        duration: '35m',
        topics: [
          'End-to-end live walkthroughs across Health/Wellness, Lead-Gen & D2C Sales accounts',
          'Daily optimization checklist for protecting CPA, Customer Feedback Score & account longevity',
        ],
      },
    ],
    prerequisites: [
      'Zero prior coding or advanced media-buying experience required — everything is demonstrated step-by-step in English & Hindi.',
    ],
    termsAndConditions: [
      'One-time ₹999 ($12) enrollment grants lifetime personal educational access to all 10 modules and future updates.',
      'Edge traffic filtering and website cloaking modules teach technical bot/spy-tool defense, HTTP 200 edge architecture, and policy-safe compliance frameworks; learners remain solely responsible for adhering to ad platform policies and statutory laws.',
      '7-day transparent refund eligibility if under 20% of course modules have been consumed.',
    ],
    faqs: [
      {
        question: 'Is everything really included in one ₹999 English & Hindi course?',
        answer:
          'Yes! Every advertising, creative, edge-routing, and campaign-scaling track has been merged into one complete ₹999 ($12) English & Hindi course covering Ad Approvals, Image & Video Creatives, Website Edge Cloaking & Bot Shields, Nutra/Sexual Wellness/Health vertical rules, Lead Generation, Sales Generation, and Server-Side CAPI.',
      },
      {
        question: 'Does this cover sensitive health, nutra, and wellness verticals responsibly?',
        answer:
          'Yes. Module 05 specifically covers how strict/sensitive categories (Nutraceutical, Sexual Wellness, Skincare, Health) get flagged, how to rewrite risky claims into compliant educational pre-landers, how to isolate bot/scraper traffic safely, and how to sanitize sensitive parameters inside Server CAPI calls.',
      },
      {
        question: 'What languages is the course taught in?',
        answer:
          'The curriculum is available in both English and Hindi with clear step-by-step screen recordings, copy templates, and real campaign examples.',
      },
    ],
  },
];

export const ALL_AD_PLATFORMS_CATALOG_SUMMARY = [
  'Meta Ads / Instagram',
  'Google Ads (Search · PMax · YouTube)',
  'TikTok Ads',
  'LinkedIn Ads',
  'Snapchat Ads',
  'X (Twitter) Ads',
  'Microsoft / Bing Ads',
  'Taboola & Outbrain Native',
  'Pinterest & Reddit Ads',
  'WhatsApp & Telegram Direct Funnels',
];

export function getServiceBySlug(slug: string): ServiceOffering | undefined {
  return SERVICE_OFFERINGS.find((item) => item.slug === slug);
}

export function getCourseBySlug(slug: string): CourseOffering | undefined {
  return COURSE_OFFERINGS.find((item) => item.slug === slug);
}
