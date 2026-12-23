export interface ComparisonRow {
  feature: string;
  ours: string;
  theirs: string;
  note?: string;
}

export interface ComparisonItem {
  slug: string;
  routeType: 'vs' | 'alternatives';
  competitorName: string;
  categoryLabel: string;
  asOfDate: string;
  seoTitle: string;
  seoDescription: string;
  h1: string;
  tldr: string;
  competitorPriceRange: string;
  ourPriceAnchor: string;
  rows: ComparisonRow[];
  bestForUs: string[];
  bestForThem: string[];
  migrationSteps: string[];
  faqs: Array<{ question: string; answer: string }>;
}

export const COMPARISONS_CATALOG: ComparisonItem[] = [
  {
    slug: 'stape',
    routeType: 'vs',
    competitorName: 'Stape',
    categoryLabel: 'Server-Side CAPI & Edge Routing',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs Stape (Pricing, CAPI & Full Stack) | 2026',
    seoDescription:
      'Honest comparison of 180 Traffic Director vs Stape for Meta Conversions API, edge bot screening, HTTP 200 reverse proxy, forms, and INR-friendly agency pricing.',
    h1: '180 Traffic Director vs Stape',
    tldr:
      'Stape is purpose-built for server-side Google Tag Manager (sGTM) container hosting and standalone Meta CAPI Gateways. 180 Traffic Director bundles Server-Side Meta CAPI with Smart Links, bot and ASN screening, HTTP 200 reverse proxy routing, lead forms, landing pages, and a creative metadata sanitizer in one workspace starting at $24/month.',
    competitorPriceRange: 'Free; $20–$200/mo · Gateway $8–$10/mo per Pixel',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Primary Focus',
        ours: 'Unified edge routing, bot screening, CAPI, forms & websites',
        theirs: 'Server-side GTM container hosting & CAPI Gateway',
      },
      {
        feature: 'Entry Published Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000) Starter Edge; $35/mo Pro Armor',
        theirs: 'Free tier; $20/mo Pro; $8–$10/mo per Pixel Gateway',
      },
      {
        feature: 'Server-Side Meta CAPI & event_id Dedup',
        ours: 'Built in (AES-256-GCM tokens, _fbp/_fbc, SHA-256 PII)',
        theirs: 'Supported via sGTM / CAPI Gateway',
      },
      {
        feature: 'HTTP 200 In-Place Reverse Proxy & Smart Links',
        ours: 'Built in (sub-5ms RAM/Bloom screening)',
        theirs: 'Not listed on public pricing benchmark (GTM host focus)',
      },
      {
        feature: 'Hosted Lead Forms Linked to Pixel Manager',
        ours: 'Built in (180 Forms with CAPI sync)',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Free UTM Builder & EXIF/C2PA Sanitizer',
        ours: 'Included publicly at $0',
        theirs: 'Separate third-party tools required',
      },
      {
        feature: 'Ecosystem Scale (Vendor-Reported)',
        ours: 'Early growth stage, hands-on WhatsApp support',
        theirs: '>200,000 clients reported by vendor',
      },
    ],
    bestForUs: [
      'Agencies and media buyers who want CAPI, Smart Links, bot screening, and lead forms inside one dashboard',
      'Advertisers who want INR-ready checkout or a $1,199 one-time Lifetime Sovereign option',
      'Teams that prefer direct form-to-CAPI sync without maintaining complex GTM container triggers',
    ],
    bestForThem: [
      'Dedicated analytics engineers already standardized on Google Tag Manager server containers',
      'Stores that only need a standalone Meta CAPI Gateway with a free entry plan',
      'Teams needing mature, large-scale sGTM power-ups and plugins',
    ],
    migrationSteps: [
      'Keep your live Stape container running during parallel verification so zero conversions drop.',
      'Create a Smart Link in 180 Traffic Director, add your Meta Pixel ID and CAPI token, and send a test event using Meta Test Event Code.',
      'Confirm deduplicated Browser + Server events share identical event_id in Meta Events Manager before cutting over.',
    ],
    faqs: [
      {
        question: 'Can I migrate from Stape to 180 without losing conversion history?',
        answer:
          'Yes. Because Meta stores conversion history inside your Pixel/Dataset ID, connecting that same Dataset ID inside 180 keeps your historical optimization data intact.',
      },
      {
        question: 'Does 180 replace Google Tag Manager?',
        answer:
          'For direct Meta CAPI, Google gtag.js, Smart Links, and 180 Forms workflows, yes. Teams with dozens of custom non-ad martech tags can still run GTM alongside 180.',
      },
    ],
  },
  {
    slug: 'redtrack',
    routeType: 'vs',
    competitorName: 'RedTrack',
    categoryLabel: 'Ad Tracking & Attribution',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs RedTrack (Pricing & Stack Comparison) | 2026',
    seoDescription:
      'Compare 180 Traffic Director ($24–$119/mo) vs RedTrack ($118–$699/mo) for Meta CAPI, HTTP 200 routing, lead forms, agency pricing, and tracking workflow.',
    h1: '180 Traffic Director vs RedTrack',
    tldr:
      'RedTrack is a mature attribution and automation suite built for large media-buying volumes starting at $118/month (Solo, 5M events). 180 Traffic Director matches RedTrack’s entry price at the Enterprise Sovereign tier ($119/mo) while letting solo buyers and Indian agencies start at $24/month with bundled lead forms, landing pages, reverse proxy, and creative sanitization.',
    competitorPriceRange: '$118/mo Solo · $279/mo Team · $699/mo',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Entry Published Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000) Starter Edge; $35/mo Pro Armor',
        theirs: '$118/mo Solo (5M events)',
      },
      {
        feature: 'Agency / Multi-Funnel Tier',
        ours: '$119/mo Enterprise Sovereign (11 Links, Forms, Websites & Domains)',
        theirs: '$279/mo Team (20M events)',
      },
      {
        feature: 'One-Time Lifetime Option',
        ours: '$1,199 Lifetime Sovereign (33 of each core module)',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'HTTP 200 Reverse Proxy & Bot Screening',
        ours: 'Built in with RAM/Bloom ASN & Tor feeds',
        theirs: 'Primarily attribution, redirect & automation rules',
      },
      {
        feature: 'Integrated Form & Website Builder',
        ours: '180 Forms + Website Builder built in',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'High-Volume Event Quotas (5M–20M+/mo)',
        ours: 'Metered per tier slots & throughput',
        theirs: 'Purpose-built for 5M–20M+ monthly events',
      },
    ],
    bestForUs: [
      'Growing agencies and solo buyers who find $118+/month steep for early or mid-stage client funnels',
      'Teams needing lead capture forms, landing pages, reverse proxy, and CAPI under one login',
      'Buyers operating across India and global markets wanting INR-converted checkout',
    ],
    bestForThem: [
      'Large media-buying teams tracking 5M to 20M+ events per month with deep cost-sync automation rules',
      'Affiliate marketers tied to dozens of pre-built CPA network postback templates',
    ],
    migrationSteps: [
      'Audit active campaign UTMs and click IDs (fbclid, gclid, ttclid) in RedTrack.',
      'Re-create priority funnels as Smart Links inside 180 and connect matching custom CNAME subdomains.',
      'Verify dual Browser + Server CAPI test events before updating live ad destination URLs.',
    ],
    faqs: [
      {
        question: 'When is RedTrack a better fit than 180?',
        answer:
          'When your team runs 5M+ monthly click events across dozens of CPA affiliate networks and relies heavily on automated bid-rule integrations inside RedTrack.',
      },
      {
        question: 'Why is 180 priced lower at entry?',
        answer:
          '180 scopes Starter Edge and Pro Armor specifically for solo buyers and lean agencies (1–3 funnels) rather than bundling a 5-million-event enterprise meter on day one.',
      },
    ],
  },
  {
    slug: 'voluum',
    routeType: 'vs',
    competitorName: 'Voluum',
    categoryLabel: 'Enterprise Ad Tracking',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs Voluum (Features & Cost Breakdown) | 2026',
    seoDescription:
      'See how 180 Traffic Director ($24–$119/mo) compares against Voluum ($387–$3,999/mo promo tiers) for SMB agencies, D2C brands, and performance buyers.',
    h1: '180 Traffic Director vs Voluum',
    tldr:
      'Voluum is an enterprise performance tracker reporting 6,700 advertisers and 184B annual events, priced at $387–$3,999/month (promo benchmark). 180 Traffic Director serves solo buyers, D2C brands, and lean agencies at $24–$119/month with bundled Server CAPI, 180 Forms, websites, and HTTP 200 reverse proxy.',
    competitorPriceRange: '$387/mo promo · $707/mo promo · $3,999/mo',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000)',
        theirs: '$387/mo promo (~₹34,830)',
      },
      {
        feature: 'Built-In Lead Forms & Website Builder',
        ours: 'Included in every plan tier',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'EXIF / XMP / C2PA Creative Sanitizer',
        ours: 'Built-in free tool + Creative Cloaking Frames',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Enterprise Multi-Billion-Event Scale',
        ours: 'Built for lean/mid-volume teams & agencies',
        theirs: 'Vendor reports 184B events/year globally',
      },
      {
        feature: 'INR Local Currency + WhatsApp Support',
        ours: 'Yes — India-first support + live USD/INR checkout',
        theirs: 'Global USD billing',
      },
    ],
    bestForUs: [
      'Agencies, D2C brands, and media buyers spending under $50K/month who cannot justify $387+/month tracking overhead',
      'Teams wanting bundled lead forms, reverse proxy, and CAPI setup under one roof',
    ],
    bestForThem: [
      'Large global affiliate & iGaming organizations requiring battle-tested enterprise volume and legacy ad-network integrations',
    ],
    migrationSteps: [
      'List your active offer URLs, domains, and conversion pixels currently active in Voluum.',
      'Replicate each active funnel as a Smart Link in 180 with matched UTM tokens and CAPI webhooks.',
      'Run both links in parallel across one small ad set to confirm click attribution parity.',
    ],
    faqs: [
      {
        question: 'Can 180 handle high-scrutiny vertical tracking workflows?',
        answer:
          'Yes, strictly for policy-aligned campaigns: ASN/datacenter screening, clean HTTP 200 routing, compliant safe-page rendering, and encrypted Server CAPI attribution.',
      },
    ],
  },
  {
    slug: 'clickmagick',
    routeType: 'vs',
    competitorName: 'ClickMagick',
    categoryLabel: 'Link & Conversion Tracking',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs ClickMagick (Pricing & Features) | 2026',
    seoDescription:
      'Compare 180 Traffic Director vs ClickMagick for link tracking, Server-Side Meta CAPI, bot filtering, reverse proxy routing, and built-in lead forms.',
    h1: '180 Traffic Director vs ClickMagick',
    tldr:
      'ClickMagick is a well-known link tracker and attribution platform starting at $66/month billed annually. 180 Traffic Director starts at $24/month ($35/mo Pro Armor) and adds HTTP 200 in-place reverse proxy routing, built-in 180 Forms, landing page builder, and EXIF/C2PA creative sanitization.',
    competitorPriceRange: '$66/mo · $166/mo · $291/mo (annual billing)',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo Starter Edge · $35/mo Pro Armor',
        theirs: '$66/mo annual billing (~₹5,940)',
      },
      {
        feature: 'Server-Side Meta CAPI + Deduplication',
        ours: 'Built in on Pro Armor+ with AES-256-GCM encryption',
        theirs: 'Supported across core plans',
      },
      {
        feature: 'HTTP 200 Reverse Proxy (No Redirect Hop)',
        ours: 'Built in with HMAC sticky cookies',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Hosted Forms & Website Builder',
        ours: '180 Forms & Website Builder included',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Free Dynamic UTM & Metadata Sanitizer',
        ours: 'Free standalone utilities on 180trafficdirector.pro',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Media buyers who want modern UI, reverse-proxy URL preservation, and bundled forms at nearly half the entry cost',
      'Indian & global agencies wanting transparent INR conversion plus direct WhatsApp onboarding',
    ],
    bestForThem: [
      'Solo info-product marketers already trained on ClickMagick TrueTracking documentation and workflows',
    ],
    migrationSteps: [
      'Use the free 180 UTM Builder to standardize your Meta, Google, and TikTok URL templates.',
      'Point one custom CNAME subdomain to 180 Traffic Director and verify SSL.',
      'Enable dual Browser + Server CAPI and verify clean deduplication inside Events Manager.',
    ],
    faqs: [
      {
        question: 'Does 180 preserve fbclid and gclid like ClickMagick?',
        answer:
          'Yes. Every Smart Link and HTTP 200 reverse proxy preserves fbclid, gclid, ttclid, and custom UTM tokens across hops without stripping.',
      },
    ],
  },
  {
    slug: 'keitaro',
    routeType: 'alternatives',
    competitorName: 'Keitaro',
    categoryLabel: 'Tracker Alternatives',
    asOfDate: 'Dec 2026',
    seoTitle: 'Best Keitaro Alternatives (Managed Cloud Edge, Zero VPS Ops) | 2026',
    seoDescription:
      'Evaluating Keitaro alternatives? Compare 180 Traffic Director, RedTrack, Voluum, and ClickMagick for managed cloud-edge tracking, CAPI, and bot filtering.',
    h1: 'Keitaro Alternatives for Managed Cloud-Edge Tracking',
    tldr:
      'Keitaro is a strong benchmark for self-hosted affiliate tracking (~€40–€499/mo per 3rd-party Nov 2026 report), but self-hosted deployments require VPS patching, SSL renewal, and server tuning. 180 Traffic Director delivers a comparable dark/light enterprise workflow as a fully managed cloud platform starting at $24/month with built-in CAPI, 180 Forms, and free creative sanitizers.',
    competitorPriceRange: '~€40–€499/mo (3rd-party Nov 2026 report)',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Infrastructure Maintenance',
        ours: 'Managed cloud edge — zero VPS setup or patching',
        theirs: 'Self-hosted requires VPS, OS updates, backups & SSL',
      },
      {
        feature: 'Built-In Lead Forms (180 Forms)',
        ours: 'Included with direct Pixel Manager CAPI bridge',
        theirs: 'Not listed in benchmark summary',
      },
      {
        feature: 'Sub-5ms Screening + HTTP 200 Reverse Proxy',
        ours: 'Built in with Bloom filter & Tor sync',
        theirs: 'Mature local landing pages & traffic routing',
      },
      {
        feature: 'Lifetime License Option',
        ours: '$1,199 one-time (33 slots each)',
        theirs: 'Recurring monthly/annual license',
      },
    ],
    bestForUs: [
      'Agencies that want zero DevOps overhead while keeping fast edge filtering, reverse proxy, and CAPI inside one login',
      'Teams that prefer built-in 180 Forms and creative metadata tools alongside traffic routing',
    ],
    bestForThem: [
      'Experienced technical buyers who specifically require full self-hosted server root access and custom PHP plugins',
    ],
    migrationSteps: [
      'Export active domain list, safe/offer destinations, and geo/ASN filter rules from Keitaro.',
      'Upload custom ASN/IP entries to 180 Global Filter Lists for reuse across multiple Smart Links.',
      'Attach custom CNAME domains and test both safe-page and verified-buyer routing rules.',
    ],
    faqs: [
      {
        question: 'Do I need to rent a VPS to use 180 Traffic Director?',
        answer:
          'No. All Smart Links, SSL certificates, reverse proxies, and telemetry queues run on 180-managed infrastructure.',
      },
    ],
  },
  {
    slug: 'cloaking-house',
    routeType: 'alternatives',
    competitorName: 'CloakingHouse',
    categoryLabel: 'Edge Filtering Alternatives',
    asOfDate: 'Dec 2026',
    seoTitle: 'CloakingHouse Alternatives — Full Attribution, CAPI & Forms | 2026',
    seoDescription:
      'Compare CloakingHouse ($39–$599/mo) against 180 Traffic Director ($24–$119/mo) for bot screening, HTTP 200 routing, Server-Side Meta CAPI, and compliant ad funnels.',
    h1: 'CloakingHouse Alternatives with Server-Side CAPI & Forms',
    tldr:
      'CloakingHouse.com focuses on standalone traffic filtering ($39–$599/mo published pricing as of Dec 2026). 180 Traffic Director starts lower ($24/mo) and pairs ASN/bot/hardware screening with compliant HTTP 200 routing, dual Browser + Server Meta CAPI deduplication, 180 Forms, hosted landing pages, and a free EXIF/C2PA sanitizer.',
    competitorPriceRange: '$39/mo to $599/mo (cloakinghouse.com)',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000) Starter Edge',
        theirs: '$39/mo (~₹3,510)',
      },
      {
        feature: 'Multi-Layer Bot & Datacenter Screening',
        ours: 'ASN, Tor, WebGL GPU, WebDriver & timezone delta',
        theirs: 'Traffic flow & bot filtering',
      },
      {
        feature: 'Server-Side Meta CAPI + Deduplication',
        ours: 'Built in (SHA-256 PII, _fbp/_fbc, event_id)',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: '180 Forms + Website Builder',
        ours: 'Included in every plan tier',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Free Metadata Remover (EXIF/XMP/C2PA)',
        ours: 'Included publicly at $0',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Teams tired of using a separate filter, separate tracker, separate form tool, and separate CAPI host',
      'Advertisers who want forensic click logs explaining exactly why each visitor was routed',
    ],
    bestForThem: [
      'Buyers who only want a basic standalone flow filter and already own separate CAPI, form, and analytics tooling',
    ],
    migrationSteps: [
      'Map your existing safe page and offer URLs into a 180 Smart Link.',
      'Enable only the threat feeds and geo/device rules aligned with your campaign compliance policy.',
      'Connect your Meta Pixel & Server CAPI token so verified buyers optimize your ad sets cleanly.',
    ],
    faqs: [
      {
        question: 'Does 180 guarantee ad approvals on Meta or Google?',
        answer:
          'No. Neither 180 nor any third-party tool can guarantee platform approvals. We provide bot/crawler filtering, HTTP 200 routing, compliant landing tools, and accurate CAPI attribution.',
      },
    ],
  },
  {
    slug: 'justcloakit',
    routeType: 'vs',
    competitorName: 'JustCloakIt',
    categoryLabel: 'Traffic Filtering & Attribution',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs JustCloakIt (Pricing & Full Stack) | 2026',
    seoDescription:
      'Compare 180 Traffic Director ($24–$119/mo) vs JustCloakIt.app ($29–$129/mo) for bot filtering, HTTP 200 reverse proxy, Server-Side Meta CAPI, and built-in lead forms.',
    h1: '180 Traffic Director vs JustCloakIt',
    tldr:
      'JustCloakIt.app lists published plans from $29 to $129/month focused on traffic filtering, bot/VPN detection, and routing analytics. 180 Traffic Director starts at $24/month (~₹2,000) and pairs edge screening with HTTP 200 reverse proxy routing, Server-Side Meta CAPI deduplication, 180 Forms, and free EXIF/C2PA and UTM tools.',
    competitorPriceRange: '$29 · $59 · $129/mo (justcloakit.app)',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Entry Published Price (as of Dec 2026)',
        ours: '$24/mo Starter Edge · $35/mo Pro Armor',
        theirs: '$29/mo (justcloakit.app)',
      },
      {
        feature: 'Server-Side Meta CAPI + event_id Dedup',
        ours: 'Built in (AES-256-GCM tokens, _fbp/_fbc)',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: '180 Forms & Website Builder',
        ours: 'Included in every plan tier',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Free UTM Builder & C2PA Sanitizer',
        ours: 'Publicly free at $0',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Media buyers who want filtering plus Meta CAPI attribution, forms, and creative sanitization in one dashboard',
      'Agencies needing transparent USD/INR checkout and lifetime license availability ($1,199)',
    ],
    bestForThem: [
      'Teams already happy with standalone filtering flows and managing CAPI/forms in separate tools',
    ],
    migrationSteps: [
      'Export active safe/offer URLs and geo/ASN filter criteria.',
      'Configure Smart Links in 180 with matching Global Filter Lists.',
      'Attach your Meta Pixel & CAPI token and confirm test delivery before switching live URLs.',
    ],
    faqs: [
      {
        question: 'Is JustCloakIt BlackJack priced differently from JustCloakIt.app?',
        answer:
          'Yes. Our benchmark tracks JustCloakIt.app ($29–$129/mo) separately from Just Cloak It BlackJack ($399–$1,999).',
      },
    ],
  },
  {
    slug: 'adspect',
    routeType: 'vs',
    competitorName: 'Adspect',
    categoryLabel: 'Fraud Detection & Edge Routing',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs Adspect (Pricing & Feature Comparison) | 2026',
    seoDescription:
      'Compare 180 Traffic Director ($24–$119/mo) vs Adspect ($299–$999/mo) for bot/fraud screening, HTTP 200 routing, Server-Side Meta CAPI, and SMB agency value.',
    h1: '180 Traffic Director vs Adspect',
    tldr:
      'Adspect is a premium fraud-detection and filtering suite starting at $299/month up to $999/month. 180 Traffic Director serves solo buyers, D2C brands, and SMB agencies at $24–$119/month ($1,199 lifetime) while bundling Server-Side Meta CAPI, 180 Forms, websites, and creative metadata cleaning.',
    competitorPriceRange: '$299 · $499 · $999/mo',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000) · Pro Armor $35/mo',
        theirs: '$299/mo (~₹26,910)',
      },
      {
        feature: 'HTTP 200 Reverse Proxy & Bot Screening',
        ours: 'Built in (ASN, Tor, WebGL GPU, WebDriver, timezone delta)',
        theirs: 'Dedicated fraud detection & traffic filtering',
      },
      {
        feature: 'Built-In Lead Forms & Meta CAPI Bridge',
        ours: 'Included in core plans',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Agencies and SMB buyers seeking strong edge screening, HTTP 200 routing, and CAPI without a $299+/mo starting bill',
    ],
    bestForThem: [
      'High-budget filtering specialists needing Adspect-specific proprietary ML rulesets and willing to pay $299–$999/mo',
    ],
    migrationSteps: [
      'Audit which ASN, geo, and device checks actively protect your campaigns.',
      'Replicate those rules in a 180 Smart Link with reusable Global Filter Lists.',
      'Verify dual Browser + Server CAPI deduplication inside Meta Test Events.',
    ],
    faqs: [],
  },
  {
    slug: 'trafficarmor',
    routeType: 'vs',
    competitorName: 'TrafficArmor',
    categoryLabel: 'Click Fraud & Bot Screening',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs TrafficArmor (Pricing & Attribution) | 2026',
    seoDescription:
      'Compare 180 Traffic Director ($24–$119/mo) vs TrafficArmor ($129–$599/mo) for bot/proxy defense, HTTP 200 proxy, Server-Side Meta CAPI, and lead forms.',
    h1: '180 Traffic Director vs TrafficArmor',
    tldr:
      'TrafficArmor focuses on click-fraud and bot/proxy detection at $129–$599/month. 180 Traffic Director starts at $24/month ($119/mo Enterprise Sovereign) and combines multi-layer ASN/proxy/WebDriver screening with HTTP 200 reverse proxy routing, Server-Side Meta CAPI, and integrated 180 Forms.',
    competitorPriceRange: '$129 · $299 · $599/mo',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo (~₹2,000) Starter Edge',
        theirs: '$129/mo (~₹11,610)',
      },
      {
        feature: 'Server-Side Meta CAPI + Deduplication',
        ours: 'Built in on Pro Armor ($35/mo) and above',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'Forms, Websites & Free Utilities',
        ours: '180 Forms, Websites, UTM Builder & C2PA Cleaner',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Performance buyers who want click screening connected directly to Server-Side CAPI and lead forms under $120/mo',
    ],
    bestForThem: [
      'Teams specifically standardized on TrafficArmor click-fraud scoring workflows',
    ],
    migrationSteps: [
      'List active target URLs and blocked proxy/ASN categories.',
      'Re-create campaigns inside 180 Smart Links and verify HTTP 200 pass-through.',
      'Enable Server-Side CAPI to ensure only verified human sessions optimize bidding.',
    ],
    faqs: [],
  },
  {
    slug: 'bemob',
    routeType: 'vs',
    competitorName: 'BeMob',
    categoryLabel: 'Campaign Tracking',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs BeMob (CAPI, Proxy & Forms Comparison) | 2026',
    seoDescription:
      'Compare 180 Traffic Director vs BeMob (Free / $49–$499/mo) for HTTP 200 reverse proxy, bot screening, Server-Side Meta CAPI, and built-in lead forms.',
    h1: '180 Traffic Director vs BeMob',
    tldr:
      'BeMob offers an accessible free tier and scales from $49 to $499/month for affiliate campaign tracking and attribution. 180 Traffic Director starts at $24/month ($35/mo Pro Armor) and adds HTTP 200 in-place reverse proxy routing, integrated 180 Forms, website builder, and creative EXIF/C2PA sanitization.',
    competitorPriceRange: 'Free · $49 · $249–$499/mo',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Published Pricing (as of Dec 2026)',
        ours: '$24–$119/mo · $1,199 Lifetime',
        theirs: 'Free tier; $49/mo; $249–$499/mo',
      },
      {
        feature: 'HTTP 200 Reverse Proxy (No Redirect Hop)',
        ours: 'Built in with sticky HMAC route cookies',
        theirs: 'Primarily redirect-based campaign tracking',
      },
      {
        feature: '180 Forms + Website Builder + C2PA Cleaner',
        ours: 'All bundled in one workspace',
        theirs: 'Not listed on public pricing benchmark',
      },
    ],
    bestForUs: [
      'Agencies and D2C teams needing reverse-proxy domain preservation, lead forms, and creative hygiene alongside tracking',
    ],
    bestForThem: [
      'Solo affiliates testing starter campaigns who want a free entry cloud tracker with affiliate postback templates',
    ],
    migrationSteps: [
      'Standardize UTMs using the free 180 UTM Builder.',
      'Re-create priority offers as Smart Links with custom CNAME SSL.',
      'Connect Meta CAPI and verify deduplication before shifting ad traffic.',
    ],
    faqs: [],
  },
  {
    slug: 'funnelflux',
    routeType: 'vs',
    competitorName: 'FunnelFlux',
    categoryLabel: 'Funnel Tracking & Analytics',
    asOfDate: 'Dec 2026',
    seoTitle: '180 Traffic Director vs FunnelFlux (Pricing & Full Stack) | 2026',
    seoDescription:
      'Compare 180 Traffic Director ($24–$119/mo) vs FunnelFlux ($99/mo for 2M events) for visual funnels, HTTP 200 reverse proxy, bot screening, and Meta CAPI.',
    h1: '180 Traffic Director vs FunnelFlux',
    tldr:
      'FunnelFlux specializes in visual funnel tracking starting at $99/month (2M events, $10/M overage). 180 Traffic Director starts at $24/month ($35/mo Pro Armor) and unifies edge bot screening, HTTP 200 reverse proxy routing, Server-Side Meta CAPI, 180 Forms, websites, and creative metadata sanitization.',
    competitorPriceRange: '$99/mo (2M events; $10/M overage)',
    ourPriceAnchor: '$24/mo (~₹2,000) to $119/mo · $1,199 Lifetime',
    rows: [
      {
        feature: 'Starting Price (as of Dec 2026)',
        ours: '$24/mo Starter Edge · $35/mo Pro Armor',
        theirs: '$99/mo (~₹8,910, 2M events)',
      },
      {
        feature: 'Built-In Lead Forms & Landing Builder',
        ours: 'Included in every plan tier',
        theirs: 'Not listed on public pricing benchmark',
      },
      {
        feature: 'High-Event Overage Model (2M+/mo)',
        ours: 'Slot-based plan tiers ($24–$119/mo)',
        theirs: 'Explicit $10/M event overage pricing',
      },
    ],
    bestForUs: [
      'Lean media buyers and Indian/global agencies wanting CAPI, forms, bot screening, and proxy routing below $99/mo',
    ],
    bestForThem: [
      'Teams running complex multi-node affiliate funnels exceeding 2M tracked events/month',
    ],
    migrationSteps: [
      'List active funnel entry URLs and conversion events.',
      'Replicate destinations in 180 Smart Links and embed 180 Forms where needed.',
      'Verify click-ID persistence and Meta CAPI delivery logs prior to full cutover.',
    ],
    faqs: [],
  },
];

export function getComparisonBySlug(slug: string): ComparisonItem | undefined {
  return COMPARISONS_CATALOG.find((item) => item.slug === slug);
}
