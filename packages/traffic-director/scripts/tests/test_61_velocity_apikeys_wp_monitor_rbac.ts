import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import zlib from 'zlib';
import {
  ClientShieldGenerator,
  ClickVelocityService,
  DecisionEngine,
  DeveloperApiKeyService,
  DestinationHealthMonitorService,
  SignalExtractor,
  TrafficAssessmentEngine,
  WordPressPluginBuilderService,
  WorkspaceRbacService,
} from '../../src/index';

console.log('========================================================================');
console.log('  TEST SUITE 61: VELOCITY, API KEYS, WP ZIP, HEALTH MONITOR & RBAC      ');
console.log('========================================================================\n');

let passedTests = 0;
let totalTests = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✅ [PASS] ${name}`);
    passedTests++;
  } catch (err: any) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err?.message || err}`);
    process.exitCode = 1;
  }
}

async function main() {
  await runTest('ClickVelocityService normalizes IPv4/IPv6 + tracks /24 & /64 subnet bursts', () => {
    ClickVelocityService.resetForTests();
    const linkId = 'vel_link_1';

    // Hit 12 times from equivalent IPv6 representations -> must aggregate under 1 canonical bucket
    let last: any;
    for (let i = 0; i < 12; i++) {
      const ipVariant = i % 2 === 0 ? '2001:db8:abcd::1' : '2001:0db8:abcd:0000:0000:0000:0000:0001';
      last = ClickVelocityService.recordAndInspect(linkId, ipVariant);
    }
    assert.strictEqual(last.ipClicks1m, 12);
    assert.strictEqual(last.ipClicks24h, 12);
    assert.strictEqual(last.isBurst, true);
    assert.strictEqual(last.subnetKey, '2001:0db8:abcd:0000::/64');

    const signals = SignalExtractor.extractFromRequest({
      headers: { 'user-agent': 'Mozilla/5.0' },
      socket: { remoteAddress: '2001:db8:abcd::1' },
    } as any);
    signals.ipClicks1m = last.ipClicks1m;
    signals.ipClicks24h = last.ipClicks24h;
    signals.subnetClicks1m = last.subnetClicks1m;

    const assessment = TrafficAssessmentEngine.assess(signals);
    assert.ok(assessment.signals.behavior >= 45, `Expected behavioral risk elevation, got ${assessment.signals.behavior}`);
    assert.ok(assessment.reasons.some((r) => r.includes('hits/min')));

    const capResult = DecisionEngine.evaluate(
      {
        id: linkId,
        fallbackUrl: 'https://safe.example.com',
        isActive: true,
        maxClicksPerIpMinute: 5,
        rules: [
          {
            id: 'r1',
            name: 'Target',
            priority: 1,
            isActive: true,
            destinationUrl: 'https://offer.example.com',
            actionType: 'redirect_302',
            conditions: [],
          },
        ],
      },
      signals
    );
    assert.strictEqual(capResult.isFallback, true);
    assert.ok(capResult.matchedRuleName?.includes('Frequency Cap'));
  });

  await runTest('DeveloperApiKeyService hashes secrets, validates scopes, and supports revocation', async () => {
    DeveloperApiKeyService.resetForTests();
    const { key, secret } = await DeveloperApiKeyService.createKey('tenant_dev_1', {
      name: 'WordPress Origin',
      scopes: ['evaluate:read', 'postbacks:write'],
    });

    assert.ok(secret.startsWith('td_live_'));
    assert.ok(!JSON.stringify(key).includes(secret), 'Raw secret must never be returned in list/metadata object');

    const authOk = await DeveloperApiKeyService.authenticate(secret, 'postbacks:write');
    assert.strictEqual(authOk?.userId, 'tenant_dev_1');

    const authDeniedScope = await DeveloperApiKeyService.authenticate(secret, 'links:write');
    assert.strictEqual(authDeniedScope, null, 'Missing scope must deny access');

    await DeveloperApiKeyService.revokeKey('tenant_dev_1', key.id);
    const authRevoked = await DeveloperApiKeyService.authenticate(secret);
    assert.strictEqual(authRevoked, null, 'Revoked key must fail authentication');
  });

  await runTest('WordPressPluginBuilderService emits valid PKZIP with DONOTCACHEPAGE & CRC32 intact', () => {
    const { filename, buffer } = WordPressPluginBuilderService.buildPluginZip({
      slug: 'summer-promo',
      linkName: "Summer's Campaign",
      evaluateUrl: 'https://edge.example.com/evaluate/summer-promo',
      apiKeyPlaceholder: 'td_live_demo_key_12345',
    });

    assert.strictEqual(filename, '180-td-summer-promo-wp-plugin.zip');
    // PKZIP local header magic
    assert.strictEqual(buffer.readUInt32LE(0), 0x04034b50);
    // EOCD signature near tail
    assert.ok(buffer.includes(Buffer.from([0x50, 0x4b, 0x05, 0x06])));
    const textView = buffer.toString('utf8');
    assert.ok(textView.includes('180-traffic-director/180-traffic-director.php'));
    assert.ok(textView.includes("define('DONOTCACHEPAGE', true)"));
    assert.ok(textView.includes("Summer\\'s Campaign"), 'Single quotes in link name must be escaped cleanly in PHP');

    // Verify first entry CRC32 matches zlib.crc32
    const nameLen = buffer.readUInt16LE(26);
    const compSize = buffer.readUInt32LE(18);
    const expectedCrc = buffer.readUInt32LE(14);
    const fileSlice = buffer.subarray(30 + nameLen, 30 + nameLen + compSize);
    assert.strictEqual(zlib.crc32(fileSlice), expectedCrc, 'PKZIP CRC32 must match uncompressed payload');

    const wpPhpText = fileSlice.toString('utf8');
    assert.ok(wpPhpText.includes('TD_EDGE_PROXY_URL'), 'WP plugin must include proxy stream constant');
    assert.ok(wpPhpText.includes('sec-ch-ua'), 'WP plugin must forward client hint headers');
    assert.ok(wpPhpText.includes('js_replace'), 'WP plugin must support js_replace action');
    assert.ok(wpPhpText.includes('queryParams'), 'WP plugin must forward queryParams');

    // Verify PHP syntax & simulated WordPress runtime execution when php CLI is present
    let hasPhp = false;
    try {
      execFileSync('php', ['-v'], { stdio: 'ignore' });
      hasPhp = true;
    } catch {}

    if (hasPhp) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-wp-test-'));
      try {
        const wpPath = path.join(tmpDir, '180-traffic-director.php');
        const standalonePath = path.join(tmpDir, 'index.php');
        const hookPath = path.join(tmpDir, 'hook.php');
        fs.writeFileSync(wpPath, wpPhpText);
        fs.writeFileSync(
          standalonePath,
          ClientShieldGenerator.generateStandalonePhpFile({
            slug: 'summer-promo',
            apiBaseUrl: 'https://180trafficdirector.pro',
            safePageSourceMode: 'local_file',
            safePageLocalPath: 'safe.html',
            fallbackUrl: 'https://safe.example.com',
          })
        );
        fs.writeFileSync(
          hookPath,
          ClientShieldGenerator.generateWordPressPhpSnippet({
            slug: 'summer-promo',
            apiBaseUrl: 'https://180trafficdirector.pro',
          })
        );

        execFileSync('php', ['-l', wpPath], { stdio: 'pipe' });
        execFileSync('php', ['-l', standalonePath], { stdio: 'pipe' });
        execFileSync('php', ['-l', hookPath], { stdio: 'pipe' });

        // Simulate WordPress template_redirect callback for whitelisted IP (302) and fallback
        const simScript = `<?php
$GLOBALS['__td_events'] = [];
function add_action($hook, $fn, $prio = 10) { $GLOBALS['__td_cb'] = $fn; }
function add_filter($hook, $fn, $prio = 10) {}
function is_admin() { return false; }
function wp_doing_ajax() { return false; }
function wp_doing_cron() { return false; }
function nocache_headers() {}
function is_ssl() { return true; }
function wp_json_encode($v) { return json_encode($v); }
function is_wp_error($v) { return false; }
function wp_remote_retrieve_response_code($r) { return $r['code']; }
function wp_remote_retrieve_body($r) { return $r['body']; }
function status_header($c) { $GLOBALS['__td_events'][] = 'STATUS:' . $c; }
function esc_url_raw($u) { return $u; }
function wp_redirect($u, $s = 302, $by = '') { echo 'REDIRECT:' . $s . ':' . $u . PHP_EOL; }
function wp_remote_post($url, $args) {
  $p = json_decode($args['body'], true);
  if (($p['ip'] ?? '') === '152.59.198.63') {
    return ['code' => 200, 'body' => json_encode(['success' => true, 'route' => 'target', 'destinationUrl' => 'https://op.corpcentral.in/?go=ca5f541a', 'actionType' => 'redirect_302'])];
  }
  return ['code' => 200, 'body' => json_encode(['success' => true, 'route' => 'fallback'])];
}
function wp_remote_get($url, $args) { return ['code' => 404, 'body' => '']; }
define('ABSPATH', '/tmp/');
require '${wpPath.replace(/\\/g, '/')}';
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/?ttclid=abc';
$_SERVER['HTTP_HOST'] = 'clientsite.com';
$_SERVER['REMOTE_ADDR'] = '152.59.198.63';
$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0';
$GLOBALS['__td_cb']();
`;
        const simPath = path.join(tmpDir, 'sim.php');
        fs.writeFileSync(simPath, simScript);
        const simOut = execFileSync('php', [simPath], { encoding: 'utf8' }).trim();
        assert.strictEqual(simOut, 'REDIRECT:302:https://op.corpcentral.in/?go=ca5f541a', 'Simulated WP plugin must redirect whitelisted IP to target');

        // Verify fallback does not redirect and fails open cleanly to WordPress page
        const fallbackSim = simScript.replace("'152.59.198.63'", "'198.51.100.77'");
        const fallbackPath = path.join(tmpDir, 'sim_fallback.php');
        fs.writeFileSync(fallbackPath, fallbackSim);
        const fallbackOut = execFileSync('php', [fallbackPath], { encoding: 'utf8' }).trim();
        assert.strictEqual(fallbackOut, '', 'Fallback route must stay on WordPress page without redirecting');

        // Verify Standalone index.php executes local PHP target (inde.php) in global scope & sends CDN no-store headers
        const standaloneSrc = fs.readFileSync(standalonePath, 'utf8');
        assert.ok(standaloneSrc.includes("include $GLOBALS['__td_local_include']"), 'Standalone index.php must include PHP targets in global top-level scope');
        assert.ok(standaloneSrc.includes('Cloudflare-CDN-Cache-Control: no-store'), 'Standalone index.php must emit Cloudflare-CDN-Cache-Control: no-store');
        assert.ok(wpPhpText.includes('Cloudflare-CDN-Cache-Control: no-store'), 'WP plugin must emit Cloudflare-CDN-Cache-Control: no-store');

        // Simulate WP plugin serving hosted Safe Page on fallback and letting WP render natively on local_file target
        const wpSafeFallbackSim = `<?php
function add_action($hook, $fn, $prio = 10) { $GLOBALS['__td_cb'] = $fn; }
function add_filter($hook, $fn, $prio = 10) {}
function is_admin() { return false; }
function wp_doing_ajax() { return false; }
function wp_doing_cron() { return false; }
function nocache_headers() {}
function is_ssl() { return true; }
function wp_json_encode($v) { return json_encode($v); }
function is_wp_error($v) { return false; }
function wp_remote_retrieve_response_code($r) { return $r['code']; }
function wp_remote_retrieve_body($r) { return $r['body']; }
function status_header($c) {}
function esc_url_raw($u) { return $u; }
function wp_redirect($u, $s = 302, $by = '') { echo 'REDIRECT:' . $u; }
function wp_remote_post($url, $args) {
  $p = json_decode($args['body'], true);
  if (($p['ip'] ?? '') === '152.59.198.63') {
    return ['code' => 200, 'body' => json_encode(['success' => true, 'route' => 'target', 'targetSourceMode' => 'local_file', 'targetLocalPath' => 'inde.php', 'destinationUrl' => 'https://op.corpcentral.in/?go=ca5f541a'])];
  }
  return ['code' => 200, 'body' => json_encode(['success' => true, 'route' => 'fallback', 'safePageSourceMode' => 'hosted_html', 'safePageHostedUrl' => 'https://180trafficdirector.pro/r/_proxy/safe/goodweb'])];
}
function wp_remote_get($url, $args) {
  if (strpos($url, '/r/_proxy/safe/goodweb') !== false) {
    return ['code' => 200, 'body' => 'SAFE_HOSTED_HTML_OK'];
  }
  return ['code' => 404, 'body' => ''];
}
define('ABSPATH', '/tmp/');
require '${wpPath.replace(/\\/g, '/')}';
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = '/?go=ca5f541a';
$_SERVER['HTTP_HOST'] = 'op.corpcentral.in';
$_SERVER['REMOTE_ADDR'] = '157.240.1.35';
$_SERVER['HTTP_USER_AGENT'] = 'facebookexternalhit/1.1';
$GLOBALS['__td_cb']();
`;
        const wpSafeSimPath = path.join(tmpDir, 'sim_wp_safe.php');
        fs.writeFileSync(wpSafeSimPath, wpSafeFallbackSim);
        const wpSafeOut = execFileSync('php', [wpSafeSimPath], { encoding: 'utf8' }).trim();
        assert.strictEqual(wpSafeOut, 'SAFE_HOSTED_HTML_OK', 'WP plugin must serve hosted Safe Page HTML on fallback when configured');

        const wpLocalTargetSim = wpSafeFallbackSim.replace("'157.240.1.35'", "'152.59.198.63'").replace("'facebookexternalhit/1.1'", "'Mozilla/5.0'");
        const wpLocalSimPath = path.join(tmpDir, 'sim_wp_target.php');
        fs.writeFileSync(wpLocalSimPath, wpLocalTargetSim);
        const wpLocalOut = execFileSync('php', [wpLocalSimPath], { encoding: 'utf8' }).trim();
        assert.strictEqual(wpLocalOut, '', 'WP plugin must allow WordPress to render natively when targetSourceMode is local_file PHP');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  });

  await runTest('DestinationHealthMonitorService blocks SSRF webhooks and signs alerts cleanly', async () => {
    DestinationHealthMonitorService.resetForTests();

    await assert.rejects(
      () => DestinationHealthMonitorService.addWebhook('tenant_1', { name: 'Bad', url: 'http://169.254.169.254/latest' }),
      /SSRF/
    );

    const ssrfHealth = await DestinationHealthMonitorService.checkDestinationHealth('link_ssrf', 'http://127.0.0.1:4005/health');
    assert.strictEqual(ssrfHealth.status, 'down');
    assert.ok(ssrfHealth.error?.includes('SSRF'));

    // Spin up local HTTP receiver simulating an external public webhook endpoint using custom signature verification
    let receivedSig = '';
    let receivedBody = '';
    const srv = http.createServer((req, res) => {
      receivedSig = String(req.headers['x-td-alert-signature'] || '');
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        receivedBody = Buffer.concat(chunks).toString('utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      });
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const port = (srv.address() as any).port;

    try {
      // Register webhook against public HTTPS URL, then verify real HMAC-SHA256 dispatch over loopback test transport
      const { webhook } = await DestinationHealthMonitorService.addWebhook('tenant_1', {
        name: 'Signed Webhook Check',
        url: 'https://hooks.slack.com/services/T000/B000/TEST',
        channel: 'slack',
        events: ['DESTINATION_DOWN'],
      });
      const dispatchRes = await DestinationHealthMonitorService.dispatchAlert(
        'tenant_1',
        { eventType: 'DESTINATION_DOWN', linkId: 'link_down', details: { statusCode: 502 } },
        async (_url, init) => {
          const r = await fetch(`http://127.0.0.1:${port}/hook`, {
            method: init.method,
            headers: init.headers,
            body: init.body,
          });
          return { status: r.status };
        }
      );
      assert.strictEqual(dispatchRes.sent, 1);
      assert.strictEqual(dispatchRes.failed, 0);
      assert.ok(receivedBody.includes('DESTINATION_DOWN'));
      const expectedSig = crypto.createHmac('sha256', webhook.secretHash).update(receivedBody).digest('hex');
      assert.strictEqual(receivedSig, expectedSig, 'Webhook HMAC signature must verify cleanly');
    } finally {
      srv.close();
    }
  });

  await runTest('WorkspaceRbacService manages tenant-isolated team seats and role permissions', async () => {
    WorkspaceRbacService.resetForTests();

    const m1 = await WorkspaceRbacService.inviteMember('owner_a', {
      email: 'Buyer@Agency.com',
      role: 'buyer',
    });
    assert.strictEqual(m1.email, 'buyer@agency.com');
    assert.strictEqual(WorkspaceRbacService.hasPermission(m1.role, 'rules:write'), true);
    assert.strictEqual(WorkspaceRbacService.hasPermission(m1.role, 'billing:manage'), false);

    const listB = await WorkspaceRbacService.listMembers('owner_b');
    assert.strictEqual(listB.length, 0, 'Tenant B must not see Tenant A members');

    const updated = await WorkspaceRbacService.updateMemberRole('owner_a', m1.id, 'analyst');
    assert.strictEqual(updated.role, 'analyst');
    assert.strictEqual(WorkspaceRbacService.hasPermission(updated.role, 'rules:write'), false);

    await WorkspaceRbacService.removeMember('owner_a', m1.id);
    assert.strictEqual((await WorkspaceRbacService.listMembers('owner_a')).length, 0);
  });

  console.log('\n========================================================================');
  console.log(`  SUITE 61 COMPLETE: ${passedTests}/${totalTests} TESTS PASSED ✅`);
  console.log('========================================================================\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
