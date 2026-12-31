/**
 * Test Suite 79: Mode-Guided Project Architecture, Starter Rules, Pixel-Only Mode,
 * and Target-Only Auto-Pixel Injection Verification.
 */
import assert from 'assert';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { execFile, execFileSync } from 'child_process';
import { promisify } from 'util';
const execFileAsync = promisify(execFile);
import zlib from 'zlib';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET && !process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.JWT_SECRET = 'test_79_ephemeral_jwt_secret';
}
if (!process.env.TRAFFIC_DIRECTOR_SECRET_KEY) {
  process.env.TRAFFIC_DIRECTOR_SECRET_KEY = process.env.JWT_SECRET;
}

import { prisma } from '@workspace/db';
import {
  CapiDispatcherService,
  ClientShieldGenerator,
  PixelManagerService,
  TrafficAnalyticsService,
  TrafficDirectorBillingService,
  TrafficLinksService,
  WordPressPluginBuilderService,
} from '@workspace/traffic-director';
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

function extractZipTextEntry(zipBuf: Buffer, endsWithName: string): string {
  // Scan local file headers (PK\x03\x04) in standard PKZIP archive
  let offset = 0;
  while (offset + 30 <= zipBuf.length) {
    if (zipBuf.readUInt32LE(offset) !== 0x04034b50) break;
    const compressionMethod = zipBuf.readUInt16LE(offset + 8);
    const compressedSize = zipBuf.readUInt32LE(offset + 18);
    const fileNameLen = zipBuf.readUInt16LE(offset + 26);
    const extraLen = zipBuf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + fileNameLen + extraLen;
    const entryName = zipBuf.toString('utf8', nameStart, nameStart + fileNameLen);
    const compressedData = zipBuf.subarray(dataStart, dataStart + compressedSize);
    if (entryName.endsWith(endsWithName)) {
      if (compressionMethod === 0) return compressedData.toString('utf8');
      if (compressionMethod === 8) return zlib.inflateRawSync(compressedData).toString('utf8');
    }
    offset = dataStart + compressedSize;
  }
  throw new Error(`Entry ending with "${endsWithName}" not found in ZIP archive`);
}

async function httpRequest(
  baseUrl: string,
  reqPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: any;
  } = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  const urlObj = new URL(reqPath, baseUrl);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  return new Promise((resolve, reject) => {
    const req = http.request(
      urlObj,
      {
        method: options.method || 'GET',
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(options.headers || {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  console.log('\n========================================================================');
  console.log('  SUITE 79: MODE-GUIDED ARCHITECTURE, STARTER RULES & AUTO-PIXEL E2E     ');
  console.log('========================================================================\n');

  const suffix = crypto.randomBytes(4).toString('hex');
  const testEmail = `test79-${suffix}@example.internal`;
  let testUserId = '';
  const createdLinkIds: string[] = [];

  try {
    // Clean up any stale failed test79 rows before starting
    await db.user.deleteMany({ where: { email: { startsWith: 'test79-' } } }).catch(() => {});

    // ─── PART 1: Database CRUD for integrationMode, starterRulePreset, pixel_only, autoInjectPixel ───
    const user = await db.user.create({
      data: {
        email: testEmail,
        name: 'Suite 79 QA User',
        password: 'hashed-not-used-for-login',
        role: 'USER',
      },
    });
    testUserId = user.id;

    // Seed active TD subscription so service-level gates are clear
    await db.trafficDirectorSubscription.create({
      data: {
        user: { connect: { id: testUserId } },
        planTier: 'PRO',
        status: 'ACTIVE',
        maxLinks: 50,
        currentPeriodEnd: new Date(Date.now() + 30 * 86400 * 1000),
      },
    });

    // 1A. WordPress Plugin mode + TikTok starter rule + optional fallbackUrl
    const { link: wpLink } = await TrafficLinksService.createLink(testUserId, {
      name: 'WP Starter Test',
      slug: `t79-wp-${suffix}`,
      integrationMode: 'wordpress_plugin',
      shieldMode: 'server',
      starterRulePreset: 'tiktok_mobile',
      targetUrl: 'https://offer.example.com/wp-promo',
      targetActionType: 'proxy_target_offer',
      targetSourceMode: 'url',
    });
    createdLinkIds.push(wpLink.id);
    check(wpLink.integrationMode === 'wordpress_plugin', 'WP link persists integrationMode', `got=${wpLink.integrationMode}`);
    check(wpLink.fallbackUrl === 'https://safe-page.internal', 'WP link sets safe internal placeholder when fallbackUrl omitted', `got=${wpLink.fallbackUrl}`);

    const wpRules = await db.trafficRule.findMany({ where: { linkId: wpLink.id } });
    check(wpRules.length === 1, 'WP link auto-created 1 TikTok starter rule', `rules=${wpRules.length}`);
    check(
      wpRules[0]?.name === 'TikTok Buyers Rule' &&
        wpRules[0]?.destinationUrl === 'https://offer.example.com/wp-promo' &&
        JSON.stringify(wpRules[0]?.conditions || []).includes('TikTok Ads') &&
        JSON.stringify(wpRules[0]?.conditions || []).includes('click_id'),
      'TikTok starter rule has accurate name, destination & TikTok Ads click_id condition'
    );

    // 1B. PHP Gateway mode with local files (safe.html + offer.html)
    const { link: phpLink } = await TrafficLinksService.createLink(testUserId, {
      name: 'PHP Local Test',
      slug: `t79-php-${suffix}`,
      integrationMode: 'php_gateway',
      safePageSourceMode: 'local_file',
      safePageLocalPath: 'safe.html',
      starterRulePreset: 'all_humans',
      targetSourceMode: 'local_file',
      targetLocalPath: 'offer.html',
      targetActionType: 'proxy_target_offer',
    });
    createdLinkIds.push(phpLink.id);
    const phpRules = await db.trafficRule.findMany({ where: { linkId: phpLink.id } });
    check(
      phpLink.integrationMode === 'php_gateway' &&
        phpLink.safePageSourceMode === 'local_file' &&
        phpLink.safePageLocalPath === 'safe.html' &&
        phpRules[0]?.targetSourceMode === 'local_file' &&
        phpRules[0]?.targetLocalPath === 'offer.html',
      'PHP gateway persists safe & starter offer local file paths'
    );

    // 1C. Pixel-Only mode defaults (no datacenter block, route_target, zero starter rules)
    const { link: pixelLink } = await TrafficLinksService.createLink(testUserId, {
      name: 'Shopify Clean Pixel',
      slug: `t79-px-${suffix}`,
      integrationMode: 'pixel_only',
      fallbackUrl: 'https://cleanstore.example.com/',
      starterRulePreset: 'tiktok_mobile', // Should be ignored for pixel_only
      targetUrl: 'https://should-not-create.example.com/',
    });
    createdLinkIds.push(pixelLink.id);
    const pixelRules = await db.trafficRule.findMany({ where: { linkId: pixelLink.id } });
    check(
      pixelLink.integrationMode === 'pixel_only' &&
        pixelLink.datacenterBlocked === false &&
        pixelLink.defaultAction === 'route_target' &&
        Array.isArray(pixelLink.tags) &&
        pixelLink.tags.includes('pixel_only') &&
        pixelRules.length === 0,
      'Pixel-Only mode disables aggressive cloaking blocks and skips cloaking rules'
    );

    // 1D. Pixel config autoInjectPixel toggle persistence
    const pxSavedFalse = await PixelManagerService.upsertPixelConfig(testUserId, {
      linkId: wpLink.id,
      masterPixelId: '9876543210',
      autoInjectPixel: false,
    });
    check(pxSavedFalse.autoInjectPixel === false, 'Pixel config persists autoInjectPixel=false');

    const pxSavedTrue = await PixelManagerService.upsertPixelConfig(testUserId, {
      linkId: wpLink.id,
      masterPixelId: '9876543210',
      autoInjectPixel: true,
    });
    const pxFetched = await PixelManagerService.getPixelConfig(wpLink.id, testUserId);
    check(
      pxSavedTrue.autoInjectPixel === true && pxFetched?.autoInjectPixel === true,
      'Pixel config toggles and reads autoInjectPixel=true accurately'
    );

    // 1E. Immediate cache invalidation on upsertPixelConfig & deletePixelConfig
    const cachedBefore = await TrafficLinksService.getLinkBySlug(wpLink.slug);
    check(
      cachedBefore?.pixelConfig?.autoInjectPixel === true,
      'Cached link lookup reflects autoInjectPixel=true before toggle'
    );
    await PixelManagerService.upsertPixelConfig(testUserId, {
      linkId: wpLink.id,
      masterPixelId: '9876543210',
      autoInjectPixel: false,
    });
    const cachedAfterFalse = await TrafficLinksService.getLinkBySlug(wpLink.slug);
    check(
      cachedAfterFalse?.pixelConfig?.autoInjectPixel === false,
      'Pixel upsert immediately invalidates cached link so autoInjectPixel=false is live'
    );

    // 1F. Mode transitions in updateLink (wordpress_plugin -> pixel_only -> script_tag)
    const { link: switchedToPixel } = await TrafficLinksService.updateLink(testUserId, wpLink.id, {
      integrationMode: 'pixel_only',
    });
    check(
      switchedToPixel.integrationMode === 'pixel_only' &&
        switchedToPixel.datacenterBlocked === false &&
        switchedToPixel.defaultAction === 'route_target' &&
        Array.isArray(switchedToPixel.tags) &&
        switchedToPixel.tags.includes('pixel_only'),
      'Switching link mode to pixel_only enables non-blocking defaults automatically'
    );
    const { link: switchedToScript } = await TrafficLinksService.updateLink(testUserId, wpLink.id, {
      integrationMode: 'script_tag',
    });
    check(
      switchedToScript.integrationMode === 'script_tag' &&
        switchedToScript.datacenterBlocked === true &&
        switchedToScript.defaultAction === 'route_safe' &&
        switchedToScript.shieldMode === 'client_shield' &&
        (!Array.isArray(switchedToScript.tags) || !switchedToScript.tags.includes('pixel_only')),
      'Switching link mode out of pixel_only to script_tag restores cloaking & client_shield defaults'
    );

    // ─── PART 2: Generators (WP Plugin Zip, Standalone index.php, Self-Hosted Tag JS) ───
    const wpZipResult = WordPressPluginBuilderService.buildPluginZip({
      slug: 't79-wp',
      linkName: 'WP Suite 79',
      evaluateUrl: 'https://api.180trafficdirector.pro/evaluate/t79-wp',
      proxyBaseUrl: 'https://api.180trafficdirector.pro/r/_proxy/stream',
      fallbackUrl: 'https://safe.example.com',
    });
    const wpPhpSource = extractZipTextEntry(wpZipResult.buffer, '180-traffic-director.php');
    check(
      wpPhpSource.includes('__td_inject_pixel_url') &&
        wpPhpSource.includes('td_inject_pixel_into_html') &&
        wpPhpSource.includes("add_action('wp_head'") &&
        wpPhpSource.includes('$pxScriptUrl'),
      'WordPress Plugin .zip contains Target-only wp_head & HTML auto-pixel injection hooks'
    );

    const wpHookSnippet = ClientShieldGenerator.generateWordPressPhpSnippet({
      slug: 't79-wp',
      apiBaseUrl: 'https://api.180trafficdirector.pro',
    });
    check(
      wpHookSnippet.includes('__td_inject_pixel_url') &&
        wpHookSnippet.includes('td_inject_pixel_into_html') &&
        wpHookSnippet.includes("add_action('wp_head'") &&
        wpHookSnippet.includes("data['pixelScriptUrl']"),
      'WordPress copyable PHP hook snippet contains Target-only wp_head & HTML auto-pixel injection'
    );

    const standalonePhp = ClientShieldGenerator.generateStandalonePhpFile({
      slug: 't79-php',
      apiBaseUrl: 'https://api.180trafficdirector.pro',
      fallbackUrl: 'https://safe.example.com',
    });
    check(
      standalonePhp.includes('function td_inject_pixel_html') &&
        standalonePhp.includes('function serve_target_page') &&
        standalonePhp.includes("data['pixelScriptUrl']"),
      'Standalone index.php contains Target-only td_inject_pixel_html helper'
    );

    const tagJs = ClientShieldGenerator.generateSelfHostedPixelJs({
      slug: 't79-js',
      apiBaseUrl: 'https://api.180trafficdirector.pro',
      fallbackUrl: 'https://safe.example.com',
      obfuscate: false,
    });
    check(
      tagJs.includes("data.route === 'target' && data.pixelScriptUrl") && tagJs.includes('data-td-pixel'),
      'Client Shield /tag/:slug.js dynamically injects Pixel only when route === target & pixelScriptUrl is returned'
    );

    // ─── PART 3: HTTP Controller E2E (Target-only Pixel Injection & pixel_only Routing) ───
    const origGetBySlug = TrafficLinksService.getLinkBySlug;
    const origGetByDomain = TrafficLinksService.getLinkByCustomDomain;
    const origIsSubActive = TrafficDirectorBillingService.isUserSubscriptionActive;
    const origEnqueueLog = TrafficAnalyticsService.enqueueTrafficLog;

    const mockAutoInjectLink: any = {
      id: 'link_79_auto',
      userId: 'user_79',
      name: 'Auto Pixel Cloaked',
      slug: 't79-auto-px',
      integrationMode: 'smart_link',
      isActive: true,
      fallbackUrl: 'https://safe.example.internal',
      safePageSourceMode: 'hosted_html',
      safePageHtml: '<!DOCTYPE html><html><head><title>Safe Page</title></head><body>SAFE_BODY</body></html>',
      datacenterBlocked: false,
      blockSpyServices: true,
      blockVpn: false,
      reviewMode: false,
      defaultAction: 'route_safe',
      threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true },
      customThreatList: [],
      attachedFilterLists: [],
      pixelConfig: {
        id: 'px_79',
        masterPixelId: '1122334455',
        autoInjectPixel: true,
      },
      rules: [
        {
          id: 'rule_79_target',
          name: 'TikTok Target',
          priority: 0,
          isActive: true,
          actionType: 'proxy_target_offer',
          targetSourceMode: 'hosted_html',
          targetHtml: '<!DOCTYPE html><html><head><title>Target Page</title></head><body>TARGET_BODY</body></html>',
          destinationUrl: 'https://target.example.internal',
          weight: 100,
          conditions: [
            { type: 'click_id', operator: 'equals', value: 'ttclid' },
            { type: 'bot_status', operator: 'equals', value: 'human' },
          ],
        },
      ],
    };

    const mockPixelOnlyLink: any = {
      id: 'link_79_pxonly',
      userId: 'user_79',
      name: 'Pixel Only Store',
      slug: 't79-only-px',
      integrationMode: 'pixel_only',
      isActive: true,
      fallbackUrl: 'https://cleanstore.example.com/landing',
      safePageSourceMode: 'url',
      datacenterBlocked: false,
      blockSpyServices: false,
      blockVpn: false,
      reviewMode: false,
      defaultAction: 'route_target',
      tags: ['pixel_only'],
      threatFeeds: {},
      customThreatList: [],
      attachedFilterLists: [],
      pixelConfig: {
        id: 'px_79_only',
        masterPixelId: '5544332211',
        autoInjectPixel: true,
      },
      rules: [],
    };

    (TrafficLinksService as any).getLinkBySlug = async (slug: string) => {
      if (slug === 't79-auto-px') return mockAutoInjectLink;
      if (slug === 't79-only-px') return mockPixelOnlyLink;
      return null;
    };
    (TrafficLinksService as any).getLinkByCustomDomain = async () => null;
    (TrafficDirectorBillingService as any).isUserSubscriptionActive = async () => true;
    const enqueuedLogs: any[] = [];
    (TrafficAnalyticsService as any).enqueueTrafficLog = (log: any) => {
      enqueuedLogs.push(log);
    };

    const app = express();
    app.set('trust proxy', 1);
    app.use(express.json());
    app.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
    app.post('/api/v1/traffic-director/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
    app.post('/pixel/event', PublicRoutingController.handlePixelEvent);
    app.get('/pixel/:slug', PublicRoutingController.handlePixelScript);
    app.use('/r', publicRoutingRoutes);
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const mobileUa =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
      const botUa = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

      // 3A. Hosted HTML Safe Page (Bot UA) -> NO pixel script injected
      const safeRes = await httpRequest(baseUrl, '/r/t79-auto-px', {
        headers: { 'User-Agent': botUa, 'X-Forwarded-For': '73.162.10.5' },
      });
      check(
        safeRes.status === 200 &&
          safeRes.body.includes('SAFE_BODY') &&
          !safeRes.body.includes('data-td-pixel="1"') &&
          !safeRes.body.includes('/pixel/t79-auto-px.js'),
        'Safe Page bot request omits auto-injected pixel script'
      );

      // 3B. Hosted HTML Target Page (Human + ttclid) -> Auto-Injected Pixel present!
      const targetRes = await httpRequest(baseUrl, '/r/t79-auto-px?ttclid=tt_real_click_99', {
        headers: {
          'User-Agent': mobileUa,
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Forwarded-For': '73.162.10.5',
        },
      });
      check(
        targetRes.status === 200 &&
          targetRes.body.includes('TARGET_BODY') &&
          targetRes.body.includes('/pixel/t79-auto-px.js" async></script>') &&
          targetRes.body.indexOf('/pixel/t79-auto-px.js') < targetRes.body.indexOf('</head>'),
        'Verified Target hosted HTML automatically injects Pixel script before </head>',
        `status=${targetRes.status}`
      );

      // 3C. Edge Evaluate API: Safe route hides pixelScriptUrl, Target route returns pixelScriptUrl
      const evalSafe = await httpRequest(baseUrl, '/evaluate/t79-auto-px', {
        method: 'POST',
        body: {
          ip: '73.162.10.5',
          userAgent: botUa,
          url: 'https://client-site.example.com/',
        },
      });
      const evalSafeJson = JSON.parse(evalSafe.body);
      check(
        evalSafe.status === 200 &&
          evalSafeJson.route === 'fallback' &&
          !evalSafeJson.pixelScriptUrl,
        'Edge /evaluate omits pixelScriptUrl for Safe Page visitors'
      );

      const evalTarget = await httpRequest(baseUrl, '/evaluate/t79-auto-px', {
        method: 'POST',
        body: {
          ip: '73.162.10.5',
          userAgent: mobileUa,
          language: 'en-US,en;q=0.9',
          url: 'https://client-site.example.com/?ttclid=tt_eval_123',
        },
      });
      const evalTargetJson = JSON.parse(evalTarget.body);
      check(
        evalTarget.status === 200 &&
          evalTargetJson.route === 'target' &&
          typeof evalTargetJson.pixelScriptUrl === 'string' &&
          evalTargetJson.pixelScriptUrl.includes('/pixel/t79-auto-px.js'),
        'Edge /evaluate returns pixelScriptUrl for verified Target visitors'
      );

      // 3D. Disabling autoInjectPixel stops injection cleanly
      mockAutoInjectLink.pixelConfig.autoInjectPixel = false;
      const targetDisabledRes = await httpRequest(baseUrl, '/r/t79-auto-px?ttclid=tt_real_click_100', {
        headers: {
          'User-Agent': mobileUa,
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Forwarded-For': '73.162.10.5',
        },
      });
      check(
        targetDisabledRes.status === 200 &&
          targetDisabledRes.body.includes('TARGET_BODY') &&
          !targetDisabledRes.body.includes('/pixel/t79-auto-px.js'),
        'Target page skips pixel injection when autoInjectPixel=false'
      );

      // 3E. pixel_only mode handles 0 rules gracefully on /evaluate and /r/:slug
      const evalPixelOnly = await httpRequest(baseUrl, '/evaluate/t79-only-px', {
        method: 'POST',
        body: {
          ip: '73.162.10.5',
          userAgent: mobileUa,
          language: 'en-US,en;q=0.9',
          url: 'https://cleanstore.example.com/',
        },
      });
      const evalPixelOnlyJson = JSON.parse(evalPixelOnly.body);
      check(
        evalPixelOnly.status === 200 &&
          evalPixelOnlyJson.route === 'target' &&
          typeof evalPixelOnlyJson.pixelScriptUrl === 'string' &&
          evalPixelOnlyJson.pixelScriptUrl.includes('/pixel/t79-only-px.js'),
        'pixel_only /evaluate resolves as target with pixelScriptUrl even with 0 rules'
      );

      const redirPixelOnly = await httpRequest(baseUrl, '/r/t79-only-px', {
        headers: {
          'User-Agent': mobileUa,
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Forwarded-For': '73.162.10.5',
        },
      });
      check(
        redirPixelOnly.status === 302 &&
          redirPixelOnly.headers.location === 'https://cleanstore.example.com/landing',
        'pixel_only /r/:slug routes cleanly to configured site URL without false blocking'
      );

      // 3F. /evaluate/:slug forwards click IDs & UTMs to Target destinationUrl without duplicating keys
      const origActionType = mockAutoInjectLink.rules[0].actionType;
      const origSourceMode = mockAutoInjectLink.rules[0].targetSourceMode;
      const origDestUrl = mockAutoInjectLink.rules[0].destinationUrl;
      const origConditions = mockAutoInjectLink.rules[0].conditions;
      try {
        mockAutoInjectLink.rules[0].actionType = 'redirect';
        mockAutoInjectLink.rules[0].targetSourceMode = 'url';
        mockAutoInjectLink.rules[0].destinationUrl = 'https://offer.example.com/checkout?utm_source=preset_src';
        mockAutoInjectLink.rules[0].conditions = [{ type: 'bot_status', operator: 'equals', value: 'human' }];
        const evalRedir = await httpRequest(baseUrl, '/evaluate/t79-auto-px', {
          method: 'POST',
          body: {
            ip: '73.162.10.5',
            userAgent: mobileUa,
            language: 'en-US,en;q=0.9',
            url: 'https://safe.example.com/lp?fbclid=fb_999&ttclid=tt_888&gclid=gcl_777&utm_source=override_skip&utm_medium=cpc',
          },
        });
        const evalRedirJson = JSON.parse(evalRedir.body);
        const destParsed = new URL(evalRedirJson.destinationUrl);
        check(
          evalRedir.status === 200 &&
            evalRedirJson.route === 'target' &&
            destParsed.searchParams.get('fbclid') === 'fb_999' &&
            destParsed.searchParams.get('ttclid') === 'tt_888' &&
            destParsed.searchParams.get('gclid') === 'gcl_777' &&
            destParsed.searchParams.get('utm_medium') === 'cpc' &&
            destParsed.searchParams.get('utm_source') === 'preset_src' &&
            destParsed.searchParams.getAll('utm_source').length === 1,
          'Edge /evaluate/:slug preserves click IDs & UTMs on destinationUrl without duplicating preset keys',
          evalRedirJson.destinationUrl
        );
      } finally {
        mockAutoInjectLink.rules[0].actionType = origActionType;
        mockAutoInjectLink.rules[0].targetSourceMode = origSourceMode;
        mockAutoInjectLink.rules[0].destinationUrl = origDestUrl;
        mockAutoInjectLink.rules[0].conditions = origConditions;
      }

      // 3G. /pixel/event PageView must NOT double-count TrafficLog on cloaked modes, MUST count on pixel_only
      const origEnqueueLiveDispatch = CapiDispatcherService.enqueueLiveDispatch;
      const origMode = mockAutoInjectLink.integrationMode;
      let capiDispatchCount = 0;
      (CapiDispatcherService as any).enqueueLiveDispatch = () => {
        capiDispatchCount++;
        return true;
      };
      try {
        mockAutoInjectLink.integrationMode = 'wordpress_plugin';
        const logsBeforeCloakedPx = enqueuedLogs.length;
        const cloakedPxRes = await httpRequest(baseUrl, '/pixel/event', {
          method: 'POST',
          headers: { 'User-Agent': mobileUa, 'X-Forwarded-For': '73.162.10.5' },
          body: {
            slug: 't79-auto-px',
            eventName: 'PageView',
            eventUrl: 'https://target-site.example.com/offer',
            eventId: 'ev_79_wp_pv',
          },
        });
        await new Promise((r) => setTimeout(r, 40));
        const logsAfterCloakedPx = enqueuedLogs.length;
        check(
          cloakedPxRes.status === 200 &&
            capiDispatchCount === 1 &&
            logsAfterCloakedPx === logsBeforeCloakedPx,
          'Cloaked mode /pixel/event PageView dispatches Pixel/CAPI without double-counting TrafficLog'
        );

        const logsBeforePixelOnly = enqueuedLogs.length;
        const pixelOnlyPxRes = await httpRequest(baseUrl, '/pixel/event', {
          method: 'POST',
          headers: { 'User-Agent': mobileUa, 'X-Forwarded-For': '73.162.10.5' },
          body: {
            slug: 't79-only-px',
            eventName: 'PageView',
            eventUrl: 'https://cleanstore.example.com/landing',
            eventId: 'ev_79_only_pv',
          },
        });
        // Give async recordPixelWebsiteVisit microtask a tick to enqueue
        await new Promise((r) => setTimeout(r, 40));
        const logsAfterPixelOnly = enqueuedLogs.length;
        check(
          pixelOnlyPxRes.status === 200 &&
            capiDispatchCount === 2 &&
            logsAfterPixelOnly === logsBeforePixelOnly + 1,
          'pixel_only /pixel/event PageView records TrafficLog website visit once alongside Pixel/CAPI'
        );
      } finally {
        mockAutoInjectLink.integrationMode = origMode;
        (CapiDispatcherService as any).enqueueLiveDispatch = origEnqueueLiveDispatch;
      }

      // ─── PART 4: Real PHP 8.2 Live Execution (WP Plugin lint + index.php Target-Only Pixel Injection) ───
      mockAutoInjectLink.pixelConfig.autoInjectPixel = true;
      mockAutoInjectLink.safePageSourceMode = 'local_file';
      mockAutoInjectLink.safePageLocalPath = 'safe.html';
      mockAutoInjectLink.rules[0].targetSourceMode = 'local_file';
      mockAutoInjectLink.rules[0].targetLocalPath = 'offer.html';

      const phpTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-suite79-php-'));
      try {
        const wpPluginPath = path.join(phpTmpDir, '180-traffic-director.php');
        fs.writeFileSync(wpPluginPath, wpPhpSource);
        execFileSync('php', ['-l', wpPluginPath], { stdio: 'pipe' });
        const wpHookPath = path.join(phpTmpDir, 'wp-hook-snippet.php');
        fs.writeFileSync(wpHookPath, wpHookSnippet);
        execFileSync('php', ['-l', wpHookPath], { stdio: 'pipe' });
        check(true, 'WordPress plugin .zip & WP hook snippet both pass live php -l syntax check');

        const localSaPhp = ClientShieldGenerator.generateStandalonePhpFile({
          slug: 't79-auto-px',
          apiBaseUrl: baseUrl,
          safePageSourceMode: 'local_file',
          safePageLocalPath: 'safe.html',
        });
        const saIndexPath = path.join(phpTmpDir, 'index.php');
        fs.writeFileSync(saIndexPath, localSaPhp);
        execFileSync('php', ['-l', saIndexPath], { stdio: 'pipe' });

        fs.writeFileSync(
          path.join(phpTmpDir, 'safe.html'),
          '<!DOCTYPE html><html><head><title>Safe</title></head><body>LOCAL_SAFE_HTML</body></html>'
        );
        fs.writeFileSync(
          path.join(phpTmpDir, 'offer.html'),
          '<!DOCTYPE html><html><head><title>Offer</title></head><body>LOCAL_OFFER_HTML</body></html>'
        );

        const botRunner = path.join(phpTmpDir, 'run_bot.php');
        fs.writeFileSync(
          botRunner,
          `<?php
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/';
$_SERVER['HTTP_HOST'] = 'php-client.test';
$_SERVER['REMOTE_ADDR'] = '73.162.10.5';
$_SERVER['HTTP_USER_AGENT'] = ${JSON.stringify(botUa)};
require ${JSON.stringify(saIndexPath)};
`
        );
        const { stdout: phpBotOut } = await execFileAsync('php', [botRunner]);
        check(
          phpBotOut.includes('LOCAL_SAFE_HTML') && !phpBotOut.includes('/pixel/t79-auto-px.js'),
          'Live PHP 8.2 index.php serves local safe.html to bots WITHOUT pixel injection'
        );

        const humanRunner = path.join(phpTmpDir, 'run_human.php');
        fs.writeFileSync(
          humanRunner,
          `<?php
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/?ttclid=live_php_real_buyer';
$_SERVER['HTTP_HOST'] = 'php-client.test';
$_SERVER['REMOTE_ADDR'] = '73.162.10.5';
$_SERVER['HTTP_USER_AGENT'] = ${JSON.stringify(mobileUa)};
$_SERVER['HTTP_ACCEPT_LANGUAGE'] = 'en-US,en;q=0.9';
$_GET['ttclid'] = 'live_php_real_buyer';
require ${JSON.stringify(saIndexPath)};
`
        );
        const { stdout: phpHumanOut } = await execFileAsync('php', [humanRunner]);
        check(
          phpHumanOut.includes('LOCAL_OFFER_HTML') &&
            phpHumanOut.includes('/pixel/t79-auto-px.js') &&
            phpHumanOut.indexOf('/pixel/t79-auto-px.js') < phpHumanOut.indexOf('</head>'),
          'Live PHP 8.2 index.php serves local offer.html to verified humans WITH auto-injected Pixel before </head>',
          `len=${phpHumanOut.length}`
        );
      } finally {
        fs.rmSync(phpTmpDir, { recursive: true, force: true });
      }
    } finally {
      server.close();
      (TrafficLinksService as any).getLinkBySlug = origGetBySlug;
      (TrafficLinksService as any).getLinkByCustomDomain = origGetByDomain;
      (TrafficDirectorBillingService as any).isUserSubscriptionActive = origIsSubActive;
      (TrafficAnalyticsService as any).enqueueTrafficLog = origEnqueueLog;
    }

    console.log(`\n🎉 SUITE 79 PASSED: ${passed}/${passed} checks succeeded.`);
    process.exit(0);
  } finally {
    if (createdLinkIds.length > 0) {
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
  console.error('❌ Suite 79 Fatal Error:', err);
  process.exit(1);
});
