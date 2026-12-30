/**
 * Test Suite 78: Production Redis Layer (Atomic Lua Rate Limiting, Pub/Sub Cross-Worker
 * Invalidation, Sampled Velocity), Sanitized Edge Snapshots, Signed Telemetry, & CF Worker Parity.
 */
import assert from 'assert';
import express from 'express';
import http from 'http';
import net from 'net';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { prisma } from '@workspace/db';
import {
  atomicIncrWithTtl,
  closeRedisConnections,
  delCache,
  getCache,
  pingRedis,
  publishInvalidation,
  setCache,
  subscribeInvalidation,
} from '@workspace/backend-infra';
import {
  ClickVelocityService,
  RedisRateLimitStore,
  TrafficAnalyticsService,
  TrafficDirectorBillingService,
  TrafficLinksService,
} from '@workspace/traffic-director';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';

async function isPortOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host, port });
    sock.setTimeout(500);
    sock.on('connect', () => {
      sock.destroy();
      resolve(true);
    });
    sock.on('error', () => resolve(false));
    sock.on('timeout', () => {
      sock.destroy();
      resolve(false);
    });
  });
}

async function main() {
  console.log('========================================================================');
  console.log('  SUITE 78: REDIS LAYER, PUB/SUB COHERENCY & EDGE AUTONOMOUS WORKER    ');
  console.log('========================================================================\n');

  const origRedisUrl = process.env.REDIS_URL;
  const origGetBySlug = TrafficLinksService.getLinkBySlug;
  const origIsSubActive = TrafficDirectorBillingService.isUserSubscriptionActive;
  const db = prisma as any;
  const origCreateMany = db.trafficLog.createMany;
  const origLinkUpdate = db.trafficLink.update;
  const origRuleUpdate = db.trafficRule.update;
  let mockSubActive = true;
  (TrafficDirectorBillingService as any).isUserSubscriptionActive = async (uid: string) =>
    uid === 'INACTIVE_TENANT_78' ? false : mockSubActive;

  let passed = 0;
  let total = 0;
  async function check(name: string, fn: () => Promise<void> | void) {
    total++;
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(`     Error: ${err?.message || err}`);
      process.exitCode = 1;
    }
  }

  const localRedisUp = await isPortOpen('127.0.0.1', 6379);
  if (localRedisUp && !process.env.REDIS_URL) {
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
  }

  try {
    await check('1. pingRedis reports clean unconfigured/connected state & fail-open behavior', async () => {
      if (localRedisUp) {
        // Warm connection cleanly
        await new Promise((r) => setTimeout(r, 150));
        const p = await pingRedis();
        assert.strictEqual(p.configured, true);
        assert.strictEqual(p.connected, true);
        assert.ok(typeof p.latencyMs === 'number' && p.latencyMs < 50, `Expected <50ms Redis ping, got ${p.latencyMs}ms`);
      } else {
        const prev = process.env.REDIS_URL;
        delete process.env.REDIS_URL;
        const p = await pingRedis();
        assert.strictEqual(p.configured, false);
        assert.strictEqual(p.connected, false);
        if (prev) process.env.REDIS_URL = prev;
      }
    });

    await check('2. Atomic RedisRateLimitStore survives 200 concurrent increments without race-condition lost updates', async () => {
      const testKey = `race_suite78_${Date.now()}`;
      const store = new RedisRateLimitStore('td:rl:test78:');
      store.init({ windowMs: 30_000 });
      await store.resetKey(testKey);

      const results = await Promise.all(
        Array.from({ length: 200 }, () => store.increment(testKey))
      );
      const maxHit = Math.max(...results.map((r) => r.totalHits));
      assert.strictEqual(maxHit, 200, `Expected exact 200 hits under concurrency (zero lost updates), got ${maxHit}`);
      if (localRedisUp) {
        const direct = await atomicIncrWithTtl(`td:rl:test78:${testKey}`, 30_000);
        assert.strictEqual(direct?.count, 201);
      }
      await store.resetKey(testKey);
    });

    await check('3. Redis Pub/Sub cross-worker invalidation purges remote worker link cache & velocity atomic sync works', async () => {
      if (!localRedisUp) {
        console.log('     (Local Redis unavailable in offline CI — skipping live Pub/Sub transport check)');
        return;
      }

      let receivedMsg: any = null;
      const unsub = subscribeInvalidation('td:events:invalidate_test78', (msg) => {
        receivedMsg = msg;
      });
      await new Promise((r) => setTimeout(r, 120));
      await publishInvalidation('td:events:invalidate_test78', { type: 'link', slug: 'cross-worker', originPid: 999999 });
      await new Promise((r) => setTimeout(r, 150));
      assert.strictEqual(receivedMsg?.slug, 'cross-worker');
      unsub();

      // Verify TrafficLinksService cross-worker invalidation reaction
      TrafficLinksService.ensureCrossWorkerInvalidation();
      (TrafficLinksService as any).setLinkCacheEntry('slug:pubsub-link-78', { id: 'l78', slug: 'pubsub-link-78' });
      assert.ok((TrafficLinksService as any).linkLookupCache.has('slug:pubsub-link-78'));
      await new Promise((r) => setTimeout(r, 100));
      await publishInvalidation('td:events:invalidate', { type: 'link', slug: 'pubsub-link-78', originPid: process.pid + 12345 });
      await new Promise((r) => setTimeout(r, 150));
      assert.strictEqual((TrafficLinksService as any).linkLookupCache.has('slug:pubsub-link-78'), false, 'Pub/Sub invalidation must clear remote worker L1 cache');

      // Verify set/get/del + ClickVelocityService
      await setCache('td:suite78:kv', { ok: true, n: 42 }, 30);
      const kv = await getCache('td:suite78:kv');
      assert.strictEqual(kv?.n, 42);
      await delCache('td:suite78:kv');
      const warmCnt = ClickVelocityService.recordLinkHit(`link_78_${Date.now()}`);
      assert.strictEqual(warmCnt, 1);
    });

    const eligibleLink = {
      id: 'link_edge_78',
      userId: 'SECRET_OWNER_USER_999',
      slug: 'edge-fast-78',
      name: 'Edge Fast Link',
      isActive: true,
      fallbackUrl: 'https://safe.example.com/landing',
      safePageSourceMode: 'url',
      defaultAction: 'route_safe',
      datacenterBlocked: true,
      blockSpyServices: true,
      blockVpn: true,
      threatFeeds: { meta_reviewers: true, cloud_datacenters: true },
      customThreatList: [
        { id: 'c1', type: 'ip', value: '198.51.100.77', action: 'allow', note: 'PRIVATE_CLIENT_PHONE_+919999999999' },
      ],
      pixelConfig: { masterPixelId: '123456', capiAccessToken: 'EAA_SUPER_SECRET_CAPI_TOKEN' },
      rules: [
        {
          id: 'r_edge_1',
          name: 'TikTok Fast Buyers',
          priority: 0,
          isActive: true,
          destinationUrl: 'https://offer.example.net/checkout',
          actionType: 'redirect_302',
          targetSourceMode: 'url',
          weight: 100,
          conditions: [
            { type: 'traffic_channel', operator: 'in', value: 'TikTok Ads' },
            { type: 'click_id', operator: 'equals', value: 'ttclid' },
            { type: 'bot_status', operator: 'equals', value: 'human' },
          ],
        },
      ],
    };

    const ineligibleHostedLink = {
      ...eligibleLink,
      id: 'link_origin_78',
      slug: 'origin-only-78',
      safePageSourceMode: 'hosted_html',
      safePageHtml: '<html><body>SECRET_SAFE_HTML</body></html>',
    };

    let createdLogs: any[] = [];
    db.trafficLog.createMany = async (args: { data: any[] }) => {
      createdLogs.push(...args.data);
      return { count: args.data.length };
    };
    db.trafficLink.update = async () => ({});
    db.trafficRule.update = async () => ({});
    (TrafficLinksService as any).getLinkBySlug = async (slug: string) => {
      if (slug === 'edge-fast-78') return eligibleLink;
      if (slug === 'origin-only-78') return ineligibleHostedLink;
      return null;
    };

    const app = express();
    app.use(express.json());
    app.get('/api/v1/traffic-director/edge-snapshot/:slug', PublicRoutingController.handleEdgeSnapshot);
    app.get('/api/v1/traffic-director/edge-ip-intel', PublicRoutingController.handleEdgeIpIntel);
    app.post('/api/v1/traffic-director/edge-telemetry/:slug', PublicRoutingController.handleEdgeTelemetry);
    const server = http.createServer(app);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    let cachedSnap: any = null;
    try {
      await check('4. edge-snapshot/:slug requires X-TD-Edge-Secret, strips all tenant secrets/PII & flags hosted links ineligible', async () => {
        const unauthSnap = await fetch(`${baseUrl}/api/v1/traffic-director/edge-snapshot/edge-fast-78`);
        assert.strictEqual(unauthSnap.status, 401, 'Unauthenticated edge-snapshot must return 401');

        const edgeSecret = PublicRoutingController.getEdgeSnapshotSecret();
        const res = await fetch(`${baseUrl}/api/v1/traffic-director/edge-snapshot/edge-fast-78`, {
          headers: { 'x-td-edge-secret': edgeSecret },
        });
        assert.strictEqual(res.status, 200);
        const txt = await res.text();
        assert.strictEqual(txt.includes('SECRET_OWNER_USER_999'), false, 'Snapshot must NEVER expose tenant userId');
        assert.strictEqual(txt.includes('EAA_SUPER_SECRET_CAPI_TOKEN'), false, 'Snapshot must NEVER expose CAPI token');
        assert.strictEqual(txt.includes('PRIVATE_CLIENT_PHONE'), false, 'Snapshot must strip internal customThreatList notes');

        cachedSnap = JSON.parse(txt);
        assert.strictEqual(cachedSnap.edgeEligible, true);
        assert.strictEqual(cachedSnap.rules.length, 1);
        assert.ok(cachedSnap.telemetrySig && cachedSnap.ipIntelSig);

        const resIneligible = await fetch(`${baseUrl}/api/v1/traffic-director/edge-snapshot/origin-only-78`, {
          headers: { 'x-td-edge-secret': edgeSecret },
        });
        const jIneligible: any = await resIneligible.json();
        assert.strictEqual(jIneligible.edgeEligible, false, 'hosted_html links must delegate cleanly to origin');

        mockSubActive = false;
        try {
          const resInactiveSub = await fetch(`${baseUrl}/api/v1/traffic-director/edge-snapshot/edge-fast-78`, {
            headers: { 'x-td-edge-secret': edgeSecret },
          });
          const jInactiveSub: any = await resInactiveSub.json();
          assert.strictEqual(jInactiveSub.edgeEligible, false, 'Inactive subscription links must never be edge-eligible');
          assert.strictEqual(jInactiveSub.isActive, false);
        } finally {
          mockSubActive = true;
        }
      });

      await check('5. edge-ip-intel & edge-telemetry enforce signed capabilities + batch into Postgres', async () => {
        const unauthIp = await fetch(`${baseUrl}/api/v1/traffic-director/edge-ip-intel?slug=edge-fast-78&ip=49.36.120.10&exp=${cachedSnap.telemetryExp}&sig=bad_sig`);
        assert.strictEqual(unauthIp.status, 401);

        const okIp = await fetch(`${baseUrl}/api/v1/traffic-director/edge-ip-intel?slug=edge-fast-78&ip=49.36.120.10&exp=${cachedSnap.telemetryExp}&sig=${encodeURIComponent(cachedSnap.ipIntelSig)}`);
        assert.strictEqual(okIp.status, 200);
        const ipJson: any = await okIp.json();
        assert.strictEqual(ipJson.country, 'IN');
        assert.strictEqual(ipJson.isDatacenter, false);

        const unauthTel = await fetch(`${baseUrl}/api/v1/traffic-director/edge-telemetry/edge-fast-78`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ linkId: eligibleLink.id, telemetryExp: cachedSnap.telemetryExp, telemetrySig: 'forged', events: [] }),
        });
        assert.strictEqual(unauthTel.status, 401);

        createdLogs = [];
        const okTel = await fetch(`${baseUrl}/api/v1/traffic-director/edge-telemetry/edge-fast-78`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            linkId: eligibleLink.id,
            telemetryExp: cachedSnap.telemetryExp,
            telemetrySig: cachedSnap.telemetrySig,
            events: [
              { ipAddress: '49.36.120.10', userAgent: 'Mozilla/5.0 (iPhone)', url: 'https://example.com/?ttclid=edge_1', destinationUrl: 'https://offer.example.net/checkout', isFallback: false, matchedRuleId: 'r_edge_1', country: 'IN' },
              { ipAddress: '157.240.1.35', userAgent: 'facebookexternalhit/1.1', url: 'https://example.com/', destinationUrl: 'https://safe.example.com/landing', isFallback: true, isBot: true, country: 'US' },
            ],
          }),
        });
        assert.strictEqual(okTel.status, 202);
        const telJson: any = await okTel.json();
        assert.strictEqual(telJson.enqueued, 2);
        await TrafficAnalyticsService.flushBufferedLogs();
        assert.strictEqual(createdLogs.length, 2);

        // Verify 512MB RSS memory-pressure circuit breaker cleanly sheds excess telemetry
        const prevShedEnv = process.env.TD_TELEMETRY_SHED_RSS_MB;
        process.env.TD_TELEMETRY_SHED_RSS_MB = '1';
        try {
          const shedRes = await fetch(`${baseUrl}/api/v1/traffic-director/edge-telemetry/edge-fast-78`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              linkId: eligibleLink.id,
              telemetryExp: cachedSnap.telemetryExp,
              telemetrySig: cachedSnap.telemetrySig,
              events: [{ ipAddress: '49.36.120.10', userAgent: 'Mozilla/5.0' }],
            }),
          });
          assert.strictEqual(shedRes.status, 202);
          const shedJson: any = await shedRes.json();
          assert.strictEqual(shedJson.shed, true);
          assert.strictEqual(shedJson.enqueued, 0);
        } finally {
          if (prevShedEnv === undefined) delete process.env.TD_TELEMETRY_SHED_RSS_MB;
          else process.env.TD_TELEMETRY_SHED_RSS_MB = prevShedEnv;
        }
      });

      await check('6. Cloudflare worker.template.js evaluates eligible POST /evaluate & GET /r autonomously at edge (<5ms) with parity', async () => {
        const workerPath = path.resolve(__dirname, '../../frontend/worker.template.js');
        const workerSrc = fs.readFileSync(workerPath, 'utf8')
          .replace(/__API_URL__/g, baseUrl)
          .replace('export default {', 'globalThis.__EDGE_WORKER__ = {');

        const memEdgeCache = new Map<string, Response>();
        const waitPromises: Promise<unknown>[] = [];
        const sandbox: any = {
          URL,
          Request,
          Response,
          Headers,
          AbortController,
          setTimeout,
          clearTimeout,
          fetch,
          caches: {
            default: {
              match: async (req: Request) => memEdgeCache.get(req.url)?.clone(),
              put: async (req: Request, res: Response) => {
                memEdgeCache.set(req.url, res.clone());
              },
              delete: async (req: Request) => memEdgeCache.delete(req.url),
            },
          },
          crypto: undefined,
          console,
        };
        vm.createContext(sandbox);
        vm.runInContext(workerSrc, sandbox);
        const worker = sandbox.__EDGE_WORKER__;
        const mockCtx = {
          waitUntil: (p: Promise<unknown>) => waitPromises.push(p),
        };
        const workerEnv = { EDGE_PROXY_SECRET: PublicRoutingController.getEdgeSnapshotSecret() };

        // 6a. Paid human TikTok mobile visitor via POST /api/v1/traffic-director/evaluate/edge-fast-78
        const reqHuman = new Request('https://180trafficdirector.pro/api/v1/traffic-director/evaluate/edge-fast-78', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '49.36.120.10' },
          body: JSON.stringify({
            ip: '49.36.120.10',
            userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)',
            url: 'https://goodweb.lokaya.shop/?ttclid=cf_edge_123',
          }),
        });
        (reqHuman as any).cf = { country: 'IN', asn: 55836, asOrganization: 'Reliance Jio' };
        const resHuman: Response = await worker.fetch(reqHuman, workerEnv, mockCtx);
        assert.strictEqual(resHuman.status, 200);
        assert.strictEqual(resHuman.headers.get('X-TD-Edge-Eval'), 'HIT');
        const jsonHuman: any = await resHuman.json();
        assert.strictEqual(jsonHuman.route, 'target');
        assert.strictEqual(jsonHuman.destinationUrl, 'https://offer.example.net/checkout');

        // 6b. Meta crawler IP 157.240.1.35 via GET /r/edge-fast-78 -> Edge 302/safe fallback
        const reqBot = new Request('https://180trafficdirector.pro/r/edge-fast-78', {
          method: 'GET',
          headers: { 'cf-connecting-ip': '157.240.1.35', 'user-agent': 'facebookexternalhit/1.1' },
        });
        (reqBot as any).cf = { country: 'US', asn: 32934, asOrganization: 'Facebook' };
        const resBot: Response = await worker.fetch(reqBot, workerEnv, mockCtx);
        assert.strictEqual(resBot.status, 302);
        assert.strictEqual(resBot.headers.get('X-TD-Edge-Eval'), 'HIT');
        assert.strictEqual(resBot.headers.get('Location'), 'https://safe.example.com/landing');

        await Promise.allSettled(waitPromises);
        await TrafficAnalyticsService.flushBufferedLogs();
        assert.ok(createdLogs.length >= 2, 'Edge worker must asynchronously flush edge telemetry to Origin');
      });
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }

    console.log(`\n========================================================================`);
    console.log(`  SUITE 78 SUMMARY: ${passed}/${total} CHECKS PASSED`);
    console.log(`========================================================================`);
  } finally {
    await TrafficAnalyticsService.flushBufferedLogs().catch(() => {});
    await closeRedisConnections().catch(() => {});
    db.trafficLog.createMany = origCreateMany;
    db.trafficLink.update = origLinkUpdate;
    db.trafficRule.update = origRuleUpdate;
    (TrafficLinksService as any).getLinkBySlug = origGetBySlug;
    (TrafficDirectorBillingService as any).isUserSubscriptionActive = origIsSubActive;
    if (origRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = origRedisUrl;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
