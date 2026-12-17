import assert from 'assert';
import {
  AD_NETWORK_CATALOG,
  ALL_AD_CLICK_ID_PARAMS,
  AttributionClassifier,
  ReferenceCatalogService,
  isAllowedTrafficSourcePreset,
  getAdNetworkPreset,
  TrafficLinksService,
  ExtractedSignals,
} from '../../src/index';
import { prisma } from '@workspace/db';
import { FRONTEND_AD_NETWORKS } from '../../../../apps/frontend/app/(platform)/(traffic-director-app)/_components/AdNetworkCatalog';

function makeSignals(overrides: Partial<ExtractedSignals> = {}): ExtractedSignals {
  return {
    ipAddress: '103.21.125.44',
    country: 'IN',
    deviceType: 'mobile',
    os: 'iOS',
    browser: 'Safari',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)',
    referrer: '',
    isBot: false,
    language: 'en-IN',
    networkType: 'cellular',
    headers: {},
    queryParams: {},
    timestamp: new Date(),
    ...overrides,
  };
}

async function run() {
  console.log('=== Running Test 64: Unified Ad Networks Catalog & Attribution ===');

  assert(AD_NETWORK_CATALOG.length >= 40, `Expected >= 40 ad networks, got ${AD_NETWORK_CATALOG.length}`);
  assert(ALL_AD_CLICK_ID_PARAMS.length >= 15, 'Expected >= 15 click ID params');

  const backendIds = AD_NETWORK_CATALOG.map((n) => n.id);
  const frontendIds = FRONTEND_AD_NETWORKS.map((n) => n.id);
  assert.strictEqual(new Set(backendIds).size, backendIds.length, 'Duplicate backend network IDs found');
  assert.deepStrictEqual(frontendIds, backendIds, 'Frontend FRONTEND_AD_NETWORKS must match backend AD_NETWORK_CATALOG 1:1');

  for (const id of ['meta_ads', 'google_ads', 'tiktok_ads', 'snapchat_ads', 'taboola', 'outbrain', 'mgid', 'pinterest_ads', 'reddit_ads', 'microsoft_ads', 'propellerads', 'zeropark', 'exoclick', 'amazon_ads', 'yandex_direct', 'affiliate_s2s']) {
    assert(isAllowedTrafficSourcePreset(id), `Expected preset ${id} to be allowed`);
    assert.strictEqual(getAdNetworkPreset(id).id, id);
  }
  assert.strictEqual(isAllowedTrafficSourcePreset('unknown_junk_999'), false);

  const bundle = ReferenceCatalogService.getCatalogBundle();
  assert.strictEqual(bundle.adNetworks.length, AD_NETWORK_CATALOG.length);

  // Verify attribution classification across diverse ad networks
  const cases: Array<{ name: string; signals: Partial<ExtractedSignals>; expectedChannel: string; expectedClickType?: string }> = [
    { name: 'Meta fbclid', signals: { queryParams: { fbclid: 'IwAR123' } }, expectedChannel: 'Meta Ads', expectedClickType: 'fbclid' },
    { name: 'Instagram ref', signals: { referrer: 'https://l.instagram.com/' }, expectedChannel: 'Instagram' },
    { name: 'Google gclid', signals: { queryParams: { gclid: 'EAIaIQ123' } }, expectedChannel: 'Google Ads', expectedClickType: 'gclid' },
    { name: 'TikTok ttclid', signals: { queryParams: { ttclid: 'tt999' } }, expectedChannel: 'TikTok Ads', expectedClickType: 'ttclid' },
    { name: 'Taboola tblci', signals: { queryParams: { tblci: 'GiA888' } }, expectedChannel: 'Taboola', expectedClickType: 'tblci' },
    { name: 'Outbrain ob_click_id', signals: { queryParams: { ob_click_id: 'ob456' } }, expectedChannel: 'Outbrain', expectedClickType: 'ob_click_id' },
    { name: 'MGID mgclid', signals: { queryParams: { mgclid: 'mg777' } }, expectedChannel: 'MGID', expectedClickType: 'mgclid' },
    { name: 'Pinterest epik', signals: { queryParams: { epik: 'dj0yJnU9' } }, expectedChannel: 'Pinterest Ads', expectedClickType: 'epik' },
    { name: 'Reddit rdt_cid', signals: { queryParams: { rdt_cid: 'rdt_123' } }, expectedChannel: 'Reddit Ads', expectedClickType: 'rdt_cid' },
    { name: 'Microsoft msclkid', signals: { queryParams: { msclkid: 'ms123' } }, expectedChannel: 'Microsoft Ads', expectedClickType: 'msclkid' },
    { name: 'LinkedIn li_fat_id', signals: { queryParams: { li_fat_id: 'li456' } }, expectedChannel: 'LinkedIn Ads', expectedClickType: 'li_fat_id' },
    { name: 'X/Twitter twclid', signals: { queryParams: { twclid: 'tw456' } }, expectedChannel: 'X / Twitter Ads', expectedClickType: 'twclid' },
    { name: 'Snapchat scid', signals: { queryParams: { scid: 'sc999' } }, expectedChannel: 'Snapchat Ads', expectedClickType: 'scid' },
    { name: 'Yandex yclid', signals: { queryParams: { yclid: 'yc123' } }, expectedChannel: 'Yandex Direct', expectedClickType: 'yclid' },
    { name: 'Affiliate click_id', signals: { queryParams: { click_id: 'sub_abc_99' } }, expectedChannel: 'Affiliate / S2S', expectedClickType: 'click_id' },
    { name: 'PropellerAds ref', signals: { referrer: 'https://propellerads.com/click' }, expectedChannel: 'PropellerAds' },
    { name: 'Organic Bing', signals: { referrer: 'https://www.bing.com/search?q=test' }, expectedChannel: 'Organic Search' },
    { name: 'Bot probe', signals: { isBot: true, networkType: 'datacenter' }, expectedChannel: 'Bot / Automated Probe' },
  ];

  for (const tc of cases) {
    const res = AttributionClassifier.classifySource(makeSignals(tc.signals));
    assert.strictEqual(res.trafficChannel, tc.expectedChannel, `${tc.name}: expected ${tc.expectedChannel}, got ${res.trafficChannel}`);
    if (tc.expectedClickType) {
      assert.strictEqual(res.clickIdType, tc.expectedClickType, `${tc.name}: clickIdType mismatch`);
    }
  }

  // Verify TrafficLinksService.sanitizeWritePayload preserves every preset from AD_NETWORK_CATALOG and falls back unknown strings to 'other'
  const dbAny = prisma as any;
  const origFindFirst = dbAny.trafficLink.findFirst;
  const origUpdate = dbAny.trafficLink.update;
  const origFilterFindMany = dbAny.trafficLinkFilterList.findMany;
  let capturedPreset: string | null = null;
  dbAny.trafficLink.findFirst = async () => ({
    id: 'link-net-1',
    userId: 'user-net-1',
    slug: 'net-slug',
    customDomain: null,
  });
  dbAny.trafficLink.update = async ({ data }: any) => {
    capturedPreset = data.trafficSourcePreset;
    return { id: 'link-net-1', slug: 'net-slug', ...data };
  };
  dbAny.trafficLinkFilterList.findMany = async () => [];

  try {
    for (const net of AD_NETWORK_CATALOG) {
      await TrafficLinksService.updateLink('user-net-1', 'link-net-1', { trafficSourcePreset: net.id });
      assert.strictEqual(capturedPreset, net.id, `LinksService.updateLink must preserve preset ${net.id}`);
    }
    await TrafficLinksService.updateLink('user-net-1', 'link-net-1', { trafficSourcePreset: 'bogus_network_xyz' });
    assert.strictEqual(capturedPreset, 'other', 'Unknown preset must normalize to other');
  } finally {
    dbAny.trafficLink.findFirst = origFindFirst;
    dbAny.trafficLink.update = origUpdate;
    dbAny.trafficLinkFilterList.findMany = origFilterFindMany;
  }

  console.log('✅ Test 64 passed! All 42 ad networks synced across backend/frontend/LinksService/attribution.');
}

run().catch((err) => {
  console.error('❌ Test 64 failed:', err);
  process.exit(1);
});
