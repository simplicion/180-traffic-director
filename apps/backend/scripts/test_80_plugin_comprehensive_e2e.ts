/**
 * SUITE 80: Comprehensive .zip Plugin Capability & Compatibility E2E Verification
 *
 * Tests the generated `180-traffic-director.php` plugin archive end-to-end under
 * real PHP 8.2.35 against a live Express DecisionEngine server:
 *  - PKZIP CRC-32 & archive structure
 *  - `php -l` syntax lint & direct ABSPATH guard
 *  - WP Admin / AJAX / Cron / REST / POST / Login / Static Asset bypasses
 *  - DONOTCACHEPAGE + wp_headers Cloudflare/LiteSpeed anti-cache headers
 *  - Clean IPv4 extraction (::ffff: stripping, private proxy IP skipping)
 *  - Bot / Fallback handling (local_file, hosted_html, proxy_safe_page, native WP, traversal block)
 *  - Target routing + Auto-Pixel Injection (`wp_head` & `td_inject_pixel_into_html`)
 *  - Same-host `www`/apex loop guard, `js_replace`, `301`/`302`/`307`, `403`, and fail-open behavior
 */

import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import http from 'node:http';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import express from 'express';
import { ClientShieldGenerator, DecisionEngine, WordPressPluginBuilderService } from '@workspace/traffic-director';

const execFileAsync = promisify(execFile);

let passed = 0;
function ok(label: string) {
  passed++;
  console.log(`  ✅ [PASS] ${label}`);
}

async function runSuite80() {
  console.log('\n========================================================================');
  console.log('  SUITE 80: 180 PLUGIN (.ZIP v1.4) COMPREHENSIVE PHP 8.2 E2E BATTERY');
  console.log('========================================================================\n');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-suite80-wp-'));
  let server: http.Server | null = null;

  try {
    // Prepare mock public HTML files & sensitive config file that MUST NOT be readable via traversal
    fs.writeFileSync(
      path.join(tmpDir, 'safe.html'),
      '<!DOCTYPE html><html><head><title>Safe</title></head><body><h1>LOCAL_SAFE_PAGE</h1></body></html>',
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpDir, 'offer.html'),
      '<!DOCTYPE html><html><head><title>Offer</title></head><body><h1>LOCAL_OFFER_PAGE</h1></body></html>',
      'utf8'
    );
    fs.writeFileSync(path.join(tmpDir, 'wp-config.php'), '<?php // SECRET_DB_PASSWORD', 'utf8');

    let nextEvalOverride: Record<string, any> | null = null;
    let evalCallCount = 0;

    const app = express();
    app.use(express.json());

    app.post('/api/v1/traffic-director/evaluate/:slug', (req, res) => {
      evalCallCount++;
      const ip = String(req.body?.ip || '');
      const ua = String(req.body?.userAgent || '');

      if (nextEvalOverride) {
        const override = nextEvalOverride;
        nextEvalOverride = null;
        return res.json({ success: true, ...override });
      }

      // Exercise DecisionEngine for standard human vs bot verification
      const mockLink: any = {
        id: 'link_80',
        slug: req.params.slug,
        userId: 'user_80',
        fallbackUrl: 'https://safe-page.internal',
        defaultAction: 'fallback',
        isActive: true,
        shieldMode: 'server',
        integrationMode: 'wordpress_plugin',
        filterBots: true,
        filterDatacenter: true,
        filterSpyServices: true,
        filterVpnProxy: true,
        allowedIps: JSON.stringify(['198.51.100.44']),
        rules: [
          {
            id: 'rule_80',
            name: 'Human Buyers',
            isActive: true,
            priority: 1,
            actionType: 'redirect_302',
            destinationUrl: 'https://offer.example.net/deal',
            conditions: JSON.stringify([{ field: 'country', operator: 'in', value: ['IN', 'US'] }]),
          },
        ],
      };

      const isBot = /facebookexternalhit|curl|bot/i.test(ua);
      const decision = DecisionEngine.evaluate(mockLink, {
        ipAddress: ip,
        userAgent: ua,
        referrer: '',
        headers: {},
        queryParams: {},
        isBot,
        networkType: isBot ? 'datacenter' : 'residential',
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

      return res.json({
        success: true,
        route: decision.isFallback ? 'fallback' : 'target',
        destinationUrl: decision.destinationUrl,
        actionType: decision.actionType,
        pixelScriptUrl: decision.isFallback ? '' : `${baseUrl}/pixel/${req.params.slug}.js`,
      });
    });

    app.get('/hosted-safe', (_req, res) => {
      res.status(200).send('<!DOCTYPE html><html><head></head><body>HOSTED_SAFE_OK</body></html>');
    });

    app.get('/hosted-offer', (_req, res) => {
      res.status(200).send('<!DOCTYPE html><html><head></head><body>HOSTED_OFFER_OK</body></html>');
    });

    app.get('/r/_proxy/stream', (req, res) => {
      const target = String(req.query.url || '');
      if (target.includes('safe-upstream')) {
        return res.status(200).send('<!DOCTYPE html><html><head></head><body>PROXY_SAFE_OK</body></html>');
      }
      return res.status(200).send('<!DOCTYPE html><html><head></head><body>PROXY_TARGET_OK</body></html>');
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server!.address() as any;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Build ZIP & verify PKZIP CRC-32 + entries + php -l
    const { filename, buffer } = WordPressPluginBuilderService.buildPluginZip({
      slug: 'plugin-e2e',
      linkName: 'Plugin Capability Test',
      evaluateUrl: `${baseUrl}/api/v1/traffic-director/evaluate/plugin-e2e`,
      proxyStreamUrl: `${baseUrl}/r/_proxy/stream`,
    });
    assert.strictEqual(filename, '180-td-plugin-e2e-wp-plugin.zip');

    // Parse stored entries sequentially from Local File Headers
    const extracted: Record<string, Buffer> = {};
    let ptr = 0;
    while (ptr + 30 <= buffer.length && buffer.readUInt32LE(ptr) === 0x04034b50) {
      const crc = buffer.readUInt32LE(ptr + 14);
      const size = buffer.readUInt32LE(ptr + 18);
      const nLen = buffer.readUInt16LE(ptr + 26);
      const eLen = buffer.readUInt16LE(ptr + 28);
      const entryName = buffer.subarray(ptr + 30, ptr + 30 + nLen).toString('utf8');
      const dataStart = ptr + 30 + nLen + eLen;
      const slice = buffer.subarray(dataStart, dataStart + size);
      assert.strictEqual(zlib.crc32(slice), crc, `CRC-32 mismatch for ${entryName}`);
      extracted[entryName] = slice;
      ptr = dataStart + size;
    }
    assert.ok(extracted['180-traffic-director/180-traffic-director.php'], 'Missing main plugin PHP file');
    assert.ok(extracted['180-traffic-director/readme.txt'], 'Missing readme.txt in plugin archive');

    const pluginPhpPath = path.join(tmpDir, '180-traffic-director.php');
    fs.writeFileSync(pluginPhpPath, extracted['180-traffic-director/180-traffic-director.php']);
    execFileSync('php', ['-l', pluginPhpPath], { stdio: 'pipe' });

    // Direct execution without ABSPATH exits cleanly (status 0, no output)
    const { stdout: directOut } = await execFileAsync('php', [pluginPhpPath], { encoding: 'utf8' });
    assert.strictEqual(directOut, '');
    ok('1. PKZIP CRC-32 validation, php -l syntax check & ABSPATH security guard');

    // Build shared WordPress stub harness
    const runPluginScenario = async (opts: {
      admin?: boolean;
      ajax?: boolean;
      cron?: boolean;
      rest?: boolean;
      method?: string;
      uri?: string;
      host?: string;
      ipHeaders?: Record<string, string>;
      ua?: string;
      evalUrlOverride?: string;
      runWpHead?: boolean;
    }): Promise<{ stdout: string; wpHeadersJson: string; evalIp: string }> => {
      const harnessPhp = `<?php
$GLOBALS['__td_actions'] = [];
$GLOBALS['__td_filters'] = [];
$GLOBALS['__td_eval_ip'] = '';
function add_action($hook, $fn, $prio = 10) { $GLOBALS['__td_actions'][$hook][] = [$prio, $fn]; }
function add_filter($hook, $fn, $prio = 10) { $GLOBALS['__td_filters'][$hook][] = $fn; }
function is_admin() { return ${opts.admin ? 'true' : 'false'}; }
function wp_doing_ajax() { return ${opts.ajax ? 'true' : 'false'}; }
function wp_doing_cron() { return ${opts.cron ? 'true' : 'false'}; }
function is_feed() { return false; }
function is_robots() { return false; }
function is_favicon() { return false; }
function nocache_headers() {}
function is_ssl() { return true; }
function wp_json_encode($v) { return json_encode($v); }
function is_wp_error($v) { return is_array($v) && !empty($v['err']); }
function wp_remote_retrieve_response_code($r) { return $r['code'] ?? 0; }
function wp_remote_retrieve_body($r) { return $r['body'] ?? ''; }
function status_header($c) { echo "__STATUS:$c\\n"; }
function esc_url($u) { return htmlspecialchars($u, ENT_QUOTES, 'UTF-8'); }
function esc_url_raw($u) { return $u; }
function wp_redirect($u, $s = 302, $by = '') { echo "__REDIRECT:$s:$u\\n"; }
function wp_remote_post($url, $args) {
  $dec = json_decode($args['body'], true);
  $GLOBALS['__td_eval_ip'] = $dec['ip'] ?? '';
  ${opts.evalUrlOverride === 'FAIL' ? "return ['err' => 'timeout'];" : ''}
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
${opts.rest ? "define('REST_REQUEST', true);" : ''}
define('ABSPATH', ${JSON.stringify(tmpDir + '/')});
require ${JSON.stringify(pluginPhpPath)};

$_SERVER['REQUEST_METHOD'] = ${JSON.stringify(opts.method || 'GET')};
$_SERVER['REQUEST_URI'] = ${JSON.stringify(opts.uri || '/landing/')};
$_SERVER['HTTP_HOST'] = ${JSON.stringify(opts.host || 'client.example.com')};
$_SERVER['HTTP_USER_AGENT'] = ${JSON.stringify(opts.ua || 'Mozilla/5.0 (iPhone)')};
${Object.entries(opts.ipHeaders || {})
  .map(([k, v]) => `$_SERVER[${JSON.stringify(k)}] = ${JSON.stringify(v)};`)
  .join('\n')}

// Execute template_redirect hook in a shutdown marker
register_shutdown_function(function () {
  $hdrs = [];
  if (!empty($GLOBALS['__td_filters']['wp_headers'])) {
    foreach ($GLOBALS['__td_filters']['wp_headers'] as $fn) {
      $hdrs = $fn($hdrs);
    }
  }
  echo "\\n__WP_HEADERS:" . json_encode($hdrs) . "\\n__EVAL_IP:" . $GLOBALS['__td_eval_ip'];
});

foreach ($GLOBALS['__td_actions']['template_redirect'] as $entry) {
  $entry[1]();
}
${
  opts.runWpHead
    ? `if (!empty($GLOBALS['__td_actions']['wp_head'])) {
         foreach ($GLOBALS['__td_actions']['wp_head'] as $entry) { $entry[1](); }
       }`
    : ''
}
`;
      const simFile = path.join(tmpDir, `sim_${Math.random().toString(36).slice(2)}.php`);
      fs.writeFileSync(simFile, harnessPhp, 'utf8');
      const { stdout } = await execFileAsync('php', [simFile], { encoding: 'utf8' });
      const hdrMatch = stdout.match(/__WP_HEADERS:([^\n]+)/);
      const ipMatch = stdout.match(/__EVAL_IP:([^\n]*)/);
      return {
        stdout: stdout.replace(/\n__WP_HEADERS:[\s\S]*$/, '').trim(),
        wpHeadersJson: hdrMatch ? hdrMatch[1] : '{}',
        evalIp: ipMatch ? ipMatch[1].trim() : '',
      };
    };

    // 2. Verify all WP/WooCommerce lifecycle bypasses do zero DecisionEngine calls
    evalCallCount = 0;
    await runPluginScenario({ admin: true });
    await runPluginScenario({ ajax: true });
    await runPluginScenario({ cron: true });
    await runPluginScenario({ rest: true });
    await runPluginScenario({ method: 'POST', uri: '/checkout/' });
    await runPluginScenario({ uri: '/wp-login.php' });
    await runPluginScenario({ uri: '/wp-json/wc/v3/orders' });
    await runPluginScenario({ uri: '/wp-content/themes/main.css' });
    await runPluginScenario({ uri: '/assets/banner.webp' });
    assert.strictEqual(evalCallCount, 0, `Lifecycle bypasses should make 0 eval calls, made ${evalCallCount}`);
    ok('2. WP Admin / AJAX / Cron / REST / POST checkout / wp-login / static assets bypass cleanly');

    // 3. Anti-cache wp_headers filter & Clean IPv4 extraction (skip private proxies, strip ::ffff:)
    const rIp = await runPluginScenario({
      ipHeaders: {
        HTTP_CF_CONNECTING_IP: '10.0.0.5',
        HTTP_X_FORWARDED_FOR: '127.0.0.1, ::ffff:198.51.100.44',
      },
      host: 'client.example.com',
    });
    const parsedHdrs = JSON.parse(rIp.wpHeadersJson);
    assert.strictEqual(parsedHdrs['Cloudflare-CDN-Cache-Control'], 'no-store');
    assert.strictEqual(parsedHdrs['CDN-Cache-Control'], 'no-store');
    assert.strictEqual(parsedHdrs['X-LiteSpeed-Cache-Control'], 'no-cache');
    assert.strictEqual(rIp.evalIp, '198.51.100.44');
    ok('3. Anti-cache wp_headers + clean public IPv4 resolution (strips ::ffff:, skips private IPs)');

    // 4. Bot fallback handling & path traversal refusal
    nextEvalOverride = { route: 'fallback', safePageSourceMode: 'local_file', safePageLocalPath: 'safe.html' };
    const rSafeLocal = await runPluginScenario({});
    assert.ok(rSafeLocal.stdout.includes('LOCAL_SAFE_PAGE'));
    assert.ok(!rSafeLocal.stdout.includes('/pixel/'), 'Bot Safe Page must never contain Pixel script');

    nextEvalOverride = { route: 'fallback', safePageSourceMode: 'local_file', safePageLocalPath: '../../wp-config.php' };
    const rTraversal = await runPluginScenario({});
    assert.ok(!rTraversal.stdout.includes('SECRET_DB_PASSWORD'), 'Plugin must block .php / traversal reads');

    nextEvalOverride = { route: 'fallback', safePageSourceMode: 'hosted_html', safePageHostedUrl: `${baseUrl}/hosted-safe` };
    const rHostedSafe = await runPluginScenario({});
    assert.ok(rHostedSafe.stdout.includes('HOSTED_SAFE_OK'));

    nextEvalOverride = {
      route: 'fallback',
      safePageSourceMode: 'url',
      actionType: 'proxy_safe_page',
      destinationUrl: 'https://safe-upstream.example.com',
    };
    const rProxySafe = await runPluginScenario({});
    assert.ok(rProxySafe.stdout.includes('PROXY_SAFE_OK'));
    ok('4. Bot fallback (local_file, hosted_html, proxy_safe_page, traversal block) & zero Pixel leak');

    // 5. Target routing + Target-only Auto-Pixel Injection
    nextEvalOverride = {
      route: 'target',
      targetSourceMode: 'local_file',
      targetLocalPath: 'offer.html',
      pixelScriptUrl: `${baseUrl}/pixel/plugin-e2e.js`,
    };
    const rLocalOffer = await runPluginScenario({});
    assert.ok(rLocalOffer.stdout.includes('LOCAL_OFFER_PAGE'));
    assert.ok(rLocalOffer.stdout.includes(`<script src="${baseUrl}/pixel/plugin-e2e.js" async></script>\n</head>`));

    nextEvalOverride = {
      route: 'target',
      targetSourceMode: 'hosted_html',
      targetHostedUrl: `${baseUrl}/hosted-offer`,
      pixelScriptUrl: `${baseUrl}/pixel/plugin-e2e.js`,
    };
    const rHostedOffer = await runPluginScenario({});
    assert.ok(rHostedOffer.stdout.includes('HOSTED_OFFER_OK'));
    assert.ok(rHostedOffer.stdout.includes(`${baseUrl}/pixel/plugin-e2e.js`));

    nextEvalOverride = {
      route: 'target',
      targetSourceMode: 'url',
      actionType: 'proxy_target_offer',
      destinationUrl: 'https://target-upstream.example.com',
      pixelScriptUrl: `${baseUrl}/pixel/plugin-e2e.js`,
    };
    const rProxyOffer = await runPluginScenario({});
    assert.ok(rProxyOffer.stdout.includes('PROXY_TARGET_OK'));
    assert.ok(rProxyOffer.stdout.includes(`${baseUrl}/pixel/plugin-e2e.js`));

    // Same-host target -> wp_head injects Pixel with zero redirect loop
    nextEvalOverride = {
      route: 'target',
      targetSourceMode: 'url',
      actionType: 'redirect_302',
      destinationUrl: 'https://offer.example.net/promo',
      pixelScriptUrl: `${baseUrl}/pixel/plugin-e2e.js`,
    };
    const rSameHost = await runPluginScenario({ host: 'www.offer.example.net', runWpHead: true });
    assert.ok(!rSameHost.stdout.includes('__REDIRECT:'), 'Same-host must not redirect');
    assert.ok(rSameHost.stdout.includes(`${baseUrl}/pixel/plugin-e2e.js`), 'wp_head must auto-inject Pixel on same-host Target');
    ok('5. Target routing (local_file, hosted_html, proxy, same-host wp_head) + Auto-Pixel Injection');

    // 6. Redirect variants (301/302/307), js_replace, 403 block, and fail-open timeout parity
    nextEvalOverride = {
      route: 'target',
      actionType: 'redirect_307',
      destinationUrl: 'https://external-offer.example.com/go',
    };
    const r307 = await runPluginScenario({ host: 'mywp.example.com' });
    assert.ok(r307.stdout.includes('__REDIRECT:307:https://external-offer.example.com/go'));

    nextEvalOverride = {
      route: 'target',
      actionType: 'js_replace',
      destinationUrl: 'https://external-offer.example.com/js',
    };
    const rJs = await runPluginScenario({ host: 'mywp.example.com' });
    assert.ok(rJs.stdout.includes('window.location.replace'));

    nextEvalOverride = { route: 'fallback', defaultAction: 'block_403', responseStatus: 403 };
    const r403 = await runPluginScenario({});
    assert.ok(r403.stdout.includes('__STATUS:403'));

    const rFailOpen = await runPluginScenario({ evalUrlOverride: 'FAIL' });
    assert.strictEqual(rFailOpen.stdout, '', 'Fail-open must serve native site with 0 fatal errors');

    // Also lint copyable WP PHP hook snippet from ClientShieldGenerator
    const wpSnippet = ClientShieldGenerator.generateWordPressPhpSnippet({
      slug: 'plugin-e2e',
      apiBaseUrl: baseUrl,
    });
    const wpHookFile = path.join(tmpDir, 'wp_hook_snippet.php');
    fs.writeFileSync(wpHookFile, wpSnippet, 'utf8');
    execFileSync('php', ['-l', wpHookFile], { stdio: 'pipe' });
    ok('6. Redirect 307 / js_replace / HTTP 403 / Fail-Open + copyable PHP Hook lint');

    console.log(`\n========================================================================`);
    console.log(`  SUITE 80 COMPLETE: ${passed}/6 CHECKS PASSED`);
    console.log(`========================================================================\n`);
  } finally {
    if (server) await new Promise((resolve) => server!.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runSuite80().catch((err) => {
  console.error('\n❌ SUITE 80 FAILED:', err);
  process.exit(1);
});
