import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import assert from 'assert';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase24_http_ephemeral_jwt_secret';
process.env.CAPI_TOKEN_ENCRYPTION_KEY =
  process.env.CAPI_TOKEN_ENCRYPTION_KEY ||
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

import { prisma } from '@workspace/db';
import {
  PixelManagerService,
  TrafficLinksService,
  REDACTED_SECRET,
} from '@workspace/traffic-director';
import publicRoutingRoutes from '../src/routes/public-routing.routes';
import trafficDirectorRoutes from '../src/routes/traffic-director.routes';
import { protect } from '../src/middleware/auth';
import { getJwtSecret } from '../src/config/secrets';

async function run() {
  console.log('\n🌐 Running Phase 24 HTTP Contract Tests (Pixel Test Event, Journey Heartbeat, S2S Postback, Ad Networks)\n');

  const encryptedToken = PixelManagerService.encryptToken('EAA_HTTP_TEST_TOKEN_999');
  const dbAny = prisma as any;

  const origUserFindUnique = dbAny.user.findUnique;
  const origUserFindFirst = dbAny.user.findFirst;
  const origLinkFindFirst = dbAny.trafficLink.findFirst;
  const origLinkFindUnique = dbAny.trafficLink.findUnique;
  const origReceiptCreate = dbAny.trafficPixelEventReceipt.create;
  const origReceiptFindUnique = dbAny.trafficPixelEventReceipt.findUnique;
  const origReceiptUpdate = dbAny.trafficPixelEventReceipt.update;
  const origReceiptUpdateMany = dbAny.trafficPixelEventReceipt.updateMany;
  const origPixelLogFindFirst = dbAny.trafficPixelLog.findFirst;
  const origPixelLogCreate = dbAny.trafficPixelLog.create;
  const origPixelLogFindMany = dbAny.trafficPixelLog.findMany;
  const origTrafficLogFindFirst = dbAny.trafficLog.findFirst;
  const origTrafficLogFindMany = dbAny.trafficLog.findMany;
  const origTrafficLogCount = dbAny.trafficLog.count;
  const origTrafficLogUpdate = dbAny.trafficLog.update;
  const origTrafficLogUpdateMany = dbAny.trafficLog.updateMany;
  const origGetLinkBySlug = TrafficLinksService.getLinkBySlug;
  const origFetch = globalThis.fetch;

  let persistedJourneyUpdate: any = null;
  const graphBodies: any[] = [];

  const mockLink = {
    id: 'link-http-1',
    userId: 'user-http-1',
    slug: 'demo-http',
    fallbackUrl: 'https://offer.example.com/checkout',
    isActive: true,
    rules: [],
    pixelConfig: {
      id: 'cfg-http-1',
      activePlatform: 'meta',
      masterPixelId: '123456789012345',
      backupPixelIds: [],
      capiTokenEnc: encryptedToken,
      capiDestinations: [],
      masterCapiEventNames: ['*'],
      capiSendAllEvents: true,
      capiUserDataFields: ['*'],
      testEventCode: 'TEST_DEFAULT',
      enableCapi: true,
      enableLdu: false,
      fireOnBots: false,
      events: [],
    },
  };

  dbAny.user.findUnique = async ({ where }: any) => {
    if (where?.id === 'user-http-1') return { id: 'user-http-1', email: 'test@example.com' };
    return null;
  };
  dbAny.user.findFirst = async () => ({ id: 'user-http-1', email: 'test@example.com' });
  dbAny.trafficLink.findFirst = async () => mockLink;
  dbAny.trafficLink.findUnique = async () => mockLink;
  (TrafficLinksService as any).getLinkBySlug = async (slug: string) => (slug === 'demo-http' ? mockLink : null);
  dbAny.trafficPixelEventReceipt.create = async () => ({ id: 'rcpt-http' });
  dbAny.trafficPixelEventReceipt.findUnique = async () => null;
  dbAny.trafficPixelEventReceipt.update = async () => ({ id: 'rcpt-http' });
  dbAny.trafficPixelEventReceipt.updateMany = async () => ({ count: 1 });
  dbAny.trafficPixelLog.findFirst = async () => null;
  dbAny.trafficPixelLog.create = async () => ({ id: 'pxlog-http' });
  dbAny.trafficPixelLog.findMany = async () => [];
  const sampleHttpLog = {
    id: 'tlog-http-1',
    linkId: 'link-http-1',
    timestamp: new Date('2026-12-18T12:00:00.000Z'),
    visitorHash: 'vh_http_1',
    externalId: 'td_eid_http_1',
    visitSessionId: 'td_vs_http_1',
    ipAddress: '203.0.113.10',
    userAgent: 'Mozilla/5.0',
    decision: 'target',
    destinationUrl: 'https://offer.example.com/checkout',
    integrationMethod: 'subdomain',
    fraudScore: 0,
    latencyMs: 1,
    sessionJourneyJson: null,
    link: mockLink,
  };
  dbAny.trafficLog.findFirst = async ({ where }: any) => {
    if (where?.id === 'missing_log_id') return null;
    if (where?.link?.userId && where.link.userId !== 'user-http-1') return null;
    return sampleHttpLog;
  };
  dbAny.trafficLog.findMany = async () => [sampleHttpLog];
  dbAny.trafficLog.count = async () => 1;
  dbAny.trafficLog.update = async ({ data }: any) => {
    persistedJourneyUpdate = data;
    return { id: 'tlog-http-1' };
  };
  dbAny.trafficLog.updateMany = async () => ({ count: 0 });

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(express.text({ type: 'text/plain' }));
  app.use('/api/v1/traffic-director', protect, trafficDirectorRoutes);
  app.use('/', publicRoutingRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  globalThis.fetch = (async (url: any, init: any) => {
    const urlStr = String(url);
    if (urlStr.startsWith('https://graph.facebook.com/')) {
      graphBodies.push(JSON.parse(String(init?.body || '{}')));
      return {
        ok: true,
        status: 200,
        json: async () => ({ events_received: 1, fbtrace_id: 'fbtrace_http_1' }),
      } as any;
    }
    return origFetch(url, init);
  }) as any;

  try {
    const token = jwt.sign({ userId: 'user-http-1', id: 'user-http-1', email: 'test@example.com' }, getJwtSecret(), { expiresIn: '1h' });

    // 1. Auth guards (401 without token)
    const unauthTest = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/pixel/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'Purchase' }),
    });
    assert.strictEqual(unauthTest.status, 401, 'Unauthenticated pixel/test must return 401');

    const unauthCatalog = await origFetch(`${baseUrl}/api/v1/traffic-director/catalog/options`);
    assert.strictEqual(unauthCatalog.status, 401, 'Unauthenticated catalog/options must return 401');

    // 2. Authenticated catalog/options exposes all 40+ ad networks
    const catRes = await origFetch(`${baseUrl}/api/v1/traffic-director/catalog/options`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(catRes.status, 200);
    const catJson: any = await catRes.json();
    assert(Array.isArray(catJson.data?.adNetworks) && catJson.data.adNetworks.length >= 40, 'adNetworks must contain 40+ platforms');

    // 3. Invalid inline Test Event Code returns 400
    const badTestRes = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/pixel/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventName: 'Purchase', testEventCode: 'INVALID CODE WITH SPACES!!' }),
    });
    assert.strictEqual(badTestRes.status, 400);

    // 4. Valid Test Server Event with Max-EMQ sample signals returns diagnostics & sends test_event_code
    const okTestRes = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/pixel/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        eventName: 'Purchase',
        testEventCode: 'TEST8899',
        includeSampleMatchData: true,
        value: 149,
        currency: 'INR',
      }),
    });
    assert.strictEqual(okTestRes.status, 200);
    const okTestJson: any = await okTestRes.json();
    assert.strictEqual(okTestJson.capiFired, true);
    assert.strictEqual(okTestJson.testEventCodeUsed, 'TEST8899');
    assert(okTestJson.userDataKeysSent.includes('em'));
    assert(okTestJson.userDataKeysSent.includes('external_id'));
    assert.strictEqual(graphBodies[0].test_event_code, 'TEST8899');
    assert.strictEqual(graphBodies[0].data[0].custom_data.value, 149);

    // 5. Public /pixel/event journey heartbeat records redacted journey without firing Meta CAPI
    const beforeGraphCount = graphBodies.length;
    const hbRes = await origFetch(`${baseUrl}/pixel/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        slug: 'demo-http',
        visitSessionId: 'td_vs_http_1',
        externalId: 'td_eid_http_1',
        eventName: '__td_journey_heartbeat',
        analyticsOnly: true,
        journey: {
          maxScrollDepthPct: 84,
          scrollUpCount: 2,
          scrollDownCount: 7,
          scrollStops: [{ yPx: 500, depthPct: 50, dwellMs: 3200, sectionLabel: 'Pricing' }],
          formInteractions: [
            {
              formId: 'lead-form',
              eventType: 'submit',
              fields: { email: 'lead@example.com', password: 'rawPassword!', cvv: '999' },
            },
          ],
        },
      }),
    });
    assert.strictEqual(hbRes.status, 200);
    const hbJson: any = await hbRes.json();
    assert.strictEqual(hbJson.journeyRecorded, true);
    assert.strictEqual(hbJson.capiFired, false);
    assert.strictEqual(graphBodies.length, beforeGraphCount, 'Heartbeat must NOT trigger Meta Graph');

    await new Promise((r) => setTimeout(r, 40));
    assert(persistedJourneyUpdate, 'Expected journey telemetry to persist');
    assert.strictEqual(persistedJourneyUpdate.externalId, 'td_eid_http_1');
    assert.strictEqual(persistedJourneyUpdate.sessionJourneyJson.formInteractions[0].fields.password, REDACTED_SECRET);
    assert.strictEqual(persistedJourneyUpdate.sessionJourneyJson.formInteractions[0].fields.cvv, REDACTED_SECRET);

    // 6. S2S Postback /postback/:slug forwards rich customer PII + deduplicates order_id -> buildPixelOrderEventId
    const s2sRes = await origFetch(`${baseUrl}/postback/demo-http`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        click_id: 'clk_77',
        order_id: 'ORD-555',
        event: 'Purchase',
        payout: 299,
        currency: 'INR',
        email: 's2s-buyer@example.com',
        phone: '+919988776655',
        first_name: 'Riya',
        city: 'Delhi',
      }),
    });
    assert.strictEqual(s2sRes.status, 200);
    const s2sJson: any = await s2sRes.json();
    assert.strictEqual(s2sJson.eventId, 'td_demo-http_purchase_ORD-555', 'S2S order_id must generate deterministic browser-matching eventId');
    assert.strictEqual(s2sJson.dispatch?.capiFired, true);
    assert(s2sJson.dispatch?.userDataKeysSent.includes('em'));
    assert(s2sJson.dispatch?.userDataKeysSent.includes('ph'));
    assert(s2sJson.dispatch?.userDataKeysSent.includes('fn'));

    await new Promise((r) => setImmediate(r));

    // 7. Cursor Pagination Logs API (/api/v1/traffic-director/logs?useCursor=true)
    const unauthLogs = await origFetch(`${baseUrl}/api/v1/traffic-director/logs?linkId=link-http-1&useCursor=true`);
    assert.strictEqual(unauthLogs.status, 401, 'Unauthenticated logs endpoint must return 401');

    const logsRes = await origFetch(`${baseUrl}/api/v1/traffic-director/logs?linkId=link-http-1&useCursor=true&includeTotalCount=true&limit=25`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(logsRes.status, 200);
    const logsJson: any = await logsRes.json();
    assert(Array.isArray(logsJson.data?.logs) && logsJson.data.logs.length === 1);
    assert(logsJson.data?.pageInfo && typeof logsJson.data.pageInfo.totalCount === 'number', 'Cursor mode must include pageInfo.totalCount');

    // 8. Visitor Lifetime Profile Endpoint (/api/v1/traffic-director/links/:linkId/logs/:logId/profile)
    const unauthProfile = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/logs/tlog-http-1/profile`);
    assert.strictEqual(unauthProfile.status, 401, 'Unauthenticated visitor profile must return 401');

    const profileRes = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/logs/tlog-http-1/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(profileRes.status, 200);
    const profileJson: any = await profileRes.json();
    assert.strictEqual(profileJson.data?.selectedLog?.id, 'tlog-http-1');
    assert.strictEqual(profileJson.data?.lifetime?.totalVisits, 1);

    const missingProfileRes = await origFetch(`${baseUrl}/api/v1/traffic-director/links/link-http-1/logs/missing_log_id/profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(missingProfileRes.status, 404, 'Missing or unauthorized log must return 404');

    console.log('✅ Phase 24 + Visitor Lifetime & Cursor HTTP Contract Tests PASSED (9/9 scenarios verified)!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbAny.user.findUnique = origUserFindUnique;
    dbAny.user.findFirst = origUserFindFirst;
    dbAny.trafficLink.findFirst = origLinkFindFirst;
    dbAny.trafficLink.findUnique = origLinkFindUnique;
    dbAny.trafficPixelEventReceipt.create = origReceiptCreate;
    dbAny.trafficPixelEventReceipt.findUnique = origReceiptFindUnique;
    dbAny.trafficPixelEventReceipt.update = origReceiptUpdate;
    dbAny.trafficPixelEventReceipt.updateMany = origReceiptUpdateMany;
    dbAny.trafficPixelLog.findFirst = origPixelLogFindFirst;
    dbAny.trafficPixelLog.create = origPixelLogCreate;
    dbAny.trafficPixelLog.findMany = origPixelLogFindMany;
    dbAny.trafficLog.findFirst = origTrafficLogFindFirst;
    dbAny.trafficLog.findMany = origTrafficLogFindMany;
    dbAny.trafficLog.count = origTrafficLogCount;
    dbAny.trafficLog.update = origTrafficLogUpdate;
    dbAny.trafficLog.updateMany = origTrafficLogUpdateMany;
    (TrafficLinksService as any).getLinkBySlug = origGetLinkBySlug;
    globalThis.fetch = origFetch;
  }
}

run().catch((err) => {
  console.error('❌ HTTP contract test failed:', err);
  process.exit(1);
});
