import assert from 'assert';
import { DatasetManagerService } from '../../src/services/dataset-manager.service';
import { NetworkIntelligenceService } from '../../src/services/network-intelligence.service';
import { ThreatIntelligenceService } from '../../src/services/threat-intelligence.service';
import { SignalExtractor } from '../../src/evaluator/signal-extractor';
import { TorExitSyncService } from '../../src/services/tor-exit-sync.service';

async function runTests() {
  console.log('========================================================================');
  console.log('  TEST SUITE 56: NETWORK INTELLIGENCE, DATASET VERSIONING & RESILIENCE  ');
  console.log('========================================================================\n');

  // 1. Dataset Validation, Duplicate Detection & Rollback
  DatasetManagerService.clearAllForTests();
  const v1 = DatasetManagerService.loadPrefixDataset({
    datasetKey: 'custom_prefixes',
    version: 'v1.0.0',
    source: 'unit_test',
    cidrs: ['192.0.2.0/24', '192.0.2.0/24', '2001:db8::/32'],
    asns: [15169, 15169, 32934],
  });
  assert.strictEqual(v1.success, true);
  assert.strictEqual(v1.snapshot.status, 'active');
  assert.strictEqual(v1.snapshot.duplicateCount, 2, 'Should count duplicate CIDR + duplicate ASN');
  assert.strictEqual(v1.snapshot.data.cidrs.length, 2);
  assert.strictEqual(v1.snapshot.data.asns.length, 2);

  // Strict import with invalid CIDR must preserve v1.0.0 data and mark degraded
  const badImport = DatasetManagerService.loadPrefixDataset({
    datasetKey: 'custom_prefixes',
    version: 'v1.1.0-bad',
    source: 'unit_test',
    cidrs: ['999.999.999.999/24'],
    strict: true,
  });
  assert.strictEqual(badImport.success, false, 'Strict invalid dataset load must fail');
  assert.strictEqual(badImport.snapshot.version, 'v1.0.0', 'Must preserve last-known-good v1.0.0 snapshot');
  assert.strictEqual(badImport.snapshot.status, 'degraded');

  // Valid v2 then rollback to v1
  const v2 = DatasetManagerService.loadPrefixDataset({
    datasetKey: 'custom_prefixes',
    version: 'v2.0.0',
    source: 'unit_test',
    cidrs: ['198.51.100.0/24'],
    asns: [64512],
  });
  assert.strictEqual(v2.success, true);
  assert.strictEqual(DatasetManagerService.getSnapshot('custom_prefixes')?.version, 'v2.0.0');

  const rb = DatasetManagerService.rollbackDataset('custom_prefixes');
  assert.strictEqual(rb.success, true);
  assert.strictEqual(DatasetManagerService.getSnapshot('custom_prefixes')?.version, 'v1.0.0', 'Rollback must restore v1.0.0');
  console.log('✓ Test 56.1: Dataset prefix validation, duplicate detection, preservation & rollback passed.');

  // 2. TorExitSyncService preserves last-known-good Set on failed / truncated sync
  const prevCount = TorExitSyncService.getStats().count;
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => ({
      ok: true,
      status: 200,
      text: async () => '1.1.1.1\n', // Truncated response (< 51 nodes)
    })) as any;
    const statsAfterTruncated = await TorExitSyncService.syncTorExitNodes();
    assert.ok(statsAfterTruncated.count >= prevCount, 'Truncated Tor sync must preserve existing nodes');

    globalThis.fetch = (async () => {
      throw new Error('Network unreachable');
    }) as any;
    const statsAfterFailure = await TorExitSyncService.syncTorExitNodes();
    assert.strictEqual(statsAfterFailure.status, 'failed');
    assert.ok(statsAfterFailure.count >= prevCount, 'Failed Tor sync must retain last-known-good nodes');
  } finally {
    globalThis.fetch = origFetch;
  }
  console.log('✓ Test 56.2: Tor sync failure & truncation retention passed.');

  // 3. Structured NetworkIntelligence taxonomy (separate from isBot; unknown != malicious)
  const cloudIntel = NetworkIntelligenceService.classifySync('3.94.49.107');
  assert.strictEqual(cloudIntel.ipVersion, 4);
  assert.strictEqual(cloudIntel.connectionType, 'cloud');
  assert.strictEqual(cloudIntel.hosting, true);
  assert.ok(cloudIntel.sources.includes('local_mmdb'));
  assert.ok(cloudIntel.datasetVersion.length > 0);

  const privateIntel = NetworkIntelligenceService.classifySync('10.20.30.40');
  assert.strictEqual(privateIntel.specialRange, 'private');
  assert.strictEqual(privateIntel.connectionType, 'unknown');

  const invalidIntel = NetworkIntelligenceService.classifySync('not-valid-ip');
  assert.strictEqual(invalidIntel.ip, '');
  assert.strictEqual(invalidIntel.connectionType, 'unknown');
  assert.strictEqual(invalidIntel.confidence, 0);

  const ipv6Signals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'Mozilla/5.0' },
    ip: '2a03:2880:f003::1',
    query: {},
  });
  assert.strictEqual(ipv6Signals.asnOrg, 'META', 'IPv6 Meta CIDR detected via SignalExtractor');
  assert.strictEqual(ipv6Signals.networkIntelligence?.ipVersion, 6);
  console.log('✓ Test 56.3: NetworkIntelligence taxonomy, provenance & IPv6 classification passed.');

  // 4. External Provider Adapter Timeout, Retry, Circuit Breaker & Graceful Degradation
  NetworkIntelligenceService.clearAdaptersAndCache();
  let adapterCalls = 0;
  NetworkIntelligenceService.registerAdapter({
    name: 'failing_mock_provider',
    async lookup() {
      adapterCalls++;
      throw new Error('Upstream provider 503');
    },
  });

  // Trigger 3 failures (with maxRetries: 0 -> 1 call each) to trip circuit breaker
  await NetworkIntelligenceService.enrichAsync('49.36.0.1', { maxRetries: 0, bypassCache: true });
  await NetworkIntelligenceService.enrichAsync('49.36.0.1', { maxRetries: 0, bypassCache: true });
  const degradedRes = await NetworkIntelligenceService.enrichAsync('49.36.0.1', { maxRetries: 0, bypassCache: true });
  assert.strictEqual(degradedRes.ip, '49.36.0.1', 'Must degrade gracefully to local MMDB result');
  assert.strictEqual(degradedRes.asn, 55836, 'Local MMDB ASN must survive failing adapter');

  const healthAfter3 = NetworkIntelligenceService.getProviderHealth().find((p) => p.name === 'failing_mock_provider');
  assert.strictEqual(healthAfter3?.status, 'circuit_open', '3 consecutive failures must trip circuit breaker');

  // 4th call must skip the open circuit without incrementing adapterCalls
  const callsBeforeSkip = adapterCalls;
  await NetworkIntelligenceService.enrichAsync('49.36.0.2', { maxRetries: 0, bypassCache: true });
  assert.strictEqual(adapterCalls, callsBeforeSkip, 'Open circuit must short-circuit external calls');
  NetworkIntelligenceService.clearAdaptersAndCache();
  console.log('✓ Test 56.4: Adapter circuit breaker & graceful degradation passed.');

  // 5. ThreatIntelligenceService custom IP/CIDR validation
  let threwInvalidCidr = false;
  try {
    ThreatIntelligenceService.addCustomEntry('u1', {
      name: 'Bad CIDR',
      type: 'cidr',
      value: '10.0.0.1/99',
    });
  } catch {
    threwInvalidCidr = true;
  }
  assert.strictEqual(threwInvalidCidr, true, 'Invalid custom CIDR must be rejected');
  console.log('✓ Test 56.5: Custom threat entry validation passed.');

  console.log('\n>>> TEST SUITE 56 ALL PASSED! <<<\n');
}

runTests().catch((err) => {
  console.error('Test 56 error:', err);
  process.exit(1);
});
