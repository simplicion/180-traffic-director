import { prisma } from '@workspace/db';
import { CapiDispatcherService, buildPixelOrderEventId, selectCapiDestinations } from './capi.service';
import { TrafficDirectorBillingService } from './billing.service';

type JsonRecord = Record<string, unknown>;

export class PixelPaymentWebhookError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = 'PixelPaymentWebhookError';
  }
}

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

function formValue(submission: any, pattern: RegExp): string | undefined {
  for (const item of submission?.values || []) {
    const label = `${item.field?.mapping || ''} ${item.field?.label || ''} ${item.field?.type || ''}`;
    if (pattern.test(label) && typeof item.value === 'string' && item.value.trim()) {
      return item.value.trim();
    }
  }
  return undefined;
}

export class PixelPaymentWebhookService {
  static async handle(
    rawBody: string,
    signature: string,
    timestamp?: string
  ): Promise<Record<string, unknown>> {
    const secret = process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET?.trim();
    if (!secret) {
      throw new PixelPaymentWebhookError('180Pay pixel webhook secret is not configured.', 503);
    }
    if (!rawBody || !signature) {
      throw new PixelPaymentWebhookError('Webhook raw body and signature are required.', 401);
    }
    if (!TrafficDirectorBillingService.verifyWebhookSignature(rawBody, signature, secret, timestamp)) {
      throw new PixelPaymentWebhookError('Invalid 180Pay webhook signature.', 401);
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(rawBody);
    } catch {
      throw new PixelPaymentWebhookError('Webhook body must be valid JSON.', 400);
    }

    return this.processVerifiedPayload(decoded);
  }

  static async processVerifiedPayload(
    decoded: unknown,
    expectedFormId?: string
  ): Promise<Record<string, unknown>> {
    const payload = asRecord(decoded);
    const data = asRecord(payload?.data);
    const event = typeof payload?.event === 'string' ? payload.event : '';
    if (!event || !data) {
      throw new PixelPaymentWebhookError('Webhook event and data object are required.', 400);
    }
    const isSuccessfulPayment = event === 'payment.succeeded' || event === 'payment.captured';
    const nextPaymentStatus = isSuccessfulPayment
      ? 'paid'
      : event === 'payment.pending'
        ? 'pending'
        : event === 'payment.failed'
          ? 'failed'
          : undefined;
    if (!nextPaymentStatus) {
      return { received: true, ignored: true, reason: 'Unsupported payment event.' };
    }

    const metadata = asRecord(data.metadata) || {};
    const slug = firstString(metadata.trafficDirectorSlug);
    if (!slug) {
      return { received: true, ignored: true, reason: 'No Traffic Director slug in signed payment metadata.' };
    }

    const orderId = firstString(
      metadata.orderId,
      data.orderId,
      data.order_id,
      data.transactionId,
      data.transaction_id
    );
    if (!orderId) {
      throw new PixelPaymentWebhookError('A stable orderId or transactionId is required for Purchase deduplication.', 422);
    }

    const amount = data.amount === undefined || data.amount === null ? undefined : Number(data.amount);
    const currency = firstString(data.currency, metadata.currency)?.toUpperCase();
    if (
      (isSuccessfulPayment && (!Number.isFinite(amount) || (amount as number) <= 0 || !currency || !/^[A-Z]{3}$/.test(currency))) ||
      (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) ||
      (currency !== undefined && !/^[A-Z]{3}$/.test(currency))
    ) {
      throw new PixelPaymentWebhookError('A positive payment amount and ISO currency code are required.', 422);
    }
    const provider = (firstString(data.provider, metadata.paymentProvider) || '180pay')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 40) || 'unknown';

    const link = await prisma.trafficLink.findUnique({
      where: { slug },
      include: { pixelConfig: true }
    });
    if (!link) {
      throw new PixelPaymentWebhookError('Traffic Director link was not found.', 404);
    }

    const config = link.pixelConfig;
    const capiEnabled = Boolean(
      config &&
      config.activePlatform !== 'google' &&
      config.enableCapi &&
      selectCapiDestinations(
        config.masterPixelId || '',
        config.capiTokenEnc,
        config.masterCapiEventNames,
        config.capiDestinations,
        'Purchase',
        config.testEventCode
      ).length > 0
    );
    const eventSourceUrl = firstString(metadata.eventSourceUrl, data.eventSourceUrl);
    if (isSuccessfulPayment && capiEnabled && !eventSourceUrl) {
      throw new PixelPaymentWebhookError('The signed payment metadata must include the website eventSourceUrl.', 422);
    }
    if (isSuccessfulPayment && capiEnabled && eventSourceUrl) {
      try {
        const sourceUrl = new URL(eventSourceUrl);
        if (sourceUrl.protocol !== 'http:' && sourceUrl.protocol !== 'https:') throw new Error('Unsupported protocol');
      } catch {
        throw new PixelPaymentWebhookError('eventSourceUrl must be an absolute HTTP or HTTPS URL.', 422);
      }
    }

    const submissionId = firstString(metadata.trafficDirectorSubmissionId, metadata.formSubmissionId);
    let submission: any = null;
    if (submissionId) {
      submission = await prisma.formSubmission.findUnique({
        where: { id: submissionId },
        include: {
          values: { include: { field: true } },
          form: { select: { userId: true } }
        }
      });
      if (!submission) {
        throw new PixelPaymentWebhookError('The referenced form submission was not found.', 422);
      }
      if (expectedFormId && submission.formId !== expectedFormId) {
        throw new PixelPaymentWebhookError('The form submission does not belong to the signed form.', 403);
      }
      if (!link.userId || submission.form?.userId !== link.userId) {
        throw new PixelPaymentWebhookError('The form submission does not belong to this Traffic Director account.', 403);
      }
      if (submission.paymentOrderId && submission.paymentOrderId !== orderId) {
        throw new PixelPaymentWebhookError('The payment order ID does not match the form submission.', 409);
      }
      if (submission.paymentStatus === 'paid' && !isSuccessfulPayment) {
        return {
          received: true,
          paymentStatus: 'paid',
          submissionId,
          ignored: true,
          reason: 'A paid submission cannot be downgraded by a later payment status event.'
        };
      }
      if (submission.paymentStatus === 'failed' && nextPaymentStatus === 'pending') {
        return {
          received: true,
          paymentStatus: 'failed',
          submissionId,
          ignored: true,
          reason: 'A failed payment attempt cannot be moved back to pending for the same order ID.'
        };
      }

      const eventReceiptId = firstString(data.id, data.eventId, payload?.id) || orderId;
      const paymentUpdate: Record<string, unknown> = {
        paymentStatus: nextPaymentStatus,
        paymentOrderId: orderId,
        paymentProvider: provider,
        paymentEventId: eventReceiptId
      };
      if (amount !== undefined) paymentUpdate.paymentAmount = amount.toFixed(2);
      if (currency) paymentUpdate.paymentCurrency = currency;
      if (isSuccessfulPayment) paymentUpdate.paidAt = new Date();
      const updated = await prisma.formSubmission.updateMany({
        where: {
          id: submissionId,
          OR: [{ paymentOrderId: null }, { paymentOrderId: orderId }],
          paymentStatus: { not: 'paid' }
        },
        data: paymentUpdate
      });
      if (updated.count === 0) {
        const latestSubmission = await prisma.formSubmission.findUnique({
          where: { id: submissionId },
          select: { paymentStatus: true, paymentOrderId: true }
        });
        if (!latestSubmission || latestSubmission.paymentOrderId !== orderId) {
          throw new PixelPaymentWebhookError('The form submission is already linked to a different payment order.', 409);
        }
        if (latestSubmission.paymentStatus !== 'paid' || !isSuccessfulPayment) {
          return {
            received: true,
            paymentStatus: latestSubmission.paymentStatus,
            submissionId,
            ignored: true,
            reason: 'Payment status was already recorded.'
          };
        }
      }
    }

    const customer = asRecord(data.customer) || asRecord(data.payer) || {};
    const billing = asRecord(data.billingDetails) || {};
    if (!isSuccessfulPayment) {
      return {
        received: true,
        paymentStatus: submissionId ? nextPaymentStatus : undefined,
        submissionId,
        ignored: true,
        reason: 'The payment event did not confirm a successful charge.'
      };
    }
    if (!capiEnabled) {
      return {
        received: true,
        paymentStatus: submissionId ? nextPaymentStatus : undefined,
        submissionId,
        ignored: true,
        reason: 'Meta CAPI is not enabled for this link.'
      };
    }

    const eventId = buildPixelOrderEventId(link.slug, 'Purchase', orderId);
    const result = await CapiDispatcherService.ingestAndDispatch({
      slug: link.slug,
      eventName: 'Purchase',
      eventId,
      eventSourceUrl,
      customData: {
        order_id: orderId,
        transaction_id: orderId,
        value: amount,
        currency
      },
      userData: {
        email: firstString(customer.email, billing.email, metadata.email, data.email, formValue(submission, /email/)),
        phone: firstString(customer.phone, billing.phone, metadata.phone, data.phone, formValue(submission, /phone|mobile/)),
        firstName: firstString(customer.firstName, customer.first_name, billing.firstName, metadata.firstName, formValue(submission, /first.?name|given.?name/)),
        lastName: firstString(customer.lastName, customer.last_name, billing.lastName, metadata.lastName, formValue(submission, /last.?name|surname|family.?name/)),
        city: firstString(customer.city, billing.city, metadata.city, formValue(submission, /\bcity\b|\btown\b/)),
        state: firstString(customer.state, billing.state, metadata.state, formValue(submission, /\bstate\b|\bprovince\b|\bregion\b/)),
        postalCode: firstString(customer.postalCode, customer.postal_code, billing.postalCode, metadata.postalCode, formValue(submission, /postal|post.?code|zip|pincode/)),
        country: firstString(customer.country, billing.country, metadata.country, formValue(submission, /\bcountry\b/)),
        externalId: firstString(customer.externalId, metadata.externalId, submission?.id),
        gender: firstString(customer.gender, metadata.gender, formValue(submission, /gender|sex/)),
        dob: firstString(customer.dob, customer.dateOfBirth, metadata.dob, formValue(submission, /date.?of.?birth|dob|birthday/)),
        subscriptionId: firstString(customer.subscriptionId, metadata.subscriptionId, formValue(submission, /subscription.?id/)),
        fbp: firstString(metadata.fbp, customer.fbp),
        fbc: firstString(metadata.fbc, customer.fbc)
      },
      clientIp: firstString(customer.clientIpAddress, data.clientIpAddress, submission?.ipAddress),
      userAgent: firstString(customer.clientUserAgent, customer.userAgent, data.clientUserAgent, submission?.userAgent),
      optOut: typeof metadata.optOut === 'boolean' ? metadata.optOut : undefined,
      browserFired: false
    });

    return {
      received: true,
      eventId,
      paymentStatus: submissionId ? nextPaymentStatus : undefined,
      submissionId,
      dispatch: result
    };
  }
}
