import assert from 'assert';
import { performance } from 'perf_hooks';
import {
  StructuredLogger,
  generateRequestId,
  redactSensitiveFields,
  DecisionEngine,
  SignalExtractor,
} from '../../src/index';

console.log('========================================================================');
console.log('  TEST SUITE 60: STRUCTURED OBSERVABILITY & PERFORMANCE BENCHMARK       ');
console.log('========================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
    process.exitCode = 1;
  }
}

runTest('StructuredLogger emits JSON with required correlation & telemetry fields and redacts secrets', () => {
  const captured: { level: string; line: string }[] = [];
  const restore = StructuredLogger.setSink((level, line) => {
    captured.push({ level, line });
  });

  try {
    StructuredLogger.info(
      'routing.decision',
      {
        requestId: 'req-abc-123456',
        linkId: 'link_1',
        slug: 'promo-offer',
        tenantId: 'user_99',
        decisionId: 'rule_1',
        provider: 'local_asn_registry',
        datasetVersion: '2026-12-17',
        classification: 'human_likely',
        latencyMs: 0.42,
        cacheHit: true,
        // Sensitive fields that MUST be redacted
        capiToken: 'EAASECRET1234567890',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secret.sig',
        nested: {
          password: 'super-secret-password',
          webhookUrl: 'https://example.com/cb?token=secret_tok_99&ok=1',
        },
      },
      'Completed routing with Bearer my_jwt_token_value'
    );

    assert.strictEqual(captured.length, 1);
    const parsed = JSON.parse(captured[0].line);
    assert.strictEqual(parsed.requestId, 'req-abc-123456');
    assert.strictEqual(parsed.linkId, 'link_1');
    assert.strictEqual(parsed.tenantId, 'user_99');
    assert.strictEqual(parsed.datasetVersion, '2026-12-17');
    assert.strictEqual(parsed.capiToken, '[REDACTED]');
    assert.strictEqual(parsed.authorization, '[REDACTED]');
    assert.strictEqual(parsed.nested.password, '[REDACTED]');
    assert.ok(String(parsed.nested.webhookUrl).includes('token=[REDACTED]'), 'Query token must be redacted');
    assert.ok(!captured[0].line.includes('EAASECRET1234567890'), 'Raw token must not appear in log line');
    assert.ok(!captured[0].line.includes('eyJhbGciOiJIUzI1NiJ9'), 'Raw Bearer JWT must not appear in log line');
    assert.ok(!captured[0].line.includes('my_jwt_token_value'), 'Inline message Bearer token must be redacted');
  } finally {
    restore();
  }
});

runTest('generateRequestId accepts safe correlation IDs and rejects header injection', () => {
  assert.strictEqual(generateRequestId('req_12345678-abcd'), 'req_12345678-abcd');
  const injected = generateRequestId('bad\r\nid\ninjection');
  assert.notStrictEqual(injected, 'bad\r\nid\ninjection');
  assert.ok(/^[0-9a-f-]{36}$/i.test(injected), 'Rejected header should fall back to UUIDv4');
});

runTest('redactSensitiveFields handles circular/deep objects safely', () => {
  const deep: any = { level1: { level2: { level3: { level4: { level5: { level6: { secret: 'x' } } } } } } };
  const redacted = redactSensitiveFields(deep) as any;
  assert.strictEqual(redacted.level1.level2.level3.level4.level5.level6, '[TRUNCATED]');
});

runTest('DecisionEngine achieves sub-10ms p95 latency across 10,000 evaluations with pre-parsed rules', () => {
  const link = {
    id: 'perf-link-1',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    datacenterBlocked: true,
    blockSpyServices: true,
    blockVpn: false,
    threatFeeds: {
      meta_reviewers: true,
      ad_spy_tools: true,
      datacenter_asns: true,
      tor_exit_nodes: true,
      vpn_anonymizers: false,
    },
    customThreatList: [
      { id: 'c1', type: 'cidr', value: '2001:db8:abcd::/48', action: 'block', hitCount: 0, addedAt: '2026-01-01T00:00:00.000Z' },
    ],
    rules: [
      {
        id: 'rule-mobile-in',
        name: 'Mobile India Rule',
        priority: 1,
        isActive: true,
        weight: 100,
        actionType: 'redirect_302' as const,
        destinationUrl: 'https://offer.example.com/in',
        conditions: [
          { type: 'geo_country' as const, operator: 'equals' as const, value: 'IN' },
          { type: 'device_type' as const, operator: 'equals' as const, value: 'mobile' },
        ],
      },
    ],
  };

  const signals = SignalExtractor.extractFromRequest({
    headers: {
      'user-agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      'accept-language': 'en-IN,en;q=0.9',
    },
    socket: { remoteAddress: '49.36.120.15' },
  } as any);
  signals.country = 'IN';

  // Warmup
  for (let i = 0; i < 100; i++) {
    DecisionEngine.evaluate(link, signals);
  }

  const latencies: number[] = [];
  const totalStart = performance.now();
  const iterations = 10_000;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    const res = DecisionEngine.evaluate(link, signals);
    const dt = performance.now() - t0;
    latencies.push(dt);
    assert.strictEqual(res.isFallback, false);
    assert.strictEqual(res.destinationUrl, 'https://offer.example.com/in');
  }
  const totalMs = performance.now() - totalStart;
  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)];
  const avg = totalMs / iterations;

  console.log(`     Throughput Benchmark: 10,000 evals in ${totalMs.toFixed(1)}ms | avg=${avg.toFixed(4)}ms | p95=${p95.toFixed(4)}ms`);
  assert.ok(p95 < 10, `Expected p95 < 10ms, got ${p95.toFixed(4)}ms`);
});

console.log('\n========================================================================');
console.log(`  SUITE 60 COMPLETE: ${passedTests}/${totalTests} TESTS PASSED ✅`);
console.log('========================================================================\n');
