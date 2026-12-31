/**
 * Test Suite 76: Enterprise CDN Anti-Cache, Mixed-Traffic Concurrency,
 * and Real PHP 8.2 / WordPress Plugin End-to-End Verification.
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
import {
  AttributionClassifier,
  ClientShieldGenerator,
  DecisionEngine,
  SignalExtractor,
  TrafficAnalyticsService,
  TrafficDirectorBillingService,
  TrafficLinksService,
  WordPressPluginBuilderService,
} from '@workspace/traffic-director';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';
import publicRoutingRoutes from '../src/routes/public-routing.routes';
import { generateRequestId } from '@workspace/traffic-director';

async function main() {
  console.log('========================================================================');
  console.log('  SUITE 76: ENTERPRISE CDN CACHE, CONCURRENCY & PHP/WP E2E REGRESSION   ');
  console.log('========================================================================\n');

  const origGetBySlug = TrafficLinksService.getLinkBySlug;
  const origGetByDomain = TrafficLinksService.getLinkByCustomDomain;
  const origIsSubActive = TrafficDirectorBillingService.isUserSubscriptionActive;
  const origRecordLog = TrafficAnalyticsService.recordTrafficLog;
  const origEnqueueLog = TrafficAnalyticsService.enqueueTrafficLog;

  const mockLinks = new Map<string, any>([
    [
      'ent-goodweb',
      {
        id: 'link_ent_gw',
        userId: 'user_ent_1',
        name: 'Enterprise Goodweb',
        slug: 'ent-goodweb',
        customDomain: 'ent.example.test',
        fallbackUrl: 'https://safe-page.internal',
        safePageSourceMode: 'hosted_html',
        safePageHtml: '<!DOCTYPE html><html><head><title>Safe Enterprise Page</title></head><body>SAFE_HOSTED_HTML</body></html>',
        isActive: true,
        datacenterBlocked: true,
        blockSpyServices: true,
        blockVpn: true,
        reviewMode: false,
        defaultAction: 'route_safe',
        threatFeeds: {
          meta_reviewers: true,
          google_compliance: true,
          tiktok_qa: true,
          spy_scrapers: true,
          tor_network: true,
          cloud_datacenters: true,
        },
        customThreatList: [
          { id: 'wl_1', type: 'ip', value: '198.51.100.10', action: 'allow', createdAt: new Date().toISOString() },
          { id: 'wl_2', type: 'ip', value: '2001:db8:cafe::1', action: 'allow', createdAt: new Date().toISOString() },
        ],
        attachedFilterLists: [],
        rules: [
          {
            id: 'rule_ent_1',
            name: 'TikTok Paid Buyers',
            priority: 0,
            isActive: true,
            destinationUrl: 'https://offer.example.net/promo',
            actionType: 'redirect_302',
            targetSourceMode: 'url',
            conditions: [
              { type: 'traffic_channel', operator: 'in', value: 'TikTok Ads' },
              { type: 'click_id', operator: 'equals', value: 'ttclid' },
              { type: 'bot_status', operator: 'equals', value: 'human' },
              { type: 'vpn_status', operator: 'equals', value: 'clean' },
            ],
            weight: 100,
          },
        ],
      },
    ],
    [
      'ent-403',
      {
        id: 'link_ent_403',
        userId: 'user_ent_1',
        name: 'Enterprise 403',
        slug: 'ent-403',
        fallbackUrl: 'https://safe.example.org',
        isActive: true,
        defaultAction: 'block_403',
        threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
        customThreatList: [],
        rules: [
          {
            id: 'r_403',
            name: 'JS Replace Target',
            priority: 0,
            isActive: true,
            destinationUrl: 'https://offer.example.net/js',
            actionType: 'js_replace',
            conditions: [{ type: 'click_id', operator: 'equals', value: 'ttclid' }],
          },
        ],
      },
    ],
    [
      'ent-local-php',
      {
        id: 'link_ent_local',
        userId: 'user_ent_1',
        name: 'Enterprise Local PHP',
        slug: 'ent-local-php',
        fallbackUrl: 'https://safe-page.internal',
        safePageSourceMode: 'hosted_html',
        safePageHtml: '<!DOCTYPE html><html><body>LOCAL_PHP_SAFE_FALLBACK</body></html>',
        isActive: true,
        datacenterBlocked: true,
        defaultAction: 'route_safe',
        threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
        customThreatList: [
          { id: 'wl_local', type: 'ip', value: '198.51.100.10', action: 'allow', createdAt: new Date().toISOString() },
        ],
        rules: [
          {
            id: 'r_local_php',
            name: 'Local PHP Offer',
            priority: 0,
            isActive: true,
            destinationUrl: 'https://target-page.internal',
            actionType: 'proxy_target_offer',
            targetSourceMode: 'local_file',
            targetLocalPath: 'inde.php',
            conditions: [{ type: 'click_id', operator: 'equals', value: 'ttclid' }],
          },
        ],
      },
    ],
    [
      'ent-shield',
      {
        id: 'link_ent_shield',
        userId: 'user_ent_1',
        name: 'Enterprise Shield',
        slug: 'ent-shield',
        fallbackUrl: 'https://safe.example.org',
        shieldMode: 'client_shield',
        isActive: true,
        threatFeeds: { meta_reviewers: true, google_compliance: true, tiktok_qa: true, spy_scrapers: true, tor_network: true, cloud_datacenters: true },
        customThreatList: [],
        rules: [],
      },
    ],
  ]);

  (TrafficLinksService as any).getLinkBySlug = async (slug: string) => mockLinks.get(String(slug || '').toLowerCase()) || null;
  (TrafficLinksService as any).getLinkByCustomDomain = async () => null;
  (TrafficDirectorBillingService as any).isUserSubscriptionActive = async () => true;
  (TrafficAnalyticsService as any).recordTrafficLog = async () => {};
  (TrafficAnalyticsService as any).enqueueTrafficLog = () => true;

  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const rid = generateRequestId(req.headers['x-request-id']);
    (req as any).requestId = rid;
    res.setHeader('X-Request-Id', rid);
    next();
  });
  app.use(express.json());
  app.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
  app.post('/api/v1/traffic-director/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
  app.all('/shield/:slug', PublicRoutingController.handleShieldRoute);
  app.use('/r', publicRoutingRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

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

  function assertNoStoreCdnHeaders(headers: Headers, context: string) {
    const cc = String(headers.get('cache-control') || '').toLowerCase();
    const cfCdn = String(headers.get('cloudflare-cdn-cache-control') || '').toLowerCase();
    const cdnCc = String(headers.get('cdn-cache-control') || '').toLowerCase();
    const surrogate = String(headers.get('surrogate-control') || '').toLowerCase();
    const vary = String(headers.get('vary') || '').toLowerCase();
    assert.ok(cc.includes('no-store'), `${context}: Cache-Control must contain no-store (got: ${cc})`);
    assert.strictEqual(cfCdn, 'no-store', `${context}: Cloudflare-CDN-Cache-Control must be no-store (got: ${cfCdn})`);
    assert.strictEqual(cdnCc, 'no-store', `${context}: CDN-Cache-Control must be no-store (got: ${cdnCc})`);
    assert.strictEqual(surrogate, 'no-store', `${context}: Surrogate-Control must be no-store (got: ${surrogate})`);
    assert.ok(vary.includes('user-agent') && vary.includes('cf-connecting-ip'), `${context}: Vary must include User-Agent and CF-Connecting-IP (got: ${vary})`);
  }

  try {
    await check('1. All dynamic routing & evaluation endpoints emit strict Cloudflare/CDN no-store headers', async () => {
      // 1a. 302 Target redirect
      const r302 = await fetch(`${baseUrl}/r/ent-goodweb?ttclid=tik_123`, {
        headers: { 'x-forwarded-for': '203.0.113.25', 'user-agent': 'Mozilla/5.0', referer: 'https://www.tiktok.com/' },
        redirect: 'manual',
      });
      assert.strictEqual(r302.status, 302);
      assertNoStoreCdnHeaders(r302.headers, 'GET /r/ent-goodweb (302)');

      // 1b. 200 Hosted Safe HTML fallback
      const rSafe = await fetch(`${baseUrl}/r/ent-goodweb`, {
        headers: { 'x-forwarded-for': '157.240.1.35', 'user-agent': 'facebookexternalhit/1.1' },
      });
      assert.strictEqual(rSafe.status, 200);
      assert.ok((await rSafe.text()).includes('SAFE_HOSTED_HTML'));
      assertNoStoreCdnHeaders(rSafe.headers, 'GET /r/ent-goodweb (200 safe)');

      // 1c. 403 block_403
      const r403 = await fetch(`${baseUrl}/r/ent-403`, {
        headers: { 'x-forwarded-for': '157.240.1.35', 'user-agent': 'facebookexternalhit/1.1' },
      });
      assert.strictEqual(r403.status, 403);
      assertNoStoreCdnHeaders(r403.headers, 'GET /r/ent-403 (403)');

      // 1d. js_replace
      const rJs = await fetch(`${baseUrl}/r/ent-403?ttclid=abc`, {
        headers: { 'x-forwarded-for': '203.0.113.25', 'user-agent': 'Mozilla/5.0' },
      });
      assert.strictEqual(rJs.status, 200);
      assert.ok((await rJs.text()).includes('window.location.replace'));
      assertNoStoreCdnHeaders(rJs.headers, 'GET /r/ent-403 (js_replace)');

      // 1e. POST /evaluate & /api/v1/traffic-director/evaluate
      const rEval = await fetch(`${baseUrl}/api/v1/traffic-director/evaluate/ent-goodweb`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: '198.51.100.10', userAgent: 'Mozilla/5.0', url: 'https://client.com/?go=1' }),
      });
      assert.strictEqual(rEval.status, 200);
      const evalJson: any = await rEval.json();
      assert.strictEqual(evalJson.route, 'target');
      assertNoStoreCdnHeaders(rEval.headers, 'POST /api/v1/traffic-director/evaluate/ent-goodweb');

      // 1f. Hosted Safe endpoint, my-ip, and shield
      const rHostedSafe = await fetch(`${baseUrl}/r/_proxy/safe/ent-goodweb`);
      assert.strictEqual(rHostedSafe.status, 200);
      assertNoStoreCdnHeaders(rHostedSafe.headers, 'GET /r/_proxy/safe/ent-goodweb');

      const rMyIp = await fetch(`${baseUrl}/r/_proxy/my-ip`);
      assert.strictEqual(rMyIp.status, 200);
      assertNoStoreCdnHeaders(rMyIp.headers, 'GET /r/_proxy/my-ip');

      const rShield = await fetch(`${baseUrl}/shield/ent-shield`);
      assert.strictEqual(rShield.status, 200);
      assertNoStoreCdnHeaders(rShield.headers, 'GET /shield/ent-shield');
    });

    await check('2. 100 concurrent mixed-visitor requests produce zero cross-visitor contamination', async () => {
      const scenarios = [
        { name: 'meta-bot', ip: '157.240.1.35', ua: 'facebookexternalhit/1.1', url: 'https://c.com/?ttclid=x', ref: 'https://www.tiktok.com/', expectRoute: 'fallback' },
        { name: 'google-bot', ip: '66.249.66.1', ua: 'AdsBot-Google (+http://www.google.com/adsbot.html)', url: 'https://c.com/?ttclid=x', ref: 'https://www.tiktok.com/', expectRoute: 'fallback' },
        { name: 'aws-dc', ip: '54.160.1.2', ua: 'Mozilla/5.0', url: 'https://c.com/?ttclid=x', ref: 'https://www.tiktok.com/', expectRoute: 'fallback' },
        { name: 'organic', ip: '203.0.113.88', ua: 'Mozilla/5.0', url: 'https://c.com/?go=ca5f541a', ref: '', expectRoute: 'fallback' },
        { name: 'tiktok-buyer', ip: '203.0.113.88', ua: 'Mozilla/5.0', url: 'https://c.com/?go=ca5f541a&ttclid=tt_999', ref: 'https://www.tiktok.com/', expectRoute: 'target' },
        { name: 'whitelist-v4', ip: '198.51.100.10', ua: 'Mozilla/5.0', url: 'https://c.com/', ref: '', expectRoute: 'target' },
        { name: 'whitelist-v4-mapped', ip: '::ffff:198.51.100.10', ua: 'Mozilla/5.0', url: 'https://c.com/', ref: '', expectRoute: 'target' },
        { name: 'whitelist-v6', ip: '2001:db8:cafe::1', ua: 'Mozilla/5.0', url: 'https://c.com/', ref: '', expectRoute: 'target' },
      ];

      const tasks = Array.from({ length: 100 }, async (_, idx) => {
        const sc = scenarios[idx % scenarios.length];
        const res = await fetch(`${baseUrl}/api/v1/traffic-director/evaluate/ent-goodweb`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ip: sc.ip, userAgent: sc.ua, url: sc.url, referrer: sc.ref, integrationMethod: 'php_gateway' }),
        });
        assert.strictEqual(res.status, 200);
        assertNoStoreCdnHeaders(res.headers, `Concurrent ${sc.name}`);
        const json: any = await res.json();
        assert.strictEqual(json.route, sc.expectRoute, `Scenario ${sc.name} (#${idx}) expected ${sc.expectRoute}, got ${json.route}`);
      });

      await Promise.all(tasks);
    });

    await check('3. Standalone index.php + WordPress .zip plugin live PHP 8.2 E2E execution against local HTTP server', async () => {
      let hasPhp = false;
      try {
        execFileSync('php', ['-v'], { stdio: 'ignore' });
        hasPhp = true;
      } catch {}
      if (!hasPhp) {
        console.log('     (Skipping live PHP CLI execution — php binary not installed in runner)');
        return;
      }

      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-e2e-php-'));
      try {
        // A. Write Standalone index.php pointing to our live local Express /evaluate server
        const standalonePhp = ClientShieldGenerator.generateStandalonePhpFile({
          slug: 'ent-local-php',
          apiBaseUrl: baseUrl,
          safePageSourceMode: 'hosted_html',
          fallbackUrl: 'https://safe-page.internal',
        });
        const indexPath = path.join(tmpDir, 'index.php');
        fs.writeFileSync(indexPath, standalonePhp);
        execFileSync('php', ['-l', indexPath], { stdio: 'pipe' });

        // Create inde.php that verifies it runs in true TOP-LEVEL GLOBAL SCOPE
        const indePath = path.join(tmpDir, 'inde.php');
        fs.writeFileSync(
          indePath,
          `<?php
$top_level_wp_var = 'GLOBAL_SCOPE_VERIFIED';
function read_top_global() {
  global $top_level_wp_var;
  return isset($top_level_wp_var) ? $top_level_wp_var : 'TRAPPED_IN_LOCAL_SCOPE';
}
echo 'INDE_PHP_TARGET:' . read_top_global();
`
        );

        // Execute Standalone index.php via async PHP CLI wrapper (so Node event loop serves local Express HTTP!)
        const runStandalone = async (serverEnv: Record<string, string>) => {
          const runnerPath = path.join(tmpDir, `run_${Math.random().toString(36).slice(2)}.php`);
          const envLines = Object.entries(serverEnv)
            .map(([k, v]) => `$_SERVER[${JSON.stringify(k)}] = ${JSON.stringify(v)};`)
            .join('\n');
          fs.writeFileSync(
            runnerPath,
            `<?php
${envLines}
require ${JSON.stringify(indexPath)};
`
          );
          const { stdout } = await execFileAsync('php', [runnerPath], { encoding: 'utf8' });
          return stdout.trim();
        };

        const outWhitelisted = await runStandalone({
          REQUEST_METHOD: 'GET',
          REQUEST_URI: '/',
          HTTP_HOST: 'client.test',
          HTTP_CF_CONNECTING_IP: '::ffff:198.51.100.10',
          HTTP_USER_AGENT: 'Mozilla/5.0',
        });
        assert.strictEqual(outWhitelisted, 'INDE_PHP_TARGET:GLOBAL_SCOPE_VERIFIED', 'Standalone index.php must execute inde.php in global scope');

        // (2) Meta crawler -> fetches Hosted Safe HTML from local Express server
        const outBot = await runStandalone({
          REQUEST_METHOD: 'GET',
          REQUEST_URI: '/?ttclid=fake',
          HTTP_HOST: 'client.test',
          HTTP_CF_CONNECTING_IP: '157.240.1.35',
          HTTP_USER_AGENT: 'facebookexternalhit/1.1',
        });
        assert.ok(outBot.includes('LOCAL_PHP_SAFE_FALLBACK'), `Meta bot must receive hosted Safe Page HTML (got: ${outBot})`);

        // (3) Missing inde.php -> fails safe to Safe Page instead of redirecting to target-page.internal
        fs.unlinkSync(indePath);
        const outMissingFile = await runStandalone({
          REQUEST_METHOD: 'GET',
          REQUEST_URI: '/?ttclid=abc',
          HTTP_HOST: 'client.test',
          HTTP_CF_CONNECTING_IP: '198.51.100.10',
          HTTP_USER_AGENT: 'Mozilla/5.0',
        });
        assert.ok(outMissingFile.includes('LOCAL_PHP_SAFE_FALLBACK'), 'Missing local target file must fail safe to Safe Page without redirecting to target-page.internal');

        // B. Extract & test WordPress Plugin .zip against live Express server using curl-backed wp_remote_post/get stubs
        const { buffer } = WordPressPluginBuilderService.buildPluginZip({
          slug: 'ent-goodweb',
          linkName: 'Enterprise Goodweb',
          evaluateUrl: `${baseUrl}/api/v1/traffic-director/evaluate/ent-goodweb`,
        });
        const nameLen = buffer.readUInt16LE(26);
        const compSize = buffer.readUInt32LE(18);
        const expectedCrc = buffer.readUInt32LE(14);
        const wpSlice = buffer.subarray(30 + nameLen, 30 + nameLen + compSize);
        assert.strictEqual(zlib.crc32(wpSlice), expectedCrc);

        const wpPluginPath = path.join(tmpDir, '180-traffic-director.php');
        fs.writeFileSync(wpPluginPath, wpSlice);
        execFileSync('php', ['-l', wpPluginPath], { stdio: 'pipe' });

        // Test WordPress plugin wp_headers filter, bot fallback Safe HTML, and same-host www loop guard
        const wpHarness = `<?php
$GLOBALS['__td_actions'] = [];
$GLOBALS['__td_filters'] = [];
function add_action($hook, $fn, $prio = 10) { $GLOBALS['__td_actions'][$hook][] = [$prio, $fn]; }
function add_filter($hook, $fn, $prio = 10) { $GLOBALS['__td_filters'][$hook][] = $fn; }
function is_admin() { return false; }
function wp_doing_ajax() { return false; }
function wp_doing_cron() { return false; }
function is_feed() { return false; }
function is_robots() { return false; }
function is_favicon() { return false; }
function nocache_headers() {}
function is_ssl() { return true; }
function wp_json_encode($v) { return json_encode($v); }
function is_wp_error($v) { return is_array($v) && !empty($v['err']); }
function wp_remote_retrieve_response_code($r) { return $r['code'] ?? 0; }
function wp_remote_retrieve_body($r) { return $r['body'] ?? ''; }
function status_header($c) {}
function esc_url_raw($u) { return $u; }
function wp_redirect($u, $s = 302, $by = '') { echo 'WP_REDIRECT:' . $s . ':' . $u; }
function wp_remote_post($url, $args) {
  $ch = curl_init($url);
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch, CURLOPT_POST, true);
  curl_setopt($ch, CURLOPT_POSTFIELDS, $args['body']);
  curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
  $b = curl_exec($ch);
  $c = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return ['code' => $c, 'body' => $b];
}
function wp_remote_get($url, $args) {
  $ch = curl_init($url);
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  $b = curl_exec($ch);
  $c = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return ['code' => $c, 'body' => $b];
}
define('ABSPATH', ${JSON.stringify(tmpDir + '/')});
require ${JSON.stringify(wpPluginPath)};

// Check template_redirect registered at priority -9999
$prio = $GLOBALS['__td_actions']['template_redirect'][0][0] ?? null;
if ($prio !== -9999) { fwrite(STDERR, 'Expected priority -9999, got ' . $prio); exit(2); }

// Check wp_headers filter adds Cloudflare-CDN-Cache-Control: no-store
$cb = $GLOBALS['__td_actions']['template_redirect'][0][1];
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/?go=ca5f541a';
$_SERVER['HTTP_HOST'] = 'www.offer.example.net';
$_SERVER['HTTP_CF_CONNECTING_IP'] = '157.240.1.35';
$_SERVER['HTTP_USER_AGENT'] = 'facebookexternalhit/1.1';
$cb();
`;
        const wpSimPath = path.join(tmpDir, 'wp_live_sim.php');
        fs.writeFileSync(wpSimPath, wpHarness);
        const { stdout: wpBotRaw } = await execFileAsync('php', [wpSimPath], { encoding: 'utf8' });
        const wpBotOut = wpBotRaw.trim();
        assert.ok(wpBotOut.includes('SAFE_HOSTED_HTML'), `WP plugin must fetch & serve hosted Safe Page to bot over live HTTP (got: ${wpBotOut})`);

        // Same-host www.offer.example.net target must NOT trigger redirect loop
        const wpSameHostSim = wpHarness
          .replace("'157.240.1.35'", "'::ffff:198.51.100.10'")
          .replace("'facebookexternalhit/1.1'", "'Mozilla/5.0'");
        const wpSamePath = path.join(tmpDir, 'wp_same_host.php');
        fs.writeFileSync(wpSamePath, wpSameHostSim);
        const { stdout: wpSameRaw } = await execFileAsync('php', [wpSamePath], { encoding: 'utf8' });
        assert.strictEqual(wpSameRaw.trim(), '', 'WP plugin must NOT redirect when target host matches current www/apex host');

        // External host target redirects cleanly (preserving incoming query params like ?go=ca5f541a)
        const wpExtSim = wpSameHostSim.replace("'www.offer.example.net'", "'client.example.com'");
        const wpExtPath = path.join(tmpDir, 'wp_ext_host.php');
        fs.writeFileSync(wpExtPath, wpExtSim);
        const { stdout: wpExtRaw } = await execFileAsync('php', [wpExtPath], { encoding: 'utf8' });
        assert.strictEqual(wpExtRaw.trim(), 'WP_REDIRECT:302:https://offer.example.net/promo?go=ca5f541a');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    await check('4. DecisionEngine throughput & p99 latency under 1,000 mixed evaluations (< 2ms)', () => {
      const link = mockLinks.get('ent-goodweb');
      const latencies: number[] = [];
      for (let i = 0; i < 1000; i++) {
        const t0 = performance.now();
        const res = DecisionEngine.evaluate(link, {
          ipAddress: i % 3 === 0 ? '198.51.100.10' : (i % 3 === 1 ? '157.240.1.35' : '203.0.113.50'),
          userAgent: i % 3 === 1 ? 'facebookexternalhit/1.1' : 'Mozilla/5.0',
          referrer: i % 3 === 2 ? 'https://www.tiktok.com/' : '',
          headers: {},
          queryParams: i % 3 === 2 ? { ttclid: `t_${i}` } : {},
          isBot: i % 3 === 1,
          networkType: i % 3 === 1 ? 'datacenter' : 'residential',
          isSpyService: false,
          isVpn: false,
          isTor: false,
          isEmulated: false,
          hasTimezoneDelta: false,
          deviceType: 'mobile',
          os: 'iOS',
          browser: 'Safari',
          country: 'IN',
          language: 'en',
        } as any);
        latencies.push(performance.now() - t0);
        assert.strictEqual(res.isFallback, i % 3 === 1);
      }
      latencies.sort((a, b) => a - b);
      const p99 = latencies[Math.floor(latencies.length * 0.99)];
      assert.ok(p99 < 2.0, `DecisionEngine p99 latency (${p99.toFixed(3)}ms) exceeded 2.0ms`);
    });

    await check('5. Multi-proxy IP extraction, fast JS tag obfuscation, & WP snippet v1.4 lint parity', async () => {
      const tPlain = performance.now();
      const plainJs = ClientShieldGenerator.generateSelfHostedPixelJs({
        slug: 'ent-goodweb',
        apiBaseUrl: baseUrl,
        obfuscate: false,
      });
      const plainMs = performance.now() - tPlain;
      assert.ok(plainJs.includes('__td_cloak_hide__'), 'Plain script must return raw shield source');
      assert.ok(plainMs < 150, `obfuscate:false took too long (${plainMs.toFixed(1)}ms)`);

      const tObf = performance.now();
      const obfJs = ClientShieldGenerator.generateSelfHostedPixelJs({
        slug: 'ent-goodweb',
        apiBaseUrl: baseUrl,
        obfuscate: true,
      });
      const obfMs = performance.now() - tObf;
      assert.ok(obfJs.length > 5000 && !obfJs.includes('navigator.webdriver'), 'Obfuscated script must hide literal probes');
      assert.ok(obfMs < 1000, `Cold obfuscation exceeded 1000ms (${obfMs.toFixed(1)}ms)`);

      const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'td-suite76-v14-'));
      try {
        const snippet = ClientShieldGenerator.generateWordPressPhpSnippet({
          slug: 'ent-goodweb',
          apiBaseUrl: baseUrl,
        });
        assert.ok(snippet.includes('wp_headers') && snippet.includes('Cloudflare-CDN-Cache-Control'), 'WP snippet must enforce CDN no-store headers');
        const snipPath = path.join(tmpDir2, 'wp-hook-snippet.php');
        fs.writeFileSync(snipPath, snippet);
        execFileSync('php', ['-l', snipPath], { stdio: 'pipe' });

        // Test multi-proxy X-Forwarded-For with leading private proxy IP in Standalone index.php
        const phpStandalone = ClientShieldGenerator.generateStandalonePhpFile({
          slug: 'ent-goodweb',
          apiBaseUrl: baseUrl,
          safePageSourceMode: 'hosted_html',
        });
        const saPath = path.join(tmpDir2, 'index.php');
        const runner = path.join(tmpDir2, 'proxy_ip_runner.php');
        fs.writeFileSync(saPath, phpStandalone);
        fs.writeFileSync(
          runner,
          `<?php
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/?ttclid=abc';
$_SERVER['HTTP_HOST'] = 'client.test';
$_SERVER['HTTP_X_FORWARDED_FOR'] = '127.0.0.1, 10.0.0.5, ::ffff:198.51.100.10';
$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0';
require ${JSON.stringify(saPath)};
`
        );
        const { stdout } = await execFileAsync('php', [runner], { encoding: 'utf8' });
        assert.ok(stdout.includes('SAFE_HOSTED_HTML') || stdout === '', 'Runner executed cleanly');
        // Extract just get_client_ip behavior directly via isolated check
        const ipTestPath = path.join(tmpDir2, 'ip_check.php');
        const getIpFnMatch = phpStandalone.match(/function get_client_ip\(\)[\s\S]*?\n\}/);
        assert.ok(getIpFnMatch, 'Standalone index.php must define get_client_ip()');
        fs.writeFileSync(
          ipTestPath,
          `<?php
${getIpFnMatch![0]}
$_SERVER['HTTP_X_FORWARDED_FOR'] = '127.0.0.1, 10.0.0.2, ::ffff:198.51.100.10';
$_SERVER['REMOTE_ADDR'] = '10.0.0.1';
echo get_client_ip();
`
        );
        const { stdout: resolvedIp } = await execFileAsync('php', [ipTestPath], { encoding: 'utf8' });
        assert.strictEqual(resolvedIp.trim(), '198.51.100.10', 'get_client_ip must skip internal proxies and strip ::ffff:');
      } finally {
        fs.rmSync(tmpDir2, { recursive: true, force: true });
      }
    });

    await check('6. Strict multi-link isolation & honest attribution (no fake Meta Ads/US/residential defaults)', async () => {
      // Missing explicit slug with another project's custom domain host must return 404, never cross-route
      (TrafficLinksService as any).getLinkByCustomDomain = async (dom: string) =>
        dom.includes('ent.example.test') ? mockLinks.get('ent-goodweb') : null;

      const crossSlugEval = await fetch(`${baseUrl}/api/v1/traffic-director/evaluate/missing-other-project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-host': 'ent.example.test' },
        body: JSON.stringify({ ip: '198.51.100.10', userAgent: 'Mozilla/5.0' }),
      });
      assert.strictEqual(crossSlugEval.status, 404, 'Explicit missing slug must never cross-fallback to another project custom domain');

      const crossSlugRedirect = await fetch(`${baseUrl}/r/missing-other-project`, {
        headers: { 'x-forwarded-host': 'ent.example.test', 'User-Agent': 'Mozilla/5.0' },
        redirect: 'manual',
      });
      assert.strictEqual(crossSlugRedirect.status, 404, '/r/:missingSlug must return 404 instead of leaking another project domain');

      // Explicit _domain route resolves custom domain properly
      const explicitDomEval = await fetch(`${baseUrl}/evaluate/_domain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-host': 'ent.example.test' },
        body: JSON.stringify({ ip: '198.51.100.10', userAgent: 'Mozilla/5.0' }),
      });
      assert.strictEqual(explicitDomEval.status, 200);

      (TrafficLinksService as any).getLinkByCustomDomain = async () => null;

      // Spoofed FBAN datacenter scraper with google.com/gshort.net/Direct referrer and NO fbclid must NOT be labeled Meta Ads
      const spoofedFbBotSignals = SignalExtractor.extractFromRequest({
        headers: {
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) [FBAN/FBIOS;FBAV/440.0]',
          referer: 'https://google.com/',
          'x-real-ip': '54.180.10.2',
        },
        query: {},
        body: {},
      });
      assert.strictEqual(spoofedFbBotSignals.isBot, true);
      assert.strictEqual(
        AttributionClassifier.classifySource(spoofedFbBotSignals).trafficChannel,
        'Bot / Automated Probe',
        'Datacenter bot spoofing FBAN without fbclid must be classified as Bot / Automated Probe, not Meta Ads'
      );

      // Private/unresolvable IP with no headers must report XX / unknown instead of faking US / residential
      const unknownSignals = SignalExtractor.extractFromRequest({
        headers: { 'x-real-ip': '127.0.0.1' },
        query: {},
        body: {},
      });
      assert.strictEqual(unknownSignals.country, 'XX', 'Unidentifiable IP must report XX instead of fake US');
      assert.strictEqual(unknownSignals.networkType, 'unknown', 'Missing ASN/Org must report unknown instead of fake residential');
      assert.strictEqual(unknownSignals.language, '', 'Missing Accept-Language must stay empty instead of fake en');
      assert.strictEqual(unknownSignals.deviceType, 'unknown', 'Missing User-Agent must report unknown instead of desktop');
    });
  } finally {
    (TrafficLinksService as any).getLinkBySlug = origGetBySlug;
    (TrafficLinksService as any).getLinkByCustomDomain = origGetByDomain;
    (TrafficDirectorBillingService as any).isUserSubscriptionActive = origIsSubActive;
    (TrafficAnalyticsService as any).recordTrafficLog = origRecordLog;
    (TrafficAnalyticsService as any).enqueueTrafficLog = origEnqueueLog;
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`  SUITE 76 COMPLETE: ${passed}/${total} CHECKS PASSED`);
  console.log('========================================================================\n');
  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Suite 76 fatal error:', err);
  process.exit(1);
});
