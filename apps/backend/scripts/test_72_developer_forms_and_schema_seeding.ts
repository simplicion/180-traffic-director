import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_72_developer_forms_ephemeral_jwt_secret';
}

import { prisma } from '@workspace/db';
import { advertisingProtectedRoutes, advertisingPublicRoutes, developerFormsRoutes } from '../src/advertising';
import { protect } from '../src/middleware/auth';
import { DeveloperApiKeyService } from '@workspace/traffic-director';
import { FormCapiService, FormsService } from '@workspace/advertising';
import {
  buildDeveloperAiPrompt,
  buildDeveloperCodeSnippet,
} from '../../frontend/app/(platform)/(advertising-app)/forms/[id]/_components/form-developer-prompt';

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
  console.log('\n🧪 Running Test 72: Developer Forms Terminal Creation, Schema Seeding & Unified Submit E2E\n');

  await FormCapiService.ensureSubmissionCapiColumns();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use('/api/public', advertisingPublicRoutes);
  app.use('/api/v1/developer/forms', protect, developerFormsRoutes);
  app.use('/api', protect, advertisingProtectedRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const ts = Date.now();
  const proUserId = `test72_pro_${ts}`;
  const starterUserId = `test72_starter_${ts}`;
  const createdLiveSubmissionIds: string[] = [];

  try {
    await db.user.createMany({
      data: [
        { id: proUserId, name: 'Pro Dev 72', email: `${proUserId}@test72.internal` },
        { id: starterUserId, name: 'Starter Dev 72', email: `${starterUserId}@test72.internal` },
      ],
    });

    await db.trafficDirectorSubscription.createMany({
      data: [
        {
          userId: proUserId,
          planTier: 'PRO',
          maxLinks: 3,
          status: 'ACTIVE',
        },
        {
          userId: starterUserId,
          planTier: 'STARTER',
          maxLinks: 1,
          status: 'ACTIVE',
        },
      ],
    });

    const proKeyResult = await DeveloperApiKeyService.createKey(proUserId, {
      name: 'CI Terminal Pro Key',
      scopes: ['forms:read', 'forms:write', 'forms:schema'],
    });
    const starterKeyResult = await DeveloperApiKeyService.createKey(starterUserId, {
      name: 'CI Terminal Starter Key',
      scopes: ['forms:read', 'forms:write', 'forms:schema'],
    });

    // 1. Terminal POST /api/v1/developer/forms creates form + initial fields + returns fkey_
    const createRes = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({
        title: 'AI Terminal Lead Intake',
        description: 'Created directly via terminal developer API',
        formType: 'HEADLESS_ENDPOINT',
        fields: [
          { label: 'Full Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Work Email', mapping: 'email', type: 'EMAIL', required: true },
          { label: 'Phone Number', mapping: 'phone', type: 'PHONE', required: true },
          {
            label: 'Plan Tier',
            mapping: 'plan',
            type: 'SELECT',
            options: ['Starter', 'Growth', 'Scale'],
            required: false,
          },
        ],
      }),
    });
    const createJson: any = await createRes.json();
    const form = createJson?.data?.form;
    check(
      createRes.status === 201 &&
        Boolean(form?.id) &&
        Boolean(form?.slug) &&
        String(form?.apiKey || '').startsWith('fkey_') &&
        form?.settings?.allowAutoSchema === false &&
        Array.isArray(form?.fields) &&
        form.fields.length === 4,
      'POST /api/v1/developer/forms creates form with 4 seeded fields & default allowAutoSchema=false'
    );

    const formId = form.id as string;
    const formSlug = form.slug as string;
    const formApiKey = form.apiKey as string;
    const originalEmailFieldId = form.fields.find((f: any) => f.mapping === 'email')?.id;

    // 2. Plan Quota Enforcement on STARTER tier (max 1 form)
    const starterFirst = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${starterKeyResult.secret}`,
      },
      body: JSON.stringify({
        title: 'Starter First Form',
        fields: [{ label: 'Email', mapping: 'email', type: 'EMAIL', required: true }],
      }),
    });
    const starterSecond = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${starterKeyResult.secret}`,
      },
      body: JSON.stringify({
        title: 'Starter Second Form (Should Fail Quota)',
        fields: [{ label: 'Email', mapping: 'email', type: 'EMAIL', required: true }],
      }),
    });
    const starterSecondJson: any = await starterSecond.json();
    check(
      starterFirst.status === 201 &&
        starterSecond.status === 403 &&
        starterSecondJson?.code === 'SUBSCRIPTION_REQUIRED',
      'POST /api/v1/developer/forms enforces STARTER 1-form quota limit (403 SUBSCRIPTION_REQUIRED)'
    );

    // 3. Schema Inspection via both td_live_ and fkey_
    const [devListRes, devSchemaRes, pubSchemaRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        headers: { Authorization: `Bearer ${proKeyResult.secret}` },
      }),
      fetch(`${baseUrl}/api/v1/developer/forms/${formSlug}/schema`, {
        headers: { Authorization: `Bearer ${proKeyResult.secret}` },
      }),
      fetch(`${baseUrl}/api/public/forms/${formSlug}/api/schema`, {
        headers: { 'X-API-Key': formApiKey },
      }),
    ]);
    const devListJson: any = await devListRes.json();
    const devSchemaJson: any = await devSchemaRes.json();
    const pubSchemaJson: any = await pubSchemaRes.json();
    check(
      devListRes.status === 200 &&
        (devListJson?.data?.forms || []).some((f: any) => f.id === formId) &&
        devSchemaRes.status === 200 &&
        pubSchemaRes.status === 200 &&
        pubSchemaJson?.data?.fields?.length === 4 &&
        !pubSchemaJson?.data?.apiKey,
      'GET /api/v1/developer/forms & GET /schema endpoints return clean field schema without leaking secrets'
    );

    // 4. Unified Submit with Flat JSON + 7-digit E.164 phone + X-Idempotency-Key
    const idempKey = `idemp_flat_${ts}`;
    const flatSubmit1 = await fetch(`${baseUrl}/api/public/forms/${formSlug}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempKey,
      },
      body: JSON.stringify({
        full_name: 'Aarav Sharma',
        email: 'aarav@company.in',
        phone: '+919876543', // 9 digits -> valid within 7-15 digits
        plan: 'Growth',
      }),
    });
    const flatJson1: any = await flatSubmit1.json();

    const flatSubmitDup = await fetch(`${baseUrl}/api/public/forms/${formSlug}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempKey,
      },
      body: JSON.stringify({
        full_name: 'Aarav Sharma Retry',
        email: 'aarav@company.in',
        phone: '+919876543',
      }),
    });
    const flatJsonDup: any = await flatSubmitDup.json();

    check(
      flatSubmit1.status === 201 &&
        Boolean(flatJson1?.data?.submissionId) &&
        flatSubmitDup.status === 200 &&
        flatJsonDup?.data?.deduplicated === true &&
        flatJsonDup?.data?.submissionId === flatJson1?.data?.submissionId,
      'POST /submit accepts flat JSON + 7-15 digit phone & deduplicates identical X-Idempotency-Key retries'
    );

    // 5. Seed / Merge Schema via X-API-Key: fkey_ (adds company, preserves existing email field ID + values)
    const mergeSchemaRes = await fetch(`${baseUrl}/api/public/forms/${formSlug}/api/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': formApiKey,
      },
      body: JSON.stringify({
        mode: 'merge',
        fields: [
          { label: 'Work Email (Verified)', mapping: 'email', type: 'EMAIL', required: true },
          { label: 'Company Name', mapping: 'company', type: 'TEXT', required: true },
        ],
      }),
    });
    const mergeSchemaJson: any = await mergeSchemaRes.json();
    const mergedEmailField = (mergeSchemaJson?.data?.fields || []).find(
      (f: any) => f.mapping === 'email'
    );
    const mergedCompanyField = (mergeSchemaJson?.data?.fields || []).find(
      (f: any) => f.mapping === 'company'
    );
    check(
      mergeSchemaRes.status === 200 &&
        mergeSchemaJson?.data?.stats?.total === 5 &&
        mergeSchemaJson?.data?.stats?.created === 1 &&
        mergeSchemaJson?.data?.stats?.updated === 1 &&
        mergedEmailField?.id === originalEmailFieldId &&
        mergedCompanyField?.required === true,
      'PUT /api/public/forms/:slug/api/schema (merge) adds Company without resetting existing field IDs/leads'
    );

    // Verify historical submission values stayed intact after merge
    const subsCheckRes = await fetch(`${baseUrl}/api/public/forms/${formSlug}/api/submissions`, {
      headers: { 'X-API-Key': formApiKey },
    });
    const subsCheckJson: any = await subsCheckRes.json();
    const firstSub = (subsCheckJson?.submissions || []).find(
      (s: any) => s.id === flatJson1?.data?.submissionId
    );
    check(
      subsCheckRes.status === 200 &&
        firstSub?.data?.full_name === 'Aarav Sharma' &&
        firstSub?.data?.email === 'aarav@company.in',
      'Existing lead values preserved after PUT /schema merge'
    );

    // 6. Structured HTTP 422 Validation Errors for missing required field & bad phone
    const missingFieldRes = await fetch(`${baseUrl}/api/public/forms/${formSlug}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: {
          full_name: 'Missing Company Lead',
          email: 'lead2@company.in',
          phone: '12345', // too short (<7 digits)
        },
      }),
    });
    const missingFieldJson: any = await missingFieldRes.json();
    check(
      missingFieldRes.status === 422 &&
        Array.isArray(missingFieldJson?.missingFields) &&
        missingFieldJson.missingFields.some((f: any) => f.key === 'company') &&
        Array.isArray(missingFieldJson?.invalidFields) &&
        missingFieldJson.invalidFields.some((f: any) => f.key === 'phone'),
      'POST /submit returns structured 422 with missingFields (company) & invalidFields (phone < 7 digits)'
    );

    // 7. Submit with { values } wrapper & distinct submission without explicit eventId -> creates second submission
    const valuesWrapperRes = await fetch(`${baseUrl}/api/public/forms/${formSlug}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: {
          full_name: 'Diya Patel',
          email: 'diya@studio.in',
          phone: '+919876543210',
          company: 'Studio D',
        },
      }),
    });
    const valuesWrapperJson: any = await valuesWrapperRes.json();
    check(
      valuesWrapperRes.status === 201 &&
        valuesWrapperJson?.data?.submissionId !== flatJson1?.data?.submissionId,
      'POST /submit supports { values: { ... } } payload & creates distinct submission without false dedup'
    );

    // 8. Replace schema mode historical-data guard (409 without confirmDeleteData, 200 with confirmDeleteData=true)
    const blockedReplaceRes = await fetch(`${baseUrl}/api/v1/developer/forms/${formSlug}/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({
        mode: 'replace',
        fields: [
          { label: 'Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Email', mapping: 'email', type: 'EMAIL', required: true },
        ],
      }),
    });
    check(
      blockedReplaceRes.status === 409,
      'PUT /schema (replace) blocks accidental deletion of fields with historical answers (409 Conflict)'
    );

    const replaceRes = await fetch(`${baseUrl}/api/v1/developer/forms/${formSlug}/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({
        mode: 'replace',
        confirmDeleteData: true,
        settings: { allowAutoSchema: false },
        fields: [
          { label: 'Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Email', mapping: 'email', type: 'EMAIL', required: true },
        ],
      }),
    });
    const replaceJson: any = await replaceRes.json();
    check(
      replaceRes.status === 200 &&
        replaceJson?.data?.stats?.total === 2 &&
        replaceJson?.data?.stats?.deleted === 3,
      'PUT /api/v1/developer/forms/:slug/schema (replace + confirmDeleteData) cleanly prunes removed fields'
    );

    // Settings-only PUT /schema without fields array
    const settingsOnlyRes = await fetch(`${baseUrl}/api/v1/developer/forms/${formSlug}/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({
        settings: { submitButtonText: 'Send Lead Now' },
      }),
    });
    const settingsOnlyJson: any = await settingsOnlyRes.json();
    check(
      settingsOnlyRes.status === 200 &&
        settingsOnlyJson?.data?.settings?.submitButtonText === 'Send Lead Now' &&
        settingsOnlyJson?.data?.fields?.length === 2,
      'PUT /schema allows settings-only updates without re-sending fields array'
    );

    // Structured HTTP 422 parity on /api/public/capture/:slug when required fields are missing or phone invalid
    const capture422Res = await fetch(`${baseUrl}/api/public/capture/${formSlug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ full_name: 'Missing Email Capture' }),
    });
    const capture422Json: any = await capture422Res.json();
    check(
      capture422Res.status === 422 &&
        Array.isArray(capture422Json?.missingFields) &&
        capture422Json.missingFields.some((f: any) => f.key === 'email'),
      'POST /api/public/capture/:slug returns structured 422 missingFields parity'
    );

    // Verify locked capture ignores unknown extra key
    const lockedCapRes = await fetch(`${baseUrl}/api/public/capture/${formSlug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        full_name: 'Locked Capture User',
        email: 'locked@company.in',
        unseeded_extra: 'should_not_create_column',
      }),
    });
    const lockedCapSchema = await (
      await fetch(`${baseUrl}/api/public/forms/${formSlug}/api/schema`, {
        headers: { 'X-API-Key': formApiKey },
      })
    ).json();
    check(
      lockedCapRes.status === 201 &&
        lockedCapSchema?.data?.fields?.length === 2 &&
        !(lockedCapSchema?.data?.fields || []).some((f: any) => f.mapping === 'unseeded_extra'),
      'Schema Lock (allowAutoSchema=false) prevents anonymous capture payloads from creating unknown fields'
    );

    // Enable allowAutoSchema=true via td_live_ & verify auto-discovery works when explicitly opted-in
    await fetch(`${baseUrl}/api/v1/developer/forms/${formSlug}/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({
        mode: 'merge',
        settings: { allowAutoSchema: true },
        fields: [
          { label: 'Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Email', mapping: 'email', type: 'EMAIL', required: true },
        ],
      }),
    });
    const unlockedCapRes = await fetch(`${baseUrl}/api/public/capture/${formSlug}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        full_name: 'OptIn User',
        email: 'optin@company.in',
        utmsource_custom: 'meta_reel',
      }),
    });
    const unlockedSchema = await (
      await fetch(`${baseUrl}/api/public/forms/${formSlug}/api/schema`, {
        headers: { 'X-API-Key': formApiKey },
      })
    ).json();
    check(
      unlockedCapRes.status === 201 &&
        (unlockedSchema?.data?.fields || []).some((f: any) => f.mapping === 'utmsource_custom'),
      'Opt-in allowAutoSchema=true permits legacy dynamic field auto-discovery on /capture/:slug'
    );

    // 9. Live Verification on dashw592sn & ecmxay55mh if seeded in database
    for (const liveSlug of ['dashw592sn', 'ecmxay55mh']) {
      const liveForm = await db.form.findFirst({
        where: { OR: [{ slug: liveSlug }, { formCode: liveSlug }] },
      });
      if (liveForm) {
        const liveSubmit = await fetch(`${baseUrl}/api/public/forms/${liveSlug}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: 'Test 72 E2E Inquiry',
            email: `test72.${liveSlug}@example.in`,
            phone: '+919876543210',
            selected_offering: 'E2E Check',
            agreed_to_terms: 'true',
          }),
        });
        const liveJson: any = await liveSubmit.json();
        if (liveJson?.data?.submissionId) {
          createdLiveSubmissionIds.push(liveJson.data.submissionId);
        }
        check(
          liveSubmit.status === 201 && Boolean(liveJson?.data?.submissionId),
          `Live production form ${liveSlug} accepts flat developer JSON submit cleanly`
        );
      } else {
        console.log(`ℹ️ Skipping live check for ${liveSlug} (not present in current DB)`);
      }
    }

    // 10. Custom Slug Contract (valid, malformed 400, duplicate 409) & short title (400)
    const customSlug = `ai-custom-slug-${ts}`;
    const [shortTitleRes, badSlugRes, customSlugRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${proKeyResult.secret}`,
        },
        body: JSON.stringify({ title: 'X' }),
      }),
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${proKeyResult.secret}`,
        },
        body: JSON.stringify({ title: 'Valid Title', slug: 'BAD SLUG!!' }),
      }),
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${proKeyResult.secret}`,
        },
        body: JSON.stringify({ title: 'Custom Slug Form', slug: customSlug }),
      }),
    ]);
    const customSlugJson: any = await customSlugRes.json();
    const dupSlugRes = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proKeyResult.secret}`,
      },
      body: JSON.stringify({ title: 'Duplicate Slug Form', slug: customSlug }),
    });
    check(
      shortTitleRes.status === 400 &&
        badSlugRes.status === 400 &&
        customSlugRes.status === 201 &&
        customSlugJson?.data?.form?.slug === customSlug &&
        dupSlugRes.status === 409,
      'POST /api/v1/developer/forms enforces 2-120 char title, ^[a-z0-9][a-z0-9-]{2,60}$ slug, and 409 conflict'
    );

    // 11. Vanity inquiry > 15 digits phone parity check
    let rejectedLongPhone = false;
    try {
      FormsService.validatePublicVanityInquiryPayload({
        offeringType: 'service',
        selectedOffering: 'performance-marketing',
        fullName: 'Long Phone User',
        email: 'longphone@example.com',
        phone: '+9112345678901234567',
        agreedToTerms: true,
      });
    } catch {
      rejectedLongPhone = true;
    }
    check(
      rejectedLongPhone,
      'validatePublicVanityInquiryPayload rejects > 15 digit phone numbers (E.164 parity)'
    );

    // 12. AI Integration Prompt Helper Self-Test (zero secret leak + live fields + curl + 201 example)
    const integratePrompt = buildDeveloperAiPrompt({
      mode: 'integrate',
      apiBase: 'https://api.180trafficdirector.pro',
      effectiveId: customSlug,
      formTitle: 'Custom Slug Form',
      fields: [
        { label: 'Full Name', mapping: 'full_name', type: 'TEXT', required: true },
        { label: 'Work Email', mapping: 'email', type: 'EMAIL', required: true },
      ],
    });
    const schemaSnippet = buildDeveloperCodeSnippet({
      action: 'schema',
      lang: 'curl',
      apiBase: 'https://api.180trafficdirector.pro',
      effectiveId: customSlug,
      fields: [],
    });
    check(
      integratePrompt.includes(customSlug) &&
        integratePrompt.includes('"mapping": "full_name"') &&
        integratePrompt.includes('"mapping": "email"') &&
        integratePrompt.includes('curl -X POST') &&
        integratePrompt.includes('Expected HTTP 201 JSON Response') &&
        integratePrompt.includes('$FORM_API_KEY') &&
        !integratePrompt.includes('fkey_test') &&
        !integratePrompt.includes(formApiKey) &&
        schemaSnippet.includes('$FORM_API_KEY'),
      'AI Prompt & code snippet helpers include live fields, curl/201 verification & zero hardcoded secrets'
    );

    console.log(`\n🎉 ALL ${passed} FUNCTIONAL DEVELOPER FORMS & SCHEMA CHECKS PASSED!\n`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (createdLiveSubmissionIds.length > 0) {
      await db.formSubmission
        .deleteMany({ where: { id: { in: createdLiveSubmissionIds } } })
        .catch(() => null);
    }
    await db.user
      .deleteMany({ where: { email: { endsWith: '@test72.internal' } } })
      .catch(() => null);
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('❌ Test 72 crashed:', err);
  process.exit(1);
});
