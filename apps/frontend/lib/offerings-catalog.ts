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
    title: 'Sales Leads',
    headline:
      'Done-For-You High-Intent Sales Lead Generation with Managed Meta & Google Ads, CRO Lead Funnels, Hinglish Creative Scripting & Server-Side CAPI Included',
    seoTitle:
      'Sales Leads Generation Service (Managed Ads, Funnels & Server CAPI Included) | 180 Traffic Director',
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
    priceInr: '₹24,999',
    priceUsd: '$299',
    billingCycle: 'per month (excl. ad spend · all services & server tracking included)',
    onboardingFeeNote:
      'Includes complete Pixel, Server-Side CAPI, EMQ 9.0+ external_id & lead-form webhook setup in Week 1',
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
      'Retainer covers all campaign execution, CRO funnel/form setup, creative scripting, compliance reviews, and server CAPI engineering (excluding ad spend).',
      'Credentials and Meta CAPI tokens are stored AES-256-GCM encrypted at rest and never used for deceptive bait-and-switch.',
      'Monthly billing with transparent 7-day cancellation notice before next renewal cycle.',
    ],
    faqs: [
      {
        question: 'Is Server-Side CAPI, funnel building, and creative scripting really included in Sales Leads?',
        answer:
          'Yes! Instead of charging extra for Server CAPI setup, 180 Forms integration, or landing-page copy/CRO, Sales Leads bundles media buying, mobile lead funnel setup, Hinglish ad scripts, compliance review, and Server CAPI deduplication into one transparent monthly plan.',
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
    title: 'Sales Generation Services',
    headline:
      'Complete End-to-End Revenue Scaling: Managed Meta & Google Ads, Server-Side Purchase CAPI & Checkout Webhooks, CRO Stores, UGC Creatives & High-Scrutiny Compliance Included',
    seoTitle:
      'Sales Generation Services — End-to-End Ads, Server CAPI, CRO & Creatives Included | 180 Traffic Director',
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
    priceInr: '₹29,999',
    priceUsd: '$359',
    billingCycle: 'per month (excl. ad spend · all services & server tracking included)',
    onboardingFeeNote:
      'Includes full Server CAPI, S2S Purchase Webhook verification & 48-hour account forensic audit in Week 1',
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
      'All services—ads management, server CAPI/webhook engineering, CRO landing optimization, creative scripting, and compliance audits—are included inside the monthly fee (excluding ad spend).',
      'Clients remain responsible for statutory product compliance (FSSAI, AYUSH, ASCI, SEBI, DPDP Act 2025).',
      'Transparent monthly billing; cancel anytime with 7 days notice prior to the next billing date.',
    ],
    faqs: [
      {
        question: 'How does Sales Generation Services differ from Sales Leads?',
        answer:
          'Sales Leads is optimized for service businesses, B2B teams, clinics, and lead-form/WhatsApp pipelines (₹24,999 / $299/mo), whereas Sales Generation Services is built for direct online purchases, D2C carts, Razorpay/Shopify S2S Purchase webhooks, CRO storefronts, and high-scrutiny revenue scaling (₹29,999 / $359/mo). Both include all core services and Server CAPI tracking.',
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
    category: 'Media Buying & Server Tracking',
    badge: 'Flagship Masterclass',
    title: 'Complete Meta Ads Scaling, Server-Side CAPI & Attribution Masterclass',
    headline:
      'Master Modern Meta Campaign Scaling, Unit Economics, Dual Browser + Server CAPI, EMQ 8.5+ Optimization & Webhook Attribution',
    seoTitle:
      'Complete Meta Ads Scaling & Server-Side CAPI Masterclass | 180 Advertising Academy',
    seoDescription:
      'Comprehensive 10-module masterclass uniting modern Meta Ads Advantage+ scaling, break-even MER math, Server-Side Conversions API (CAPI) deduplication, EMQ debugging, and Razorpay/Stripe purchase webhooks.',
    keywords: [
      'meta ads and conversions api course',
      'facebook ads scaling masterclass india',
      'server side capi tracking training',
      'performance marketing course hinglish',
    ],
    summary:
      'Combines full Meta Ads performance media buying with deep Server-Side CAPI & UTM attribution engineering into one complete operator track. Learn how modern Andromeda / Advantage+ delivery works, structure resilient campaigns, eliminate pixel signal loss, wire checkout webhooks, and scale profitably.',
    priceInr: '₹5,999',
    priceUsd: '$72',
    billingCycle: 'one-time lifetime cohort + updates access',
    format: 'HD Video Modules + Code-Along CAPI Labs + Live Weekly Q&A + Templates',
    duration: '21.5+ Hours (10 Deep Modules · 60 Lessons)',
    skillLevel: 'Beginner to Senior Media Buyers, Founders & Growth Engineers',
    language: 'Hinglish + Clean English Slides & Labs',
    idealFor: [
      'Founders & D2C operators who want complete mastery over both Meta campaign scaling AND clean server-side tracking',
      'Performance marketers & freelancers targeting ₹50k–₹1.5L/mo agency retainers',
      'Growth engineers fixing iOS/ITP pixel drops, UPI checkout blind spots, and low EMQ scores',
    ],
    deliverables: [
      'Lifetime access to 60 HD walkthroughs & CAPI technical labs + future 2026/2027 updates',
      'Downloadable Media Buying P&L Calculator (Break-even ROAS, MER & Cashflow sheet)',
      'Plug-and-play Campaign Scaling SOP, UTM Taxonomy Sheet & Webhook JSON Blueprints',
      'Deduplication & EMQ 8.5+ QA Checklist used by 180 engineering teams',
      'Verified Dual-Track Certificate from 180 Advertising Masterclass',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Meta Ecosystem & Business Manager Architecture',
        duration: '2h 10m',
        topics: [
          'Bulletproof Business Manager, Pages, Domains & Payment Backup setups',
          'How Ads Auction, Estimated Action Rates & User Value mechanics work',
          'Avoiding common structural mistakes that trap accounts in Learning Limited',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'Scientific Campaign Structuring & Budget Allocation',
        duration: '2h 45m',
        topics: [
          'Consolidation vs. Segmentation: ABO testing sandboxes vs. CBO Advantage+ scale',
          'Prospecting, Broad, Warm Engagement & Dynamic Catalog retargeting layers',
          'Bid Caps, Cost Caps & Highest Volume—when to use each safely',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'Creative Analytics, Hook Psychology & Iteration Sprints',
        duration: '2h 30m',
        topics: [
          'Reading 3-Second Hook Rate, Hold Rate & Thumbstop triggers inside Ads Manager',
          'Turning buyer objections into winning UGC, founder & static variations',
          'Running disciplined 7-day creative sprints without starving winning ads',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Why Browser Pixels Break & First-Party Foundations',
        duration: '1h 35m',
        topics: [
          'Safari ITP, ad blockers & in-app browser stripping explained visually',
          'Architecting _fbp, _fbc, fbclid & persistent first-party external_id (_td_eid)',
          'Cloudflare CNAME subdomain routing for clean first-party tag serving',
        ],
      },
      {
        moduleNumber: 'Module 05',
        title: 'Meta Server-Side CAPI & Event Match Quality (EMQ)',
        duration: '2h 15m',
        topics: [
          'Cryptographic event_id matching so browser & server hits deduplicate cleanly',
          'Hashing PII parameters (SHA-256 email, phone, name, city) legally',
          'Debugging live events via Meta Test Event Code & Payload Inspector',
        ],
      },
      {
        moduleNumber: 'Module 06',
        title: 'S2S Payment Webhooks & CRM Offline Conversions',
        duration: '2h 00m',
        topics: [
          'Wiring Razorpay, Stripe & Shopify webhooks when UPI buyers close tabs early',
          'Tracking form leads -> qualified SQL -> closed-won Purchase in CRM funnels',
          'Preventing health/finance URL PII leaks inside sensitive-vertical CAPI calls',
        ],
      },
      {
        moduleNumber: 'Module 07',
        title: 'Multi-Channel UTM Governance & Visitor Journeys',
        duration: '1h 40m',
        topics: [
          'Dynamic Meta/Google/TikTok UTM macros ({{campaign.name}}, {{ad.id}})',
          'Reading scroll depth, CTA clicks & session dwell to diagnose ad bounce',
          'Post-click diagnostics: LP View-to-Click Ratio & Checkout Drop-off fixes',
        ],
      },
      {
        moduleNumber: 'Module 08',
        title: 'Vertical Scaling, Horizontal Scaling & Profitability Math',
        duration: '2h 20m',
        topics: [
          '20% budget step-ups vs. controlled surf scaling during peak seasons',
          'Horizontal angle expansion when vertical budgets hit CPA ceilings',
          'Reading Blended MER & cohort LTV before raising daily budgets',
        ],
      },
      {
        moduleNumber: 'Module 09',
        title: 'Live Case-Study Teardowns (D2C & High-Ticket Lead Gen)',
        duration: '2h 15m',
        topics: [
          'Real campaign teardowns showing Ads Manager vs. CAPI & bank attribution',
          'Troubleshooting sudden CPM spikes and creative fatigue decay',
        ],
      },
      {
        moduleNumber: 'Module 10',
        title: 'Client Onboarding, Packaging Retainers & Weekly Reporting',
        duration: '2h 00m',
        topics: [
          'Packaging Meta management + CAPI setup into high-margin agency retainers',
          'Building executive client dashboards proving real contribution margin',
        ],
      },
    ],
    prerequisites: [
      'Basic familiarity with navigating a browser and spreadsheets (no prior coding required)',
    ],
    termsAndConditions: [
      'Enrollment grants single-seat personal educational license (credential sharing is disabled).',
      'Case studies illustrate past campaign mechanics and do not constitute guaranteed earnings claims.',
      '7-day transparent refund eligibility if under 20% of course modules have been consumed.',
    ],
    faqs: [
      {
        question: 'Does this cover both non-technical media buying and technical Server CAPI setup?',
        answer:
          'Yes! Modules 01–03 & 08–10 cover complete Meta Ads strategy, bidding, creative analysis, and scaling, while Modules 04–07 walk step-by-step through Server CAPI, EMQ optimization, UTMs, and Razorpay/Shopify webhooks without requiring coding experience.',
      },
      {
        question: 'Do I get help if I am stuck on my own Events Manager or ad account?',
        answer:
          'Yes, students get access to weekly live Q&A clinics plus all downloadable SOPs and debugging checklists.',
      },
    ],
  },
  {
    slug: 'creative-hooks-and-compliance-masterclass',
    type: 'course',
    category: 'Creatives, Copy & Compliance',
    badge: 'Hooks + Policy Bundle',
    title: 'High-Converting Creative Hooks, Hinglish Scripts & Ad Policy Compliance',
    headline:
      'Write Scroll-Stopping 3-Second Hooks, Structure Winning Hinglish UGC Ads & Protect Ad Accounts with Policy-Resilient Copy & BM Hygiene',
    seoTitle:
      'Ad Creative Hooks, Hinglish Copywriting & Meta Policy Compliance Course | 180 Masterclass',
    seoDescription:
      'Master direct-response video hooks, Hinglish UGC scripts, static ad design hierarchy, and sensitive-vertical ad policy compliance for wellness, skincare, finance education & D2C.',
    keywords: [
      'ad creative hooks and compliance course',
      'hinglish ugc ad scripting course',
      'meta ad policy compliance training',
      'ayurvedic skincare ad compliance india',
    ],
    summary:
      'Two critical pillars combined: learn how to write 40%+ Thumbstop-Rate video hooks and Hinglish scripts that drop CPA—paired with exact ad-policy frameworks so your creatives, claims, landing disclosures, and Business Manager stay clean across strict and sensitive categories.',
    priceInr: '₹5,999',
    priceUsd: '$69',
    billingCycle: 'one-time lifetime access',
    format: 'Breakdown Lessons + 50+ Hook Swipe Files + 40-Point Compliance Audit Kit',
    duration: '14.5 Hours (9 Modules · 42 Lessons)',
    skillLevel: 'Founders, Copywriters, Editors, Media Buyers & Agency Leads',
    language: 'Hinglish + English Slides & Case Discussions',
    idealFor: [
      'D2C founders shooting founder-led reels and UGC ads on a smartphone',
      'Wellness, Ayurvedic, cosmetic, EdTech, trading-education & SaaS brands navigating strict ad policies',
      'Copywriters, video editors, and agency buyers needing safe-word rewrite systems & higher CTR',
    ],
    deliverables: [
      '50+ tested 3-second visual & verbal hook templates (Hinglish & English)',
      'UGC Creator Brief, Shot-List Notion template & Static Ad Typography Hierarchy Guide',
      'Before/After Compliant Rewrite Bank (turn policy-flagged claims into compliant benefit winners)',
      'Interactive 40-Point Pre-Launch Ad & Landing Compliance Audit Sheet + India DPDP Act 2025 starter notices',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Anatomy of a 40%+ Thumbstop Rate',
        duration: '1h 30m',
        topics: [
          'Pattern interrupts, native social cues, and curiosity gaps in the first 3 seconds',
          'Visual movement, subtitles & voice pacing engineered for muted mobile feeds',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'Hinglish & English Direct-Response Scripting',
        duration: '1h 45m',
        topics: [
          'PAS, Us-vs-Them, Myth-Buster & Founder Story formulas built for Indian buyers',
          'Framing offers, risk reversals & clear CTAs without sounding spammy',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'High-Converting Static & Carousel Systems',
        duration: '1h 20m',
        topics: [
          '5 static ad layouts that repeatedly outperform overly polished brand creatives',
          'Visual hierarchy: headline weight, social proof placement & CTA contrast',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Creative Sprint Production & Asset Hygiene',
        duration: '1h 25m',
        topics: [
          'Batch-producing 10 hook tests from 1 video shoot cleanly',
          'Metadata hygiene & fresh creative variant exports via 180 Metadata Remover',
        ],
      },
      {
        moduleNumber: 'Module 05',
        title: 'How Automated Ad & Landing Scanners Score Risk',
        duration: '1h 45m',
        topics: [
          'Understanding OCR image scanning, audio transcription, DOM consistency & domain trust',
          'Why deceptive hacks backfire on modern ad infrastructure',
        ],
      },
      {
        moduleNumber: 'Module 06',
        title: 'Health, Wellness, Beauty & Nutraceutical Ad Rules',
        duration: '2h 00m',
        topics: [
          'Avoiding personal-attribute targeting, unrealistic timeframes & before/after traps',
          'Compliant ingredient-education funnels with FSSAI/AYUSH transparency',
        ],
      },
      {
        moduleNumber: 'Module 07',
        title: 'Financial Education, Fintech & Permissible Gaming',
        duration: '1h 50m',
        topics: [
          'Navigating financial restrictions, risk disclosures & non-misleading claims',
          'Permitted skill gaming & category verification requirements',
        ],
      },
      {
        moduleNumber: 'Module 08',
        title: 'Business Manager Hygiene & CAPI Signal Filtering',
        duration: '1h 35m',
        topics: [
          'Multi-admin security, 2FA, billing resilience & Customer Feedback Score protection',
          'Stripping sensitive health/finance attributes out of CAPI payloads safely',
        ],
      },
      {
        moduleNumber: 'Module 09',
        title: 'DPDP Act 2025 Consent & Clean Appeal Protocols',
        duration: '1h 20m',
        topics: [
          'Mandatory Privacy Policy, Refund Policy, Contact & Pricing transparency standards',
          'Writing factual, policy-grounded review appeals for automated false positives',
        ],
      },
    ],
    prerequisites: [
      'Zero prerequisites—built for creative teams, brand founders, and compliance-conscious media buyers.',
    ],
    termsAndConditions: [
      'Templates and rewrite banks are licensed for your personal brand or client agency work (reselling as a competing course is prohibited).',
      'Educational policy materials reflect platform frameworks and do not constitute formal legal representation.',
      '7-day refund policy applies prior to consuming 20% of module content.',
    ],
    faqs: [
      {
        question: 'Does this teach blackhat cloaking or policy-evasion tricks?',
        answer:
          'No. We teach how to craft high-converting compliant hooks and rewrite risky claims into policy-safe benefits so your ads convert AND survive long-term account reviews.',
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
