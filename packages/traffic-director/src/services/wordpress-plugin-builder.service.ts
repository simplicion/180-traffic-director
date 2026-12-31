/**
 * Generates an installable WordPress Plugin `.zip` package in-memory using pure PKZIP
 * STORE format (method 0 with CRC-32), avoiding third-party archive dependencies.
 *
 * The generated plugin embeds:
 * - Page cache bypass constants (`DONOTCACHEPAGE` + `Cache-Control: no-store`)
 * - Admin/login/REST bypass (`is_admin()`, wp-login, wp-json)
 * - Fast 1500ms fail-open evaluation against `/evaluate/:slug`
 * - Optional HMAC `x-td-edge-auth` + scoped `td_live_...` API key support
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoredZip(entries: Array<{ name: string; content: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const data = entry.content;
    const checksum = crc32(data);

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // compression method: 0 = STORED
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, data);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8
    centralHeader.writeUInt16LE(0, 10); // STORED
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function escapePhpSingleQuoted(val: string): string {
  return String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export class WordPressPluginBuilderService {
  static buildPluginZip(options: {
    slug: string;
    linkName: string;
    evaluateUrl: string;
    proxyStreamUrl?: string;
    safeHostedUrl?: string;
    apiKeyPlaceholder?: string;
    edgeSecret?: string;
  }): { filename: string; buffer: Buffer } {
    const cleanSlug = String(options.slug || 'smart-link').replace(/[^a-zA-Z0-9_-]/g, '-');
    const safeName = escapePhpSingleQuoted(options.linkName || cleanSlug);
    const safeSlug = escapePhpSingleQuoted(cleanSlug);
    const safeEvalUrl = escapePhpSingleQuoted(options.evaluateUrl);
    const inferredProxy = options.proxyStreamUrl
      ? options.proxyStreamUrl
      : options.evaluateUrl.replace(/\/(?:api\/v1\/traffic-director\/)?evaluate\/.*$/i, '/r/_proxy/stream');
    const safeProxyUrl = escapePhpSingleQuoted(inferredProxy);
    const inferredSafeHosted = options.safeHostedUrl
      ? options.safeHostedUrl
      : options.evaluateUrl.replace(/\/(?:api\/v1\/traffic-director\/)?evaluate\/.*$/i, `/r/_proxy/safe/${encodeURIComponent(cleanSlug)}`);
    const safeHostedUrl = escapePhpSingleQuoted(inferredSafeHosted);
    const safeApiKey = escapePhpSingleQuoted(options.apiKeyPlaceholder || '');

    const phpContent = `<?php
/**
 * Plugin Name: 180 Traffic Director Edge Connector (${safeName})
 * Description: Real-time server-side traffic evaluation, bot filtering, and dynamic routing connector for Smart Link "${safeSlug}".
 * Version: 1.4.0
 * Author: 180 Traffic Director
 */

if (!defined('ABSPATH')) {
  exit;
}

define('TD_EDGE_SLUG', '${safeSlug}');
define('TD_EDGE_EVAL_URL', '${safeEvalUrl}');
define('TD_EDGE_PROXY_URL', '${safeProxyUrl}');
define('TD_EDGE_SAFE_HOSTED_URL', '${safeHostedUrl}');
define('TD_EDGE_API_KEY', '${safeApiKey}');

if (function_exists('add_filter')) {
  add_filter('wp_headers', function ($headers) {
    if (defined('DONOTCACHEPAGE') && DONOTCACHEPAGE && is_array($headers)) {
      $headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0';
      $headers['Pragma'] = 'no-cache';
      $headers['CDN-Cache-Control'] = 'no-store';
      $headers['Cloudflare-CDN-Cache-Control'] = 'no-store';
      $headers['Surrogate-Control'] = 'no-store';
      $headers['X-LiteSpeed-Cache-Control'] = 'no-cache';
    }
    return $headers;
  }, 9999);

  add_action('wp_head', function () {
    if (!empty($GLOBALS['__td_inject_pixel_url'])) {
      $px = esc_url($GLOBALS['__td_inject_pixel_url']);
      if ($px !== '') {
        echo "\\n<script src=\\"" . $px . "\\" async></script>\\n";
      }
    }
  }, 2);
}

if (!function_exists('td_inject_pixel_into_html')) {
  function td_inject_pixel_into_html($html, $pixelUrl) {
    if (empty($pixelUrl) || empty($html)) return $html;
    if (strpos($html, $pixelUrl) !== false) return $html;
    $tag = '<script src="' . htmlspecialchars($pixelUrl, ENT_QUOTES, 'UTF-8') . '" async></script>';
    if (stripos($html, '</head>') !== false) {
      return preg_replace('/<\\/head>/i', $tag . "\\n</head>", $html, 1);
    }
    if (stripos($html, '</body>') !== false) {
      return preg_replace('/<\\/body>/i', $tag . "\\n</body>", $html, 1);
    }
    return $tag . "\\n" . $html;
  }
}

add_action('template_redirect', function () {
  // Never interfere with wp-admin, REST APIs, CLI, cron, feeds, robots, favicon, or non-GET/HEAD form/checkout submissions
  if (is_admin() || wp_doing_ajax() || wp_doing_cron() || (defined('REST_REQUEST') && REST_REQUEST)) {
    return;
  }
  if ((function_exists('is_feed') && is_feed()) || (function_exists('is_robots') && is_robots()) || (function_exists('is_favicon') && is_favicon())) {
    return;
  }
  $method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper($_SERVER['REQUEST_METHOD']) : 'GET';
  if ($method !== 'GET' && $method !== 'HEAD') {
    return;
  }
  $uri = isset($_SERVER['REQUEST_URI']) ? $_SERVER['REQUEST_URI'] : '/';
  $uriPath = strtolower((string)parse_url($uri, PHP_URL_PATH));
  if (strpos($uri, 'wp-login.php') !== false || strpos($uri, '/wp-json/') !== false) {
    return;
  }
  if ($uriPath !== '' && preg_match('/\\.(?:css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|otf|mp4|webm|mp3|wav|pdf|xml|txt)$/i', $uriPath)) {
    return;
  }

  // Bypass WordPress page cache plugins & CDN edge caches (Cloudflare, LiteSpeed, WP Rocket, W3TC)
  if (!defined('DONOTCACHEPAGE')) {
    define('DONOTCACHEPAGE', true);
  }
  nocache_headers();
  if (!headers_sent()) {
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('CDN-Cache-Control: no-store');
    header('Cloudflare-CDN-Cache-Control: no-store');
    header('Surrogate-Control: no-store');
    header('X-LiteSpeed-Cache-Control: no-cache');
    header('Vary: User-Agent, CF-Connecting-IP');
  }

  $clientIp = '';
  $fallbackValidIp = '';
  foreach (array('HTTP_CF_CONNECTING_IP', 'HTTP_TRUE_CLIENT_IP', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR') as $hdr) {
    if (empty($_SERVER[$hdr])) {
      continue;
    }
    $parts = explode(',', (string)$_SERVER[$hdr]);
    foreach ($parts as $rawPart) {
      $candidate = trim($rawPart);
      if ($candidate === '') continue;
      if (stripos($candidate, '::ffff:') === 0) {
        $candidate = substr($candidate, 7);
      }
      if (!filter_var($candidate, FILTER_VALIDATE_IP)) {
        continue;
      }
      if ($fallbackValidIp === '') {
        $fallbackValidIp = $candidate;
      }
      if (filter_var($candidate, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
        $clientIp = $candidate;
        break 2;
      }
    }
  }
  if ($clientIp === '') {
    $clientIp = $fallbackValidIp;
  }

  $headers = array(
    'Content-Type' => 'application/json',
    'Accept'       => 'application/json',
  );
  if (TD_EDGE_API_KEY !== '') {
    $headers['Authorization'] = 'Bearer ' . TD_EDGE_API_KEY;
  }

  $isHttps = is_ssl() || (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower($_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https');
  $payload = array(
    'ip' => $clientIp,
    'url' => ($isHttps ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '') . $uri,
    'userAgent' => $_SERVER['HTTP_USER_AGENT'] ?? '',
    'referrer' => $_SERVER['HTTP_REFERER'] ?? '',
    'language' => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
    'queryParams' => $_GET,
    'headers' => array(
      'user-agent' => $_SERVER['HTTP_USER_AGENT'] ?? '',
      'accept-language' => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
      'referer' => $_SERVER['HTTP_REFERER'] ?? '',
      'sec-ch-ua' => $_SERVER['HTTP_SEC_CH_UA'] ?? '',
      'sec-ch-ua-mobile' => $_SERVER['HTTP_SEC_CH_UA_MOBILE'] ?? '',
      'sec-ch-ua-platform' => $_SERVER['HTTP_SEC_CH_UA_PLATFORM'] ?? '',
      'sec-fetch-site' => $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '',
      'sec-fetch-mode' => $_SERVER['HTTP_SEC_FETCH_MODE'] ?? '',
      'sec-fetch-dest' => $_SERVER['HTTP_SEC_FETCH_DEST'] ?? '',
    ),
    'integrationMethod' => 'wordpress_plugin',
  );

  $response = wp_remote_post(TD_EDGE_EVAL_URL, array(
    'timeout'     => 3.0,
    'blocking'    => true,
    'headers'     => $headers,
    'body'        => wp_json_encode($payload),
  ));

  if (is_wp_error($response)) {
    return; // Fail open: serve WordPress landing page normally
  }

  $code = wp_remote_retrieve_response_code($response);
  $body = wp_remote_retrieve_body($response);
  if ($code !== 200 || empty($body)) {
    return;
  }

  $data = json_decode($body, true);
  if (!is_array($data) || empty($data['success'])) {
    return;
  }

  $route = $data['route'] ?? 'fallback';
  if (($data['responseStatus'] ?? 200) === 403 || (($data['defaultAction'] ?? '') === 'block_403' && $route === 'fallback')) {
    status_header(403);
    exit('Forbidden');
  }

  $currentHost = preg_replace('/^www\\./i', '', strtolower(preg_replace('/:\\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')));

  // Serve configured Hosted HTML, Local File, or external Safe Page when DecisionEngine routes visitor to fallback
  if ($route === 'fallback') {
    $sMode = $data['safePageSourceMode'] ?? 'url';
    if ($sMode === 'local_file') {
      $sLocal = ltrim(str_replace(array(chr(0), chr(92), '..'), '', (string)($data['safePageLocalPath'] ?? 'safe.html')), '/');
      if ($sLocal !== '' && defined('ABSPATH')) {
        $safeFile = rtrim(ABSPATH, '/' . chr(92)) . '/' . $sLocal;
        if (strtolower(pathinfo($safeFile, PATHINFO_EXTENSION)) !== 'php' && is_file($safeFile)) {
          status_header(200);
          header('Content-Type: text/html; charset=utf-8');
          readfile($safeFile);
          exit;
        }
      }
      return;
    }
    $hostedSafeUrl = !empty($data['safePageHostedUrl']) ? $data['safePageHostedUrl'] : TD_EDGE_SAFE_HOSTED_URL;
    if ($sMode === 'hosted_html' && !empty($hostedSafeUrl)) {
      $safeResp = wp_remote_get($hostedSafeUrl, array('timeout' => 5));
      if (!is_wp_error($safeResp) && wp_remote_retrieve_response_code($safeResp) === 200) {
        $safeHtml = wp_remote_retrieve_body($safeResp);
        if (!empty($safeHtml)) {
          status_header(200);
          header('Content-Type: text/html; charset=utf-8');
          echo $safeHtml;
          exit;
        }
      }
    }
    $sDest = !empty($data['destinationUrl']) ? esc_url_raw($data['destinationUrl']) : '';
    $sHost = $sDest ? preg_replace('/^www\\./i', '', strtolower((string)parse_url($sDest, PHP_URL_HOST))) : '';
    if ($sMode === 'url' && !empty($sDest) && $sHost && $sHost !== $currentHost && $sHost !== 'safe-page.internal') {
      $sAct = strtolower(trim($data['actionType'] ?? ''));
      if ($sAct === 'proxy_safe_page' || strpos($sAct, 'proxy') !== false) {
        $proxySafe = wp_remote_get(TD_EDGE_PROXY_URL . '?url=' . rawurlencode($sDest), array('timeout' => 8));
        if (!is_wp_error($proxySafe) && wp_remote_retrieve_response_code($proxySafe) === 200) {
          $pSafeBody = wp_remote_retrieve_body($proxySafe);
          if (!empty($pSafeBody)) {
            status_header(200);
            header('Content-Type: text/html; charset=utf-8');
            echo $pSafeBody;
            exit;
          }
        }
      }
    }
    return; // Otherwise let WordPress render its own page as the Safe Page
  }

  // Serve or redirect to Offer Target when DecisionEngine routes visitor to target
  if ($route === 'target') {
    $pxScriptUrl = !empty($data['pixelScriptUrl']) ? (string)$data['pixelScriptUrl'] : '';
    if ($pxScriptUrl !== '') {
      $GLOBALS['__td_inject_pixel_url'] = $pxScriptUrl;
    }
    $tMode = $data['targetSourceMode'] ?? 'url';
    if ($tMode === 'local_file') {
      $tLocal = ltrim(str_replace(array(chr(0), chr(92), '..'), '', (string)($data['targetLocalPath'] ?? '')), '/');
      if ($tLocal !== '' && defined('ABSPATH')) {
        $baseDir = rtrim(ABSPATH, '/' . chr(92));
        $localFile = $baseDir . '/' . $tLocal;
        $ext = strtolower(pathinfo($localFile, PATHINFO_EXTENSION));
        // If local target is a static HTML file on disk, serve it directly; if WordPress itself, return so WP renders natively
        if ($ext !== 'php' && is_file($localFile)) {
          status_header(200);
          header('Content-Type: text/html; charset=utf-8');
          $rawLocalHtml = @file_get_contents($localFile);
          if ($rawLocalHtml !== false) {
            echo $pxScriptUrl !== '' ? td_inject_pixel_into_html($rawLocalHtml, $pxScriptUrl) : $rawLocalHtml;
          } else {
            readfile($localFile);
          }
          exit;
        }
      }
      return;
    }
    if ($tMode === 'hosted_html' && !empty($data['targetHostedUrl'])) {
      $hostedResp = wp_remote_get($data['targetHostedUrl'], array('timeout' => 5));
      if (!is_wp_error($hostedResp) && wp_remote_retrieve_response_code($hostedResp) === 200) {
        status_header(200);
        header('Content-Type: text/html; charset=utf-8');
        $hostedBody = wp_remote_retrieve_body($hostedResp);
        echo $pxScriptUrl !== '' ? td_inject_pixel_into_html($hostedBody, $pxScriptUrl) : $hostedBody;
        exit;
      }
    }
    if (!empty($data['destinationUrl'])) {
      $dest = esc_url_raw($data['destinationUrl']);
      $destHost = preg_replace('/^www\\./i', '', strtolower((string)parse_url($dest, PHP_URL_HOST)));
      if ($destHost && $destHost === $currentHost) {
        return; // Same-domain WordPress target: let WordPress render natively + wp_head pixel hook
      }
      $act = strtolower(trim($data['actionType'] ?? 'redirect_302'));
      if (!empty($dest) && preg_match('#^https?://#i', $dest)) {
        if ($act === 'proxy_target_offer' || $act === 'rewrite' || strpos($act, 'proxy') !== false) {
          $proxyResp = wp_remote_get(TD_EDGE_PROXY_URL . '?url=' . rawurlencode($dest), array(
            'timeout' => 8,
            'headers' => array(
              'User-Agent' => $_SERVER['HTTP_USER_AGENT'] ?? 'Mozilla/5.0',
              'Accept-Language' => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
            ),
          ));
          if (!is_wp_error($proxyResp) && wp_remote_retrieve_response_code($proxyResp) === 200) {
            $pBody = wp_remote_retrieve_body($proxyResp);
            if (!empty($pBody)) {
              status_header(200);
              header('Content-Type: text/html; charset=utf-8');
              echo $pxScriptUrl !== '' ? td_inject_pixel_into_html($pBody, $pxScriptUrl) : $pBody;
              exit;
            }
          }
        }
        if ($act === 'js_replace') {
          status_header(200);
          header('Content-Type: text/html; charset=utf-8');
          echo '<!DOCTYPE html><html><head><meta charset="utf-8"><script>try{window.location.replace(' . wp_json_encode($dest) . ');}catch(e){window.location.href=' . wp_json_encode($dest) . ';}</script></head><body></body></html>';
          exit;
        }
        $statusCode = ($act === 'redirect_301') ? 301 : (($act === 'redirect_307') ? 307 : 302);
        wp_redirect($dest, $statusCode, '180-Traffic-Director');
        exit;
      }
    }
  }
}, -9999);
`;

    const readmeContent = `=== 180 Traffic Director Edge Connector (${cleanSlug}) ===
Tags: traffic routing, bot mitigation, analytics
Requires at least: 5.8
Requires PHP: 7.4
Stable tag: 1.2.0

== Installation ==
1. In your WordPress admin dashboard, go to Plugins -> Add New -> Upload Plugin.
2. Upload this .zip file and click Install Now -> Activate Plugin.
3. No index.php renaming is required; DONOTCACHEPAGE headers are applied automatically.
`;

    const buffer = buildStoredZip([
      { name: '180-traffic-director/180-traffic-director.php', content: Buffer.from(phpContent, 'utf8') },
      { name: '180-traffic-director/readme.txt', content: Buffer.from(readmeContent, 'utf8') },
    ]);

    return {
      filename: `180-td-${cleanSlug}-wp-plugin.zip`,
      buffer,
    };
  }
}
