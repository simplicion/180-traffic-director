import vm from 'vm';
import assert from 'assert';
import { ClientShieldGenerator } from '../../src/evaluator/client-shield-generator';
import { IpIntelligenceService } from '../../src/services/ip-intelligence.service';
import { PixelManagerService } from '../../src/services/pixel.service';

async function runSuite37() {
  console.log('--- Running Test Suite 37: Pixel Manager Audit Fixes, VM Execution & CAPI EMQ E2E ---');
  let passed = 0;
  let failed = 0;

  function check(name: string, cond: boolean, detail?: string) {
    if (cond) {
      console.log(`  [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${name}${detail ? ` (${detail})` : ''}`);
      failed++;
    }
  }

  // 1. Generate script with Meta + Google + Auto-Intent Events
  const scriptJs = ClientShieldGenerator.generateUniversalPixelTag({
    slug: 'ecommerce',
    apiBaseUrl: 'https://api.180trafficdirector.pro',
    activePlatform: 'both',
    masterPixelId: '1772842000633783',
    backupPixelIds: ['9988776655443322'],
    enableCapi: true,
    googleConversionId: 'AW-123456789',
    googleConversionLabels: {
      Lead: 'AW-123456789/LEAD',
      Purchase: 'AW-123456789/PURCHASE',
    },
    enableGoogleEnhancedConversions: true,
    enableGoogleConsentMode: true,
    fireOnBots: false,
    trackPageViews: true,
    trackOutbound: true,
    events: [
      { eventName: 'ViewContent', triggerType: 'auto_intent', isEnabled: true },
      { eventName: 'InitiateCheckout', triggerType: 'auto_intent', isEnabled: true },
      { eventName: 'Lead', triggerType: 'auto_intent', isEnabled: true },
      { eventName: 'Purchase', triggerType: 'auto_intent', urlPattern: 'thankyou', eventValueKey: 'amount', currency: 'INR', isEnabled: true },
    ],
  });

  // Assert generated JS parses cleanly with zero syntax errors
  let compiled = false;
  try {
    new vm.Script(scriptJs);
    compiled = true;
  } catch (err: any) {
    check('Generated JS compiles cleanly in V8', false, err?.message);
  }
  check('Generated JS compiles cleanly in V8', compiled);

  // Assert no duplicate fbq('track', ...) call exists alongside fbq('trackSingle', ...)
  check(
    'Removed duplicate fbq("track", ...) dispatch loop',
    !scriptJs.includes("w.fbq('track', eventName") && scriptJs.includes("w.fbq('trackSingle', _pixels[pi], eventName")
  );
  check(
    'Beacon posts text/plain JSON to /pixel/event without a JSON preflight',
    scriptJs.includes("new Blob([bodyStr], { type: 'text/plain;charset=UTF-8' })") && scriptJs.includes("_bUrl + '/pixel/event'")
  );
  check(
    'Includes idempotency guard & _td_uid external_id persistence',
    scriptJs.includes('__td_px_') && scriptJs.includes("getCookie('_td_uid')")
  );

  // 2. Execute generated JS inside a simulated browser VM (Checkout -> Thank You)
  const fbqCalls: any[][] = [];
  const beaconCalls: Array<{ url: string; type: string; payload: any }> = [];
  const sessionStore = new Map<string, string>();
  const docListeners: Record<string, Function[]> = {};
  const winListeners: Record<string, Function[]> = {};
  let cookieJar = '';

  class FakeBlob {
    public parts: any[];
    public type: string;
    constructor(parts: any[], opts?: { type?: string }) {
      this.parts = parts;
      this.type = opts?.type || '';
    }
  }

  const sandbox: any = {
    Date,
    Math,
    JSON,
    RegExp,
    String,
    parseFloat,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 0,
    Blob: FakeBlob,
    console,
    navigator: {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
      webdriver: false,
      maxTouchPoints: 0,
      sendBeacon: (url: string, body: any) => {
        const raw = body instanceof FakeBlob ? body.parts[0] : body;
        beaconCalls.push({
          url,
          type: body instanceof FakeBlob ? body.type : 'text/plain',
          payload: JSON.parse(raw),
        });
        return true;
      },
    },
    sessionStorage: {
      getItem: (k: string) => sessionStore.get(k) ?? null,
      setItem: (k: string, v: string) => sessionStore.set(k, String(v)),
    },
    history: {
      pushState: () => {},
    },
    location: {
      hostname: 'extra-works.vercel.app',
      href: 'https://extra-works.vercel.app/checkout',
      pathname: '/checkout',
      search: '?fbclid=fbTestClick99',
    },
    addEventListener: (ev: string, fn: Function) => {
      winListeners[ev] = winListeners[ev] || [];
      winListeners[ev].push(fn);
    },
    fbq: Object.assign(
      (...args: any[]) => {
        fbqCalls.push(args);
      },
      { callMethod: null as any, queue: [] as any[], loaded: true, version: '2.0', push: () => {} }
    ),
    dataLayer: [],
    gtag: () => {},
  };

  sandbox.window = sandbox;
  sandbox.document = {
    title: 'Checkout - Happy Mitra',
    get cookie() {
      return cookieJar;
    },
    set cookie(v: string) {
      const pair = v.split(';')[0];
      const [name] = pair.split('=');
      const filtered = cookieJar
        .split('; ')
        .filter((c) => c && !c.startsWith(`${name}=`));
      filtered.push(pair);
      cookieJar = filtered.join('; ');
    },
    createElement: (tag: string) => ({
      tagName: tag.toUpperCase(),
      getContext: () => null,
    }),
    getElementsByTagName: () => [{ parentNode: { insertBefore: () => {} } }],
    addEventListener: (ev: string, fn: Function) => {
      docListeners[ev] = docListeners[ev] || [];
      docListeners[ev].push(fn);
    },
    body: { scrollHeight: 1000 },
    documentElement: { scrollHeight: 1000 },
  };

  vm.runInNewContext(scriptJs, sandbox);

  // Verify initial PageView + InitiateCheckout (/checkout auto_intent) fired via trackSingle (2 pixels total = 4 trackSingle calls, ZERO 'track' calls)
  const trackCalls = fbqCalls.filter((c) => c[0] === 'track');
  const pvTrackSingleCalls = fbqCalls.filter((c) => c[0] === 'trackSingle' && c[2] === 'PageView');
  const icTrackSingleCalls = fbqCalls.filter((c) => c[0] === 'trackSingle' && c[2] === 'InitiateCheckout');

  check('Zero redundant fbq("track", ...) calls on browser pixel', trackCalls.length === 0);
  check('PageView fires exactly once per pixel via trackSingle (2 pixels = 2)', pvTrackSingleCalls.length === 2, `got ${pvTrackSingleCalls.length}`);
  check('InitiateCheckout auto_intent fires on /checkout once per pixel', icTrackSingleCalls.length === 2, `got ${icTrackSingleCalls.length}`);

  // Run script a second time on same window -> idempotency guard must block re-init!
  const beforeSecondInject = beaconCalls.length;
  vm.runInNewContext(scriptJs, sandbox);
  check('Idempotency guard prevents duplicate firing if script injected twice', beaconCalls.length === beforeSecondInject);

  // Simulate form submission carrying PII
  const submitHandlers = docListeners['submit'] || [];
  for (const fn of submitHandlers) {
    fn({
      target: {
        nodeName: 'FORM',
        id: 'checkout-form',
        action: '/pay',
        querySelectorAll: () => [
          { name: 'email', type: 'email', value: 'donor@example.com', getAttribute: () => '' },
          { name: 'phone', type: 'tel', value: '+91 9876543210', getAttribute: () => '' },
          { name: 'name', type: 'text', value: 'Aarav Sharma', getAttribute: () => '' },
          { name: 'state', type: 'text', value: 'California', getAttribute: () => '' },
          { name: 'gender', type: 'text', value: 'female', getAttribute: () => '' },
          { name: 'dob', type: 'date', value: '1987-04-23', getAttribute: () => '' },
          { name: 'subscription_id', type: 'text', value: 'sub_501', getAttribute: () => '' },
        ],
      },
    });
  }

  // Navigate to Thank-You via pushState and verify cached PII persists into Purchase event + Blob JSON
  sandbox.location.href = 'https://extra-works.vercel.app/thankyou.html?amount=501&txnid=TXN_501&currency=INR';
  sandbox.location.pathname = '/thankyou.html';
  sandbox.location.search = '?amount=501&txnid=TXN_501&currency=INR';
  sandbox.history.pushState({}, '', '/thankyou.html?amount=501&txnid=TXN_501&currency=INR');

  const purchaseBeacon = beaconCalls.find((b) => b.payload.eventName === 'Purchase');
  check('Beacon delivered JSON Blob with text/plain Content-Type', beaconCalls.every((b) => b.type === 'text/plain;charset=UTF-8'));
  check('Thank-You Purchase event captured amount=501 & txnid=TXN_501', Boolean(purchaseBeacon && purchaseBeacon.payload.customData?.value === 501 && purchaseBeacon.payload.customData?.order_id === 'TXN_501'));
  check(
    'Purchase browser and server events can share a stable order-based event ID',
    purchaseBeacon?.payload.eventId === 'td_ecommerce_purchase_TXN_501'
  );
  check('Purchase event retained cached checkout PII (email & phone) + externalId', Boolean(
    purchaseBeacon?.payload.userData?.email === 'donor@example.com' &&
    purchaseBeacon?.payload.userData?.phone === '+91 9876543210' &&
    purchaseBeacon?.payload.userData?.state === 'California' &&
    purchaseBeacon?.payload.userData?.gender === 'female' &&
    purchaseBeacon?.payload.userData?.dob === '1987-04-23' &&
    purchaseBeacon?.payload.userData?.subscriptionId === 'sub_501' &&
    String(purchaseBeacon?.payload.userData?.externalId || '').startsWith('td_')
  ));

  // Fire popstate on exact same thankyou URL -> Purchase must NOT double-fire
  const purchaseCountBeforePop = beaconCalls.filter((b) => b.payload.eventName === 'Purchase').length;
  for (const fn of winListeners['popstate'] || []) {
    fn();
  }
  const purchaseCountAfterPop = beaconCalls.filter((b) => b.payload.eventName === 'Purchase').length;
  check('Purchase does not double-fire on repeat SPA navigation on same path', purchaseCountBeforePop === 1 && purchaseCountAfterPop === 1);

  // 3. Offline Geo Enrichment & SHA-256 PII Normalization checks
  const geo = IpIntelligenceService.lookup('8.8.8.8');
  check('Offline MMDB resolves country code synchronously for CAPI enrichment', geo.country === 'US', `got ${geo.country}`);

  const normalized = PixelManagerService.normalizeUserData({
    email: 'Donor@Example.com ',
    country: geo.country,
    externalId: 'td_test_uid_123',
  });
  check(
    'Normalizes email, geo country, and external_id to SHA-256 arrays for Meta EMQ',
    Boolean(normalized.em?.[0]?.length === 64 && normalized.country?.[0]?.length === 64 && normalized.external_id?.[0]?.length === 64)
  );

  // Validate summary
  console.log(`\n========================================================================`);
  console.log(`  SUITE 37 COMPLETE: ${passed}/${passed + failed} TESTS PASSED`);
  console.log(`========================================================================`);
  if (failed > 0) process.exit(1);
}

runSuite37().catch((err) => {
  console.error('Suite 37 fatal error:', err);
  process.exit(1);
});
