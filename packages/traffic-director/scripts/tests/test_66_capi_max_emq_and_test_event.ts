import assert from 'assert';
import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { CapiDispatcherService, PixelManagerService } from '../../src/index';

async function run() {
  console.log('=== Running Test 66: Meta CAPI Max-EMQ Parameter Scope, Selective Checkboxes & Test Event Code ===');

  const prevEncKey = process.env.CAPI_TOKEN_ENCRYPTION_KEY;
  process.env.CAPI_TOKEN_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const encryptedToken = PixelManagerService.encryptToken('EAA_MOCK_TEST_TOKEN_123456');

  const dbAny = prisma as any;
  const origFindUnique = dbAny.trafficLink.findUnique;
  const origReceiptClaim = dbAny.trafficPixelEventReceipt.create;
  const origReceiptFindUnique = dbAny.trafficPixelEventReceipt.findUnique;
  const origReceiptUpdate = dbAny.trafficPixelEventReceipt.update;
  const origReceiptUpdateMany = dbAny.trafficPixelEventReceipt.updateMany;
  const origLogFindFirst = dbAny.trafficPixelLog.findFirst;
  const origLogCreate = dbAny.trafficPixelLog.create;
  const origFetch = globalThis.fetch;

  const capturedBodies: any[] = [];
  let mockCapiSendAllEvents = true;
  let mockUserDataFields: string[] = ['*'];
  let mockMasterEventNames: string[] = ['Purchase'];

  dbAny.trafficLink.findUnique = async () => ({
    id: 'link-capi-1',
    userId: 'user-1',
    slug: 'demo-capi',
    fallbackUrl: 'https://offer.example.com/checkout',
    pixelConfig: {
      activePlatform: 'meta',
      masterPixelId: '123456789012345',
      backupPixelIds: [],
      capiTokenEnc: encryptedToken,
      capiDestinations: [],
      masterCapiEventNames: mockMasterEventNames,
      capiSendAllEvents: mockCapiSendAllEvents,
      capiUserDataFields: mockUserDataFields,
      testEventCode: 'TEST_SAVED_01',
      enableCapi: true,
      enableLdu: false,
      fireOnBots: false,
      events: [],
    },
  });
  dbAny.trafficPixelEventReceipt.create = async () => ({ id: 'rcpt-1' });
  dbAny.trafficPixelEventReceipt.findUnique = async () => null;
  dbAny.trafficPixelEventReceipt.update = async () => ({ id: 'rcpt-1' });
  dbAny.trafficPixelEventReceipt.updateMany = async () => ({ count: 1 });
  dbAny.trafficPixelLog.findFirst = async () => null;
  dbAny.trafficPixelLog.create = async () => ({ id: 'pxlog-1' });

  globalThis.fetch = (async (_url: any, init: any) => {
    capturedBodies.push(JSON.parse(String(init?.body || '{}')));
    return {
      ok: true,
      status: 200,
      json: async () => ({ events_received: 1, fbtrace_id: 'mock_trace' }),
    } as any;
  }) as any;

  try {
    // Case 1: capiSendAllEvents=true + Max-EMQ ['*'] sends unlisted event + all 16 Meta-valid user_data keys (no isp/asn)
    const res1 = await CapiDispatcherService.ingestAndDispatch({
      slug: 'demo-capi',
      eventName: 'AddPaymentInfo',
      eventId: 'evt_max_emq_1',
      eventSourceUrl: 'https://offer.example.com/checkout',
      clientIp: '49.36.128.10',
      userAgent: 'Mozilla/5.0 Chrome/130.0',
      customData: { value: 99, currency: 'INR' },
      userData: {
        email: 'buyer@example.com',
        phone: '+919876543210',
        firstName: 'Rohan',
        lastName: 'Verma',
        city: 'Mumbai',
        state: 'MH',
        postalCode: '400001',
        country: 'IN',
        externalId: 'td_eid_persistent_123',
        fbp: 'fb.1.1700000000.123456',
        fbc: 'fb.1.1700000000.IwAR_xyz',
      },
      browserFired: true,
    });

    assert.strictEqual(res1.capiFired, true);
    assert(res1.userDataKeysSent && res1.userDataKeysSent.includes('external_id'));
    assert(res1.userDataKeysSent && res1.userDataKeysSent.includes('em'));
    assert(res1.userDataKeysSent && res1.userDataKeysSent.includes('fbp'));
    assert(!res1.userDataKeysSent?.includes('isp'), 'Must never send non-Meta isp key');
    assert(!res1.userDataKeysSent?.includes('asn'), 'Must never send non-Meta asn key');

    const sentEvent1 = capturedBodies[0].data[0];
    const expectedExtHash = crypto.createHash('sha256').update('td_eid_persistent_123').digest('hex');
    assert.deepStrictEqual(sentEvent1.user_data.external_id, [expectedExtHash]);
    assert.strictEqual(capturedBodies[0].test_event_code, undefined, 'Normal live hit must not set test_event_code');

    // Case 2: Granular checkbox filter (developer unchecked email/phone, kept only external_id + IP + UA)
    mockUserDataFields = ['external_id', 'client_ip_address', 'client_user_agent'];
    mockCapiSendAllEvents = false;
    mockMasterEventNames = ['Purchase'];

    const res2 = await CapiDispatcherService.ingestAndDispatch({
      slug: 'demo-capi',
      eventName: 'Purchase',
      eventId: 'evt_selective_2',
      eventSourceUrl: 'https://offer.example.com/thank-you',
      clientIp: '49.36.128.10',
      userAgent: 'Mozilla/5.0 Chrome/130.0',
      userData: {
        email: 'hidden@example.com',
        phone: '+919876543210',
        externalId: 'td_eid_persistent_123',
      },
      testEventCode: 'TEST_INLINE_77',
      isTestEvent: true,
      browserFired: false,
    });

    assert.strictEqual(res2.capiFired, true);
    assert.strictEqual(res2.testEventCodeUsed, 'TEST_INLINE_77');
    assert.deepStrictEqual(
      [...(res2.userDataKeysSent || [])].sort(),
      ['client_ip_address', 'client_user_agent', 'external_id']
    );
    assert.strictEqual(capturedBodies[1].test_event_code, 'TEST_INLINE_77');
    assert.strictEqual(capturedBodies[1].data[0].user_data.em, undefined, 'Unchecked email field must be excluded');
    await new Promise((resolve) => setImmediate(resolve));

    // Case 3: PixelManagerService.upsertPixelConfig persists & filters capiSendAllEvents + capiUserDataFields cleanly
    const origLinkFindFirst = dbAny.trafficLink.findFirst;
    const origCfgFindUnique = dbAny.trafficPixelConfig.findUnique;
    const origCfgUpdate = dbAny.trafficPixelConfig.update;
    let savedUpdateData: any = null;

    dbAny.trafficLink.findFirst = async () => ({ id: 'link-capi-1', userId: 'user-1', slug: 'demo-capi' });
    dbAny.trafficPixelConfig.findUnique = async () => ({
      id: 'cfg-1',
      linkId: 'link-capi-1',
      userId: 'user-1',
      activePlatform: 'meta',
      masterPixelId: '123456789012345',
      backupPixelIds: [],
      capiDestinations: [],
      masterCapiEventNames: ['*'],
      capiSendAllEvents: true,
      capiUserDataFields: ['*'],
      capiTokenEnc: encryptedToken,
      testEventCode: null,
      enableCapi: true,
      enableLdu: false,
      googleConversionId: null,
      googleConversionLabels: null,
      enableGoogleEnhancedConversions: true,
      enableGoogleConsentMode: true,
      googleDefaultConsent: 'granted',
      fireOnBots: false,
      trackPageViews: true,
      trackOutbound: true,
      events: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    dbAny.trafficPixelConfig.update = async ({ data }: any) => {
      savedUpdateData = data;
      return {
        id: 'cfg-1',
        linkId: 'link-capi-1',
        userId: 'user-1',
        ...data,
        events: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    };

    try {
      const saved = await PixelManagerService.upsertPixelConfig('user-1', {
        linkId: 'link-capi-1',
        activePlatform: 'meta',
        masterPixelId: '123456789012345',
        capiSendAllEvents: false,
        masterCapiEventNames: ['Purchase'],
        capiUserDataFields: ['em', 'external_id', 'not_a_real_meta_field' as any],
        enableCapi: true,
      });
      assert.strictEqual(savedUpdateData.capiSendAllEvents, false);
      assert.deepStrictEqual(savedUpdateData.capiUserDataFields, ['em', 'external_id'], 'Invalid Meta user_data keys must be filtered');
      assert.strictEqual(saved.capiSendAllEvents, false);
      assert.deepStrictEqual(saved.capiUserDataFields, ['em', 'external_id']);
    } finally {
      dbAny.trafficLink.findFirst = origLinkFindFirst;
      dbAny.trafficPixelConfig.findUnique = origCfgFindUnique;
      dbAny.trafficPixelConfig.update = origCfgUpdate;
    }
  } finally {
    dbAny.trafficLink.findUnique = origFindUnique;
    dbAny.trafficPixelEventReceipt.create = origReceiptClaim;
    dbAny.trafficPixelEventReceipt.findUnique = origReceiptFindUnique;
    dbAny.trafficPixelEventReceipt.update = origReceiptUpdate;
    dbAny.trafficPixelEventReceipt.updateMany = origReceiptUpdateMany;
    dbAny.trafficPixelLog.findFirst = origLogFindFirst;
    dbAny.trafficPixelLog.create = origLogCreate;
    globalThis.fetch = origFetch;
    if (prevEncKey === undefined) delete process.env.CAPI_TOKEN_ENCRYPTION_KEY;
    else process.env.CAPI_TOKEN_ENCRYPTION_KEY = prevEncKey;
  }

  console.log('✅ Test 66 passed! Max-EMQ signals, selective field filtering, and Test Event Code dispatch verified.');
}

run().catch((err) => {
  console.error('❌ Test 66 failed:', err);
  process.exit(1);
});
