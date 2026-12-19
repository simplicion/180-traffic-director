import express from 'express';
import http from 'http';
import { advertisingPublicRoutes } from '../src/advertising';
import { FormsService } from '@workspace/advertising';

let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    throw new Error(`${label}${detail ? ` — ${detail}` : ''}`);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🧪 Running Test 70: Public Vanity Inquiry (180 Forms) Validation & Route Contracts\n');

  // 1. Direct validator checks
  const serviceValidated = FormsService.validatePublicVanityInquiryPayload({
    offeringType: 'service',
    selectedOffering: 'end-to-end-meta-ads-management',
    offeringTitle: 'End-to-End Managed Meta Ads Growth',
    category: 'Performance Management',
    priceTier: '₹24,999/mo · $299/mo',
    sourcePage: '/services/end-to-end-meta-ads-management',
    fullName: '  Aarav Sharma ',
    email: 'AARAV@BrandScale.in ',
    phone: '+91 9876543210',
    company: 'Velora Ayurveda',
    monthlyBudget: '₹1L – ₹3L / mo',
    targetVertical: 'Ayurvedic & Wellness',
    agreedToTerms: true,
    utmSource: 'meta',
    utmCampaign: 'q4_growth',
    fbclid: 'fb.1.123456',
  });

  check(!serviceValidated.honeypotTriggered, 'Valid service inquiry does not trigger honeypot');
  check(
    serviceValidated.targetFormSlug === (process.env.PUBLIC_SERVICE_INQUIRY_FORM_SLUG || 'dashw592sn'),
    'Default service inquiry routes to canonical dashw592sn service form slug',
    serviceValidated.targetFormSlug
  );
  check(serviceValidated.normalizedPayload.email === 'aarav@brandscale.in', 'Email is trimmed and lowercased');
  check(serviceValidated.normalizedPayload.full_name === 'Aarav Sharma', 'Name is trimmed cleanly');
  check(serviceValidated.normalizedPayload.selected_offering === 'end-to-end-meta-ads-management', 'Selected offering preserved');
  check(serviceValidated.normalizedPayload.source_page === '/services/end-to-end-meta-ads-management', 'Source page preserved');

  const courseValidated = FormsService.validatePublicVanityInquiryPayload({
    offeringType: 'course',
    selectedOffering: 'meta-ads-mastery-bootcamp',
    fullName: 'Neha Verma',
    email: 'neha@example.com',
    phone: '+91 9811122233',
    experienceLevel: 'Intermediate Media Buyer',
    agreedToTerms: 'true',
    formSlug: 'custom-course-vanity',
  });

  check(courseValidated.offeringType === 'course', 'Course offeringType resolved');
  check(courseValidated.targetFormSlug === 'custom-course-vanity', 'Custom vanity formSlug accepted when valid');

  const invalidSlugFallback = FormsService.validatePublicVanityInquiryPayload({
    offeringType: 'course',
    selectedOffering: 'creative-hooks-and-compliance-masterclass',
    fullName: 'Rohan Mehta',
    email: 'rohan@example.com',
    phone: '9876501234',
    agreedToTerms: true,
    formSlug: '../bad/slug!!',
  });
  check(
    invalidSlugFallback.targetFormSlug === (process.env.PUBLIC_COURSE_INQUIRY_FORM_SLUG || 'ecmxay55mh'),
    'Malformed custom formSlug safely falls back to canonical course form slug (ecmxay55mh)',
    invalidSlugFallback.targetFormSlug
  );

  // Validation rejection checks
  const rejectionCases: Array<[Record<string, any>, string]> = [
    [{ offeringType: 'service', fullName: 'Test', email: 'a@b.com', phone: '9876543210', agreedToTerms: true }, 'Missing selectedOffering'],
    [{ offeringType: 'service', selectedOffering: 'x', fullName: 'A', email: 'a@b.com', phone: '9876543210', agreedToTerms: true }, 'Short name'],
    [{ offeringType: 'service', selectedOffering: 'x', fullName: 'Aarav', email: 'not-an-email', phone: '9876543210', agreedToTerms: true }, 'Invalid email'],
    [{ offeringType: 'service', selectedOffering: 'x', fullName: 'Aarav', email: 'a@b.com', phone: '123', agreedToTerms: true }, 'Short phone'],
    [{ offeringType: 'service', selectedOffering: 'x', fullName: 'Aarav', email: 'a@b.com', phone: '9876543210', agreedToTerms: false }, 'Missing Terms acceptance'],
  ];

  for (const [badPayload, label] of rejectionCases) {
    let rejected = false;
    try {
      FormsService.validatePublicVanityInquiryPayload(badPayload);
    } catch {
      rejected = true;
    }
    check(rejected, `Validator rejects: ${label}`);
  }

  // 2. Express HTTP route tests (offline DB-mocked cleanly via stubbed FormsService lookup & ingest)
  const originalGetCached = FormsService.getCachedOrFetchForm;
  const originalIngest = FormsService.ingestHeadlessSubmission;
  const capturedCalls: Array<{ slug: string; payload: any }> = [];

  FormsService.getCachedOrFetchForm = (async (slug: string) => ({
    id: `form_${slug}`,
    slug,
    title: `Mock ${slug}`,
    isActive: true,
    fields: [],
    settings: {},
  })) as any;

  FormsService.ingestHeadlessSubmission = (async (slug: string, payload: any) => {
    capturedCalls.push({ slug, payload });
    return {
      success: true,
      submissionId: 'sub_test_70_001',
      eventId: payload._event_id || 'evt_test_70_001',
      formCode: 'td70demo',
      dealId: null,
      leadId: null,
      clientId: null,
      redirectUrl: null,
      pixelEventName: 'Lead',
      customData: { contentName: payload.offering_title },
      successMessage: 'Thank you! Mock captured.',
      data: payload,
    };
  }) as any;

  const app = express();
  app.use(express.json());
  app.use('/api/public', advertisingPublicRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 2a. POST /api/public/forms/inquiry — valid Service payload
    const svcRes = await fetch(`${baseUrl}/api/public/forms/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        offeringType: 'service',
        selectedOffering: 'compliant-high-scrutiny-advertising',
        offeringTitle: 'High-Scrutiny Industry Growth Retainer',
        category: 'Regulated & Sensitive Categories',
        priceTier: '₹34,999/mo · $399/mo',
        sourcePage: '/services/compliant-high-scrutiny-advertising',
        fullName: 'Priya Nair',
        email: 'priya@ayurcraft.in',
        phone: '+91 9988776655',
        company: 'AyurCraft India',
        monthlyBudget: '₹3L – ₹10L / mo',
        websiteUrl: 'https://ayurcraft.in',
        notes: 'Need compliant funnel + server CAPI for skin wellness.',
        agreedToTerms: true,
        eventId: 'evt_custom_70_service',
      }),
    });
    const svcJson: any = await svcRes.json();
    check(svcRes.status === 201 && svcJson.success === true, 'POST /api/public/forms/inquiry returns 201 for valid service inquiry');
    check(svcJson.data?.formSlug === 'dashw592sn', 'Response returns canonical service formSlug (dashw592sn)');
    check(svcJson.data?.eventId === 'evt_custom_70_service', 'Event ID propagated for CAPI dedup');
    check(capturedCalls.length === 1 && capturedCalls[0].payload.source_page === '/services/compliant-high-scrutiny-advertising', 'Source page captured in ingested payload');

    // 2b. POST /api/public/inquiry alias — valid Course payload
    const courseRes = await fetch(`${baseUrl}/api/public/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        offeringType: 'course',
        selectedOffering: 'creative-hooks-and-compliance-masterclass',
        offeringTitle: 'High-Converting Creative Hooks, Hinglish Scripts & Ad Policy Compliance',
        sourcePage: '/courses/creative-hooks-and-compliance-masterclass',
        fullName: 'Kabir Gill',
        email: 'kabir@agency.io',
        phone: '+91 9810011223',
        experienceLevel: 'Performance Marketer',
        agreedToTerms: true,
      }),
    });
    const courseJson: any = await courseRes.json();
    check(
      courseRes.status === 201 && courseJson.data?.formSlug === 'ecmxay55mh',
      'POST /api/public/inquiry alias routes course inquiry to ecmxay55mh',
      `status=${courseRes.status} slug=${courseJson.data?.formSlug}`
    );

    // 2c. Honeypot trap returns 201 quarantined without calling ingest
    const trapRes = await fetch(`${baseUrl}/api/public/forms/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        offeringType: 'service',
        selectedOffering: 'end-to-end-meta-ads-management',
        _gotcha: 'i-am-a-bot',
      }),
    });
    const trapJson: any = await trapRes.json();
    check(trapRes.status === 201 && trapJson.success === true, 'Honeypot trap safely absorbs spam request');
    check(capturedCalls.length === 2, 'Honeypot request did NOT call ingestHeadlessSubmission');

    // 2d. Missing fields returns HTTP 400 with clean validation error
    const badRes = await fetch(`${baseUrl}/api/public/forms/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        offeringType: 'service',
        selectedOffering: 'end-to-end-meta-ads-management',
        fullName: 'Test User',
        email: 'bad-email',
        phone: '9876543210',
        agreedToTerms: true,
      }),
    });
    const badJson: any = await badRes.json();
    check(badRes.status === 400 && badJson.success === false, 'Invalid inquiry returns HTTP 400');

    console.log(`\n🎉 ALL TEST 70 CHECKS PASSED (${passed}/${passed})!\n`);
  } finally {
    FormsService.getCachedOrFetchForm = originalGetCached;
    FormsService.ingestHeadlessSubmission = originalIngest;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

run().catch((err) => {
  console.error('❌ Test 70 failed:', err);
  process.exit(1);
});

