import assert from 'assert';
import { FormPaymentWebhookService } from '@workspace/advertising';

const secret = 'test-form-payment-secret';
const rawBody = '{"event":"payment.succeeded","data":{"amount":25}}';
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = FormPaymentWebhookService.createSignature(secret, rawBody, timestamp);

assert.strictEqual(FormPaymentWebhookService.verifySignature(secret, rawBody, timestamp, signature), true);
assert.strictEqual(FormPaymentWebhookService.verifySignature(secret, `${rawBody} `, timestamp, signature), false);
assert.strictEqual(FormPaymentWebhookService.verifySignature(secret, rawBody, timestamp, 'bad-signature'), false);
assert.strictEqual(
  FormPaymentWebhookService.verifySignature(secret, rawBody, String(Number(timestamp) - 301), signature),
  false
);

console.log('Test 52 passed: generic form payment callbacks require a fresh exact-body HMAC.');
