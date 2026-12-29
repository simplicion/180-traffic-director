import assert from 'assert';
import { TrafficLinksService } from '../../src/services/links.service';
import { TrafficRulesService } from '../../src/services/rules.service';
import { PublicRoutingController } from '../../../../apps/backend/src/controllers/public-routing.controller';
import { RedisRateLimitStore } from '../../src/utils/redis-rate-limit-store';
import { prisma } from '@workspace/db';

async function runTests() {
  console.log('========================================================================');
  console.log('  TEST SUITE 59: CACHE BOUNDS, INVALIDATION & REDIS RATE-LIMIT FALLBACK ');
  console.log('========================================================================\n');

  // 1. TrafficLinksService bounded lookup cache (never exceeds MAX_LINK_CACHE_ENTRIES)
  TrafficLinksService.invalidateLinkCache();
  for (let i = 0; i < 5100; i++) {
    (TrafficLinksService as any).setLinkCacheEntry(`slug:test-${i}`, { id: `id-${i}` });
  }
  const cacheSize = (TrafficLinksService as any).linkLookupCache.size;
  assert.ok(cacheSize <= 5000, `linkLookupCache size (${cacheSize}) must remain bounded <= 5000`);
  TrafficLinksService.invalidateLinkCache();
  console.log('✓ Test 59.1: TrafficLinksService lookup cache eviction bound verified.');

  // 2. PublicRoutingController.dynamicTagCache bounded LRU
  PublicRoutingController.clearTagCache();
  for (let i = 0; i < 2050; i++) {
    (PublicRoutingController as any).setTagCacheEntry(`tag:slug-${i}:https://x.com:https://y.com`, '// js', 60_000);
  }
  const tagCacheSize = (PublicRoutingController as any).dynamicTagCache.size;
  assert.ok(tagCacheSize <= 2000, `dynamicTagCache size (${tagCacheSize}) must remain bounded <= 2000`);
  PublicRoutingController.clearTagCache();
  console.log('✓ Test 59.2: PublicRoutingController tag cache eviction bound verified.');

  // 3. TrafficRulesService.reorderRules invalidates TrafficLinksService cache
  const origLinkFindFirst = (prisma as any).trafficLink.findFirst;
  const origTx = (prisma as any).$transaction;
  const origRuleUpdateMany = (prisma as any).trafficRule.updateMany;
  const origRuleFindMany = (prisma as any).trafficRule.findMany;
  (TrafficLinksService as any).setLinkCacheEntry('slug:reorder-slug', { id: 'link-reorder', slug: 'reorder-slug' });
  (prisma as any).trafficLink.findFirst = async () => ({ id: 'link-reorder', slug: 'reorder-slug', customDomain: null, userId: 'u-1' });
  (prisma as any).trafficRule.updateMany = () => ({});
  (prisma as any).$transaction = async () => [];
  (prisma as any).trafficRule.findMany = async () => [];
  try {
    await TrafficRulesService.reorderRules('u-1', 'link-reorder', ['r2', 'r1']);
    const afterReorder = (TrafficLinksService as any).linkLookupCache.get('slug:reorder-slug');
    assert.strictEqual(afterReorder, undefined, 'reorderRules must invalidate cached link');
  } finally {
    (prisma as any).trafficLink.findFirst = origLinkFindFirst;
    (prisma as any).trafficRule.updateMany = origRuleUpdateMany;
    (prisma as any).$transaction = origTx;
    (prisma as any).trafficRule.findMany = origRuleFindMany;
  }
  console.log('✓ Test 59.3: reorderRules cache invalidation verified.');

  // 4. RedisRateLimitStore graceful fallback when Redis is unconfigured
  const store = new RedisRateLimitStore('td:rl:test:');
  store.init({ windowMs: 60_000 });
  const r1 = await store.increment('198.51.100.1');
  const r2 = await store.increment('198.51.100.1');
  assert.strictEqual(r1.totalHits, 1);
  assert.strictEqual(r2.totalHits, 2);
  await store.decrement('198.51.100.1');
  const r3 = await store.increment('198.51.100.1');
  assert.strictEqual(r3.totalHits, 2);
  await store.resetKey('198.51.100.1');
  const r4 = await store.increment('198.51.100.1');
  assert.strictEqual(r4.totalHits, 1);
  console.log('✓ Test 59.4: RedisRateLimitStore fallback behavior verified.');

  // 5. invalidateLinkCache(slug) also purges custom domain cache entries bound to that slug
  (TrafficLinksService as any).setLinkCacheEntry('slug:goodweb', { id: 'link-gw', slug: 'goodweb', customDomain: 'goodweb.lokaya.shop' });
  (TrafficLinksService as any).setLinkCacheEntry('domain:goodweb.lokaya.shop', { id: 'link-gw', slug: 'goodweb', customDomain: 'goodweb.lokaya.shop' });
  TrafficLinksService.invalidateLinkCache('goodweb');
  assert.strictEqual((TrafficLinksService as any).linkLookupCache.get('slug:goodweb'), undefined, 'Slug cache cleared');
  assert.strictEqual((TrafficLinksService as any).linkLookupCache.get('domain:goodweb.lokaya.shop'), undefined, 'Custom domain cache cleared by slug invalidation');
  console.log('✓ Test 59.5: Slug-scoped invalidation purges custom domain cache entries.');

  console.log('\n>>> TEST SUITE 59 ALL PASSED! <<<\n');
}

runTests().catch((err) => {
  console.error('Test 59 error:', err);
  process.exit(1);
});
