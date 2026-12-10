import assert from 'assert';
import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { PixelPaymentWebhookError, PixelPaymentWebhookService } from '../../src/services/pixel-payment-webhook.service';
import { buildPixelOrderEventId } from '../../src/services/capi.service';

async function main() {
  const originalSecret = process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET;
  const originalFindLink = (prisma as any).trafficLink.findUnique;
  const secret = 'local-test-webhook-secret';
  process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET = secret;
  (prisma as any).trafficLink.findUnique = async () => ({
    slug: 'shop',
    userId: 'owner-1',
    pixelConfig: {
      activePlatform: 'both',
      masterPixelId: '123456789012345',
      enableCapi: true,
      capiTokenEnc: 'encrypted-test-token'
    }
  });

  try {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify({
      event: 'payment.captured',
      data: { metadata: {} }
    });
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');

    const result = await PixelPaymentWebhookService.handle(rawBody, signature, timestamp);
    assert.strictEqual(result.received, true);
    assert.strictEqual(result.ignored, true);

    const incompletePaymentBody = JSON.stringify({
      event: 'payment.captured',
      data: {
        amount: 25,
        currency: 'USD',
        metadata: { trafficDirectorSlug: 'shop', orderId: 'order-25' }
      }
    });
    const incompletePaymentSignature = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${incompletePaymentBody}`)
      .digest('hex');
    await assert.rejects(
      () => PixelPaymentWebhookService.handle(incompletePaymentBody, incompletePaymentSignature, timestamp),
      (error: unknown) => error instanceof PixelPaymentWebhookError && error.statusCode === 422
    );

    await assert.rejects(
      () => PixelPaymentWebhookService.handle(rawBody, 'invalid-signature', timestamp),
      (error: unknown) => error instanceof PixelPaymentWebhookError && error.statusCode === 401
    );

    assert.strictEqual(
      buildPixelOrderEventId('shop.example', 'Purchase', 'order/180-1'),
      'td_shop.example_purchase_order%2F180-1'
    );

    delete process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET;
    await assert.rejects(
      () => PixelPaymentWebhookService.handle(rawBody, signature, timestamp),
      (error: unknown) => error instanceof PixelPaymentWebhookError && error.statusCode === 503
    );

    console.log('Test 48 passed: 180Pay webhook signature checks and stable purchase event IDs.');
  } finally {
    (prisma as any).trafficLink.findUnique = originalFindLink;
    if (originalSecret === undefined) delete process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET;
    else process.env.TRAFFIC_DIRECTOR_PIXEL_WEBHOOK_SECRET = originalSecret;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
