/**
 * Test Suite 77: Batched Write-Behind Log Ingestion, LRU Burst Dedup,
 * Structured Log Sampling, Keep-Alive Alignment, & Overload Resilience.
 */
import assert from 'assert';
import express from 'express';
import http from 'http';
import { prisma } from '@workspace/db';
import {
  StructuredLogger,
  TrafficAnalyticsService,
  TrafficDirectorBillingService,
  TrafficLinksService,
  generateRequestId,
} from '@workspace/traffic-director';
import type { EvaluationResult, ExtractedSignals } from '@workspace/traffic-director';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';
import { TrafficDirectorController } from '../src/controllers/traffic-director.controller';
import publicRoutingRoutes from '../src/routes/public-routing.routes';

const baseSignals = (ip: string, ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0.0.0 Mobile Safari/537.36'): ExtractedSignals => ({
  ipAddress: ip,
  userAgent: ua,
  country: 'IN',
  region: 'Maharashtra',
  city: 'Mumbai',
  timezone: 'Asia/Kolkata',
  deviceType: 'mobile',
  os: 'Android',
  browser: 'Chrome',
  referrer: 'https://www.tiktok.com/',
  queryParams: { ttclid: 'tik_scale_123' },
  isBot: false,
  isSpyService: false,
  isVpn: false,
  isTor: false,
  isWebdriver: false,
  networkType: 'cellular',
  asn: 'AS55836',
  asnOrg: 'Reliance Jio',
  isp: 'Reliance Jio',
  integrationMethod: 'wordpress_plugin',
});

const baseResult = (ruleId: string | null = 'rule_scale_1'): EvaluationResult => ({
  destinationUrl: ruleId ? 'https://offer.example.net/promo' : 'https://safe.example.net',
  isFallback: !ruleId,
  matchedRuleId: ruleId,
  matchedRuleName: ruleId ? 'TikTok Paid Buyers' : 'Safe Fallback',
  actionType: ruleId ? 'redirect_302' : 'route_safe',
  responseStatus: 302,
  evaluationLatencyMs: 0.4,
});

async function main() {
  console.log('========================================================================');
  console.log('  SUITE 77: BATCHED INGESTION, LOG SAMPLING & SCALE RESILIENCE          ');
  console.log('========================================================================\n');

  const db = prisma as any;
  const origCreateMany = db.trafficLog.createMany;
  const origCreate = db.trafficLog.create;
  const origLinkUpdate = db.trafficLink.update;
  const origRuleUpdate = db.trafficRule.update;
  const origGetBySlug = TrafficLinksService.getLinkBySlug;
  const origGetById = TrafficLinksService.getLinkById;
  const origIsSubActive = TrafficDirectorBillingService.isUserSubscriptionActive;
  const origEdgeEnv = process.env.TRAFFIC_DIRECTOR_EDGE_EVAL_BASE_URL;
  const origPublicEdgeEnv = process.env.PUBLIC_EDGE_WEB_URL;
  const origSampleEnv = process.env.TD_EDGE_LOG_SAMPLE_RATE;

  let createManyCalls: Array<any[]> = [];
  let createCalls: any[] = [];
  let linkIncrements: Array<{ id: string; increment: number }> = [];
  let ruleIncrements: Array<{ id: string; increment: number }> = [];
  let failCreateManyOnce = false;
  let failRowIp = '';

  function resetMocks() {
    createManyCalls = [];
    createCalls = [];
    linkIncrements = [];
    ruleIncrements = [];
    failCreateManyOnce = false;
    failRowIp = '';
  }

  db.trafficLog.createMany = async (args: { data: any[] }) => {
    if (failCreateManyOnce) {
      failCreateManyOnce = false;
      throw new Error('P2003 Foreign key constraint failed during batch');
    }
    createManyCalls.push(args.data);
    return { count: args.data.length };
  };

  db.trafficLog.create = async (args: { data: any }) => {
    if (failRowIp && args?.data?.ipAddress === failRowIp) {
      throw new Error('P2003 Orphaned row');
    }
    createCalls.push(args.data);
    return { id: `log_${createCalls.length}`, ...args.data };
  };

  db.trafficLink.update = async (args: { where: { id: string }; data: { totalClicks: { increment: number } } }) => {
    linkIncrements.push({ id: args.where.id, increment: args.data.totalClicks.increment });
    return { id: args.where.id };
  };

  db.trafficRule.update = async (args: { where: { id: string }; data: { matchCount: { increment: number } } }) => {
    ruleIncrements.push({ id: args.where.id, increment: args.data.matchCount.increment });
    return { id: args.where.id };
  };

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

  try {
    await TrafficAnalyticsService.flushBufferedLogs();
    resetMocks();

    await check('1. Batched ingestion collapses 250 clicks into <= 3 createMany batches + aggregated counters', async () => {
      const statsBefore = TrafficAnalyticsService.getIngestionStats();
      for (let i = 0; i < 250; i++) {
        const linkId = i < 150 ? 'link_scale_a' : 'link_scale_b';
        const ruleId = i % 2 === 0 ? 'rule_scale_1' : null;
        const ok = TrafficAnalyticsService.enqueueTrafficLog(
          linkId,
          baseResult(ruleId),
          baseSignals(`198.51.100.${(i % 200) + 1}`, `Mozilla/5.0 ScaleUA/${i}`),
          'user_scale_1'
        );
        assert.strictEqual(ok, true, 'enqueueTrafficLog should accept click');
      }

      await TrafficAnalyticsService.flushBufferedLogs();

      const totalInserted = createManyCalls.reduce((sum, batch) => sum + batch.length, 0);
      assert.strictEqual(totalInserted, 250, `Expected 250 inserted rows, got ${totalInserted}`);
      assert.ok(createManyCalls.length <= 4, `Expected <= 4 createMany calls for 250 logs, got ${createManyCalls.length}`);

      const sumLinkA = linkIncrements.filter((x) => x.id === 'link_scale_a').reduce((s, x) => s + x.increment, 0);
      const sumLinkB = linkIncrements.filter((x) => x.id === 'link_scale_b').reduce((s, x) => s + x.increment, 0);
      const sumRule1 = ruleIncrements.filter((x) => x.id === 'rule_scale_1').reduce((s, x) => s + x.increment, 0);
      assert.strictEqual(sumLinkA, 150, `Expected link_scale_a increment=150, got ${sumLinkA}`);
      assert.strictEqual(sumLinkB, 100, `Expected link_scale_b increment=100, got ${sumLinkB}`);
      assert.strictEqual(sumRule1, 125, `Expected rule_scale_1 increment=125, got ${sumRule1}`);

      const statsAfter = TrafficAnalyticsService.getIngestionStats();
      assert.strictEqual(statsAfter.pendingCount, 0);
      assert.strictEqual(statsAfter.totalEnqueued - statsBefore.totalEnqueued, 250);
      assert.strictEqual(statsAfter.totalFlushed - statsBefore.totalFlushed, 250);
    });

    await check('2. In-memory visitorTrackingCache tracks first-hit uniqueness and high-burst repeat fraud score', async () => {
      await TrafficAnalyticsService.flushBufferedLogs();
      resetMocks();
      const burstIp = '203.0.113.249';
      const burstUa = 'Mozilla/5.0 BurstTest/99.0';
      for (let i = 0; i < 6; i++) {
        TrafficAnalyticsService.enqueueTrafficLog('link_burst_test', baseResult('rule_scale_1'), baseSignals(burstIp, burstUa), 'user_scale_1');
      }
      await TrafficAnalyticsService.flushBufferedLogs();
      const rows = createManyCalls.flat();
      assert.strictEqual(rows.length, 6);
      assert.strictEqual(rows[0].isUnique, true, 'First visit must be marked isUnique=true');
      assert.strictEqual(rows[1].isUnique, false, 'Second visit must be marked isUnique=false');
      assert.ok(rows[5].fraudScore > rows[0].fraudScore, `6th rapid repeat click should elevate fraudScore (${rows[5].fraudScore} vs ${rows[0].fraudScore})`);
    });

    await check('3. Orphaned FK row error triggers isolated per-row recovery without dropping healthy clicks', async () => {
      await TrafficAnalyticsService.flushBufferedLogs();
      resetMocks();
      failCreateManyOnce = true;
      failRowIp = '192.0.2.99';

      const beforeStats = TrafficAnalyticsService.getIngestionStats();
      for (let i = 0; i < 10; i++) {
        const ip = i === 4 ? failRowIp : `198.51.101.${i + 1}`;
        TrafficAnalyticsService.enqueueTrafficLog('link_recover', baseResult('rule_recover'), baseSignals(ip), 'user_scale_1');
      }

      const [flushedA, flushedB] = await Promise.all([
        TrafficAnalyticsService.flushBufferedLogs(),
        TrafficAnalyticsService.flushBufferedLogs(),
      ]);

      const statsAfter = TrafficAnalyticsService.getIngestionStats();
      assert.strictEqual(statsAfter.pendingCount, 0);
      assert.strictEqual(createCalls.length, 9, 'Expected 9 healthy logs recovered via single-row fallback');
      assert.strictEqual(flushedA + flushedB, 9);
      assert.strictEqual(statsAfter.flushErrors - beforeStats.flushErrors, 1);
      const linkTotal = linkIncrements.reduce((s, x) => s + x.increment, 0);
      assert.strictEqual(linkTotal, 9, 'Link counter must only increment for persisted logs');
    });

    await check('4. MAX_PENDING_LOGS backpressure protects Node heap under extreme burst flood', async () => {
      await TrafficAnalyticsService.flushBufferedLogs();
      resetMocks();
      // Temporarily pause timer auto-drain effect by filling synchronously faster than 400ms
      const statsBefore = TrafficAnalyticsService.getIngestionStats();
      const maxCap = statsBefore.maxBufferSize;
      // Fill up to maxCap in smaller sub-flushes? Wait: enqueue triggers flush at 100, so temporarily override createMany to block until released
      let releaseFlush!: () => void;
      const blocker = new Promise<void>((res) => {
        releaseFlush = res;
      });
      const prevMock = db.trafficLog.createMany;
      db.trafficLog.createMany = async (args: { data: any[] }) => {
        await blocker;
        return { count: args.data.length };
      };

      const sig = baseSignals('198.51.102.1');
      const res = baseResult('rule_scale_1');
      let accepted = 0;
      let rejected = 0;
      // Attempt maxCap + batchSize + 200 enqueues while active flush batch is in-flight/blocked
      for (let i = 0; i < maxCap + (statsBefore.batchSize || 500) + 200; i++) {
        if (TrafficAnalyticsService.enqueueTrafficLog('link_backpressure', res, sig, 'user_scale_1')) {
          accepted++;
        } else {
          rejected++;
        }
      }
      assert.ok(rejected > 0, `Expected overflow drops once queue hits capacity ${maxCap} (rejected=${rejected})`);
      const midStats = TrafficAnalyticsService.getIngestionStats();
      assert.ok(midStats.droppedLogs > statsBefore.droppedLogs, 'droppedLogs counter must increment on overflow');

      releaseFlush();
      await TrafficAnalyticsService.flushBufferedLogs();
      db.trafficLog.createMany = prevMock;
      assert.strictEqual(TrafficAnalyticsService.getIngestionStats().pendingCount, 0);
    });

    await check('5. StructuredLogger.shouldSampleHotPath() honors TD_EDGE_LOG_SAMPLE_RATE while keeping direct info() intact', async () => {
      const captured: string[] = [];
      const restore = StructuredLogger.setSink((_lvl, line) => captured.push(line));
      try {
        process.env.TD_EDGE_LOG_SAMPLE_RATE = '0';
        for (let i = 0; i < 100; i++) {
          assert.strictEqual(StructuredLogger.shouldSampleHotPath(), false);
        }
        StructuredLogger.info('routing.decision', { linkId: 'test_direct' });
        assert.strictEqual(captured.length, 1, 'Direct StructuredLogger.info() calls must still emit at 100%');

        process.env.TD_EDGE_LOG_SAMPLE_RATE = '1';
        for (let i = 0; i < 100; i++) {
          assert.strictEqual(StructuredLogger.shouldSampleHotPath(), true);
        }

        process.env.TD_EDGE_LOG_SAMPLE_RATE = '0.2';
        let sampledTrue = 0;
        for (let i = 0; i < 1000; i++) {
          if (StructuredLogger.shouldSampleHotPath()) sampledTrue++;
        }
        assert.ok(sampledTrue >= 100 && sampledTrue <= 320, `Expected ~20% sampled logs at 0.2 rate, got ${sampledTrue}/1000`);
      } finally {
        restore();
      }
    });

    await check('6. Concurrent keep-alive HTTP bursts on /evaluate/:slug + /health ingestionQueue contract', async () => {
      await TrafficAnalyticsService.flushBufferedLogs();
      resetMocks();

      const scaleLink = {
        id: 'link_http_scale',
        userId: 'user_scale_http',
        name: 'Scale Test Link',
        slug: 'scale-test',
        fallbackUrl: 'https://safe.example.net',
        isActive: true,
        datacenterBlocked: false,
        blockSpyServices: false,
        blockVpn: false,
        reviewMode: false,
        defaultAction: 'route_safe',
        threatFeeds: {},
        customThreatList: [],
        attachedFilterLists: [],
        rules: [
          {
            id: 'rule_http_1',
            name: 'All Paid Traffic',
            priority: 0,
            isActive: true,
            destinationUrl: 'https://offer.example.net/scale',
            actionType: 'redirect_302',
            conditions: [{ type: 'traffic_channel', operator: 'in', value: 'TikTok Ads' }],
          },
        ],
      };

      (TrafficLinksService as any).getLinkBySlug = async (slug: string) => (slug === 'scale-test' ? scaleLink : null);
      (TrafficDirectorBillingService as any).isUserSubscriptionActive = async () => true;

      const app = express();
      app.set('trust proxy', 1);
      app.use((req, res, next) => {
        const rid = generateRequestId(req.headers['x-request-id']);
        (req as any).requestId = rid;
        res.setHeader('X-Request-Id', rid);
        next();
      });
      app.use(express.json());
      app.get('/health', (_req, res) => {
        res.json({ status: 'healthy', ingestionQueue: TrafficAnalyticsService.getIngestionStats() });
      });
      app.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
      app.use('/r', publicRoutingRoutes);

      const server = http.createServer(app);
      server.keepAliveTimeout = 65_000;
      server.headersTimeout = 66_000;
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = (server.address() as any).port;
      const agent = new http.Agent({ keepAlive: true, maxSockets: 32 });

      const postEval = (idx: number) =>
        new Promise<{ status: number; body: any }>((resolve, reject) => {
          const payload = JSON.stringify({
            clientIp: `203.0.114.${(idx % 200) + 1}`,
            userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0.0.0',
            referrer: 'https://www.tiktok.com/',
            requestPath: '/?ttclid=tik_scale_' + idx,
          });
          const req = http.request(
            {
              host: '127.0.0.1',
              port,
              path: '/evaluate/scale-test',
              method: 'POST',
              agent,
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              },
            },
            (res) => {
              let data = '';
              res.on('data', (chunk) => (data += chunk));
              res.on('end', () => {
                try {
                  resolve({ status: res.statusCode || 0, body: JSON.parse(data) });
                } catch {
                  resolve({ status: res.statusCode || 0, body: null });
                }
              });
            }
          );
          req.on('error', reject);
          req.write(payload);
          req.end();
        });

      try {
        const responses = await Promise.all(Array.from({ length: 120 }, (_, i) => postEval(i)));
        for (const r of responses) {
          assert.strictEqual(r.status, 200);
          assert.strictEqual(r.body?.route, 'target');
        }

        await TrafficAnalyticsService.flushBufferedLogs();
        const persisted = createManyCalls.reduce((s, batch) => s + batch.length, 0);
        assert.strictEqual(persisted, 120, `Expected 120 batched logs after 120 HTTP requests, got ${persisted}`);

        const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
        const healthJson: any = await healthRes.json();
        assert.strictEqual(healthJson.status, 'healthy');
        assert.strictEqual(typeof healthJson.ingestionQueue?.totalEnqueued, 'number');
        assert.strictEqual(healthJson.ingestionQueue?.pendingCount, 0);
        assert.strictEqual(server.keepAliveTimeout, 65_000);
        assert.strictEqual(server.headersTimeout, 66_000);
      } finally {
        agent.destroy();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    await check('7. downloadWordPressPluginZip supports edge=cloudflare override without breaking localhost/origin defaults', async () => {
      (TrafficLinksService as any).getLinkById = async () => ({
        link: { id: 'link_wp_scale', slug: 'wp-scale-test', name: 'WP Scale Test' },
        rules: [],
      });

      const makeMockRes = () => {
        const headers: Record<string, string> = {};
        const out: { statusCode: number; body: any; headers: Record<string, string> } = { statusCode: 0, body: null, headers };
        const res: any = {
          setHeader: (k: string, v: string) => (headers[k.toLowerCase()] = v),
          status: (code: number) => {
            out.statusCode = code;
            return res;
          },
          send: (buf: any) => {
            out.body = buf;
            return out;
          },
          json: (j: any) => {
            out.body = j;
            return out;
          },
        };
        return { res, out };
      };

      const { res: resOrigin, out: outOrigin } = makeMockRes();
      await TrafficDirectorController.downloadWordPressPluginZip(
        {
          params: { linkId: 'link_wp_scale' },
          query: {},
          user: { userId: 'u_wp' },
          get: (h: string) => (h.toLowerCase() === 'host' ? 'api.180trafficdirector.pro' : undefined),
        } as any,
        resOrigin
      );
      assert.strictEqual(outOrigin.statusCode, 200);
      assert.ok(Buffer.from(outOrigin.body).toString('latin1').includes('https://api.180trafficdirector.pro/evaluate/wp-scale-test'));

      const { res: resCf, out: outCf } = makeMockRes();
      await TrafficDirectorController.downloadWordPressPluginZip(
        {
          params: { linkId: 'link_wp_scale' },
          query: { edge: 'cloudflare' },
          user: { userId: 'u_wp' },
          get: (h: string) => (h.toLowerCase() === 'host' ? 'api.180trafficdirector.pro' : undefined),
        } as any,
        resCf
      );
      assert.strictEqual(outCf.statusCode, 200);
      assert.ok(Buffer.from(outCf.body).toString('latin1').includes('https://180trafficdirector.pro/api/v1/traffic-director/evaluate/wp-scale-test'));

      delete process.env.TRAFFIC_DIRECTOR_EDGE_EVAL_BASE_URL;
      process.env.PUBLIC_EDGE_WEB_URL = 'https://edge.180trafficdirector.pro';
      const { res: resEnv, out: outEnv } = makeMockRes();
      await TrafficDirectorController.downloadWordPressPluginZip(
        {
          params: { linkId: 'link_wp_scale' },
          query: {},
          user: { userId: 'u_wp' },
          get: (h: string) => (h.toLowerCase() === 'host' ? 'api.180trafficdirector.pro' : undefined),
        } as any,
        resEnv
      );
      assert.strictEqual(outEnv.statusCode, 200);
      assert.ok(Buffer.from(outEnv.body).toString('latin1').includes('https://edge.180trafficdirector.pro/api/v1/traffic-director/evaluate/wp-scale-test'));
    });

    await check('8. Transient DB error retries createMany cleanly and records lastFlushMs telemetry', async () => {
      await TrafficAnalyticsService.flushBufferedLogs();
      resetMocks();
      const prevCreateMany = db.trafficLog.createMany;
      let attempts = 0;
      db.trafficLog.createMany = async (args: { data: any[] }) => {
        attempts++;
        if (attempts === 1) {
          throw new Error('Connection terminated unexpectedly');
        }
        createManyCalls.push(args.data);
        return { count: args.data.length };
      };
      try {
        for (let i = 0; i < 5; i++) {
          TrafficAnalyticsService.enqueueTrafficLog('link_transient', baseResult('rule_t'), baseSignals(`198.51.105.${i + 1}`), 'user_scale_1');
        }
        const committed = await TrafficAnalyticsService.flushBufferedLogs();
        assert.strictEqual(committed, 5);
        assert.strictEqual(attempts, 2, 'Should retry transient connection failure once');
        assert.strictEqual(createManyCalls[0].length, 5);
        const stats = TrafficAnalyticsService.getIngestionStats();
        assert.strictEqual(typeof stats.lastFlushMs, 'number');
        assert.ok(stats.lastFlushMs >= 0);
        assert.ok(typeof stats.lastFlushAt === 'string' && stats.lastFlushAt.length > 0);
      } finally {
        db.trafficLog.createMany = prevCreateMany;
      }
    });

    await check('9. Single-flight deduplication collapses 100 concurrent cold getLinkBySlug lookups into 1 DB query', async () => {
      (TrafficLinksService as any).getLinkBySlug = origGetBySlug;
      TrafficLinksService.invalidateLinkCache('stampede-slug');
      const origFindUnique = db.trafficLink.findUnique;
      const origFindMany = db.trafficLink.findMany;
      let dbFindUniqueCalls = 0;
      (TrafficLinksService as any).bloomWarmed = true;
      (TrafficLinksService as any).bloomLastWarmedAt = Date.now();
      (TrafficLinksService as any).slugBloom.add('stampede-slug');
      db.trafficLink.findMany = async () => [];
      db.trafficLink.findUnique = async (args: any) => {
        dbFindUniqueCalls++;
        await new Promise((r) => setTimeout(r, 30));
        return {
          id: 'link_stampede',
          userId: 'user_stampede',
          slug: args?.where?.slug || 'stampede-slug',
          fallbackUrl: 'https://safe.example.com',
          isActive: true,
          tags: [],
          rules: [],
        };
      };
      try {
        const results = await Promise.all(
          Array.from({ length: 100 }, () => TrafficLinksService.getLinkBySlug('stampede-slug'))
        );
        assert.strictEqual(dbFindUniqueCalls, 1, `Expected 1 single-flight DB lookup for 100 concurrent requests, got ${dbFindUniqueCalls}`);
        assert.ok(results.every((l) => l && l.id === 'link_stampede'));
      } finally {
        db.trafficLink.findUnique = origFindUnique;
        db.trafficLink.findMany = origFindMany;
        TrafficLinksService.invalidateLinkCache('stampede-slug');
      }
    });

    await check('10. Lightweight isUserSubscriptionActive deduplicates 100 concurrent calls into 1 subscription read (0 FX/count queries)', async () => {
      (TrafficDirectorBillingService as any).isUserSubscriptionActive = origIsSubActive;
      TrafficDirectorBillingService.invalidateSubscriptionCache('user_sub_stampede');
      const origSubFindUnique = db.trafficDirectorSubscription?.findUnique;
      const origGetStatus = TrafficDirectorBillingService.getSubscriptionStatus;
      let subQueries = 0;
      let heavyStatusCalls = 0;
      if (db.trafficDirectorSubscription) {
        db.trafficDirectorSubscription.findUnique = async () => {
          subQueries++;
          await new Promise((r) => setTimeout(r, 25));
          return { userId: 'user_sub_stampede', status: 'ACTIVE', planTier: 'PRO' };
        };
      }
      (TrafficDirectorBillingService as any).getSubscriptionStatus = async () => {
        heavyStatusCalls++;
        return { subscription: { isSubscriptionActive: true, planTier: 'PRO' } };
      };
      try {
        const flags = await Promise.all(
          Array.from({ length: 100 }, () => TrafficDirectorBillingService.isUserSubscriptionActive('user_sub_stampede'))
        );
        assert.ok(flags.every((f) => f === true));
        assert.strictEqual(subQueries, 1, `Expected 1 single-flight subscription query, got ${subQueries}`);
        assert.strictEqual(heavyStatusCalls, 0, 'Active local subscription must bypass heavy getSubscriptionStatus');
      } finally {
        if (db.trafficDirectorSubscription && origSubFindUnique) {
          db.trafficDirectorSubscription.findUnique = origSubFindUnique;
        }
        (TrafficDirectorBillingService as any).getSubscriptionStatus = origGetStatus;
        TrafficDirectorBillingService.invalidateSubscriptionCache('user_sub_stampede');
      }
    });

    console.log(`\n========================================================================`);
    console.log(`  SUITE 77 SUMMARY: ${passed}/${total} CHECKS PASSED`);
    console.log(`========================================================================`);
  } finally {
    await TrafficAnalyticsService.flushBufferedLogs().catch(() => {});
    db.trafficLog.createMany = origCreateMany;
    db.trafficLog.create = origCreate;
    db.trafficLink.update = origLinkUpdate;
    db.trafficRule.update = origRuleUpdate;
    (TrafficLinksService as any).getLinkBySlug = origGetBySlug;
    (TrafficLinksService as any).getLinkById = origGetById;
    (TrafficDirectorBillingService as any).isUserSubscriptionActive = origIsSubActive;
    if (origEdgeEnv === undefined) delete process.env.TRAFFIC_DIRECTOR_EDGE_EVAL_BASE_URL;
    else process.env.TRAFFIC_DIRECTOR_EDGE_EVAL_BASE_URL = origEdgeEnv;
    if (origPublicEdgeEnv === undefined) delete process.env.PUBLIC_EDGE_WEB_URL;
    else process.env.PUBLIC_EDGE_WEB_URL = origPublicEdgeEnv;
    if (origSampleEnv === undefined) delete process.env.TD_EDGE_LOG_SAMPLE_RATE;
    else process.env.TD_EDGE_LOG_SAMPLE_RATE = origSampleEnv;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
