import assert from 'assert';
import {
  parseAndNormalizeIp,
  normalizeIpAddress,
  isInternalOrNonRoutableIp,
  validateCidr,
  isIpInCidr,
} from '../../src/utils/ip-address';
import { ThreatIntelligenceService } from '../../src/services/threat-intelligence.service';
import { TorExitSyncService } from '../../src/services/tor-exit-sync.service';
import { IpIntelligenceService } from '../../src/services/ip-intelligence.service';
import { DecisionEngine } from '../../src/evaluator/decision-engine';
import { ExtractedSignals } from '../../src/types';

console.log('========================================================================');
console.log('  TEST SUITE 53: IPv4 / IPv6 NORMALIZATION & CIDR HARDENING REGRESSION  ');
console.log('========================================================================\n');

function baseSignals(ipAddress: string): ExtractedSignals {
  return {
    ipAddress,
    country: 'US',
    city: 'Ashburn',
    deviceType: 'desktop',
    os: 'Linux',
    browser: 'Chrome',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    referrer: '',
    isBot: false,
    language: 'en-US',
    networkType: 'residential',
    headers: {},
    queryParams: {},
    timestamp: new Date(),
  };
}

// 1. IPv4 CIDR Matching & Boundaries
assert.strictEqual(isIpInCidr('192.168.1.10', '192.168.1.0/24'), true, 'IPv4 /24 match');
assert.strictEqual(isIpInCidr('192.168.2.10', '192.168.1.0/24'), false, 'IPv4 /24 non-match');
assert.strictEqual(isIpInCidr('10.20.30.40', '10.20.30.40/32'), true, 'IPv4 /32 exact match');
assert.strictEqual(isIpInCidr('10.20.30.41', '10.20.30.40/32'), false, 'IPv4 /32 non-match');
assert.strictEqual(isIpInCidr('8.8.8.8', '0.0.0.0/0'), true, 'IPv4 /0 catch-all');
assert.strictEqual(isIpInCidr('192.168.1.10:8080', '192.168.1.0/24'), true, 'IPv4:port normalization');

// 2. IPv6 CIDR Matching, Compression & Expansion
assert.strictEqual(isIpInCidr('2001:db8::1', '2001:db8::/32'), true, 'IPv6 /32 compressed match');
assert.strictEqual(
  isIpInCidr('2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::/32'),
  true,
  'IPv6 /32 expanded match'
);
assert.strictEqual(
  isIpInCidr('2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'),
  true,
  'IPv6 compressed vs expanded exact IP equivalence'
);
assert.strictEqual(isIpInCidr('2001:db8:abcd::1', '2001:db8:abcd::/64'), true, 'IPv6 /64 match');
assert.strictEqual(isIpInCidr('2001:db8:abce::1', '2001:db8:abcd::/64'), false, 'IPv6 /64 non-match');
assert.strictEqual(isIpInCidr('2a03:2880:f003::1', '2a03:2880:f003::1/128'), true, 'IPv6 /128 match');
assert.strictEqual(isIpInCidr('2a03:2880:f003::2', '2a03:2880:f003::1/128'), false, 'IPv6 /128 non-match');
assert.strictEqual(isIpInCidr('2a03:2880:f003::1', '::/0'), true, 'IPv6 /0 catch-all');
assert.strictEqual(isIpInCidr('[2a03:2880:f003::1]:443', '2a03:2880::/32'), true, 'Bracketed IPv6:port match');
console.log('✓ Test 53.1: IPv4 and IPv6 CIDR matching (/0, /24, /32, /64, /128, expanded/compressed) passed.');

// 3. IPv4-Mapped IPv6 Normalization
assert.strictEqual(normalizeIpAddress('::ffff:192.0.2.10'), '192.0.2.10', '::ffff: dotted-quad unwrapped');
assert.strictEqual(normalizeIpAddress('::ffff:c000:020a'), '192.0.2.10', '::ffff: hex unwrapped');
assert.strictEqual(isIpInCidr('::ffff:192.168.1.10', '192.168.1.0/24'), true, 'IPv4-mapped IPv6 against IPv4 CIDR');
assert.strictEqual(isIpInCidr('192.168.1.10', '::ffff:192.168.1.0/120'), true, 'IPv4 against IPv4-mapped IPv6 CIDR');
assert.strictEqual(isIpInCidr('::ffff:192.168.1.10', '::ffff:192.168.1.0/120'), true, 'IPv4-mapped against IPv4-mapped CIDR');
console.log('✓ Test 53.2: IPv4-mapped IPv6 normalization & prefix adjustment passed.');

// 4. Cross-Family & Malformed Input Rejection
assert.strictEqual(isIpInCidr('192.168.1.10', '2001:db8::/32'), false, 'IPv4 vs IPv6 CIDR must be false');
assert.strictEqual(isIpInCidr('192.168.1.10', '::/0'), false, 'IPv4 vs IPv6 ::/0 must be false');
assert.strictEqual(isIpInCidr('2a03:2880::1', '0.0.0.0/0'), false, 'IPv6 vs IPv4 0.0.0.0/0 must be false');
assert.strictEqual(isIpInCidr('2001:db8::1', '192.168.0.0/16'), false, 'IPv6 vs IPv4 CIDR must be false');

for (const badIp of ['', 'not-an-ip', '256.1.1.1', '0177.0.0.1', 'gggg::1', '1.2.3.4/24', '[::1', 'fe80::1%bad zone!']) {
  const parsed = parseAndNormalizeIp(badIp);
  assert.strictEqual(parsed.valid, false, `Malformed IP "${badIp}" must fail validation`);
  assert.strictEqual(parsed.classification, 'INVALID', `Malformed IP "${badIp}" must classify as INVALID`);
  assert.strictEqual(isIpInCidr(badIp, '0.0.0.0/0'), false, `Malformed IP "${badIp}" must not match 0.0.0.0/0`);
  assert.strictEqual(isIpInCidr(badIp, '::/0'), false, `Malformed IP "${badIp}" must not match ::/0`);
}

for (const badCidr of ['', '1.2.3.4/33', '1.2.3.4/-1', '2001:db8::/129', '::ffff:192.168.1.0/80', 'fe80::/64%eth0', 'invalid/24']) {
  assert.strictEqual(validateCidr(badCidr).valid, false, `Invalid CIDR "${badCidr}" must fail validation`);
  assert.strictEqual(isIpInCidr('1.2.3.4', badCidr), false, `Invalid CIDR "${badCidr}" must never match`);
}
console.log('✓ Test 53.3: Cross-family isolation and malformed IP/CIDR rejection passed.');

// 5. Special-Purpose Ranges & Zone IDs (Separate from Maliciousness)
assert.strictEqual(parseAndNormalizeIp('127.0.0.1').specialRange, 'loopback');
assert.strictEqual(parseAndNormalizeIp('::1').specialRange, 'loopback');
assert.strictEqual(parseAndNormalizeIp('10.0.0.5').specialRange, 'private');
assert.strictEqual(parseAndNormalizeIp('100.64.0.1').specialRange, 'carrierGradeNat');
assert.strictEqual(parseAndNormalizeIp('fd12:3456:789a::1').specialRange, 'uniqueLocal');
assert.strictEqual(parseAndNormalizeIp('fe80::1%eth0').specialRange, 'linkLocal');
assert.strictEqual(parseAndNormalizeIp('fe80::1%eth0').ip, 'fe80::1');
assert.strictEqual(parseAndNormalizeIp('fe80::1%eth0').zoneId, 'eth0');
assert.strictEqual(parseAndNormalizeIp('2001:db8::1').specialRange, 'documentation');
assert.strictEqual(parseAndNormalizeIp('8.8.8.8').specialRange, null);
assert.strictEqual(isInternalOrNonRoutableIp('fd12:3456:789a::1'), true);
assert.strictEqual(isInternalOrNonRoutableIp('100.64.1.1'), true);
assert.strictEqual(isInternalOrNonRoutableIp('8.8.8.8'), false);
assert.strictEqual(IpIntelligenceService.lookup('::ffff:127.0.0.1').country, undefined, 'Mapped loopback skips public geo');

// Private IP is NOT automatically a threat in ThreatIntelligenceService
assert.strictEqual(ThreatIntelligenceService.checkThreat(baseSignals('192.168.1.50'), {}).isThreat, false);
console.log('✓ Test 53.4: Special-purpose IP classification & zone ID handling passed.');

// 6. ThreatIntelligenceService, TorExitSyncService & DecisionEngine IPv6 Support
const ipv6FeedHit = ThreatIntelligenceService.checkThreat(baseSignals('2a03:2880:f003::1'), { meta_reviewers: true });
assert.strictEqual(ipv6FeedHit.isThreat, true, 'IPv6 address in 2a03:2880::/32 must be detected without ASN headers');

const ipv6CustomHit = ThreatIntelligenceService.checkThreat(
  baseSignals('2001:0db8:0000:0000:0000:0000:0000:0042'),
  { meta_reviewers: false, google_compliance: false, tiktok_qa: false, spy_scrapers: false, tor_network: false, cloud_datacenters: false },
  [{ id: 'c1', type: 'cidr', value: '2001:db8::/64', action: 'block', createdAt: new Date().toISOString() }]
);
assert.strictEqual(ipv6CustomHit.isThreat, true, 'Expanded IPv6 must match compressed custom CIDR');

TorExitSyncService.addNode('2001:0db8:0000:0000:0000:0000:0000:0099');
assert.strictEqual(TorExitSyncService.isTorExitNode('2001:db8::99'), true, 'TorExitSyncService must normalize and match IPv6 exit nodes');

const ruleEval = DecisionEngine.evaluate(
  {
    id: 'link-v6',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    threatFeeds: { meta_reviewers: false, google_compliance: false, tiktok_qa: false, spy_scrapers: false, tor_network: false, cloud_datacenters: false },
    rules: [
      {
        id: 'r-v6',
        name: 'IPv6 Subnet Rule',
        priority: 0,
        isActive: true,
        destinationUrl: 'https://target.example.com',
        actionType: 'redirect_302',
        conditions: [{ type: 'ip_address', operator: 'in', value: '2606:4700::/32' }],
      },
    ],
  },
  baseSignals('2606:4700:4700::1111')
);
assert.strictEqual(ruleEval.isFallback, false, 'DecisionEngine ip_address condition must match IPv6 CIDR');
console.log('✓ Test 53.5: End-to-end IPv6 support across ThreatIntelligence, TorExitSync & DecisionEngine passed.');

// 7. IPv6 Whitelist Bypass overrides blockIpv6, reviewMode, and unmet rule conditions
const ipv6WhitelistEval = DecisionEngine.evaluate(
  {
    id: 'link-v6-wl',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    blockIpv6: true,
    reviewMode: true,
    threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
    customThreatList: [
      { id: 'wl-v6', type: 'ip', value: '2409:40f0:1015:cbdf:8416:f560:bb4d:3fe2', action: 'allow', createdAt: new Date().toISOString() },
    ],
    rules: [
      {
        id: 'r-tt',
        name: 'Paid Buyers',
        priority: 0,
        isActive: true,
        destinationUrl: 'https://target.example.com/offer',
        actionType: 'proxy_target_offer',
        conditions: [{ type: 'click_id', operator: 'equals', value: 'ttclid' }],
      },
    ],
  },
  baseSignals('2409:40f0:1015:cbdf:8416:f560:bb4d:3fe2')
);
assert.strictEqual(ipv6WhitelistEval.isFallback, false, 'Whitelisted IPv6 must bypass blockIpv6, reviewMode, and rule conditions');
assert.strictEqual(ipv6WhitelistEval.destinationUrl, 'https://target.example.com/offer');

// 8. threat_list rule condition honors attachedFilterLists ALLOWLIST
const attachedAllowCondition = DecisionEngine.evaluateCondition(
  { type: 'threat_list', operator: 'equals', value: 'clean' },
  { ...baseSignals('203.0.113.55'), networkType: 'datacenter' },
  {
    threatFeeds: { cloud_datacenters: true },
    customThreatList: [],
    attachedFilterLists: [{ name: 'QA Office', listType: 'ALLOWLIST', isActive: true, ips: ['203.0.113.55'] }],
  }
);
assert.strictEqual(attachedAllowCondition, true, 'threat_list=clean must pass for attached ALLOWLIST IPs');
console.log('✓ Test 53.6: IPv6 whitelist bypass & attached ALLOWLIST threat_list consistency passed.');

console.log('\n>>> TEST SUITE 53 ALL PASSED! <<<\n');
