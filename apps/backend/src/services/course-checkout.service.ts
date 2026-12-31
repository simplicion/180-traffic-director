import crypto from 'crypto';
import path from 'path';
import axios from 'axios';
import { prisma } from '@workspace/db';
import {
  CapiDispatcherService,
  TrafficDirectorBillingService,
  buildPixelOrderEventId,
  selectCapiDestinations,
} from '@workspace/traffic-director';
import { notifyOpsWebhookAsync } from './offering-catalog.shared';

const db = prisma as any;

export interface CourseProductSpec {
  slug: string;
  title: string;
  priceInr: number;
  currency: 'INR';
  durationLabel: string;
  languagesLabel: string;
}

const OFFICIAL_COURSES: Record<string, CourseProductSpec> = {
  'meta-ads-mastery-bootcamp': {
    slug: 'meta-ads-mastery-bootcamp',
    title: '180 Advertising & Growth Masterclass',
    priceInr: 999,
    currency: 'INR',
    durationLabel: '6 Hours · 10 Modules · 65 Lessons',
    languagesLabel: 'English & Hindi',
  },
};

const SUPPORT_EMAIL = (process.env.SUPPORT_EMAIL || 'simplicion.com@gmail.com').trim();
const SUPPORT_PHONE_1 = '+91 6205170591';
const DEFAULT_COURSE_WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/J25ruKeNBRWBv6gz7PGEUm';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function get180PayBaseUrl(): string {
  const candidates = [
    process.env.ONE_EIGHTY_PAY_CORE_URL,
    process.env.CORE_BACKEND_INTERNAL_URL,
    process.env.CORE_BACKEND_URL,
    process.env.IDENTITY_SERVER_URL,
  ];
  for (const url of candidates) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    if (clean && !clean.includes('core-backend')) {
      return clean;
    }
  }
  return '';
}

function getClientCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: (process.env.TRAFFIC_DIRECTOR_CLIENT_ID || process.env.CLIENT_ID || '').trim(),
    clientSecret: (process.env.TRAFFIC_DIRECTOR_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim(),
  };
}

function getConfiguredWhatsAppGroupUrl(): string {
  return (process.env.COURSE_WHATSAPP_GROUP_URL || DEFAULT_COURSE_WHATSAPP_GROUP_URL).trim();
}

function getNodemailerModule(): any {
  try {
    return require('nodemailer');
  } catch {
    const nodemailerPath = require.resolve('nodemailer', {
      paths: [
        process.cwd(),
        __dirname,
        path.resolve(__dirname, '../../../packages/backend-common'),
        path.resolve(__dirname, '../../../../packages/backend-common'),
        path.resolve(__dirname, '../../../..'),
      ],
    });
    return require(nodemailerPath);
  }
}

function buildSmtpTransport(
  nodemailer: any,
  opts: { host: string; port: number; secure: boolean; user: string; pass: string }
) {
  return nodemailer.createTransport({
    host: opts.host,
    port: opts.port,
    secure: opts.secure,
    family: 4, // Force IPv4 on cloud containers (Render/AWS) where IPv6 outbound SMTP fails
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user: opts.user, pass: opts.pass },
  });
}

function extractSubmissionValuesMap(submission: any): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of submission?.values || []) {
    const key = String(item?.field?.mapping || item?.field?.label || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (key && typeof item?.value === 'string' && item.value.trim()) {
      map[key] = item.value.trim();
    }
  }
  return map;
}

export class CourseCheckoutError extends Error {
  constructor(message: string, public readonly statusCode: number = 400) {
    super(message);
    this.name = 'CourseCheckoutError';
  }
}

export class CourseCheckoutService {
  static getCourseSpec(slug?: string): CourseProductSpec {
    const key = (slug || 'meta-ads-mastery-bootcamp').trim().toLowerCase();
    return OFFICIAL_COURSES[key] || OFFICIAL_COURSES['meta-ads-mastery-bootcamp'];
  }

  /**
   * Step 1 after course form submission (`#ecmxay55mh`):
   * Creates an authoritative ₹999 INR 180 Pay session and records pending status on FormSubmission.
   */
  static async createCourseCheckoutSession(params: {
    submissionId: string;
    courseSlug?: string;
    returnUrl?: string;
    cancelUrl?: string;
  }) {
    const submissionId = (params.submissionId || '').trim();
    if (!submissionId) {
      throw new CourseCheckoutError('submissionId is required to initiate course payment.', 400);
    }

    const submission = await db.formSubmission.findUnique({
      where: { id: submissionId },
      include: {
        form: true,
        values: { include: { field: true } },
      },
    });

    if (!submission) {
      throw new CourseCheckoutError('Course form submission was not found.', 404);
    }

    const courseFormSlug = (process.env.PUBLIC_COURSE_INQUIRY_FORM_SLUG || 'ecmxay55mh').trim();
    if (submission.form?.slug && submission.form.slug !== courseFormSlug) {
      throw new CourseCheckoutError(
        'Instant course checkout is only permitted on course enrollment submissions.',
        403
      );
    }

    const valuesMap = extractSubmissionValuesMap(submission);
    const course = this.getCourseSpec(params.courseSlug || valuesMap.selected_offering);

    if (submission.paymentStatus === 'paid') {
      return {
        success: true,
        alreadyPaid: true,
        submissionId,
        orderId: submission.paymentOrderId || submissionId,
        amount: course.priceInr,
        currency: course.currency,
        whatsappGroupUrl: getConfiguredWhatsAppGroupUrl() || undefined,
      };
    }

    const studentName = valuesMap.full_name || valuesMap.name || 'Student';
    const studentEmail = valuesMap.email || '';
    const studentPhone = valuesMap.phone || valuesMap.whatsapp || '';

    const webBase = (process.env.TRAFFIC_DIRECTOR_WEB_URL || 'https://180trafficdirector.pro').replace(/\/+$/, '');
    const resolvedReturnUrl =
      params.returnUrl && /^https?:\/\//i.test(params.returnUrl)
        ? params.returnUrl
        : `${webBase}/thank-you`;
    const resolvedCancelUrl =
      params.cancelUrl && /^https?:\/\//i.test(params.cancelUrl)
        ? params.cancelUrl
        : `${webBase}/courses`;

    const { clientId, clientSecret } = getClientCredentials();
    const payBaseUrl = get180PayBaseUrl();

    const payload = {
      clientId,
      clientSecret,
      planCode: `course-${course.slug}`,
      amount: course.priceInr,
      currency: course.currency,
      title: `${course.title} (${course.languagesLabel})`,
      description: `${course.durationLabel} · Lifetime Access + Community Support`,
      mode: 'payment',
      returnUrl: resolvedReturnUrl,
      cancelUrl: resolvedCancelUrl,
      customerEmail: studentEmail || undefined,
      customerName: studentName || undefined,
      customerPhone: studentPhone || undefined,
      metadata: {
        type: 'course_purchase',
        submissionId,
        formId: submission.formId,
        formSlug: submission.form?.slug || courseFormSlug,
        courseSlug: course.slug,
        studentName,
        studentEmail,
        studentPhone,
        amountInr: course.priceInr,
        currency: course.currency,
      },
    };

    const candidateUrls = Array.from(
      new Set([
        payBaseUrl,
        process.env.CORE_BACKEND_INTERNAL_URL,
        process.env.CORE_BACKEND_URL,
        process.env.IDENTITY_SERVER_URL,
      ])
    ).filter((u): u is string => Boolean(u && !u.includes('core-backend')));

    let sessionResponse: any = null;
    let lastError: any = null;

    for (const url of candidateUrls) {
      const endpoints = [
        `${url.replace(/\/+$/, '')}/api/v1/checkout/sessions`,
        `${url.replace(/\/+$/, '')}/api/v1/payments/sessions`,
      ];
      for (const endpoint of endpoints) {
        try {
          sessionResponse = await axios.post(endpoint, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 7000,
          });
          if (sessionResponse?.data?.sessionId || sessionResponse?.data?.success) {
            break;
          }
        } catch (err: any) {
          lastError = err;
        }
      }
      if (sessionResponse?.data?.sessionId || sessionResponse?.data?.success) {
        break;
      }
    }

    let sessionId = sessionResponse?.data?.sessionId || '';
    let checkoutUrl = sessionResponse?.data?.checkoutUrl || '';

    if (!sessionId) {
      if (process.env.NODE_ENV !== 'production' || !payBaseUrl) {
        sessionId = `dev_course_${submissionId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        checkoutUrl = `${resolvedReturnUrl}${resolvedReturnUrl.includes('?') ? '&' : '?'}session_id=${encodeURIComponent(sessionId)}&status=dev_preview`;
      } else {
        const msg =
          lastError?.response?.data?.error ||
          lastError?.message ||
          'Unable to create 180 Pay checkout session right now.';
        throw new CourseCheckoutError(`180 Pay Gateway Error: ${msg}`, 502);
      }
    }

    await db.formSubmission.update({
      where: { id: submissionId },
      data: {
        paymentStatus: 'pending',
        paymentProvider: '180pay',
        paymentOrderId: sessionId,
        paymentAmount: course.priceInr.toFixed(2),
        paymentCurrency: course.currency,
      },
    });

    return {
      success: true,
      alreadyPaid: false,
      submissionId,
      sessionId,
      checkoutUrl,
      amount: course.priceInr,
      currency: course.currency,
      courseTitle: course.title,
    };
  }

  /**
   * Step 2 after 180 Pay checkout completes (frontend onSuccess, redirect return, or 180Pay webhook):
   * Verifies CAPTURED payment, marks FormSubmission in `#ecmxay55mh` as PAID, fires Purchase CAPI if linked,
   * and dispatches the welcome email containing the WhatsApp group link.
   */
  static async confirmCoursePayment(params: {
    submissionId: string;
    sessionId: string;
    verifiedSessionRecord?: any;
  }) {
    const submissionId = (params.submissionId || '').trim();
    const sessionId = (params.sessionId || '').trim();

    if (!submissionId || !sessionId) {
      throw new CourseCheckoutError('submissionId and sessionId are required.', 400);
    }

    const submission = await db.formSubmission.findUnique({
      where: { id: submissionId },
      include: {
        form: true,
        values: { include: { field: true } },
      },
    });

    if (!submission) {
      throw new CourseCheckoutError('Course form submission not found.', 404);
    }

    const valuesMap = extractSubmissionValuesMap(submission);
    const course = this.getCourseSpec(valuesMap.selected_offering);

    // Load & verify 180 Pay checkout session state
    let session: any = params.verifiedSessionRecord || null;
    if (!session) {
      const payBaseUrl = get180PayBaseUrl();
      if (payBaseUrl) {
        try {
          const res = await axios.get(
            `${payBaseUrl}/api/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
            { timeout: 6000 }
          );
          session = res.data?.session || res.data || null;
        } catch {
          // Fall through to dev session guard below
        }
      }
    }

    if (!session) {
      if (sessionId.startsWith('dev_course_') && process.env.NODE_ENV !== 'production') {
        session = {
          id: sessionId,
          status: 'CAPTURED',
          amount: course.priceInr,
          currency: course.currency,
          metadata: { type: 'course_purchase', submissionId },
        };
      } else {
        throw new CourseCheckoutError(`Checkout session ${sessionId} could not be verified.`, 404);
      }
    }

    const normalizedStatus = String(session.status || '').toUpperCase();
    if (!['CAPTURED', 'PAID', 'SUCCEEDED', 'COMPLETED'].includes(normalizedStatus)) {
      throw new CourseCheckoutError(
        `Payment is not captured yet (status: ${session.status || 'PENDING'}).`,
        402
      );
    }

    const sessionSubId = session?.metadata?.submissionId;
    if (sessionSubId && sessionSubId !== submissionId) {
      throw new CourseCheckoutError(
        'Checkout session does not match this form submission.',
        403
      );
    }

    const paidAmountNum = Number(session.amount ?? course.priceInr);
    const discountAmountNum = Math.max(0, Number(session.discountAmount ?? session.metadata?.couponDiscountInOrderCurrency ?? 0));
    const originalAmountNum = Number(session.originalAmount ?? (paidAmountNum + discountAmountNum));
    const effectiveCoveredInr = Math.max(
      paidAmountNum + discountAmountNum,
      Number.isFinite(originalAmountNum) ? originalAmountNum : 0
    );
    const paidCurrency = String(session.currency || course.currency).toUpperCase();
    const expectedCurrency = String(course.currency || 'INR').toUpperCase();
    if (
      paidCurrency !== expectedCurrency ||
      !Number.isFinite(paidAmountNum) ||
      paidAmountNum < 0 ||
      effectiveCoveredInr < course.priceInr
    ) {
      throw new CourseCheckoutError(
        `Paid amount (${paidAmountNum} ${paidCurrency}) does not meet required ₹${course.priceInr} ${expectedCurrency}.`,
        422
      );
    }

    const orderId = String(
      session.orderId ||
        session.metadata?.transactionId ||
        session.transactionId ||
        session.id ||
        sessionId
    );
    const couponCode =
      typeof session.couponCode === 'string' && session.couponCode.trim()
        ? session.couponCode.trim()
        : undefined;
    const whatsappGroupUrl = getConfiguredWhatsAppGroupUrl();
    const studentName = valuesMap.full_name || valuesMap.name || 'Student';
    const studentEmail = valuesMap.email || '';
    const studentPhone = valuesMap.phone || valuesMap.whatsapp || '';

    // Atomic idempotency guard: only first transition into `paid` triggers welcome email + CAPI Purchase
    const updated = await db.formSubmission.updateMany({
      where: {
        id: submissionId,
        paymentStatus: { not: 'paid' },
      },
      data: {
        paymentStatus: 'paid',
        paymentOrderId: orderId,
        paymentProvider: '180pay',
        paymentEventId: String(session.id || sessionId),
        paymentAmount: paidAmountNum.toFixed(2),
        paymentCurrency: course.currency,
        paidAt: new Date(),
        status: 'converted',
      },
    });

    const isFreshPaidTransition = updated.count > 0;
    let emailResult: { sent: boolean; provider: string; error?: string } = {
      sent: false,
      provider: 'skipped_duplicate',
    };
    let capiPurchaseResult: { fired: boolean; reason?: string } = { fired: false };

    if (isFreshPaidTransition) {
      // 1. Trigger linked Pixel Manager Purchase event if `#ecmxay55mh` has a linked project
      capiPurchaseResult = await this.dispatchLinkedPurchasePixel({
        form: submission.form,
        submission,
        valuesMap,
        orderId,
        amountInr: paidAmountNum,
        currency: course.currency,
      });

      // 2. Dispatch branded Welcome Email with WhatsApp Group Link
      if (studentEmail) {
        emailResult = await this.sendCourseWelcomeEmail({
          toEmail: studentEmail,
          studentName,
          courseTitle: course.title,
          orderId,
          amountInr: paidAmountNum,
          whatsappGroupUrl,
        });
        if (!emailResult.sent) {
          console.error(
            `[CourseCheckoutService.confirmCoursePayment] Welcome email failed for ${submissionId} (${studentEmail}):`,
            emailResult.error
          );
        }
      }

      notifyOpsWebhookAsync('course_payment_captured', {
        submissionId,
        formSlug: submission.form?.slug || 'ecmxay55mh',
        orderId,
        amountInr: paidAmountNum,
        couponCode,
        studentName,
        studentEmail,
        studentPhone,
        welcomeEmailSent: emailResult.sent,
      });
    }

    return {
      success: true,
      alreadyPaid: !isFreshPaidTransition,
      paymentStatus: 'paid',
      submissionId,
      formSlug: submission.form?.slug || 'ecmxay55mh',
      courseTitle: course.title,
      orderId,
      amount: paidAmountNum,
      originalAmount: course.priceInr,
      couponCode,
      currency: course.currency,
      studentName,
      studentEmail,
      welcomeEmailSent: emailResult.sent,
      welcomeEmailProvider: emailResult.provider,
      welcomeEmailError: emailResult.error,
      whatsappGroupUrl: whatsappGroupUrl || undefined,
      capiPurchaseFired: capiPurchaseResult.fired,
    };
  }

  /**
   * Dispatches Purchase CAPI when the course form (`#ecmxay55mh`) is linked to a 180 Traffic Director Link/Pixel.
   */
  private static async dispatchLinkedPurchasePixel(params: {
    form: any;
    submission: any;
    valuesMap: Record<string, string>;
    orderId: string;
    amountInr: number;
    currency: string;
  }): Promise<{ fired: boolean; reason?: string }> {
    try {
      const linkedLinkId = (params.form?.settings as any)?.linkedTrafficLinkId;
      if (!linkedLinkId) {
        return { fired: false, reason: 'No Traffic Director project linked to form' };
      }

      const link = await db.trafficLink.findUnique({
        where: { id: linkedLinkId },
        include: { pixelConfig: true },
      });

      if (!link?.pixelConfig?.enableCapi) {
        return { fired: false, reason: 'Linked pixel does not have CAPI enabled' };
      }

      const dests = selectCapiDestinations(
        link.pixelConfig.masterPixelId || '',
        link.pixelConfig.capiTokenEnc,
        link.pixelConfig.masterCapiEventNames,
        link.pixelConfig.capiDestinations,
        'Purchase',
        link.pixelConfig.testEventCode
      );
      if (dests.length === 0) {
        return { fired: false, reason: 'No CAPI destination configured for Purchase' };
      }

      const eventId = buildPixelOrderEventId(link.slug, 'Purchase', params.orderId);
      const nameParts = (params.valuesMap.full_name || '').split(/\s+/).filter(Boolean);
      const result = await CapiDispatcherService.ingestAndDispatch({
        slug: link.slug,
        eventName: 'Purchase',
        eventId,
        eventSourceUrl:
          params.valuesMap.source_page && /^https?:\/\//i.test(params.valuesMap.source_page)
            ? params.valuesMap.source_page
            : `https://180trafficdirector.pro/courses`,
        customData: {
          currency: params.currency,
          value: params.amountInr,
          order_id: params.orderId,
          content_name: params.form.title,
        },
        userData: {
          email: params.valuesMap.email,
          phone: params.valuesMap.phone,
          firstName: nameParts[0],
          lastName: nameParts.slice(1).join(' ') || undefined,
          externalId: params.submission.id,
          fbp: params.submission.fbp || undefined,
          fbc: params.submission.fbc || undefined,
        },
        clientIp: params.submission.ipAddress || undefined,
        userAgent: params.submission.userAgent || undefined,
        browserFired: false,
        deliverySource: 'course_180pay_verified',
      });

      return { fired: Boolean(result?.success && result?.capiFired) };
    } catch (err: any) {
      console.warn('[CourseCheckoutService.dispatchLinkedPurchasePixel]', err?.message);
      return { fired: false, reason: err?.message };
    }
  }

  /**
   * Shared transactional HTML email dispatcher using Nodemailer SMTP from .env first,
   * with Resend HTTPS API fallback if configured.
   */
  static async sendTransactionalHtmlEmail(params: {
    toEmail: string;
    subject: string;
    html: string;
    fromName?: string;
    replyTo?: string;
  }): Promise<{ sent: boolean; provider: string; error?: string }> {
    const smtpHost = (process.env.SMTP_HOST || '').trim();
    const smtpUser = (process.env.SMTP_USER || '').trim();
    const smtpPass = (process.env.SMTP_PASS || '').trim();
    if (smtpHost && smtpUser && smtpPass) {
      const nodemailer = getNodemailerModule();
      const configuredPort = Number(process.env.SMTP_PORT || 587);
      const configuredSecure =
        process.env.SMTP_SECURE !== undefined
          ? String(process.env.SMTP_SECURE).trim().toLowerCase() === 'true'
          : configuredPort === 465;
      const fromEmail = (process.env.EMAIL_FROM || smtpUser).trim();
      const mailPayload = {
        from: `"${params.fromName || '180 Traffic Director'}" <${fromEmail}>`,
        replyTo: params.replyTo || SUPPORT_EMAIL,
        to: params.toEmail,
        subject: params.subject,
        html: params.html,
      };

      const attempts: Array<{ port: number; secure: boolean }> = [
        { port: configuredPort, secure: configuredSecure },
      ];
      if (configuredPort !== 465) {
        attempts.push({ port: 465, secure: true });
      }

      let lastErrMsg = 'SMTP dispatch failed';
      for (const attempt of attempts) {
        try {
          const transporter = buildSmtpTransport(nodemailer, {
            host: smtpHost,
            port: attempt.port,
            secure: attempt.secure,
            user: smtpUser,
            pass: smtpPass,
          });
          await transporter.sendMail(mailPayload);
          return { sent: true, provider: `smtp:${attempt.port}` };
        } catch (err: any) {
          lastErrMsg = err?.message || 'SMTP dispatch failed';
          console.error(
            `[CourseCheckoutService.sendTransactionalHtmlEmail] SMTP port ${attempt.port} failed:`,
            lastErrMsg
          );
        }
      }

      if (!process.env.RESEND_API_KEY) {
        return { sent: false, provider: 'smtp', error: lastErrMsg };
      }
    }

    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    if (resendKey) {
      try {
        const fromAddr = (process.env.EMAIL_FROM || `180 Traffic Director <${SUPPORT_EMAIL}>`).trim();
        await axios.post(
          'https://api.resend.com/emails',
          {
            from: fromAddr,
            to: [params.toEmail],
            reply_to: params.replyTo || SUPPORT_EMAIL,
            subject: params.subject,
            html: params.html,
          },
          {
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            timeout: 8000,
          }
        );
        return { sent: true, provider: 'resend' };
      } catch (err: any) {
        return {
          sent: false,
          provider: 'resend',
          error: err?.response?.data?.message || err?.message || 'Resend dispatch failed',
        };
      }
    }

    return {
      sent: false,
      provider: 'none',
      error: 'Email transport is not configured (set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY).',
    };
  }

  /**
   * Sends the post-purchase welcome email with course details and WhatsApp group link.
   * Uses Nodemailer SMTP from .env (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`),
   * with optional Resend HTTPS API fallback if SMTP is absent.
   */
  static async sendCourseWelcomeEmail(params: {
    toEmail: string;
    studentName: string;
    courseTitle: string;
    orderId: string;
    amountInr: number;
    whatsappGroupUrl?: string;
  }): Promise<{ sent: boolean; provider: string; error?: string }> {
    const safeName = escapeHtml(params.studentName || 'Student');
    const safeTitle = escapeHtml(params.courseTitle);
    const safeOrder = escapeHtml(params.orderId);
    const whatsappUrl = (params.whatsappGroupUrl || getConfiguredWhatsAppGroupUrl()).trim();
    const hasWhatsappGroup = /^https?:\/\//i.test(whatsappUrl);

    const subject = `Welcome to ${params.courseTitle} — Enrollment & Payment Confirmed (₹${params.amountInr})`;
    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#fafafa;color:#111827;">
        <div style="background:#ffffff;border:1px solid #e4e4e7;border-radius:16px;padding:28px;">
          <p style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#0060fd;margin:0 0 8px;">
            180 Traffic Director Academy · Enrollment Confirmed
          </p>
          <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;color:#090a0f;">
            Welcome aboard, ${safeName}!
          </h1>
          <p style="font-size:14px;line-height:1.6;color:#3f3f46;margin:0 0 18px;">
            Thank you for enrolling in the <strong>${safeTitle}</strong> (English &amp; Hindi · 6 Hours · 10 Modules · Lifetime Access). Your full payment has been verified.
          </p>

          <div style="background:#f4f4f5;border-radius:12px;padding:14px 16px;margin:0 0 20px;font-size:13px;">
            <div><strong>Amount Paid:</strong> ₹${params.amountInr} INR (Paid in Full)</div>
            <div style="margin-top:4px;"><strong>Order Reference:</strong> <code>${safeOrder}</code></div>
            <div style="margin-top:4px;"><strong>Languages:</strong> English &amp; Hindi</div>
          </div>

          ${
            hasWhatsappGroup
              ? `<div style="margin:0 0 22px;text-align:center;">
                   <a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:#16a34a;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:13px 24px;border-radius:10px;">
                     Join Student WhatsApp Group &rarr;
                   </a>
                   <p style="font-size:12px;color:#52525b;margin:10px 0 0;word-break:break-all;">
                     Or open directly: <a href="${escapeHtml(whatsappUrl)}" style="color:#0060fd;">${escapeHtml(whatsappUrl)}</a>
                   </p>
                 </div>`
              : `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;margin:0 0 20px;font-size:13px;color:#1e3a8a;">
                   Message our onboarding desk on WhatsApp at <strong>${SUPPORT_PHONE_1}</strong> with your Order Reference <code>${safeOrder}</code> to receive immediate access and the private group invite.
                 </div>`
          }

          <hr style="border:none;border-top:1px solid #e4e4e7;margin:20px 0;" />
          <p style="font-size:12px;line-height:1.6;color:#52525b;margin:0;">
            Need help getting started? Contact our support desk:<br />
            Email: <a href="mailto:${SUPPORT_EMAIL}" style="color:#0060fd;">${SUPPORT_EMAIL}</a><br />
            Phone / WhatsApp: ${SUPPORT_PHONE_1}
          </p>
        </div>
      </div>
    `;

    return this.sendTransactionalHtmlEmail({
      toEmail: params.toEmail,
      subject,
      html,
      fromName: '180 Traffic Director Academy',
      replyTo: SUPPORT_EMAIL,
    });
  }

  /**
   * Verifies that the configured .env Nodemailer SMTP transport authenticates cleanly.
   */
  static async verifySmtpTransport(): Promise<{
    ok: boolean;
    host?: string;
    port?: number;
    hasCredentials?: boolean;
    error?: string;
  }> {
    const smtpHost = (process.env.SMTP_HOST || '').trim();
    const smtpUser = (process.env.SMTP_USER || '').trim();
    const smtpPass = (process.env.SMTP_PASS || '').trim();
    if (!smtpHost || !smtpUser || !smtpPass) {
      return { ok: false, hasCredentials: false, error: 'SMTP environment variables missing' };
    }
    const nodemailer = getNodemailerModule();
    const port = Number(process.env.SMTP_PORT || 587);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? String(process.env.SMTP_SECURE).trim().toLowerCase() === 'true'
        : port === 465;
    const attempts: Array<{ port: number; secure: boolean }> = [{ port, secure }];
    if (port !== 465) attempts.push({ port: 465, secure: true });

    let lastErr = 'SMTP verify failed';
    for (const attempt of attempts) {
      try {
        const transporter = buildSmtpTransport(nodemailer, {
          host: smtpHost,
          port: attempt.port,
          secure: attempt.secure,
          user: smtpUser,
          pass: smtpPass,
        });
        await transporter.verify();
        return { ok: true, host: smtpHost, port: attempt.port, hasCredentials: true };
      } catch (err: any) {
        lastErr = err?.message || 'SMTP verify failed';
      }
    }
    return { ok: false, host: smtpHost, port, hasCredentials: true, error: lastErr };
  }

  /**
   * Re-sends the course welcome email for an already-PAID submission cleanly.
   */
  static async resendCourseWelcomeEmail(submissionIdInput: string) {
    const submissionId = (submissionIdInput || '').trim();
    if (!submissionId) {
      throw new CourseCheckoutError('submissionId is required.', 400);
    }
    const submission = await db.formSubmission.findUnique({
      where: { id: submissionId },
      include: { form: true, values: { include: { field: true } } },
    });
    if (!submission) {
      throw new CourseCheckoutError('Course submission not found.', 404);
    }
    if (submission.paymentStatus !== 'paid') {
      throw new CourseCheckoutError('Welcome email can only be sent after verified payment.', 403);
    }

    const valuesMap = extractSubmissionValuesMap(submission);
    const course = this.getCourseSpec(valuesMap.selected_offering);
    const studentName = valuesMap.full_name || valuesMap.name || 'Student';
    const studentEmail = valuesMap.email || '';
    if (!studentEmail) {
      throw new CourseCheckoutError('No student email is stored on this submission.', 422);
    }

    const res = await this.sendCourseWelcomeEmail({
      toEmail: studentEmail,
      studentName,
      courseTitle: course.title,
      orderId: String(submission.paymentOrderId || submissionId),
      amountInr: Number(submission.paymentAmount ?? course.priceInr),
      whatsappGroupUrl: getConfiguredWhatsAppGroupUrl(),
    });

    return {
      sent: res.sent,
      provider: res.provider,
      error: res.error,
      studentEmail,
    };
  }

  /**
   * Processes signed asynchronous 180 Pay webhooks for course purchases.
   */
  static async handle180PayWebhook(params: {
    rawBody: string;
    signature: string;
    timestamp?: string;
    decodedBody: any;
  }) {
    if (!params.rawBody || !params.signature) {
      throw new CourseCheckoutError('Webhook raw body and signature are required.', 401);
    }

    const verified = TrafficDirectorBillingService.verifyWebhookSignature(
      params.rawBody,
      params.signature,
      undefined,
      params.timestamp
    );
    if (!verified) {
      throw new CourseCheckoutError('Invalid 180 Pay webhook signature.', 401);
    }

    const payload = params.decodedBody && typeof params.decodedBody === 'object' ? params.decodedBody : {};
    const event = String(payload.event || '');
    const data = payload.data && typeof payload.data === 'object' ? payload.data : {};
    const metadata = data.metadata && typeof data.metadata === 'object' ? data.metadata : {};

    if (metadata.type !== 'course_purchase' || !metadata.submissionId) {
      return { received: true, ignored: true, reason: 'Not a course purchase webhook event.' };
    }

    if (!['payment.succeeded', 'payment.captured'].includes(event)) {
      if (event === 'payment.failed') {
        await db.formSubmission
          .updateMany({
            where: { id: String(metadata.submissionId), paymentStatus: { not: 'paid' } },
            data: { paymentStatus: 'failed' },
          })
          .catch(() => {});
      }
      return { received: true, ignored: true, reason: `Handled non-captured event: ${event}` };
    }

    const sessionId = String(data.sessionId || data.id || '');
    return this.confirmCoursePayment({
      submissionId: String(metadata.submissionId),
      sessionId: sessionId || `wh_${String(metadata.submissionId)}`,
      verifiedSessionRecord: {
        id: sessionId || `wh_${String(metadata.submissionId)}`,
        status: 'CAPTURED',
        amount: data.amount,
        currency: data.currency || 'INR',
        orderId: data.orderId || data.transactionId || sessionId,
        metadata,
      },
    });
  }
}
