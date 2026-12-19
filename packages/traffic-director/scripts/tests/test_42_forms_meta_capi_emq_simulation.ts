import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const rootEnvPath = path.resolve(__dirname, '../../../../.env');
if (!process.env.DATABASE_URL && fs.existsSync(rootEnvPath)) {
  for (const line of fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).trim();
      let v = trimmed.slice(eqIdx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_42_ephemeral_capi_encryption_secret_key_only';
}

import { prisma } from '@workspace/db';
import { FormCapiService, FormsService } from '../../../domains/advertising/src/index';
import { CapiDispatcherService } from '../../src/services/capi.service';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    throw new Error(`FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🧪 Running Test 42: Forms Meta CAPI High-EMQ Integration & Simulation Suite\n');

  const createdFormIds: string[] = [];
  const createdUserIds: string[] = [];
  const originalFetch = globalThis.fetch;
  const capturedRequests: Array<{ url: string; body: any }> = [];
  let shouldFailFirstAttempt = true;

  try {
    // 1. Ensure FormSubmission CAPI columns in live PostgreSQL
    await FormCapiService.ensureSubmissionCapiColumns();
    const cols: Array<{ column_name: string }> = await db.$queryRawUnsafe(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'FormSubmission'`
    );
    const colNames = new Set(cols.map((c) => c.column_name));
    for (const requiredCol of [
      'eventId',
      'fbp',
      'fbc',
      'eventSourceUrl',
      'capiStatus',
      'capiEventsReceived',
      'capiError',
      'capiLatencyMs',
    ]) {
      check(colNames.has(requiredCol), `PostgreSQL column FormSubmission.${requiredCol} exists`);
    }

    // 2. Meta Graph API version upgrade verification
    const version = FormCapiService.getGraphApiVersion();
    check(version === (process.env.META_API_VERSION || 'v22.0'), 'FormCapiService uses Graph API v22.0+', version);
    check(Boolean((CapiDispatcherService as any).GRAPH_API_VERSION), 'CapiDispatcherService exposes GRAPH_API_VERSION', (CapiDispatcherService as any).GRAPH_API_VERSION);

    // 3. Normalization & SHA-256 Meta spec verification
    const emailNorm = FormCapiService.normalizeEmail('  Buyer.Example@GMAIL.com ');
    check(emailNorm === 'buyer.example@gmail.com', 'Normalizes email whitespace and casing');
    check(
      FormCapiService.hashSha256(emailNorm) === crypto.createHash('sha256').update('buyer.example@gmail.com').digest('hex'),
      'Computes lowercase SHA-256 digest matching Meta CAPI spec'
    );

    const phoneLocal = FormCapiService.normalizePhone('098765-43210', '91');
    check(phoneLocal === '919876543210', 'Strips symbols/leading zero and applies default country calling code', phoneLocal);

    const fbcSynth = FormCapiService.synthesizeFbc('IwAR0TestClickId999', 1765000000000);
    check(fbcSynth === 'fb.1.1765000000000.IwAR0TestClickId999', 'Synthesizes _fbc from fbclid when _fbc cookie is absent');

    const { payload: builtPayload, eventName, eventId } = FormCapiService.buildCapiPayload({
      formId: 'form_unit_test',
      submissionId: 'sub_unit_123',
      formName: 'VIP Checkout',
      metaCapi: {
        enabled: true,
        pixelId: '112233445566778',
        eventName: 'Purchase',
        currency: 'INR',
        testEventCode: 'TEST42',
        defaultPhoneCountryCode: '91',
      },
      eventId: 'dedup_evt_unit_1',
      eventTimeUnix: 1765000000,
      eventSourceUrl: 'https://shop.180trafficdirector.pro/checkout?fbclid=IwAR_Unit',
      ipAddress: '103.21.124.5',
      userAgent: 'Mozilla/5.0 TestAgent',
      fbp: 'fb.1.1764999000000.99887766',
      fbclid: 'IwAR_Unit',
      userData: {
        email: ' Aarav.Mehta@Example.com ',
        phone: '98765 43210',
        fullName: 'Aarav Mehta',
        city: 'New Delhi',
        state: 'New York',
        postalCode: '10001-1234',
        country: 'India',
        externalId: 'sub_unit_123',
      },
      customData: {
        currency: 'INR',
        value: 2999,
        orderId: 'ORD-UNIT-99',
      },
    });

    const ev = builtPayload.data[0];
    check(eventName === 'Purchase' && eventId === 'dedup_evt_unit_1', 'Payload uses configured Purchase event and synchronized event_id');
    check(
      FormCapiService.getFormSubmissionEventName('Purchase') === 'Lead',
      'Pre-payment form submission cannot be treated as a confirmed Purchase'
    );
    check(builtPayload.test_event_code === 'TEST42', 'Payload includes test_event_code when configured');
    check(ev.user_data.em[0] === crypto.createHash('sha256').update('aarav.mehta@example.com').digest('hex'), 'Hashes normalized email (em)');
    check(ev.user_data.ph[0] === crypto.createHash('sha256').update('919876543210').digest('hex'), 'Hashes normalized phone (ph)');
    check(ev.user_data.fn[0] === crypto.createHash('sha256').update('aarav').digest('hex'), 'Splits fullName and hashes first name (fn)');
    check(ev.user_data.ln[0] === crypto.createHash('sha256').update('mehta').digest('hex'), 'Splits fullName and hashes last name (ln)');
    check(ev.user_data.ct[0] === crypto.createHash('sha256').update('newdelhi').digest('hex'), 'Normalizes and hashes city (ct)');
    check(ev.user_data.st[0] === crypto.createHash('sha256').update('ny').digest('hex'), 'Maps US state and hashes state (st)');
    check(ev.user_data.zp[0] === crypto.createHash('sha256').update('10001').digest('hex'), 'Strips ZIP+4 suffix and hashes postal code (zp)');
    check(ev.user_data.country[0] === crypto.createHash('sha256').update('in').digest('hex'), 'Maps country to ISO alpha-2 and hashes (country)');
    check(ev.user_data.external_id[0] === crypto.createHash('sha256').update('sub_unit_123').digest('hex'), 'Hashes external_id');
    check(ev.user_data.client_ip_address === '103.21.124.5', 'Keeps client_ip_address unhashed per Meta spec');
    check(ev.user_data.client_user_agent === 'Mozilla/5.0 TestAgent', 'Keeps client_user_agent unhashed per Meta spec');
    check(ev.user_data.fbp === 'fb.1.1764999000000.99887766', 'Keeps fbp cookie unhashed');
    check(ev.user_data.fbc === 'fb.1.1765000000000.IwAR_Unit', 'Synthesizes unhashed fbc click ID parameter');
    check(ev.custom_data?.value === 2999 && ev.custom_data?.currency === 'INR' && ev.custom_data?.order_id === 'ORD-UNIT-99', 'Attaches purchase custom_data (value, currency, order_id)');

    // 4. Encryption, masking & public sanitization
    const prepared = FormCapiService.prepareSettingsForStorage({
      metaCapi: {
        enabled: true,
        pixelId: ' 998877665544332 ',
        accessToken: 'EAAG_TOP_SECRET_CAPI_TOKEN_9876',
        currency: 'usd',
      },
    });
    check(!prepared.metaCapi.accessToken, 'Strips plaintext accessToken before DB storage');
    check(String(prepared.metaCapi.accessTokenEnc || '').startsWith('v1:'), 'Encrypts accessToken with AES-256-GCM');
    check(FormCapiService.decryptToken(prepared.metaCapi.accessTokenEnc) === 'EAAG_TOP_SECRET_CAPI_TOKEN_9876', 'Decrypts stored CAPI token accurately');

    const preserved = FormCapiService.prepareSettingsForStorage(
      { metaCapi: { enabled: true, pixelId: '998877665544332', accessToken: '••••9876' } },
      prepared
    );
    check(preserved.metaCapi.accessTokenEnc === prepared.metaCapi.accessTokenEnc, 'Preserves existing encrypted token when masked placeholder is saved');

    const sanitizedClient = FormCapiService.sanitizeSettingsForClient(prepared);
    check(!sanitizedClient.metaCapi.accessTokenEnc && sanitizedClient.metaCapi.accessTokenMasked === '••••9876' && sanitizedClient.metaCapi.hasAccessToken === true, 'Masks access token on authenticated client reads');

    // 5. Mock Meta Graph API (with transient 500 retry) + Full DB E2E form & headless simulation
    (globalThis as any).fetch = async (input: any, init?: any) => {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (url.startsWith('https://graph.facebook.com/')) {
        const parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
        capturedRequests.push({ url, body: parsedBody });
        if (shouldFailFirstAttempt) {
          shouldFailFirstAttempt = false;
          return new Response(JSON.stringify({ error: { message: 'Temporary Meta Upstream 500' } }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ events_received: parsedBody?.data?.length || 1, fbtrace_id: 'MockFbTrace_EMQ10' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    };

    const testUserId = `test42_owner_${Date.now()}`;
    const otherUserId = `test42_other_${Date.now()}`;
    await db.user.create({
      data: {
        id: testUserId,
        name: 'Test 42 Owner',
        email: `${testUserId}@test42.internal`,
      },
    });
    createdUserIds.push(testUserId);
    const slug = `test42-capi-${Date.now()}`;

    // Verify SSRF webhook rejection on .internal before creating the production EMQ test form
    let ssrfBlocked = false;
    try {
      await FormsService.createForm({
        title: 'SSRF Blocked Form',
        userId: testUserId,
        slug: `test42-ssrf-${Date.now()}`,
        settings: { webhookUrl: 'https://private-crm.internal/hook' },
      });
    } catch (e: any) {
      ssrfBlocked = e?.statusCode === 400;
    }
    check(ssrfBlocked, 'createForm blocks .internal SSRF webhookUrl with 400');

    const form = await FormsService.createForm({
      title: 'Test 42 Meta CAPI Purchase Flow',
      userId: testUserId,
      slug,
      settings: {
        pixelEventName: 'Lead',
        webhookUrl: 'https://hooks.example.com/private-crm',
        metaCapi: {
          enabled: true,
          pixelId: '554433221100998',
          accessToken: 'EAAG_E2E_META_TOKEN_7788',
          eventName: 'Purchase',
          currency: 'INR',
          testEventCode: 'TEST_LIVE_42',
          defaultCountry: 'in',
          defaultPhoneCountryCode: '91',
        },
      },
      fields: [
        { label: 'Full Name', type: 'TEXT', mapping: 'full_name', required: true },
        { label: 'Email', type: 'EMAIL', mapping: 'email', required: true },
        { label: 'Phone', type: 'PHONE', mapping: 'phone', required: true },
        { label: 'City', type: 'TEXT', mapping: 'city' },
        { label: 'State', type: 'TEXT', mapping: 'state' },
        { label: 'Pincode', type: 'TEXT', mapping: 'postal_code' },
        { label: 'Amount', type: 'NUMBER', mapping: 'amount' },
        { label: 'Order ID', type: 'TEXT', mapping: 'order_id' },
      ],
    });
    createdFormIds.push(form.id);

    const paymentWebhookSecret = await FormsService.rotatePaymentWebhookSecret(form.id, testUserId);
    check(paymentWebhookSecret.startsWith('tdpay_'), 'payment signing secret is generated for the form owner');
    const authForm = await FormsService.getFormById(form.id, testUserId);
    check(authForm.settings?.metaCapi?.accessTokenMasked === '••••7788' && !authForm.settings?.metaCapi?.accessTokenEnc, 'getFormById masks CAPI token cleanly');
    check(
      authForm.hasPaymentWebhookSecret === true && !('paymentWebhookSecretEnc' in authForm),
      'authenticated form reads expose only whether a payment secret exists'
    );

    const publicForm = await FormsService.getFormBySlug(form.slug, false);
    check(
      !publicForm.settings?.metaCapi?.accessTokenEnc &&
        !publicForm.settings?.metaCapi?.testEventCode &&
        !publicForm.settings?.webhookUrl &&
        !('paymentWebhookSecretEnc' in publicForm) &&
        publicForm.settings?.metaCapi?.pixelId === '554433221100998',
      'getFormBySlug strips CAPI and payment secrets while exposing safe Pixel metadata'
    );

    // 6. Standard Form Submission -> async CAPI retry & DB telemetry check
    const submitRes = await FormsService.submitForm(
      form.slug,
      {
        full_name: 'Riya Kapoor',
        email: 'Riya.Kapoor@Example.IN',
        phone: '9820011223',
        city: 'Mumbai',
        state: 'Maharashtra',
        postal_code: '400001',
        amount: '2499',
        order_id: 'ORD-42001',
      },
      {
        ipAddress: '103.85.10.22',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5)',
        fbp: 'fb.1.1765001111111.555444333',
        fbclid: 'IwAR_SubmitClick_42',
        eventId: 'dedup_form_42001',
        eventSourceUrl: 'https://store.180trafficdirector.pro/f/order?fbclid=IwAR_SubmitClick_42',
      }
    );

    check(submitRes.eventId === 'dedup_form_42001' && submitRes.pixelEventName === 'Lead', 'submitForm returns its deduplication eventId and safe pre-payment Lead event');
    check(submitRes.customData?.value === 2499 && submitRes.customData?.orderId === 'ORD-42001', 'submitForm returns value and order reference without asserting payment');

    // Wait for non-blocking setImmediate async CAPI dispatch + retry
    let updatedSub: any = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 150));
      const rows = await db.$queryRawUnsafe(
        `SELECT "eventId", "fbp", "fbc", "eventSourceUrl", "capiStatus", "capiEventsReceived", "capiLatencyMs" FROM "FormSubmission" WHERE "id" = $1`,
        submitRes.submissionId
      );
      if (rows?.[0]?.capiStatus === 'sent') {
        updatedSub = rows[0];
        break;
      }
    }

    check(updatedSub !== null && updatedSub.capiStatus === 'sent', 'Background CAPI dispatch recovered from 500 retry and persisted capiStatus=sent');
    check(updatedSub.eventId === 'dedup_form_42001' && updatedSub.capiEventsReceived === 1, 'Persists eventId & capiEventsReceived in PostgreSQL');
    check(String(updatedSub.fbc || '').endsWith('.IwAR_SubmitClick_42'), 'Persists synthesized _fbc click ID in FormSubmission');
    check(capturedRequests.length >= 2 && capturedRequests[0].url.includes(`/${version}/554433221100998/events`), 'Outbound POST hit Meta Graph API v22.0 endpoint');

    const lastSentEvent = capturedRequests[capturedRequests.length - 1].body.data[0];
    check(lastSentEvent.event_id === 'dedup_form_42001' && lastSentEvent.custom_data?.value === 2499, 'CAPI event payload matches browser Pixel event_id & value exactly');

    // 7. Headless Ingestion CAPI dispatch
    const headlessRes = await FormsService.ingestHeadlessSubmission(
      form.formCode || form.id,
      {
        customer: { first_name: 'Vikram', last_name: 'Sen', email: 'vikram@brand.co', phone: '+919811223344', city: 'Bengaluru', zip: '560001' },
        order: { id: 'ORD-HDL-88', total: 4999, currency: 'INR' },
        _fbp: 'fb.1.1765002222222.111222333',
        fbclid: 'IwAR_Headless_88',
        _event_id: 'dedup_headless_88',
      },
      { ipAddress: '49.36.120.11', userAgent: 'Mozilla/5.0 Chrome/126.0', referrer: 'https://checkout.example.com' }
    );

    check(headlessRes.eventId === 'dedup_headless_88', 'Headless capture preserves _event_id');
    let headlessSub: any = null;
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const rows = await db.$queryRawUnsafe(`SELECT "capiStatus", "eventId" FROM "FormSubmission" WHERE "id" = $1`, headlessRes.submissionId);
      if (rows?.[0]?.capiStatus === 'sent') {
        headlessSub = rows[0];
        break;
      }
    }
    check(headlessSub?.capiStatus === 'sent' && headlessSub?.eventId === 'dedup_headless_88', 'Headless form submission recorded successful Lead CAPI delivery');

    // 8. Tenant isolation & 1-click Test Event endpoint helper
    let denied = false;
    try {
      await FormCapiService.sendTestEvent(form.id, otherUserId);
    } catch (e: any) {
      denied = String(e.message).includes('denied') || String(e.message).includes('not found');
    }
    check(denied, 'Enforces strict userId tenant isolation on FormCapiService.sendTestEvent');

    const testDiag = await FormCapiService.sendTestEvent(form.id, testUserId);
    check(
      testDiag.success && testDiag.eventsReceived === 1 && (testDiag.hashedKeysSent?.length || 0) >= 13,
      'sendTestEvent dispatches 13-signal high-EMQ payload to Meta Test Events',
      `signals=${testDiag.hashedKeysSent?.length}`
    );

    console.log(`\n🎉 ALL ${passed} CHECKS PASSED — Meta CAPI EMQ Integration Verified!\n`);
  } finally {
    globalThis.fetch = originalFetch;
    for (const fid of createdFormIds) {
      await db.form.delete({ where: { id: fid } });
    }
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('❌ Test suite crashed:', err);
  process.exit(1);
});
