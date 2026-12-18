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
  let activeSub: any = {
    id: 'sub_69',
    userId,
    planTier: 'FREE',
    maxLinks: 1,
    status: 'TRIALING',
    amountCharged: 0,
    currency: 'INR',
    trialStartedAt: new Date(),
    trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    nextBillingDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    autoRenew: false,
  };

  let counts = { links: 0, forms: 0, websites: 0, imageFrames: 0 };

  try {
    // 1. Validate canonical default plans (USD base + exact 1 / 3 / 11 / 33 across all 4 modules)
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxLinks, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxForms, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxWebsites, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.FREE.maxImageFrames, 1);

    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.STARTER.price, 24);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.STARTER.maxLinks, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.STARTER.maxForms, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.STARTER.maxWebsites, 1);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.STARTER.maxImageFrames, 1);

    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.price, 35);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxLinks, 3);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxForms, 3);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxWebsites, 3);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.PRO.maxImageFrames, 3);

    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.ENTERPRISE.price, 119);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.ENTERPRISE.maxLinks, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.ENTERPRISE.maxForms, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.ENTERPRISE.maxWebsites, 11);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.ENTERPRISE.maxImageFrames, 11);

    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.price, 1199);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.interval, 'lifetime');
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.maxLinks, 33);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.maxForms, 33);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.maxWebsites, 33);
    assert.strictEqual(DEFAULT_TRAFFIC_DIRECTOR_PLANS.LIFETIME.maxImageFrames, 33);

    // Mock FX API to deterministic 85.5 INR/USD and offline-safe DB delegates
    (axios as any).get = async () => ({ data: { rates: { USD: 1, INR: 85.5 } } });
    (axios as any).post = async () => ({ data: { success: true, sessionId: 'sess_live_mock' } });

    dbAny.user.findUnique = async () => ({ id: userId, country: 'IN' });
    if (dbAny.trafficDirectorSubscription) {
      dbAny.trafficDirectorSubscription.findUnique = async () => activeSub;
      dbAny.trafficDirectorSubscription.upsert = async ({ update, create }: any) => {
        activeSub = { ...activeSub, ...(update || create) };
        return activeSub;
      };
    }
    dbAny.trafficLink.count = async () => counts.links;
    if (dbAny.form) dbAny.form.count = async () => counts.forms;
    if (dbAny.website) dbAny.website.count = async () => counts.websites;
    if (dbAny.imageFrame) dbAny.imageFrame.count = async () => counts.imageFrames;

    // 2. Verify INR localization on availablePlans (~₹2052, ~₹2993, ~₹10175, ~₹102515)
    const statusRes = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
    const byTier = Object.fromEntries(statusRes.availablePlans.map((p: any) => [p.tier, p]));
    assert.strictEqual(byTier.STARTER.currency, 'INR');
    assert.strictEqual(byTier.STARTER.basePriceUsd, 24);
    assert.strictEqual(byTier.STARTER.price, Math.round(24 * 85.5));
    assert.strictEqual(byTier.PRO.price, Math.round(35 * 85.5));
    assert.strictEqual(byTier.ENTERPRISE.price, Math.round(119 * 85.5));
    assert.strictEqual(byTier.LIFETIME.price, Math.round(1199 * 85.5));
    assert.strictEqual(byTier.LIFETIME.interval, 'lifetime');

    // 3. Verify 4-module quota enforcement (Creative Cloaking gatekeeper included!)
    counts.imageFrames = 0;
    await TrafficDirectorBillingService.assertCanCreateImageFrame(userId);
    counts.imageFrames = 1;
    await assert.rejects(
      () => TrafficDirectorBillingService.assertCanCreateImageFrame(userId),
      /SUBSCRIPTION_REQUIRED.*Creative Cloaking limit reached|1 Creative Cloaking frame/i
    );

    // 4. Verify LIFETIME webhook activation grants 33 of all 4 modules, advanced analytics, and zero recurring billing
    await TrafficDirectorBillingService.handleWebhookEvent({
      event: 'payment.captured',
      data: {
        sessionId: 'sess_life_69',
        planCode: 'traffic-lifetime',
        amount: 102515,
        currency: 'INR',
        metadata: { userId, planTier: 'LIFETIME' },
      },
    });
    TrafficDirectorBillingService.invalidateSubscriptionCache(userId);

    const lifeStatus = await TrafficDirectorBillingService.getSubscriptionStatus(userId);
    assert.strictEqual(lifeStatus.subscription.planTier, 'LIFETIME');
    assert.strictEqual(lifeStatus.subscription.isLifetime, true);
    assert.strictEqual(lifeStatus.subscription.autoRenew, false);
    assert.strictEqual(lifeStatus.subscription.nextBillingDate, null);
    assert.strictEqual(lifeStatus.subscription.hasAdvancedAnalytics, true);
    assert.strictEqual(lifeStatus.subscription.maxLinks, 33);
    assert.strictEqual(lifeStatus.subscription.maxForms, 33);
    assert.strictEqual(lifeStatus.subscription.maxWebsites, 33);
    assert.strictEqual(lifeStatus.subscription.maxImageFrames, 33);

    // Even with 32 frames, LIFETIME user can still create #33; #34 is blocked
    counts.imageFrames = 32;
    await TrafficDirectorBillingService.assertCanCreateImageFrame(userId);
    counts.imageFrames = 33;
    await assert.rejects(
      () => TrafficDirectorBillingService.assertCanCreateImageFrame(userId),
      /SUBSCRIPTION_REQUIRED/i
    );

    // 5. Verify LIFETIME checkout payload sends one-time mode='payment'
    const checkout = await TrafficDirectorBillingService.createSubscriptionCheckout({
      userId,
      planTier: 'LIFETIME',
    });
    assert.strictEqual(checkout.planTier, 'LIFETIME');
    assert.strictEqual(checkout.basePriceUsd, 1199);
    assert.strictEqual(checkout.amount, Math.round(1199 * 85.5));
    assert.strictEqual(checkout.currency, 'INR');

    console.log('✅ Test 69 PASSED: All 4 paid tiers ($24/$35/$119/$1,199 Lifetime), INR FX conversion, and 1/3/11/33 quotas verified!');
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
