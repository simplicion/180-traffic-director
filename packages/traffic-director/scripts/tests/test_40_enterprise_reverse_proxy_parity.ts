import vm from 'vm';
import { ReverseProxyService } from '../../src/services/proxy.service';
import { PublicRoutingController } from '../../../../apps/backend/src/controllers/public-routing.controller';

let total = 0;
let passed = 0;

function assert(cond: boolean, msg: string) {
  total++;
  if (!cond) {
    console.error(`  ❌ [FAIL] ${msg}`);
    throw new Error(`Assertion failed: ${msg}`);
  }
  passed++;
  console.log(`  ✅ [PASS] ${msg}`);
}

async function runProxyParitySimulation() {
  console.log('\n========================================================================');
  console.log('🧪 Test 40: Enterprise Full-App Reverse Proxy Parity Simulation');
  console.log('========================================================================\n');

  const originalFetch = globalThis.fetch;
  const useLiveUpstream = process.env.TEST_ALLOW_LIVE_UPSTREAM === 'true';
  if (!useLiveUpstream) {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const targetUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (targetUrl.startsWith('https://extra-works.vercel.app/api/create-order') && String(init?.method || 'GET').toUpperCase() === 'POST') {
        const hdrs = (init?.headers as Record<string, string>) || {};
        const forwardedCookie = hdrs.cookie || hdrs.Cookie || '';
        if (forwardedCookie.includes('__td_route')) {
          throw new Error('Internal __td_route cookie leaked to upstream');
        }
        return new Response(JSON.stringify({ success: true, sessionId: `sess_mock_${Date.now()}` }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (targetUrl.startsWith('https://extra-works.vercel.app')) {
        return new Response(
          '<!doctype html><html><head><title>Store</title></head><body><h1>4 E-Book Combo</h1><script src="/app.js"></script></body></html>',
          { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
        );
      }
      throw new Error(`Unexpected offline fetch target: ${targetUrl}`);
    }) as typeof globalThis.fetch;
  }

  try {

  // 1. Cookie filtering & Set-Cookie Domain stripping
  console.log('1️⃣ Testing Cookie Forwarding Filter & Set-Cookie Rewriting...');
  const filtered = ReverseProxyService.filterForwardCookies('__td_route=abc.sig; app_sid=user123; __td_sticky_1=foo; cart_id=c99');
  assert(filtered === 'app_sid=user123; cart_id=c99', `Internal __td_* cookies stripped (got: ${filtered})`);
  assert(ReverseProxyService.filterForwardCookies('__td_route=only') === undefined, 'Returns undefined when only internal cookies exist');

  const mockHeaders = new Headers();
  mockHeaders.append('set-cookie', 'session_id=xyz; Domain=upstream.example.com; Path=/; HttpOnly; Secure; SameSite=Lax');
  const rewrittenHttps = ReverseProxyService.extractAndRewriteSetCookies(mockHeaders, true);
  assert(rewrittenHttps.length === 1 && !/Domain=/i.test(rewrittenHttps[0]) && /Secure/i.test(rewrittenHttps[0]), 'HTTPS Set-Cookie strips Domain= and preserves Secure');
  const rewrittenHttp = ReverseProxyService.extractAndRewriteSetCookies(mockHeaders, false);
  assert(rewrittenHttp.length === 1 && !/Domain=/i.test(rewrittenHttp[0]) && !/Secure/i.test(rewrittenHttp[0]), 'HTTP Set-Cookie strips Domain= and Secure');

  // 2. Fetch live HTML and verify __td_compat__ JS syntax + runtime interceptors in VM sandbox
  console.log('\n2️⃣ Testing __td_compat__ Syntax & Runtime Interceptors in Browser VM Sandbox...');
  const htmlRes = await ReverseProxyService.fetchAndStreamHtml('https://extra-works.vercel.app/?fbclid=test', {
    requestOrigin: 'https://ecommerce.180trafficdirector.pro'
  });
  assert(htmlRes.statusCode === 200, `fetchAndStreamHtml returned 200 (got: ${htmlRes.statusCode})`);

  const compatMatch = htmlRes.html.match(/<script id="__td_compat__">([\s\S]*?)<\/script>/);
  assert(Boolean(compatMatch && compatMatch[1]), 'Injected <script id="__td_compat__"> is present');

  const compatCode = compatMatch![1];
  new vm.Script(compatCode, { filename: 'compat.js' });
  assert(true, '__td_compat__ compiles with zero JavaScript syntax errors');

  const fetchCalls: string[] = [];
  const beaconCalls: string[] = [];
  const openCalls: string[] = [];
  const xhrCalls: string[] = [];

  function MockXHR(this: any) {}
  MockXHR.prototype.open = function (_method: string, url: string) {
    xhrCalls.push(url);
  };

  function MockAudio(this: any, src: string) {
    this.src = src;
  }

  const sandbox: any = {
    URL,
    Request: class MockRequest {
      url: string;
      constructor(u: string) { this.url = u; }
    },
    window: null as any,
    document: {
      title: 'Test',
      querySelectorAll: () => [],
    },
    navigator: {
      sendBeacon: (url: string) => {
        beaconCalls.push(url);
        return true;
      },
    },
    location: {
      protocol: 'https:',
      origin: 'https://ecommerce.180trafficdirector.pro',
      pathname: '/',
      search: '?fbclid=test',
      hash: '',
    },
    history: {
      state: {},
      replaceState: () => {},
    },
    fetch: (resource: any) => {
      const u = typeof resource === 'string' ? resource : resource?.url;
      fetchCalls.push(u);
      return Promise.resolve({ ok: true });
    },
    XMLHttpRequest: MockXHR,
    Audio: MockAudio,
    EventSource: function (url: string) {
      return { url };
    },
    open: (url: string) => {
      openCalls.push(url);
    },
    addEventListener: () => {},
    HTMLAudioElement: function () {},
    HTMLVideoElement: function () {},
    HTMLSourceElement: function () {},
    HTMLMediaElement: function () {},
    HTMLImageElement: function () {},
    HTMLScriptElement: function () {},
    HTMLLinkElement: function () {},
    Element: function () {},
  };
  sandbox.window = sandbox;

  vm.runInNewContext(compatCode, sandbox);

  // Simulate relative backend API fetch
  await sandbox.fetch('/api/create-order', { method: 'POST' });
  assert(
    fetchCalls[0] === 'https://ecommerce.180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fextra-works.vercel.app%2Fapi%2Fcreate-order',
    `Relative fetch('/api/create-order') proxied cleanly (got: ${fetchCalls[0]})`
  );

  // Simulate payment gateway direct fetch (must NOT be proxied)
  await sandbox.fetch('https://pay.vaishora.com/api/checkout/session');
  assert(
    fetchCalls[1] === 'https://pay.vaishora.com/api/checkout/session',
    `180 Pay gateway fetch bypassed proxy (got: ${fetchCalls[1]})`
  );

  // Simulate Meta pixel direct fetch (must NOT be proxied)
  await sandbox.fetch('https://www.facebook.com/tr?id=123');
  assert(
    fetchCalls[2] === 'https://www.facebook.com/tr?id=123',
    `Meta pixel bypassed proxy (got: ${fetchCalls[2]})`
  );

  // Simulate XHR
  const xhr = new sandbox.XMLHttpRequest();
  xhr.open('POST', '/api/verify-payment', true);
  assert(
    xhrCalls[0] === 'https://ecommerce.180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fextra-works.vercel.app%2Fapi%2Fverify-payment',
    `Relative XHR('/api/verify-payment') proxied cleanly (got: ${xhrCalls[0]})`
  );

  // Simulate sendBeacon
  sandbox.navigator.sendBeacon('/api/telemetry', 'ok');
  assert(
    beaconCalls[0] === 'https://ecommerce.180trafficdirector.pro/r/_proxy/asset?url=https%3A%2F%2Fextra-works.vercel.app%2Fapi%2Ftelemetry',
    `navigator.sendBeacon('/api/telemetry') proxied cleanly (got: ${beaconCalls[0]})`
  );

  // Simulate window.open
  sandbox.open('https://extra-works.vercel.app/invoice.pdf');
  sandbox.open('https://pay.vaishora.com/checkout/123');
  assert(
    openCalls[0] === 'https://ecommerce.180trafficdirector.pro/invoice.pdf',
    `window.open same-origin rewritten to cloaked origin (got: ${openCalls[0]})`
  );
  assert(
    openCalls[1] === 'https://pay.vaishora.com/checkout/123',
    `window.open payment gateway left untouched (got: ${openCalls[1]})`
  );

  // 3. Real upstream POST /api/create-order via ReverseProxyService.fetchAndStreamAsset
  console.log('\n3️⃣ Testing Real Upstream POST /api/create-order via ReverseProxyService...');
  const assetRes = await ReverseProxyService.fetchAndStreamAsset('https://extra-works.vercel.app/api/create-order', {
    method: 'POST',
    bypassCache: true,
    body: JSON.stringify({ amount: 149, currency: 'INR', title: '4 E-Book Combo' }),
    customHeaders: {
      'content-type': 'application/json',
      'cookie': '__td_route=internal_should_strip; user_pref=hi'
    }
  });
  assert(assetRes.statusCode === 200, `Upstream POST returned 200 (got: ${assetRes.statusCode})`);
  const parsedOrder = JSON.parse(assetRes.body.toString('utf8'));
  assert(Boolean(parsedOrder.success && parsedOrder.sessionId), `Valid 180 Pay sessionId returned: ${parsedOrder.sessionId}`);

  // 4. Signed Sticky Route Cookie Verification
  console.log('\n4️⃣ Testing HMAC-Signed Sticky Route Session Binding...');
  const token = (PublicRoutingController as any).signStickyRoute({
    linkId: 'link_ecom_123',
    destinationUrl: 'https://extra-works.vercel.app',
    actionType: 'proxy_target_offer',
    isFallback: false,
    exp: Date.now() + 60_000,
  });
  const validSticky = (PublicRoutingController as any).verifyStickyRoute(`foo=bar; __td_route=${encodeURIComponent(token)}`, 'link_ecom_123');
  assert(Boolean(validSticky && validSticky.destinationUrl === 'https://extra-works.vercel.app'), 'Valid signed __td_route cookie verified');

  const wrongLink = (PublicRoutingController as any).verifyStickyRoute(`__td_route=${encodeURIComponent(token)}`, 'other_link_id');
  assert(wrongLink === null, 'Sticky cookie rejected for mismatched linkId');

  const tampered = (PublicRoutingController as any).verifyStickyRoute(`__td_route=${encodeURIComponent(token + 'x')}`, 'link_ecom_123');
  assert(tampered === null, 'Tampered sticky cookie rejected by timingSafeEqual');

  console.log('\n========================================================================');
  console.log(`🎉 ALL ASSERTIONS PASSED: ${passed}/${total} Verified!`);
  console.log('========================================================================\n');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

runProxyParitySimulation()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ Simulation failed:', err);
    process.exit(1);
  });
