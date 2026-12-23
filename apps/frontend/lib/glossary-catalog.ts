export interface GlossaryTerm {
  slug: string;
  term: string;
  category: string;
  shortDefinition: string;
  detailedExplanation: string;
  whyItMatters: string;
  how180HandlesIt: string;
  relatedTerms: string[];
  relatedHref?: { label: string; href: string };
}

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    slug: 'meta-capi-deduplication',
    term: 'Meta CAPI Event Deduplication',
    category: 'Server-Side Tracking',
    shortDefinition:
      'Meta CAPI event deduplication matches a browser Meta Pixel event (`fbq`) and a server-side Conversions API POST carrying the same `event_name` and `event_id` so Meta counts one conversion instead of two.',
    detailedExplanation:
      'When advertisers run both the browser Pixel (for fast session context) and Conversions API (to recover ad-blocked or ITP-dropped conversions), Meta receives two payloads for the same buyer action. By passing a unique UUID as `eventID` in the browser call and `event_id` in the server `data[]` array within 48 hours, Meta merges both records and keeps the richest match parameters.',
    whyItMatters:
      'Without matching `event_id` values, ad accounts double-count Leads and Purchases, artificially cutting reported CPA in half and distorting automated bidding.',
    how180HandlesIt:
      '180 Forms and Smart Links generate one canonical `event_id` shared across browser `fbq()`, embedded iframe postMessage bridges, and AES-256-GCM encrypted backend CAPI dispatches.',
    relatedTerms: ['event-match-quality', 'fbc-and-fbp-parameters', 'server-side-tagging'],
    relatedHref: { label: 'Read Meta Ads & CAPI Guide', href: '/docs/meta-ads' },
  },
  {
    slug: 'event-match-quality',
    term: 'Event Match Quality (EMQ)',
    category: 'Meta Attribution',
    shortDefinition:
      'Event Match Quality (EMQ) is Meta’s 0–10 score measuring how accurately customer parameters sent with a Conversions API event match real Meta user accounts.',
    detailedExplanation:
      'Higher EMQ scores occur when you pass properly normalized, SHA-256 hashed identifiers (email, E.164 phone number, first/last name, city, state, postal code, country) alongside unhashed browser parameters (`client_ip_address`, `client_user_agent`, `_fbp`, and `_fbc`).',
    whyItMatters:
      'Stronger match rates attribute more real conversions back to the winning ad set, helping Meta’s delivery algorithm find similar buyers faster.',
    how180HandlesIt:
      '180 normalizes and SHA-256 hashes supported PII fields server-side while synthesizing `_fbc` from incoming `fbclid` URL parameters.',
    relatedTerms: ['meta-capi-deduplication', 'fbc-and-fbp-parameters', 'sha-256-pii-hashing'],
    relatedHref: { label: 'Meta CAPI Benchmarks', href: '/research/meta-capi-emq-benchmarks' },
  },
  {
    slug: 'fbc-and-fbp-parameters',
    term: '_fbc and _fbp Cookies',
    category: 'Meta Attribution',
    shortDefinition:
      '`_fbp` identifies a unique browser session for the Meta Pixel, while `_fbc` captures the exact Meta click identifier (`fbclid`) and click timestamp from an ad click.',
    detailedExplanation:
      'When a user clicks a Meta ad, Meta appends `?fbclid=...` to the landing URL. `_fbc` formats that value as `fb.1.<timestamp_ms>.<fbclid>`. Both cookies are sent alongside server-side CAPI events to raise match accuracy without requiring extra user input.',
    whyItMatters:
      'Redirect hops that strip query strings destroy `fbclid`, eliminating the single strongest click-level attribution signal available to Meta.',
    how180HandlesIt:
      '180 HTTP 200 reverse proxies preserve `fbclid` cleanly without redirect stripping and synthesize `_fbc` when absent on the backend.',
    relatedTerms: ['event-match-quality', 'http-200-reverse-proxy', 'fbclid-gclid-ttclid'],
  },
  {
    slug: 'http-200-reverse-proxy',
    term: 'HTTP 200 In-Place Reverse Proxy',
    category: 'Edge Routing',
    shortDefinition:
      'An HTTP 200 reverse proxy streams an upstream landing page or storefront directly under your approved ad domain without issuing a browser 301 or 302 redirect.',
    detailedExplanation:
      'Unlike classic redirect trackers that bounce visitors across intermediate domains, a reverse proxy fetches HTML, scripts, stylesheets, and API calls server-side, rewrites asset paths, and returns HTTP 200 OK while preserving cookies and query parameters.',
    whyItMatters:
      'Visitors stay on one consistent domain from first ad click through checkout, preventing redirect-hop latency and parameter stripping.',
    how180HandlesIt:
      '180 Traffic Director includes HMAC-SHA256 signed sticky route cookies, byte-range media streaming, and runtime `fetch`/XHR path patching.',
    relatedTerms: ['smart-link', 'first-party-cname', 'fbc-and-fbp-parameters'],
    relatedHref: { label: 'Explore Architecture', href: '/capabilities' },
  },
  {
    slug: 'smart-link',
    term: 'Smart Link',
    category: 'Edge Routing',
    shortDefinition:
      'A Smart Link is an edge-evaluated URL (`/r/:slug` or custom CNAME) that inspects ASN, device, geo, and click-ID rules in under 5ms before rendering the configured page.',
    detailedExplanation:
      'Smart Links unify bot/datacenter screening, reusable filter lists, dual page routing, and Pixel/CAPI configuration under one trackable URL entity.',
    whyItMatters:
      'Centralizing routing and conversion rules in one entity eliminates drift between spreadsheets, DNS rules, and ad-manager URLs.',
    how180HandlesIt:
      'Every Smart Link pairs a RAM-cached rule engine with live forensic click logs and a dedicated Project Pixel Manager.',
    relatedTerms: ['http-200-reverse-proxy', 'bloom-filter-screening', 'asn-screening'],
  },
  {
    slug: 'bloom-filter-screening',
    term: 'Bloom Filter Edge Screening',
    category: 'Performance & Security',
    shortDefinition:
      'A Bloom filter is a compact, probabilistic in-memory data structure used at the network edge to test whether an incoming IP or signature is definitely absent from threat lists in under 0.5ms.',
    detailedExplanation:
      'Instead of executing slow database lookups on every ad click, the edge engine queries a RAM-resident Bloom filter first. Clean traffic clears instantaneously; potential matches undergo exact CIDR/ASN verification.',
    whyItMatters:
      'Sub-millisecond screening keeps mobile ad landing speeds fast, protecting Quality Scores and paid click-to-page-view retention.',
    how180HandlesIt:
      '180 pairs a `<0.5ms` Bloom gate with a 15-second TTL link/rule cache and asynchronous telemetry ingestion.',
    relatedTerms: ['asn-screening', 'smart-link'],
  },
  {
    slug: 'asn-screening',
    term: 'ASN & Datacenter Screening',
    category: 'Traffic Quality',
    shortDefinition:
      'ASN screening inspects the Autonomous System Number owning a visitor’s IP address to distinguish residential/mobile carriers from cloud datacenters and automated crawler networks.',
    detailedExplanation:
      'Real mobile ad buyers browse over consumer ISPs and cellular carriers, whereas many scrapers, spy tools, and headless bots run inside cloud ASNs (AWS, GCP, Azure, Hetzner) or known exit nodes.',
    whyItMatters:
      'Filtering non-buyer datacenter traffic keeps analytics honest and stops bots from triggering conversion events that corrupt ad bidding.',
    how180HandlesIt:
      '180 checks incoming ASNs, CIDRs, live Tor exit lists, and custom blocklists inside its edge evaluation engine.',
    relatedTerms: ['bloom-filter-screening', 'webdriver-fingerprinting', 'smart-link'],
  },
  {
    slug: 'c2pa-content-credentials',
    term: 'C2PA Content Credentials',
    category: 'Creative Operations',
    shortDefinition:
      'C2PA Content Credentials are embedded JUMBF provenance manifests inside image and video files recording creation software, AI generation tags, and edit history.',
    detailedExplanation:
      'Creative files exported from design suites or generative tools often carry EXIF GPS coordinates, XMP edit histories, PNG prompt text chunks, and C2PA manifests alongside cryptographic file hashes.',
    whyItMatters:
      'Cleaning metadata removes stray author/GPS tags and creates a fresh file SHA-256 hash before team asset distribution.',
    how180HandlesIt:
      'The free 180 Ad Creative Metadata Remover strips EXIF/XMP/IPTC/C2PA manifests directly in the browser for images and via FFmpeg for MP4/MOV video.',
    relatedTerms: ['perceptual-hash', 'exif-xmp-iptc'],
    relatedHref: { label: 'Open Free Metadata Remover', href: '/metadata-remover' },
  },
  {
    slug: 'perceptual-hash',
    term: 'Perceptual Hash (pHash / dHash / PDQ)',
    category: 'Creative Operations',
    shortDefinition:
      'A perceptual hash summarizes visual image or video structure rather than raw bytes, allowing systems to detect near-duplicate creatives even after resizing or header stripping.',
    detailedExplanation:
      'Cryptographic hashes (SHA-256) change completely when a single metadata byte shifts. Perceptual algorithms like dHash, pHash, Meta PDQ, and TMK compare luminance gradients and frame features to measure visual similarity.',
    whyItMatters:
      'Creative teams testing genuinely distinct visual variants understand the difference between header cleaning and actual visual variation.',
    how180HandlesIt:
      '180 Metadata Remover offers optional Auto and Manual crop, micro-rotation, grain, and sharpness controls alongside container stripping.',
    relatedTerms: ['c2pa-content-credentials', 'exif-xmp-iptc'],
    relatedHref: { label: 'Try Metadata Remover', href: '/metadata-remover' },
  },
  {
    slug: 'utm-dynamic-macros',
    term: 'Dynamic Ad Macros (UTM)',
    category: 'Attribution',
    shortDefinition:
      'Dynamic ad macros are platform placeholders like `{{campaign.id}}` (Meta), `{keyword}` (Google Ads), or `__CAMPAIGN_ID__` (TikTok) substituted automatically when a user clicks an ad.',
    detailedExplanation:
      'Standard URL encoders sometimes mangle curly braces into `%7B%7Bcampaign.id%7D%7D`, breaking automatic macro substitution inside ad managers.',
    whyItMatters:
      'Broken macros leave literal placeholder text inside analytics reports, making it impossible to attribute revenue to the winning ad set.',
    how180HandlesIt:
      'The free 180 UTM Builder detects and preserves Meta, Google, and TikTok macros verbatim while enforcing lowercase normalization.',
    relatedTerms: ['fbclid-gclid-ttclid', 'revenue-per-visitor'],
    relatedHref: { label: 'Open Free UTM Builder', href: '/utm-builder' },
  },
  {
    slug: 'fbclid-gclid-ttclid',
    term: 'fbclid, gclid, and ttclid',
    category: 'Attribution',
    shortDefinition:
      '`fbclid` (Meta), `gclid` (Google Ads), and `ttclid` (TikTok) are unique click-ID query parameters appended to ad destination URLs to link downstream conversions to exact ad clicks.',
    detailedExplanation:
      'Each ad platform relies on its click ID inside cookies or server-side API payloads to reconcile ad spend against conversions across days.',
    whyItMatters:
      'If a redirect, link shortener, or form iframe drops click IDs, paid campaigns lose direct attribution and show artificially poor ROAS.',
    how180HandlesIt:
      '180 captures and forwards click IDs automatically through Smart Links, HTTP 200 reverse proxies, and `180 Forms` attribution payloads.',
    relatedTerms: ['fbc-and-fbp-parameters', 'utm-dynamic-macros'],
  },
  {
    slug: 'first-party-cname',
    term: 'First-Party CNAME Tracking',
    category: 'Server-Side Tracking',
    shortDefinition:
      'First-party CNAME tracking maps a subdomain you own (e.g., `track.yourbrand.com`) to your routing and tagging endpoint so cookies operate in a first-party context.',
    detailedExplanation:
      'Modern browsers restrict third-party cookies aggressively (Safari ITP limits client-side script cookies to 7 days or less). Using a verified subdomain under the advertiser’s root domain strengthens cookie longevity and brand consistency.',
    whyItMatters:
      'Longer cookie survival improves attribution on multi-day consideration journeys across high-ticket lead gen and D2C.',
    how180HandlesIt:
      'Pro Armor, Enterprise Sovereign, and Lifetime plans include 3 to 33 custom CNAME domains with automatic SSL provisioning.',
    relatedTerms: ['http-200-reverse-proxy', 'server-side-tagging'],
  },
  {
    slug: 'server-side-tagging',
    term: 'Server-Side Tracking / Tagging',
    category: 'Server-Side Tracking',
    shortDefinition:
      'Server-side tracking dispatches conversion events from a backend server directly to ad platforms (Meta CAPI, Google Enhanced Conversions) instead of relying solely on browser JavaScript.',
    detailedExplanation:
      'Browser pixels typically lose 10–30% of observable conversions to ad blockers, network drops, and privacy restrictions (actual loss varies by device and audience). Backend API sends deliver confirmed orders and leads reliably with cryptographic hashing.',
    whyItMatters:
      'Verified server events prevent lost attribution on backend checkouts, CRM-qualified leads, and ad-blocked desktop buyers.',
    how180HandlesIt:
      'Every Pro Armor+ Smart Link and connected 180 Form dispatches encrypted server events directly to Meta Graph API and Google endpoints.',
    relatedTerms: ['meta-capi-deduplication', 'event-match-quality'],
  },
  {
    slug: 'sha-256-pii-hashing',
    term: 'SHA-256 PII Normalization & Hashing',
    category: 'Privacy & Security',
    shortDefinition:
      'SHA-256 hashing converts normalized customer identifiers (lowercased email, digits-only phone with country code) into irreversible one-way digests before transmitting to Meta CAPI.',
    detailedExplanation:
      'Before hashing, platforms require strict normalization — trimming whitespace, lowercasing emails, stripping phone punctuation, and prepending country codes. Two different formatting rules produce completely unrelated hashes that fail to match.',
    whyItMatters:
      'Proper normalization protects raw PII in transit while enabling accurate server-side ad matching.',
    how180HandlesIt:
      '180 normalizes and hashes supported customer fields server-side prior to Meta Graph API dispatch while encrypting stored tokens with AES-256-GCM.',
    relatedTerms: ['event-match-quality', 'meta-capi-deduplication'],
  },
  {
    slug: 'webdriver-fingerprinting',
    term: 'Headless Browser & WebDriver Signals',
    category: 'Traffic Quality',
    shortDefinition:
      'WebDriver and hardware checks inspect browser traits (`navigator.webdriver`, WebGL GPU renderer, touch points, and IP-vs-browser timezone delta) to detect automated headless crawlers.',
    detailedExplanation:
      'Automated scrapers frequently mask their IP behind proxies, but headless Chromium/Playwright environments often expose software GPU renderers, missing touch profiles, or mismatched system timezones relative to their claimed IP country.',
    whyItMatters:
      'Combining ASN rules with client-side hardware forensics catches sophisticated scrapers that pass basic IP blocklists.',
    how180HandlesIt:
      '180 Traffic Director evaluates 25+ hardware and browser signals asynchronously to compute weighted 0–100 click risk scores.',
    relatedTerms: ['asn-screening', 'bloom-filter-screening'],
  },
];

export function getGlossaryTermBySlug(slug: string): GlossaryTerm | undefined {
  return GLOSSARY_TERMS.find((item) => item.slug === slug);
}
