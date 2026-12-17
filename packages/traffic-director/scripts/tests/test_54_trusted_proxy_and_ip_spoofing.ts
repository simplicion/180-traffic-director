import assert from 'assert';
import { TrustedIpResolver } from '../../src/evaluator/trusted-ip-resolver';
import { SignalExtractor } from '../../src/evaluator/signal-extractor';

console.log('========================================================================');
console.log('  TEST SUITE 54: TRUSTED PROXY BOUNDARY & IP SPOOFING DEFENSE           ');
console.log('========================================================================\n');

// 1. Untrusted public socket CANNOT spoof X-Forwarded-For, CF-Connecting-IP, X-TD-Visitor-IP, ASN, or Country
const spoofedDirectReq = {
  socket: { remoteAddress: '157.240.22.35' }, // Public Meta IP connecting directly
  headers: {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0',
    'x-forwarded-for': '49.36.0.1',
    'cf-connecting-ip': '49.36.0.1',
    'x-td-visitor-ip': '49.36.0.1',
    'x-real-ip': '49.36.0.1',
    'cf-ipcountry': 'IN',
    'cf-ipasn': '55836',
    'cf-as-organization': 'Reliance Jio',
  },
  body: {
    ip: '49.36.0.1',
    clientIp: '49.36.0.1',
    headers: {
      'x-td-visitor-ip': '49.36.0.1',
      'cf-ipasn': '55836',
      'sec-fetch-site': 'cross-site',
    },
  },
  query: {},
};

const resDirect = TrustedIpResolver.resolve(spoofedDirectReq, { allowBodyIp: false });
assert.strictEqual(resDirect.ip, '157.240.22.35', 'Direct public peer must ignore spoofed forwarding & body IPs');
assert.strictEqual(resDirect.trustSource, 'peer_socket');
assert.strictEqual(resDirect.trustedProxyHeaders, false);
assert.ok(resDirect.warnings.length > 0, 'Should record warning for ignored forwarding headers');

const signalsDirect = SignalExtractor.extractFromRequest(spoofedDirectReq, { allowBodyIp: false });
assert.strictEqual(signalsDirect.ipAddress, '157.240.22.35', 'SignalExtractor must use peer socket IP');
assert.strictEqual(signalsDirect.asn, '32934', 'SignalExtractor must ignore spoofed cf-ipasn and use MMDB ASN 32934');
assert.strictEqual(signalsDirect.asnOrg, 'META', 'SignalExtractor must classify direct peer as META, not Jio');
console.log('✓ Test 54.1: Untrusted direct public peer IP, ASN, and geo spoofing blocked.');

// 2. Trusted local/private proxy hop walks X-Forwarded-For right-to-left
const multiHopProxyReq = {
  socket: { remoteAddress: '127.0.0.1' },
  headers: {
    // Client injected fake left-most 1.2.3.4; reverse proxy appended real client 49.36.0.1 and internal hop 10.0.0.5
    'x-forwarded-for': '1.2.3.4, 49.36.0.1, 10.0.0.5',
    'user-agent': 'Mozilla/5.0',
  },
  query: {},
};
const resProxy = TrustedIpResolver.resolve(multiHopProxyReq, { allowBodyIp: false });
assert.strictEqual(resProxy.ip, '49.36.0.1', 'XFF right-to-left peeling must pick 49.36.0.1 and ignore spoofed left-most 1.2.3.4');
assert.strictEqual(resProxy.trustSource, 'trusted_proxy');
assert.strictEqual(resProxy.trustedProxyHeaders, true);
console.log('✓ Test 54.2: Right-to-left X-Forwarded-For chain peeling passed.');

// 3. IPv6 trusted proxy chain & IPv6 client IP preservation
const ipv6ProxyReq = {
  socket: { remoteAddress: '::ffff:127.0.0.1' },
  headers: {
    'cf-connecting-ip': '2a03:2880:f003::1',
    'user-agent': 'Mozilla/5.0',
  },
  query: {},
};
const resV6Proxy = TrustedIpResolver.resolve(ipv6ProxyReq, { allowBodyIp: false });
assert.strictEqual(resV6Proxy.ip, '2a03:2880:f003::1', 'Trusted proxy must preserve IPv6 client address');
assert.strictEqual(resV6Proxy.trustedProxyHeaders, true);
console.log('✓ Test 54.3: Trusted proxy preserves IPv6 client addresses.');

// 4. Signed Cloudflare Edge Worker authentication (x-td-edge-auth)
const prevSecret = process.env.EDGE_PROXY_SECRET;
process.env.EDGE_PROXY_SECRET = 'test-edge-secret-key-54';
try {
  const ts = Date.now();
  const host = 'go.brand.example';
  const claimedIp = '2001:4860:4860::8888';
  const sig = TrustedIpResolver.computeEdgeSignature(process.env.EDGE_PROXY_SECRET, claimedIp, host, ts);

  const signedEdgeReq = {
    socket: { remoteAddress: '198.51.100.50' }, // External worker egress IP
    headers: {
      host,
      'x-td-visitor-ip': claimedIp,
      'x-td-edge-ts': String(ts),
      'x-td-edge-auth': sig,
      'x-td-visitor-country': 'DE',
    },
    query: {},
  };
  const signedRes = TrustedIpResolver.resolve(signedEdgeReq, { allowBodyIp: false });
  assert.strictEqual(signedRes.ip, claimedIp, 'Valid HMAC-signed worker header must be trusted');
  assert.strictEqual(signedRes.trustSource, 'edge_signed');
  assert.strictEqual(signedRes.trustedProxyHeaders, true);

  // Tampered signature must fall back to socket peer IP
  const tamperedReq = {
    ...signedEdgeReq,
    headers: { ...signedEdgeReq.headers, 'x-td-visitor-ip': '49.36.0.1' },
  };
  const tamperedRes = TrustedIpResolver.resolve(tamperedReq, { allowBodyIp: false });
  assert.strictEqual(tamperedRes.ip, '198.51.100.50', 'Tampered x-td-edge-auth must reject claimed IP');
  assert.strictEqual(tamperedRes.trustSource, 'peer_socket');
  assert.strictEqual(tamperedRes.trustedProxyHeaders, false);
} finally {
  if (prevSecret === undefined) delete process.env.EDGE_PROXY_SECRET;
  else process.env.EDGE_PROXY_SECRET = prevSecret;
}
console.log('✓ Test 54.4: Cryptographic edge-worker HMAC verification & tamper rejection passed.');

// 5. Protected headers inside body.headers are stripped even when allowBodyIp is true (/evaluate/:slug)
const evalReq = {
  socket: { remoteAddress: '127.0.0.1' },
  headers: { 'user-agent': 'Mozilla/5.0' },
  body: {
    ip: '49.36.0.1',
    headers: {
      'cf-ipasn': '999999',
      'x-td-visitor-country': 'ZZ',
      'sec-fetch-site': 'cross-site',
    },
  },
  query: {},
};
const evalSignals = SignalExtractor.extractFromRequest(evalReq, { allowBodyIp: true });
assert.strictEqual(evalSignals.ipAddress, '49.36.0.1');
assert.strictEqual(evalSignals.asn, '55836', 'body.headers must not override ASN');
assert.strictEqual(evalSignals.country, 'IN', 'body.headers must not override country');
assert.strictEqual(evalSignals.secFetchSite, 'cross-site', 'Safe client hints in body.headers are preserved');
console.log('✓ Test 54.5: body.headers network-header sanitization passed.');

console.log('\n>>> TEST SUITE 54 ALL PASSED! <<<\n');
