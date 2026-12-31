import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import QRCode from '../../../../apps/frontend/node_modules/qrcode';
import { prisma } from '@workspace/db';
import {
  ReferenceCatalogService,
  DecisionEngine,
  SignalExtractor,
  ThreatIntelligenceService,
  ClickVelocityService,
  FilterListsService,
  TrafficRulesService,
  TrafficAnalyticsService,
  WordPressPluginBuilderService,
} from '../../src/index';
import { buildUtmUrl, inspectQueryUrl } from '../../../../apps/frontend/lib/utm';

function makeHumanSignals(overrides: Record<string, any> = {}) {
  return {
    ipAddress: '103.21.125.44',
    country: 'IN',
    city: 'Mumbai',
    region: 'MH',
    timezone: 'Asia/Kolkata',
    clientTimezone: 'Asia/Kolkata',
    hasTimezoneDelta: false,
    deviceType: 'mobile' as const,
    deviceBrand: 'Apple',
    os: 'iOS',
    browser: 'Safari',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    referrer: 'https://l.instagram.com/',
    isBot: false,
    isSpyService: false,
    isVpn: false,
    isTor: false,
    isp: 'Reliance Jio',
    language: 'en-IN',
    networkType: 'cellular' as const,
    connectionType: 'cellular',
    asn: '55836',
    asnOrg: 'Reliance Jio Infocomm',
    headers: { 'sec-fetch-site': 'cross-site' },
    queryParams: { fbclid: 'IwAR_real_123', utm_source: 'instagram', utm_id: 'cmp_42' },
    timestamp: new Date(),
    ...overrides,
  };
}

async function run() {
  console.log('--- Running Test 62: Expansion Catalogs, Firewalls, 100% Splits, Per-Rule Targets, Filter Lists & UTM ---');
  ClickVelocityService.resetForTests();

  // 1. Phase 9: Exhaustive Reference Catalogs
  const bundle = ReferenceCatalogService.getCatalogBundle();
  assert.strictEqual(bundle.counts.countries, 250, 'Must include all 250 ISO countries');
  assert.ok(bundle.counts.regions >= 4900, `Expected >=4900 regions, got ${bundle.counts.regions}`);
  assert.ok(bundle.counts.cities >= 148000, `Expected >=148000 cities, got ${bundle.counts.cities}`);
  assert.ok(bundle.counts.timezones >= 400, `Expected >=400 IANA timezones, got ${bundle.counts.timezones}`);
  assert.ok(bundle.counts.browsers >= 150, `Expected >=150 browsers/webviews, got ${bundle.counts.browsers}`);
  assert.ok(bundle.counts.languages >= 185, `Expected >=185 languages, got ${bundle.counts.languages}`);
  assert.ok(bundle.counts.os >= 45, `Expected >=45 OS versions, got ${bundle.counts.os}`);
  assert.ok(bundle.counts.deviceBrands >= 100, `Expected >=100 device brands, got ${bundle.counts.deviceBrands}`);
  assert.strictEqual(bundle.counts.connectionTypes, 12, 'Must expose 12 connection types');

  const usRegions = ReferenceCatalogService.searchRegions({ country: 'US', q: 'California' });
  assert.ok(usRegions.some((r) => r.value === 'CA'), 'Should find California (CA)');
  const inCities = ReferenceCatalogService.searchCities({ country: 'IN', q: 'Mumbai' });
  assert.ok(inCities.some((c) => c.value === 'Mumbai'), 'Should find Mumbai in India');

  // Optional Cached OSM/Photon Street Lookup (mocked fetch + 1 req/sec rate limit + memory cache hit)
  const origFetch = globalThis.fetch;
  let osmFetchCount = 0;
  try {
    (globalThis as any).fetch = async (url: string) => {
      osmFetchCount++;
      assert.ok(String(url).includes('photon.komoot.io/api/'));
      return {
        ok: true,
        json: async () => ({
          features: [
            {
              properties: {
                name: 'Connaught Place',
                street: 'Sansad Marg',
                city: 'New Delhi',
                state: 'Delhi',
                country: 'India',
                countrycode: 'in',
                postcode: '110001',
              },
            },
          ],
        }),
      } as any;
    };
    const osmFirst = await ReferenceCatalogService.searchOsmPlaces('Connaught Place Delhi', 5);
    assert.strictEqual(osmFirst.length, 1);
    assert.strictEqual(osmFirst[0].meta?.postcode, '110001');
    assert.strictEqual(osmFirst[0].meta?.city, 'New Delhi');
    assert.strictEqual(osmFetchCount, 1);

    // Repeat query must hit in-memory cache with zero additional fetch calls
    const osmCached = await ReferenceCatalogService.searchOsmPlaces('Connaught Place Delhi', 5);
    assert.strictEqual(osmCached.length, 1);
    assert.strictEqual(osmFetchCount, 1, 'Cached OSM query must not hit network again');

    // Immediate uncached distinct query must respect 1 req/sec ceiling
    const osmRateLimited = await ReferenceCatalogService.searchOsmPlaces('Canary Wharf London', 5);
    assert.strictEqual(osmRateLimited.length, 0);
    assert.strictEqual(osmFetchCount, 1, 'Rate limiter must suppress bursts > 1 req/sec');
  } finally {
    globalThis.fetch = origFetch;
  }

  // 2. SignalExtractor brand / connectionType / browser parsing + DecisionEngine conditions
  const parsedUa = SignalExtractor.parseClientCharacteristics(
    'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
  );
  assert.strictEqual(parsedUa.deviceBrand, 'Samsung');
  assert.strictEqual(parsedUa.browser, 'Samsung Browser');
  assert.strictEqual(parsedUa.deviceType, 'mobile');

  const satConn = SignalExtractor.resolveConnectionType('residential', 'residential', 'SpaceX Starlink');
  assert.strictEqual(satConn, 'satellite');

  const brandRuleRes = DecisionEngine.evaluate(
    {
      id: 'link_brand',
      fallbackUrl: 'https://safe.example.com',
      isActive: true,
      rules: [
        {
          id: 'r1',
          name: 'Samsung & UTM ID Rule',
          priority: 0,
          isActive: true,
          destinationUrl: 'https://offer.example.com/samsung',
          actionType: 'redirect_302',
          conditions: [
            { type: 'device_brand', operator: 'equals', value: 'Samsung' },
            { type: 'utm_id', operator: 'equals', value: 'cmp_42' },
            { type: 'custom_utm', operator: 'equals', key: 'sub_test', value: 'alpha' },
          ],
        },
      ],
    },
    makeHumanSignals({
      deviceBrand: 'Samsung',
      queryParams: { utm_id: 'cmp_42', sub_test: 'alpha' },
    })
  );
  assert.strictEqual(brandRuleRes.isFallback, false);
  assert.strictEqual(brandRuleRes.matchedRuleId, 'r1');

  // 3. Phase 10: All Advanced Firewall Flags + Grace Clicks
  const baseLink: any = {
    id: 'link_fw',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    rules: [
      {
        id: 'r_offer',
        name: 'Offer Rule',
        priority: 0,
        isActive: true,
        destinationUrl: 'https://offer.example.com/win',
        actionType: 'redirect_302',
        conditions: [],
      },
    ],
  };

  // Block IPv6 toggle
  const ipv6Drop = DecisionEngine.evaluate(
    { ...baseLink, blockIpv6: true },
    makeHumanSignals({ ipAddress: '2a03:2880:f003::1' })
  );
  assert.strictEqual(ipv6Drop.isFallback, true);
  assert.ok(ipv6Drop.filterSummary?.includes('Block IPv6'));

  // Block without ISP
  const noIspDrop = DecisionEngine.evaluate(
    { ...baseLink, blockWithoutIsp: true },
    makeHumanSignals({ isp: undefined, asnOrg: undefined })
  );
  assert.strictEqual(noIspDrop.isFallback, true);

  // Block blank referrer
  const blankRefDrop = DecisionEngine.evaluate(
    { ...baseLink, blockBlankReferrer: true },
    makeHumanSignals({ referrer: '' })
  );
  assert.strictEqual(blankRefDrop.isFallback, true);

  // Timezone mismatch flag
  const tzDrop = DecisionEngine.evaluate(
    { ...baseLink, timezoneMismatchFlag: true },
    makeHumanSignals({ hasTimezoneDelta: true, clientTimezone: 'UTC' })
  );
  assert.strictEqual(tzDrop.isFallback, true);

  // Referrer allow_only policy
  const refBlocked = DecisionEngine.evaluate(
    { ...baseLink, referrerFilterMode: 'allow_only', referrerDomains: ['facebook.com'] },
    makeHumanSignals({ referrer: 'https://google.com/search' })
  );
  assert.strictEqual(refBlocked.isFallback, true);
  const refAllowed = DecisionEngine.evaluate(
    { ...baseLink, referrerFilterMode: 'allow_only', referrerDomains: ['facebook.com'] },
    makeHumanSignals({ referrer: 'https://l.facebook.com/' })
  );
  assert.strictEqual(refAllowed.isFallback, false);

  // Required UTMs + block_403 defaultAction
  const utmDrop403 = DecisionEngine.evaluate(
    { ...baseLink, requiredUtmKeys: ['utm_source', 'fbclid'], defaultAction: 'block_403' },
    makeHumanSignals({ queryParams: { utm_source: 'meta' } })
  );
  assert.strictEqual(utmDrop403.isFallback, true);
  assert.strictEqual(utmDrop403.responseStatus, 403);

  // Unclassified visitor (no matching rules) with defaultAction: 'block_403' also returns 403
  const unclassifiedDrop403 = DecisionEngine.evaluate(
    { ...baseLink, rules: [], defaultAction: 'block_403' },
    makeHumanSignals()
  );
  assert.strictEqual(unclassifiedDrop403.isFallback, true);
  assert.strictEqual(unclassifiedDrop403.responseStatus, 403);

  // Grace / Warmup Clicks: safe_first mode (clicks 1..2 safe, click 3 target)
  assert.strictEqual(
    DecisionEngine.evaluate({ ...baseLink, gracePeriodClicks: 2, gracePeriodMode: 'safe_first' }, makeHumanSignals({ linkGraceCount: 1 })).isFallback,
    true
  );
  assert.strictEqual(
    DecisionEngine.evaluate({ ...baseLink, gracePeriodClicks: 2, gracePeriodMode: 'safe_first' }, makeHumanSignals({ linkGraceCount: 3 })).isFallback,
    false
  );

  // Grace / Warmup Clicks: allow_before_filter waives blockIpv6 for click #1, enforces on #3
  assert.strictEqual(
    DecisionEngine.evaluate(
      { ...baseLink, blockIpv6: true, gracePeriodClicks: 2, gracePeriodMode: 'allow_before_filter' },
      makeHumanSignals({ ipAddress: '2a03:2880:f003::1', linkGraceCount: 1 })
    ).isFallback,
    false
  );
  assert.strictEqual(
    DecisionEngine.evaluate(
      { ...baseLink, blockIpv6: true, gracePeriodClicks: 2, gracePeriodMode: 'allow_before_filter' },
      makeHumanSignals({ ipAddress: '2a03:2880:f003::1', linkGraceCount: 3 })
    ).isFallback,
    true
  );

  // 4. Phase 11: Deterministic Cumulative 100% Traffic Splitting (0% accidental fallback leakage)
  const splitLink: any = {
    id: 'link_split',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    rules: [
      {
        id: 'split_a',
        name: 'Offer A 50%',
        priority: 0,
        isActive: true,
        splitGroup: 'ab_hero',
        weight: 50,
        destinationUrl: 'https://offer-a.example.com',
        actionType: 'redirect_302',
        conditions: [],
      },
      {
        id: 'split_b',
        name: 'Offer B 50%',
        priority: 1,
        isActive: true,
        splitGroup: 'ab_hero',
        weight: 50,
        destinationUrl: 'https://offer-b.example.com',
        actionType: 'redirect_302',
        conditions: [],
      },
    ],
  };

  let countA = 0;
  let countB = 0;
  let countFallback = 0;
  for (let i = 0; i < 10000; i++) {
    const res = DecisionEngine.evaluate(splitLink, makeHumanSignals({ ipAddress: `103.${Math.floor(i / 65025) + 1}.${Math.floor((i % 65025) / 255)}.${i % 255}` }));
    if (res.isFallback) countFallback++;
    else if (res.matchedRuleId === 'split_a') countA++;
    else if (res.matchedRuleId === 'split_b') countB++;
  }
  assert.strictEqual(countFallback, 0, '50/50 cumulative split group must leak 0 requests to fallback');
  assert.ok(Math.abs(countA - 5000) <= 200, `Expected 50% (+/-2%) out of 10,000, got A=${countA}`);
  assert.ok(Math.abs(countB - 5000) <= 200, `Expected 50% (+/-2%) out of 10,000, got B=${countB}`);

  // 30 / 30 / 40 three-way split across 10,000 simulated visitors
  const split3Way: any = {
    id: 'link_split_3way',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    rules: [
      { id: 's1', name: 'V1 30%', priority: 0, isActive: true, splitGroup: 'g3', weight: 30, destinationUrl: 'https://o1.example.com', actionType: 'redirect_302', conditions: [] },
      { id: 's2', name: 'V2 30%', priority: 1, isActive: true, splitGroup: 'g3', weight: 30, destinationUrl: 'https://o2.example.com', actionType: 'redirect_302', conditions: [] },
      { id: 's3', name: 'V3 40%', priority: 2, isActive: true, splitGroup: 'g3', weight: 40, destinationUrl: 'https://o3.example.com', actionType: 'redirect_302', conditions: [] },
    ],
  };
  let s1 = 0, s2 = 0, s3 = 0, sFb = 0;
  for (let i = 0; i < 10000; i++) {
    const r = DecisionEngine.evaluate(split3Way, makeHumanSignals({ ipAddress: `172.16.${Math.floor(i / 255)}.${i % 255}` }));
    if (r.isFallback) sFb++;
    else if (r.matchedRuleId === 's1') s1++;
    else if (r.matchedRuleId === 's2') s2++;
    else if (r.matchedRuleId === 's3') s3++;
  }
  assert.strictEqual(sFb, 0, '30/30/40 cumulative split must leak 0 visitors');
  assert.ok(Math.abs(s1 - 3000) <= 200, `Expected ~30% for s1, got ${s1}/10000`);
  assert.ok(Math.abs(s2 - 3000) <= 200, `Expected ~30% for s2, got ${s2}/10000`);
  assert.ok(Math.abs(s3 - 4000) <= 200, `Expected ~40% for s3, got ${s3}/10000`);

  // Determinism check for identical visitor
  const v1 = DecisionEngine.evaluate(splitLink, makeHumanSignals({ ipAddress: '49.36.120.88' })).matchedRuleId;
  const v2 = DecisionEngine.evaluate(splitLink, makeHumanSignals({ ipAddress: '49.36.120.88' })).matchedRuleId;
  assert.strictEqual(v1, v2, 'Same visitor must deterministically receive identical split variant');

  // Assert >100% split allocation validation rejects in TrafficRulesService.createRule
  const dbAny: any = prisma;
  const origFindLink = dbAny.trafficLink.findFirst;
  const origFindRules = dbAny.trafficRule.findMany;
  const origQueryRaw = dbAny.$queryRawUnsafe;
  try {
    dbAny.trafficLink.findFirst = async () => ({
      id: 'link_budget',
      userId: 'user_budget',
      slug: 'budget',
      fallbackUrl: 'https://safe.example.com',
      rules: [],
    });
    dbAny.trafficRule.findMany = async () => [{ id: 'existing_50', weight: 60 }];
    await assert.rejects(
      async () => {
        await TrafficRulesService.createRule('user_budget', {
          linkId: 'link_budget',
          name: 'Overflow Split',
          destinationUrl: 'https://offer.example.com',
          splitGroup: 'ab_hero',
          weight: 50,
          conditions: [],
        });
      },
      /exceeds 100%/
    );

    // 7. Phase 14+: Verify all Analytics Dimensions SQL aggregator & ratio calculation (16 core + 16 enriched = 32)
    const allDims = [
      'date', 'time', 'days', 'flows', 'countries', 'cities', 'devices', 'os',
      'browsers', 'brands', 'languages', 'timezones', 'connection_type', 'request_type', 'filters', 'domains',
      'utm_source', 'utm_medium', 'utm_campaign', 'ad_network', 'resolutions', 'landing_pages', 'connection_speed', 'device_model'
    ];
    let capturedQueries: string[] = [];
    dbAny.$queryRawUnsafe = async (sql: string) => {
      capturedQueries.push(sql);
      return [{ dimension_key: 'test_val', hosts: 8, hits: 10, filtered: 2, passed: 8 }];
    };
    for (const dim of allDims) {
      const res = await TrafficAnalyticsService.getLinkDimensionAnalytics('link_budget', 'user_budget', dim);
      assert.strictEqual(res.dimension, dim);
      assert.strictEqual(res.availableDimensions.length, 32);
      assert.strictEqual(res.rows[0].ratio, 20);
      assert.strictEqual(res.rows[0].hosts, 8);
      assert.strictEqual(res.rows[0].hits, 10);
    }
    assert.strictEqual(capturedQueries.length, allDims.length);
  } finally {
    dbAny.trafficLink.findFirst = origFindLink;
    dbAny.trafficRule.findMany = origFindRules;
    dbAny.$queryRawUnsafe = origQueryRaw;
  }

  // 5. Phase 12: Per-Rule Multi-Source Target Delivery (local_file & hosted_html)
  const localTargetRes = DecisionEngine.evaluate(
    {
      id: 'link_target_modes',
      fallbackUrl: 'https://safe.example.com',
      isActive: true,
      rules: [
        {
          id: 'r_local',
          name: 'Local PHP Offer File',
          priority: 0,
          isActive: true,
          destinationUrl: 'https://target-page.internal',
          targetSourceMode: 'local_file',
          targetLocalPath: 'offer.html',
          actionType: 'rewrite',
          conditions: [],
        },
      ],
    },
    makeHumanSignals()
  );
  assert.strictEqual(localTargetRes.isFallback, false);
  assert.strictEqual(localTargetRes.targetSourceMode, 'local_file');
  assert.strictEqual(localTargetRes.targetLocalPath, 'offer.html');

  const hostedTargetRes = DecisionEngine.evaluate(
    {
      id: 'link_hosted_target',
      fallbackUrl: 'https://safe.example.com',
      isActive: true,
      rules: [
        {
          id: 'r_hosted',
          name: 'Hosted Offer 200',
          priority: 0,
          isActive: true,
          destinationUrl: 'https://target-page.internal',
          targetSourceMode: 'hosted_html',
          targetHtml: '<html><body><h1>Target Landing Page</h1></body></html>',
          actionType: 'proxy_target_offer',
          conditions: [],
        },
      ],
    },
    makeHumanSignals()
  );
  assert.strictEqual(hostedTargetRes.isFallback, false);
  assert.strictEqual(hostedTargetRes.targetSourceMode, 'hosted_html');
  assert.ok(hostedTargetRes.targetHtml?.includes('Target Landing Page'));

  // 6. Phase 13: Attached Filter Lists (ALLOWLIST / BLACKLIST + IP validation)
  const cidrVal = FilterListsService.validateIpsAndCidrs(['198.51.100.1', '2a03:2880::/32', '999.999.1.1']);
  assert.deepStrictEqual(cidrVal.validIps, ['198.51.100.1', '2a03:2880::/32']);
  assert.deepStrictEqual(cidrVal.invalidEntries, ['999.999.1.1']);

  const flBlocked = ThreatIntelligenceService.checkThreat(
    makeHumanSignals({ ipAddress: '203.0.113.44' }),
    {},
    [],
    [{ name: 'Bad Subnets', listType: 'BLACKLIST', ips: ['203.0.113.0/24'], isActive: true }]
  );
  assert.strictEqual(flBlocked.isThreat, true);

  const flWhitelisted = ThreatIntelligenceService.checkThreat(
    makeHumanSignals({ ipAddress: '203.0.113.44' }),
    {},
    [],
    [
      { name: 'QA Office Allow', listType: 'ALLOWLIST', ips: ['203.0.113.44'], isActive: true },
      { name: 'Bad Subnets', listType: 'BLACKLIST', ips: ['203.0.113.0/24'], isActive: true },
    ]
  );
  assert.strictEqual(flWhitelisted.isWhitelisted, true);
  assert.strictEqual(flWhitelisted.isThreat, false);

  await assert.rejects(async () => {
    await FilterListsService.listFilterLists('');
  }, /Unauthorized/);

  // 7. Phase 15: UTM Builder & Query Explorer Pure Helper Tests
  const utmOut = buildUtmUrl({
    websiteUrl: 'https://shop.example.com/deals',
    utmId: '{{campaign.id}}',
    utmSource: 'Meta Ads',
    utmMedium: 'Paid Social',
    utmCampaign: 'Winter Launch 2026',
    customParams: [{ key: 'sub1', value: 'Hero Banner' }],
    lowercaseValues: true,
    replaceSpacesWith: '_',
  });
  assert.strictEqual(utmOut.valid, true);
  assert.ok(utmOut.finalUrl.includes('utm_id={{campaign.id}}'), 'Dynamic macro must remain unmangled');
  assert.ok(utmOut.finalUrl.includes('utm_source=meta_ads'));
  assert.ok(utmOut.finalUrl.includes('utm_campaign=winter_launch_2026'));
  assert.ok(utmOut.finalUrl.includes('sub1=hero_banner'));

  const inspected = inspectQueryUrl(utmOut.finalUrl);
  assert.strictEqual(inspected.valid, true);
  assert.ok(inspected.params.some((p) => p.key === 'utm_source' && p.value === 'meta_ads'));

  // 8. Verify client-side SVG QR generation for UTM links
  const qrSvg = await QRCode.toString(utmOut.finalUrl, { type: 'svg' });
  assert.ok(qrSvg.includes('<svg') && qrSvg.includes('</svg>'), 'Must generate valid SVG QR markup');

  // 9. Verify WordPress Plugin PHP output passes real PHP 8.2 syntax lint (`php -l`)
  const zip = WordPressPluginBuilderService.buildPluginZip({
    slug: 'test-offer',
    linkName: 'Test Offer',
    evaluateUrl: 'https://api.180trafficdirector.pro/r/evaluate/test-offer',
  });
  const tmpPhp = path.join(os.tmpdir(), `td_wp_test_${Date.now()}.php`);
  // Extract inline PHP file content cleanly from stored PKZIP payload
  const marker = Buffer.from('<?php');
  const startIdx = zip.buffer.indexOf(marker);
  const endMarker = Buffer.from('=== 180 Traffic Director Edge Connector');
  const readmeHeaderIdx = zip.buffer.indexOf(endMarker);
  assert.ok(startIdx > 0 && readmeHeaderIdx > startIdx);
  // Find ZIP central/local header before readme by trimming trailing binary header bytes
  const phpSource = zip.buffer.subarray(startIdx, zip.buffer.lastIndexOf(Buffer.from('}, 1);\n')) + 7).toString('utf8');
  fs.writeFileSync(tmpPhp, phpSource, 'utf8');
  try {
    const lintOut = execFileSync('php', ['-l', tmpPhp], { encoding: 'utf8' });
    assert.ok(lintOut.includes('No syntax errors detected'), `PHP lint failed: ${lintOut}`);
  } finally {
    try { fs.unlinkSync(tmpPhp); } catch {}
  }

  console.log('ALL TEST 62 CHECKS PASSED!');
}

run().catch((err) => {
  console.error('Test 62 failed:', err);
  process.exit(1);
});
