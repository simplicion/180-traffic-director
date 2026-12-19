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
    slug: 'end-to-end-meta-ads-management',
    type: 'service',
    category: 'Performance & Server Tracking',
    badge: 'Flagship Retainer',
    title: 'End-to-End Managed Meta Ads, Server CAPI & Attribution',
    headline:
      'Full-Funnel Campaign Management Paired with Production Browser Pixel, Server-Side CAPI, 180 Async Tag & Checkout Webhook Tracking',
    seoTitle:
      'Managed Meta Ads Agency & Server CAPI Attribution Service | 180 Traffic Director',
    seoDescription:
      'Complete Meta Ads performance management combined with dual Browser Pixel + Server Conversions API (CAPI) setup, event_id deduplication, payment webhooks, and live UTM attribution.',
    keywords: [
      'meta ads management service',
      'meta conversions api setup service',
      'server side tracking and facebook ads agency',
      'd2c meta ads retainer india',
      'fix meta pixel deduplication emq',
    ],
    summary:
      'Our flagship unified engagement: senior media buyers and tracking engineers run your Meta Ads end-to-end while wiring your 180 Async Tag, dual Browser + Server CAPI (`event_id` dedup), Razorpay/Stripe/Shopify purchase webhooks, and first-party UTM attribution.',
    priceInr: '₹29,999',
    priceUsd: '$359',
    billingCycle: 'per month (excl. ad spend · includes CAPI & tracking setup)',
    onboardingFeeNote:
      'Includes complete Pixel, Server CAPI & Test Event Code validation during Week 1 onboarding',
    deliverySla:
      'Tracking & BM audit in 48 hours · Live CAPI + campaigns within 5–7 business days',
    idealFor: [
      'D2C e-commerce brands scaling beyond ₹1.5L/mo ad spend tired of broken attribution',
      'Stores using Razorpay, Cashfree, Stripe, or UPI checkouts that drop Thank-You page pixels',
      'B2B & high-ticket lead-gen teams wanting senior campaign scaling + EMQ 8.5+ tracking under one roof',
    ],
    deliverables: [
      'Complete Meta Business Manager & Ad Account architecture audit',
      '180 Async Tag + dual Meta Pixel & Server-Side CAPI deployment with cryptographic event_id deduplication',
      'Custom external_id (_td_eid), _fbp, _fbc & SHA-256 PII matching + Meta Test Event Code verification proof',
      'S2S payment gateway & CRM webhook integration (Razorpay / Stripe / Cashfree -> Purchase & Lead)',
      'Dynamic UTM taxonomy, custom Cloudflare CNAME subdomain routing & real-time 180 attribution dashboard',
      'Weekly Advantage+/CBO/ABO testing matrix, creative refresh briefs & contribution-margin reporting (CPA, MER, EMQ)',
    ],
    whatsIncluded: [
      'Dedicated Senior Media Buyer + Tracking Engineer',
      'Up to 4 active funnel campaigns managed concurrently',
      'Automated click-fraud & bot traffic screening on landing URLs',
      '14-day post-deployment QA & webhook reconciliation guarantee',
    ],
    scopeExclusions: [
      'Direct Meta/Google ad spend budget (billed directly to your own ad account card)',
      'Full physical product shoots or on-location actor production (scripted briefs & ad angles included)',
      'Guaranteed ROAS figures or automated approval guarantees (results depend on offer, pricing, and demand)',
    ],
    workflow: [
      {
        step: '01',
        title: 'Forensic Account & Pixel Audit',
        detail:
          'Inspect historical ad fatigue, Events Manager warnings, EMQ scores, domain DNS, and funnel latency.',
      },
      {
        step: '02',
        title: 'First-Party Tag, CAPI & Webhook Wiring',
        detail:
          'Deploy custom CNAME subdomain, encrypted CAPI tokens, event_id deduplication, and payment webhooks verified via Test Event Code.',
      },
      {
        step: '03',
        title: 'Structured Testing Matrix Launch',
        detail:
          'Launch modular ABO/CBO test cells with fresh hooks and clean UTM parameters to isolate winning angle-audience pairs.',
      },
      {
        step: '04',
        title: 'Compounding Scale & Executive Reporting',
        detail:
          'Scale proven winners safely while monitoring EMQ health, MER, and net contribution margin weekly.',
      },
    ],
    termsAndConditions: [
      'All ad accounts, Business Managers, pixels, domains, and billing instruments remain 100% owned by the client.',
      'Retainer fees are billed monthly in advance and cover campaign management, tracking engineering, and optimization labor (excluding ad spend).',
      'Client credentials and Meta access tokens are stored encrypted (AES-256-GCM) and rotated upon request.',
      'All campaigns must comply with applicable ad policies and DPDP Act 2025 disclosures; client may cancel renewal with 7 days written notice.',
    ],
    faqs: [
      {
        question: 'Are Meta Pixel + Server CAPI setup and Razorpay/Shopify webhooks included in this monthly plan?',
        answer:
          'Yes! Instead of charging ₹14,999 separately for tracking setup and ₹24,999 for ads management, this unified retainer includes full Week-1 Browser + Server CAPI, event_id deduplication, payment webhook wiring, and ongoing Ads Manager scaling.',
      },
      {
        question: 'Will dual browser + server firing double-count purchases in Ads Manager?',
        answer:
          'No. Every browser event and server CAPI dispatch shares a deterministic cryptographic event_id so Meta deduplicates accurately while recovering iOS/ad-blocker/UPI conversions.',
      },
    ],
  },
  {
    slug: 'performance-creative-and-funnel-build',
    type: 'service',
    category: 'Creatives & CRO Funnels',
    badge: 'Creative + Funnel Sprint',
    title: 'Performance Creative Pack, Hinglish Scripts & CRO Funnel Build',
    headline:
      'High-CTR Static/Motion Ads, 3-Second Video Hooks & Sub-1.5s Mobile-First Landing Pages with Embedded 180 Vanity Forms',
    seoTitle:
      'Ad Creative Scripting & High-Converting CRO Landing Page Service | 180 Traffic Director',
    seoDescription:
      'Unified performance creative production (UGC scripts, Hinglish hooks, static ads) paired with custom-coded, sub-1.5s mobile CRO landing pages and lead capture forms.',
    keywords: [
      'meta ads creative agency india',
      'hinglish ugc ad script writing',
      'ad landing page design cro service',
      'high converting sales funnel agency india',
    ],
    summary:
      'On modern paid platforms, creative hook rate and landing-page conversion rate decide your CPA together. We eliminate creative-to-page mismatch by producing winning UGC scripts, static ad concepts, and a fast mobile CRO landing page wired cleanly with 180 Vanity Forms.',
    priceInr: '₹24,999',
    priceUsd: '$299',
    billingCycle: 'per package (12 creatives + 8 UGC scripts + 1 flagship CRO funnel)',
    onboardingFeeNote:
      'Includes buyer objection mining, message-match copywriting & 2 post-launch CRO polish passes',
    deliverySla:
      'First scripts & wireframe in 72 hours · Full creative drop & live funnel in 6–8 business days',
    idealFor: [
      'D2C brands seeing strong ad CTR (>1.5%) but slow 6-second stores killing conversion rates',
      'Founders launching new products who want cohesive ad hooks + matching pre-sell / sales pages',
      'Performance teams targeting Tier-1 & Tier-2 Indian audiences with crisp Hinglish + English messaging',
    ],
    deliverables: [
      '8 structured UGC / Founder video scripts (each with 3 alternative 3-second visual/verbal hooks)',
      '12 static/carousel ad concepts exported across 1:1, 4:5 & 9:16 placements (with editable Figma source files)',
      'Sub-1.5s mobile-first CRO landing page engineered for Meta/Instagram in-app browsers',
      'Embedded 180 Vanity Forms multi-step lead/inquiry drawer with WhatsApp validation & CAPI Lead tracking',
      'Pre-wired scroll depth, CTA click telemetry & optional clean file pass via 180 Metadata Remover',
      'Compliant headline, primary text & landing disclosure copy aligned end-to-end',
    ],
    whatsIncluded: [
      'Creative Strategist + Direct-Response Copywriter + UI/CRO Engineer',
      'Deployment on your custom domain or Cloudflare Pages edge',
      'Two post-launch CRO optimization passes after first 500 paid clicks',
    ],
    scopeExclusions: [
      'Physical actor/influencer sourcing fees or studio rental (available separately)',
      'Multi-vendor e-commerce catalog migrations or ongoing Ads Manager media buying',
    ],
    workflow: [
      {
        step: '01',
        title: 'Objection Mining & Message-Match Map',
        detail:
          'Extract winning buyer angles from customer reviews and lock exact headline-to-hook alignment.',
      },
      {
        step: '02',
        title: 'Scripts, Static Concepts & UX Wireframe',
        detail:
          'Deliver teleprompter-ready Hinglish/English scripts alongside landing proof structure.',
      },
      {
        step: '03',
        title: 'Creative Polish & Edge Funnel Build',
        detail:
          'Finalize Figma ad statics and code fast responsive landing page + 180 Forms + CAPI triggers.',
      },
      {
        step: '04',
        title: '500-Click Scroll Review & Iteration',
        detail:
          'Inspect real Visitor Journey scroll drops and CTA clicks to polish conversion bottlenecks.',
      },
    ],
    termsAndConditions: [
      'Full commercial IP rights for delivered Figma designs, scripts, and React/HTML landing page code transfer to client upon settlement.',
      'Up to 2 consolidated revision rounds are included per sprint drop.',
      'Client domain DNS or repository invite required for custom-domain edge deployment.',
    ],
    faqs: [
      {
        question: 'Why bundle ad creatives and the landing page together?',
        answer:
          'Most agencies write ads in isolation from the web developer building the landing page—creating promise mismatch that causes instant bounces. Building both together keeps hero visuals, claims, and CTAs seamless.',
      },
    ],
  },
  {
    slug: 'compliant-high-scrutiny-advertising',
    type: 'service',
    category: 'Regulated & Sensitive Categories',
    badge: 'Policy-First Specialist',
    title: 'High-Scrutiny Vertical Growth (Wellness, Fintech Ed & Gaming)',
    headline:
      'Structured Paid Acquisition & Policy-Aligned Funnels for Ayurvedic, Skincare, Trading Education, Web3 & Permitted Gaming Brands',
    seoTitle:
      'Compliant Meta Ads for Ayurveda, Wellness, Finance Ed & Gaming | 180 Traffic Director',
    seoDescription:
      'Specialized paid media and compliant funnel engineering for sensitive advertising categories—Ayurvedic wellness, beauty, SEBI-conscious financial education, Web3 utilities, and permitted skill gaming.',
    keywords: [
      'ayurvedic meta ads agency',
      'wellness skincare facebook ads compliance',
      'financial education meta ads specialist',
      'compliant web3 crypto advertising service',
      'sensitive category ad policy consulting',
    ],
    summary:
      'Advertisers in wellness, skincare, stock-market education, fintech tools, Web3, and skill gaming face strict automated reviews and high account friction. We engineer policy-aligned copy, pre-sell education pages, verified domain hygiene, and privacy-safe server CAPI filtering.',
    priceInr: '₹34,999',
    priceUsd: '$399',
    billingCycle: 'per month (excl. ad spend)',
    onboardingFeeNote: 'Includes pre-launch landing copy & policy risk audit',
    deliverySla: 'Policy & copy rewrite in 72 hours · Compliant funnel rollout in 7–10 days',
    idealFor: [
      'Ayurvedic, nutraceutical, hair/skin wellness & personal care D2C brands',
      'SEBI-registered / educational finance courses, SaaS screeners & trading communities',
      'Permitted skill-gaming apps, Web3 analytics tools & blockchain developer products',
    ],
    deliverables: [
      'Category-specific ad copy & creative compliance screening (eliminating restricted claims)',
      'Pre-landing educational / advertorial page copy & mandatory disclosure architecture',
      'Domain authorization, Business Verification prep & category authorization checklist',
      'First-party consent-safe CAPI tracking stripping sensitive health/finance parameters before Meta dispatch',
      'Weekly ad-level rejection root-cause diagnostics and clean replacement creatives',
      'Bot/competitor scraper filtering via 180 Traffic Director link hygiene rules',
    ],
    whatsIncluded: [
      'Compliance-trained Ad Copywriter + Senior Media Buyer',
      'India DPDP Act 2025 cookie/consent notice review',
      'Escalation runbooks for false-positive automated ad rejections',
    ],
    scopeExclusions: [
      'We NEVER deploy review-evasion cloaking, dual-page bait-and-switch, or prohibited/illegal product campaigns',
      'Client must hold valid statutory licenses where required (AYUSH/FSSAI/SEBI/gaming clearances)',
      'Final moderation decisions remain solely with Meta/Google policy systems',
    ],
    workflow: [
      {
        step: '01',
        title: 'Claim & Compliance Risk Audit',
        detail:
          'Audit every headline, creative frame, and landing claim against Special & Restricted Ad policies.',
      },
      {
        step: '02',
        title: 'Privacy-Safe CAPI Event Filtering',
        detail:
          'Sanitize event names and URL parameters server-side to protect category pixel continuity.',
      },
      {
        step: '03',
        title: 'Editorial Funnel & Disclosure Build',
        detail:
          'Ship fast editorial pre-landers with transparent disclaimers, ingredient facts, or educational risk notices.',
      },
      {
        step: '04',
        title: 'Controlled Scaling & Account Hygiene',
        detail:
          'Scale steady ad sets while monitoring account quality metrics and Customer Feedback Score.',
      },
    ],
    termsAndConditions: [
      'Service engagement requires transparent disclosure of actual products, formulations, registrations, and landing destinations.',
      '180 Traffic Director strictly prohibits deceptive page substitution or circumvention of ad review systems.',
      'Clients remain solely responsible for statutory compliance (ASCI, FSSAI, AYUSH, SEBI, and local regulations).',
    ],
    faqs: [
      {
        question: 'Does this guarantee zero ad account bans or instant approvals?',
        answer:
          'No ethical agency can promise zero platform rejections. We deliver policy-aligned copywriting, compliant pre-sell education pages, event sanitization, and BM hygiene that substantially lower false-positive enforcement risk.',
      },
    ],
  },
  {
    slug: 'account-audit-policy-recovery',
    type: 'service',
    category: 'Diagnostics & Compliance',
    badge: '48-Hour Turnaround',
    title: 'Ad Account Forensic Audit, BM Hygiene & Recovery Roadmap',
    headline:
      'Deep-Dive Diagnostic Report Uncovering Tracking Leaks, Wasted Spend, Creative Fatigue & Policy Triggers',
    seoTitle: 'Meta Ad Account Audit & Policy Compliance Roadmap | 180 Traffic Director',
    seoDescription:
      '48-hour forensic audit of your Meta Ads Manager, Business Manager hygiene, Pixel/CAPI EMQ diagnostics, and concrete 30-day action roadmap.',
    keywords: [
      'meta ad account audit service',
      'facebook business manager hygiene check',
      'ad policy compliance review',
      'fix high cpa meta ads audit',
    ],
    summary:
      'Before spending another ₹1L on underperforming ad sets or risking preventable restrictions, get a senior engineering & media-buying diagnostic covering Pixel/CAPI tracking, audience overlap, creative metrics, and landing page compliance.',
    priceInr: '₹7,999',
    priceUsd: '$99',
    billingCycle: 'one-time audit (credited 100% if upgrading to Retainer within 14 days)',
    onboardingFeeNote: 'Fixed fee · Zero long-term lock-in',
    deliverySla: 'Written PDF + 45-min recorded/live walkthrough within 48 hours',
    idealFor: [
      'Teams unsure whether high CPA comes from broken tracking, weak creatives, or landing friction',
      'Founders preparing to scale spend 3x before peak season launches',
      'Agencies onboarding complex inherited ad accounts needing immediate clarity',
    ],
    deliverables: [
      '25-point Pixel, CAPI, Event Match Quality & UTM attribution integrity scorecard',
      'Historical 90-day spend waste breakdown by placement, age/gender, and frequency',
      'Landing page policy & speed compliance checklist (identifying high-risk claims)',
      'Prioritized 30-day testing & scaling blueprint with budget allocation recommendations',
    ],
    whatsIncluded: [
      'Senior Buyer + Tracking Architect joint review',
      '45-minute live Q&A call + annotated audit deck',
      '100% fee credit toward Managed Ads + CAPI Retainer if booked within 14 days',
    ],
    scopeExclusions: [
      'Appealing permanently disabled personal profiles (advisory remediation roadmap only)',
      'Hands-on campaign restructuring or code edits during the audit phase itself',
    ],
    workflow: [
      {
        step: '01',
        title: 'Read-Only Access & Context Intake',
        detail: 'Grant view-only Ads/Events Manager access and share target CPA/ROAS benchmarks.',
      },
      {
        step: '02',
        title: 'Quantitative Telemetry Audit',
        detail: 'Analyze attribution gaps, duplicate pixel events, auction overlap, and creative decay curves.',
      },
      {
        step: '03',
        title: 'Policy & UX Risk Inspection',
        detail: 'Flag deceptive claims, missing disclaimers, slow assets, and broken redirect hops.',
      },
      {
        step: '04',
        title: 'Walkthrough & Action Blueprint',
        detail: 'Receive prioritized P0/P1/P2 fixes ready for immediate internal or 180-managed execution.',
      },
    ],
    termsAndConditions: [
      'Read-only advertiser/analyst permissions are sufficient for conducting the full audit safely.',
      'Diagnostic findings reflect platform policies as of the review date.',
    ],
    faqs: [
      {
        question: 'Can you reverse an already-banned Meta ad account through this audit?',
        answer:
          'No external agency can directly override Meta internal enforcement decisions. Our audit identifies root policy triggers on your pages/copy/setup so appeals and fresh assets stay clean.',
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
