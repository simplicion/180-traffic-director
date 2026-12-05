import { DecisionEngine, SignalExtractor, EvaluatableLink } from '../../src';

async function runSuite39() {
  console.log('--- Running Test Suite 39: Enterprise Rule Engine, Schedules, CIDR, ASN & Attribution Rules ---');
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

  // Build base human signals (Meta Ads, IN, Jio 49.36.120.45, fbclid, cross-site)
  const makeSignals = (overrides: Record<string, any> = {}, ts?: Date) => {
    const sig = SignalExtractor.extractFromRequest({
      headers: {
        'user-agent': overrides.userAgent ?? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 [FBAN/FBIOS]',
        'referer': overrides.referer ?? 'https://l.facebook.com/',
        'x-td-visitor-ip': overrides.ip ?? '49.36.120.45',
        'sec-fetch-site': overrides.secFetchSite ?? 'cross-site',
        'accept-language': 'en-IN,en;q=0.9',
      },
      query: overrides.query ?? {
        fbclid: 'IwAR_real_click_99',
        utm_source: 'fb',
        utm_campaign: 'scale_q4',
        zip: '110045',
      },
      body: {
        touchPoints: overrides.touchPoints ?? 5,
      },
    });
    if (ts) sig.timestamp = ts;
    if (overrides.asn) sig.asn = overrides.asn;
    if (overrides.asnOrg !== undefined) sig.asnOrg = overrides.asnOrg;
    if (overrides.postalCode) sig.postalCode = overrides.postalCode;
    return sig;
  };

  const makeLink = (conditions: any[]): EvaluatableLink => ({
    id: 'link_39',
    fallbackUrl: 'https://safe.example.com',
    isActive: true,
    datacenterBlocked: false,
    threatFeeds: {
      meta_reviewers: false,
      google_compliance: false,
      tiktok_qa: false,
      spy_scrapers: false,
      tor_network: false,
      cloud_datacenters: false,
    },
    rules: [
      {
        id: 'rule_1',
        name: 'Enterprise Test Rule',
        priority: 0,
        isActive: true,
        destinationUrl: 'https://offer.example.com',
        actionType: 'proxy_target_offer',
        conditions,
      },
    ],
  });

  // 1. Time Range Schedule Targeting (Fixed from previously always returning false!)
  // Wednesday 2026-12-09 10:30:00 UTC = 16:00:00 IST (Asia/Kolkata)
  const wedDaytimeIst = new Date('2026-12-09T10:30:00.000Z');
  const sunMidnightIst = new Date('2026-12-06T20:00:00.000Z'); // Monday 01:30 IST
  const satAfternoonUtc = new Date('2026-12-05T14:00:00.000Z'); // Saturday 14:00 UTC

  check(
    'time_range matches Mon-Fri 09:00-22:00 Asia/Kolkata on Wednesday 16:00 IST',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'time_range', operator: 'equals', value: 'Mon-Fri 09:00-22:00 Asia/Kolkata' }]),
      makeSignals({}, wedDaytimeIst)
    ).isFallback
  );
  check(
    'time_range blocks Mon-Fri 09:00-22:00 Asia/Kolkata at 01:30 IST',
    DecisionEngine.evaluate(
      makeLink([{ type: 'time_range', operator: 'equals', value: 'Mon-Fri 09:00-22:00 Asia/Kolkata' }]),
      makeSignals({}, sunMidnightIst)
    ).isFallback
  );
  check(
    'time_range supports named preset "weekend" and "afternoon"',
    !DecisionEngine.evaluate(
      makeLink([
        { type: 'time_range', operator: 'equals', value: 'weekend' },
        { type: 'time_range', operator: 'equals', value: 'afternoon' },
      ]),
      makeSignals({}, satAfternoonUtc)
    ).isFallback
  );
  check(
    'time_range supports overnight window 22:00-06:00 Asia/Kolkata',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'time_range', operator: 'equals', value: '22:00-06:00 Asia/Kolkata' }]),
      makeSignals({}, sunMidnightIst)
    ).isFallback
  );

  // 2. IP Address CIDR Subnet Matching
  check(
    'ip_address matches CIDR subnet 49.36.0.0/16 with in operator',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'ip_address', operator: 'in', value: '103.21.244.0/22, 49.36.0.0/16' }]),
      makeSignals({ ip: '49.36.120.45' })
    ).isFallback
  );
  check(
    'ip_address not_in excludes CIDR subnet cleanly',
    DecisionEngine.evaluate(
      makeLink([{ type: 'ip_address', operator: 'not_in', value: '49.36.0.0/16' }]),
      makeSignals({ ip: '49.36.120.45' })
    ).isFallback
  );

  // 3. ASN Provider Numeric + Org Matching
  const metaAsnSignals = makeSignals({ ip: '31.13.64.5' });
  metaAsnSignals.asn = '32934';
  metaAsnSignals.asnOrg = 'META';

  check(
    'asn_provider matches numeric 32934 and AS32934 as well as META',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'asn_provider', operator: 'in', value: 'AS32934,AWS' }]),
      metaAsnSignals
    ).isFallback &&
    DecisionEngine.evaluate(
      makeLink([{ type: 'asn_provider', operator: 'not_equals', value: 'META' }]),
      metaAsnSignals
    ).isFallback
  );

  // 4. Postal Code Numeric Ranges & Case-Insensitive query_param
  check(
    'geo_postal_code matches numeric range 110001-110099 with between & in',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'geo_postal_code', operator: 'between', value: '110001-110099' }]),
      makeSignals({ postalCode: '110045' })
    ).isFallback &&
    !DecisionEngine.evaluate(
      makeLink([{ type: 'geo_postal_code', operator: 'in', value: '400001, 110001-110099' }]),
      makeSignals({ postalCode: '110045' })
    ).isFallback
  );

  check(
    'query_param performs case-insensitive key lookup (FBCLID vs fbclid)',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'query_param', key: 'FBCLID', operator: 'exists', value: '' }]),
      makeSignals()
    ).isFallback
  );

  // 5. New Enterprise Attribution & Fraud Rules
  const paidMetaRule = makeLink([
    { type: 'traffic_channel', operator: 'in', value: 'Meta Ads,Instagram' },
    { type: 'click_id', operator: 'equals', value: 'any' },
    { type: 'utm_source', operator: 'equals', value: 'fb' },
    { type: 'utm_campaign', operator: 'equals', value: 'scale_q4' },
    { type: 'referrer_domain', operator: 'equals', value: 'l.facebook.com' },
    { type: 'sec_fetch_site', operator: 'equals', value: 'cross-site' },
    { type: 'fraud_score', operator: 'less_than', value: '25' },
  ]);

  check('Matches full Meta Paid Click + Attribution + Low Risk Score rule', !DecisionEngine.evaluate(paidMetaRule, makeSignals()).isFallback);

  // Organic user without fbclid -> must fall back!
  check(
    'Rejects visitor missing click_id / wrong channel to Safe Page',
    DecisionEngine.evaluate(
      paidMetaRule,
      makeSignals({ referer: 'https://www.google.com/', query: {}, secFetchSite: 'none' })
    ).isFallback
  );

  // High fraud score bot -> matches fraud_score >= 70
  const botSignal = makeSignals({
    userAgent: 'HeadlessChrome/120.0',
    ip: '54.180.10.2',
    referer: '',
    query: {},
    secFetchSite: 'none',
    touchPoints: 0,
  });
  check(
    'fraud_score greater_than 70 identifies headless datacenter bot',
    !DecisionEngine.evaluate(
      makeLink([{ type: 'fraud_score', operator: 'greater_than', value: '70' }]),
      botSignal
    ).isFallback
  );

  console.log(`\n========================================================================`);
  console.log(`  SUITE 39 COMPLETE: ${passed}/${passed + failed} TESTS PASSED`);
  console.log(`========================================================================`);
  if (failed > 0) process.exit(1);
}

runSuite39().catch((err) => {
  console.error('Suite 39 fatal error:', err);
  process.exit(1);
});
