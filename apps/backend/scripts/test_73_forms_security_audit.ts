import express from 'express';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_73_security_audit_ephemeral_jwt_secret';
}

import { prisma } from '@workspace/db';
import {
  advertisingProtectedRoutes,
  advertisingPublicRoutes,
  developerFormsRoutes,
} from '../src/advertising';
import { protect } from '../src/middleware/auth';
import { DeveloperApiKeyService } from '@workspace/traffic-director';
import { FormCapiService } from '@workspace/advertising';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    console.error(`❌ SECURITY AUDIT FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
    process.exit(1);
  }
  passed++;
  console.log(`✅ SECURE [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🛡️ Running Test 73: Adversarial Security Penetration Audit (180 Forms)\n');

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
  const victimId = `test73_victim_${ts}`;
  const attackerId = `test73_attacker_${ts}`;

  try {
    await db.user.createMany({
      data: [
        { id: victimId, name: 'Victim 73', email: `${victimId}@test73.internal` },
        { id: attackerId, name: 'Attacker 73', email: `${attackerId}@test73.internal` },
      ],
    });

    await db.trafficDirectorSubscription.createMany({
      data: [
        { userId: victimId, planTier: 'ENTERPRISE', maxLinks: 11, status: 'ACTIVE' },
        { userId: attackerId, planTier: 'ENTERPRISE', maxLinks: 11, status: 'ACTIVE' },
      ],
    });

    const victimFullKey = await DeveloperApiKeyService.createKey(victimId, {
      name: 'Victim Full Scopes',
      scopes: ['forms:read', 'forms:write', 'forms:schema'],
    });
    const victimReadOnlyKey = await DeveloperApiKeyService.createKey(victimId, {
      name: 'Victim Read-Only Scope',
      scopes: ['forms:read'],
    });
    const victimWrongScopeKey = await DeveloperApiKeyService.createKey(victimId, {
      name: 'Victim Links Scope Only',
      scopes: ['links:read'],
    });
    const attackerFullKey = await DeveloperApiKeyService.createKey(attackerId, {
      name: 'Attacker Full Scopes',
      scopes: ['forms:read', 'forms:write', 'forms:schema'],
    });

    // Provision Victim Form + Attacker Form
    const victimCreateRes = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${victimFullKey.secret}`,
      },
      body: JSON.stringify({
        title: 'Victim Secure Form',
        fields: [
          { label: 'Name', mapping: 'full_name', type: 'TEXT', required: true },
          { label: 'Email', mapping: 'email', type: 'EMAIL', required: true },
        ],
        settings: {
          allowedDomains: ['acme.com'],
        },
      }),
    });
    const victimForm = ((await victimCreateRes.json()) as any)?.data?.form;
    check(
      victimCreateRes.status === 201 && Boolean(victimForm?.id),
      'Provisioned victim target form for red-team audit'
    );
    const victimSlug = victimForm.slug as string;
    const victimFormId = victimForm.id as string;
    const victimApiKey = victimForm.apiKey as string;

    const attackerFormRes = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${attackerFullKey.secret}`,
      },
      body: JSON.stringify({
        title: 'Attacker Bait Form',
        fields: [{ label: 'Name', mapping: 'full_name', type: 'TEXT', required: true }],
      }),
    });
    const attackerForm = ((await attackerFormRes.json()) as any)?.data?.form;

    // 1. Unauthenticated Schema Pollution & Mutation Blocked
    const spamPayload: Record<string, string> = {
      full_name: 'Spam Bot',
      email: 'spam@bot.invalid',
    };
    for (let i = 1; i <= 30; i++) {
      spamPayload[`injected_col_${i}`] = `evil_${i}`;
    }
    await fetch(`${baseUrl}/api/public/capture/${victimSlug}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://acme.com',
        Accept: 'application/json',
      },
      body: JSON.stringify(spamPayload),
    });
    const fieldCountAfterSpam = await db.formField.count({ where: { formId: victimFormId } });

    const unauthPublicSchema = await fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'merge', fields: [{ label: 'Pwned', type: 'TEXT' }] }),
    });
    const unauthDevCreate = await fetch(`${baseUrl}/api/v1/developer/forms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'No Auth Form' }),
    });
    check(
      fieldCountAfterSpam === 2 &&
        unauthPublicSchema.status === 401 &&
        unauthDevCreate.status === 401,
      'Unauthenticated schema pollution (30 fields) created 0 DB rows & unauthenticated schema APIs return 401'
    );

    // 2. Cross-Tenant IDOR Attacks Blocked
    const [idorDevGet, idorDevPut, idorFkeyPut, idorCorePatch] = await Promise.all([
      fetch(`${baseUrl}/api/v1/developer/forms/${victimFormId}/schema`, {
        headers: { Authorization: `Bearer ${attackerFullKey.secret}` },
      }),
      fetch(`${baseUrl}/api/v1/developer/forms/${victimSlug}/schema`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${attackerFullKey.secret}`,
        },
        body: JSON.stringify({ mode: 'replace', fields: [{ label: 'Hijacked', type: 'TEXT' }] }),
      }),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': attackerForm.apiKey,
        },
        body: JSON.stringify({ mode: 'replace', fields: [{ label: 'Hijacked', type: 'TEXT' }] }),
      }),
      fetch(`${baseUrl}/api/forms/${victimFormId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${attackerFullKey.secret}`,
        },
        body: JSON.stringify({ title: 'Hijacked Title' }),
      }),
    ]);
    check(
      idorDevGet.status === 404 &&
        idorDevPut.status === 404 &&
        idorFkeyPut.status === 401 &&
        idorCorePatch.status === 404,
      'Cross-tenant IDOR blocked across developer schema, fkey_ schema, and /api/forms routes (401/404)'
    );

    // 3. Scope Escalation Blocked (HTTP 403)
    const [escCreate, escSchemaPut, escCorePatch, escWrongScopeList] = await Promise.all([
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${victimReadOnlyKey.secret}`,
        },
        body: JSON.stringify({ title: 'Should Be 403' }),
      }),
      fetch(`${baseUrl}/api/v1/developer/forms/${victimSlug}/schema`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${victimReadOnlyKey.secret}`,
        },
        body: JSON.stringify({ mode: 'merge', fields: [{ label: 'X', type: 'TEXT' }] }),
      }),
      fetch(`${baseUrl}/api/forms/${victimFormId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${victimReadOnlyKey.secret}`,
        },
        body: JSON.stringify({ title: 'Scope Bypass Attempt' }),
      }),
      fetch(`${baseUrl}/api/v1/developer/forms`, {
        headers: { Authorization: `Bearer ${victimWrongScopeKey.secret}` },
      }),
    ]);
    check(
      escCreate.status === 403 &&
        escSchemaPut.status === 403 &&
        escCorePatch.status === 403 &&
        escWrongScopeList.status === 403,
      'API Key scope boundaries enforced: forms:read and links:read cannot escalate to write/schema (403)'
    );

    // 4. Query-String Credential Leak Rejected on Both Schema AND Submissions Routes
    const [qsGet, qsPut, qsSubs] = await Promise.all([
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema?apiKey=${victimApiKey}`),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema?apiKey=${victimApiKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'merge', fields: [{ label: 'Y', type: 'TEXT' }] }),
      }),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/submissions?apiKey=${victimApiKey}`),
    ]);
    check(
      qsGet.status === 401 && qsPut.status === 401 && qsSubs.status === 401,
      'Query-string ?apiKey= credentials rejected on public schema AND submissions endpoints (401)'
    );

    // 5. DoS Field Cap (> 50) & Invalid Field Types Rejected
    const fields51 = Array.from({ length: 51 }, (_, i) => ({
      label: `Field ${i}`,
      mapping: `f_${i}`,
      type: 'TEXT',
    }));
    const dosCapRes = await fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': victimApiKey },
      body: JSON.stringify({ mode: 'replace', fields: fields51 }),
    });
    const invalidTypeRes = await fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': victimApiKey },
      body: JSON.stringify({
        mode: 'merge',
        fields: [{ label: 'Bad Type', mapping: 'bad', type: 'EXECUTABLE_SCRIPT' }],
      }),
    });
    check(
      dosCapRes.status === 400 && invalidTypeRes.status === 400,
      'Schema > 50 field cap & unsupported field types rejected with HTTP 400'
    );

    // 6. Mass-Assignment & Credential Takeover Blocked
    const massAssignRes = await fetch(`${baseUrl}/api/v1/developer/forms/${victimSlug}/schema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${victimFullKey.secret}`,
      },
      body: JSON.stringify({
        userId: attackerId,
        apiKey: 'fkey_attacker_forced_override',
        paymentWebhookSecretEnc: 'forged_secret',
        mode: 'merge',
        settings: {
          metaCapi: { enabled: true, accessToken: 'EAAG_INJECTED', accessTokenEnc: 'injected_enc' },
        },
        fields: [
          {
            label: '<script>alert(1)</script>Safe Name',
            mapping: 'full_name',
            placeholder: 'javascript:alert(1)',
            type: 'TEXT',
            required: true,
          },
        ],
      }),
    });
    const rawVictimDb = await db.form.findUnique({ where: { id: victimFormId } });
    const rawFieldsDb = await db.formField.findMany({ where: { formId: victimFormId } });
    const sanitizedNameField = rawFieldsDb.find((f: any) => f.mapping === 'full_name');
    check(
      massAssignRes.status === 200 &&
        rawVictimDb.userId === victimId &&
        rawVictimDb.apiKey === victimApiKey &&
        !rawVictimDb.paymentWebhookSecretEnc &&
        !rawVictimDb.settings?.metaCapi?.accessToken &&
        !rawVictimDb.settings?.metaCapi?.accessTokenEnc &&
        sanitizedNameField?.label === 'alert(1)Safe Name' &&
        !sanitizedNameField?.label?.includes('<script>') &&
        !String(sanitizedNameField?.placeholder || '').toLowerCase().includes('javascript:'),
      'Mass-assignment (userId/apiKey/CAPI token) blocked & stored XSS / javascript: vectors stripped'
    );

    // 7. Prototype Pollution & Dangerous Redirect URLs Blocked
    const [protoRes, jsRedirectRes] = await Promise.all([
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': victimApiKey },
        body: JSON.stringify({
          mode: 'merge',
          fields: [{ label: 'Proto Attack', mapping: '__proto__', type: 'TEXT' }],
        }),
      }),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': victimApiKey },
        body: JSON.stringify({
          mode: 'merge',
          settings: { redirectUrl: 'javascript:alert(document.cookie)' },
          fields: [{ label: 'Name', mapping: 'full_name', type: 'TEXT', required: true }],
        }),
      }),
    ]);
    check(
      protoRes.status === 400 && jsRedirectRes.status === 400,
      '__proto__ mapping key & javascript: redirectUrl rejected with HTTP 400'
    );

    // 8. SSRF Webhook Protection (localhost, metadata IP, IPv6 loopback, RFC1918, .internal, .local)
    const ssrfUrls = [
      'http://127.0.0.1:4005/steal',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]:8080/hook',
      'http://10.0.0.8/private',
      'https://admin-svc.internal/webhook',
      'https://printer.local/webhook',
    ];
    for (const badUrl of ssrfUrls) {
      const ssrfRes = await fetch(`${baseUrl}/api/v1/developer/forms/${victimSlug}/schema`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${victimFullKey.secret}`,
        },
        body: JSON.stringify({
          mode: 'merge',
          settings: { webhookUrl: badUrl },
          fields: [{ label: 'Name', mapping: 'full_name', type: 'TEXT', required: true }],
        }),
      });
      check(ssrfRes.status === 400, `SSRF webhookUrl rejected (400): ${badUrl}`);
    }

    // 9. allowedDomains Spoof Prevention vs Valid Subdomain
    const [spoof1, spoof2, validSub] = await Promise.all([
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil-acme.com' },
        body: JSON.stringify({ full_name: 'Spoof 1', email: 's1@evil.com' }),
      }),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://acme.com.attacker.io' },
        body: JSON.stringify({ full_name: 'Spoof 2', email: 's2@evil.com' }),
      }),
      fetch(`${baseUrl}/api/public/forms/${victimSlug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://app.acme.com' },
        body: JSON.stringify({ full_name: 'Legit Subdomain', email: 'user@acme.com' }),
      }),
    ]);
    check(
      spoof1.status === 403 && spoof2.status === 403 && validSub.status === 201,
      'allowedDomains blocks suffix/prefix domain spoofs (403) while allowing exact subdomains (201)'
    );

    // 10. Rate Limiting Verification on public schema route (> 30 req/min -> 429)
    let got429 = false;
    for (let i = 0; i < 35; i++) {
      const rlRes = await fetch(`${baseUrl}/api/public/forms/${victimSlug}/api/schema`, {
        headers: { 'X-API-Key': victimApiKey },
      });
      if (rlRes.status === 429) {
        got429 = true;
        break;
      }
    }
    check(got429, 'Public schema endpoint enforces 30 req/min rate limit (HTTP 429)');

    // 11. Concurrent Quota Bypass Race Simulation (STARTER maxForms=1 under parallel burst)
    const raceStarterId = `test73_race_${ts}`;
    await db.user.create({
      data: { id: raceStarterId, name: 'Race Starter 73', email: `${raceStarterId}@test73.internal` },
    });
    await db.trafficDirectorSubscription.create({
      data: { userId: raceStarterId, planTier: 'STARTER', maxLinks: 1, status: 'ACTIVE' },
    });
    const raceKey = await DeveloperApiKeyService.createKey(raceStarterId, {
      name: 'Race Starter Key',
      scopes: ['forms:write'],
    });
    const raceResults = await Promise.all(
      [1, 2, 3].map((n) =>
        fetch(`${baseUrl}/api/v1/developer/forms`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${raceKey.secret}`,
          },
          body: JSON.stringify({
            title: `Race Form ${n}`,
            fields: [{ label: 'Email', mapping: 'email', type: 'EMAIL', required: true }],
          }),
        })
      )
    );
    const race201Count = raceResults.filter((r) => r.status === 201).length;
    const race403Count = raceResults.filter((r) => r.status === 403).length;
    const raceDbCount = await db.form.count({ where: { userId: raceStarterId } });
    check(
      race201Count === 1 && race403Count === 2 && raceDbCount === 1,
      'Concurrent Promise.all quota race allows strictly 1 form on STARTER plan (1x201, 2x403)'
    );

    // 12. Concurrent Idempotency Retry Simulation (3 simultaneous identical X-Idempotency-Key submits)
    const raceIdempKey = `race_idemp_${ts}`;
    const submitBurst = await Promise.all(
      [1, 2, 3].map(() =>
        fetch(`${baseUrl}/api/public/forms/${victimSlug}/submit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://acme.com',
            'X-Idempotency-Key': raceIdempKey,
          },
          body: JSON.stringify({
            full_name: 'Concurrent Retry Lead',
            email: 'concurrent@acme.com',
          }),
        })
      )
    );
    const idempDbRows = await db.formSubmission.count({
      where: { formId: victimFormId, eventId: raceIdempKey },
    });
    check(
      submitBurst.every((r) => r.status === 200 || r.status === 201) && idempDbRows === 1,
      'Concurrent Promise.all X-Idempotency-Key retries coalesce into strictly 1 FormSubmission row'
    );

    console.log(`\n🛡️ ALL ${passed} SECURITY PENETRATION CHECKS PASSED!\n`);
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.user
      .deleteMany({ where: { email: { endsWith: '@test73.internal' } } })
      .catch(() => null);
    await prisma.$disconnect();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
  console.error('❌ Test 73 crashed:', err);
  process.exit(1);
});
