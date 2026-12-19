import assert from 'assert';
import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import path from 'path';
import vm from 'vm';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_74_form_project_pixel_ephemeral_jwt_secret';
}
if (!process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.TRAFFIC_DIRECTOR_SECRET_KEY = process.env.JWT_SECRET;
}

import { prisma } from '@workspace/db';
import { advertisingProtectedRoutes, advertisingPublicRoutes } from '../src/advertising';
import { protect } from '../src/middleware/auth';
import { getJwtSecret } from '../src/config/secrets';
import { FormCapiService } from '@workspace/advertising';
import { ClientShieldGenerator, PixelManagerService } from '@workspace/traffic-director';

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
  console.log('\n🧪 Running Test 74: Form <-> Project Link <-> Pixel Manager + CAPI + Embed Integration\n');

  await FormCapiService.ensureSubmissionCapiColumns();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.get('/form-embed.js', (_req, res) => {
    const candidatePaths = [
      path.resolve(__dirname, '../../frontend/public/form-embed.js'),
      path.resolve(process.cwd(), 'apps/frontend/public/form-embed.js'),
      path.resolve(process.cwd(), '../frontend/public/form-embed.js'),
    ];
    const found = candidatePaths.find((p) => fs.existsSync(p));
    if (!found) return res.status(404).send('not found');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    return res.sendFile(found);
  });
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
        JSON.stringify({
          events_received: parsedBody?.data?.length || 1,
          fbtrace_id: `Test74Trace_${capturedMetaPosts.length}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(input, init);
  };

  const ts = Date.now();
  const ownerId = `test74_owner_${ts}`;
  const otherId = `test74_other_${ts}`;
  const ownerToken = jwt.sign({ id: ownerId, email: `${ownerId}@test74.internal`, name: 'Owner 74' }, getJwtSecret());

  let ownerLinkId = '';
  let otherLinkId = '';
  let hostedFormId = '';
  let captureFormId = '';

  try {
    await db.user.createMany({
      data: [
        { id: ownerId, name: 'Owner 74', email: `${ownerId}@test74.internal` },
        { id: otherId, name: 'Other 74', email: `${otherId}@test74.internal` },
      ],
    });

    await db.trafficDirectorSubscription.create({
      data: {
        userId: ownerId,
        planTier: 'PRO',
        maxLinks: 3,
        status: 'ACTIVE',
      },
    });

    const ownerLink = await db.trafficLink.create({
      data: {
        userId: ownerId,
        name: 'Gold Funnel Project 74',
        slug: `gold-proj-74-${ts}`,
        fallbackUrl: 'https://example.com/safe',
        isActive: true,
      },
    });
    ownerLinkId = ownerLink.id;

    const otherLink = await db.trafficLink.create({
      data: {
        userId: otherId,
        name: 'Other User Secret Project',
        slug: `other-proj-74-${ts}`,
        fallbackUrl: 'https://example.com/other',
        isActive: true,
      },
    });
    otherLinkId = otherLink.id;

    await PixelManagerService.upsertPixelConfig(ownerId, {
      linkId: ownerLinkId,
      activePlatform: 'both',
      masterPixelId: '123456789012345',
      backupPixelIds: ['987654321098765'],
      capiToken: 'EAATest74SecretTokenValueXYZ9876',
      enableCapi: true,
      testEventCode: 'TEST74SECRET',
      googleConversionId: 'AW-1122334455',
      googleConversionLabels: { Lead: 'AW-1122334455/LeadLabel74' },
    });
    check(true, 'Provisioned owner Project Link & Pixel Manager (Meta + Google + CAPI)');

    // 1. Tenant isolation check: owner cannot link a form to other user's TrafficLink
    const crossTenantRes = await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Cross Tenant Probe Form',
        settings: {
          linkedTrafficLinkId: otherLinkId,
          pixelEventName: 'Lead',
        },
      }),
    });
    check(
      crossTenantRes.status === 400 || crossTenantRes.status === 403,
      'Rejects linking form to another tenant Project Link',
      `HTTP ${crossTenantRes.status}`
    );

    // 2. Create hosted form linked to ownerLinkId
    const hostedCreateRes = await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Consultation Hosted Form 74',
        isActive: true,
        formType: 'GENERAL_SURVEY',
        settings: {
          linkedTrafficLinkId: ownerLinkId,
          pixelEventName: 'CompleteRegistration',
          pixelCurrency: 'INR',
          pixelDefaultValue: 1499,
        },
        fields: [
          { label: 'Full Name', name: 'name', mapping: 'name', type: 'TEXT', required: true, order: 0 },
          { label: 'Work Email', name: 'email', mapping: 'email', type: 'EMAIL', required: true, order: 1 },
          { label: 'Phone', name: 'phone', mapping: 'phone', type: 'PHONE', required: false, order: 2 },
        ],
      }),
    });
    const hostedJson = (await hostedCreateRes.json()) as any;
    check(hostedCreateRes.status === 201 && hostedJson?.data?.form?.id, 'Created hosted form linked to Project Link');
    hostedFormId = hostedJson.data.form.id;
    const hostedSlug = hostedJson.data.form.formCode || hostedJson.data.form.slug;
    check(
      hostedJson.data.form.linkedProject?.id === ownerLinkId,
      'Protected GET/POST response returns safe linkedProject metadata'
    );

    // 3. Create Website Capture (HEADLESS_ENDPOINT) linked to ownerLinkId
    const captureCreateRes = await fetch(`${baseUrl}/api/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Website Capture Form 74',
        isActive: true,
        formType: 'HEADLESS_ENDPOINT',
        settings: {
          isHeadless: true,
          linkedTrafficLinkId: ownerLinkId,
          pixelEventName: 'Lead',
          pixelCurrency: 'USD',
          pixelValueField: 'budget',
          pixelOrderIdField: 'order_ref',
        },
      }),
    });
    const captureJson = (await captureCreateRes.json()) as any;
    check(captureCreateRes.status === 201 && captureJson?.data?.form?.id, 'Created Website Capture form linked to Project Link');
    captureFormId = captureJson.data.form.id;
    const captureSlug = captureJson.data.form.formCode || captureJson.data.form.slug;

    // 4. Public form fetch must expose safe pixel IDs ONLY (never tokens / testEventCode)
    const publicRes = await fetch(`${baseUrl}/api/public/forms/${hostedSlug}`);
    const publicJson = (await publicRes.json()) as any;
    const publicRaw = JSON.stringify(publicJson);
    check(publicRes.status === 200, 'Public GET /api/public/forms/:slug returns 200');
    check(
      publicJson?.data?.form?.linkedPixel?.masterPixelId === '123456789012345' &&
        publicJson?.data?.form?.linkedPixel?.googleConversionId === 'AW-1122334455' &&
        publicJson?.data?.form?.linkedPixel?.eventName === 'CompleteRegistration',
      'Public GET /api/public/forms/:slug exposes safe linkedPixel IDs & eventName'
    );
    check(
      !publicRaw.includes('EAATest74SecretTokenValueXYZ9876') &&
        !publicRaw.includes('capiTokenEnc') &&
        !publicRaw.includes('TEST74SECRET'),
      'Public form payload leaks zero CAPI tokens or testEventCode'
    );

    // 5. Submit hosted form with browserFired=true + eventId dedup
    const hostedEventId = `evt_hosted_74_${ts}`;
    const submitRes = await fetch(`${baseUrl}/api/public/forms/${hostedSlug}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({
        name: 'Aarav Sharma',
        email: 'aarav.sharma74@example.com',
        phone: '+91 9876543210',
        _event_id: hostedEventId,
        _fbp: 'fb.1.1700000000000.123456789',
        _fbc: 'fb.1.1700000000000.IwAR74Click',
        browserFired: true,
        eventSourceUrl: 'https://client-site.example.com/offer',
      }),
    });
    const submitJson = (await submitRes.json()) as any;
    check(submitRes.status === 201 && submitJson?.success === true, 'Hosted form submit succeeded (201)');

    // 6. Submit headless capture endpoint with browserFired=false
    const captureEventId = `evt_capture_74_${ts}`;
    const captureSubmitRes = await fetch(`${baseUrl}/api/public/capture/${captureSlug}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({
        name: 'Priya Verma',
        email: 'priya.verma74@example.com',
        phone: '+91 9123456789',
        budget: 4999,
        order_ref: `ORD74-${ts}`,
        _event_id: captureEventId,
        _fbp: 'fb.1.1700000000000.987654321',
        browserFired: false,
      }),
    });
    const captureSubmitJson = (await captureSubmitRes.json()) as any;
    check(captureSubmitRes.status === 201 && captureSubmitJson?.success === true, 'Website Capture submit succeeded (201)');

    // Poll briefly for async setImmediate CAPI dispatch & log writes (up to 3s)
    let logs: any[] = [];
    for (let i = 0; i < 30; i++) {
      logs = await db.trafficPixelLog.findMany({
        where: { linkId: ownerLinkId, userId: ownerId },
        orderBy: { timestamp: 'desc' },
      });
      if (logs.length >= 4 && capturedMetaPosts.length >= 2) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    check(
      capturedMetaPosts.length >= 2,
      'Linked Project Pixel dispatcher pushed both form submissions to Meta CAPI',
      `dispatches=${capturedMetaPosts.length}`
    );

    const hostedMetaPost = capturedMetaPosts.find((p) => p.body?.data?.[0]?.event_id === hostedEventId);
    const captureMetaPost = capturedMetaPosts.find((p) => p.body?.data?.[0]?.event_id === captureEventId);
    check(
      Boolean(hostedMetaPost) && hostedMetaPost!.body.data[0].event_name === 'CompleteRegistration',
      'Hosted form dispatched CompleteRegistration with exact event_id dedup'
    );
    check(
      Boolean(captureMetaPost) &&
        captureMetaPost!.body.data[0].event_name === 'Lead' &&
        captureMetaPost!.body.data[0].custom_data?.value === 4999,
      'Capture form dispatched Lead with custom budget value & exact event_id'
    );

    const formHybridLog = logs.find((l) => l.eventId === hostedEventId && l.platform === 'meta');
    const formCapiLog = logs.find((l) => l.eventId === captureEventId && l.platform === 'meta');
    check(
      formHybridLog?.deliverySource === 'form_hybrid' && formHybridLog?.browserFired === true,
      'TrafficPixelLog recorded deliverySource=form_hybrid for browser+server dedup submission'
    );
    check(
      formCapiLog?.deliverySource === 'form_capi' && formCapiLog?.capiFired === true,
      'TrafficPixelLog recorded deliverySource=form_capi for server capture submission'
    );

    const googleLog = logs.find((l) => l.eventId === hostedEventId && l.platform === 'google');
    check(
      Boolean(googleLog) && googleLog.deliverySource === 'form_hybrid_gtag',
      'TrafficPixelLog recorded companion Google Ads conversion event on platform=both'
    );

    // Verify FormSubmission telemetry mirrored linked CAPI dispatch status
    const subRow = await db.formSubmission.findFirst({
      where: { formId: hostedFormId },
      orderBy: { submittedAt: 'desc' },
    });
    check(
      subRow?.capiStatus === 'sent' && subRow?.eventId === hostedEventId,
      'FormSubmission mirrored linked project capiStatus=sent and eventId'
    );

    // 7. PixelManagerService.getPixelHealthMetrics counts connected forms & form conversions
    const health = await PixelManagerService.getPixelHealthMetrics(ownerLinkId, ownerId);
    check(Boolean(health), 'PixelManagerService.getPixelHealthMetrics returned metrics');
    check(
      health!.connectedForms?.length === 2 &&
        health!.formConversionsSummary?.totalConnectedForms === 2 &&
        health!.formConversionsSummary?.totalFormSubmissions === 2 &&
        health!.formConversionsSummary?.formPixelEventsCount >= 3 &&
        health!.formConversionsSummary?.formCapiSentCount >= 2,
      'PixelManagerService aggregates connectedForms & formConversionsSummary accurately',
      JSON.stringify(health!.formConversionsSummary)
    );
    check(
      health!.eventBreakdown.some((b: any) => b.eventName === 'CompleteRegistration' && b.totalCount >= 1) &&
        health!.eventBreakdown.some((b: any) => b.eventName === 'Lead' && b.totalCount >= 1),
      'PixelManagerService eventBreakdown reflects form conversion events'
    );

    // 8. Validate /form-embed.js & ClientShieldGenerator /pixel/:slug.js JS syntax and dedup hooks
    const embedRes = await fetch(`${baseUrl}/form-embed.js`);
    const embedCode = await embedRes.text();
    check(embedRes.status === 200, 'GET /form-embed.js returned 200');
    assert.doesNotThrow(() => new vm.Script(embedCode), '/form-embed.js must parse as valid JS');
    check(
      embedCode.includes('180workspace:form:parent_context') &&
        embedCode.includes('180workspace:form:submitted') &&
        embedCode.includes('eventID'),
      '/form-embed.js contains postMessage attribution & Meta eventID deduplication'
    );

    const pixelScript = ClientShieldGenerator.generateUniversalPixelTag({
      slug: ownerLink.slug,
      apiBaseUrl: baseUrl,
      activePlatform: 'both',
      masterPixelId: '123456789012345',
      googleConversionId: 'AW-1122334455',
      enableCapi: true,
      trackPageViews: true,
      events: [{ eventName: 'Lead', triggerType: 'auto_intent' }],
    });
    assert.doesNotThrow(() => new vm.Script(pixelScript), 'Universal pixel tag must parse as valid JS');
    check(
      pixelScript.includes('/api/public/capture/') &&
        pixelScript.includes('_event_id') &&
        pixelScript.includes('dispatchEvent'),
      'Universal pixel tag syncs _event_id into external /api/public/capture/ & /api/public/forms/ forms'
    );

    // 9. PATCH /api/forms/:id and PUT /api/public/forms/:idOrSlug/api/schema reject cross-tenant link + allow clean unlink
    const crossPatchRes = await fetch(`${baseUrl}/api/forms/${hostedFormId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        settings: {
          linkedTrafficLinkId: otherLinkId,
        },
      }),
    });
    check(
      crossPatchRes.status === 400 || crossPatchRes.status === 403,
      'PATCH /api/forms/:id rejects linking another tenant Project Link',
      `HTTP ${crossPatchRes.status}`
    );

    const hostedApiKey = hostedJson.data.form.apiKey;
    const crossSchemaRes = await fetch(`${baseUrl}/api/public/forms/${hostedSlug}/api/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': hostedApiKey,
      },
      body: JSON.stringify({
        mode: 'merge',
        settings: {
          linkedTrafficLinkId: otherLinkId,
        },
      }),
    });
    check(
      crossSchemaRes.status === 400 || crossSchemaRes.status === 403,
      'PUT /api/public/forms/:idOrSlug/api/schema rejects another tenant Project Link',
      `HTTP ${crossSchemaRes.status}`
    );

    const unlinkPatchRes = await fetch(`${baseUrl}/api/forms/${hostedFormId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        settings: {
          linkedTrafficLinkId: null,
        },
      }),
    });
    const unlinkJson = (await unlinkPatchRes.json()) as any;
    check(
      unlinkPatchRes.status === 200 && !unlinkJson?.data?.form?.linkedProject,
      'PATCH /api/forms/:id cleanly unlinks Project Link when linkedTrafficLinkId=null'
    );
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve) => server.close(() => resolve()));

    try {
      await db.trafficPixelLog.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
      await db.trafficPixelConfig.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
      await db.formSubmission.deleteMany({ where: { formId: { in: [hostedFormId, captureFormId].filter(Boolean) } } });
      await db.formField.deleteMany({ where: { formId: { in: [hostedFormId, captureFormId].filter(Boolean) } } });
      await db.form.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
      await db.trafficLink.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
      await db.trafficDirectorSubscription.deleteMany({ where: { userId: { in: [ownerId, otherId] } } });
      await db.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
    } catch (cleanupErr) {
      console.error('Cleanup error in test_74:', cleanupErr);
    }
    await prisma.$disconnect();
  }

  console.log(`\n🎉 Test 74 completed successfully: ${passed} assertions passed.\n`);
}

run().catch((err) => {
  console.error('Test 74 fatal error:', err);
  process.exit(1);
});
