import assert from 'assert';
import { DecisionEngine, EvaluatableLink } from '../../src/evaluator/decision-engine';
import { ExtractedSignals } from '../../src/types';

console.log('========================================================================');
console.log('  TEST SUITE 57: DECISION ENGINE DETERMINISM, DRIFT & EXPLAINABILITY    ');
console.log('========================================================================\n');

function makeHumanSignals(overrides: Partial<ExtractedSignals> = {}): ExtractedSignals {
  return {
    ipAddress: '49.36.0.1',
    country: 'IN',
    city: 'Mumbai',
    deviceType: 'mobile',
    os: 'Android',
    browser: 'Chrome',
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
    referrer: 'https://l.instagram.com/',
    isBot: false,
    language: 'en-IN',
    networkType: 'cellular',
    headers: { 'sec-fetch-site': 'cross-site' },
    queryParams: { fbclid: 'IwAR_test_123' },
    timestamp: new Date(),
    ...overrides,
  };
}

// 1. Corrupt JSON conditions must skip the malformed rule (NEVER treat as match-all [])
const linkWithCorruptRule: EvaluatableLink = {
  id: 'link-corrupt',
  fallbackUrl: 'https://safe.example.com',
  isActive: true,
  rules: [
    {
      id: 'rule-corrupt',
      name: 'Corrupt Rule',
      priority: 0,
      isActive: true,
      destinationUrl: 'https://offer.example.com',
      actionType: 'redirect_302',
      conditions: '{not valid json',
    },
  ],
};
const corruptRes = DecisionEngine.evaluate(linkWithCorruptRule, makeHumanSignals());
assert.strictEqual(corruptRes.isFallback, true, 'Malformed JSON rule conditions must NOT fall through to match-all');
assert.ok(corruptRes.warnings && corruptRes.warnings.length > 0, 'Must record warning for malformed JSON conditions');
console.log('✓ Test 57.1: Malformed JSON conditions skipped safely with warning.');

// 2. Expired rule (expiresAt in past) must be excluded in main rule loop as well as whitelist path
const linkWithExpiredRule: EvaluatableLink = {
  id: 'link-exp',
  fallbackUrl: 'https://safe.example.com',
  isActive: true,
  rules: [
    {
      id: 'rule-expired',
      name: 'Expired Rule',
      priority: 0,
      isActive: true,
      destinationUrl: 'https://expired.example.com',
      actionType: 'redirect_302',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
      conditions: [],
    },
    {
      id: 'rule-active',
      name: 'Active Rule',
      priority: 1,
      isActive: true,
      destinationUrl: 'https://active.example.com',
      actionType: 'redirect_302',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      conditions: [],
    },
  ],
};
const expRes = DecisionEngine.evaluate(linkWithExpiredRule, makeHumanSignals());
assert.strictEqual(expRes.matchedRuleId, 'rule-active', 'Expired rule must be skipped in favor of active rule');
console.log('✓ Test 57.2: Rule expiresAt consistency enforced in standard evaluation loop.');

// 3. Invalid / javascript: destination URLs blocked in DecisionEngine
const linkWithXssRule: EvaluatableLink = {
  id: 'link-xss',
  fallbackUrl: 'https://safe.example.com',
  isActive: true,
  rules: [
    {
      id: 'rule-xss',
      name: 'XSS Rule',
      priority: 0,
      isActive: true,
      destinationUrl: 'javascript:alert(1)',
      actionType: 'redirect_302',
      conditions: [],
    },
  ],
};
const xssRes = DecisionEngine.evaluate(linkWithXssRule, makeHumanSignals());
assert.strictEqual(xssRes.isFallback, true, 'Rule with javascript: URL must be skipped');
console.log('✓ Test 57.3: Disallowed destination URL schemes rejected cleanly.');

// 4. Deterministic bucketing for repeated identical requests
const detLink: EvaluatableLink = {
  id: 'link-det',
  fallbackUrl: 'https://safe.example.com',
  isActive: true,
  deterministicBucketing: true,
  rampUpEnabled: true,
  warmupUntil: new Date(Date.now() - 12 * 3600 * 1000),
  rampUpDurationHours: 24,
  rules: [
    {
      id: 'rule-split',
      name: 'Weighted Rule',
      priority: 0,
      isActive: true,
      destinationUrl: 'https://offer.example.com',
      actionType: 'redirect_302',
      weight: 50,
      conditions: [],
    },
  ],
};
const firstSignals = makeHumanSignals({ ipAddress: '49.36.0.10' });
const firstOut = DecisionEngine.evaluate(detLink, firstSignals);
for (let i = 0; i < 20; i++) {
  const repeated = DecisionEngine.evaluate(detLink, firstSignals);
  assert.strictEqual(repeated.isFallback, firstOut.isFallback, 'Deterministic mode must return identical route on repeated identical requests');
  assert.strictEqual(repeated.destinationUrl, firstOut.destinationUrl);
}
console.log('✓ Test 57.4: Deterministic bucketing produces 100% reproducible outputs across repeated requests.');

// 5. Explainable TrafficAssessment provenance & false-positive moderation
const cleanNoClickId = makeHumanSignals({ queryParams: {}, referrer: '' });
const cleanEval = DecisionEngine.evaluate(
  {
    id: 'link-explain',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    rules: [
      {
        id: 'r1',
        name: 'Default',
        priority: 0,
        isActive: true,
        destinationUrl: 'https://offer.example.com',
        actionType: 'redirect_302',
        conditions: [],
      },
    ],
  },
  cleanNoClickId
);
assert.ok(cleanEval.assessment, 'EvaluationResult must include explainable assessment');
assert.strictEqual(cleanEval.assessment?.classification, 'human_likely', 'Missing fbclid alone must NOT classify a clean visitor as automated_likely');
assert.ok(cleanEval.assessment!.reasons.length > 0);
assert.ok(cleanEval.assessment!.modelVersion.length > 0);
assert.ok(cleanEval.assessment!.datasetVersion.length > 0);

const botSignals = makeHumanSignals({
  isBot: true,
  botName: 'HeadlessChrome',
  isWebdriver: true,
  networkType: 'datacenter',
  asnOrg: 'AWS',
});
const botEval = DecisionEngine.evaluate(
  {
    id: 'link-explain-2',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    datacenterBlocked: true,
    rules: [],
  },
  botSignals
);
assert.strictEqual(botEval.assessment?.classification, 'automated_likely');
assert.ok(botEval.assessment!.riskScore >= 60);
assert.ok(botEval.assessment!.reasons.some((r) => /webdriver|HeadlessChrome|datacenter/i.test(r)));
console.log('✓ Test 57.5: Explainable multi-signal TrafficAssessment & provenance verified.');

console.log('\n>>> TEST SUITE 57 ALL PASSED! <<<\n');
