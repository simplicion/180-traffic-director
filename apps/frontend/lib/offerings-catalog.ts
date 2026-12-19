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
    category: 'Performance Management',
    badge: 'Flagship Retainer',
    title: 'End-to-End Managed Meta Ads Growth',
    headline: 'Full-Funnel Campaign Strategy, Pixel + Server CAPI Setup, Creative Iteration & Weekly ROAS Scaling',
    seoTitle: 'Managed Meta Ads Agency Service | Pixel, Server CAPI & Scaling | 180 Traffic Director',
    seoDescription:
      'Done-for-you Meta Ads & Instagram performance marketing retainer combining campaign architecture, server-side CAPI tracking, weekly creative testing, and transparent ROAS reporting.',
    keywords: [
      'meta ads management service',
      'facebook ads agency india',
      'managed meta cpi performance marketing',
      'd2c meta ads retainer',
      'meta conversions api setup agency',
    ],
    summary:
      'Our senior performance buyers manage your Meta Ads ecosystem end-to-end—covering account structure, audience testing, server-side CAPI deduplication, weekly creative refresh briefs, and conversion-rate feedback loops.',
    priceInr: '₹24,999',
    priceUsd: '$299',
    billingCycle: 'per month (excl. ad spend)',
    onboardingFeeNote: '₹2,999 ($35) refundable onboarding setup waived on quarterly commitment',
    deliverySla: 'Kickoff audit within 48 hours · Live campaigns in 5–7 business days',
    idealFor: [
      'D2C e-commerce brands scaling beyond ₹1.5L/mo ad spend',
      'B2B & high-ticket lead generation teams needing verified SQLs',
      'Founders seeking transparent, first-party attribution without agency bloat',
    ],
    deliverables: [
      'Complete Meta Business Manager & Ad Account architecture audit',
      'Meta Pixel + Server-Side Conversions API (CAPI) deployment with event_id deduplication',
      'Dynamic UTM taxonomy + real-time 180 Traffic Director attribution dashboard',
      'Weekly testing matrix: Prospecting, Broad/Advantage+, Retargeting & Lookalike tiers',
      'Bi-weekly Hinglish / English creative hook scripts & storyboard briefs',
      'Weekly executive performance review (CPA, MER, Hook Rate, Hold Rate, EMQ score)',
    ],
    whatsIncluded: [
      'Dedicated Performance Media Buyer & Tracking Engineer',
      'Up to 4 active funnel campaigns managed concurrently',
      'Razorpay / Stripe / Shopify webhook conversion reconciliation',
      'Automated click-fraud & bot traffic screening on landing URLs',
    ],
    scopeExclusions: [
      'Direct Meta/Google ad spend budget (billed directly to your own ad account card)',
      'Full video shoot production or physical product studio photography (scripted briefs included; raw shoots quoted separately)',
      'Guaranteed ROAS percentages or automated approval guarantees (performance depends on offer, pricing, and market demand)',
    ],
    workflow: [
      {
        step: '01',
        title: 'Forensic Account & Funnel Audit',
        detail: 'We inspect historical ad fatigue, EMQ scores, domain verification, and landing page load speed.',
      },
      {
        step: '02',
        title: 'First-Party Tracking & CAPI Wiring',
        detail: 'Deploy dual Browser Pixel + Server CAPI with clean UTM attribution and lead/purchase webhook triggers.',
      },
      {
        step: '03',
        title: 'Creative Sprint & Structured Launch',
        detail: 'Launch modular ABO/CBO test cells with 3–5 fresh hooks to isolate winning angle-audience pairs.',
      },
      {
        step: '04',
        title: 'Compounding Scale & Weekly Reporting',
        detail: 'Prune non-converting placements, graduate winners into scale budgets, and report net contribution margin.',
      },
    ],
    termsAndConditions: [
      'All ad accounts, Business Managers, pixels, and billing instruments remain 100% owned by the client.',
      'Retainer fees are billed monthly in advance and strictly cover management, engineering, and optimization labor—excluding ad platform media spend.',
      'All campaigns must comply with applicable advertising policies and Indian DPDP Act 2025 / consumer protection disclosures; we never operate policy-evasion setups.',
      'Client may pause or cancel renewal with 7 days written notice prior to the next billing cycle.',
    ],
    faqs: [
      {
        question: 'Do I keep ownership of my Meta Ad Account and Pixel data?',
        answer:
          'Yes. You grant partner/employee access inside your own Business Manager. Every creative asset, custom audience, pixel history, and CAPI integration stays inside your business property.',
      },
      {
        question: 'What minimum monthly ad spend works best for this retainer?',
        answer:
          'We recommend at least ₹75,000–₹1,50,000 ($1,000–$2,000) in monthly media budget so Meta algorithms have enough conversion volume to exit the learning phase cleanly.',
      },
    ],
  },
  {
    slug: 'compliant-high-scrutiny-advertising',
    type: 'service',
    category: 'Regulated & Sensitive Categories',
    badge: 'Policy-First Specialist',
    title: 'High-Scrutiny Vertical Growth (Wellness, Fintech Ed & Gaming)',
    headline: 'Structured Paid Acquisition & Policy-Aligned Funnels for Ayurvedic, Skincare, Trading Education, Web3 & Permitted Gaming Brands',
    seoTitle: 'Compliant Meta Ads for Ayurveda, Wellness, Finance Ed & Gaming | 180 Traffic Director',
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
      'Advertisers in wellness, skincare, stock-market education, fintech tools, Web3, and real-money/skill gaming face strict automated reviews and high account friction. We engineer policy-aligned copy, pre-sell education pages, verified domain hygiene, and server-side signal clarity.',
    priceInr: '₹34,999',
    priceUsd: '$399',
    billingCycle: 'per month (excl. ad spend)',
    onboardingFeeNote: 'Includes pre-launch landing copy & policy risk audit',
    deliverySla: 'Policy & copy rewrite in 72 hours · Compliant funnel rollout in 7–10 days',
    idealFor: [
      'Ayurvedic, nutraceutical, hair/skin wellness & men’s/women’s personal care D2C brands',
      'SEBI-registered / educational finance courses, SaaS screeners & trading communities',
      'Permitted skill-gaming apps, Web3 analytics tools & blockchain developer products',
    ],
    deliverables: [
      'Category-specific ad copy & creative compliance screening (eliminating restricted claims)',
      'Pre-landing educational / advertorial page copy & mandatory disclosure architecture',
      'Domain authorization, Business Verification prep & LegitScript/category authorization checklist',
      'First-party consent-safe CAPI tracking stripping sensitive PII attributes before Meta transmission',
      'Weekly ad-level rejection root-cause diagnostics and clean replacement creatives',
      'Bot/competitor scraper filtering via 180 Traffic Director link hygiene rules',
    ],
    whatsIncluded: [
      'Compliance-trained Ad Copywriter + Senior Media Buyer',
      'Privacy & India DPDP Act 2025 cookie/consent banner review',
      'Dedicated escalation runbooks for false-positive automated ad rejections',
      'Same-day ad-copy adjustment before major campaign boosts',
    ],
    scopeExclusions: [
      'We do NOT deploy review-evasion cloaking, dual-page bait-and-switch, or prohibited/illegal product campaigns',
      'Client must hold valid licenses/certifications where law requires (e.g., AYUSH/FSSAI/SEBI registration or state gaming clearances)',
      'Ad platform moderation decisions ultimately rest with Meta/Google automated & human policy teams',
    ],
    workflow: [
      {
        step: '01',
        title: 'Claim & Compliance Risk Audit',
        detail: 'Audit every headline, creative frame, and landing claim against Meta/Google Special & Restricted Ad policies.',
      },
      {
        step: '02',
        title: 'Privacy-Safe CAPI Event Filtering',
        detail: 'Configure server CAPI so only permitted commerce/lead signals are shared—protecting health & finance category eligibility.',
      },
      {
        step: '03',
        title: 'Editorial Funnel & Disclosure Build',
        detail: 'Ship fast editorial pre-landers with transparent disclaimers, ingredient facts, or educational risk notices.',
      },
      {
        step: '04',
        title: 'Controlled Scaling & Account Hygiene',
        detail: 'Scale steady ad sets while monitoring account quality metrics, feedback scores, and comment sentiment.',
      },
    ],
    termsAndConditions: [
      'Service engagement requires transparent disclosure of actual products, formulations, registrations, and landing destinations.',
      '180 Traffic Director strictly prohibits deceptive page substitution or circumvention of advertising review systems.',
      'Clients remain solely responsible for statutory compliance (ASCI, FSSAI, AYUSH, SEBI, Drugs & Magic Remedies Act, and local regulations).',
    ],
    faqs: [
      {
        question: 'Does this guarantee zero ad account bans or instant approvals?',
        answer:
          'No ethical agency can promise zero platform rejections. What we deliver is policy-aligned copywriting, compliant pre-sell pages, proper event filtering, and Business Manager hygiene that drastically lowers false-positive enforcement risk.',
      },
      {
        question: 'Why do health & wellness brands need custom CAPI configuration?',
        answer:
          'Sending raw health-condition URLs or unredacted form labels to Meta can trigger Health & Wellness data-sharing restrictions. We sanitize event names and URL parameters server-side to protect pixel continuity.',
      },
    ],
  },
  {
    slug: 'tracking-capi-attribution-setup',
    type: 'service',
    category: 'Tracking & Engineering',
    badge: 'One-Time Done-For-You',
    title: 'Pixel, Server CAPI, 180 Async Tag & CRM Attribution Setup',
    headline: 'Eliminate Signal Loss & Duplicate Firing with Production-Grade Server CAPI, Webhooks & Dynamic UTMs',
    seoTitle: 'Meta Conversions API (CAPI) & Pixel Setup Service | 180 Traffic Director',
    seoDescription:
      'Expert one-time implementation of Meta Pixel, Server-Side Conversions API (CAPI), event_id deduplication, Razorpay/Stripe/Shopify webhooks, and CRM lead attribution.',
    keywords: [
      'meta conversions api setup service',
      'server side tracking implementation',
      'fix meta pixel deduplication emq',
      'shopify razorpay capi webhook integration',
      'utm attribution infrastructure setup',
    ],
    summary:
      'Stop paying inflated CPAs because Safari ITP, ad blockers, or broken checkout redirects drop half your conversions. Our engineers wire your async tag, dual browser/server CAPI with deterministic event_id matching, payment webhooks, and Test Event Code validation.',
    priceInr: '₹14,999',
    priceUsd: '$179',
    billingCycle: 'one-time setup (incl. 14-day QA warranty)',
    onboardingFeeNote: 'Includes 1st month 180 Traffic Director Pro workspace access',
    deliverySla: 'Completed & verified in 3–5 business days with video walkthrough',
    idealFor: [
      'Stores & SaaS apps seeing < 6.0 Event Match Quality (EMQ) in Meta Events Manager',
      'Businesses using Razorpay, Cashfree, Stripe, or UPI flows that skip Thank-You pages',
      'Marketing teams tired of broken UTM parameters across redirects and checkout gateways',
    ],
    deliverables: [
      '180 Async Head Tag installation across site / WordPress / Shopify / Next.js / Webflow',
      'Meta Pixel + Server CAPI dual-dispatch with shared deterministic event_id deduplication',
      'Custom external_id (_td_eid), _fbp, _fbc, and normalized PII hashing (SHA-256)',
      'S2S Payment Webhook wiring (Razorpay / Stripe / Cashfree -> Purchase event)',
      'Meta Test Event Code validation proof (zero duplicate warnings + high EMQ verification)',
      'Dynamic UTM builder template & custom Cloudflare CNAME subdomain routing setup',
    ],
    whatsIncluded: [
      'Full Meta Events Manager diagnostics before & after comparison report',
      'CRM / 180 Forms field mapping for Lead, InitiateCheckout & Purchase events',
      'Post-deployment 14-day monitoring & hotfix support',
    ],
    scopeExclusions: [
      'Server CAPI hosting / SaaS subscription fees beyond included 30-day starter window',
      'Custom ERP backend rewrites outside standard webhook/API interfaces',
    ],
    workflow: [
      {
        step: '01',
        title: 'Stack & Event Map Discovery',
        detail: 'Inventory your CMS/framework, payment gateway, CRM, and current Events Manager warnings.',
      },
      {
        step: '02',
        title: 'Tag, Subdomain & CAPI Deployment',
        detail: 'Configure encrypted CAPI tokens, first-party custom domain, and non-blocking event listeners.',
      },
      {
        step: '03',
        title: 'Checkout Webhook & Form Binding',
        detail: 'Verify server-to-server Purchase & Lead firing even if users close tabs immediately after UPI payment.',
      },
      {
        step: '04',
        title: 'Test Event Code Sign-Off',
        detail: 'Run live Test Event Code verification showing matched browser+server deduplication.',
      },
    ],
    termsAndConditions: [
      'Requires temporary admin/developer collaborator access to DNS (Cloudflare/registrar), CMS/tag manager, and Meta Events Manager.',
      'Customer credentials and access tokens are stored encrypted (AES-256-GCM) and rotated upon request after handover.',
      '14-day post-handover bug-fix guarantee covers implemented triggers assuming client does not overwrite tag snippets.',
    ],
    faqs: [
      {
        question: 'My buyers pay via UPI and close the browser before the Thank-You page loads. Can you track those?',
        answer:
          'Yes! We wire your payment gateway webhook directly to your server-side Purchase pipeline paired with captured visitor session IDs/fbclid so conversions still attribute cleanly.',
      },
      {
        question: 'Will this double-count my purchases in Ads Manager?',
        answer:
          'No. Every browser pixel event and server CAPI event shares an identical cryptographic event_id, allowing Meta to deduplicate them accurately while rescuing blocked browser hits.',
      },
    ],
  },
  {
    slug: 'performance-creative-ad-scripting',
    type: 'service',
    category: 'Creative & Conversion Copy',
    badge: 'High-ROI Sprint',
    title: 'Performance Ad Scripting, Hinglish Hooks & Static Creative Pack',
    headline: 'Data-Backed Video Scripts, 3-Second Visual Hooks & High-CTR Static Concepts Engineered to Cut CPA',
    seoTitle: 'Performance Ad Scripting & Hinglish Video Hooks Service | 180 Traffic Director',
    seoDescription:
      'Monthly performance creative strategy delivering winning Hinglish/English UGC video scripts, 3-second scroll-stoppers, static ad designs, and creative fatigue rotation.',
    keywords: [
      'meta ads creative agency india',
      'hinglish ugc ad script writing',
      'performance creative pack d2c',
      'high converting facebook ad hooks',
    ],
    summary:
      'On modern ad platforms, creative IS targeting. We turn top-performing buyer objections and winning competitor mechanics into ready-to-shoot UGC scripts, visual hook variations, and clean static ad templates designed for cold traffic.',
    priceInr: '₹19,999',
    priceUsd: '$249',
    billingCycle: 'per month (12 static/motion concepts + 8 UGC scripts)',
    onboardingFeeNote: 'Includes audience objection mining & competitor hook teardown',
    deliverySla: 'First creative batch delivered within 5 business days of kickoff',
    idealFor: [
      'Brands suffering rising CPM/CPA from creative fatigue after 14–21 days',
      'Teams with raw footage or in-house creators who lack high-converting scripts & hooks',
      'Founders targeting Tier-1 & Tier-2 Indian audiences needing sharp Hinglish messaging',
    ],
    deliverables: [
      '8 structured UGC / Founder-led video scripts (each with 3 alternative 3-second hooks)',
      '12 static/carousel ad creatives in 1:1, 4:5, and 9:16 social placements',
      'Compliant ad headline + primary text variations aligned with landing page promise',
      'Monthly creative winner/loser teardown based on 3-sec hook rate & hold rate telemetry',
    ],
    whatsIncluded: [
      'Creative Strategist + Direct-Response Copywriter + Motion/Static Designer',
      'Figma source files & shot-by-shot creator direction notes',
      'Optional metadata hygiene & unique creative export pass via 180 Metadata Remover',
    ],
    scopeExclusions: [
      'Physical actor/influencer sourcing fees or studio rental (available as an add-on quote)',
      'Media buying / Ads Manager campaign execution (covered in End-to-End Management plan)',
    ],
    workflow: [
      {
        step: '01',
        title: 'Buyer Psychology & Review Mining',
        detail: 'Extract real customer pain points, trust barriers, and winning claims from reviews & sales calls.',
      },
      {
        step: '02',
        title: 'Hook & Concept Architecture',
        detail: 'Map 3–4 distinct messaging angles (Problem-Agitate-Solve, Myth-Buster, Social Proof, Comparison).',
      },
      {
        step: '03',
        title: 'Design, Script & Compliance Check',
        detail: 'Produce ready-to-run statics and teleprompter-ready scripts vetted against ad policy rules.',
      },
      {
        step: '04',
        title: 'Iterate Winners Monthly',
        detail: 'Double down on winning hooks with fresh visual intros while retiring fatigued concepts early.',
      },
    ],
    termsAndConditions: [
      'Full commercial IP rights transfer to the client upon monthly invoice settlement.',
      'Up to 2 consolidated revision rounds are included per weekly/monthly creative drop.',
      'Stock B-roll and licensed fonts adhere to commercial agency licensing.',
    ],
    faqs: [
      {
        question: 'Can you write scripts in both Hindi/Hinglish and crisp English?',
        answer:
          'Yes. Most Indian D2C & EdTech winners combine relatable Hinglish spoken hooks with clean English visual overlays for maximum Thumbstop Rate.',
      },
    ],
  },
  {
    slug: 'landing-page-cro-funnel-build',
    type: 'service',
    category: 'Funnels & CRO',
    badge: 'Mobile-First Speed',
    title: 'Conversion-Engineered Landing Page & Lead Capture Funnel',
    headline: 'Sub-1.5s Mobile-First Pre-Sells, Sales Pages & 180 Vanity Forms Engineered for Cold Paid Traffic',
    seoTitle: 'High-Converting Ad Landing Page & CRO Build Service | 180 Traffic Director',
    seoDescription:
      'Custom-coded, sub-1.5s mobile-first landing pages and embedded 180 Vanity Forms built to lift paid ad conversion rate and slash cost-per-lead.',
    keywords: [
      'ad landing page design service',
      'meta ads cro funnel builder',
      'high converting lead capture page india',
      'fast mobile sales page agency',
    ],
    summary:
      'Sending expensive paid clicks to a bloated 6-second homepage burns 40%+ of your ad budget before the hero image paints. We build laser-focused landing pages with message match, social proof blocks, interactive 180 Forms capture, and native scroll/click telemetry.',
    priceInr: '₹17,999',
    priceUsd: '$219',
    billingCycle: 'one-time build (per flagship funnel)',
    onboardingFeeNote: 'Includes copywriting, responsive UI, 180 Tag & CAPI Lead firing',
    deliverySla: 'Wireframe in 48 hours · Live deployment in 6–8 business days',
    idealFor: [
      'Advertisers seeing strong CTR (>1.5%) but weak landing page conversion rates (<1.5%)',
      'High-ticket services, SaaS demos, and lead-gen brands needing qualified lead forms',
      'Brands switching to fast first-party subdomains for crisp page consistency',
    ],
    deliverables: [
      'Full direct-response copywriting tailored directly to your ad hook promise',
      'Responsive dark/light UI optimized for Instagram/Facebook in-app mobile browsers',
      '180 Forms multi-step lead/inquiry widget with WhatsApp/email validation & CRM sync',
      'Pre-wired scroll depth, CTA click, and CAPI Lead/InitiateCheckout tracking',
      'Core Web Vitals optimization (<1.5s LCP target on 4G mobile connections)',
    ],
    whatsIncluded: [
      'Deployment on your custom domain or Cloudflare Pages edge',
      'Required Privacy Policy, Terms & transparent business disclosures baked into footer',
      'Two post-launch CRO tweak rounds after first 500 ad clicks of heatmap/scroll data',
    ],
    scopeExclusions: [
      'Multi-vendor e-commerce catalog migrations or complex custom SaaS backends',
      'Ongoing monthly copy changes beyond the two included optimization passes',
    ],
    workflow: [
      {
        step: '01',
        title: 'Message-Match & Friction Audit',
        detail: 'Align the above-the-fold hero headline directly with your primary ad creative promise.',
      },
      {
        step: '02',
        title: 'UX Copy & Wireframe Blueprint',
        detail: 'Structure proof bars, problem/outcome contrast, FAQs, and sticky bottom CTA mechanics.',
      },
      {
        step: '03',
        title: 'Edge Build & Telemetry Instrumentation',
        detail: 'Code lightweight static UI + 180 Forms backend + verified Pixel/CAPI Lead events.',
      },
      {
        step: '04',
        title: '500-Click Scroll Review & Polish',
        detail: 'Inspect Visitor Journey scroll stops inside 180 Analytics to refine drop-off sections.',
      },
    ],
    termsAndConditions: [
      'Delivered HTML/React source code belongs 100% to the client after final milestone completion.',
      'Domain DNS access or hosting repository invite is required prior to production go-live.',
    ],
    faqs: [
      {
        question: 'Will the landing page work well inside Instagram & Facebook in-app browsers?',
        answer:
          'Yes—over 85% of Meta mobile clicks open inside IAB (In-App Browser). We specifically test touch targets, bottom sheets, fonts, and keyboard scroll behavior inside Meta IAB.',
      },
    ],
  },
  {
    slug: 'account-audit-policy-recovery',
    type: 'service',
    category: 'Diagnostics & Compliance',
    badge: '48-Hour Turnaround',
    title: 'Ad Account Forensic Audit, BM Hygiene & Recovery Roadmap',
    headline: 'Deep-Dive Diagnostic Report Uncovering Tracking Leaks, Wasted Spend, Creative Fatigue & Policy Triggers',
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
      'Before spending another ₹1L on underperforming ad sets or risking preventable account restrictions, get an unbiased senior engineering & media-buying diagnostic covering tracking, audience overlap, creative metrics, and landing page compliance.',
    priceInr: '₹7,999',
    priceUsd: '$99',
    billingCycle: 'one-time audit (credited 100% if upgrading to Retainer within 14 days)',
    onboardingFeeNote: 'Fixed fee · Zero long-term lock-in',
    deliverySla: 'Written PDF + 45-min recorded/live Loom teardown within 48 hours',
    idealFor: [
      'Teams unsure whether high CPA comes from broken tracking, weak creatives, or landing friction',
      'Founders preparing to scale spend 3x before festive/peak season launches',
      'Agencies onboarding a complex inherited ad account needing instant clarity',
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
      '100% fee credit toward End-to-End Retainer or CAPI Setup if booked within 14 days',
    ],
    scopeExclusions: [
      'Appealing permanently disabled personal profiles or hacking locked Meta assets (advisory guidance only)',
      'Hands-on campaign restructuring or code edits during the audit phase itself',
    ],
    workflow: [
      {
        step: '01',
        title: 'Read-Only Access & Context Intake',
        detail: 'Grant view-only Ads Manager/Events Manager access and share target CPA/ROAS benchmarks.',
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
      'Diagnostic findings and recommendations reflect platform policies at the date of review.',
    ],
    faqs: [
      {
        question: 'Can you reverse an already-banned Meta ad account through this audit?',
        answer:
          'No external agency can directly override Meta internal enforcement decisions. Our audit identifies root policy triggers on your pages/copy/setup so your compliant appeal or fresh business assets follow best practices.',
      },
    ],
  },
];

export const COURSE_OFFERINGS: CourseOffering[] = [
  {
    slug: 'meta-ads-mastery-bootcamp',
    type: 'course',
    category: 'Media Buying & Scaling',
    badge: 'Flagship Masterclass',
    title: 'Complete Meta Ads & Performance Scaling Masterclass',
    headline: 'Go From Beginner Media Buyer to Senior Performance Strategist—Campaign Structure, Bidding, Creative & Scaling Math',
    seoTitle: 'Meta Ads Mastery Course (2026 Edition) | 180 Advertising Masterclass',
    seoDescription:
      'Practical Meta Ads & Instagram performance marketing course covering Business Manager architecture, CBO/ABO scaling, creative testing, unit economics, and real campaign teardowns.',
    keywords: [
      'meta ads course india',
      'facebook ads mastery masterclass',
      'performance marketing training hindi english',
      'how to scale meta ads profitability',
    ],
    summary:
      'No outdated 2021 hacks. Learn how modern Andromeda / Advantage+ delivery actually works—structuring resilient campaigns, diagnosing CPM spikes, calculating break-even MER, and scaling D2C & lead-gen brands profitably.',
    priceInr: '₹4,999',
    priceUsd: '$59',
    billingCycle: 'one-time lifetime cohort + updates access',
    format: 'HD Video Modules + Live Weekly Q&A Clinics + Templates',
    duration: '14+ Hours (6 Deep Modules · 38 Lessons)',
    skillLevel: 'Beginner to Advanced Media Buyers & Founders',
    language: 'Hinglish + Clean English Slides & Workbooks',
    idealFor: [
      'Founders & D2C operators tired of burning cash on boosted posts or weak agencies',
      'Aspiring performance marketers targeting ₹50k–₹1.5L/mo agency retainers or roles',
      'Freelancers managing multiple client ad accounts needing structured SOPs',
    ],
    deliverables: [
      'Lifetime access to all 38 HD step-by-step video walkthroughs + future 2026/2027 updates',
      'Downloadable Media Buying P&L Calculator (Break-even ROAS, MER & Cashflow sheet)',
      'Plug-and-play Campaign Testing & Scaling SOP Notion/Sheets workbook',
      'Real campaign case-study teardowns (E-commerce & High-Ticket Lead Gen)',
      'Certificate of Completion from 180 Advertising Masterclass',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Meta Ecosystem & Business Manager Architecture',
        duration: '2h 10m',
        topics: [
          'Setting up bulletproof Business Manager, Pages, Domains & Payment Backup methods',
          'Understanding Ads Auction, Estimated Action Rates & User Value mechanics',
          'Common structural mistakes that trap accounts in endless Learning Limited',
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
        title: 'Creative Analytics, Hook Psychology & Iteration',
        duration: '2h 30m',
        topics: [
          'Reading 3-Second Hook Rate, Hold Rate, CTR (All vs Link) & Thumbstop triggers',
          'Turning customer objections into winning UGC, founder & static variations',
          'Running disciplined 7-day creative sprints without starving winning ads',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Pixel, CAPI & True Attribution Diagnostics',
        duration: '2h 15m',
        topics: [
          'Why Ads Manager over/under-reports vs. bank account reality',
          'Setting up UTMs, Browser Pixel, Server CAPI deduplication & 180 Traffic Director',
          'Post-click metrics: LP View-to-Click Ratio, Checkout Drop-off & Funnel fixes',
        ],
      },
      {
        moduleNumber: 'Module 05',
        title: 'Vertical Scaling, Horizontal Scaling & Profitability Math',
        duration: '2h 20m',
        topics: [
          '20% budget step-ups vs.Surf scaling during high-intent seasons',
          'Horizontal angle expansion when vertical budgets cap out on CPA',
          'Reading Blended MER & cohort LTV before raising daily budgets',
        ],
      },
      {
        moduleNumber: 'Module 06',
        title: 'Client Onboarding, Reporting & Agency Retainers',
        duration: '2h 00m',
        topics: [
          'Running diagnostic audits that close ₹20k–₹40k/mo retainer clients cleanly',
          'Building weekly executive client dashboards that prove real contribution margin',
          'Red-flag client qualification & compliance boundaries',
        ],
      },
    ],
    prerequisites: [
      'Basic familiarity with navigating a browser and spreadsheets',
      'Optional: an active website or demo store to practice campaign blueprints',
    ],
    termsAndConditions: [
      'Enrollment grants single-seat personal educational license (credential sharing is disabled).',
      'Case studies illustrate past campaign mechanics and do not constitute guaranteed earnings claims.',
      '7-day transparent refund eligibility if under 20% of course modules have been consumed.',
    ],
    faqs: [
      {
        question: 'Is this course good if I have never launched a Meta ad before?',
        answer:
          'Yes! Module 01 starts with clean Business Manager setup and unit economics before walking into advanced scaling, testing matrices, and server CAPI diagnostics.',
      },
      {
        question: 'Do I get help if I am stuck on a specific concept?',
        answer:
          'Every enrolled student gets access to weekly Q&A office hours and downloadable SOP checklists plus lifetime access to updated lessons.',
      },
    ],
  },
  {
    slug: 'server-side-capi-attribution-course',
    type: 'course',
    category: 'Tracking & MarTech',
    badge: 'High-Demand Technical',
    title: 'Server-Side CAPI, Pixel Architecture & UTM Attribution Lab',
    headline: 'Master Browser + Server Tracking, Event Match Quality Optimization, Webhook Purchases & First-Party Attribution',
    seoTitle: 'Server-Side Meta CAPI & Tracking Attribution Course | 180 Masterclass',
    seoDescription:
      'Hands-on technical course teaching Meta Pixel + Server CAPI deduplication, EMQ 8.5+ optimization, dynamic UTM systems, and checkout webhook tracking.',
    keywords: [
      'meta conversions api course',
      'server side tracking training',
      'utm attribution analytics course',
      'fix meta event match quality course',
    ],
    summary:
      'Bridge the high-paying gap between marketing and engineering. Learn step-by-step how to fix broken pixels, boost Meta Event Match Quality (EMQ), wire Razorpay/Stripe purchase webhooks, and build first-party analytics pipelines.',
    priceInr: '₹3,499',
    priceUsd: '$42',
    billingCycle: 'one-time lifetime access',
    format: 'Code-Along Video Labs + JSON/Webhook Blueprints',
    duration: '7.5 Hours (4 Lab Modules · 22 Lessons)',
    skillLevel: 'Intermediate Marketers, Growth Engineers & Freelancers',
    language: 'English + Hinglish Explanations',
    idealFor: [
      'Freelancers wanting to sell ₹15,000+ one-time CAPI setup packages confidently',
      'In-house growth marketers losing attribution accuracy across iOS & UPI checkouts',
      'Developers implementing privacy-compliant marketing telemetry for clients',
    ],
    deliverables: [
      '22 step-by-step technical lab videos with live Meta Events Manager debugging',
      'Ready-to-use UTM Taxonomy Spreadsheet & Webhook Payload Templates',
      'Deduplication & EMQ QA Checklist used by 180 engineering teams',
      'Verified Skill Badge & Completion Certificate',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Why Browser Pixels Break & First-Party Foundations',
        duration: '1h 35m',
        topics: [
          'Safari ITP, cookie lifespans, ad blockers & in-app browser stripping explained clearly',
          'Architecting _fbp, _fbc, fbclid & persistent first-party external_id (_td_eid)',
          'Setting up Cloudflare CNAME subdomains for clean first-party tag serving',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'Meta CAPI Dual Dispatch & Event Match Quality (EMQ)',
        duration: '2h 15m',
        topics: [
          'Cryptographic event_id matching so Meta deduplicates browser & server hits cleanly',
          'Hashing PII parameters (SHA-256 email, phone, name, city) safely & legally',
          'Debugging live events with Meta Test Event Code & Payload Inspector',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'S2S Payment Webhooks & CRM Offline Conversions',
        duration: '2h 00m',
        topics: [
          'Wiring Razorpay, Stripe & Shopify webhooks when UPI users drop off early',
          'Tracking form leads -> qualified SQL -> closed-won Purchase in CRM funnels',
          'Preventing health/finance URL PII leaks inside sensitive-vertical CAPI calls',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Multi-Channel UTM Governance & Visitor Journeys',
        duration: '1h 40m',
        topics: [
          'Dynamic Meta/Google/TikTok UTM macros ({{campaign.name}}, {{ad.id}})',
          'Reading scroll depth, CTA clicks & session dwell to diagnose ad bounce',
          'Packaging CAPI implementation as a high-margin agency productized service',
        ],
      },
    ],
    prerequisites: [
      'Basic understanding of Meta Ads Manager and website HTML/scripts (no heavy coding required)',
    ],
    termsAndConditions: [
      'Includes full lab documentation and payload examples for educational & client deployment use.',
      '7-day refund policy applies prior to consuming 20% of lab video content.',
    ],
    faqs: [
      {
        question: 'Do I need to be a full-stack software developer to take this lab?',
        answer:
          'No! We explain HTTP headers, cookies, webhooks, and CAPI payloads visually and show zero-code GTM/180 Async Tag implementations alongside clean webhook templates.',
      },
    ],
  },
  {
    slug: 'creative-hooks-ad-psychology-course',
    type: 'course',
    category: 'Ad Creative & Copywriting',
    badge: 'CTR Accelerator',
    title: 'High-Converting Video Hooks, Hinglish Scripts & Creative Testing',
    headline: 'Write Scroll-Stopping 3-Second Hooks, Structure UGC Ads That Convert & Eliminate Creative Fatigue',
    seoTitle: 'Performance Ad Copywriting & Video Hooks Course | 180 Masterclass',
    seoDescription:
      'Learn direct-response ad scripting, 3-second visual hooks, Hinglish UGC frameworks, static ad hierarchy, and systematic creative testing for paid social.',
    keywords: [
      'ad creative scripting course',
      'ugc ad hooks training india',
      'hinglish direct response copywriting',
      'meta ads creative strategy course',
    ],
    summary:
      'Discover why two ads targeting the exact same audience can produce a 4x difference in CPA. Learn repeatable hook templates, objection-crushing body structures, and rapid static/video iteration systems.',
    priceInr: '₹2,999',
    priceUsd: '$35',
    billingCycle: 'one-time lifetime access',
    format: 'Breakdown Lessons + 50+ Swipe Hook Templates',
    duration: '6 Hours (4 Creative Modules · 18 Lessons)',
    skillLevel: 'Content Creators, Copywriters & D2C Founders',
    language: 'Hinglish & English Examples',
    idealFor: [
      'D2C founders shooting founder-led reels and UGC ads on a smartphone',
      'Copywriters & video editors transitioning into high-paid performance creatives',
      'Media buyers struggling with declining CTR and rising CPCs',
    ],
    deliverables: [
      '50+ tested 3-second visual & verbal hook templates (Hinglish & English)',
      'UGC Creator Brief & Shot-List Notion template',
      'Static Ad Design Hierarchy & High-CTR Typography Guide',
      'Ad Policy Safe-Word Replacement Dictionary (convert risky claims into compliant winners)',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'Anatomy of a 40%+ Thumbstop Rate',
        duration: '1h 30m',
        topics: [
          'Pattern interrupts, native social cues, and curiosity gaps in the first 3 seconds',
          'Matching visual movement, subtitles & voice pacing for muted mobile viewers',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'Hinglish & English Direct-Response Scripting',
        duration: '1h 45m',
        topics: [
          'PAS, Us-vs-Them, Myth-Buster & Founder Story formulas built for Indian buyers',
          'Writing compliant copy for wellness, skincare, coaching, and fintech offers',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'High-Converting Static & Carousel Systems',
        duration: '1h 20m',
        topics: [
          '5 static layouts that repeatedly outperform polished brand ads',
          'Offer framing: anchoring value, risk reversal & clear CTAs',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Creative Testing Sprint & Hygiene Workflows',
        duration: '1h 25m',
        topics: [
          'How to batch-produce 10 hook tests from 1 video shoot without burning budgets',
          'File hygiene, compression & asset management workflows using 180 Metadata Remover',
        ],
      },
    ],
    prerequisites: ['Zero prerequisites—accessible to marketers, editors, and brand owners alike.'],
    termsAndConditions: [
      'Templates and swipe files are licensed for your personal brand or client agency work (reselling templates as a competing course is prohibited).',
      '7-day refund guarantee under standard 20% consumption threshold.',
    ],
    faqs: [
      {
        question: 'Can my in-house video editor use these templates immediately?',
        answer:
          'Yes! Each script template includes visual B-roll cues, on-screen caption placement rules, and pacing markers any editor can execute.',
      },
    ],
  },
  {
    slug: 'compliant-advertising-policy-playbook',
    type: 'course',
    category: 'Compliance & Risk Management',
    badge: 'Sensitive Verticals',
    title: 'Advertising Compliance, BM Setup & Specialized Verticals Playbook',
    headline: 'Build Policy-Resilient Ad Accounts, Compliant Claims & Clean Verification Workflows for High-Scrutiny Industries',
    seoTitle: 'Meta Ads Policy & Sensitive Category Compliance Course | 180 Masterclass',
    seoDescription:
      'Essential compliance playbook for wellness, skincare, financial education, SaaS, and skill-gaming advertisers—covering ad policies, disclosures, DPDP consent, and account hygiene.',
    keywords: [
      'meta ad policy compliance course',
      'ayurvedic skincare ad rules india',
      'business manager verification guide',
      'compliant financial ads meta policy',
    ],
    summary:
      'Reckless claim writing and broken landing-page disclosures cost brands thousands in lost momentum. Learn exactly how Meta and Google policy systems evaluate creatives, landing pages, customer feedback scores, and category authorizations—without dangerous shortcuts.',
    priceInr: '₹5,999',
    priceUsd: '$69',
    billingCycle: 'one-time lifetime access',
    format: 'Policy Breakdowns + Compliance Checklists + Legal Templates',
    duration: '8.5 Hours (5 Policy Modules · 24 Lessons)',
    skillLevel: 'Agency Owners, Compliance Leads & Regulated-Category Founders',
    language: 'English + Hinglish Case Discussions',
    idealFor: [
      'Wellness, Ayurvedic, supplement, cosmetics & personal-care brands',
      'EdTech, coaching, trading-education & SaaS startups running cold paid social',
      'Media buying agencies onboarding high-scrutiny clients safely',
    ],
    deliverables: [
      'Interactive 40-Point Pre-Launch Ad & Landing Page Compliance Audit Sheet',
      'Before/After Compliant Rewrite Bank (turn policy-flagged claims into compliant benefit copy)',
      'Business Verification, Domain Ownership & Special Ad Category Checklist',
      'India DPDP Act 2025 Privacy & Consent Notice Starter Templates',
    ],
    curriculum: [
      {
        moduleNumber: 'Module 01',
        title: 'How Automated Ad & Landing Scanners Score Risk',
        duration: '1h 45m',
        topics: [
          'Understanding OCR image scanning, audio transcription, DOM consistency & domain trust',
          'Why deceptive hacks backfire catastrophically on modern ad infrastructure',
        ],
      },
      {
        moduleNumber: 'Module 02',
        title: 'Health, Wellness, Beauty & Nutraceutical Rules',
        duration: '2h 00m',
        topics: [
          'Avoiding prohibited personal-attribute targeting, unrealistic timeframes & before/after traps',
          'Designing credible ingredient-education funnels with FSSAI/AYUSH transparency',
        ],
      },
      {
        moduleNumber: 'Module 03',
        title: 'Financial Education, Fintech & Permissible Gaming',
        duration: '1h 50m',
        topics: [
          'Navigating financial services restrictions, risk disclosures & misleading income claims',
          'Permitted skill gaming & certification workflows',
        ],
      },
      {
        moduleNumber: 'Module 04',
        title: 'Business Manager Hygiene, Roles & Signal Filtering',
        duration: '1h 35m',
        topics: [
          'Multi-admin security, 2FA, payment method stability & Customer Feedback Score protection',
          'Filtering sensitive health/finance event attributes out of CAPI payloads safely',
        ],
      },
      {
        moduleNumber: 'Module 05',
        title: 'DPDP Act 2025 Consent & Clean Escalation Protocols',
        duration: '1h 20m',
        topics: [
          'Mandatory Privacy Policy, Refund Policy, Contact & Pricing clarity standards',
          'Writing factual, calm, policy-grounded review appeals when automated false positives occur',
        ],
      },
    ],
    prerequisites: ['Recommended for anyone managing live Meta or Google ad accounts for clients or in-house brands.'],
    termsAndConditions: [
      'Educational training materials provide practical platform-policy frameworks and do not constitute formal legal representation.',
      'Strictly enforces ethical, policy-compliant advertising practices.',
    ],
    faqs: [
      {
        question: 'Does this course teach blackhat cloaking or ban evasion tricks?',
        answer:
          'No. We teach durable policy alignment, copy refactoring, server-side signal hygiene, and legitimate bot filtering so your brand compounds safely on real accounts over years.',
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

