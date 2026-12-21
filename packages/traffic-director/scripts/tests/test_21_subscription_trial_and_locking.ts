import { TrafficDirectorBillingService } from '../../src/services/billing.service';
import { TrafficLinksService } from '../../src/services/links.service';
import { prisma as db } from '@workspace/db';

async function runSubscriptionTrialAndLockingTest() {
  console.log('================================================================');
  console.log('🧪 180 Traffic Director Subscription Gate & Quota Locking Test');
  console.log('================================================================\n');

  const testUserId = `test-trial-user-${Date.now()}`;
  let passedAssertions = 0;
  let totalAssertions = 0;

  function assert(condition: boolean, description: string) {
    totalAssertions++;
    if (condition) {
      console.log(`  ✅ [PASS] ${description}`);
      passedAssertions++;
    } else {
      console.error(`  ❌ [FAIL] ${description}`);
      throw new Error(`Assertion failed: ${description}`);
    }
  }

  try {
    // -------------------------------------------------------------
    // Setup: Ensure User Record Exists for Foreign Key Constraints
    // -------------------------------------------------------------
    await (db as any).$executeRawUnsafe(
      `INSERT INTO "User" ("id", "name", "email", "createdAt", "updatedAt") 
       VALUES ($1, 'Trial Test User', $2, NOW(), NOW())
       ON CONFLICT ("id") DO NOTHING`,
      testUserId,
      `trial-${Date.now()}@example.com`
    );

    // -------------------------------------------------------------
    // Test 1: First-Time User Login (No 7-Day Free Trial -> INACTIVE)
    // -------------------------------------------------------------
    console.log('1️⃣ Testing First-Time Login Subscription Gate (No Free Trial)...');
    const status1 = await TrafficDirectorBillingService.getSubscriptionStatus(testUserId);

    assert(status1.success === true, 'getSubscriptionStatus returns success: true');
    assert(status1.subscription.status === 'INACTIVE', `status is INACTIVE (got: ${status1.subscription.status})`);
    assert(status1.subscription.planTier === 'FREE', `planTier is FREE (got: ${status1.subscription.planTier})`);
    assert(status1.subscription.isTrialing === false, 'isTrialing is false');
    assert(status1.subscription.isSubscriptionActive === false, 'isSubscriptionActive is false until paid plan activated');
    assert(status1.subscription.canCreateMoreLinks === false, 'canCreateMoreLinks is false without active plan');
    assert(status1.subscription.cloakingEnabled === false, 'cloakingEnabled is false without active plan');
    assert(status1.subscription.maxLinks === 0, `Unpaid maxLinks is 0 (got: ${status1.subscription.maxLinks})`);

    // Attempting to create Link without plan must be blocked
    let unpaidBlocked = false;
    try {
      await TrafficLinksService.createLink(testUserId, {
        name: 'Unpaid Test Link',
        slug: `unpaid-link-${Date.now()}`,
        fallbackUrl: 'https://example.com/safe',
        userId: testUserId,
      });
    } catch (err: any) {
      unpaidBlocked = true;
      assert(err.message.includes('SUBSCRIPTION_REQUIRED'), `Unpaid create blocked: "${err.message}"`);
    }
    assert(unpaidBlocked, 'Link creation blocked for unpaid account');

    // -------------------------------------------------------------
    // Test 2: Activate STARTER Plan ($24, Limit = 1 Link)
    // -------------------------------------------------------------
    console.log('\n2️⃣ Testing Link Quota Enforcement Under STARTER Plan (Limit = 1)...');
    await (db as any).$executeRawUnsafe(
      `UPDATE "TrafficDirectorSubscription"
       SET "planTier" = 'STARTER', "maxLinks" = 1, "status" = 'ACTIVE', "amountCharged" = 24.0, "updatedAt" = NOW()
       WHERE "userId" = $1`,
      testUserId
    );
    TrafficDirectorBillingService.invalidateSubscriptionCache(testUserId);

    // Create 1st Link (Allowed)
    const { link: link1 } = await TrafficLinksService.createLink(testUserId, {
      name: 'Starter Test Link 1',
      slug: `starter-link-1-${Date.now()}`,
      fallbackUrl: 'https://example.com/safe',
      userId: testUserId,
    });
    assert(Boolean(link1?.id), 'Successfully created Link 1 under STARTER');

    // Attempt 2nd Link (Must be BLOCKED on server side)
    let link2Blocked = false;
    try {
      await TrafficLinksService.createLink(testUserId, {
        name: 'Starter Test Link 2',
        slug: `starter-link-2-${Date.now()}`,
        fallbackUrl: 'https://example.com/safe',
        userId: testUserId,
      });
    } catch (err: any) {
      link2Blocked = true;
      assert(err.message.includes('SUBSCRIPTION_REQUIRED') || err.message.includes('limit reached'), `Link 2 blocked with quota message: "${err.message}"`);
    }
    assert(link2Blocked, 'Link 2 was properly blocked by server-side quota limit for Starter');

    // -------------------------------------------------------------
    // Test 3: Subscription Expiration Scenario & Feature Locking
    // -------------------------------------------------------------
    console.log('\n3️⃣ Testing Subscription Expiration & Auto-Locking...');

    await (db as any).$executeRawUnsafe(
      `UPDATE "TrafficDirectorSubscription" SET "status" = 'EXPIRED', "updatedAt" = NOW() WHERE "userId" = $1`,
      testUserId
    );
    TrafficDirectorBillingService.invalidateSubscriptionCache(testUserId);

    // Check status after expiry
    const expiredStatus = await TrafficDirectorBillingService.getSubscriptionStatus(testUserId);
    assert(expiredStatus.subscription.status === 'EXPIRED', `status is EXPIRED (got: ${expiredStatus.subscription.status})`);
    assert(expiredStatus.subscription.isSubscriptionActive === false, 'isSubscriptionActive is false after expiration');
    assert(expiredStatus.subscription.canCreateMoreLinks === false, 'canCreateMoreLinks is false when expired');
    assert(expiredStatus.subscription.cloakingEnabled === false, 'cloakingEnabled is false when expired');

    // Test: New link creation blocked with active subscription required message
    let expiredCreateBlocked = false;
    try {
      await TrafficLinksService.createLink(testUserId, {
        name: 'Expired Test Link',
        slug: `expired-link-${Date.now()}`,
        fallbackUrl: 'https://example.com/safe',
        userId: testUserId,
      });
    } catch (err: any) {
      expiredCreateBlocked = true;
      assert(err.message.includes('SUBSCRIPTION_REQUIRED'), `New link blocked: "${err.message}"`);
    }
    assert(expiredCreateBlocked, 'New link creation blocked when subscription expired');

    // Test: Cloaking power activation toggle blocked when expired
    let cloakingActivationBlocked = false;
    try {
      await TrafficLinksService.updateLink(testUserId, link1.id, { isActive: true });
    } catch (err: any) {
      cloakingActivationBlocked = true;
      assert(err.message.includes('subscription'), `Cloaking activation blocked with message: "${err.message}"`);
    }
    assert(cloakingActivationBlocked, 'Cloaking power toggle is locked when subscription expired');

    // -------------------------------------------------------------
    // Test 4: Upgrade to Unified All-in-One Sovereign Plan ($35, 11 Links, All Analytics & Server CAPI Included)
    // -------------------------------------------------------------
    console.log('\n4️⃣ Testing Upgrade to Unified All-in-One Sovereign Plan ($35/mo, 11 Links)...');
    
    // Simulate paid subscription activation
    try {
      await (db as any).$executeRawUnsafe(
        `UPDATE "TrafficDirectorSubscription" 
         SET "planTier" = 'PRO', "maxLinks" = 11, "status" = 'ACTIVE', "amountCharged" = 35.0, "updatedAt" = NOW()
         WHERE "userId" = $1`,
        testUserId
      );
    } catch (e) {}

    const proStatus = await TrafficDirectorBillingService.getSubscriptionStatus(testUserId);
    assert(proStatus.subscription.status === 'ACTIVE', `PRO status is ACTIVE (got: ${proStatus.subscription.status})`);
    assert(proStatus.subscription.planTier === 'PRO', `planTier is PRO (got: ${proStatus.subscription.planTier})`);
    assert(proStatus.subscription.maxLinks === 11, `maxLinks is 11 (got: ${proStatus.subscription.maxLinks})`);
    assert(proStatus.subscription.isSubscriptionActive === true, 'isSubscriptionActive is true for Unified plan');
    assert(proStatus.subscription.cloakingEnabled === true, 'cloakingEnabled is true for Unified plan');
    assert(proStatus.subscription.hasAdvancedAnalytics === true, 'hasAdvancedAnalytics is true for Unified plan');
    assert(proStatus.subscription.canCreateMoreLinks === true, 'canCreateMoreLinks is true for Unified plan');

    // Test: Can now activate link cloaking
    const activatedLink = await TrafficLinksService.updateLink(testUserId, link1.id, { isActive: true });
    assert(activatedLink.link.isActive === true, 'Cloaking power button successfully activated after upgrade');

    // Test: Can create link 2 (now quota allows up to 11)
    const { link: link3 } = await TrafficLinksService.createLink(testUserId, {
      name: 'Unified Sovereign Link 2',
      slug: `pro-link-2-${Date.now()}`,
      fallbackUrl: 'https://example.com/safe',
      userId: testUserId,
    });
    assert(Boolean(link3?.id), 'Successfully created Link 2 under Unified Sovereign plan (2/11)');

    // -------------------------------------------------------------
    // Test 5: Verify Unified Single Plan Catalog
    // -------------------------------------------------------------
    console.log('\n5️⃣ Verifying Unified Plan Catalog ($35/mo, 11 of each module)...');
    assert(proStatus.availablePlans.length === 1, `availablePlans returns 1 unified plan (got: ${proStatus.availablePlans.length})`);
    assert(proStatus.availablePlans[0].maxLinks === 11, 'Unified plan grants 11 Links/Forms/Websites/Frames');

    // Cleanup test data
    try {
      await (db as any).$executeRawUnsafe(
        `DELETE FROM "TrafficLink" WHERE "userId" = $1`,
        testUserId
      );
      await (db as any).$executeRawUnsafe(
        `DELETE FROM "TrafficDirectorSubscription" WHERE "userId" = $1`,
        testUserId
      );
      await (db as any).$executeRawUnsafe(
        `DELETE FROM "User" WHERE "id" = $1`,
        testUserId
      );
    } catch (e) {}

    console.log('\n================================================================');
    console.log(`🎉 ALL TESTS PASSED: ${passedAssertions}/${totalAssertions} Assertions Verified!`);
    console.log('================================================================\n');
  } catch (error: any) {
    console.error('\n❌ Test suite encountered an error:', error);
    // Cleanup even on error
    try {
      await (db as any).$executeRawUnsafe(`DELETE FROM "TrafficLink" WHERE "userId" = $1`, testUserId);
      await (db as any).$executeRawUnsafe(`DELETE FROM "TrafficDirectorSubscription" WHERE "userId" = $1`, testUserId);
      await (db as any).$executeRawUnsafe(`DELETE FROM "User" WHERE "id" = $1`, testUserId);
    } catch (e) {}
    process.exit(1);
  }
}

runSubscriptionTrialAndLockingTest().then(() => process.exit(0));
