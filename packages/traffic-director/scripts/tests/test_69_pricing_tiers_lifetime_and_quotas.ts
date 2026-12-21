import assert from 'assert';
import axios from 'axios';
import { prisma } from '@workspace/db';
import {
  DEFAULT_TRAFFIC_DIRECTOR_PLANS,
  TrafficDirectorBillingService,
} from '../../src/services/billing.service';

async function run() {
  console.log('=== Running Test 69: Pricing Tiers ($24/$35/$119/$1,199 Lifetime), 1/3/11/33 Quotas & INR Conversion ===');

  const dbAny = prisma as any;
  const origAxiosGet = axios.get;
  const origAxiosPost = axios.post;
  const origUserFindUnique = dbAny.user.findUnique;
  const origSubFindUnique = dbAny.trafficDirectorSubscription?.findUnique;
  const origSubUpsert = dbAny.trafficDirectorSubscription?.upsert;
  const origLinkCount = dbAny.trafficLink.count;
  const origFormCount = dbAny.form?.count;
  const origWebsiteCount = dbAny.website?.count;
  const origImageFrameCount = dbAny.imageFrame?.count;

  const userId = 'user_pricing_69';
  let activeSub: any = null;

  let counts = { links: 0, forms: 0, websites: 0, imageFrames: 0 };

  try {
    // 1. Validate canonical unified plan (no free trial; single $35/mo plan with 11 across all 4 modules)
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxLinks, 0);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxForms, 0);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxWebsites, 0);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxImageFrames, 0);

    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.name, 'All-in-One Sovereign');
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.price, 35);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.interval, 'monthly');
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxLinks, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxForms, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxWebsites, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxImageFrames, 11);

    // Mock FX API to deterministic 85.5 INR/USD and offline-safe DB delegates
    (axios as any).get = async () => ({ data: { rates: { USD: 1, INR: 85.5 } } });
    (axios as any).post = async () => ({ data: { success: true, sessionId: 'sess_live_mock' } });

    dbAny.user.findUnique = async () => ({ id: userId, country: 'IN' });
    if (dbAny.trafficDirectorSubscription) {
      dbAny.trafficDirectorSubscription.findUnique = async () => activeSub;
      dbAny.trafficDirectorSubscription.create = async ({ data }: any) => {
        activeSub = { id: 'sub_69', ...data };
        return activeSub;
      };
      dbAny.trafficDirectorSubscription.upsert = async ({ update, create }: any) => {
        activeSub = { ...(activeSub || { id: 'sub_69' }), ...(update || create) };
        return activeSub;
      };
    }
    dbAny.trafficLink.count = async () => counts.links;
    if (dbAny.form) dbAny.form.count = async () => counts.forms;
    if (dbAny.website) dbAny.website.count = async () => counts.websites;
    if (dbAny.imageFrame) dbAny.imageFrame.count = async () => counts.imageFrames;

    // 2. Verify new unpaid account has no 7-day trial and cannot create resources before activating a paid plan
    const statusRes = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
    assert.strictEqual(statusRes.subscription.isTrialing, false);
    assert.strictEqual(statusRes.subscription.isSubscriptionActive, false);
    assert.strictEqual(statusRes.subscription.maxLinks, 0);
    await assert.rejects(
      () => TrafficDirectorBillingService.assertCanCreateLink(userId),
      /SUBSCRIPTION_REQUIRED/i
    );

    // 3. Verify availablePlans exposes strictly 1 unified plan ($35 USD -> INR FX conversion)
    assert.strictEqual(statusRes.availablePlans.length, 1);
    const unified = statusRes.availablePlans[0];
    assert.strictEqual(unified.tier, 'PRO');
    assert.strictEqual(unified.name, 'All-in-One Sovereign');
    assert.strictEqual(unified.currency, 'INR');
    assert.strictEqual(unified.basePriceUsd, 35);
    assert.strictEqual(unified.price, Math.round(35 * 85.5));
    assert.strictEqual(unified.maxLinks, 11);

    // 4. Activate unified plan via webhook -> grants 11 of all 4 modules & full analytics/server tracking
    await TrafficDirectorBillingService.handleWebhookEvent({
      event: 'payment.captured',
      data: {
        sessionId: 'sess_unified_69',
        planCode: 'traffic-pro',
        amount: Math.round(35 * 85.5),
        currency: 'INR',
        metadata: { userId, planTier: 'PRO' },
      },
    });
    TrafficDirectorBillingService.invalidateSubscriptionCache(userId);

    const activeStatus = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
    assert.strictEqual(activeStatus.subscription.planTier, 'PRO');
    assert.strictEqual(activeStatus.subscription.planName, 'All-in-One Sovereign');
    assert.strictEqual(activeStatus.subscription.hasAdvancedAnalytics, true);
    assert.strictEqual(activeStatus.subscription.cloakingEnabled, true);
    assert.strictEqual(activeStatus.subscription.maxLinks, 11);
    assert.strictEqual(activeStatus.subscription.maxForms, 11);
    assert.strictEqual(activeStatus.subscription.maxWebsites, 11);
    assert.strictEqual(activeStatus.subscription.maxImageFrames, 11);

    counts.imageFrames = 10;
    await TrafficDirectorBillingService.assertCanCreateImageFrame(userId);
    counts.imageFrames = 11;
    await assert.rejects(
      () => TrafficDirectorBillingService.assertCanCreateImageFrame(userId),
      /SUBSCRIPTION_REQUIRED.*Creative Cloaking limit reached/i
    );

    // 5. Verify unified checkout payload (accepts UNIFIED or PRO) sends recurring monthly mode
    const checkout = await TrafficDirectorBillingService.createSubscriptionCheckout({
      userId,
      planTier: 'UNIFIED' as any,
    });
    assert.strictEqual(checkout.planTier, 'PRO');
    assert.strictEqual(checkout.basePriceUsd, 35);
    assert.strictEqual(checkout.amount, Math.round(35 * 85.5));
    assert.strictEqual(checkout.currency, 'INR');

    console.log('✅ Test 69 PASSED: Unified All-in-One Sovereign plan ($35/mo, INR FX conversion, 11/11/11/11 quotas & all server features) verified!');
  } finally {
    (axios as any).get = origAxiosGet;
    (axios as any).post = origAxiosPost;
    dbAny.user.findUnique = origUserFindUnique;
    if (dbAny.trafficDirectorSubscription && origSubFindUnique) dbAny.trafficDirectorSubscription.findUnique = origSubFindUnique;
    if (dbAny.trafficDirectorSubscription && origSubUpsert) dbAny.trafficDirectorSubscription.upsert = origSubUpsert;
    dbAny.trafficLink.count = origLinkCount;
    if (dbAny.form && origFormCount) dbAny.form.count = origFormCount;
    if (dbAny.website && origWebsiteCount) dbAny.website.count = origWebsiteCount;
    if (dbAny.imageFrame && origImageFrameCount) dbAny.imageFrame.count = origImageFrameCount;
  }
}

run().catch((err) => {
  console.error('❌ Test 69 FAILED:', err);
  process.exit(1);
});
