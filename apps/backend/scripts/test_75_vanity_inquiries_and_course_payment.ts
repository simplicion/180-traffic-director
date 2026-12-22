import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { FormsService } from '@workspace/advertising';
import { advertisingPublicRoutes } from '../src/advertising';
import { CourseCheckoutService } from '../src/services/course-checkout.service';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    throw new Error(`${label}${detail ? ` — ${detail}` : ''}`);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🧪 Running Test 75: Vanity Forms (#dashw592sn & #ecmxay55mh), Course ₹999 Payment & Welcome Email\n');

  const app = express();
  app.use(
    express.json({
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use('/api/public', advertisingPublicRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const createdSubmissionIds: string[] = [];

  try {
    // 0. Ensure existing DB forms (if present) have structured fields provisioned too
    const existingServiceForm = await db.form.findUnique({
      where: { slug: 'dashw592sn' },
      include: { fields: true },
    });
    if (existingServiceForm) {
      await FormsService.ensureVanityInquiryFields(existingServiceForm, 'service');
    }
    const existingCourseForm = await db.form.findUnique({
      where: { slug: 'ecmxay55mh' },
      include: { fields: true },
    });
    if (existingCourseForm) {
      await FormsService.ensureVanityInquiryFields(existingCourseForm, 'course');
    }

    // 1. Submit Service Inquiry (#dashw592sn) & confirm full field capture (no payment required)
    const serviceRes = await fetch(`${baseUrl}/api/public/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formSlug: 'dashw592sn',
        offeringType: 'service',
        selectedOffering: 'sales-generation-services',
        offeringTitle: 'Sales Generation',
        category: 'Full-Funnel Revenue · All Services & Server Included',
        priceTier: '₹21,000 / $249 (50% Before Starting · 50% After 15 Days)',
        fullName: 'Vikram Mehta',
        email: 'vikram.test75@example.com',
        phone: '+91 9811122233',
        company: 'HerbalPure D2C',
        monthlyBudget: '₹1,50,000 – ₹5,00,000 ($1,800 – $6,000/mo)',
        targetVertical: 'Ayurvedic, Wellness, Nutrition & Skincare',
        notes: 'Need CAPI purchase webhook + Meta scaling',
        agreedToTerms: true,
        utmSource: 'meta',
        utmCampaign: 'service_test_75',
      }),
    });
    const serviceJson: any = await serviceRes.json();
    check(serviceRes.status === 201 && serviceJson.success === true, 'Service inquiry into #dashw592sn succeeded');
    const serviceSubId = serviceJson.data?.submissionId;
    check(Boolean(serviceSubId), 'Service inquiry returned submissionId', serviceSubId);
    createdSubmissionIds.push(serviceSubId);

    const savedServiceSub = await db.formSubmission.findUnique({
      where: { id: serviceSubId },
      include: { form: { include: { fields: true } }, values: { include: { field: true } } },
    });
    check(
      (savedServiceSub?.form?.fields?.length || 0) >= 12,
      'Service form #dashw592sn has all structured fields provisioned',
      `fields=${savedServiceSub?.form?.fields?.length}`
    );
    const serviceValueMappings = new Set(
      (savedServiceSub?.values || []).map((v: any) => v.field?.mapping)
    );
    check(
      serviceValueMappings.has('full_name') &&
        serviceValueMappings.has('email') &&
        serviceValueMappings.has('phone') &&
        serviceValueMappings.has('selected_offering') &&
        serviceValueMappings.has('monthly_budget') &&
        serviceValueMappings.has('target_vertical'),
      'Service submission saved structured FormSubmissionValue rows for all form inputs'
    );

    // 2. Security boundary: Block instant course checkout against service submission #dashw592sn
    const blockedCheckoutRes = await fetch(`${baseUrl}/api/public/offerings/course-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submissionId: serviceSubId,
        courseSlug: 'meta-ads-mastery-bootcamp',
      }),
    });
    check(
      blockedCheckoutRes.status === 403,
      'Course instant checkout rejects service submission from #dashw592sn (403)'
    );

    // 3. Submit Course Inquiry (#ecmxay55mh) & launch instant ₹999 checkout
    const courseRes = await fetch(`${baseUrl}/api/public/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formSlug: 'ecmxay55mh',
        offeringType: 'course',
        selectedOffering: 'meta-ads-mastery-bootcamp',
        offeringTitle:
          'Complete Ad Approvals, Image & Video Creatives, Website Cloaking & Lead/Sales Generation Masterclass',
        category: 'All-in-One Ads, Creatives & Edge Routing',
        priceTier: '₹999 / $12 (one-time lifetime access)',
        fullName: 'Ananya Verma',
        email: 'ananya.student75@example.com',
        phone: '+91 9876501234',
        company: 'GrowthLabs Media',
        experienceLevel: 'Freelancer / Media Buyer Scaling Client Accounts',
        goal: 'Master edge cloaking & Server CAPI',
        notes: 'Prefer Hindi + English notes',
        agreedToTerms: true,
        utmSource: 'instagram',
        utmCampaign: 'course_reel_75',
      }),
    });
    const courseJson: any = await courseRes.json();
    check(courseRes.status === 201 && courseJson.success === true, 'Course inquiry into #ecmxay55mh succeeded');
    const courseSubId = courseJson.data?.submissionId;
    check(Boolean(courseSubId), 'Course inquiry returned submissionId', courseSubId);
    createdSubmissionIds.push(courseSubId);

    const savedCourseSub = await db.formSubmission.findUnique({
      where: { id: courseSubId },
      include: { form: { include: { fields: true } }, values: { include: { field: true } } },
    });
    check(
      (savedCourseSub?.form?.fields?.length || 0) >= 12,
      'Course form #ecmxay55mh has all structured fields provisioned',
      `fields=${savedCourseSub?.form?.fields?.length}`
    );
    const courseValueMappings = new Set(
      (savedCourseSub?.values || []).map((v: any) => v.field?.mapping)
    );
    check(
      courseValueMappings.has('full_name') &&
        courseValueMappings.has('email') &&
        courseValueMappings.has('phone') &&
        courseValueMappings.has('experience_level') &&
        courseValueMappings.has('primary_goal'),
      'Course submission saved structured FormSubmissionValue rows for all form inputs'
    );

    // 4. Create ₹999 Course Checkout Session
    const checkoutRes = await fetch(`${baseUrl}/api/public/offerings/course-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submissionId: courseSubId,
        courseSlug: 'meta-ads-mastery-bootcamp',
      }),
    });
    const checkoutJson: any = await checkoutRes.json();
    check(
      checkoutRes.status === 200 &&
        checkoutJson.success === true &&
        checkoutJson.data?.amount === 999 &&
        checkoutJson.data?.currency === 'INR' &&
        Boolean(checkoutJson.data?.sessionId),
      'Course instant checkout created authoritative ₹999 INR session',
      checkoutJson.data?.sessionId
    );
    const sessionId = checkoutJson.data.sessionId;

    const pendingSub = await db.formSubmission.findUnique({ where: { id: courseSubId } });
    check(
      pendingSub?.paymentStatus === 'pending' &&
        pendingSub?.paymentOrderId === sessionId &&
        pendingSub?.paymentProvider === '180pay',
      'FormSubmission #ecmxay55mh records pending paymentStatus & 180pay orderId immediately'
    );

    // 5. Confirm payment security + completion -> marks FormSubmission as PAID
    // Verify live .env Nodemailer SMTP transport when SMTP credentials are present in env
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      const smtpCheck = await CourseCheckoutService.verifySmtpTransport();
      check(smtpCheck.ok === true, 'Live .env Nodemailer SMTP transport authenticates cleanly', smtpCheck.host);
    } else {
      const smtpCheck = await CourseCheckoutService.verifySmtpTransport();
      check(smtpCheck.ok === false, 'verifySmtpTransport reports missing SMTP cleanly in secretless CI');
    }

    const savedSmtpHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST; // Avoid bouncing synthetic @example.com address during webhook assertion
    const expectedWhatsappUrl =
      process.env.COURSE_WHATSAPP_GROUP_URL || 'https://chat.whatsapp.com/J25ruKeNBRWBv6gz7PGEUm';
    process.env.COURSE_WHATSAPP_GROUP_URL = expectedWhatsappUrl;
    const whBody = JSON.stringify({
      event: 'payment.captured',
      data: { id: sessionId, amount: 999, currency: 'INR', metadata: { type: 'course_purchase', submissionId: courseSubId } },
    });

    // Signed webhook security check (always rejects forged signature)
    const badWhRes = await fetch(`${baseUrl}/api/public/offerings/180pay-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-180-signature': 'deadbeef',
        'x-180-timestamp': String(Math.floor(Date.now() / 1000)),
      },
      body: whBody,
    });
    check(badWhRes.status === 401, '180 Pay webhook rejects forged signature with 401');

    if (sessionId.startsWith('dev_course_')) {
      const confirmRes = await fetch(`${baseUrl}/api/public/offerings/confirm-course-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: courseSubId, sessionId }),
      });
      const confirmJson: any = await confirmRes.json();
      // Test with real email? Keep recipient harmless or skip sending outside test domain during webhook checks above
      // while verifying SMTP auth + WhatsApp invite URL explicitly below:
      check(
        confirmRes.status === 200 &&
          confirmJson.success === true &&
          confirmJson.data?.paymentStatus === 'paid' &&
          confirmJson.data?.whatsappGroupUrl === expectedWhatsappUrl,
        'confirm-course-payment verified dev session, marked PAID, and surfaced WhatsApp Group URL'
      );
    } else {
      // Real 180 Pay session starts PENDING: verify unpaid confirm cannot bypass payment
      const prematureConfirm = await fetch(`${baseUrl}/api/public/offerings/confirm-course-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: courseSubId, sessionId }),
      });
      check(
        prematureConfirm.status === 402 || prematureConfirm.status === 404,
        'confirm-course-payment blocks uncaptured live 180 Pay session',
        `status=${prematureConfirm.status}`
      );
    }

    // Valid signed webhook completes/verifies payment idempotently
    const secret = process.env.TRAFFIC_DIRECTOR_WEBHOOK_SECRET || process.env.TRAFFIC_DIRECTOR_CLIENT_SECRET || '';
    check(Boolean(secret), 'Webhook signing secret configured in env for verification');
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${whBody}`).digest('hex');
    const goodWhRes = await fetch(`${baseUrl}/api/public/offerings/180pay-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-180-signature': sig,
        'x-180-timestamp': ts,
      },
      body: whBody,
    });
    const goodWhJson: any = await goodWhRes.json();
    check(
      goodWhRes.status === 200 &&
        goodWhJson.data?.paymentStatus === 'paid' &&
        goodWhJson.data?.whatsappGroupUrl === expectedWhatsappUrl,
      '180 Pay valid signed webhook marked PAID & included WhatsApp Group URL'
    );

    const paidSub = await db.formSubmission.findUnique({ where: { id: courseSubId } });
    check(
      paidSub?.paymentStatus === 'paid' &&
        Number(paidSub?.paymentAmount) === 999 &&
        paidSub?.paymentCurrency === 'INR' &&
        paidSub?.paidAt instanceof Date,
      'Database FormSubmission in #ecmxay55mh tracks paid status, ₹999 amount & paidAt timestamp'
    );

    // 6. Idempotent duplicate webhook check (alreadyPaid=true, no duplicate email)
    const ts2 = String(Math.floor(Date.now() / 1000));
    const sig2 = crypto.createHmac('sha256', secret).update(`${ts2}.${whBody}`).digest('hex');
    const againWhRes = await fetch(`${baseUrl}/api/public/offerings/180pay-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-180-signature': sig2,
        'x-180-timestamp': ts2,
      },
      body: whBody,
    });
    const againWhJson: any = await againWhRes.json();
    check(
      againWhRes.status === 200 && againWhJson.data?.alreadyPaid === true,
      'Repeated webhook is idempotent (alreadyPaid=true, prevents duplicate welcome emails)'
    );

    // 6b. Verify 100% Promo Coupon session (`amount=0, discountAmount=999, originalAmount=999`) is accepted cleanly,
    // while an un-discounted zero-amount session is strictly rejected (422).
    const couponSubRes = await fetch(`${baseUrl}/api/public/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formSlug: 'ecmxay55mh',
        offeringType: 'course',
        selectedOffering: 'meta-ads-mastery-bootcamp',
        fullName: 'Coupon Tester',
        email: 'coupon.tester75@example.com',
        phone: '+91 9876543210',
        agreedToTerms: true,
      }),
    });
    const couponSubJson: any = await couponSubRes.json();
    const couponSubId = couponSubJson.data?.submissionId;
    if (couponSubId) createdSubmissionIds.push(couponSubId);

    let rejectedUnderpaid = false;
    try {
      await CourseCheckoutService.confirmCoursePayment({
        submissionId: couponSubId,
        sessionId: 'underpaid_zero_75',
        verifiedSessionRecord: {
          id: 'underpaid_zero_75',
          status: 'CAPTURED',
          amount: 0,
          discountAmount: 0,
          originalAmount: 0,
          currency: 'INR',
          metadata: { type: 'course_purchase', submissionId: couponSubId },
        },
      });
    } catch (e: any) {
      rejectedUnderpaid = e?.statusCode === 422;
    }
    check(rejectedUnderpaid, 'Undiscounted ₹0 session is rejected with 422');

    const couponConfirm = await CourseCheckoutService.confirmCoursePayment({
      submissionId: couponSubId,
      sessionId: 'promo_free_75',
      verifiedSessionRecord: {
        id: 'promo_free_75',
        status: 'CAPTURED',
        amount: 0,
        discountAmount: 999,
        originalAmount: 999,
        couponCode: 'FREE123',
        currency: 'INR',
        metadata: { type: 'course_purchase', submissionId: couponSubId },
      },
    });
    check(
      couponConfirm.paymentStatus === 'paid' &&
        couponConfirm.couponCode === 'FREE123' &&
        couponConfirm.whatsappGroupUrl === expectedWhatsappUrl,
      '100% promo coupon CAPTURED session marks PAID cleanly and returns WhatsApp link'
    );

    const emailStatusRes = await fetch(`${baseUrl}/api/public/offerings/email-status`);
    const emailStatusJson: any = await emailStatusRes.json();
    check(
      emailStatusRes.status === 200 && emailStatusJson.success === true && typeof emailStatusJson.data?.smtpConfigured === 'boolean',
      'GET /api/public/offerings/email-status reports non-sensitive SMTP health cleanly'
    );

    const resendBlockedRes = await fetch(`${baseUrl}/api/public/offerings/resend-welcome-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submissionId: serviceSubId }),
    });
    check(resendBlockedRes.status === 403, 'resend-welcome-email rejects unpaid submissions with 403');

    // 7. Restore SMTP_HOST & verify missing-env fallback diagnostic
    if (savedSmtpHost) process.env.SMTP_HOST = savedSmtpHost;

    const origResend = process.env.RESEND_API_KEY;
    const origSmtp = process.env.SMTP_HOST;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    const emailRes = await CourseCheckoutService.sendCourseWelcomeEmail({
      toEmail: 'ananya.student75@example.com',
      studentName: 'Ananya Verma',
      courseTitle: '180 Advertising & Growth Masterclass',
      orderId: sessionId,
      amountInr: 999,
      whatsappGroupUrl: expectedWhatsappUrl,
    });
    if (origResend) process.env.RESEND_API_KEY = origResend;
    if (origSmtp) process.env.SMTP_HOST = origSmtp;
    check(
      emailRes.sent === false && typeof emailRes.error === 'string' && emailRes.error.includes('SMTP_HOST'),
      'sendCourseWelcomeEmail reports clean diagnostic when SMTP/RESEND env not configured'
    );

    console.log(`\n🎉 All ${passed} checks passed!\n`);
  } finally {
    delete process.env.COURSE_WHATSAPP_GROUP_URL;
    // Cleanup synthetic test submissions without deleting form schemas (#dashw592sn & #ecmxay55mh fields stay seeded!)
    if (createdSubmissionIds.length > 0) {
      await db.formSubmission
        .deleteMany({ where: { id: { in: createdSubmissionIds } } })
        .catch(() => {});
    }
    server.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('\n❌ Test 75 failed:', err);
  process.exit(1);
});
