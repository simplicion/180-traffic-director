import { prisma } from '@workspace/db';
import { BloomFilter, ThreatIntelligenceService, TrafficLinksService } from '../../src';

let total = 0;
let passed = 0;

function assert(cond: boolean, msg: string) {
  total++;
  if (!cond) {
    console.error(`  ❌ [FAIL] ${msg}`);
    throw new Error(`Assertion failed: ${msg}`);
  }
  passed++;
  console.log(`  ✅ [PASS] ${msg}`);
}

async function runPhase7Verification() {
  console.log('\n========================================================================');
  console.log('🧪 Test 41: Bloom Filters, DB Composite Indexes & Query Cache Simulation');
  console.log('========================================================================\n');

  // 1. Bloom Filter Accuracy & Speed (10,000 entries)
  console.log('1️⃣ Testing BloomFilter Accuracy (0% False Negatives, <0.5% False Positives)...');
  const bf = new BloomFilter(10000, 0.001);
  const inserted: string[] = [];
  for (let i = 0; i < 10000; i++) {
    const key = `slug-item-${i}`;
    inserted.push(key);
    bf.add(key);
  }

  let falseNegatives = 0;
  for (const k of inserted) {
    if (!bf.mightContain(k)) falseNegatives++;
  }
  assert(falseNegatives === 0, `0% false negatives across 10,000 inserted keys (got: ${falseNegatives})`);

  let falsePositives = 0;
  const startProbe = performance.now();
  for (let i = 0; i < 2000; i++) {
    if (bf.mightContain(`nonexistent-scanner-probe-${i}`)) falsePositives++;
  }
  const probeMs = performance.now() - startProbe;
  const fpRate = falsePositives / 2000;
  assert(fpRate < 0.005, `False positive rate < 0.5% (got: ${(fpRate * 100).toFixed(3)}%)`);
  assert(probeMs < 50, `2,000 Bloom filter checks completed in ${probeMs.toFixed(2)}ms (< 50ms)`);

  // 2. Threat Intelligence ASN Bloom Filter
  console.log('\n2️⃣ Testing ThreatIntelligenceService ASN Bloom Screening...');
  assert(ThreatIntelligenceService.mightBeSystemThreatAsn(32934) === true, 'Meta ASN 32934 detected in Bloom filter');
  assert(ThreatIntelligenceService.mightBeSystemThreatAsn(15169) === true, 'Google ASN 15169 detected in Bloom filter');
  assert(ThreatIntelligenceService.mightBeSystemThreatAsn(138699) === true, 'ByteDance ASN 138699 detected in Bloom filter');
  assert(ThreatIntelligenceService.mightBeSystemThreatAsn(7922) === false, 'Clean residential ASN 7922 rejected in O(1)');

  // 3. Apply & Verify PostgreSQL Composite Indexes
  console.log('\n3️⃣ Creating & Verifying PostgreSQL Composite Indexes...');
  const indexStatements = [
    `CREATE INDEX IF NOT EXISTS "DomainRegistry_domain_type_idx" ON "DomainRegistry"("domain", "type")`,
    `CREATE INDEX IF NOT EXISTS "TrafficRule_linkId_isActive_priority_idx" ON "TrafficRule"("linkId", "isActive", "priority")`,
    `CREATE INDEX IF NOT EXISTS "TrafficLog_linkId_country_timestamp_idx" ON "TrafficLog"("linkId", "country", "timestamp")`,
    `CREATE INDEX IF NOT EXISTS "TrafficLog_linkId_asn_timestamp_idx" ON "TrafficLog"("linkId", "asn", "timestamp")`,
    `CREATE INDEX IF NOT EXISTS "TrafficLog_linkId_integrationMethod_timestamp_idx" ON "TrafficLog"("linkId", "integrationMethod", "timestamp")`,
    `CREATE INDEX IF NOT EXISTS "TrafficLog_linkId_isUnique_timestamp_idx" ON "TrafficLog"("linkId", "isUnique", "timestamp")`,
    `CREATE INDEX IF NOT EXISTS "TrafficPixelLog_linkId_eventName_timestamp_idx" ON "TrafficPixelLog"("linkId", "eventName", "timestamp")`,
  ];

  for (const sql of indexStatements) {
    await (prisma as any).$executeRawUnsafe(sql);
  }

  const rows: Array<{ indexname: string }> = await (prisma as any).$queryRawUnsafe(
    `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname IN (
      'DomainRegistry_domain_type_idx',
      'TrafficRule_linkId_isActive_priority_idx',
      'TrafficLog_linkId_country_timestamp_idx',
      'TrafficLog_linkId_asn_timestamp_idx',
      'TrafficLog_linkId_integrationMethod_timestamp_idx',
      'TrafficLog_linkId_isUnique_timestamp_idx',
      'TrafficPixelLog_linkId_eventName_timestamp_idx'
    )`
  );
  assert(rows.length === 7, `All 7 PostgreSQL composite indexes verified live (found: ${rows.length}/7)`);

  // 4. TrafficLinksService Bloom Gate & Cache Hit Speed
  console.log('\n4️⃣ Testing TrafficLinksService Bloom Filter & TTL Cache...');
  await TrafficLinksService.ensureBloomWarmed();
  const t0 = performance.now();
  const miss = await TrafficLinksService.getLinkBySlug(`definitely-nonexistent-scanner-${Date.now()}`);
  const missMs = performance.now() - t0;
  assert(miss === null, 'Unknown scanner slug returned null cleanly');
  assert(missMs < 5, `Bloom filter rejected unknown slug in ${missMs.toFixed(3)}ms (< 5ms) without DB query`);

  const stats = TrafficLinksService.getBloomStats();
  assert(stats.warmed === true, `TrafficLinksService Bloom filter warmed (${stats.slugBloom.insertedCount} slugs, ${stats.domainBloom.insertedCount} domains)`);

  console.log('\n========================================================================');
  console.log(`🎉 ALL ASSERTIONS PASSED: ${passed}/${total} Verified!`);
  console.log('========================================================================\n');
}

runPhase7Verification()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n❌ Verification failed:', err);
    process.exit(1);
  });
