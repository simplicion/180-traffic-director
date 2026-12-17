import assert from 'assert';
import { TrafficLinksService } from '../../src/services/links.service';
import { TrafficRulesService } from '../../src/services/rules.service';
import { TrafficAnalyticsService } from '../../src/services/analytics.service';
import { TrafficSimulatorService } from '../../src/services/simulator.service';
import { PixelManagerService } from '../../src/services/pixel.service';
import { DomainsService } from '../../../public/src/domains.service';
import { prisma } from '@workspace/db';

async function expectReject(fn: () => Promise<any>, pattern: RegExp, msg: string) {
  let threw = false;
  try {
    await fn();
  } catch (err: any) {
    threw = pattern.test(err?.message || '');
    if (!threw) {
      throw new Error(`${msg} (unexpected error: ${err?.message})`);
    }
  }
  assert.strictEqual(threw, true, msg);
}

async function runTests() {
  console.log('========================================================================');
  console.log('  TEST SUITE 58: MULTI-TENANT ISOLATION, DOMAINS & KEY SEPARATION       ');
  console.log('========================================================================\n');

  // 1. Fail-closed missing userId checks across all management services (never returns all tenants!)
  await expectReject(() => TrafficLinksService.getLinks(undefined), /Unauthorized/i, 'getLinks(undefined) must fail closed');
  await expectReject(() => TrafficLinksService.getLinks('   '), /Unauthorized/i, 'getLinks("") must fail closed');
  await expectReject(() => TrafficLinksService.getLinkById(undefined, 'l1'), /Unauthorized/i, 'getLinkById(undefined) must fail closed');
  await expectReject(() => TrafficLinksService.createLink(undefined, { name: 'A', slug: 'a', fallbackUrl: 'https://a.com' }), /Unauthorized/i, 'createLink(undefined) must fail closed');
  await expectReject(() => TrafficLinksService.updateLink(undefined, 'l1', { name: 'B' }), /Unauthorized/i, 'updateLink(undefined) must fail closed');
  await expectReject(() => TrafficLinksService.deleteLink(undefined, 'l1'), /Unauthorized/i, 'deleteLink(undefined) must fail closed');

  await expectReject(() => TrafficRulesService.getRulesByLinkId(undefined, 'l1'), /Unauthorized/i, 'getRulesByLinkId(undefined) must fail closed');
  await expectReject(() => TrafficRulesService.createRule(undefined, { linkId: 'l1', name: 'R', destinationUrl: 'https://r.com', conditions: [] }), /Unauthorized/i, 'createRule(undefined) must fail closed');
  await expectReject(() => TrafficRulesService.updateRule(undefined, 'r1', { name: 'R2' }), /Unauthorized/i, 'updateRule(undefined) must fail closed');
  await expectReject(() => TrafficRulesService.deleteRule(undefined, 'r1'), /Unauthorized/i, 'deleteRule(undefined) must fail closed');
  await expectReject(() => TrafficRulesService.reorderRules(undefined, 'l1', ['r1']), /Unauthorized/i, 'reorderRules(undefined) must fail closed');

  await expectReject(() => TrafficAnalyticsService.getLinkAnalytics(undefined, 'l1'), /Unauthorized/i, 'getLinkAnalytics(undefined) must fail closed');
  await expectReject(() => TrafficAnalyticsService.getOverviewStats(undefined), /Unauthorized/i, 'getOverviewStats(undefined) must fail closed');
  await expectReject(() => TrafficAnalyticsService.getLogs(undefined), /Unauthorized/i, 'getLogs(undefined) must fail closed');
  await expectReject(() => TrafficSimulatorService.simulate(undefined, { linkId: 'l1' }), /Unauthorized/i, 'simulate(undefined) must fail closed');

  await expectReject(() => DomainsService.addDomain('', { domain: 'a.example.com', type: 'TRAFFIC_LINK', targetId: 'l1' }), /Unauthorized/i, 'DomainsService.addDomain("") must fail closed');
  await expectReject(() => DomainsService.verifyDomain('', 'a.example.com'), /Unauthorized/i, 'DomainsService.verifyDomain("") must fail closed');
  await expectReject(() => DomainsService.getDomainStatus('', 'a.example.com'), /Unauthorized/i, 'DomainsService.getDomainStatus("") must fail closed');
  await expectReject(() => DomainsService.removeDomain('', 'a.example.com'), /Unauthorized/i, 'DomainsService.removeDomain("") must fail closed');
  console.log('✓ Test 58.1: All management services fail closed when userId is missing.');

  // 2. Cross-tenant DomainsService ownership enforcement (mocked Prisma)
  const origFindUnique = (prisma as any).domainRegistry.findUnique;
  (prisma as any).domainRegistry.findUnique = async () => ({
    id: 'dom-1',
    domain: 'tenant-a.example.com',
    type: 'TRAFFIC_LINK',
    targetId: 'link-a',
    userId: 'tenant_A',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  try {
    await expectReject(
      () => DomainsService.verifyDomain('tenant_B', 'tenant-a.example.com'),
      /another account/i,
      'Tenant B must not verify Tenant A domain'
    );
    await expectReject(
      () => DomainsService.getDomainStatus('tenant_B', 'tenant-a.example.com'),
      /another account/i,
      'Tenant B must not inspect Tenant A domain status'
    );
    await expectReject(
      () => DomainsService.removeDomain('tenant_B', 'tenant-a.example.com'),
      /another account/i,
      'Tenant B must not delete Tenant A domain'
    );
  } finally {
    (prisma as any).domainRegistry.findUnique = origFindUnique;
  }
  console.log('✓ Test 58.2: Cross-tenant custom domain access rejected.');

  // 3. PixelManagerService key isolation + backward-compatible legacy JWT_SECRET decryption
  const prevTdKey = process.env.TRAFFIC_DIRECTOR_SECRET_KEY;
  const prevJwt = process.env.JWT_SECRET;
  try {
    delete process.env.TRAFFIC_DIRECTOR_SECRET_KEY;
    process.env.JWT_SECRET = 'legacy-jwt-secret-key-58';
    const legacyCipher = PixelManagerService.encryptToken('EAAB_legacy_capi_token_123');

    // Now rotate to dedicated TRAFFIC_DIRECTOR_SECRET_KEY
    process.env.TRAFFIC_DIRECTOR_SECRET_KEY = 'dedicated-td-vault-key-58';
    const decryptedLegacy = PixelManagerService.decryptToken(legacyCipher);
    assert.strictEqual(decryptedLegacy, 'EAAB_legacy_capi_token_123', 'Must decrypt legacy JWT_SECRET-encrypted rows after key isolation');

    const newCipher = PixelManagerService.encryptToken('EAAB_new_capi_token_456');
    assert.strictEqual(PixelManagerService.decryptToken(newCipher), 'EAAB_new_capi_token_456');

    // Verify newCipher CANNOT be decrypted using JWT_SECRET alone
    assert.strictEqual(PixelManagerService.decryptToken(newCipher, process.env.JWT_SECRET), '', 'New tokens must not use JWT_SECRET');
  } finally {
    if (prevTdKey === undefined) delete process.env.TRAFFIC_DIRECTOR_SECRET_KEY;
    else process.env.TRAFFIC_DIRECTOR_SECRET_KEY = prevTdKey;
    if (prevJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwt;
  }
  console.log('✓ Test 58.3: Token vault key separation + legacy decryption compatibility verified.');

  console.log('\n>>> TEST SUITE 58 ALL PASSED! <<<\n');
}

runTests().catch((err) => {
  console.error('Test 58 error:', err);
  process.exit(1);
});
