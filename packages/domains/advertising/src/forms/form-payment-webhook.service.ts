import crypto from 'crypto';

const MAX_CLOCK_SKEW_SECONDS = 300;

export class FormPaymentWebhookService {
  static createSignature(secret: string, rawBody: string, timestamp: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');
  }

  static verifySignature(
    secret: string,
    rawBody: string,
    timestamp: string,
    signature: string,
    nowSeconds = Math.floor(Date.now() / 1000)
  ): boolean {
    const parsedTimestamp = Number(timestamp);
    const cleanSignature = signature.trim().toLowerCase();
    if (
      !secret ||
      !rawBody ||
      !/^\d{10}$/.test(timestamp) ||
      !Number.isSafeInteger(parsedTimestamp) ||
      Math.abs(nowSeconds - parsedTimestamp) > MAX_CLOCK_SKEW_SECONDS ||
      !/^[a-f0-9]{64}$/.test(cleanSignature)
    ) {
      return false;
    }

    const expected = Buffer.from(this.createSignature(secret, rawBody, timestamp), 'hex');
    const provided = Buffer.from(cleanSignature, 'hex');
    return crypto.timingSafeEqual(expected, provided);
  }
}
