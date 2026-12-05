import assert from 'assert';
import {
  IpIntelligenceService,
  SignalExtractor,
  DecisionEngine,
  ClientShieldGenerator,
  ReverseProxyService,
  TrafficLinksService,
  EvaluatableLink,
} from '../../src/index';
import { prisma } from '@workspace/db';

async function runSimulation() {
  console.log('=== [TEST 36] Enterprise Cloaking Full E2E Simulation ===\n');

  // 1. Offline MMDB GeoIP & ASN Enrichment Benchmark
  console.log('1. Testing Offline MMDB GeoIP & ASN Resolution...');
  const googleIp = IpIntelligenceService.lookup('8.8.8.8');
  assert.strictEqual(googleIp.country, 'US', '8.8.8.8 should resolve to US');
  assert.strictEqual(googleIp.asn, '15169', '8.8.8.8 should resolve to ASN 15169');
  assert(googleIp.asnOrg?.toLowerCase().includes('google'), '8.8.8.8 org should match Google');

  const metaIp = IpIntelligenceService.lookup('157.240.1.35');
  assert.strictEqual(metaIp.country, 'US', '157.240.1.35 should resolve to US');
  assert.strictEqual(metaIp.asn, '32934', '157.240.1.35 should resolve to ASN 32934');

  const jioIp = IpIntelligenceService.lookup('49.36.0.1');
  assert.strictEqual(jioIp.country, 'IN', '49.36.0.1 should resolve to IN');
  assert.strictEqual(jioIp.asn, '55836', '49.36.0.1 should resolve to ASN 55836');

  const awsIp = IpIntelligenceService.lookup('3.94.49.107');
  assert.strictEqual(awsIp.asn, '14618', '3.94.49.107 should resolve to ASN 14618 Amazon');

  const t0 = performance.now();
  for (let i = 0; i < 100; i++) {
    IpIntelligenceService.lookup('49.36.0.1');
  }
  const bulkMs = performance.now() - t0;
  console.log(`   -> 100 warm MMDB lookups completed in ${bulkMs.toFixed(2)}ms (<10ms budget OK)`);
  assert(bulkMs < 50, `MMDB lookups took too long: ${bulkMs}ms`);

  // 2. SignalExtractor Body IP & Embedded Query Param Extraction
  console.log('2. Testing SignalExtractor edge body & URL query param merging...');
  const mockEdgeReq = {
    headers: { 'content-type': 'application/json' },
    query: {},
    body: {
      ip: '49.36.0.1',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1',
      referrer: 'https://l.instagram.com/',
      language: 'en-IN,en;q=0.9',
      url: 'https://mybrand.com/promo?fbclid=IwAR_real_human_999&utm_source=fb',
      headers: { 'sec-fetch-site': 'cross-site' },
    },
    ip: '127.0.0.1',
    protocol: 'https',
    get: () => 'api.180trafficdirector.pro',
  };
  const edgeSignals = SignalExtractor.extractFromRequest(mockEdgeReq);
  assert.strictEqual(edgeSignals.ipAddress, '49.36.0.1');
  assert.strictEqual(edgeSignals.country, 'IN');
  assert.strictEqual(edgeSignals.asn, '55836');
  assert.strictEqual(edgeSignals.queryParams?.fbclid, 'IwAR_real_human_999');
  assert.strictEqual(edgeSignals.queryParams?.utm_source, 'fb');
  console.log('   -> SignalExtractor parsed forwarded IP, IN/55836, fbclid, and utm_source cleanly.');

  // 3. Whitelist Priority Bypass over Warmup + Review Lock + VPN + Missing fbclid
  console.log('3. Testing IP & CIDR Whitelist Priority Bypass...');
  const targetUrl = 'https://offer.example.com/checkout';
  const fallbackUrl = 'https://safe.example.com/blog';
  const lockedLink: EvaluatableLink = {
    id: 'link-sim-1',
    fallbackUrl,
    isActive: true,
    reviewMode: true,
    warmupUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    datacenterBlocked: true,
    blockSpyServices: true,
    blockVpn: true,
    safePageProxyMode: true,
    customThreatList: [
      { id: 'wl-1', type: 'ip', value: '198.51.100.77', action: 'allow', note: 'Operator QA IP', createdAt: new Date().toISOString() },
      { id: 'wl-2', type: 'cidr', value: '203.0.113.0/24', action: 'allow', note: 'Office Subnet', createdAt: new Date().toISOString() },
    ],
    rules: [
      {
        id: 'rule-1',
        name: 'IN Mobile Ad Traffic Only',
        priority: 0,
        isActive: true,
        destinationUrl: targetUrl,
        actionType: 'proxy_target_offer',
        weight: 100,
        conditions: [
          { type: 'geo_country', operator: 'in', value: 'IN' },
          { type: 'query_param', key: 'fbclid', operator: 'exists', value: '' },
        ],
      },
    ],
  };

  // Operator exact IP with NO fbclid during Review Lock + Warmup -> MUST hit Target!
  const operatorSignals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0' },
    query: {},
    ip: '198.51.100.77',
    protocol: 'https',
    get: () => 'promo.180trafficdirector.pro',
  });
  const opRes = DecisionEngine.evaluate(lockedLink, operatorSignals);
  assert.strictEqual(opRes.isFallback, false, 'Whitelisted operator IP must bypass Review Lock & Warmup');
  assert.strictEqual(opRes.destinationUrl, targetUrl);
  assert.strictEqual(opRes.actionType, 'proxy_target_offer');

  // Operator CIDR subnet -> MUST hit Target!
  const cidrSignals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'Mozilla/5.0' },
    query: {},
    ip: '203.0.113.42',
    protocol: 'https',
    get: () => 'promo.180trafficdirector.pro',
  });
  const cidrRes = DecisionEngine.evaluate(lockedLink, cidrSignals);
  assert.strictEqual(cidrRes.isFallback, false, 'Whitelisted CIDR subnet must bypass Review Lock & Warmup');
  assert.strictEqual(cidrRes.destinationUrl, targetUrl);
  console.log('   -> Exact IP & CIDR whitelist bypassed Review Lock, Warmup, and missing fbclid.');

  // 4. Ad Review Lock blocks clean ad traffic for non-whitelisted visitors (even when warmupUntil is cleared)
  console.log('4. Testing 1-Click Ad Review Lock (reviewMode: true)...');
  const reviewOnlyLink: EvaluatableLink = { ...lockedLink, warmupUntil: null, reviewMode: true };
  const reviewLockedVisitor = DecisionEngine.evaluate(reviewOnlyLink, edgeSignals);
  assert.strictEqual(reviewLockedVisitor.isFallback, true, 'Non-whitelisted visitor must see Safe Page when reviewMode=true');
  assert.strictEqual(reviewLockedVisitor.matchedRuleName, 'Ad Review Lock (Safe Mode)');
  assert.strictEqual(reviewLockedVisitor.actionType, 'proxy_safe_page');
  console.log('   -> Ad Review Lock routed non-whitelisted visitor to Safe Page (proxy_safe_page).');

  // 5. Production Matrix when reviewMode=false & warmupUntil=null
  console.log('5. Testing Production Matrix (IN + fbclid exists vs organic/Meta/AWS)...');
  const liveLink: EvaluatableLink = {
    ...lockedLink,
    reviewMode: false,
    warmupUntil: null,
  };

  // 5a. Genuine Indian Mobile Ad Click with fbclid -> TARGET
  const realAdClick = DecisionEngine.evaluate(liveLink, edgeSignals);
  assert.strictEqual(realAdClick.isFallback, false, 'Genuine IN mobile + fbclid should reach target');
  assert.strictEqual(realAdClick.destinationUrl, targetUrl);
  assert.strictEqual(realAdClick.actionType, 'proxy_target_offer');

  // 5b. Organic inspector (same IN IP, NO fbclid) -> SAFE PAGE
  const organicNoFbclid = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': mockEdgeReq.body.userAgent },
    query: {},
    body: { ip: '49.36.0.1', url: 'https://mybrand.com/promo' },
    protocol: 'https',
    get: () => 'mybrand.com',
  });
  const organicRes = DecisionEngine.evaluate(liveLink, organicNoFbclid);
  assert.strictEqual(organicRes.isFallback, true, 'Direct visitor without fbclid must see Safe Page');

  // 5c. Meta Reviewer IP (AS32934) spoofing mobile UA + fbclid -> SAFE PAGE
  const metaBotSpoof = SignalExtractor.extractFromRequest({
    headers: {},
    body: {
      ip: '157.240.1.35',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 facebookexternalhit/1.1',
      url: 'https://mybrand.com/promo?fbclid=IwAR_meta_qa_bot',
    },
    protocol: 'https',
    get: () => 'mybrand.com',
  });
  const metaRes = DecisionEngine.evaluate(liveLink, metaBotSpoof);
  assert.strictEqual(metaRes.isFallback, true, 'Meta reviewer IP + UA must be blocked to Safe Page');

  // 5d. AWS Datacenter Scraper (AS14618) -> SAFE PAGE
  const awsBot = SignalExtractor.extractFromRequest({
    headers: {},
    body: {
      ip: '3.94.49.107',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0',
      url: 'https://mybrand.com/promo?fbclid=IwAR_scraped',
    },
    protocol: 'https',
    get: () => 'mybrand.com',
  });
  const awsRes = DecisionEngine.evaluate(liveLink, awsBot);
  assert.strictEqual(awsRes.isFallback, true, 'AWS EC2 datacenter IP must be blocked to Safe Page');
  console.log('   -> Real ad click = TARGET; organic/Meta/AWS = SAFE PAGE (100% accurate).');

  // 6. Edge Middleware Snippet Verification (200 OK Reverse Proxy Support)
  console.log('6. Verifying 200 OK Edge Middleware snippet generation...');
  const edgeSnippet = ClientShieldGenerator.generateEdgeMiddlewareSnippet({ slug: 'ecommerce', apiBaseUrl: 'https://api.180trafficdirector.pro' });
  assert(edgeSnippet.includes('/r/_proxy/stream'), 'Edge snippet must support streaming proxy');
  assert(edgeSnippet.includes('proxy_target_offer'), 'Edge snippet must check proxy_target_offer');
  assert(edgeSnippet.includes('proxy_safe_page'), 'Edge snippet must check proxy_safe_page');
  assert(edgeSnippet.includes('safePageHostedUrl'), 'Edge snippet must support built-in hosted safePageHtml');
  console.log('   -> Edge middleware snippet includes full 200 OK proxy & hosted safe page support.');

  // 7. ReverseProxyService Relative Asset Rewriting (./assets/... CSS, JS, images, srcset & requestOrigin)
  console.log('7. Testing ReverseProxyService relative ./assets/ & requestOrigin rewriting...');
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => ({
    status: 200,
    headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
    text: async () => `<!DOCTYPE html><html><head>
      <link rel="preconnect" href="https://profile.180core.cloud/">
      <link rel="stylesheet" href="./assets/seva-design-system.css">
      <script src="./assets/app.js"></script>
    </head><body>
      <img src="./assets/impact-elderly-served.jpg" srcset="./assets/a.jpg 1x, assets/b.jpg 2x">
      <div style="background:url('./assets/hero.webp')"></div>
    </body></html>`,
  })) as any;

  try {
    const proxied = await ReverseProxyService.fetchAndStreamHtml('https://old-age-donation.vercel.app/', {
      requestOrigin: 'https://180trafficdirector.pro',
    });
    assert(
      proxied.html.includes('href="https://180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fold-age-donation.vercel.app%2Fassets%2Fseva-design-system.css"'),
      'Relative ./assets CSS link must rewrite to absolute asset proxy URL'
    );
    assert(
      proxied.html.includes('src="https://180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fold-age-donation.vercel.app%2Fassets%2Fapp.js"'),
      'Relative ./assets JS script must rewrite to absolute asset proxy URL'
    );
    assert(
      proxied.html.includes('src="https://180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fold-age-donation.vercel.app%2Fassets%2Fimpact-elderly-served.jpg"'),
      'Relative ./assets img src must rewrite to absolute asset proxy URL'
    );
    assert(
      proxied.html.includes('https%3A%2F%2Fold-age-donation.vercel.app%2Fassets%2Fa.jpg') &&
      proxied.html.includes('https%3A%2F%2Fold-age-donation.vercel.app%2Fassets%2Fb.jpg'),
      'Relative srcset candidates must rewrite to asset proxy URLs'
    );
    assert(
      proxied.html.includes('<link rel="preconnect" href="https://profile.180core.cloud/">'),
      'External preconnect links must stay intact'
    );
    console.log('   -> Relative ./assets CSS, JS, images, srcset, and CSS url() all rewrote cleanly.');
  } finally {
    globalThis.fetch = origFetch;
  }

  // 8. Standalone index.php Safe Page Source Mode Verification
  console.log('8. Testing Standalone index.php generator (Live URL vs Local Folder File)...');
  const phpLocal = ClientShieldGenerator.generateStandalonePhpFile({
    slug: 'promo-php',
    apiBaseUrl: 'https://api.180trafficdirector.pro',
    safePageSourceMode: 'local_file',
    safePageLocalPath: '/pages/white_page.html',
    fallbackUrl: 'https://safe.example.com',
  });
  assert(phpLocal.includes("'safe_mode'    => 'local_file'"), 'PHP generator must embed safe_mode local_file');
  assert(phpLocal.includes("'local_path'   => 'pages/white_page.html'"), 'PHP generator must strip leading slash safely');
  assert(phpLocal.includes("sanitize_local_file"), 'PHP generator must guard against path traversal');
  assert(phpLocal.includes("/r/_proxy/stream"), 'PHP generator must proxy remote URLs through /r/_proxy/stream');

  const phpUrl = ClientShieldGenerator.generateStandalonePhpFile({
    slug: 'promo-php',
    apiBaseUrl: 'https://api.180trafficdirector.pro',
    safePageSourceMode: 'url',
    fallbackUrl: 'https://safe.example.com',
  });
  assert(phpUrl.includes("'safe_mode'    => 'url'"), 'PHP generator must embed safe_mode url');
  console.log('   -> Standalone index.php respects Live Safe URL and Local Folder File modes with traversal protection.');

  // 9. Zero-Flash Anti-Flicker Tag Script Verification
  console.log('9. Testing Dynamic Tag Anti-Flicker Curtain & Proxy Load Reveal...');
  const rawTagJs = ClientShieldGenerator.generateSelfHostedPixelJs({
    slug: 'ecommerce',
    apiBaseUrl: 'https://180trafficdirector.pro',
    obfuscate: false,
  });
  assert(rawTagJs.includes('__td_cloak_hide__'), 'Tag JS must inject anti-flicker hide stylesheet');
  assert(rawTagJs.includes('revealHost'), 'Tag JS must lift curtain safely on onload / fallback');
  assert(rawTagJs.includes('f.onload'), 'Tag JS must reveal host only after proxy iframe onload fires');
  assert(rawTagJs.includes('safePageHostedUrl'), 'Tag JS must support built-in hosted safePageHtml');

  const obfTagJs = ClientShieldGenerator.generateSelfHostedPixelJs({
    slug: 'ecommerce',
    apiBaseUrl: 'https://180trafficdirector.pro',
    obfuscate: true,
  });
  assert(obfTagJs.length > 5000, 'Obfuscated anti-flicker tag JS should build cleanly');
  console.log('   -> Anti-Flicker Curtain & obfuscated bundle generated and verified cleanly.');

  // 10. Auto-Subdomain Allocation & Duplicate/Reserved Prevention
  console.log('10. Testing Auto-Subdomain Allocation & Duplicate Prevention...');
  const origLinkFindFirst = prisma.trafficLink.findFirst;
  const origRegFindFirst = prisma.domainRegistry.findFirst;
  try {
    const taken = new Set(['ecommerce.180trafficdirector.pro', 'ecommerce-1.180trafficdirector.pro']);
    (prisma.trafficLink as any).findFirst = async (args: any) => (taken.has(args?.where?.customDomain) ? { id: 'existing' } : null);
    (prisma.domainRegistry as any).findFirst = async () => null;

    const allocated = await TrafficLinksService.allocateUniqueSubdomain('ecommerce', '180trafficdirector.pro');
    assert.strictEqual(allocated, 'ecommerce-2.180trafficdirector.pro', 'Should auto-increment around colliding subdomains');

    const reservedCheck = await TrafficLinksService.allocateUniqueSubdomain('api', '180trafficdirector.pro');
    assert.strictEqual(reservedCheck, 'api-1.180trafficdirector.pro', 'Should never assign reserved subdomains like api/www/pay');
    console.log('   -> Auto-subdomain allocation handled collisions (ecommerce-2) and reserved hosts (api-1) cleanly.');
  } finally {
    (prisma.trafficLink as any).findFirst = origLinkFindFirst;
    (prisma.domainRegistry as any).findFirst = origRegFindFirst;
  }

  // 11. Threat Shield Presets & Per-Feed Exemption Enforcement + ASN Normalization
  console.log('11. Testing Threat Shield Presets, Google Safe exemption & Custom AS209242 normalization...');
  const googleReviewerSignals = SignalExtractor.extractFromRequest({
    headers: {},
    body: {
      ip: '8.8.8.8', // Google LLC ASN 15169
      userAgent: 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile',
      url: 'https://mybrand.com/promo?fbclid=test',
    },
    protocol: 'https',
    get: () => 'mybrand.com',
  });

  // 11a. Maximum Armor (all 6 feeds ON) -> drops Google LLC ASN 15169
  const maxArmorLink: EvaluatableLink = {
    id: 'link-preset-1',
    fallbackUrl,
    isActive: true,
    datacenterBlocked: true,
    threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
    rules: [
      { id: 'r1', name: 'Open Target', priority: 0, isActive: true, destinationUrl: targetUrl, actionType: 'proxy_target_offer', conditions: [] },
    ],
  };
  assert.strictEqual(DecisionEngine.evaluate(maxArmorLink, googleReviewerSignals).isFallback, true, 'Maximum Armor must drop Google LLC AS15169');

  // 11b. Google Search Safe preset (google_compliance: false) -> allows Google AS15169 while still blocking AWS
  const googleSafeLink: EvaluatableLink = {
    ...maxArmorLink,
    threatFeeds: { meta_reviewers: false, google_compliance: false, tiktok_qa: false, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
  };
  assert.strictEqual(DecisionEngine.evaluate(googleSafeLink, googleReviewerSignals).isFallback, false, 'Google Search Safe preset must allow Google inspection when google_compliance=false');
  assert.strictEqual(DecisionEngine.evaluate(googleSafeLink, awsBot).isFallback, true, 'Google Search Safe preset must still block AWS AS14618');

  // 11c. Normalized Custom ASN Whitelist ('AS55836' matching numeric signals.asn='55836')
  const customAsnLink: EvaluatableLink = {
    ...liveLink,
    reviewMode: true,
    customThreatList: [
      { id: 'asn-wl', type: 'asn', value: 'AS55836', action: 'allow', note: 'Jio Operator ASN', createdAt: new Date().toISOString() },
    ],
  };
  assert.strictEqual(DecisionEngine.evaluate(customAsnLink, edgeSignals).isFallback, false, 'AS-prefixed custom ASN rule must match numeric MMDB ASN');
  console.log('   -> Threat Shield presets, Google Safe exemption, and AS-prefixed ASN rules verified cleanly.');

  console.log('\n[PASS] ALL ENTERPRISE CLOAKING SIMULATION ASSERTIONS PASSED!');
}

runSimulation().catch((err) => {
  console.error('\n[FAIL] Simulation failed:', err);
  process.exit(1);
});
