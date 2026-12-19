import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_43_http_simulation_ephemeral_jwt_secret';
}

import { prisma } from '@workspace/db';
import { advertisingProtectedRoutes, advertisingPublicRoutes } from '../src/advertising';
import { protect } from '../src/middleware/auth';
import { getJwtSecret } from '../src/config/secrets';
import { FormCapiService } from '@workspace/advertising';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    console.error(`❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
    process.exit(1);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🌐 Running Test 43: Live Express HTTP Meta CAPI End-to-End Route Simulation\n');

  await FormCapiService.ensureSubmissionCapiColumns();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use('/api/public', advertisingPublicRoutes);
  app.use('/api', protect, advertisingProtectedRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const originalFetch = globalThis.fetch;
  const capturedMetaPosts: Array<{ url: string; body: any }> = [];

  (globalThis as any).fetch = async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.startsWith('https://graph.facebook.com/')) {
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
      capturedMetaPosts.push({ url, body: parsedBody });
      return new Response(
        JSON.stringify({ events_received: parsedBody?.data?.length || 1, fbtrace_id: `HttpMock_${capturedMetaPosts.length}` }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(input, init);
  };

  const ts = Date.now();
  const ownerId = `test43_owner_${ts}`;
  const attackerId = `test43_attacker_${ts}`;
  const ownerToken = jwt.sign({ id: ownerId, email: `${ownerId}@test43.internal`, name: 'Owner 43' }, getJwtSecret());
  const attackerToken = jwt.sign({ id: attackerId, email: `${attackerId}@test43.internal`, name: 'Attacker 43' }, getJwtSecret());

  let formId = '';
  let siteId = '';

  try {
    await db.user.createMany({
      data: [
        { id: ownerId, name: 'Owner 43', email: `${ownerId}@test43.internal` },
        { id: attackerId, name: 'Attacker 43', email: `${attackerId}@test43.internal` },
      ],
    });

    const slug = `http-capi-form-${ts}`;
    const apiKey = `fkey_test43_${ts}`;
    const createdForm = await db.form.create({
      data: {
        userId: ownerId,
        title: 'HTTP Simulation Checkout Form',
        slug,
        formCode: `H${String(ts).slice(-9)}`,
        apiKey,
        isActive: true,
        formType: 'SALES_ACTIVITY',
        settings: { pixelEventName: 'Lead', webhookUrl: 'https://secret.webhook.internal/crm' },
        fields: {
          create: [
            { label: 'Full Name', type: 'TEXT', mapping: 'full_name', required: true, order: 0 },
            { label: 'Email', type: 'EMAIL', mapping: 'email', required: true, order: 1 },
            { label: 'Phone', type: 'PHONE', mapping: 'phone', required: true, order: 2 },
            { label: 'City', type: 'TEXT', mapping: 'city', order: 3 },
            { label: 'State', type: 'TEXT', mapping: 'state', order: 4 },
            { label: 'Postal Code', type: 'TEXT', mapping: 'postal_code', order: 5 },
            { label: 'Amount', type: 'NUMBER', mapping: 'amount', order: 6 },
            { label: 'Order ID', type: 'TEXT', mapping: 'order_id', order: 7 },
          ],
        },
      },
    });
    formId = createdForm.id;

    // 1. Auth enforcement & PATCH settings encryption/masking via real HTTP
    const unauthRes = await originalFetch(`${baseUrl}/api/forms/${formId}`);
    check(unauthRes.status === 401, 'GET /api/forms/:id rejects unauthenticated requests with 401');

    const patchRes = await originalFetch(`${baseUrl}/api/forms/${formId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        settings: {
          pixelEventName: 'Lead',
          webhookUrl: 'https://hooks.example.com/secret-crm',
          metaCapi: {
            enabled: true,
            pixelId: '112233445566778',
            accessToken: 'EAAG_HTTP_SECRET_5544',
            eventName: 'Purchase',
            currency: 'INR',
            testEventCode: 'TEST_HTTP_43',
            defaultCountry: 'IN',
            defaultPhoneCountryCode: '91',
          },
        },
      }),
    });
    const patchJson: any = await patchRes.json();
    const patchedCapi = patchJson?.data?.form?.settings?.metaCapi;
    check(
      patchRes.status === 200 &&
        patchedCapi?.hasAccessToken === true &&
        patchedCapi?.accessTokenMasked === '••••5544' &&
        !patchedCapi?.accessTokenEnc,
      'PATCH /api/forms/:id encrypts CAPI token and returns masked read view'
    );

    const publicFormRes = await originalFetch(`${baseUrl}/api/public/forms/${slug}?view=false`);
    const publicFormJson: any = await publicFormRes.json();
    const pubSettings = publicFormJson?.data?.form?.settings;
    check(
      publicFormRes.status === 200 &&
        pubSettings?.metaCapi?.pixelId === '112233445566778' &&
        !pubSettings?.metaCapi?.testEventCode &&
        !pubSettings?.metaCapi?.accessTokenEnc &&
        !pubSettings?.webhookUrl,
      'GET /api/public/forms/:slug strips CAPI secrets, testEventCode, and webhooks'
    );

    // 2. Public Form HTTP POST with real Cookies, X-Forwarded-For & ?fbclid=
    const submitRes = await originalFetch(`${baseUrl}/api/public/forms/${slug}/submit?fbclid=IwAR_HTTP_SUBMIT_99`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: '_fbp=fb.1.1765001000000.123456789',
        'X-Forwarded-For': '103.21.124.77, 10.0.0.1',
        'User-Agent': 'TestBrowser/1.0',
        Referer: 'https://ads.180trafficdirector.pro/f/checkout',
      },
      body: JSON.stringify({
        eventId: 'http_dedup_evt_1',
        values: {
          full_name: 'Neha Verma',
          email: 'Neha.Verma@Example.com',
          phone: '9876500112',
          city: 'Pune',
          state: 'MH',
          postal_code: '411001',
          amount: '1499',
          order_id: 'HTTP-ORD-1',
        },
      }),
    });
    const submitJson: any = await submitRes.json();
    check(
      submitRes.status === 201 &&
        submitJson?.data?.eventId === 'http_dedup_evt_1' &&
        submitJson?.data?.pixelEventName === 'Lead' &&
        submitJson?.data?.customData?.value === 1499,
      'POST /api/public/forms/:slug/submit returns deduplicated eventId, coerced Lead event & customData'
    );

    for (let i = 0; i < 20 && capturedMetaPosts.length < 1; i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    const post1 = capturedMetaPosts[0];
    const ev1 = post1?.body?.data?.[0];
    check(
      Boolean(post1) &&
        post1.url.includes('/v22.0/112233445566778/events') &&
        ev1?.event_id === 'http_dedup_evt_1' &&
        ev1?.user_data?.fbp === 'fb.1.1765001000000.123456789' &&
        String(ev1?.user_data?.fbc || '').endsWith('.IwAR_HTTP_SUBMIT_99') &&
        ev1?.user_data?.client_ip_address === '103.21.124.77' &&
        ev1?.user_data?.client_user_agent === 'TestBrowser/1.0' &&
        post1?.body?.test_event_code === 'TEST_HTTP_43',
      'HTTP form submission forwarded cookies, IP, UA, synthesized _fbc, and test_event_code to Meta Graph API'
    );

    // 3. Headless capture URL-encoded HTML form submission
    const hdlBody = new URLSearchParams({
      name: 'Arjun Nair',
      email: 'arjun.nair@shop.in',
      phone: '+919845012345',
      amount: '3499',
      order_id: 'HDL-HTTP-2',
      _fbp: 'fb.1.1765002000000.777888',
      fbclid: 'IwAR_HDL_HTTP_2',
      _event_id: 'http_hdl_evt_2',
    });
    const hdlRes = await originalFetch(`${baseUrl}/api/public/capture/${createdForm.formCode}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'X-Forwarded-For': '49.37.22.18',
      },
      body: hdlBody.toString(),
    });
    const hdlJson: any = await hdlRes.json();
    check(hdlRes.status === 201 && hdlJson?.data?.eventId === 'http_hdl_evt_2', 'POST /api/public/capture/:slug handles URL-encoded form payload with _event_id');

    for (let i = 0; i < 20 && capturedMetaPosts.length < 2; i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    check(
      capturedMetaPosts[1]?.body?.data?.[0]?.event_id === 'http_hdl_evt_2' &&
        capturedMetaPosts[1]?.body?.data?.[0]?.custom_data?.value === 3499,
      'Headless HTTP capture dispatched Purchase (3499) with matching event_id'
    );

    // 4. 1-Click Test CAPI Diagnostic Endpoint (Auth 401 -> Non-Owner 404 -> Owner 200)
    const testNoAuth = await originalFetch(`${baseUrl}/api/forms/${formId}/capi/test`, { method: 'POST' });
    check(testNoAuth.status === 401, 'POST /api/forms/:id/capi/test rejects unauthenticated caller (401)');

    const testWrongOwner = await originalFetch(`${baseUrl}/api/forms/${formId}/capi/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${attackerToken}` },
      body: '{}',
    });
    check(testWrongOwner.status === 404, 'POST /api/forms/:id/capi/test enforces tenant isolation against non-owner (404)');

    const testOwnerRes = await originalFetch(`${baseUrl}/api/forms/${formId}/capi/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: '{}',
    });
    const testOwnerJson: any = await testOwnerRes.json();
    check(
      testOwnerRes.status === 200 &&
        testOwnerJson?.data?.success === true &&
        testOwnerJson?.data?.eventsReceived === 1 &&
        (testOwnerJson?.data?.hashedKeysSent?.length || 0) >= 13,
      'POST /api/forms/:id/capi/test sends 13-signal payload and returns HTTP 200'
    );

    // 5. CSV Export + External REST API GET parity
    await new Promise((r) => setTimeout(r, 250));
    const csvRes = await originalFetch(`${baseUrl}/api/forms/${formId}/export/csv`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const csvText = await csvRes.text();
    check(
      csvRes.status === 200 &&
        csvText.includes('"Event ID"') &&
        csvText.includes('"Meta CAPI Status"') &&
        csvText.includes('http_dedup_evt_1') &&
        csvText.includes('"sent"'),
      'GET /api/forms/:id/export/csv exports Event ID and Meta CAPI Status'
    );

    const apiSubRes = await originalFetch(`${baseUrl}/api/public/forms/${formId}/api/submissions`, {
      headers: { 'X-API-Key': apiKey },
    });
    const apiSubJson: any = await apiSubRes.json();
    const apiMatch = (apiSubJson?.submissions || []).find((s: any) => s.eventId === 'http_dedup_evt_1');
    check(
      apiSubRes.status === 200 && Boolean(apiMatch) && apiMatch.capiStatus === 'sent',
      'GET /api/public/forms/:id/api/submissions exposes eventId & capiStatus'
    );

    // 6. Website Builder CAPI encryption + public redaction + /websites/resolve/lead CAPI dispatch
    const siteSlug = `http-capi-site-${ts}`;
    const createdSite = await db.website.create({
      data: {
        userId: ownerId,
        name: 'HTTP Sim Site',
        slug: siteSlug,
        owner: ownerId,
        status: 'active',
        config: {},
      },
    });
    siteId = createdSite.id;

    const patchSiteRes = await originalFetch(`${baseUrl}/api/websites/${siteId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
      body: JSON.stringify({
        config: {
          metaCapi: {
            enabled: true,
            pixelId: '998877665544332',
            accessToken: 'EAAG_SITE_SECRET_3322',
            eventName: 'Purchase',
            currency: 'INR',
            testEventCode: 'TEST_SITE_43',
            defaultCountry: 'IN',
          },
        },
      }),
    });
    const patchSiteJson: any = await patchSiteRes.json();
    check(
      patchSiteRes.status === 200 &&
        patchSiteJson?.website?.config?.metaCapi?.accessTokenMasked === '••••3322' &&
        !patchSiteJson?.website?.config?.metaCapi?.accessTokenEnc,
      'PATCH /api/websites/:id encrypts website CAPI token and masks response'
    );

    const resolveSiteRes = await originalFetch(`${baseUrl}/api/public/websites/resolve?domain=${siteSlug}`);
    const resolveSiteJson: any = await resolveSiteRes.json();
    check(
      resolveSiteRes.status === 200 &&
        !resolveSiteJson?.website?.config?.metaCapi?.accessTokenEnc &&
        !resolveSiteJson?.website?.config?.metaCapi?.testEventCode,
      'GET /api/public/websites/resolve redacts CAPI secrets & testEventCode'
    );

    const beforeSiteCount = capturedMetaPosts.length;
    const siteLeadRes = await originalFetch(`${baseUrl}/api/public/websites/resolve/lead?domain=${siteSlug}&fbclid=IwAR_SITE_77`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: '_fbp=fb.1.1765005000000.987654',
        'X-Forwarded-For': '103.55.12.9',
      },
      body: JSON.stringify({
        name: 'Kabir Joshi',
        email: 'kabir.joshi@example.in',
        phone: '+919900112233',
        city: 'Delhi',
        postal_code: '110001',
        amount: 5999,
        order_id: 'SITE-ORD-77',
        eventId: 'site_dedup_evt_77',
      }),
    });
    const siteLeadJson: any = await siteLeadRes.json();
    check(
      siteLeadRes.status === 201 &&
        siteLeadJson?.data?.eventId === 'site_dedup_evt_77' &&
        siteLeadJson?.data?.pixelEventName === 'Lead' &&
        siteLeadJson?.data?.customData?.value === 5999,
      'POST /api/public/websites/resolve/lead returns eventId & customData'
    );

    for (let i = 0; i < 20 && capturedMetaPosts.length <= beforeSiteCount; i++) {
      await new Promise((r) => setTimeout(r, 100));
    }
    const siteCapiPost = capturedMetaPosts[capturedMetaPosts.length - 1];
    check(
      Boolean(siteCapiPost) &&
        siteCapiPost.url.includes('/v22.0/998877665544332/events') &&
        siteCapiPost.body?.data?.[0]?.event_id === 'site_dedup_evt_77' &&
        siteCapiPost.body?.data?.[0]?.custom_data?.value === 5999 &&
        String(siteCapiPost.body?.data?.[0]?.user_data?.fbc || '').endsWith('.IwAR_SITE_77'),
      'Website lead submission pushed deduplicated Purchase CAPI event to Meta Graph API'
    );

    console.log(`\n🎉 ALL ${passed} HTTP SIMULATION CHECKS PASSED!\n`);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (formId) await db.form.delete({ where: { id: formId } }).catch(() => null);
    if (siteId) await db.website.delete({ where: { id: siteId } }).catch(() => null);
    await db.user.deleteMany({ where: { email: { endsWith: '@test43.internal' } } }).catch(() => null);
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('❌ HTTP Simulation crashed:', err);
  process.exit(1);
});
