import assert from 'assert';
import { prisma } from '@workspace/db';
import { TrafficLinksService } from '../../src/index';

async function run() {
  console.log('=== Running Test 67: Campaign Overview Strip Aggregation (getLinks campaignSummary) ===');

  const dbAny = prisma as any;
  const origFindMany = dbAny.trafficLink.findMany;
  const origCount = dbAny.trafficLink.count;
  const origQueryRaw = dbAny.$queryRawUnsafe;

  dbAny.trafficLink.findMany = async () => [
    {
      id: 'link-camp-1',
      userId: 'user-camp-1',
      name: 'Main Ecom Funnel',
      slug: 'main-ecom',
      customDomain: 'go.shopdemo.com',
      isActive: true,
      totalClicks: 420,
      trafficSourcePreset: 'meta_ads',
      rules: [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }],
      pixelConfig: {
        activePlatform: 'meta',
        masterPixelId: '123456789012345',
        enableCapi: true,
        capiTokenEnc: 'SUPER_SECRET_ENCRYPTED_BLOB',
        capiDestinations: [{ pixelId: '987654321098765', enabled: true, tokenEnc: 'BACKUP_ENC_BLOB' }],
      },
      filterListLinks: [],
      _count: { logs: 420 },
    },
    {
      id: 'link-camp-2',
      userId: 'user-camp-1',
      name: 'Clean Sandbox',
      slug: 'clean-sb',
      customDomain: null,
      isActive: false,
      totalClicks: 0,
      trafficSourcePreset: 'other',
      rules: [],
      pixelConfig: null,
      filterListLinks: [],
      _count: { logs: 0 },
    },
  ];
  dbAny.trafficLink.count = async () => 2;

  let queryCall = 0;
  dbAny.$queryRawUnsafe = async () => {
    queryCall++;
    if (queryCall === 1) {
      return [
        {
          linkId: 'link-camp-1',
          today_visitors: 150,
          yesterday_visitors: 100,
          real_users: 120,
          bot_users: 30,
        },
      ];
    }
    return [
      { linkId: 'link-camp-1', top_country: 'IN' },
    ];
  };

  try {
    const res = await TrafficLinksService.getLinks('user-camp-1', { page: 1, limit: 20 });
    assert.strictEqual(res.links.length, 2);

    const l1 = res.links[0];
    assert.strictEqual(l1.pixelConfig.capiTokenEnc, undefined, 'Encrypted CAPI token must be stripped from getLinks response');
    assert.strictEqual(l1.pixelConfig.hasCapiToken, true);
    assert.strictEqual(l1.pixelConfig.capiDestinations[0].tokenEnc, undefined);
    assert.deepStrictEqual(l1.campaignSummary, {
      rulesCount: 3,
      metaPixelAdded: true,
      capiAdded: true,
      googleTagAdded: false,
      todayVisitors: 150,
      yesterdayVisitors: 100,
      growthRatePct: 50,
      realUsersCount: 120,
      botUsersCount: 30,
      realUserRatePct: 80,
      topCountry: 'IN',
    });

    const l2 = res.links[1];
    assert.deepStrictEqual(l2.campaignSummary, {
      rulesCount: 0,
      metaPixelAdded: false,
      capiAdded: false,
      googleTagAdded: false,
      todayVisitors: 0,
      yesterdayVisitors: 0,
      growthRatePct: 0,
      realUsersCount: 0,
      botUsersCount: 0,
      realUserRatePct: 100,
      topCountry: null,
    });
  } finally {
    dbAny.trafficLink.findMany = origFindMany;
    dbAny.trafficLink.count = origCount;
    dbAny.$queryRawUnsafe = origQueryRaw;
  }

  console.log('✅ Test 67 passed! Campaign overview summary & token redaction verified.');
}

run().catch((err) => {
  console.error('❌ Test 67 failed:', err);
  process.exit(1);
});
