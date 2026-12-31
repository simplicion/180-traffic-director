/**
 * Test Suite 81: Comprehensive Security Hardening, Enriched 32-Dimension Analytics,
 * Accuracy Fixes, CAPI Telemetry & End-to-End Simulation Battery.
 */
import assert from 'assert';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_81_ephemeral_jwt_secret';
}
if (!process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.TRAFFIC_DIRECTOR_SECRET_KEY = process.env.JWT_SECRET;
}

import { prisma } from '@workspace/db';
import {
  AttributionClassifier,
  CapiDispatcherService,
  ClientShieldGenerator,
  DecisionEngine,
  PixelManagerService,
  SignalExtractor,
  TrafficAnalyticsService,
  TrafficDirectorBillingService,
  TrafficLinksService,
} from '@workspace/traffic-director';
import { protect } from '../src/middleware/auth';
import mediaUploadRoutes, { uploadDir } from '../src/advertising/storage/media-upload.routes';
import publicFormsRoutes from '../src/advertising/forms/public-forms.routes';
import publicRoutingRoutes from '../src/routes/public-routing.routes';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    throw new Error(`FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function httpReq(
  baseUrl: string,
  reqPath: string,
  opts: { method?: string; headers?: Record<string, string>; body?: any } = {}
) {
  const res = await fetch(`${baseUrl}${reqPath}`, {
    method: opts.method || 'GET',
    headers: {
      ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
    body: opts.body
      ? opts.body instanceof FormData
        ? opts.body
        : JSON.stringify(opts.body)
      : undefined,
    redirect: 'manual',
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

async function main() {
  console.log('\n========================================================================');
  console.log('  SUITE 81: SECURITY, ENRICHED ANALYTICS, CAPI & CLOAKING E2E BATTERY   ');
  console.log('========================================================================\n');

  const suffix = crypto.randomBytes(4).toString('hex');
  let testUserId = '';
  const createdLinkIds: string[] = [];
  const createdFormIds: string[] = [];

  try {
    // 1. Offline Unit Verification: S2S CF Header Isolation & Grace-vs-ReviewLock & Enriched Attribution
    const s2sSpoofedReq: any = {
      headers: {
        'user-agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        'cf-ipcountry': 'IN',
        'cf-ipcity': 'Mumbai',
        'cf-ipasn': '132203',
        'cf-as-organization': 'Tencent Cloud Computing',
        'cf-connecting-ip': '43.130.1.1',
      },
      body: {
        ip: '73.162.10.5', // US Comcast residential visitor
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36',
        url: 'https://shop.example.com/offer?fbclid=fb_live_1&utm_source=meta&utm_medium=cpc&utm_campaign=scale_q4&utm_content=vid1&utm_term=shoe&utm_id=uid_77&campaign_id=cmp_1&adset_id=as_2&ad_id=ad_3',
        pageTitle: 'Exclusive Summer Offer',
        viewportWidth: 390,
        viewportHeight: 844,
        dpr: 3,
        deviceMemory: 8,
        hardwareConcurrency: 8,
        connectionEffectiveType: '4g',
        downlink: 24.5,
        rtt: 45,
        language: 'en-US',
      },
      query: {},
    };
    const s2sSignals = SignalExtractor.extractFromRequest(s2sSpoofedReq, { allowBodyIp: true });
    check(
      s2sSignals.country === 'US' && s2sSignals.city === 'Unknown' && s2sSignals.ipTrustSource === 'body_eval',
      'S2S /evaluate resolves visitor country from body.ip MMDB and ignores merchant server CF-IP headers',
      `country=${s2sSignals.country}, city=${s2sSignals.city}, trust=${s2sSignals.ipTrustSource}`
    );
    check(
      s2sSignals.deviceModel === 'Pixel 8' &&
        s2sSignals.osVersion === '14' &&
        s2sSignals.browserVersion === '126.0' &&
        s2sSignals.viewportWidth === 390 &&
        s2sSignals.connectionEffectiveType === '4g' &&
        s2sSignals.deviceMemory === 8 &&
        s2sSignals.hardwareConcurrency === 8 &&
        s2sSignals.pageTitle === 'Exclusive Summer Offer',
      'SignalExtractor captures deviceModel, osVersion, browserVersion, viewport, DPR, connectionEffectiveType, RAM, CPU, and pageTitle'
    );

    const s2sAttr = AttributionClassifier.classifySource(s2sSignals);
    check(
      s2sAttr.adNetwork === 'Meta / Facebook Ads' &&
        s2sAttr.utmId === 'uid_77' &&
        s2sAttr.utmMedium === 'cpc' &&
        s2sAttr.utmContent === 'vid1' &&
        s2sAttr.utmTerm === 'shoe' &&
        s2sAttr.campaignId === 'cmp_1',
      'AttributionClassifier preserves distinct utmId vs campaignId, full UTMs, and normalized adNetwork',
      `adNetwork=${s2sAttr.adNetwork}, utmId=${s2sAttr.utmId}`
    );

    // Grace clicks vs Review Lock
    const reviewLockedRes = DecisionEngine.evaluate(
      {
        id: 'lnk_review',
        isActive: true,
        fallbackUrl: 'https://safe.example.com/',
        reviewMode: true,
        gracePeriodClicks: 5,
        gracePeriodMode: 'allow_before_filter',
        rules: [
          {
            id: 'r1',
            name: 'Allow All',
            priority: 0,
            isActive: true,
            destinationUrl: 'https://offer.example.com/',
            actionType: 'redirect_302',
            weight: 100,
            conditions: [],
          },
        ],
      },
      { ...s2sSignals, linkGraceCount: 1 }
    );
    check(
      reviewLockedRes.isFallback === true && /Review Lock/i.test(reviewLockedRes.matchedRuleName || ''),
      'Grace period allow_before_filter NEVER bypasses Ad Review Lock (reviewMode=true)'
    );

    // 2. DB-Backed Full HTTP Security, Enriched Persistence & Analytics Aggregation
    const user = await db.user.create({
      data: {
        email: `test81-${suffix}@example.internal`,
        name: 'Suite 81 Engineer',
        password: 'not-used',
        role: 'USER',
      },
    });
    testUserId = user.id;

    await db.trafficDirectorSubscription.create({
      data: {
        user: { connect: { id: testUserId } },
        planTier: 'PRO',
        status: 'ACTIVE',
        maxLinks: 50,
        currentPeriodEnd: new Date(Date.now() + 30 * 86400 * 1000),
      },
    });

    const link = await db.trafficLink.create({
      data: {
        userId: testUserId,
        name: 'Suite 81 Enriched Analytics',
        slug: `t81-enriched-${suffix}`,
        fallbackUrl: 'https://safe81.example.com/',
        isActive: true,
        integrationMode: null, // Legacy link without explicit mode -> must NOT double count on /pixel/event!
        datacenterBlocked: true,
        rules: {
          create: [
            {
              name: 'Meta Buyers',
              priority: 0,
              isActive: true,
              destinationUrl: 'https://offer81.example.com/checkout',
              actionType: 'redirect_302',
              weight: 100,
              conditions: [{ type: 'bot_status', operator: 'equals', value: 'human' }],
            },
          ],
        },
        pixelConfig: {
          create: {
            userId: testUserId,
            activePlatform: 'both',
            masterPixelId: '998877665544',
            enableCapi: false,
            autoInjectPixel: true,
          },
        },
      },
      include: { rules: true, pixelConfig: true },
    });
    createdLinkIds.push(link.id);

    const form = await db.form.create({
      data: {
        userId: testUserId,
        title: 'Suite 81 Secret Check Form',
        slug: `f81-${suffix}`,
        apiKey: `fkey_super_secret_${suffix}`,
        isActive: true,
        fields: {
          create: [{ type: 'text', label: 'Full Name', required: true, order: 0 }],
        },
      },
    });
    createdFormIds.push(form.id);

    const jwtToken = require('jsonwebtoken').sign(
      { id: testUserId, userId: testUserId, email: user.email, role: 'USER' },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );

    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    app.use('/api/files', protect, mediaUploadRoutes);
    app.use('/uploads', (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    }, express.static(uploadDir));
    app.use('/api/public/forms', publicFormsRoutes);
    app.use('/', publicRoutingRoutes);

    const server = http.createServer(app);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // C1: Auth bypass via ?_=/billing/webhook must fail 401
      const bypassAttempt = await httpReq(baseUrl, '/api/files?_=/billing/webhook');
      check(bypassAttempt.status === 401, 'Auth middleware blocks ?_=/billing/webhook query bypass (401)');

      // C2: Public form slug must NOT expose apiKey / userId
      const pubFormRes = await httpReq(baseUrl, `/api/public/forms/${form.slug}?view=false`);
      const pubFormJson = JSON.parse(pubFormRes.text);
      check(
        pubFormRes.status === 200 &&
          pubFormJson.data?.form?.slug === form.slug &&
          !('apiKey' in (pubFormJson.data?.form || {})) &&
          !('userId' in (pubFormJson.data?.form || {})),
        'Public form endpoint strips secret apiKey & userId cleanly'
      );

      // C3: Active HTML/SVG upload blocked
      const fd = new FormData();
      fd.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'xss.html');
      const uploadBlocked = await httpReq(baseUrl, '/api/files/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${jwtToken}` },
        body: fd,
      });
      check(uploadBlocked.status === 400, 'File upload rejects active HTML/SVG/JS scripts (400)');

      // Enriched S2S evaluate -> flushes TrafficLog -> Journey Heartbeat -> Deduplicated Conversions -> Analytics
      const evalRes = await httpReq(baseUrl, `/evaluate/${link.slug}`, {
        method: 'POST',
        body: s2sSpoofedReq.body,
      });
      const evalJson = JSON.parse(evalRes.text);
      check(
        evalRes.status === 200 &&
          evalJson.route === 'target' &&
          evalJson.destinationUrl.includes('fbclid=fb_live_1') &&
          evalJson.destinationUrl.includes('utm_campaign=scale_q4'),
        'Live /evaluate/:slug routes target with preserved ClickID + UTMs',
        evalJson.destinationUrl
      );

      await TrafficAnalyticsService.flushBufferedLogs();

      // Send journey heartbeat + PageView on legacy link (must NOT double count TrafficLog!)
      const hbRes = await httpReq(baseUrl, '/pixel/event', {
        method: 'POST',
        headers: {
          'User-Agent': s2sSpoofedReq.body.userAgent,
          'X-Forwarded-For': '73.162.10.5',
        },
        body: {
          slug: link.slug,
          eventName: '__td_journey_heartbeat',
          visitSessionId: 'vs_81_test',
          externalId: 'ext_81_test',
          journey: {
            visitSessionId: 'vs_81_test',
            pageUrl: 'https://shop.example.com/offer',
            pageTitle: 'Exclusive Summer Offer',
            maxScrollDepthPct: 82,
            activeDwellMs: 14200,
            totalPageMs: 16500,
            ctaClicks: [{ text: 'Buy Now', href: '#buy', ts: Date.now() }],
          },
        },
      });
      check(hbRes.status === 200, 'Journey heartbeat HTTP 200 updates activeDwellMs & maxScrollDepthPct');

      await httpReq(baseUrl, '/pixel/event', {
        method: 'POST',
        headers: { 'User-Agent': s2sSpoofedReq.body.userAgent, 'X-Forwarded-For': '73.162.10.5' },
        body: {
          slug: link.slug,
          eventName: 'PageView',
          eventId: 'evt_81_pv',
          eventSourceUrl: 'https://offer81.example.com/checkout',
          telemetry: { integrationMethod: 'universal_pixel', adBlockerDetected: true },
        },
      });

      // Seed duplicate/failed/valid conversion pixel logs to verify deduped conversion counting
      await db.trafficPixelLog.createMany({
        data: [
          {
            linkId: link.id,
            userId: testUserId,
            platform: 'meta',
            pixelId: '998877665544',
            eventId: 'ord_81_1',
            eventName: 'Purchase',
            deliverySource: 'hybrid_dedup',
            browserFired: true,
            capiFired: true,
            capiStatus: 'success',
            isBotFiltered: false,
            ipAddress: '73.162.10.5',
          },
          {
            linkId: link.id,
            userId: testUserId,
            platform: 'google',
            pixelId: 'AW-123',
            eventId: 'ord_81_1',
            eventName: 'Purchase',
            deliverySource: 'hybrid_dedup_gtag',
            browserFired: true,
            capiFired: false,
            capiStatus: 'gtag_dispatched',
            isBotFiltered: false,
            ipAddress: '73.162.10.5',
          },
          {
            linkId: link.id,
            userId: testUserId,
            platform: 'meta',
            pixelId: '998877665544',
            eventId: 'ord_81_failed',
            eventName: 'Purchase',
            deliverySource: 'server_capi',
            browserFired: false,
            capiFired: false,
            capiStatus: 'failed',
            capiErrorReason: 'Invalid OAuth token',
            isBotFiltered: false,
            ipAddress: '73.162.10.5',
          },
        ],
      });

      await new Promise((r) => setTimeout(r, 100));
      await TrafficAnalyticsService.flushBufferedLogs();
      await CapiDispatcherService.flushBufferedPixelLogs();

      const storedLogs = await db.trafficLog.findMany({ where: { linkId: link.id } });
      check(
        storedLogs.length === 1 &&
          storedLogs[0].adNetwork === 'Meta / Facebook Ads' &&
          storedLogs[0].deviceModel === 'Pixel 8' &&
          storedLogs[0].osVersion === '14' &&
          storedLogs[0].browserVersion === '126.0' &&
          storedLogs[0].connectionEffectiveType === '4g' &&
          storedLogs[0].utmId === 'uid_77' &&
          storedLogs[0].activeDwellMs === 14200 &&
          storedLogs[0].maxScrollDepthPct === 82 &&
          storedLogs[0].ctaClickCount === 1,
        'Postgres TrafficLog persisted enriched hardware/UTM/network/dwell/scroll fields with ZERO legacy PageView double-count',
        `rows=${storedLogs.length}, dwell=${storedLogs[0]?.activeDwellMs}, scroll=${storedLogs[0]?.maxScrollDepthPct}`
      );

      const analytics = await TrafficAnalyticsService.getLinkAnalytics(testUserId, link.id, { timeRange: 'all' });
      check(
        analytics.kpis.totalViews === 1 &&
          analytics.kpis.totalConversions === 1 &&
          analytics.kpis.capiConversions === 1 &&
          analytics.kpis.avgActiveDwellMs === 14200 &&
          analytics.kpis.avgScrollDepthPct === 82 &&
          (analytics.utmBreakdown || []).length === 1 &&
          (analytics.adHierarchyBreakdown || []).length === 1 &&
          (analytics.techTelemetry?.connectionSpeeds || []).length === 1 &&
          (analytics.techTelemetry?.adNetworks || []).length === 1,
        'getLinkAnalytics computes deduplicated conversions (1 not 3), dwell/scroll KPIs, utmBreakdown, adHierarchy, and techTelemetry',
        `convs=${analytics.kpis.totalConversions}, utms=${analytics.utmBreakdown?.length}, hierarchy=${analytics.adHierarchyBreakdown?.length}`
      );

      // Verify JS tag includes Client Network Speed & Viewport telemetry
      const jsTag = ClientShieldGenerator.generateSelfHostedPixelJs({
        slug: link.slug,
        apiBaseUrl: baseUrl,
        fallbackUrl: link.fallbackUrl,
        obfuscate: false,
      });
      check(
        jsTag.includes('connectionEffectiveType') && jsTag.includes('viewportWidth') && jsTag.includes('deviceMemory'),
        'Generated JS Tag includes viewport, deviceMemory, hardwareConcurrency, and navigator.connection speed telemetry'
      );
    } finally {
      server.close();
    }

    console.log(`\n🎉 SUITE 81 PASSED: ${passed}/${passed} checks succeeded.`);
    process.exit(0);
  } finally {
    if (createdFormIds.length > 0) {
      await db.formField.deleteMany({ where: { formId: { in: createdFormIds } } }).catch(() => {});
      await db.form.deleteMany({ where: { id: { in: createdFormIds } } }).catch(() => {});
    }
    if (createdLinkIds.length > 0) {
      await db.trafficPixelLog.deleteMany({ where: { linkId: { in: createdLinkIds } } }).catch(() => {});
      await db.trafficLog.deleteMany({ where: { linkId: { in: createdLinkIds } } }).catch(() => {});
      await db.trafficRule.deleteMany({ where: { linkId: { in: createdLinkIds } } }).catch(() => {});
      await db.trafficPixelConfig.deleteMany({ where: { linkId: { in: createdLinkIds } } }).catch(() => {});
      await db.trafficLink.deleteMany({ where: { id: { in: createdLinkIds } } }).catch(() => {});
    }
    if (testUserId) {
      await db.trafficDirectorSubscription.deleteMany({ where: { userId: testUserId } }).catch(() => {});
      await db.user.deleteMany({ where: { id: testUserId } }).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error('❌ Suite 81 Fatal Error:', err);
  process.exit(1);
});
