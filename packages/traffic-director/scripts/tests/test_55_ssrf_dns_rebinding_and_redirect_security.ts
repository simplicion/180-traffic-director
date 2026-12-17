import assert from 'assert';
import { ReverseProxyService } from '../../src/services/proxy.service';
import { validateHttpDestinationUrl, escapeHtml, safeJsonForScript } from '../../src/utils/url-validator';
import { PublicRoutingController } from '../../../../apps/backend/src/controllers/public-routing.controller';
import { TrafficLinksService } from '../../src/services/links.service';

async function runTests() {
  console.log('========================================================================');
  console.log('  TEST SUITE 55: SSRF, DNS REBINDING & REDIRECT HARDENING               ');
  console.log('========================================================================\n');

  // 1. Synchronous URL & IP literal SSRF guards
  const blockedUrls = [
    'http://127.0.0.1/admin',
    'http://[::1]/admin',
    'http://[::ffff:127.0.0.1]/admin',
    'http://[::ffff:169.254.169.254]/latest/meta-data',
    'http://169.254.169.254/latest/meta-data',
    'http://100.64.0.1/internal',
    'http://[fc00::1]/internal',
    'http://[fe80::1]/link-local',
    'http://2130706433/',
    'http://0x7f000001/',
    'http://0177.0.0.1/',
    'http://user:pass@example.com/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'file:///etc/passwd',
    'javascript:alert(1)',
  ];

  for (const bad of blockedUrls) {
    assert.strictEqual(ReverseProxyService.isSafeUrl(bad), false, `isSafeUrl must block ${bad}`);
  }
  assert.strictEqual(ReverseProxyService.isSafeUrl('https://example.com/offer'), true, 'Valid public HTTPS allowed');
  console.log('✓ Test 55.1: IPv4/IPv6/obfuscated/credential SSRF literal checks passed.');

  // 2. Async DNS A + AAAA resolution SSRF check (hostname resolving to private IPv4 or IPv6 ULA)
  let threwDnsV4 = false;
  try {
    await ReverseProxyService.resolveAndValidateUrl('https://rebind-v4.attacker.test/', async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ]);
  } catch {
    threwDnsV4 = true;
  }
  assert.strictEqual(threwDnsV4, true, 'Must reject hostname when any A record resolves to loopback');

  let threwDnsV6 = false;
  try {
    await ReverseProxyService.resolveAndValidateUrl('https://rebind-v6.attacker.test/', async () => [
      { address: 'fd00::1', family: 6 },
    ]);
  } catch {
    threwDnsV6 = true;
  }
  assert.strictEqual(threwDnsV6, true, 'Must reject hostname when AAAA record resolves to IPv6 ULA');
  console.log('✓ Test 55.2: DNS A & AAAA SSRF resolution validation passed.');

  // 3. Redirect-hop SSRF & DNS-rebinding simulation
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => ({
      status: 302,
      headers: new Headers({ location: 'http://169.254.169.254/latest/meta-data/' }),
      text: async () => '',
      arrayBuffer: async () => new ArrayBuffer(0),
    })) as any;

    let blockedHop = false;
    try {
      await ReverseProxyService.fetchWithSsrfGuard(
        'https://public-redirector.example/start',
        {},
        { dnsLookupFn: async () => [{ address: '93.184.216.34', family: 4 }] }
      );
    } catch (err: any) {
      blockedHop = /blocked|internal|invalid/i.test(err.message);
    }
    assert.strictEqual(blockedHop, true, 'Redirect hop to cloud metadata IP must be blocked');

    // Too many redirect hops (> 3) must abort
    let hopCount = 0;
    globalThis.fetch = (async () => {
      hopCount++;
      return {
        status: 302,
        headers: new Headers({ location: `https://public-redirector.example/hop-${hopCount}` }),
        text: async () => '',
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    }) as any;

    let blockedLoop = false;
    try {
      await ReverseProxyService.fetchWithSsrfGuard(
        'https://public-redirector.example/hop-0',
        {},
        { dnsLookupFn: async () => [{ address: '93.184.216.34', family: 4 }] }
      );
    } catch (err: any) {
      blockedLoop = /maximum redirect hops/i.test(err.message);
    }
    assert.strictEqual(blockedLoop, true, 'Excessive redirect hops must fail cleanly');
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log('✓ Test 55.3: Redirect-hop SSRF & max-hop enforcement passed.');

  // 4. Destination URL scheme validation & HTML/Script XSS escaping
  assert.strictEqual(validateHttpDestinationUrl('javascript:alert(1)').valid, false);
  assert.strictEqual(validateHttpDestinationUrl('data:text/html,<script>alert(1)</script>').valid, false);
  assert.strictEqual(validateHttpDestinationUrl('https://offer.example.com/path?a=1').valid, true);

  const xssUrl = 'https://offer.example.com/?q="><script>alert(1)</script>';
  assert.ok(!escapeHtml(xssUrl).includes('"'), 'escapeHtml must escape double quotes');
  assert.ok(!escapeHtml(xssUrl).includes('<script>'), 'escapeHtml must escape angle brackets');
  assert.ok(!safeJsonForScript(xssUrl).includes('</script>'), 'safeJsonForScript must escape </script> breakout');
  console.log('✓ Test 55.4: Destination scheme validation & HTML/Script escaping passed.');

  // 5. Proxy endpoint unauthorized target blocking (Open proxy prevention)
  const origIsRegistered = TrafficLinksService.isRegisteredDestinationOrigin;
  TrafficLinksService.isRegisteredDestinationOrigin = async () => false;
  try {
    let statusAssigned = 0;
    let bodySent = '';
    const mockReq: any = {
      query: { url: 'https://unauthorized-third-party.example/phish' },
      headers: {},
      get: () => '',
      protocol: 'https',
    };
    const mockRes: any = {
      status(code: number) {
        statusAssigned = code;
        return this;
      },
      send(payload: string) {
        bodySent = payload;
        return this;
      },
    };
    await PublicRoutingController.handleProxyStream(mockReq, mockRes);
    assert.strictEqual(statusAssigned, 403, 'Unauthorized /_proxy/stream target must return HTTP 403');
    assert.ok(bodySent.includes('not authorized'), 'Should explain authorization failure');
  } finally {
    TrafficLinksService.isRegisteredDestinationOrigin = origIsRegistered;
  }
  console.log('✓ Test 55.5: Unauthorized open-proxy request rejected with HTTP 403.');

  console.log('\n>>> TEST SUITE 55 ALL PASSED! <<<\n');
}

runTests().catch((err) => {
  console.error('Test 55 error:', err);
  process.exit(1);
});
