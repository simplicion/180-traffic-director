import assert from 'assert';
import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { CapiDispatcherService, buildPixelOrderEventId } from '../../src/services/capi.service';
import { PixelPaymentWebhookError, PixelPaymentWebhookService } from '../../src/services/pixel-payment-webhook.service';

async function main() {
  const originalSecret = process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET;
  const originalFindLink = (prisma as any).trafficLink.findUnique;
  const originalFindSubmission = (prisma as any).formSubmission.findUnique;
  const originalUpdateSubmission = (prisma as any).formSubmission.updateMany;
  const originalDispatch = CapiDispatcherService.ingestAndDispatch;
  const secret = 'local-test-payment-secret';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const submission: Record<string, any> = {
    id: 'submission-1',
    form: { userId: 'owner-1' },
    paymentStatus: 'not_started',
    paymentOrderId: null,
    paymentProvider: null,
    paymentEventId: null,
    paymentAmount: null,
    paymentCurrency: null,
    paidAt: null,
    values: [{
      value: 'buyer@example.com',
      field: { label: 'Email Address', mapping: 'email', type: 'EMAIL' }
    }]
  };
  const link: Record<string, any> = { slug: 'shop', userId: 'owner-1', pixelConfig: null };
  let dispatchInput: any;
  let updateCount = 0;
  process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET = secret;

  (prisma as any).trafficLink.findUnique = async () => link;
  (prisma as any).formSubmission.findUnique = async () => ({ ...submission });
  (prisma as any).formSubmission.updateMany = async (args: any) => {
    if (
      args.where.id !== submission.id ||
      (submission.paymentOrderId && submission.paymentOrderId !== args.data.paymentOrderId) ||
      submission.paymentStatus === 'paid'
    ) {
      return { count: 0 };
    }
    Object.assign(submission, args.data);
    updateCount += 1;
    return { count: 1 };
  };
  CapiDispatcherService.ingestAndDispatch = (async (input: any) => {
    dispatchInput = input;
    return { success: false, error: 'mock Meta delivery failure' } as any;
  }) as typeof CapiDispatcherService.ingestAndDispatch;

  const sign = (rawBody: string) => crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  const paymentPayload = (orderId: string, event = 'payment.captured') => JSON.stringify({
    event,
    data: {
      id: 'provider-event-1',
      amount: 12.5,
      currency: 'USD',
      metadata: {
        trafficDirectorSlug: 'shop',
        trafficDirectorSubmissionId: 'submission-1',
        orderId,
        eventSourceUrl: 'https://shop.example/thank-you'
      }
    }
  });

  try {
    const rawBody = paymentPayload('order-25');
    const first = await PixelPaymentWebhookService.handle(rawBody, sign(rawBody), timestamp);
    assert.strictEqual(first.paymentStatus, 'paid');
    assert.strictEqual(first.submissionId, 'submission-1');
    assert.strictEqual(submission.paymentStatus, 'paid');
    assert.strictEqual(submission.paymentOrderId, 'order-25');
    assert.strictEqual(submission.paymentProvider, '180pay');
    assert.strictEqual(submission.paymentEventId, 'provider-event-1');
    assert.strictEqual(submission.paymentAmount, '12.50');
    assert.strictEqual(submission.paymentCurrency, 'USD');
    assert(submission.paidAt instanceof Date);

    const duplicateBody = paymentPayload('order-25');
    const duplicate = await PixelPaymentWebhookService.handle(duplicateBody, sign(duplicateBody), timestamp);
    assert.strictEqual(duplicate.paymentStatus, 'paid');
    assert.strictEqual(updateCount, 1, 'a retried payment callback must not rewrite the paid record');

    const mismatchBody = paymentPayload('different-order');
    await assert.rejects(
      () => PixelPaymentWebhookService.handle(mismatchBody, sign(mismatchBody), timestamp),
      (error: unknown) => error instanceof PixelPaymentWebhookError && error.statusCode === 409
    );

    const lateFailureBody = paymentPayload('order-25', 'payment.failed');
    const lateFailure = await PixelPaymentWebhookService.handle(lateFailureBody, sign(lateFailureBody), timestamp);
    assert.strictEqual(lateFailure.paymentStatus, 'paid');
    assert.strictEqual(submission.paymentStatus, 'paid', 'a later failure notification must not downgrade a paid record');

    submission.paymentStatus = 'not_started';
    submission.paymentOrderId = null;
    const pendingBody = paymentPayload('order-26', 'payment.pending');
    const pendingResult = await PixelPaymentWebhookService.handle(pendingBody, sign(pendingBody), timestamp);
    assert.strictEqual(pendingResult.paymentStatus, 'pending');
    const failedBody = paymentPayload('order-26', 'payment.failed');
    const failedResult = await PixelPaymentWebhookService.handle(failedBody, sign(failedBody), timestamp);
    assert.strictEqual(failedResult.paymentStatus, 'failed');
    const stalePending = await PixelPaymentWebhookService.handle(pendingBody, sign(pendingBody), timestamp);
    assert.strictEqual(stalePending.paymentStatus, 'failed', 'a stale pending event must not downgrade a failed payment');
    const successBody = paymentPayload('order-26', 'payment.succeeded');
    const successResult = await PixelPaymentWebhookService.handle(successBody, sign(successBody), timestamp);
    assert.strictEqual(successResult.paymentStatus, 'paid');

    link.pixelConfig = {
      activePlatform: 'both',
      masterPixelId: '123456789012345',
      enableCapi: true,
      capiTokenEnc: 'encrypted-test-token'
    };
    submission.paymentStatus = 'not_started';
    submission.paymentOrderId = null;
    submission.paymentProvider = null;
    submission.paymentEventId = null;
    submission.paymentAmount = null;
    submission.paymentCurrency = null;
    submission.paidAt = null;
    const capiBody = paymentPayload('order-27');
    const capiResult = await PixelPaymentWebhookService.handle(capiBody, sign(capiBody), timestamp);
    assert.strictEqual((capiResult.dispatch as any).success, false);
    assert.strictEqual(submission.paymentStatus, 'paid', 'payment state must not depend on Meta delivery');
    assert.strictEqual(dispatchInput.eventName, 'Purchase');
    assert.strictEqual(dispatchInput.eventId, buildPixelOrderEventId('shop', 'Purchase', 'order-27'));
    assert.strictEqual(dispatchInput.userData.email, 'buyer@example.com');

    console.log('Test 51 passed: signed payment callbacks update pending/failed/paid states and dispatch Purchase independently.');
  } finally {
    (prisma as any).trafficLink.findUnique = originalFindLink;
    (prisma as any).formSubmission.findUnique = originalFindSubmission;
    (prisma as any).formSubmission.updateMany = originalUpdateSubmission;
    CapiDispatcherService.ingestAndDispatch = originalDispatch;
    if (originalSecret === undefined) delete process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET;
    else process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET = originalSecret;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
