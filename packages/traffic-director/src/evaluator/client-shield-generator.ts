import JavaScriptObfuscator from 'javascript-obfuscator';
import { safeJsonForScript } from '../utils/url-validator';

/**
 * Client-Side Shield Probe & Dynamic Ad Tag Generator
 * 
 * Delivers lightweight (< 2.5KB) zero-dependency browser telemetry probes
 * that unmask emulated headless cloud scrapers before DOM rendering.
 */

export interface ShieldConfig {
  slug: string;
  linkName?: string;
  targetUrl: string;
  fallbackUrl: string;
  datacenterBlocked?: boolean;
  timeoutMs?: number;
}

export interface EmbedTagConfig {
  slug: string;
  targetUrl: string;
  fallbackUrl: string;
  creativeUrl?: string;
  fallbackCreativeUrl?: string;
  width?: number;
  height?: number;
}

export class ClientShieldGenerator {
  /**
   * Generates a stealth client-side hardware probe page
   */
  static generateShieldHtml(config: ShieldConfig): string {
    const { targetUrl, fallbackUrl, timeoutMs = 800 } = config;
    const safeTarget = safeJsonForScript(targetUrl);
    const safeFallback = safeJsonForScript(fallbackUrl);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
  <title>Verifying Connection...</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      width: 100vw;
      height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #090d16;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #94a3b8;
      overflow: hidden;
    }
    .shield-container {
      text-align: center;
      padding: 24px;
    }
    .spinner {
      width: 38px;
      height: 38px;
      border: 3px solid rgba(147, 51, 234, 0.15);
      border-top-color: #a855f7;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
      margin: 0 auto 16px auto;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    .label {
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.02em;
    }
  </style>
</head>
<body>
  <div class="shield-container">
    <div class="spinner"></div>
    <div class="label">Securing verification...</div>
  </div>
  <script>
    (function() {
      var target = ${safeTarget};
      var fallback = ${safeFallback};
      var resolved = false;

      function redirect(url) {
        if (resolved) return;
        resolved = true;
        try {
          window.location.replace(url);
        } catch(e) {
          window.location.href = url;
        }
      }

      // Hard fallback timer
      setTimeout(function() {
        redirect(fallback);
      }, ${timeoutMs});

      try {
        var ua = (navigator.userAgent || '').toLowerCase();
        var isMobileUa = /iphone|ipad|ipod|android|mobile/.test(ua);
        var touchPoints = navigator.maxTouchPoints || 0;
        var hasTouch = ('ontouchstart' in window) || (touchPoints > 0);
        var isWebdriver = navigator.webdriver === true;

        // 1. Webdriver / Automation detection
        if (isWebdriver) {
          return redirect(fallback);
        }

        // 2. Mobile touch consistency check
        if (isMobileUa && !hasTouch && touchPoints === 0) {
          return redirect(fallback);
        }

        // 3. WebGL GPU Hardware check (Catches SwiftShader / CPU software rasterizers)
        var canvas = document.createElement('canvas');
        var gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        var gpu = '';
        if (gl) {
          var dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) {
            gpu = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
            if (gpu.indexOf('swiftshader') !== -1 || 
                gpu.indexOf('llvmpipe') !== -1 || 
                gpu.indexOf('software rasterizer') !== -1 ||
                gpu.indexOf('virtualbox') !== -1 ||
                gpu.indexOf('vmware') !== -1) {
              return redirect(fallback);
            }
          }
        }

        // 4. Battery API check (Headless clouds often return static 100% charging)
        if (navigator.getBattery) {
          navigator.getBattery().then(function(battery) {
            if (isMobileUa && battery.charging === true && battery.level === 1.0 && screen.width > 1200) {
              return redirect(fallback);
            }
            redirect(target);
          }).catch(function() {
            redirect(target);
          });
        } else {
          redirect(target);
        }
      } catch(err) {
        redirect(fallback);
      }
    })();
  </script>
</body>
</html>`;
  }

  /**
   * Generates a stealth, zero-footprint JavaScript snippet for embedding in the <head>
   * of an advertiser's self-hosted safe page on their own domain.
   */
  static generateSelfHostedPixelJs(config: { slug: string; apiBaseUrl: string; targetUrl?: string; fallbackUrl?: string; obfuscate?: boolean }): string {
    const { slug, apiBaseUrl, obfuscate = true } = config;
    const safeBaseUrl = JSON.stringify(apiBaseUrl.replace(/\/+$/, ''));
    const safeSlug = JSON.stringify(slug);

    const rawScript = `(function() {
  'use strict';
  try {
    var bUrl = ${safeBaseUrl};
    var s = ${safeSlug};
    var ua = (navigator.userAgent || '').toLowerCase();
    var tp = navigator.maxTouchPoints || 0;
    var isWd = navigator.webdriver === true || !!window.__nightmare || !!window._phantom || !!window.callPhantom;

    var cloakHideId = '__td_cloak_hide__';
    var cloakGuardId = '__td_cloak_guard__';
    var targetLockId = '__td_target_lock__';
    var frameId = '__td_proxy_frame__';
    var cloakState = 'pending'; // 'pending' | 'locked' | 'revealed'
    var activeHideId = cloakHideId;
    var activeFrame = null;
    var safetyRevealTimer = null;
    var observer = null;

    // Cancel any pre-existing inline fail-open timer so this script owns the full preload lifecycle
    try {
      if (window.__td_cloak_timer__) {
        clearTimeout(window.__td_cloak_timer__);
        window.__td_cloak_timer__ = null;
      }
    } catch(e) {}

    var hideCss = 'html,body{background:#fff!important;background-image:none!important;overflow:hidden!important;}body{visibility:hidden!important;opacity:0!important;pointer-events:none!important;}';
    var lockCss = 'html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#fff!important;background-image:none!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;font-size:0!important;color:transparent!important;}body>*:not(#' + frameId + '){display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;}#' + frameId + '{display:block!important;visibility:visible!important;pointer-events:auto!important;}';

    function ensureStyle(id, cssText) {
      try {
        var el = document.getElementById(id);
        if (!el) {
          el = document.createElement('style');
          el.id = id;
          (document.head || document.documentElement).appendChild(el);
        }
        if (el.textContent !== cssText) {
          el.textContent = cssText;
        }
      } catch(e) {}
    }

    function removeEl(id) {
      try {
        var el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      } catch(e) {}
    }

    function stopObserver() {
      try {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
      } catch(e) {}
    }

    function revealHost() {
      if (cloakState === 'revealed' || cloakState === 'locked') return;
      cloakState = 'revealed';
      if (safetyRevealTimer) {
        clearTimeout(safetyRevealTimer);
        safetyRevealTimer = null;
      }
      stopObserver();
      removeEl(targetLockId);
      removeEl(cloakGuardId);
      removeEl(cloakHideId);
      try {
        if (document.documentElement) {
          document.documentElement.style.opacity = '';
          document.documentElement.style.pointerEvents = '';
        }
        if (document.body) {
          document.body.style.opacity = '';
          document.body.style.pointerEvents = '';
          document.body.style.overflow = '';
        }
      } catch(e) {}
    }

    function forceRevealHost() {
      cloakState = 'pending';
      revealHost();
    }

    // If running inside a reverse-proxy sandbox or frame, lift curtain immediately and don't double-evaluate
    if (window.self !== window.top) {
      revealHost();
      return;
    }

    // Zero-Flash Preload Curtain:
    // If host HTML already had an inline __td_cloak_hide__ (possibly with an older uncancellable 2000ms timer),
    // swap in __td_cloak_guard__ first and remove __td_cloak_hide__ so the old timer becomes a harmless no-op.
    if (document.getElementById(cloakHideId)) {
      activeHideId = cloakGuardId;
      ensureStyle(cloakGuardId, hideCss);
      removeEl(cloakHideId);
    } else {
      activeHideId = cloakHideId;
      ensureStyle(cloakHideId, hideCss);
    }

    function lockTargetMode() {
      cloakState = 'locked';
      if (safetyRevealTimer) {
        clearTimeout(safetyRevealTimer);
        safetyRevealTimer = null;
      }
      ensureStyle(targetLockId, lockCss);
      removeEl(cloakGuardId);
      removeEl(cloakHideId);
    }

    // Protect preload curtain & proxy frame against React / Next.js hydration removing head/body nodes
    try {
      if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        observer = new MutationObserver(function() {
          if (cloakState === 'pending') {
            if (!document.getElementById(activeHideId)) {
              ensureStyle(activeHideId, hideCss);
            }
          } else if (cloakState === 'locked') {
            if (!document.getElementById(targetLockId)) {
              ensureStyle(targetLockId, lockCss);
            }
            if (activeFrame && document.body && !document.body.contains(activeFrame)) {
              document.body.style.overflow = 'hidden';
              document.body.appendChild(activeFrame);
            }
          }
        });
        observer.observe(document.documentElement, { childList: true });
        if (document.head) observer.observe(document.head, { childList: true });
        if (document.body) observer.observe(document.body, { childList: true });
      }
    } catch(e) {}

    // Fail-open timer ONLY for the evaluation request (cancelled the moment a target/proxy decision arrives)
    safetyRevealTimer = setTimeout(revealHost, 4500);

    // WebGL software renderer check (passed to edge evaluator)
    var gpu = '';
    try {
      var cv = document.createElement('canvas');
      var gl = cv.getContext('webgl') || cv.getContext('experimental-webgl');
      if (gl) {
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          gpu = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
        }
      }
    } catch(e) {}

    // Edge evaluation ping
    var clientTz = '';
    try {
      if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      }
    } catch(e) {}

    var navConn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var payload = {
      touchPoints: tp,
      gpuRenderer: gpu,
      isWebdriver: isWd,
      language: navigator.language || '',
      screenWidth: window.screen ? window.screen.width : 0,
      screenHeight: window.screen ? window.screen.height : 0,
      viewportWidth: window.innerWidth || 0,
      viewportHeight: window.innerHeight || 0,
      dpr: typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1,
      deviceMemory: typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : undefined,
      hardwareConcurrency: typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : undefined,
      connectionEffectiveType: navConn && navConn.effectiveType ? String(navConn.effectiveType) : '',
      downlink: navConn && typeof navConn.downlink === 'number' ? navConn.downlink : undefined,
      rtt: navConn && typeof navConn.rtt === 'number' ? navConn.rtt : undefined,
      pageTitle: document.title || '',
      referrer: document.referrer || '',
      url: window.location.href,
      integrationMethod: 'js_tag',
      clientTimezone: clientTz,
      timezoneOffset: new Date().getTimezoneOffset()
    };

    function normEndpoint(u) {
      try {
        var p = new URL(u, window.location.origin);
        return (p.origin + p.pathname).replace(/\\/+$/, '').toLowerCase();
      } catch(e) {
        return String(u || '').split('#')[0].split('?')[0].replace(/\\/+$/, '').toLowerCase();
      }
    }

    var evalController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var evalTimeout = evalController ? setTimeout(function() { try { evalController.abort(); } catch(e) {} }, 4200) : null;

    fetch(bUrl + '/api/v1/traffic-director/evaluate/' + s, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: evalController ? evalController.signal : undefined
    })
    .then(function(res) { return res.json(); })
    .then(function(data) {
      if (evalTimeout) clearTimeout(evalTimeout);
      function injectTargetPixel() {
        if (data && data.success && data.route === 'target' && data.pixelScriptUrl) {
          try {
            var existingPx = document.querySelector('script[data-td-pixel="1"]');
            if (!existingPx) {
              var pxEl = document.createElement('script');
              pxEl.src = data.pixelScriptUrl;
              pxEl.async = true;
              pxEl.setAttribute('data-td-pixel', '1');
              (document.head || document.documentElement).appendChild(pxEl);
            }
          } catch(pxErr) {}
        }
      }
      if (data && data.success && (data.route === 'target' || data.route === 'fallback') && data.destinationUrl) {
        var hasHostedSafe = data.route === 'fallback' && Boolean(data.safePageHostedUrl);
        if (!hasHostedSafe && normEndpoint(window.location.href) === normEndpoint(data.destinationUrl)) {
          injectTargetPixel();
          revealHost();
          return;
        }

        // If rule action is In-Place Reverse Proxy (proxy_target_offer, proxy_safe_page, rewrite), lock host page hidden and render destination directly
        var action = (data.actionType || '').toLowerCase().trim();
        if (action === 'proxy_target_offer' || action === 'proxy_safe_page' || action === 'rewrite' || action.indexOf('proxy') !== -1) {
          try {
            injectTargetPixel();
            lockTargetMode();

            var f = document.createElement('iframe');
            f.id = frameId;
            var proxyTarget = hasHostedSafe
              ? data.safePageHostedUrl
              : (bUrl + '/r/_proxy/stream?url=' + encodeURIComponent(data.destinationUrl) + '&_pv=2');
            f.src = proxyTarget;
            f.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;width:100%;height:100%;border:none;margin:0;padding:0;overflow:hidden;z-index:2147483647;background:#fff;opacity:0;transition:opacity 0.12s ease-out;';
            f.setAttribute('allow', 'fullscreen; payment; camera; microphone; geolocation; clipboard-read; clipboard-write');
            f.setAttribute('sandbox', 'allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation');
            activeFrame = f;

            try {
              window.addEventListener('message', function(ev) {
                if (ev.data && ev.data.type === '__TD_TITLE__' && ev.data.title) {
                  document.title = ev.data.title;
                }
              });
            } catch(me) {}

            var frameShown = false;
            function showFrame() {
              if (frameShown) return;
              frameShown = true;
              try { f.style.opacity = '1'; } catch(e) {}
            }

            f.onload = function() {
              clearTimeout(safetyRevealTimer);
              showFrame();
            };

            function mountFrame() {
              if (document.body) {
                document.body.style.overflow = 'hidden';
                if (observer) {
                  try { observer.observe(document.body, { childList: true }); } catch(e) {}
                }
                if (!document.body.contains(f)) {
                  document.body.appendChild(f);
                }
                setTimeout(showFrame, 2500);
              } else {
                document.addEventListener('DOMContentLoaded', mountFrame);
              }
            }
            mountFrame();
            return;
          } catch(frameErr) {}
        }

        // Standard 302 / Location replace: keep host page hidden during navigation so safe page never flashes
        // (Skip injecting Safe-Page pixel here so /pixel/:slug.js on the destination site fires with the real offer URL)
        lockTargetMode();
        try {
          window.location.replace(data.destinationUrl);
          setTimeout(forceRevealHost, 6000);
        } catch(err) {
          window.location.href = data.destinationUrl;
        }
        return;
      }
      injectTargetPixel();
      revealHost();
    })
    .catch(function() {
      if (evalTimeout) clearTimeout(evalTimeout);
      // On network failure or adblocker interception, gracefully reveal safe page
      revealHost();
    });
  } catch(fatal) {}
})();`;

    if (obfuscate === false) {
      return rawScript;
    }

    // Obfuscate the script to evade static scanners while keeping cold-compile fast (<150ms)
    const obfuscated = JavaScriptObfuscator.obfuscate(rawScript, {
      compact: true,
      controlFlowFlattening: false,
      deadCodeInjection: false,
      debugProtection: false, // Don't crash legit users' devtools
      disableConsoleOutput: true,
      identifierNamesGenerator: 'hexadecimal',
      log: false,
      numbersToExpressions: false,
      renameGlobals: false,
      selfDefending: false,
      simplify: true,
      splitStrings: false,
      stringArray: true,
      stringArrayCallsTransform: true,
      stringArrayCallsTransformThreshold: 0.35,
      stringArrayEncoding: ['base64'],
      stringArrayIndexShift: true,
      stringArrayRotate: true,
      stringArrayShuffle: true,
      stringArrayWrappersCount: 1,
      stringArrayWrappersChainedCalls: false,
      stringArrayWrappersParametersMaxCount: 2,
      stringArrayWrappersType: 'variable',
      unicodeEscapeSequence: false
    });

    return obfuscated.getObfuscatedCode();
  }

  /**
   * Generates a drop-in WordPress PHP hook snippet for server-side evaluation
   */
  static generateWordPressPhpSnippet(config: { slug: string; apiBaseUrl: string }): string {
    const cleanSlug = String(config.slug || 'smart-link').replace(/['"\\]/g, '');
    const cleanBase = String(config.apiBaseUrl || '').replace(/\/+$/, '').replace(/['"\\]/g, '');
    return `<?php
/**
 * 180workspace Traffic Director - Server-Side WordPress Hook (Enterprise v1.4)
 * Paste inside your active theme's functions.php or a custom site plugin.
 */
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
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    $uriPath = strtolower((string)parse_url($uri, PHP_URL_PATH));
    if (strpos($uri, 'wp-login.php') !== false || strpos($uri, '/wp-json/') !== false) {
        return;
    }
    if ($uriPath !== '' && preg_match('/\\.(?:css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|otf|mp4|webm|mp3|wav|pdf|xml|txt)$/i', $uriPath)) {
        return;
    }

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

    $slug = '${cleanSlug}';
    $api_endpoint = '${cleanBase}/api/v1/traffic-director/evaluate/' . $slug;
    $proxy_base = '${cleanBase}/r/_proxy/stream';

    $ip = '';
    $fallbackIp = '';
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_TRUE_CLIENT_IP', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $hdr) {
        if (empty($_SERVER[$hdr])) continue;
        foreach (explode(',', (string)$_SERVER[$hdr]) as $rawPart) {
            $cand = trim($rawPart);
            if ($cand === '') continue;
            if (stripos($cand, '::ffff:') === 0) $cand = substr($cand, 7);
            if (!filter_var($cand, FILTER_VALIDATE_IP)) continue;
            if ($fallbackIp === '') $fallbackIp = $cand;
            if (filter_var($cand, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                $ip = $cand;
                break 2;
            }
        }
    }
    if ($ip === '') $ip = $fallbackIp;

    $isHttps = is_ssl() || (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower($_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https');
    $currentUrl = ($isHttps ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '') . $uri;

    $response = wp_remote_post($api_endpoint, [
        'timeout'     => 3.0,
        'redirection' => 0,
        'httpversion' => '1.1',
        'blocking'    => true,
        'headers'     => ['Content-Type' => 'application/json'],
        'body'        => wp_json_encode([
            'ip'                => $ip,
            'userAgent'         => $_SERVER['HTTP_USER_AGENT'] ?? '',
            'referrer'          => $_SERVER['HTTP_REFERER'] ?? '',
            'language'          => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
            'url'               => $currentUrl,
            'queryParams'       => $_GET,
            'integrationMethod' => 'wordpress_hook',
        ])
    ]);

    if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200) {
        return;
    }

    $data = json_decode(wp_remote_retrieve_body($response), true);
    if (!is_array($data) || empty($data['success'])) {
        return;
    }

    $route = $data['route'] ?? 'fallback';
    if (($data['responseStatus'] ?? 200) === 403 || (($data['defaultAction'] ?? '') === 'block_403' && $route === 'fallback')) {
        status_header(403);
        exit('Forbidden');
    }

    $currentHost = preg_replace('/^www\\./i', '', strtolower(preg_replace('/:\\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')));

    if ($route === 'fallback') {
        $sMode = $data['safePageSourceMode'] ?? 'url';
        if ($sMode === 'hosted_html' && !empty($data['safePageHostedUrl'])) {
            $safeResp = wp_remote_get($data['safePageHostedUrl'], ['timeout' => 5]);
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
        return;
    }

    if ($route === 'target') {
        $pxScriptUrl = !empty($data['pixelScriptUrl']) ? (string)$data['pixelScriptUrl'] : '';
        if ($pxScriptUrl !== '') {
            $GLOBALS['__td_inject_pixel_url'] = $pxScriptUrl;
        }
        $tMode = $data['targetSourceMode'] ?? 'url';
        if ($tMode === 'local_file') {
            $tLocal = ltrim(str_replace([chr(0), chr(92), '..'], '', (string)($data['targetLocalPath'] ?? '')), '/');
            if ($tLocal !== '' && defined('ABSPATH')) {
                $localFile = rtrim(ABSPATH, '/' . chr(92)) . '/' . $tLocal;
                if (strtolower(pathinfo($localFile, PATHINFO_EXTENSION)) !== 'php' && is_file($localFile)) {
                    status_header(200);
                    header('Content-Type: text/html; charset=utf-8');
                    if ($pxScriptUrl !== '') {
                        $rawLocalHtml = @file_get_contents($localFile);
                        if ($rawLocalHtml !== false) {
                            echo td_inject_pixel_into_html($rawLocalHtml, $pxScriptUrl);
                            exit;
                        }
                    }
                    readfile($localFile);
                    exit;
                }
            }
            return;
        }
        if ($tMode === 'hosted_html' && !empty($data['targetHostedUrl'])) {
            $hostedResp = wp_remote_get($data['targetHostedUrl'], ['timeout' => 5]);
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
                return;
            }
            $act = strtolower(trim($data['actionType'] ?? 'redirect_302'));
            if ($act === 'proxy_target_offer' || $act === 'rewrite' || strpos($act, 'proxy') !== false) {
                $proxyResp = wp_remote_get($proxy_base . '?url=' . rawurlencode($dest), ['timeout' => 8]);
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
            wp_redirect($dest, $statusCode);
            exit;
        }
    }
}, -9999);
?>`;
  }

  /**
   * Generates a drop-in standalone index.php gateway for Apache, Nginx, cPanel, or LiteSpeed servers
   */
  static generateStandalonePhpFile(config: {
    slug: string;
    apiBaseUrl: string;
    safePageSourceMode?: 'url' | 'local_file' | 'hosted_html';
    safePageLocalPath?: string;
    fallbackUrl?: string;
  }): string {
    const {
      slug,
      apiBaseUrl,
      safePageSourceMode = 'url',
      safePageLocalPath = 'safe.html',
      fallbackUrl = '',
    } = config;
    const cleanApi = apiBaseUrl.replace(/\/+$/, '');
    const cleanLocal = (safePageLocalPath || 'safe.html').replace(/['"\\]/g, '').replace(/^\/+/, '');
    const cleanFallback = (fallbackUrl || '').replace(/['"\\]/g, '');
    return `<?php
/**
 * ============================================================================
 * 180workspace Traffic Director - Standalone Edge Routing Gateway
 * ============================================================================
 * 
 * 📍 DEPLOYMENT INSTRUCTIONS:
 * 1. Upload this file as index.php to your web server root (public_html).
 * 2. In your Smart Link settings, choose either:
 *    - "Live Safe Link (URL)" -> Automatically reverse-proxies your external Safe URL (200 OK).
 *    - "Local Folder File"    -> Serves your local file (e.g. ${cleanLocal || 'safe.html'}) directly from this folder (200 OK).
 * 3. Settings synchronize dynamically on every request without re-uploading index.php!
 * 
 * 🛡️ HOW IT WORKS:
 * - Ad Review bots / bots / non-qualifying traffic -> Safe Page served at HTTP 200 OK on your exact domain.
 * - Qualifying human traffic -> Routed to Target Offer (HTTP 302 or transparent 200 OK Proxy).
 */

// Disable upstream CDN & server page caches (Cloudflare, LiteSpeed, Nginx, Varnish) for dynamic cloaking
if (!defined('DONOTCACHEPAGE')) {
    define('DONOTCACHEPAGE', true);
}
if (!headers_sent()) {
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('CDN-Cache-Control: no-store');
    header('Cloudflare-CDN-Cache-Control: no-store');
    header('Surrogate-Control: no-store');
    header('X-LiteSpeed-Cache-Control: no-cache');
    header('Vary: User-Agent, CF-Connecting-IP');
}

// Default Fail-Open Configuration (also auto-updated live via API response)
$config = [
    'slug'         => '${slug}',
    'api_endpoint' => '${cleanApi}/api/v1/traffic-director/evaluate/${slug}',
    'proxy_stream' => '${cleanApi}/r/_proxy/stream',
    'safe_hosted'  => '${cleanApi}/r/_proxy/safe/${slug}',
    'timeout_sec'  => 3.0,
    'safe_mode'    => '${safePageSourceMode}',
    'local_path'   => '${cleanLocal || 'safe.html'}',
    'fallback_url' => '${cleanFallback}',
    'local_safe'   => __DIR__ . '/safe.html',
    'white_page'   => __DIR__ . '/white_page.html'
];

// 1. Resolve Real Visitor IP (Handles Cloudflare, Reverse Proxies & Load Balancers)
function get_client_ip() {
    $headers = [
        'HTTP_CF_CONNECTING_IP',
        'HTTP_TRUE_CLIENT_IP',
        'HTTP_X_REAL_IP',
        'HTTP_X_FORWARDED_FOR',
        'REMOTE_ADDR'
    ];
    $fallback_ip = '';
    foreach ($headers as $h) {
        if (empty($_SERVER[$h])) continue;
        $ip_list = explode(',', (string)$_SERVER[$h]);
        foreach ($ip_list as $raw_ip) {
            $ip = trim($raw_ip);
            if ($ip === '') continue;
            if (stripos($ip, '::ffff:') === 0) {
                $ip = substr($ip, 7);
            }
            if (!filter_var($ip, FILTER_VALIDATE_IP)) continue;
            if ($fallback_ip === '') $fallback_ip = $ip;
            if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return $ip;
            }
        }
    }
    return $fallback_ip !== '' ? $fallback_ip : ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
}

function sanitize_local_file($rel_path) {
    $clean = str_replace([chr(0), "\\\\"], [''], trim((string)$rel_path));
    $clean = ltrim(preg_replace('/\\.\\.+/', '', $clean), '/');
    if (empty($clean)) return null;
    $base_dir = realpath(__DIR__);
    $full = realpath(__DIR__ . '/' . $clean);
    if ($base_dir && $full && strpos($full, $base_dir . DIRECTORY_SEPARATOR) === 0 && is_file($full) && basename($full) !== basename(__FILE__)) {
        return $full;
    }
    return null;
}

function td_inject_pixel_html($html, $pixel_url) {
    if (empty($pixel_url) || empty($html)) return $html;
    if (strpos($html, $pixel_url) !== false) return $html;
    $tag = '<script src="' . htmlspecialchars($pixel_url, ENT_QUOTES, 'UTF-8') . '" async></script>';
    if (stripos($html, '</head>') !== false) {
        return preg_replace('/<\\/head>/i', $tag . "\\n</head>", $html, 1);
    }
    if (stripos($html, '</body>') !== false) {
        return preg_replace('/<\\/body>/i', $tag . "\\n</body>", $html, 1);
    }
    return $tag . "\\n" . $html;
}

function output_local_file($file_path, $pixel_url = '') {
    http_response_code(200);
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');
    header('X-LiteSpeed-Cache-Control: no-cache');
    if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE', true);
    if (strtolower(pathinfo($file_path, PATHINFO_EXTENSION)) === 'php') {
        $GLOBALS['__td_local_include'] = $file_path;
        return true;
    }
    header('Content-Type: text/html; charset=utf-8');
    if (!empty($pixel_url)) {
        $raw = @file_get_contents($file_path);
        if ($raw !== false) {
            echo td_inject_pixel_html($raw, $pixel_url);
            exit;
        }
    }
    readfile($file_path);
    exit;
}

function serve_remote_url_200($url, $config, $pixel_url = '') {
    if (empty($url)) return false;
    $host = strtolower((string)parse_url($url, PHP_URL_HOST));
    if ($host === 'safe-page.internal' || $host === 'target-page.internal') {
        return false;
    }
    if (function_exists('curl_init')) {
        // First try stream proxy so relative ./assets/ CSS & images render properly
        $stream_url = $config['proxy_stream'] . '?url=' . urlencode($url);
        $ch = curl_init($stream_url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 8);
        curl_setopt($ch, CURLOPT_USERAGENT, $_SERVER['HTTP_USER_AGENT'] ?? 'Mozilla/5.0');
        $html = curl_exec($ch);
        $http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($http_code === 200 && !empty($html)) {
            http_response_code(200);
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            header('Cloudflare-CDN-Cache-Control: no-store');
            header('CDN-Cache-Control: no-store');
            echo !empty($pixel_url) ? td_inject_pixel_html($html, $pixel_url) : $html;
            exit;
        }
    }
    $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    $curr = ($is_https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? '') . ($_SERVER['REQUEST_URI'] ?? '');
    if ($curr !== $url && strpos($curr, $url) !== 0) {
        header("Location: " . $url, true, 302);
        exit;
    }
    return false;
}

// 2. Dynamic Safe Page Handler (Respects Live Dashboard Mode: local_file | hosted_html | url)
function serve_safe_page($config, $data = []) {
    $mode = $data['safePageSourceMode'] ?? $config['safe_mode'] ?? 'url';
    $local_rel = $data['safePageLocalPath'] ?? $config['local_path'] ?? 'safe.html';
    $fallback_url = $data['destinationUrl'] ?? $config['fallback_url'] ?? '';

    if ($mode === 'local_file') {
        $chosen = sanitize_local_file($local_rel);
        if ($chosen) {
            output_local_file($chosen);
            if (!empty($GLOBALS['__td_local_include'])) return;
        }
    }

    $hosted_url = !empty($data['safePageHostedUrl']) ? $data['safePageHostedUrl'] : ($config['safe_hosted'] ?? '');
    if ($mode === 'hosted_html' && !empty($hosted_url) && function_exists('curl_init')) {
        $ch = curl_init($hosted_url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5);
        $html = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code === 200 && !empty($html)) {
            http_response_code(200);
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate');
            echo $html;
            exit;
        }
    }

    if ($mode === 'url' && !empty($fallback_url) && $fallback_url !== 'https://safe-page.internal') {
        serve_remote_url_200($fallback_url, $config);
    }

    // Secondary fail-safe: check custom path, safe.html, or white_page.html on disk
    foreach ([$local_rel, 'safe.html', 'white_page.html'] as $candidate) {
        $f = sanitize_local_file($candidate);
        if ($f) {
            output_local_file($f);
            if (!empty($GLOBALS['__td_local_include'])) return;
        }
    }

    if (!empty($fallback_url) && $fallback_url !== 'https://safe-page.internal') {
        serve_remote_url_200($fallback_url, $config);
    }

    http_response_code(200);
    echo '<!DOCTYPE html><html><head><title>Welcome</title></head><body><h1>Welcome to our site</h1></body></html>';
    exit;
}

// 3. Assemble Evaluation Payload
$is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
$current_url = ($is_https ? 'https' : 'http')
    . '://' . ($_SERVER['HTTP_HOST'] ?? '') . ($_SERVER['REQUEST_URI'] ?? '');

$payload = [
    'ip'                => get_client_ip(),
    'userAgent'         => $_SERVER['HTTP_USER_AGENT'] ?? '',
    'referrer'          => $_SERVER['HTTP_REFERER'] ?? '',
    'url'               => $current_url,
    'language'          => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
    'integrationMethod' => 'php_gateway',
    'headers'           => [
        'sec-ch-ua'          => $_SERVER['HTTP_SEC_CH_UA'] ?? '',
        'sec-ch-ua-mobile'   => $_SERVER['HTTP_SEC_CH_UA_MOBILE'] ?? '',
        'sec-ch-ua-platform' => $_SERVER['HTTP_SEC_CH_UA_PLATFORM'] ?? '',
        'sec-fetch-site'     => $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '',
        'sec-fetch-mode'     => $_SERVER['HTTP_SEC_FETCH_MODE'] ?? '',
        'sec-fetch-dest'     => $_SERVER['HTTP_SEC_FETCH_DEST'] ?? '',
    ],
    'queryParams' => $_GET
];

// 4. Query 180workspace Traffic Director Decision Engine
if (!function_exists('curl_init')) {
    serve_safe_page($config);
}

$ch = curl_init($config['api_endpoint']);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
if (defined('CURLOPT_CONNECTTIMEOUT_MS')) {
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT_MS, 1500);
}
if (defined('CURLOPT_TIMEOUT_MS')) {
    curl_setopt($ch, CURLOPT_TIMEOUT_MS, (int)($config['timeout_sec'] * 1000));
} else {
    curl_setopt($ch, CURLOPT_TIMEOUT, max(3, (int)ceil($config['timeout_sec'])));
}
curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
curl_setopt($ch, CURLOPT_USERAGENT, '180workspace-PHP-Gateway/2.2');

$response = curl_exec($ch);
$http_code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

// 2b. Symmetric Multi-Mode Target Offer Handler (url | local_file | hosted_html)
function serve_target_page($config, $data = []) {
    $t_mode = $data['targetSourceMode'] ?? 'url';
    $t_local = $data['targetLocalPath'] ?? 'offer.html';
    $dest = $data['destinationUrl'] ?? '';
    $action = strtolower(trim($data['actionType'] ?? 'redirect_302'));
    $pixel_url = !empty($data['pixelScriptUrl']) ? (string)$data['pixelScriptUrl'] : '';

    if ($t_mode === 'local_file') {
        $chosen = sanitize_local_file($t_local);
        if ($chosen) {
            output_local_file($chosen, $pixel_url);
            if (!empty($GLOBALS['__td_local_include'])) return;
        }
    }

    if ($t_mode === 'hosted_html' && !empty($data['targetHostedUrl']) && function_exists('curl_init')) {
        $ch = curl_init($data['targetHostedUrl']);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5);
        $html = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code === 200 && !empty($html)) {
            http_response_code(200);
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            echo !empty($pixel_url) ? td_inject_pixel_html($html, $pixel_url) : $html;
            exit;
        }
    }

    if (!empty($dest) && $dest !== 'https://target-page.internal') {
        if ($action === 'proxy_target_offer' || $action === 'rewrite' || strpos($action, 'proxy') !== false) {
            serve_remote_url_200($dest, $config, $pixel_url);
        }
        if ($action === 'js_replace') {
            http_response_code(200);
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            $safeJsUrl = json_encode($dest);
            echo '<!DOCTYPE html><html><head><meta charset="utf-8"><script>try{window.location.replace(' . $safeJsUrl . ');}catch(e){window.location.href=' . $safeJsUrl . ';}</script></head><body></body></html>';
            exit;
        }
        $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        $curr = ($is_https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? '') . ($_SERVER['REQUEST_URI'] ?? '');
        if ($curr !== $dest && strpos($curr, $dest) !== 0) {
            $code = ($action === 'redirect_301') ? 301 : (($action === 'redirect_307') ? 307 : 302);
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            header("Location: " . $dest, true, $code);
            exit;
        }
    }
}

if ($http_code === 200 && $response) {
    $data = json_decode($response, true);
    if (!empty($data['success'])) {
        if (($data['responseStatus'] ?? 200) === 403 || (($data['defaultAction'] ?? '') === 'block_403' && ($data['route'] ?? '') === 'fallback')) {
            http_response_code(403);
            exit('Forbidden');
        }
        if (!empty($data['route']) && $data['route'] === 'target') {
            serve_target_page($config, $data);
        }
    }
    if (empty($GLOBALS['__td_local_include'])) {
        serve_safe_page($config, $data ?? []);
    }
} elseif (empty($GLOBALS['__td_local_include'])) {
    serve_safe_page($config);
}

if (!empty($GLOBALS['__td_local_include'])) {
    include $GLOBALS['__td_local_include'];
    exit;
}
?>`;
  }

  /**
   * Generates a drop-in Vercel / Next.js / Edge JavaScript middleware snippet
   */
  static generateEdgeMiddlewareSnippet(config: { slug: string; apiBaseUrl: string }): string {
    const { slug, apiBaseUrl } = config;
    return `/**
 * 180workspace Traffic Director - Server-Side Edge Middleware
 * Place in middleware.js (or middleware.ts) at the root of your Vercel / Next.js / Node app
 */
export const config = {
  matcher: ['/((?!assets|_next|favicon.ico|.*\\\\..*).*)'],
};

export default async function middleware(request) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '';
  const ua = request.headers.get('user-agent') || '';
  const ref = request.headers.get('referer') || '';
  const lang = request.headers.get('accept-language') || '';
  const url = request.url;
  const baseOrigin = new URL(url).origin + '/';
  const evaluateUrl = '${apiBaseUrl.replace(/\/+$/, '')}/api/v1/traffic-director/evaluate/${slug}';
  const streamProxyBase = '${apiBaseUrl.replace(/\/+$/, '')}/r/_proxy/stream';

  const fwdHeaders = {
    'sec-ch-ua': request.headers.get('sec-ch-ua') || '',
    'sec-ch-ua-mobile': request.headers.get('sec-ch-ua-mobile') || '',
    'sec-ch-ua-platform': request.headers.get('sec-ch-ua-platform') || '',
    'sec-fetch-site': request.headers.get('sec-fetch-site') || '',
    'sec-fetch-mode': request.headers.get('sec-fetch-mode') || '',
    'sec-fetch-dest': request.headers.get('sec-fetch-dest') || '',
    'accept-language': lang,
  };

  try {
    const res = await fetch(evaluateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, userAgent: ua, referrer: ref, language: lang, url, integrationMethod: 'edge_middleware', headers: fwdHeaders }),
      signal: AbortSignal.timeout(1200)
    });

    if (res.ok) {
      const data = await res.json();
      const action = (data?.actionType || '').toLowerCase();
      const isProxyAction = action === 'proxy_target_offer' || action === 'proxy_safe_page' || action === 'rewrite' || action.includes('proxy');

      // Local folder file override on fallback (e.g. safe.html or /landing/white.html inside host root)
      if (data?.route === 'fallback' && data?.safePageSourceMode === 'local_file' && data?.safePageLocalPath) {
        const cleanLocal = '/' + data.safePageLocalPath.replace(/^\/+/, '');
        if (new URL(url).pathname !== cleanLocal) {
          const localRes = await fetch(new URL(cleanLocal, url), { signal: AbortSignal.timeout(2000) });
          if (localRes.ok) {
            return new Response(await localRes.text(), {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
            });
          }
        }
      }

      // Hosted Safe Page override (fallback + uploaded static safePageHtml)
      if (data?.route === 'fallback' && data?.safePageHostedUrl) {
        const safeRes = await fetch(data.safePageHostedUrl, { signal: AbortSignal.timeout(2500) });
        if (safeRes.ok) {
          return new Response(await safeRes.text(), {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
          });
        }
      }

      // 200 OK In-Place Reverse Proxy for target OR proxied fallback
      if (data?.success && isProxyAction && data?.destinationUrl) {
        if (url !== data.destinationUrl && !url.startsWith(data.destinationUrl)) {
          const proxyRes = await fetch(
            streamProxyBase + '?url=' + encodeURIComponent(data.destinationUrl) + '&base=' + encodeURIComponent(baseOrigin),
            {
              headers: { 'User-Agent': ua, 'Accept-Language': lang },
              signal: AbortSignal.timeout(3500)
            }
          );
          if (proxyRes.ok) {
            return new Response(await proxyRes.text(), {
              status: 200,
              headers: {
                'Content-Type': proxyRes.headers.get('content-type') || 'text/html; charset=utf-8',
                'Cache-Control': 'no-store, no-cache, must-revalidate'
              }
            });
          }
        }
      }

      // 302 Redirect for target rules configured with standard redirection
      if (data?.success && data?.route === 'target' && data?.destinationUrl) {
        if (url !== data.destinationUrl && !url.startsWith(data.destinationUrl)) {
          return Response.redirect(data.destinationUrl, 302);
        }
      }
    }
  } catch (err) {
    // Fail silently: serve the normal safe page on timeout or error
  }
}`;
  }

  /**
   * Generates a pre-click embeddable dynamic ad script
   */
  static generateEmbedTagJs(config: EmbedTagConfig): string {
    const { 
      targetUrl, 
      fallbackUrl, 
      creativeUrl = 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=600&auto=format&fit=crop&q=80', 
      fallbackCreativeUrl = 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80',
      width = 300, 
      height = 250 
    } = config;

    return `(function() {
  var targetUrl = ${JSON.stringify(targetUrl)};
  var fallbackUrl = ${JSON.stringify(fallbackUrl)};
  var creativeUrl = ${JSON.stringify(creativeUrl)};
  var fallbackCreativeUrl = ${JSON.stringify(fallbackCreativeUrl)};
  var width = ${width};
  var height = ${height};

  var ua = (navigator.userAgent || '').toLowerCase();
  var isMobileUa = /iphone|ipad|ipod|android|mobile/.test(ua);
  var touchPoints = navigator.maxTouchPoints || 0;
  var hasTouch = ('ontouchstart' in window) || (touchPoints > 0);
  var isWebdriver = navigator.webdriver === true;

  var isHuman = !isWebdriver;
  if (isMobileUa && !hasTouch) isHuman = false;

  var dest = isHuman ? targetUrl : fallbackUrl;
  var creative = isHuman ? creativeUrl : fallbackCreativeUrl;

  var container = document.currentScript ? document.currentScript.parentNode : document.body;
  var wrapper = document.createElement('div');
  wrapper.style.width = width + 'px';
  wrapper.style.height = height + 'px';
  wrapper.style.overflow = 'hidden';
  wrapper.style.display = 'inline-block';
  wrapper.style.position = 'relative';

  var link = document.createElement('a');
  link.href = dest;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'block';
  link.style.width = '100%';
  link.style.height = '100%';

  var img = document.createElement('img');
  img.src = creative;
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'cover';
  img.alt = 'Advertisement';

  link.appendChild(img);
  wrapper.appendChild(link);
  container.appendChild(wrapper);
})();`;
  }

  /**
   * Generates a high-performance, bot-shielded Universal Meta Pixel & CAPI tag bundle.
   * Features:
   * 1. Multi-pixel broadcast (Master + Backup Pixels).
   * 2. Shared `event_id` generation for browser & server deduplication.
   * 3. Automated form submission & SPA navigation tracking.
   * 4. Bot-gated conversion suppression (preserves Meta machine learning).
   */
  /**
   * Generates a stealth, dual-engine Universal Pixel Tag supporting:
   * 1. Meta Pixel & Conversions API (CAPI v19.0+) with Advanced Matching & Deduplication
   * 2. Google Ads (gtag.js) with Enhanced Conversions & Consent Mode v2
   * 3. Hardware-level bot suppression shielding machine learning models
   */
  /**
   * Generates a stealth, dual-engine Universal Pixel Tag supporting:
   * 1. Meta Pixel & Conversions API (CAPI v19.0+) with Advanced Matching & Deduplication
   * 2. Google Ads (gtag.js) with Enhanced Conversions & Consent Mode v2
   * 3. Hardware-level bot suppression shielding machine learning models
   */
  static generateUniversalPixelTag(config: {
    slug: string;
    apiBaseUrl: string;
    activePlatform?: 'meta' | 'google' | 'both';
    masterPixelId?: string | null;
    backupPixelIds?: string[];
    enableCapi?: boolean;
    enableLdu?: boolean;
    googleConversionId?: string | null;
    googleConversionLabels?: Record<string, string> | null;
    enableGoogleEnhancedConversions?: boolean;
    enableGoogleConsentMode?: boolean;
    googleDefaultConsent?: 'granted' | 'denied';
    fireOnBots?: boolean;
    trackPageViews?: boolean;
    trackOutbound?: boolean;
    events?: Array<{
      eventName: string;
      triggerType: string;
      selector?: string;
      urlPattern?: string;
      eventValueKey?: string;
      currency?: string;
    }>;
  }): string {
    const {
      slug,
      apiBaseUrl,
      activePlatform = 'both',
      masterPixelId,
      backupPixelIds = [],
      enableCapi = true,
      enableLdu = false,
      googleConversionId,
      googleConversionLabels = {},
      enableGoogleEnhancedConversions = true,
      enableGoogleConsentMode = true,
      googleDefaultConsent = 'granted',
      fireOnBots = false,
      trackPageViews = true,
      trackOutbound = true,
      events = []
    } = config;

    const allPixelIds = masterPixelId 
      ? [masterPixelId, ...backupPixelIds.filter(id => id && id !== masterPixelId)]
      : backupPixelIds.filter(Boolean);

    const hasMeta = (activePlatform === 'meta' || activePlatform === 'both') && allPixelIds.length > 0;
    const hasGoogle = (activePlatform === 'google' || activePlatform === 'both') && Boolean(googleConversionId);

    const safeBaseUrl = JSON.stringify(apiBaseUrl.replace(/\/+$/, ''));
    const safeSlug = JSON.stringify(slug);
    const safePixelIds = JSON.stringify(allPixelIds);
    const safeGId = JSON.stringify(googleConversionId || '');
    const safeGLabels = JSON.stringify(googleConversionLabels || {});
    const safeGConsent = JSON.stringify(googleDefaultConsent || 'granted');
    const safeEvents = JSON.stringify(events);

    // Dynamic Meta Code Block (Only included if Meta is active)
    const metaInitBlock = hasMeta ? `
    // --- Meta Pixel (fbevents.js) ---
    if (!w.fbq) {
      var n = w.fbq = function() {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!w._fbq) w._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      var t = d.createElement(s);
      t.async = true;
      t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      var f = d.getElementsByTagName(s)[0];
      if (f && f.parentNode) f.parentNode.insertBefore(t, f);
    }

    ${enableLdu ? "try { w.fbq('dataProcessingOptions', ['LDU'], 0, 0); } catch(e) {}" : ''}

    var _baseMatch = _extId ? { external_id: _extId } : {};
    for (var i = 0; i < _pixels.length; i++) {
      w.fbq('init', _pixels[i], _baseMatch);
      try { w.fbq('set', 'autoConfig', true, _pixels[i]); } catch(acErr) {}
    }
` : '';

    // Dynamic Google Tag Code Block (Only included if Google is active)
    const googleInitBlock = hasGoogle ? `
    // --- Google Tag (gtag.js) & Consent Mode v2 ---
    w.dataLayer = w.dataLayer || [];
    if (!w.gtag) {
      w.gtag = function() { w.dataLayer.push(arguments); };
    }

    ${enableGoogleConsentMode ? `
    w.gtag('consent', 'default', {
      'ad_storage': ${safeGConsent},
      'analytics_storage': ${safeGConsent},
      'ad_user_data': ${safeGConsent},
      'ad_personalization': ${safeGConsent}
    });` : ''}

    var gt = d.createElement(s);
    gt.async = true;
    gt.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(_gId);
    var gf = d.getElementsByTagName(s)[0];
    if (gf && gf.parentNode) gf.parentNode.insertBefore(gt, gf);

    w.gtag('js', new Date());
    w.gtag('config', _gId, { send_page_view: _trackPv && (!isBot || _fireOnBots) });
` : '';

    // Dynamic Meta Dispatch Block (Single per-pixel dispatch — avoids double-counting)
    const metaDispatchBlock = hasMeta ? `
      try {
        var amData = {};
        if (_extId) amData.external_id = _extId;
        if (extractedUser.email) amData.em = String(extractedUser.email).trim().toLowerCase();
        if (extractedUser.phone) amData.ph = String(extractedUser.phone).replace(/\\D/g, '').replace(/^0+/, '');
        if (extractedUser.firstName) amData.fn = String(extractedUser.firstName).trim().toLowerCase();
        if (extractedUser.lastName) amData.ln = String(extractedUser.lastName).trim().toLowerCase();
        if (extractedUser.city) amData.ct = String(extractedUser.city).trim().toLowerCase();
        if (extractedUser.state) amData.st = String(extractedUser.state).trim().toLowerCase();
        if (extractedUser.postalCode) amData.zp = String(extractedUser.postalCode).trim().toLowerCase();
        if (extractedUser.country) amData.country = String(extractedUser.country).trim().toLowerCase();
        if (extractedUser.gender) {
          var gender = String(extractedUser.gender).trim().toLowerCase();
          if (/^(f|female|woman|women)$/.test(gender)) amData.ge = 'f';
          else if (/^(m|male|man|men)$/.test(gender)) amData.ge = 'm';
        }
        if (extractedUser.dob) amData.db = String(extractedUser.dob).replace(/[^0-9]/g, '');

        var hasNewPii = Boolean(amData.em || amData.ph || amData.fn || amData.ln || amData.ct || amData.st || amData.zp || amData.ge || amData.db);
        for (var pi = 0; pi < _pixels.length; pi++) {
          if (hasNewPii) {
            try { w.fbq('init', _pixels[pi], amData); } catch(amErr) {}
          }
          w.fbq('trackSingle', _pixels[pi], eventName, customData, { eventID: eventId });
        }
      } catch(err) {}
` : '';

    // Dynamic S2S Telemetry Beacon (Website Analytics + Meta CAPI & Google Ads Logging)
    const telemetryBeaconBlock = `
      sendBeaconPayload(eventName, eventId, customData, extractedUser, dispatchOpts);
    `;

    // Dynamic Google Dispatch Block
    const googleDispatchBlock = hasGoogle ? `
      if (w.gtag) {
        try {
          ${enableGoogleEnhancedConversions ? `
          if (extractedUser.email || extractedUser.phone || extractedUser.postalCode) {
            w.gtag('set', 'user_data', {
              email: extractedUser.email || undefined,
              phone_number: extractedUser.phone || undefined,
              address: {
                first_name: extractedUser.firstName || undefined,
                last_name: extractedUser.lastName || undefined,
                city: extractedUser.city || undefined,
                  region: extractedUser.state || undefined,
                postal_code: extractedUser.postalCode || undefined,
                country: extractedUser.country || undefined
              }
            });
          }` : ''}

          var sendToLabel = _gLabels[eventName] || _gLabels['default'] || '';
          var gPayload = {
            value: customData.value || 0,
            currency: customData.currency || 'USD',
            transaction_id: customData.transaction_id || customData.order_id || eventId
          };
          if (sendToLabel) {
            gPayload.send_to = sendToLabel;
          }

          w.gtag('event', 'conversion', gPayload);

          // Standard Google Ads / GA4 event mapping
          var gStandardEvents = {
            'Purchase': 'purchase',
            'Donate': 'donate',
            'InitiateCheckout': 'begin_checkout',
            'AddPaymentInfo': 'add_payment_info',
            'AddToCart': 'add_to_cart',
            'AddToWishlist': 'add_to_wishlist',
            'ViewContent': 'view_item',
            'Lead': 'generate_lead',
            'CompleteRegistration': 'sign_up',
            'Contact': 'contact',
            'SubmitApplication': 'submit_application',
            'Schedule': 'book_appointment',
            'Search': 'search'
          };
          var gStdName = gStandardEvents[eventName];
          if (gStdName) {
            w.gtag('event', gStdName, gPayload);
          }
        } catch(gErr) {}
      }
` : '';

    return `/** 180workspace Universal Advertising Pixel & Conversion Engine **/
(function(w, d, s) {
  'use strict';
  try {
    var _guardKey = '__td_px_' + ${safeSlug};
    if (w[_guardKey]) return;
    w[_guardKey] = true;

    var _bUrl = ${safeBaseUrl};
    var _slug = ${safeSlug};
    var _pixels = ${safePixelIds};
    var _gId = ${safeGId};
    var _gLabels = ${safeGLabels};
    var _rules = ${safeEvents};
    var _fireOnBots = ${fireOnBots ? 'true' : 'false'};
    var _trackPv = ${trackPageViews ? 'true' : 'false'};
    var _trackOut = ${trackOutbound ? 'true' : 'false'};
    var _firedKeys = {};
    var _processedOrders = {};

    // 1. Hardware Telemetry & Bot Detection Shield
    var nav = navigator || {};
    var ua = (nav.userAgent || '').toLowerCase();
    var isMobile = /iphone|ipad|ipod|android|mobile/.test(ua);
    var tp = nav.maxTouchPoints || 0;
    var hasTouch = ('ontouchstart' in w) || (tp > 0);
    var isWd = (navigator.webdriver === true) || nav.webdriver === true || !!w.__nightmare || !!w._phantom || !!w.callPhantom;
    
    var isEmulatedGpu = false;
    var _gpuRenderer = '';
    try {
      var cv = d.createElement('canvas');
      var gl = cv.getContext('webgl') || cv.getContext('experimental-webgl');
      if (gl) {
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          _gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          var gpu = _gpuRenderer.toLowerCase();
          if (gpu.indexOf('swiftshader') !== -1 || gpu.indexOf('llvmpipe') !== -1 || gpu.indexOf('software rasterizer') !== -1) {
            isEmulatedGpu = true;
          }
        }
      }
    } catch(e) {}

    var _clientTz = '';
    try {
      if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        _clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      }
    } catch(tzErr) {}
    var _scrW = (w.screen && typeof w.screen.width === 'number') ? w.screen.width : undefined;
    var _scrH = (w.screen && typeof w.screen.height === 'number') ? w.screen.height : undefined;

    var isBot = isWd || isEmulatedGpu || (isMobile && !hasTouch && tp === 0);

    // --- First-Party Attribution & Cookie Persistence ---
    function getCookie(name) {
      var parts = (d.cookie || '').split('; ');
      for (var i = 0; i < parts.length; i++) {
        var c = parts[i].split('=');
        if (c[0] === name) return decodeURIComponent(c.slice(1).join('='));
      }
      return '';
    }
    function setCookie(name, val, days) {
      try {
        var exp = new Date(Date.now() + (days || 90) * 864e5).toUTCString();
        var host = (w.location.hostname || '').replace(/^www\\./, '');
        if (host && host !== 'localhost' && !/^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(host)) {
          d.cookie = name + '=' + encodeURIComponent(val) + '; expires=' + exp + '; path=/; domain=.' + host + '; SameSite=Lax';
        }
        if (d.cookie.indexOf(name + '=') === -1) {
          d.cookie = name + '=' + encodeURIComponent(val) + '; expires=' + exp + '; path=/; SameSite=Lax';
        }
      } catch(e) {}
    }

    var _extId = getCookie('_td_uid');
    try {
      if (!_extId && w.localStorage) _extId = w.localStorage.getItem('_td_eid') || '';
    } catch(lsGetErr) {}
    if (!_extId) {
      _extId = 'td_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 11);
    }
    setCookie('_td_uid', _extId, 365);
    try {
      if (w.localStorage) w.localStorage.setItem('_td_eid', _extId);
    } catch(lsSetErr) {}
    var _visitSessionId = '';
    try {
      if (w.sessionStorage) {
        var _vsRaw = w.sessionStorage.getItem('_td_vs');
        if (_vsRaw) {
          var _vsObj = JSON.parse(_vsRaw);
          if (_vsObj && _vsObj.id && (Date.now() - Number(_vsObj.ts || 0)) < 1800000) {
            _visitSessionId = _vsObj.id;
          }
        }
      }
    } catch(vsErr) {}
    if (!_visitSessionId) {
      _visitSessionId = 'td_vs_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
    }
    try {
      if (w.sessionStorage) w.sessionStorage.setItem('_td_vs', JSON.stringify({ id: _visitSessionId, ts: Date.now() }));
    } catch(vsSetErr) {}

    var _fbc = getCookie('_fbc');
    var _fbp = getCookie('_fbp');
    var _gcl_aw = getCookie('_gcl_aw');
    var _gcl_wb = getCookie('_gcl_wb');
    var _gcl_gb = getCookie('_gcl_gb');

    function mergeStoredUser(u) {
      var out = {};
      try {
        var saved = w.sessionStorage ? JSON.parse(w.sessionStorage.getItem('_td_u') || '{}') : {};
        var keys = ['email', 'phone', 'firstName', 'lastName', 'postalCode', 'city', 'state', 'country', 'gender', 'dob', 'subscriptionId'];
        for (var ki = 0; ki < keys.length; ki++) {
          var k = keys[ki];
          var val = (u && u[k]) ? String(u[k]).trim() : (saved[k] || '');
          if (val) {
            out[k] = val;
            saved[k] = val;
          }
        }
        if (w.sessionStorage) w.sessionStorage.setItem('_td_u', JSON.stringify(saved));
      } catch(se) {
        return u || {};
      }
      return out;
    }

    try {
      var searchStr = w.location.search.substring(1);
      if (searchStr) {
        var pairs = searchStr.split('&');
        for (var p = 0; p < pairs.length; p++) {
          var kv = pairs[p].split('=');
          var k = kv[0];
          var v = decodeURIComponent(kv[1] || '');
          if (k === 'fbclid') {
            _fbc = 'fb.1.' + Date.now() + '.' + v;
            setCookie('_fbc', _fbc, 90);
          } else if (k === 'gclid') {
            _gcl_aw = 'GCL.' + Math.floor(Date.now() / 1000) + '.' + v;
            setCookie('_gcl_aw', _gcl_aw, 90);
          } else if (k === 'wbraid') {
            _gcl_wb = 'GCL.' + Math.floor(Date.now() / 1000) + '.' + v;
            setCookie('_gcl_wb', _gcl_wb, 90);
          } else if (k === 'gbraid') {
            _gcl_gb = 'GCL.' + Math.floor(Date.now() / 1000) + '.' + v;
            setCookie('_gcl_gb', _gcl_gb, 90);
          }
        }
      }
    } catch(e) {}

    if (!_fbp && ${hasMeta ? 'true' : 'false'}) {
      _fbp = 'fb.1.' + Date.now() + '.' + Math.floor(Math.random() * 1e10);
      setCookie('_fbp', _fbp, 730);
    }

    ${metaInitBlock}

    ${googleInitBlock}

    // Deterministic Event ID Generator (Shared Deduplication)
    function genEventId() {
      return 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 9);
    }

    function sendBeaconPayload(eventName, eventId, customData, extractedUser, dispatchOpts) {
      try {
        var beaconPayload = {
          slug: _slug,
          visitSessionId: _visitSessionId,
          externalId: _extId,
          eventName: eventName,
          eventId: eventId,
          eventSourceUrl: w.location.href,
          customData: customData,
          userData: {
            email: extractedUser.email,
            phone: extractedUser.phone,
            firstName: extractedUser.firstName,
            lastName: extractedUser.lastName,
            city: extractedUser.city,
            state: extractedUser.state,
            postalCode: extractedUser.postalCode,
            country: extractedUser.country,
            gender: extractedUser.gender,
            dob: extractedUser.dob,
            subscriptionId: extractedUser.subscriptionId,
            externalId: _extId,
            fbp: _fbp,
            fbc: _fbc,
            gclid: _gcl_aw,
            wbraid: _gcl_wb,
            gbraid: _gcl_gb
          },
          telemetry: {
            url: w.location.href,
            pageTitle: d.title || '',
            referrer: d.referrer || '',
            userAgent: nav.userAgent || '',
            language: nav.language || '',
            clientTimezone: _clientTz,
            screenWidth: _scrW,
            screenHeight: _scrH,
            viewportWidth: w.innerWidth || 0,
            viewportHeight: w.innerHeight || 0,
            dpr: typeof w.devicePixelRatio === 'number' ? w.devicePixelRatio : 1,
            deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
            hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
            connectionEffectiveType: (nav.connection && nav.connection.effectiveType) ? String(nav.connection.effectiveType) : '',
            downlink: (nav.connection && typeof nav.connection.downlink === 'number') ? nav.connection.downlink : undefined,
            rtt: (nav.connection && typeof nav.connection.rtt === 'number') ? nav.connection.rtt : undefined,
            touchPoints: tp,
            gpuRenderer: _gpuRenderer,
            isWebdriver: isWd,
            adBlockerDetected: Boolean((${hasMeta ? 'true' : 'false'} && !w.fbq) || (${hasGoogle ? 'true' : 'false'} && !w.gtag)),
            integrationMethod: 'universal_pixel'
          },
          recordAnalytics: Boolean(dispatchOpts && dispatchOpts.recordAnalytics && !dispatchOpts.isSpaNavigation),
          isSpaNavigation: Boolean(dispatchOpts && dispatchOpts.isSpaNavigation),
          analyticsOnly: Boolean(dispatchOpts && dispatchOpts.analyticsOnly),
          isBot: isBot,
          optOut: extractedUser.optOut,
          originalEventData: extractedUser.originalEventData
        };

        var bodyStr = JSON.stringify(beaconPayload);
        var sent = false;
        if (nav.sendBeacon) {
          try {
            if (typeof Blob !== 'undefined') {
              sent = nav.sendBeacon(_bUrl + '/pixel/event', new Blob([bodyStr], { type: 'text/plain;charset=UTF-8' }));
            } else {
              sent = nav.sendBeacon(_bUrl + '/pixel/event', bodyStr);
            }
          } catch(sbErr) { sent = false; }
        }
        if (!sent) {
          fetch(_bUrl + '/pixel/event', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: bodyStr,
            keepalive: true
          }).catch(function() {});
        }
      } catch(bErr) {}
    }

    // Unified Multi-Platform Event Dispatcher
    function dispatchEvent(eventName, customData, extractedUser, dispatchOpts) {
      customData = customData || {};
      dispatchOpts = dispatchOpts || {};
      if ((eventName === 'Purchase' || eventName === 'Donate') && customData.order_id) {
        var orderKey = '__td_order_' + _slug + '_' + encodeURIComponent(String(customData.order_id));
        if (_processedOrders[orderKey]) return;
        try {
          if (w.sessionStorage && w.sessionStorage.getItem(orderKey)) {
            _processedOrders[orderKey] = true;
            return;
          }
          if (w.sessionStorage) w.sessionStorage.setItem(orderKey, '1');
        } catch(orderStorageError) {}
        _processedOrders[orderKey] = true;
      }
      var isOrderEvent = (eventName === 'Purchase' || eventName === 'Donate') && customData.order_id;
      var eventId = (dispatchOpts && dispatchOpts.eventId)
        ? String(dispatchOpts.eventId)
        : isOrderEvent
          ? 'td_' + encodeURIComponent(String(_slug).replace(/\\.js$/, '').trim()) +
            '_' + String(eventName).toLowerCase() +
            '_' + encodeURIComponent(String(customData.order_id).trim())
          : genEventId();
      var suppliedUserData = extractedUser || {};
      extractedUser = mergeStoredUser(suppliedUserData);
      if (typeof suppliedUserData.optOut === 'boolean') extractedUser.optOut = suppliedUserData.optOut;
      if (suppliedUserData.originalEventData && typeof suppliedUserData.originalEventData === 'object') {
        extractedUser.originalEventData = suppliedUserData.originalEventData;
      }

      var suppressAds = (isBot && !_fireOnBots) || Boolean(dispatchOpts.analyticsOnly);
      if (!suppressAds) {
        ${metaDispatchBlock}

        ${googleDispatchBlock}
      }

      ${telemetryBeaconBlock}
    }

    function firePageViewEvent() {
      var shouldFireAdPv = _trackPv && ${hasMeta || Boolean(googleConversionLabels?.PageView) ? 'true' : 'false'};
      dispatchEvent('PageView', {}, {}, {
        recordAnalytics: true,
        analyticsOnly: !shouldFireAdPv
      });
    }

    // Track Initial PageView (Website Analytics + Ad Pixels if enabled)
    firePageViewEvent();

    // Identity Extraction Helper (DOM Forms)
    function extractFormIdentity(form) {
      var user = {
        email: '', phone: '', firstName: '', lastName: '', postalCode: '',
        city: '', state: '', country: '', gender: '', dob: '', subscriptionId: ''
      };
      try {
        var inputs = form.querySelectorAll('input, select, textarea');
        for (var i = 0; i < inputs.length; i++) {
          var inp = inputs[i];
          var name = (inp.name || inp.id || '').toLowerCase();
          var type = (inp.type || '').toLowerCase();
          var auto = (inp.getAttribute('autocomplete') || '').toLowerCase();
          var val = (inp.value || '').trim();
          if (!val) continue;

          // Email
          if (!user.email && (type === 'email' || name.indexOf('email') !== -1 || name.indexOf('mail') !== -1 || auto.indexOf('email') !== -1)) {
            if (val.indexOf('@') !== -1) user.email = val;
          }
          // Phone
          if (!user.phone && (type === 'tel' || name.indexOf('phone') !== -1 || name.indexOf('tel') !== -1 || name.indexOf('mobile') !== -1 || auto.indexOf('tel') !== -1)) {
            user.phone = val;
          }
          // First Name
          if (!user.firstName && (name.indexOf('fname') !== -1 || name.indexOf('first_name') !== -1 || name.indexOf('firstname') !== -1 || auto.indexOf('given-name') !== -1)) {
            user.firstName = val;
          }
          // Last Name
          if (!user.lastName && (name.indexOf('lname') !== -1 || name.indexOf('last_name') !== -1 || name.indexOf('lastname') !== -1 || auto.indexOf('family-name') !== -1)) {
            user.lastName = val;
          }
          // Full Name Fallback
          if (!user.firstName && !user.lastName && (name === 'name' || name === 'fullname' || name === 'full_name' || auto === 'name')) {
            var parts = val.split(' ');
            user.firstName = parts[0] || '';
            user.lastName = parts.slice(1).join(' ') || '';
          }
          // Zip / Postal
          if (!user.postalCode && (name.indexOf('zip') !== -1 || name.indexOf('postal') !== -1 || auto.indexOf('postal-code') !== -1)) {
            user.postalCode = val;
          }
          // City
          if (!user.city && (name.indexOf('city') !== -1 || auto.indexOf('address-level2') !== -1)) {
            user.city = val;
          }
          // Country
          if (!user.country && (name.indexOf('country') !== -1 || auto.indexOf('country') !== -1)) {
            user.country = val;
          }
          if (!user.state && (name.indexOf('state') !== -1 || name.indexOf('province') !== -1 || name.indexOf('region') !== -1 || auto.indexOf('address-level1') !== -1)) {
            user.state = val;
          }
          if (!user.gender && (name.indexOf('gender') !== -1 || name === 'sex')) {
            user.gender = val;
          }
          if (!user.dob && (name.indexOf('dob') !== -1 || name.indexOf('birth') !== -1 || auto === 'bday')) {
            user.dob = val;
          }
          if (!user.subscriptionId && (name.indexOf('subscription') !== -1 || name === 'sub_id')) {
            user.subscriptionId = val;
          }
        }
      } catch(ex) {}
      return user;
    }

    function persistFormInput(input) {
      if (!input || !input.value) return;
      var identity = extractFormIdentity({ querySelectorAll: function() { return [input]; } });
      mergeStoredUser(identity);
    }

    d.addEventListener('change', function(e) {
      var input = e.target;
      if (input && /^(INPUT|SELECT|TEXTAREA)$/.test(input.nodeName || '')) persistFormInput(input);
    }, true);
    d.addEventListener('blur', function(e) {
      var input = e.target;
      if (input && /^(INPUT|SELECT|TEXTAREA)$/.test(input.nodeName || '')) persistFormInput(input);
    }, true);

    function safeMatches(el, sel) {
      if (!el || !sel || !el.matches) return false;
      try { return el.matches(sel) || Boolean(el.closest && el.closest(sel)); } catch(e) { return false; }
    }

    function parseQueryMap() {
      var qParams = {};
      try {
        var searchStr = w.location.search || '';
        if (searchStr.length > 1) {
          var pairs = searchStr.substring(1).split('&');
          for (var p = 0; p < pairs.length; p++) {
            var kv = pairs[p].split('=');
            if (kv[0]) {
              qParams[decodeURIComponent(kv[0]).toLowerCase()] = decodeURIComponent(kv.slice(1).join('=') || '');
            }
          }
        }
      } catch(e) {}
      return qParams;
    }

    function extractCatalogData(qParams) {
      var catalog = {};
      var contentId = qParams['sku'] || qParams['product_id'] || qParams['productid'] || qParams['item_id'] || '';
      var contentName = qParams['product'] || qParams['item'] || '';
      var price = qParams['price'] || qParams['amount'] || '';
      var currency = qParams['currency'] || qParams['curr'] || '';

      function readMeta(key) {
        try {
          var node = d.querySelector('meta[property="' + key + '"],meta[name="' + key + '"]');
          return node && node.content ? String(node.content).trim() : '';
        } catch(e) { return ''; }
      }

      function findProduct(node) {
        if (!node) return null;
        if (Array.isArray(node)) {
          for (var i = 0; i < node.length; i++) {
            var found = findProduct(node[i]);
            if (found) return found;
          }
          return null;
        }
        if (typeof node !== 'object') return null;
        var type = node['@type'];
        if (type === 'Product' || (Array.isArray(type) && type.indexOf('Product') !== -1)) return node;
        if (node['@graph']) return findProduct(node['@graph']);
        return null;
      }

      try {
        var scripts = d.querySelectorAll('script[type="application/ld+json"]');
        for (var si = 0; si < scripts.length; si++) {
          var parsed;
          try { parsed = JSON.parse(scripts[si].textContent || ''); } catch(invalidJsonLd) { continue; }
          var product = findProduct(parsed);
          if (!product) continue;
          contentId = contentId || product.sku || product.productID || product.mpn || product['@id'] || '';
          contentName = contentName || product.name || '';
          var offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
          if (offer && typeof offer === 'object') {
            price = price || offer.price || offer.lowPrice || '';
            currency = currency || offer.priceCurrency || '';
          }
          break;
        }
      } catch(jsonLdError) {}

      contentId = contentId || readMeta('product:retailer_item_id') || readMeta('product:sku') || readMeta('og:product_id');
      contentName = contentName || readMeta('og:title') || d.title || '';
      price = price || readMeta('product:price:amount') || readMeta('og:price:amount');
      currency = currency || readMeta('product:price:currency') || readMeta('og:price:currency') || 'USD';

      if (contentId) {
        catalog.content_ids = [String(contentId)];
        catalog.contents = [{
          id: String(contentId),
          quantity: Math.max(1, parseInt(qParams['quantity'] || '1', 10) || 1)
        }];
        catalog.content_type = 'product';
      }
      if (contentName) catalog.content_name = String(contentName);
      var priceNumber = parseFloat(String(price).replace(/[^0-9.]/g, ''));
      if (isFinite(priceNumber) && priceNumber >= 0) {
        catalog.value = priceNumber;
        if (catalog.contents && catalog.contents.length) catalog.contents[0].item_price = priceNumber;
      }
      if (currency) catalog.currency = String(currency).toUpperCase();
      return catalog;
    }

    function buildCommercePayload(rule, qParams, fallbackName) {
      var val = 0;
      if (rule && rule.eventValueKey && qParams[rule.eventValueKey.toLowerCase()]) {
        val = parseFloat(qParams[rule.eventValueKey.toLowerCase()]) || 0;
      } else if (qParams['amount']) {
        val = parseFloat(qParams['amount']) || 0;
      } else if (qParams['value']) {
        val = parseFloat(qParams['value']) || 0;
      } else if (qParams['val']) {
        val = parseFloat(qParams['val']) || 0;
      } else if (qParams['price']) {
        val = parseFloat(qParams['price']) || 0;
      } else if (qParams['total']) {
        val = parseFloat(qParams['total']) || 0;
      } else if (rule && rule.value) {
        val = parseFloat(rule.value) || 0;
      }

      var cur = (rule && rule.currency) || qParams['currency'] || qParams['curr'] || 'INR';
      var orderId = qParams['txnid'] || qParams['order_id'] || qParams['orderid'] || qParams['transaction_id'] || qParams['payment_id'] || qParams['paymentid'] || '';
      var customer = {
        firstName: qParams['name'] || qParams['fname'] || qParams['first_name'] || '',
        phone: qParams['phone'] || qParams['mobile'] || qParams['tel'] || '',
        email: qParams['email'] || qParams['mail'] || ''
      };
      var payloadData = {
        value: val,
        currency: cur,
        content_name: qParams['item'] || qParams['cause'] || qParams['product'] || d.title || fallbackName || (rule && rule.eventName) || 'Event'
      };
      if (orderId) {
        payloadData.order_id = orderId;
        payloadData.transaction_id = orderId;
      }
      var catalogData = extractCatalogData(qParams);
      for (var catalogKey in catalogData) {
        if (payloadData[catalogKey] === undefined || payloadData[catalogKey] === null || payloadData[catalogKey] === '') {
          payloadData[catalogKey] = catalogData[catalogKey];
        }
      }
      if (!qParams['item'] && !qParams['cause'] && !qParams['product'] && catalogData.content_name) {
        payloadData.content_name = catalogData.content_name;
      }
      if (val <= 0 && typeof catalogData.value === 'number') {
        payloadData.value = catalogData.value;
      }
      if (!(rule && rule.currency) && !qParams['currency'] && !qParams['curr'] && catalogData.currency) {
        payloadData.currency = catalogData.currency;
      }
      return { payloadData: payloadData, customer: customer };
    }

    function isRuleActive(evName) {
      for (var r = 0; r < _rules.length; r++) {
        if (_rules[r].isEnabled !== false && _rules[r].eventName === evName) return _rules[r];
      }
      return null;
    }

    function matchUrlPattern(pattern, currentHref, currentPath) {
      if (!pattern) return false;
      var targets = [currentHref, currentPath];
      for (var ti = 0; ti < targets.length; ti++) {
        var s = targets[ti];
        if (pattern.indexOf('*') === -1) {
          if (s.indexOf(pattern) !== -1) return true;
        } else {
          var parts = pattern.split('*'), pos = 0, ok = true;
          for (var pi = 0; pi < parts.length; pi++) {
            if (!parts[pi]) continue;
            var idx = s.indexOf(parts[pi], pos);
            if (idx === -1) { ok = false; break; }
            pos = idx + parts[pi].length;
          }
          if (ok) return true;
        }
      }
      return false;
    }

    // Automated Form Submission Tracking (Lead, Purchase, CompleteRegistration, Subscribe, Contact, etc.)
    d.addEventListener('submit', function(e) {
      var form = e.target;
      if (!form || form.nodeName !== 'FORM') return;

      var identity = extractFormIdentity(form);
      var qParams = parseQueryMap();
      var matchedRule = null;

      for (var r = 0; r < _rules.length; r++) {
        var rule = _rules[r];
        if (rule.isEnabled === false) continue;
        if (rule.triggerType === 'form_submit') {
          if (!rule.selector || safeMatches(form, rule.selector)) {
            matchedRule = rule;
            break;
          }
        }
      }

      if (!matchedRule) {
        var formText = ((form.id || '') + ' ' + (form.className || '') + ' ' + (form.action || '')).toLowerCase();
        if (/pay|checkout|donate|order|razorpay|payu|stripe/.test(formText)) {
          matchedRule = isRuleActive('InitiateCheckout') || isRuleActive('Lead');
        } else if (/search/.test(formText)) {
          matchedRule = isRuleActive('Search');
        } else if (/newsletter|subscribe/.test(formText)) {
          matchedRule = isRuleActive('Subscribe') || isRuleActive('Lead');
        } else if (/register|signup|sign-up/.test(formText)) {
          matchedRule = isRuleActive('CompleteRegistration') || isRuleActive('Lead');
        } else if (/apply|application/.test(formText)) {
          matchedRule = isRuleActive('SubmitApplication') || isRuleActive('Lead');
        } else if (/book|schedule|appointment/.test(formText)) {
          matchedRule = isRuleActive('Schedule') || isRuleActive('Lead');
        } else if (/contact/.test(formText)) {
          matchedRule = isRuleActive('Contact') || isRuleActive('Lead');
        } else {
          matchedRule = isRuleActive('Lead');
        }
      }

      var evName = matchedRule ? matchedRule.eventName : 'Lead';
      var resPayload = buildCommercePayload(matchedRule, qParams, form.id || form.action || 'Lead Form');
      var sharedEvtId = '';
      try {
        var evtField = form.querySelector('input[name="_event_id"], input[name="event_id"], input[name="eventId"]');
        sharedEvtId = (evtField && evtField.value) ? String(evtField.value).trim() : '';
        if (!sharedEvtId) {
          sharedEvtId = genEventId();
          var fAct = String((form.getAttribute && form.getAttribute('action')) || form.action || '');
          if (fAct.indexOf('/api/public/capture/') !== -1 || fAct.indexOf('/api/public/forms/') !== -1) {
            var hiddenEvt = d.createElement('input');
            hiddenEvt.type = 'hidden';
            hiddenEvt.name = '_event_id';
            hiddenEvt.value = sharedEvtId;
            form.appendChild(hiddenEvt);
          }
        }
      } catch (evtErr) {}
      dispatchEvent(evName, resPayload.payloadData, identity, sharedEvtId ? { eventId: sharedEvtId } : undefined);
    }, true);

    // Click Triggers, Auto-Intent Checkout/Cart Buttons & Outbound Gateway Tracking
    d.addEventListener('click', function(e) {
      var target = e.target;
      if (!target) return;
      var qParams = parseQueryMap();

      for (var r = 0; r < _rules.length; r++) {
        var rule = _rules[r];
        if (rule.isEnabled === false) continue;
        if (rule.triggerType === 'click' && rule.selector && safeMatches(target, rule.selector)) {
          var clickData = buildCommercePayload(rule, qParams, rule.selector);
          dispatchEvent(rule.eventName || 'Click', clickData.payloadData, clickData.customer);
        }
      }

      // Smart Intent & Outbound Link Detection (InitiateCheckout / AddToCart / Contact)
      var clickable = target.closest ? (target.closest('a, button, [role="button"], input[type="submit"]') || target) : target;
      var txt = (clickable.innerText || clickable.value || clickable.getAttribute && clickable.getAttribute('aria-label') || '').trim().toLowerCase();
      var href = (clickable.getAttribute && clickable.getAttribute('href') || '').trim().toLowerCase();

      if (href && (href.indexOf('tel:') === 0 || href.indexOf('mailto:') === 0 || href.indexOf('wa.me') !== -1 || href.indexOf('whatsapp.com') !== -1)) {
        var contactRule = isRuleActive('Contact');
        if (contactRule || _trackOut) {
          dispatchEvent(contactRule ? 'Contact' : 'Contact', { content_name: href });
        }
        return;
      }

      var icRule = isRuleActive('InitiateCheckout');
      if (icRule && icRule.triggerType === 'auto_intent') {
        if (/pay now|checkout|buy now|proceed|donate now|place order|complete order/.test(txt) || /payu|razorpay|stripe|cashfree|phonepe|paypal|checkout/.test(href)) {
          var icKey = 'ic_' + (w.location.pathname || '/');
          if (!_firedKeys[icKey]) {
            _firedKeys[icKey] = true;
            var icData = buildCommercePayload(icRule, qParams, txt || href || 'Checkout Click');
            dispatchEvent('InitiateCheckout', icData.payloadData, icData.customer);
          }
        }
      }

      var atcRule = isRuleActive('AddToCart');
      if (atcRule && atcRule.triggerType === 'auto_intent') {
        if (/add to cart|add-to-cart|add to bag|add-to-bag/.test(txt)) {
          var atcData = buildCommercePayload(atcRule, qParams, txt || 'Add to Cart');
          dispatchEvent('AddToCart', atcData.payloadData, atcData.customer);
        }
      }

      var intentPatterns = [
        { name: 'AddToWishlist', pattern: /wishlist|wish list|save for later|favorite/ },
        { name: 'CustomizeProduct', pattern: /customi[sz]e|configure product|build your own/ },
        { name: 'FindLocation', pattern: /find (a )?location|store locator|nearest (store|location)/ },
        { name: 'Schedule', pattern: /book (a )?(demo|call|appointment)|schedule/ },
        { name: 'StartTrial', pattern: /start (a )?free trial|try for free/ }
      ];
      for (var ip = 0; ip < intentPatterns.length; ip++) {
        var intentRule = isRuleActive(intentPatterns[ip].name);
        if (intentRule && intentRule.triggerType === 'auto_intent' && intentPatterns[ip].pattern.test(txt)) {
          var intentData = buildCommercePayload(intentRule, qParams, txt || intentRule.eventName);
          dispatchEvent(intentRule.eventName, intentData.payloadData, intentData.customer);
        }
      }

      if (_trackOut && href && href.indexOf('http') === 0 && href.indexOf(w.location.hostname) === -1) {
        if (!icRule || !/payu|razorpay|stripe|cashfree|phonepe|paypal|checkout/.test(href)) {
          // Non-payment external link click recorded silently via beacon without polluting conversion events
        }
      }
    }, true);

    // URL Match, Page Load & Auto-Intent Confirmation Triggers
    function evaluateUrlTriggers() {
      try {
        var currentHref = (w.location.href || '').toLowerCase();
        var currentPath = (w.location.pathname || '').toLowerCase();
        var qParams = parseQueryMap();

        for (var r = 0; r < _rules.length; r++) {
          var rule = _rules[r];
          if (rule.isEnabled === false) continue;

          var dedupKey = (rule.id || rule.eventName) + '::' + currentPath;
          if (_firedKeys[dedupKey]) continue;

          if (rule.triggerType === 'page_load') {
            _firedKeys[dedupKey] = true;
            var plData = buildCommercePayload(rule, qParams, rule.eventName);
            dispatchEvent(rule.eventName || 'ViewContent', plData.payloadData, plData.customer);
            continue;
          }

          if (rule.triggerType === 'url_match') {
            var pattern = (rule.urlPattern || rule.selector || '').trim().toLowerCase();
            if (matchUrlPattern(pattern, currentHref, currentPath)) {
              _firedKeys[dedupKey] = true;
              var umData = buildCommercePayload(rule, qParams, rule.eventName);
              dispatchEvent(rule.eventName || 'Purchase', umData.payloadData, umData.customer);
            }
            continue;
          }

          if (rule.triggerType === 'auto_intent') {
            var customPattern = (rule.urlPattern || '').trim().toLowerCase();
            if (customPattern && matchUrlPattern(customPattern, currentHref, currentPath)) {
              _firedKeys[dedupKey] = true;
              var cpData = buildCommercePayload(rule, qParams, rule.eventName);
              dispatchEvent(rule.eventName, cpData.payloadData, cpData.customer);
              continue;
            }

            // Default Smart Confirmation Detection by Standard Event Type
            if ((rule.eventName === 'Purchase' || rule.eventName === 'Donate') && /thank[-_]?you|thankyou|order[-_]?received|order[-_]?confirmed|payment[-_]?success|donation[-_]?success|receipt|success\\.html|\\/success(?:[/?#]|$)/.test(currentHref)) {
              _firedKeys[dedupKey] = true;
              var buyData = buildCommercePayload(rule, qParams, rule.eventName);
              dispatchEvent(rule.eventName, buyData.payloadData, buyData.customer);
            } else if ((rule.eventName === 'CompleteRegistration' || rule.eventName === 'Subscribe' || rule.eventName === 'StartTrial' || rule.eventName === 'SubmitApplication' || rule.eventName === 'Schedule') && /thank|success|welcome|confirmed|subscribed|booking[-_]?confirmed/.test(currentHref)) {
              _firedKeys[dedupKey] = true;
              var regData = buildCommercePayload(rule, qParams, rule.eventName);
              dispatchEvent(rule.eventName, regData.payloadData, regData.customer);
            } else if (rule.eventName === 'InitiateCheckout' && /\\/checkout|\\/cart\\/checkout|\\/payment/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var chkData = buildCommercePayload(rule, qParams, 'Checkout Page');
              dispatchEvent('InitiateCheckout', chkData.payloadData, chkData.customer);
            } else if (rule.eventName === 'AddPaymentInfo' && /\\/(payment|billing|checkout)(?:\\/|$)/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var paymentData = buildCommercePayload(rule, qParams, 'Payment Information');
              dispatchEvent('AddPaymentInfo', paymentData.payloadData, paymentData.customer);
            } else if (rule.eventName === 'AddToWishlist' && /wishlist|wish-list|favorites?/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var wishlistData = buildCommercePayload(rule, qParams, 'Wishlist');
              dispatchEvent('AddToWishlist', wishlistData.payloadData, wishlistData.customer);
            } else if (rule.eventName === 'CustomizeProduct' && /customi[sz]e|configurator|product-builder/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var customizeData = buildCommercePayload(rule, qParams, 'Product Customization');
              dispatchEvent('CustomizeProduct', customizeData.payloadData, customizeData.customer);
            } else if (rule.eventName === 'FindLocation' && /locator|find-location|store-location/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var locationData = buildCommercePayload(rule, qParams, 'Location Search');
              dispatchEvent('FindLocation', locationData.payloadData, locationData.customer);
            } else if (rule.eventName === 'Schedule' && /appointment|booking|schedule|demo/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var scheduleData = buildCommercePayload(rule, qParams, 'Schedule');
              dispatchEvent('Schedule', scheduleData.payloadData, scheduleData.customer);
            } else if (rule.eventName === 'StartTrial' && /free[-_]?trial|start[-_]?trial/.test(currentPath)) {
              _firedKeys[dedupKey] = true;
              var trialData = buildCommercePayload(rule, qParams, 'Start Trial');
              dispatchEvent('StartTrial', trialData.payloadData, trialData.customer);
            } else if (rule.eventName === 'Search' && (qParams['q'] || qParams['s'] || qParams['search'] || qParams['query'])) {
              _firedKeys[dedupKey] = true;
              dispatchEvent('Search', { search_string: qParams['q'] || qParams['s'] || qParams['search'] || qParams['query'] });
            }
          }
        }
      } catch(urlEx) {}
    }

    // ViewContent is tracked once per pathname, with a fresh dwell timer after SPA navigation.
    var vcRule = isRuleActive('ViewContent');
    var vcFiredPaths = {};
    var vcTimerVersion = 0;
    var fireVcForPath = function(path) {
      if (!vcRule || vcRule.triggerType !== 'auto_intent' || vcFiredPaths[path]) return;
      vcFiredPaths[path] = true;
      var vcData = buildCommercePayload(vcRule, parseQueryMap(), d.title || 'Page ViewContent');
      dispatchEvent('ViewContent', vcData.payloadData, vcData.customer);
    };
    var armViewContentForCurrentPath = function() {
      if (!vcRule || vcRule.triggerType !== 'auto_intent') return;
      var path = w.location.pathname || '/';
      var version = ++vcTimerVersion;
      if (vcFiredPaths[path]) return;
      setTimeout(function() {
        if (version === vcTimerVersion) fireVcForPath(path);
      }, 3000);
    };
    if (vcRule && vcRule.triggerType === 'auto_intent') {
      armViewContentForCurrentPath();
      w.addEventListener('scroll', function() {
        try {
          var docH = Math.max(d.body ? d.body.scrollHeight : 0, d.documentElement ? d.documentElement.scrollHeight : 0);
          var winH = w.innerHeight || 0;
          if (docH > winH && ((w.scrollY || 0) + winH) / docH >= 0.35) {
            fireVcForPath(w.location.pathname || '/');
          }
        } catch(scEx) {}
      }, { passive: true });
    }

    // Evaluate URL triggers on page initialization
    evaluateUrlTriggers();

    // SPA Route Change Listener
    if (w.history && w.history.pushState) {
      var origPush = w.history.pushState;
      w.history.pushState = function() {
        origPush.apply(this, arguments);
        if (typeof firePageViewEvent === 'function') {
          try { sendBeaconPayload('PageView', genEventId(), {}, mergeStoredUser({}), { recordAnalytics: false, isSpaNavigation: true }); } catch(e) {}
        }
        evaluateUrlTriggers();
        armViewContentForCurrentPath();
      };
      w.addEventListener('popstate', function() {
        if (typeof firePageViewEvent === 'function') {
          try { sendBeaconPayload('PageView', genEventId(), {}, mergeStoredUser({}), { recordAnalytics: false, isSpaNavigation: true }); } catch(e) {}
        }
        evaluateUrlTriggers();
        armViewContentForCurrentPath();
      });
    }

    // Global Developer / Checkout Bridge API
    w._td_track = function(eName, cData, uData) {
      dispatchEvent(eName, cData, uData);
    };
    w._td_convert = w._td_track;

    // ─── Deep Visitor Behavioral Journey & Safe Form Payload Telemetry ───
    (function initJourneyTracker() {
      try {
        var jState = {
          visitSessionId: _visitSessionId,
          pageUrl: w.location.href,
          pageTitle: d.title || '',
          maxScrollDepthPct: 0,
          scrollUpCount: 0,
          scrollDownCount: 0,
          totalScrollEvents: 0,
          activeDwellMs: 0,
          totalPageMs: 0,
          idleCount: 0,
          copyCount: 0,
          scrollStops: [],
          ctaClicks: [],
          outboundClicks: [],
          formInteractions: [],
          timeline: [{ type: 'page_view', label: 'Page Loaded', detail: w.location.pathname || '/', ts: new Date().toISOString() }]
        };
        var pageStartedAt = Date.now();
        var activeSliceStart = d.visibilityState === 'hidden' ? 0 : Date.now();
        var lastScrollY = w.scrollY || 0;
        var stopTimer = null;
        var stopEnteredAt = Date.now();
        var lastRecordedStopY = -1;
        var dirty = false;
        var flushInFlight = false;

        function recordTimeline(type, label, detail) {
          jState.timeline.push({
            type: type,
            label: String(label || type).slice(0, 110),
            detail: detail ? String(detail).slice(0, 170) : undefined,
            ts: new Date().toISOString()
          });
          if (jState.timeline.length > 50) jState.timeline = jState.timeline.slice(-50);
          dirty = true;
        }

        function computeScrollPct() {
          var docH = Math.max(
            d.body ? d.body.scrollHeight : 0,
            d.documentElement ? d.documentElement.scrollHeight : 0
          );
          var winH = w.innerHeight || 0;
          if (docH <= 0) return 0;
          var pct = Math.min(100, Math.round((((w.scrollY || 0) + winH) / docH) * 100));
          return Math.max(0, pct);
        }

        function describeViewportAnchor() {
          try {
            var cx = Math.floor((w.innerWidth || 800) / 2);
            var cy = Math.floor((w.innerHeight || 600) * 0.35);
            var el = d.elementFromPoint ? d.elementFromPoint(cx, cy) : null;
            var heading = '';
            var cur = el;
            for (var depth = 0; cur && depth < 5; depth++) {
              var h = cur.querySelector ? cur.querySelector('h1,h2,h3,[data-section],legend') : null;
              if (h && h.innerText) { heading = h.innerText.trim(); break; }
              if (cur.id) { heading = '#' + cur.id; break; }
              cur = cur.parentElement;
            }
            var rawTxt = (el && (el.innerText || el.textContent)) ? String(el.innerText || el.textContent).replace(/\\s+/g, ' ').trim() : '';
            return {
              sectionLabel: (heading || (el && el.tagName ? el.tagName.toLowerCase() : 'Viewport')).slice(0, 90),
              elementTag: el && el.tagName ? el.tagName.toLowerCase() : 'div',
              textSnippet: rawTxt.slice(0, 130)
            };
          } catch(ancErr) {
            return { sectionLabel: 'Viewport Section', elementTag: 'div', textSnippet: '' };
          }
        }

        var SECRET_FIELD_RX = /(password|passcode|passwd|pwd|pin|mpin|otp|one_time|cvv|cvc|csc|card_?number|cc_?num|ccnum|credit_?card|debit_?card|expir|ssn|social_?security|aadhaar|aadhar|pan_?no|tax_?id|routing|iban|swift|ifsc|upi|bank|account|sort_?code|passport|license|jwt|bearer|secret|token)/i;
        function isRedactedInput(inp) {
          var t = (inp.type || '').toLowerCase();
          if (t === 'password' || t === 'hidden') return true;
          var key = (inp.name || inp.id || inp.getAttribute('autocomplete') || '').toLowerCase();
          if (SECRET_FIELD_RX.test(key)) return true;
          var val = String(inp.value || '').replace(/\\D/g, '');
          return val.length >= 13 && val.length <= 19;
        }

        function captureFormSnapshot(form, evType) {
          try {
            var fields = {};
            var redacted = [];
            var inputs = form.querySelectorAll('input, select, textarea');
            for (var fi = 0; fi < inputs.length && fi < 25; fi++) {
              var inp = inputs[fi];
              var fKey = (inp.name || inp.id || inp.placeholder || inp.type || ('field_' + fi)).trim().slice(0, 60);
              if (!fKey) continue;
              if (inp.type === 'checkbox' || inp.type === 'radio') {
                if (!inp.checked) continue;
                fields[fKey] = String(inp.value || 'checked').slice(0, 120);
                continue;
              }
              var val = String(inp.value || '').trim();
              if (!val) continue;
              if (isRedactedInput(inp)) {
                fields[fKey] = '[REDACTED_SECRET]';
                redacted.push(fKey);
              } else {
                fields[fKey] = val.slice(0, 180);
              }
            }
            if (Object.keys(fields).length === 0) return;
            var formId = (form.id || form.name || form.getAttribute('action') || 'form').slice(0, 75);
            jState.formInteractions.push({
              formId: formId,
              formAction: form.action ? String(form.action).slice(0, 160) : undefined,
              eventType: evType,
              fields: fields,
              redactedKeys: redacted,
              fieldCount: Object.keys(fields).length,
              ts: new Date().toISOString()
            });
            if (jState.formInteractions.length > 15) jState.formInteractions = jState.formInteractions.slice(-15);
            recordTimeline(evType === 'submit' ? 'form_submit' : 'form_blur', evType === 'submit' ? ('Submitted Form: ' + formId) : ('Filled Form: ' + formId), Object.keys(fields).length + ' fields captured');
          } catch(fmErr) {}
        }

        function flushJourney(syncBeacon) {
          if (!dirty && !syncBeacon) return;
          if (flushInFlight && !syncBeacon) return;
          var now = Date.now();
          if (activeSliceStart > 0) {
            jState.activeDwellMs += Math.max(0, now - activeSliceStart);
            activeSliceStart = d.visibilityState === 'hidden' ? 0 : now;
          }
          jState.totalPageMs = Math.max(0, now - pageStartedAt);
          var payload = JSON.stringify({
            slug: _slug,
            visitSessionId: _visitSessionId,
            externalId: _extId,
            eventName: '__td_journey_heartbeat',
            analyticsOnly: true,
            isBot: isBot,
            journey: jState
          });
          dirty = false;
          try {
            if (nav.sendBeacon && typeof Blob !== 'undefined') {
              nav.sendBeacon(_bUrl + '/pixel/event', new Blob([payload], { type: 'text/plain;charset=UTF-8' }));
              return;
            }
          } catch(sbEx) {}
          if (!syncBeacon && w.fetch) {
            flushInFlight = true;
            w.fetch(_bUrl + '/pixel/event', {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
              body: payload,
              keepalive: true
            }).catch(function() {}).finally(function() { flushInFlight = false; });
          }
        }

        w.addEventListener('scroll', function() {
          var curY = Math.round(w.scrollY || 0);
          var pct = computeScrollPct();
          if (pct > jState.maxScrollDepthPct) jState.maxScrollDepthPct = pct;
          jState.totalScrollEvents++;
          if (curY > lastScrollY + 4) jState.scrollDownCount++;
          else if (curY < lastScrollY - 4) jState.scrollUpCount++;
          lastScrollY = curY;
          dirty = true;
          if (stopTimer) clearTimeout(stopTimer);
          stopEnteredAt = Date.now();
          stopTimer = setTimeout(function() {
            var dwell = Math.max(600, Date.now() - stopEnteredAt);
            if (Math.abs(curY - lastRecordedStopY) < 40 && jState.scrollStops.length > 0) {
              jState.scrollStops[jState.scrollStops.length - 1].dwellMs += dwell;
              return;
            }
            lastRecordedStopY = curY;
            var anc = describeViewportAnchor();
            var sPct = computeScrollPct();
            jState.scrollStops.push({
              yPx: curY,
              depthPct: sPct,
              dwellMs: dwell,
              sectionLabel: anc.sectionLabel,
              elementTag: anc.elementTag,
              textSnippet: anc.textSnippet,
              ts: new Date().toISOString()
            });
            if (jState.scrollStops.length > 20) jState.scrollStops = jState.scrollStops.slice(-20);
            recordTimeline('scroll_stop', 'Stopped at ' + sPct + '% (' + anc.sectionLabel + ')', Math.round(dwell / 100) / 10 + 's');
          }, 650);
        }, { passive: true });

        d.addEventListener('copy', function() {
          jState.copyCount++;
          recordTimeline('copy', 'Copied Page Text');
        });

        d.addEventListener('click', function(ev) {
          var tgt = ev.target && ev.target.closest ? ev.target.closest('a,button,[role="button"],input[type="submit"]') : ev.target;
          if (!tgt) return;
          var label = (tgt.innerText || tgt.value || tgt.getAttribute && tgt.getAttribute('aria-label') || tgt.tagName || 'Click').replace(/\\s+/g, ' ').trim().slice(0, 90);
          var href = tgt.getAttribute ? (tgt.getAttribute('href') || '') : '';
          var entry = {
            text: label,
            tag: (tgt.tagName || 'button').toLowerCase(),
            href: href ? href.slice(0, 200) : undefined,
            ts: new Date().toISOString()
          };
          if (href && href.indexOf('http') === 0 && href.indexOf(w.location.hostname) === -1) {
            jState.outboundClicks.push(entry);
            if (jState.outboundClicks.length > 25) jState.outboundClicks = jState.outboundClicks.slice(-25);
            recordTimeline('outbound_click', 'Outbound Click: ' + label, href);
          } else {
            jState.ctaClicks.push(entry);
            if (jState.ctaClicks.length > 25) jState.ctaClicks = jState.ctaClicks.slice(-25);
            recordTimeline('cta_click', 'Clicked: ' + label, entry.tag);
          }
        }, true);

        d.addEventListener('change', function(ev) {
          var frm = ev.target && ev.target.form;
          if (frm) captureFormSnapshot(frm, 'blur');
        }, true);

        d.addEventListener('submit', function(ev) {
          if (ev.target && ev.target.tagName === 'FORM') {
            captureFormSnapshot(ev.target, 'submit');
            flushJourney(true);
          }
        }, true);

        d.addEventListener('visibilitychange', function() {
          if (d.visibilityState === 'hidden') {
            if (activeSliceStart > 0) {
              jState.activeDwellMs += Math.max(0, Date.now() - activeSliceStart);
              activeSliceStart = 0;
            }
            jState.idleCount++;
            flushJourney(true);
          } else {
            activeSliceStart = Date.now();
          }
        });
        w.addEventListener('pagehide', function() { flushJourney(true); });
        setInterval(function() { if (dirty) flushJourney(false); }, 10000);
      } catch(jErr) {}
    })();

  } catch(fatal) {}
})(window, document, 'script');`;
  }
}
