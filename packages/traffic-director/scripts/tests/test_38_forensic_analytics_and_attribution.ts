import { prisma } from '@workspace/db';
import {
  SignalExtractor,
  AttributionClassifier,
  TrafficAnalyticsService,
} from '../../src';

async function runSuite38() {
  console.log('--- Running Test Suite 38: Forensic Analytics v2, Attribution & Heatmap E2E ---');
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

  // 1. AttributionClassifier & SignalExtractor Unit Checks
  const metaSignals = SignalExtractor.extractFromRequest({
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 [FBAN/FBIOS]',
      'referer': 'https://l.facebook.com/',
      'x-forwarded-host': 'ecommerce.180trafficdirector.pro',
      'x-td-visitor-ip': '49.36.120.45',
      'accept-language': 'en-IN,en;q=0.9',
    },
    query: {
      fbclid: 'IwAR_test_click_123',
      utm_source: 'fb',
      utm_medium: 'paid_social',
      utm_campaign: 'diwali_scale',
      ad_id: 'ad_991',
      campaign_id: 'cmp_771',
    },
    body: {
      touchPoints: 5,
      integrationMethod: 'subdomain',
    },
  });

  const metaAttr = AttributionClassifier.classifySource(metaSignals);
  check('Classifies Meta Ads from fbclid & l.facebook.com', metaAttr.trafficChannel === 'Meta Ads' && metaAttr.referrerDomain === 'l.facebook.com');
  check('Extracts ClickID, UTMs, and Ad/Campaign IDs', metaAttr.clickIdType === 'fbclid' && metaAttr.utmCampaign === 'diwali_scale' && metaAttr.adId === 'ad_991' && metaAttr.campaignId === 'cmp_771');
  check('Captures entryDomain & integrationMethod', metaSignals.entryDomain === 'ecommerce.180trafficdirector.pro' && metaSignals.integrationMethod === 'subdomain');

  const igSignals = SignalExtractor.extractFromRequest({
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Instagram 310.0.0.0',
      'referer': 'https://l.instagram.com/',
      'x-td-visitor-ip': '49.36.120.46',
    },
    query: { fbclid: 'ig_click_1' },
    body: {},
  });
  check('Sub-classifies Instagram In-App / l.instagram.com as Instagram', AttributionClassifier.classifySource(igSignals).trafficChannel === 'Instagram');

  const googleSignals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'Mozilla/5.0 Chrome/130.0', 'x-td-visitor-ip': '106.51.12.10' },
    query: { gclid: 'CjwKCA_google_1', utm_source: 'google' },
    body: {},
  });
  check('Classifies Google Ads from gclid', AttributionClassifier.classifySource(googleSignals).trafficChannel === 'Google Ads');

  const organicSignals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'Mozilla/5.0 Chrome/130.0', 'referer': 'https://www.google.com/', 'x-td-visitor-ip': '106.51.12.11' },
    query: {},
    body: {},
  });
  check('Classifies Organic Search from google.com without ClickID', AttributionClassifier.classifySource(organicSignals).trafficChannel === 'Organic Search');

  const botSignals = SignalExtractor.extractFromRequest({
    headers: { 'user-agent': 'HeadlessChrome/120.0.0.0', 'x-td-visitor-ip': '54.180.10.2' },
    query: {},
    body: { isWebdriver: true, gpuRenderer: 'Google SwiftShader' },
  });
  check('Classifies datacenter + headless without referrer as Bot / Automated Probe', AttributionClassifier.classifySource(botSignals).trafficChannel === 'Bot / Automated Probe');

  // Fraud score checks
  const humanScore = AttributionClassifier.computeFraudScore(metaSignals, false);
  const botScore = AttributionClassifier.computeFraudScore(botSignals, true);
  check('FraudScore rewards clean ClickID human (0) and flags headless datacenter bot (>=90)', humanScore === 0 && botScore >= 90, `human=${humanScore}, bot=${botScore}`);

  // 2. Database Integration Test (Record -> Aggregate -> Filter -> Cleanup)
  const testSlug = `test-analytics-v2-${Date.now()}`;
  const tempUser = await prisma.user.create({
    data: {
      name: 'Analytics v2 Test User',
      email: `analytics_v2_${Date.now()}@example.com`,
    },
  });
  const createdLink = await prisma.trafficLink.create({
    data: {
      userId: tempUser.id,
      name: 'Analytics v2 E2E Link',
      slug: testSlug,
      fallbackUrl: 'https://safe.example.com',
      isActive: true,
    },
  });

  try {
    // Hit 1: Unique Meta Ads human -> Target Offer
    await TrafficAnalyticsService.recordTrafficLog(
      createdLink.id,
      {
        matchedRuleId: null,
        matchedRuleName: 'IN Mobile Ad Traffic',
        destinationUrl: 'https://offer.example.com',
        actionType: 'proxy_target_offer',
        isFallback: false,
        evaluationLatencyMs: 2,
        signals: metaSignals,
      },
      metaSignals
    );

    // Hit 2: Repeat Meta Ads hit (same visitorHash) -> Target Offer
    await TrafficAnalyticsService.recordTrafficLog(
      createdLink.id,
      {
        matchedRuleId: null,
        matchedRuleName: 'IN Mobile Ad Traffic',
        destinationUrl: 'https://offer.example.com',
        actionType: 'proxy_target_offer',
        isFallback: false,
        evaluationLatencyMs: 3,
        signals: metaSignals,
      },
      metaSignals
    );

    // Hit 3: Headless Datacenter Bot -> Safe Page
    await TrafficAnalyticsService.recordTrafficLog(
      createdLink.id,
      {
        matchedRuleId: null,
        matchedRuleName: null,
        destinationUrl: 'https://safe.example.com',
        actionType: 'proxy_safe_page',
        isFallback: true,
        threatBlocked: true,
        threatReason: 'Headless Webdriver + AWS ASN',
        evaluationLatencyMs: 1,
        signals: botSignals,
      },
      botSignals
    );

    const analytics = await TrafficAnalyticsService.getLinkAnalytics(tempUser.id, createdLink.id, {
      timeRange: 'all',
    });

    check('Analytics v2 KPIs count total=3, unique=2, repeat=1, target=2, safe=1, bot=1', (
      analytics.kpis.totalViews === 3 &&
      analytics.kpis.uniqueViews === 2 &&
      analytics.kpis.repeatViews === 1 &&
      analytics.kpis.targetViews === 2 &&
      analytics.kpis.safeViews === 1 &&
      analytics.kpis.botViews === 1
    ), JSON.stringify(analytics.kpis));

    check('Analytics v2 calculates ClickID rate (~66.7%) & P95 latency', analytics.kpis.attributedClickIdRate > 60 && analytics.kpis.p95LatencyMs >= 2);
    check('All Time with <=48h span auto-buckets into hourly timeseries without trailing future day drop', analytics.timeseries.length >= 1 && analytics.timeseries[0].time.includes('T'));
    check('Populates sourceAttribution for Meta Ads & Bot / Automated Probe', (analytics.sourceAttribution?.length || 0) >= 2);
    check('Populates ispBreakdown, ruleDeliveryBreakdown & hourlyHeatmap', (analytics.ispBreakdown?.length || 0) >= 1 && (analytics.ruleDeliveryBreakdown?.length || 0) >= 1 && (analytics.hourlyHeatmap?.length || 0) >= 1);

    // Filtered logs checks
    const uniqueLogs = await TrafficAnalyticsService.getLogs(tempUser.id, {
      linkId: createdLink.id,
      uniqueOnly: true,
      trafficChannel: 'Meta Ads',
    });
    check('getLogs filters by uniqueOnly + trafficChannel cleanly', uniqueLogs.logs.length === 1 && uniqueLogs.logs[0].utmCampaign === 'diwali_scale');

    const highRiskLogs = await TrafficAnalyticsService.getLogs(tempUser.id, {
      linkId: createdLink.id,
      minFraudScore: 70,
    });
    check('getLogs filters by minFraudScore >= 70 cleanly', highRiskLogs.logs.length === 1 && highRiskLogs.logs[0].isBot === true);
  } finally {
    await prisma.trafficLink.delete({ where: { id: createdLink.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: tempUser.id } }).catch(() => {});
    await prisma.$disconnect();
  }

  console.log(`\n========================================================================`);
  console.log(`  SUITE 38 COMPLETE: ${passed}/${passed + failed} TESTS PASSED`);
  console.log(`========================================================================`);
  if (failed > 0) process.exit(1);
}

runSuite38().catch((err) => {
  console.error('Suite 38 fatal error:', err);
  process.exit(1);
});
