import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { 
  Copy, Check, Shield, Globe, 
  Sparkles, CheckCircle2, AlertCircle, AlertTriangle,
  Terminal, MonitorSmartphone, Settings2,
  Code, Code2, ChevronDown, Zap, Server, Download, Lock, Plus, Info
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getApiBase, getAuthToken } from '@/lib/api';
import { 
  getDefaultEdgeDomain, 
  getAvailableEdgeDomains, 
  getDirectApiHost,
  getDirectApiOrigin,
  cleanDomainHost,
  buildCustomDomainUrl,
  buildSmartLinkUrl, 
  buildTagScriptUrl, 
  buildPixelScriptUrl,
  buildEvaluateUrl, 
  buildDomainBase,
  getPortalOrigin
} from '@/lib/domains';
import { Drawer } from '@/components/ui/Drawer';
import { DomainManagerModal } from '@workspace/ui';
import {
  INTEGRATION_MODE_SPECS,
  resolveLinkIntegrationMode,
  type TrafficIntegrationMode,
} from '@/lib/integration-modes';

interface EmbedTagModalProps {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  linkName: string;
  linkId?: string;
  customDomain?: string | null;
  fallbackUrl?: string;
  safePageSourceMode?: 'url' | 'local_file' | 'hosted_html' | string;
  safePageLocalPath?: string | null;
  rulesCount?: number;
  onAddRuleClick?: () => void;
  onSwitchModeClick?: () => void;
  shieldMode?: 'server' | 'client_shield' | 'hybrid' | string;
  integrationMode?: TrafficIntegrationMode | null;
  autoInjectPixel?: boolean;
  hasPixelConfigured?: boolean;
  initialTab?: 'smart_link' | 'script_injection';
  onDomainUpdated?: () => void;
}

export default function EmbedTagModal({ 
  isOpen, 
  onClose, 
  slug, 
  linkName,
  linkId,
  customDomain,
  fallbackUrl = '',
  safePageSourceMode = 'url',
  safePageLocalPath = 'safe.html',
  rulesCount,
  onAddRuleClick,
  onSwitchModeClick,
  shieldMode = 'server',
  integrationMode,
  autoInjectPixel = true,
  hasPixelConfigured = false,
  initialTab,
  onDomainUpdated
}: EmbedTagModalProps) {
  type SnippetFormat = 'vercel_edge' | 'node_express' | 'standalone_php' | 'wordpress_php' | 'html_script' | 'inline_shield';
  const resolvedMode = resolveLinkIntegrationMode({
    integrationMode,
    shieldMode,
    safePageSourceMode,
  }).mode;
  const modeSpec = INTEGRATION_MODE_SPECS[resolvedMode];
  const isPixelOnly = modeSpec.isPixelOnly;

  const getDefaultSnippetForMode = (m: TrafficIntegrationMode): SnippetFormat => {
    if (m === 'wordpress_plugin') return 'wordpress_php';
    if (m === 'php_gateway') return 'standalone_php';
    if (m === 'script_tag') return 'html_script';
    return 'vercel_edge';
  };

  const [snippetType, setSnippetType] = useState<SnippetFormat>(() => getDefaultSnippetForMode(resolvedMode));
  const [showAllMethods, setShowAllMethods] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [allowSafeOnlyDeploy, setAllowSafeOnlyDeploy] = useState(false);
  const hasRules = typeof rulesCount !== 'number' || rulesCount > 0;
  const isDeploymentLocked = !isPixelOnly && !hasRules && !allowSafeOnlyDeploy;
  const [activeTab, setActiveTab] = useState<'smart_link' | 'script_injection'>(() => {
    if (initialTab) return initialTab;
    return resolvedMode === 'script_tag' || resolvedMode === 'wordpress_plugin' || resolvedMode === 'php_gateway'
      ? 'script_injection'
      : 'smart_link';
  });

  useEffect(() => {
    if (!isOpen) return;
    setShowAllMethods(false);
    setSnippetType(getDefaultSnippetForMode(resolvedMode));
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (resolvedMode === 'script_tag' || resolvedMode === 'wordpress_plugin' || resolvedMode === 'php_gateway' || shieldMode === 'client_shield') {
      setActiveTab('script_injection');
    } else {
      setActiveTab('smart_link');
    }
  }, [initialTab, shieldMode, resolvedMode, isOpen]);
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [verificationUrl, setVerificationUrl] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [isDomainManagerOpen, setIsDomainManagerOpen] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    verified: boolean;
    url?: string;
    statusCode?: number;
    latencyMs?: number;
    checks?: Array<{ name: string; status: 'passed' | 'warning' | 'failed'; message: string }>;
    summary?: string;
  } | null>(null);

  // Dynamic Domain Selector state (defaults to main/default edge domain only)
  const availableDomains = getAvailableEdgeDomains();
  const [selectedDomain, setSelectedDomain] = useState<string>(() => {
    return getDefaultEdgeDomain() || (availableDomains[0] || '');
  });
  const [isDomainDropdownOpen, setIsDomainDropdownOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const domainDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (domainDropdownRef.current && !domainDropdownRef.current.contains(event.target as Node)) {
        setIsDomainDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update selected domain if custom domain changes or default initializes
  useEffect(() => {
    if (!selectedDomain && availableDomains.length > 0) {
      setSelectedDomain(availableDomains[0]);
    }
  }, [availableDomains, selectedDomain]);

  // Code snippets, PHP gateways, script tags & pixel beacons route directly through backend API host
  // (e.g. api.180trafficdirector.pro) so they NEVER consume Cloudflare Workers free-tier daily limits.
  const directApiHost = getDirectApiHost();
  const activeBase = getDirectApiOrigin() || buildDomainBase(selectedDomain) || getApiBase();
  const activeEvaluateUrl = buildEvaluateUrl(slug, directApiHost);
  const activeProxyBase = `${activeBase.replace(/\/+$/, '')}/r/_proxy/stream`;
  const activeTagScriptUrl = buildTagScriptUrl(slug, directApiHost);
  const activePixelScriptUrl = buildPixelScriptUrl(slug, directApiHost);
  const activePixelScriptSnippet = `<script src="${activePixelScriptUrl}" async></script>`;
  const activeS2SPostbackUrl = `${activeBase.replace(/\/+$/, '')}/r/postback/${encodeURIComponent(slug)}?event=Purchase&value=49.99&currency=USD&click_id={click_id}`;
  const activeSmartLinkUrl = buildSmartLinkUrl(slug, selectedDomain, customDomain);

  // 1. Vercel / Next.js / Edge Middleware Snippet (Full Developer Guide)
  const vercelEdgeCode = `/**
 * --------------------------------------------------------------------------
 * 180workspace Traffic Director - Server-Side Edge Middleware (200 OK Stealth)
 * --------------------------------------------------------------------------
 * 
 * 📍 WHERE TO PLACE:
 * Place this file at the root of your project:
 * 👉 \`middleware.js\` (or \`middleware.ts\`)
 * 
 * 🛡️ HOW IT WORKS:
 * Runs on Vercel/Edge network BEFORE any HTML is generated or sent to the browser.
 * Ad Review bots (Google AdsBot, Meta Crawler) stay on the clean Safe Page with HTTP 200 OK.
 * Real targeted human traffic gets either In-Place Reverse Proxy (HTTP 200 OK) or HTTP 302 Redirect.
 * 
 * 🔒 SECURITY ADVANTAGE:
 * 0% Footprint in HTML. No external script tags visible to ad crawlers (view-source is 100% clean).
 */

export const config = {
  // Execute middleware only on page routes, ignoring static assets, fonts, and images
  matcher: ['/((?!assets|_next|favicon.ico|.*\\\\..*).*)'],
};

export default async function middleware(request) {
  // 1. Extract visitor identity headers, Client Hints & full request URL (?fbclid=... etc.)
  const ip = request.headers.get('cf-connecting-ip') ||
             request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
             request.headers.get('x-real-ip') || '';
  const userAgent = request.headers.get('user-agent') || '';
  const referrer = request.headers.get('referer') || request.headers.get('referrer') || '';
  const language = request.headers.get('accept-language') || '';
  const url = request.url;
  const baseOrigin = new URL(url).origin + '/';
  const headers = {
    'sec-ch-ua': request.headers.get('sec-ch-ua') || '',
    'sec-ch-ua-mobile': request.headers.get('sec-ch-ua-mobile') || '',
    'sec-ch-ua-platform': request.headers.get('sec-ch-ua-platform') || '',
    'sec-fetch-site': request.headers.get('sec-fetch-site') || '',
    'sec-fetch-mode': request.headers.get('sec-fetch-mode') || '',
    'sec-fetch-dest': request.headers.get('sec-fetch-dest') || '',
    'accept-language': language,
  };

  try {
    // 2. Edge Evaluation Request with 1.2s timeout
    const res = await fetch('${activeEvaluateUrl}', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, userAgent, referrer, language, url, headers }),
      signal: AbortSignal.timeout(1200)
    });

    if (res.ok) {
      const data = await res.json();
      const action = (data?.actionType || '').toLowerCase();
      const isProxyAction = action === 'proxy_target_offer' || action === 'proxy_safe_page' || action === 'rewrite' || action.includes('proxy');
      const pxTag = data?.route === 'target' && data?.pixelScriptUrl
        ? '<script src="' + data.pixelScriptUrl + '" async></script>'
        : '';
      const injectPx = (html) => {
        if (!pxTag || !html || html.includes(data.pixelScriptUrl)) return html;
        return /<\\/head>/i.test(html) ? html.replace(/<\\/head>/i, pxTag + '\\n</head>') : (pxTag + '\\n' + html);
      };

      // 3a-pre. Local Folder File override on fallback (when host serves local file next to middleware)
      if (data?.route === 'fallback' && data?.safePageSourceMode === 'local_file' && data?.safePageLocalPath) {
        const cleanLocal = '/' + data.safePageLocalPath.replace(/^\\/+/, '');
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

      // 3a. Built-In Static Safe Page HTML override on fallback
      if (data?.route === 'fallback' && data?.safePageHostedUrl) {
        const safeRes = await fetch(data.safePageHostedUrl, { signal: AbortSignal.timeout(2500) });
        if (safeRes.ok) {
          return new Response(await safeRes.text(), {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
          });
        }
      }

      // 3b. In-Place HTTP 200 OK Reverse Proxy (mirrors target offer OR proxied fallback on exact same URL)
      if (data?.success && isProxyAction && data?.destinationUrl) {
        if (url !== data.destinationUrl && !url.startsWith(data.destinationUrl)) {
          const proxyRes = await fetch(
            '${activeProxyBase}?url=' + encodeURIComponent(data.destinationUrl) + '&base=' + encodeURIComponent(baseOrigin),
            {
              headers: { 'User-Agent': userAgent, 'Accept-Language': language },
              signal: AbortSignal.timeout(3500)
            }
          );
          if (proxyRes.ok) {
            const rawHtml = await proxyRes.text();
            return new Response(injectPx(rawHtml), {
              status: 200,
              headers: {
                'Content-Type': proxyRes.headers.get('content-type') || 'text/html; charset=utf-8',
                'Cache-Control': 'no-store, no-cache, must-revalidate'
              }
            });
          }
        }
      }

      // 3c. Standard 302 Redirect for target rules
      if (data?.success && data?.route === 'target' && data?.destinationUrl) {
        if (url !== data.destinationUrl && !url.startsWith(data.destinationUrl)) {
          return Response.redirect(data.destinationUrl, 302);
        }
      }
    }
  } catch (err) {
    // 4. Fail-Open: On timeout or network error, silently proceed to serve the normal safe page
  }
}`;

  // 2. Node.js / Express Server Middleware Snippet (Full Developer Guide)
  const nodeExpressCode = `/**
 * --------------------------------------------------------------------------
 * 180workspace Traffic Director - Express.js Server Middleware (200 OK Stealth)
 * --------------------------------------------------------------------------
 * 
 * 📍 WHERE TO PLACE:
 * Paste inside your Node.js / Express backend (e.g. \`server.js\` or \`app.js\`).
 * 👉 IMPORTANT: Paste this BEFORE your static frontend / page route handlers!
 * 
 * 🛡️ HOW IT WORKS:
 * Intercepts incoming HTTP requests on your server. Evaluates visitor signals + IP + ASN in real-time,
 * and either proxies your target/safe offer with HTTP 200 OK or performs a 302 redirect.
 * 
 * 🔒 SECURITY ADVANTAGE:
 * 100% Server-Side execution. No client-side JavaScript tags required.
 */

// Paste before \`app.use(express.static(...))\` or page routes:
app.use(async (req, res, next) => {
  // 1. Skip static assets, media files, and API endpoints
  if (req.path.startsWith('/api') || req.path.startsWith('/assets') || req.path.includes('.')) {
    return next();
  }

  // 2. Extract visitor headers & target full URL
  const slug = '${slug}';
  const apiUrl = '${activeEvaluateUrl}';
  const proxyBase = '${activeProxyBase}';
  const ip = req.headers['cf-connecting-ip'] ||
             req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
             req.headers['x-real-ip'] ||
             req.socket?.remoteAddress || '';
  const userAgent = req.headers['user-agent'] || '';
  const referrer = req.headers['referer'] || req.headers['referrer'] || '';
  const language = req.headers['accept-language'] || '';
  const fullUrl = req.protocol + '://' + req.get('host') + req.originalUrl;
  const baseOrigin = req.protocol + '://' + req.get('host') + '/';
  const headers = {
    'sec-ch-ua': req.headers['sec-ch-ua'] || '',
    'sec-ch-ua-mobile': req.headers['sec-ch-ua-mobile'] || '',
    'sec-ch-ua-platform': req.headers['sec-ch-ua-platform'] || '',
    'sec-fetch-site': req.headers['sec-fetch-site'] || '',
    'sec-fetch-mode': req.headers['sec-fetch-mode'] || '',
    'sec-fetch-dest': req.headers['sec-fetch-dest'] || '',
    'accept-language': language,
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1200); // 1.2s safety timeout

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip, userAgent, referrer, language, url: fullUrl, headers }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const action = (data?.actionType || '').toLowerCase();
      const isProxyAction = action === 'proxy_target_offer' || action === 'proxy_safe_page' || action === 'rewrite' || action.includes('proxy');
      const pxTag = data?.route === 'target' && data?.pixelScriptUrl
        ? '<script src="' + data.pixelScriptUrl + '" async></script>'
        : '';
      const injectPx = (html) => {
        if (!pxTag || !html || html.includes(data.pixelScriptUrl)) return html;
        return /<\\/head>/i.test(html) ? html.replace(/<\\/head>/i, pxTag + '\\n</head>') : (pxTag + '\\n' + html);
      };

      // 3a-pre. Local Folder File override on fallback
      if (data?.route === 'fallback' && data?.safePageSourceMode === 'local_file' && data?.safePageLocalPath) {
        const cleanLocal = '/' + data.safePageLocalPath.replace(/^\\/+/, '');
        if (req.path !== cleanLocal) {
          req.url = cleanLocal;
          return next();
        }
      }

      // 3a. Built-In Static Safe Page HTML override on fallback
      if (data?.route === 'fallback' && data?.safePageHostedUrl) {
        const safeRes = await fetch(data.safePageHostedUrl, { signal: AbortSignal.timeout(2500) });
        if (safeRes.ok) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          return res.status(200).send(await safeRes.text());
        }
      }

      // 3b. In-Place HTTP 200 OK Reverse Proxy
      if (data?.success && isProxyAction && data?.destinationUrl) {
        if (fullUrl !== data.destinationUrl && !fullUrl.startsWith(data.destinationUrl)) {
          const proxyRes = await fetch(
            proxyBase + '?url=' + encodeURIComponent(data.destinationUrl) + '&base=' + encodeURIComponent(baseOrigin),
            {
              headers: { 'User-Agent': userAgent, 'Accept-Language': language },
              signal: AbortSignal.timeout(3500)
            }
          );
          if (proxyRes.ok) {
            const rawHtml = await proxyRes.text();
            res.setHeader('Content-Type', proxyRes.headers.get('content-type') || 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            return res.status(200).send(injectPx(rawHtml));
          }
        }
      }

      // 3c. Perform 302 redirect for real target traffic
      if (data?.success && data?.route === 'target' && data?.destinationUrl) {
        if (fullUrl !== data.destinationUrl && !fullUrl.startsWith(data.destinationUrl)) {
          return res.redirect(302, data.destinationUrl);
        }
      }
    }
  } catch (err) {
    // 4. Fail-Open: On timeout or error, continue to serve the safe page normally
  }

  next();
});`;

  // 3. WordPress / PHP Theme Hook Snippet (Full Developer Guide)
  const wordPressPhpCode = `<?php
/**
 * --------------------------------------------------------------------------
 * 180workspace Traffic Director - WordPress Server-Side Hook
 * --------------------------------------------------------------------------
 * 
 * 📍 WHERE TO PLACE:
 * Paste at the bottom of your WordPress active theme's \`functions.php\`
 * (or inside a custom site plugin).
 * 
 * 🛡️ HOW IT WORKS:
 * Hooked into \`template_redirect\`. Executes before any HTML is sent to the browser.
 * 
 * 🔒 SECURITY ADVANTAGE:
 * The gold standard for self-hosted WordPress campaigns. 0% client-side footprint.
 */

if (function_exists('add_filter')) {
    add_filter('wp_headers', function($headers) {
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

    add_action('wp_head', function() {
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

add_action('template_redirect', function() {
    // 1. Skip admin panel, AJAX, cron, REST APIs, feeds, robots, favicon, static assets, and POSTs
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

    $slug = '${slug}';
    $api_url = '${activeEvaluateUrl}';
    $proxy_base = '${activeProxyBase}';

    // 2. Extract real public visitor IP (Cloudflare, Proxy, X-Forwarded-For, or Direct)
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
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
    $ref = $_SERVER['HTTP_REFERER'] ?? '';
    $current_url = home_url($uri);

    // 3. Query 180workspace Edge Evaluation API
    $response = wp_remote_post($api_url, [
        'timeout'     => 3.0,
        'redirection' => 0,
        'httpversion' => '1.1',
        'blocking'    => true,
        'headers'     => ['Content-Type' => 'application/json'],
        'body'        => wp_json_encode([
            'ip'                => $ip,
            'userAgent'         => $ua,
            'referrer'          => $ref,
            'language'          => $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '',
            'url'               => $current_url,
            'queryParams'       => $_GET,
            'integrationMethod' => 'wordpress_hook',
            'headers'           => [
                'sec-ch-ua'          => $_SERVER['HTTP_SEC_CH_UA'] ?? '',
                'sec-ch-ua-mobile'   => $_SERVER['HTTP_SEC_CH_UA_MOBILE'] ?? '',
                'sec-ch-ua-platform' => $_SERVER['HTTP_SEC_CH_UA_PLATFORM'] ?? '',
                'sec-fetch-site'     => $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '',
                'sec-fetch-mode'     => $_SERVER['HTTP_SEC_FETCH_MODE'] ?? '',
                'sec-fetch-dest'     => $_SERVER['HTTP_SEC_FETCH_DEST'] ?? '',
            ]
        ])
    ]);

    // 4. Handle Routing Result
    if (!is_wp_error($response)) {
        $body = json_decode(wp_remote_retrieve_body($response), true);
        if (!is_array($body) || empty($body['success'])) {
            return;
        }
        $route = $body['route'] ?? 'fallback';
        if (($body['responseStatus'] ?? 200) === 403 || (($body['defaultAction'] ?? '') === 'block_403' && $route === 'fallback')) {
            status_header(403);
            exit('Forbidden');
        }
        $currentHost = preg_replace('/^www\\./i', '', strtolower(preg_replace('/:\\d+$/', '', $_SERVER['HTTP_HOST'] ?? '')));
        if ($route === 'fallback') {
            $sMode = $body['safePageSourceMode'] ?? 'url';
            if ($sMode === 'hosted_html' && !empty($body['safePageHostedUrl'])) {
                $safeResp = wp_remote_get($body['safePageHostedUrl'], ['timeout' => 5]);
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
            $pxScriptUrl = !empty($body['pixelScriptUrl']) ? (string)$body['pixelScriptUrl'] : '';
            if ($pxScriptUrl !== '') {
                $GLOBALS['__td_inject_pixel_url'] = $pxScriptUrl;
            }
            if (($body['targetSourceMode'] ?? 'url') === 'hosted_html' && !empty($body['targetHostedUrl'])) {
                $hostedResp = wp_remote_get($body['targetHostedUrl'], ['timeout' => 5]);
                if (!is_wp_error($hostedResp) && wp_remote_retrieve_response_code($hostedResp) === 200) {
                    status_header(200);
                    header('Content-Type: text/html; charset=utf-8');
                    $hostedBody = wp_remote_retrieve_body($hostedResp);
                    echo $pxScriptUrl !== '' ? td_inject_pixel_into_html($hostedBody, $pxScriptUrl) : $hostedBody;
                    exit;
                }
            }
            if (!empty($body['destinationUrl'])) {
                $dest = esc_url_raw($body['destinationUrl']);
                $destHost = preg_replace('/^www\\./i', '', strtolower((string)parse_url($dest, PHP_URL_HOST)));
                if ($destHost && $destHost === $currentHost) {
                    return;
                }
                $act = strtolower(trim($body['actionType'] ?? 'redirect_302'));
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
                if ($current_url !== $dest && strpos($current_url, $dest) !== 0) {
                    $statusCode = ($act === 'redirect_301') ? 301 : (($act === 'redirect_307') ? 307 : 302);
                    wp_redirect($dest, $statusCode);
                    exit;
                }
            }
        }
    }
}, -9999);
?>`;

  const cleanPhpLocalPath = (safePageLocalPath || 'safe.html').replace(/['"\\]/g, '').replace(/^\/+/, '') || 'safe.html';
  const cleanPhpFallback = (fallbackUrl || '').replace(/['"\\]/g, '');

  // 4. Standalone index.php Gateway (Drop-in for cPanel / Apache / Nginx / LiteSpeed)
  const standalonePhpCode = `<?php
/**
 * ============================================================================
 * 180workspace Traffic Director - Standalone Edge Routing Gateway
 * ============================================================================
 * 
 * 📍 DEPLOYMENT INSTRUCTIONS:
 * 1. Upload this file as index.php to your web server root (public_html).
 * 2. Your Safe Page Source automatically syncs from dashboard settings:
 *    - "Live Safe URL"     -> Reverse-proxies your configured live URL at HTTP 200 OK.
 *    - "Local Folder File" -> Executes/includes your configured file (e.g. ${cleanPhpLocalPath}) at HTTP 200 OK.
 * 
 * 🔒 ZERO FOOTPRINT:
 * 100% Server-side evaluation. View-source displays pure clean HTML. No JavaScript trackers.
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
    'api_endpoint' => '${activeEvaluateUrl}',
    'proxy_stream' => '${activeProxyBase}',
    'safe_hosted'  => '${activeBase.replace(/\/+$/, '')}/r/_proxy/safe/${slug}',
    'timeout_sec'  => 3.0,
    'safe_mode'    => '${safePageSourceMode}',
    'local_path'   => '${cleanPhpLocalPath}',
    'fallback_url' => '${cleanPhpFallback}',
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
    $full = __DIR__ . '/' . $clean;
    if (is_file($full) && basename($full) !== basename(__FILE__)) {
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
        $stream_url = $config['proxy_stream'] . '?url=' . urlencode($url);
        $ch = curl_init($stream_url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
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

// 2. Dynamic Safe Page Handler (Respects Dashboard Choice: url | local_file | hosted_html)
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
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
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
curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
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
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5);
        $html = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code === 200 && !empty($html)) {
            http_response_code(200);
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            header('X-LiteSpeed-Cache-Control: no-cache');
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
        if (($data['responseStatus'] ?? 200) === 403 || ($data['defaultAction'] ?? '') === 'block_403' && ($data['route'] ?? '') === 'fallback') {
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

  // 5. Dynamic HTML Script Tag Snippet (Zero-Flash Anti-Flicker + Preload Lock)
  const scriptTagCode = `<!-- 
  ============================================================================
  180workspace Traffic Director - Fallback Quick Tag (Zero-Flash Preload)
  ============================================================================
  📍 WHERE TO PLACE:
  Paste at the very TOP of your landing page's <head> tag (before CSS/body).
  Do NOT add async/defer (and in Next.js/React, place directly in <head>, not <Script afterInteractive>).
  
  ⚡ HOW IT WORKS:
  • Keeps host content hidden from byte 1 until rule evaluation + final output complete.
  • Reverse Proxy (200 OK) / 302 mounts directly with ZERO safe-page flash.
  • ⚠️ NOTE: For strict ad review crawlers (curl / View Source), prefer Server-Side
    Standalone index.php or Vercel/Next.js Edge Middleware instead.
-->
<style id="__td_cloak_hide__">html,body{background:#fff!important;background-image:none!important;overflow:hidden!important;}body{visibility:hidden!important;opacity:0!important;pointer-events:none!important;}</style>
<script>window.__td_cloak_timer__=setTimeout(function(){var s=document.getElementById('__td_cloak_hide__');if(s&&s.parentNode)s.parentNode.removeChild(s);},4500);</script>
<script src="${activeTagScriptUrl}"></script>`;

  // 6. Standalone Inline Ad Shield Snippet (Anti-Flicker Client-Side Tag)
  const inlineShieldCode = `<!-- 
  ============================================================================
  Site Performance & Telemetry Optimization Tag (Zero-Flash Preload Tag)
  ============================================================================
  📍 WHERE TO PLACE:
  Paste inside the TOP of the <head> section of your landing page HTML / Page Builder.
  ⚠️ NOTE: Use Server-Side index.php or Edge Middleware whenever your host allows it.
-->
<style id="__td_cloak_hide__">html,body{background:#fff!important;background-image:none!important;overflow:hidden!important;}body{visibility:hidden!important;opacity:0!important;pointer-events:none!important;}</style>
<script>
(function(w, d, n){
  'use strict';
  var _ep = "${activeBase}";
  var _sid = "${slug}";
  var _hideId = '__td_cloak_hide__';
  var _lockId = '__td_target_lock__';
  var _frameId = '__td_proxy_frame__';
  var _state = 'pending';
  var _activeFrame = null;
  var _observer = null;
  var _safetyTimer = null;

  var _hideCss = 'html,body{background:#fff!important;background-image:none!important;overflow:hidden!important;}body{visibility:hidden!important;opacity:0!important;pointer-events:none!important;}';
  var _lockCss = 'html,body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#fff!important;background-image:none!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;font-size:0!important;color:transparent!important;}body>*:not(#' + _frameId + '){display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;}#' + _frameId + '{display:block!important;visibility:visible!important;pointer-events:auto!important;}';

  function ensureStyle(id, cssText) {
    try {
      var el = d.getElementById(id);
      if (!el) {
        el = d.createElement('style');
        el.id = id;
        (d.head || d.documentElement).appendChild(el);
      }
      if (el.textContent !== cssText) el.textContent = cssText;
    } catch(e){}
  }
  function removeEl(id) {
    try {
      var el = d.getElementById(id);
      if (el && el.parentNode) el.parentNode.removeChild(el);
    } catch(e){}
  }
  function stopObserver() {
    try { if (_observer) { _observer.disconnect(); _observer = null; } } catch(e){}
  }
  function revealHost(){
    if (_state === 'revealed' || _state === 'locked') return;
    _state = 'revealed';
    if (_safetyTimer) { clearTimeout(_safetyTimer); _safetyTimer = null; }
    stopObserver();
    removeEl(_lockId);
    removeEl(_hideId);
    try {
      if (d.documentElement) { d.documentElement.style.opacity = ''; d.documentElement.style.pointerEvents = ''; }
      if (d.body) { d.body.style.opacity = ''; d.body.style.pointerEvents = ''; d.body.style.overflow = ''; }
    } catch(e){}
  }
  function forceRevealHost(){
    _state = 'pending';
    revealHost();
  }
  function lockTargetMode(){
    _state = 'locked';
    if (_safetyTimer) { clearTimeout(_safetyTimer); _safetyTimer = null; }
    ensureStyle(_lockId, _lockCss);
    removeEl(_hideId);
  }

  if (w.self !== w.top) {
    revealHost();
    return;
  }

  ensureStyle(_hideId, _hideCss);
  try {
    if (typeof MutationObserver !== 'undefined' && d.documentElement) {
      _observer = new MutationObserver(function() {
        if (_state === 'pending' && !d.getElementById(_hideId)) ensureStyle(_hideId, _hideCss);
        else if (_state === 'locked') {
          if (!d.getElementById(_lockId)) ensureStyle(_lockId, _lockCss);
          if (_activeFrame && d.body && !d.body.contains(_activeFrame)) {
            d.body.style.overflow = 'hidden';
            d.body.appendChild(_activeFrame);
          }
        }
      });
      _observer.observe(d.documentElement, { childList: true });
      if (d.head) _observer.observe(d.head, { childList: true });
      if (d.body) _observer.observe(d.body, { childList: true });
    }
  } catch(e){}

  _safetyTimer = setTimeout(revealHost, 4500);

  // 1. Client-Side Telemetry & Automated Browser Detection
  var tp = n.maxTouchPoints || 0;
  var isWd = n.webdriver === true || !!w.__nightmare || !!w._phantom || !!w.callPhantom;
  var gpu = '';
  try {
    var cv = d.createElement('canvas');
    var gl = cv.getContext('webgl') || cv.getContext('experimental-webgl');
    if (gl) {
      var dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) gpu = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    }
  } catch(e){}
  var tz = '';
  try { if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch(e){}

  function normEndpoint(u) {
    try {
      var p = new URL(u, w.location.origin);
      return (p.origin + p.pathname).replace(/\\/+$/, '').toLowerCase();
    } catch(e) {
      return String(u || '').split('#')[0].split('?')[0].replace(/\\/+$/, '').toLowerCase();
    }
  }

  var _ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var _evalTimer = _ctrl ? setTimeout(function(){ try { _ctrl.abort(); } catch(e){} }, 4200) : null;

  // 2. Telemetry Evaluation Ping
  fetch(_ep + '/api/v1/traffic-director/evaluate/' + _sid, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      touchPoints: tp,
      gpuRenderer: gpu,
      isWebdriver: isWd,
      screenWidth: w.screen ? w.screen.width : 0,
      screenHeight: w.screen ? w.screen.height : 0,
      referrer: d.referrer || '',
      url: w.location.href,
      integrationMethod: 'js_tag',
      clientTimezone: tz,
      timezoneOffset: new Date().getTimezoneOffset()
    }),
    signal: _ctrl ? _ctrl.signal : undefined
  })
  .then(function(res){ return res.json(); })
  .then(function(payload){
    if (_evalTimer) clearTimeout(_evalTimer);
    if (payload && payload.success && payload.route === 'target' && payload.pixelScriptUrl) {
      try {
        if (!d.querySelector('script[data-td-pixel="1"]')) {
          var pxEl = d.createElement('script');
          pxEl.src = payload.pixelScriptUrl;
          pxEl.async = true;
          pxEl.setAttribute('data-td-pixel', '1');
          (d.head || d.documentElement).appendChild(pxEl);
        }
      } catch(pxErr) {}
    }
    if (payload && payload.success && (payload.route === 'target' || payload.route === 'fallback') && payload.destinationUrl) {
      var hasHostedSafe = payload.route === 'fallback' && Boolean(payload.safePageHostedUrl);
      if (!hasHostedSafe && normEndpoint(w.location.href) === normEndpoint(payload.destinationUrl)) {
        revealHost();
        return;
      }

      var action = (payload.actionType || '').toLowerCase().trim();
      if (action === 'proxy_target_offer' || action === 'proxy_safe_page' || action === 'rewrite' || action.indexOf('proxy') !== -1) {
        try {
          lockTargetMode();
          var f = d.createElement('iframe');
          f.id = _frameId;
          f.src = hasHostedSafe
            ? payload.safePageHostedUrl
            : (_ep + '/r/_proxy/stream?url=' + encodeURIComponent(payload.destinationUrl) + '&_pv=2');
          f.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;width:100%;height:100%;border:none;margin:0;padding:0;overflow:hidden;z-index:2147483647;background:#fff;opacity:0;transition:opacity 0.12s ease-out;';
          f.setAttribute('allow', 'fullscreen; payment; camera; microphone; geolocation; clipboard-read; clipboard-write');
          f.setAttribute('sandbox', 'allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts allow-top-navigation-by-user-activation');
          _activeFrame = f;

          try {
            w.addEventListener('message', function(ev) {
              if (ev.data && ev.data.type === '__TD_TITLE__' && ev.data.title) d.title = ev.data.title;
            });
          } catch(me){}

          var _frameShown = false;
          function showFrame() {
            if (_frameShown) return;
            _frameShown = true;
            try { f.style.opacity = '1'; } catch(e){}
          }
          f.onload = function(){ clearTimeout(_safetyTimer); showFrame(); };

          function mountSafeFrame() {
            if (d.body) {
              d.body.style.overflow = 'hidden';
              if (_observer) { try { _observer.observe(d.body, { childList: true }); } catch(e){} }
              if (!d.body.contains(f)) d.body.appendChild(f);
              setTimeout(showFrame, 2500);
            } else {
              d.addEventListener('DOMContentLoaded', mountSafeFrame);
            }
          }
          mountSafeFrame();
          return;
        } catch(frameErr) {}
      }

      lockTargetMode();
      try {
        w.location.replace(payload.destinationUrl);
        setTimeout(forceRevealHost, 6000);
      } catch(navErr) {
        w.location.href = payload.destinationUrl;
      }
      return;
    }
    revealHost();
  })
  .catch(function(){
    if (_evalTimer) clearTimeout(_evalTimer);
    revealHost();
  });
})(window, document, navigator);
</script>`;

  const OPTION_GROUPS: Array<{
    group: string;
    items: Array<{
      id: SnippetFormat;
      label: string;
      targetFile: string;
      frameworks: string;
      badge: string;
      badgeColor: string;
      icon: React.ReactNode;
      code: string;
    }>;
  }> = [
    {
      group: 'Server-Side Gateways (Stealth 100% — Clean View-Source, Recommended)',
      items: [
        {
          id: 'vercel_edge',
          label: 'Vercel / Next.js Edge Middleware',
          targetFile: 'middleware.js (Project Root)',
          frameworks: 'Vercel, Next.js, Nuxt, Edge',
          badge: 'Stealth 100% (Server-Side)',
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          icon: <Zap className="w-4 h-4 text-emerald-500 shrink-0" />,
          code: vercelEdgeCode
        },
        {
          id: 'standalone_php',
          label: 'Standalone index.php (Apache / Nginx / cPanel)',
          targetFile: 'index.php (Public Root / public_html)',
          frameworks: 'Apache, Nginx, LiteSpeed, cPanel, Plesk',
          badge: 'Stealth 100% (PHP)',
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          icon: <Terminal className="w-4 h-4 text-emerald-500 shrink-0" />,
          code: standalonePhpCode
        },
        {
          id: 'node_express',
          label: 'Node.js / Express Backend Middleware',
          targetFile: 'server.js / app.js (Before routes)',
          frameworks: 'Express, Fastify, NestJS',
          badge: 'Stealth 100% (Server-Side)',
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          icon: <Server className="w-4 h-4 text-emerald-500 shrink-0" />,
          code: nodeExpressCode
        },
        {
          id: 'wordpress_php',
          label: 'Plugin / Theme Hook (.zip or functions.php)',
          targetFile: 'WP Plugins Upload (.zip) or functions.php',
          frameworks: 'WordPress, WooCommerce, Elementor, Divi, ClassicPress',
          badge: 'Stealth 100% (Plugin)',
          badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          icon: <Globe className="w-4 h-4 text-emerald-500 shrink-0" />,
          code: wordPressPhpCode
        }
      ]
    },
    {
      group: 'Fallback Quick Tags (Client-Side JS — Static HTML Hosts Only)',
      items: [
        {
          id: 'html_script',
          label: 'Dynamic HTML <script> Tag (Anti-Flicker)',
          targetFile: 'index.html (<head> top)',
          frameworks: 'Static HTML, Custom CMS',
          badge: 'Fallback JS Tag',
          badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          icon: <Code2 className="w-4 h-4 text-amber-500 shrink-0" />,
          code: scriptTagCode
        },
        {
          id: 'inline_shield',
          label: 'Inline Standalone Ad Shield Tag (Anti-Flicker)',
          targetFile: 'Page Settings -> <head> Custom Code',
          frameworks: 'Shopify, Webflow, Wix, ClickFunnels',
          badge: 'Fallback JS Tag',
          badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          icon: <Shield className="w-4 h-4 text-amber-500 shrink-0" />,
          code: inlineShieldCode
        }
      ]
    }
  ];

  const allItems = OPTION_GROUPS.flatMap(g => g.items);
  const selectedItem = allItems.find(i => i.id === snippetType) || allItems[0];

  const copyToClipboard = (text: string, type: string, message = 'Snippet copied to clipboard') => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    toast.success(message);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const downloadPhp = () => {
    const element = document.createElement('a');
    const file = new Blob([standalonePhpCode], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = 'index.php';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success('Downloaded index.php for your server!');
  };

  const downloadWordPressPlugin = async () => {
    if (!linkId) {
      toast.error('Link ID required to build plugin package');
      return;
    }
    try {
      const token = getAuthToken();
      const base = getApiBase().replace(/\/+$/, '');
      const res = await fetch(`${base}/api/v1/traffic-director/links/${linkId}/wordpress-plugin.zip`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `180-td-${slug}-wp-plugin.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded Plugin .zip package!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to download Plugin archive');
    }
  };

  const verifyInstallation = async () => {
    if (!verificationUrl) {
      toast.error('Please enter the URL of your safe page to test');
      return;
    }
    setVerifying(true);
    setDiagnosticResult(null);

    try {
      const res = await api.post('/api/v1/traffic-director/verify-tag', {
        url: verificationUrl,
        slug
      });
      const data = res.data?.data || res.data;
      const isVerified = Boolean(
        data?.verified === true ||
        data?.overallStatus === 'verified' ||
        res.data?.verified === true ||
        res.data?.overallStatus === 'verified'
      );
      setDiagnosticResult({
        ...res.data,
        ...data,
        verified: isVerified
      });
      if (isVerified) {
        toast.success('Safe page pixel verified active!');
      } else {
        toast.error('Could not detect active tag on this page');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Verification request failed');
    } finally {
      setVerifying(false);
    }
  };

  const mainEdgeDomain = getDefaultEdgeDomain() || '180trafficdirector.pro';
  const mainDomainUrl = buildSmartLinkUrl(slug, mainEdgeDomain);
  const directUrl = activeSmartLinkUrl;
  const protocol = typeof window !== 'undefined' ? `${window.location.protocol}//` : 'https://';
  const portSuffix = (typeof window !== 'undefined' && window.location.port && !customDomain?.includes(':')) ? `:${window.location.port}` : '';

  const fullHost = customDomain
    ? `${protocol}${customDomain.includes(':') ? customDomain : `${customDomain}${portSuffix}`}`
    : directUrl;

  const brandedUrl = customDomain ? buildCustomDomainUrl(customDomain) : '';
  const connectedHost = customDomain ? cleanDomainHost(customDomain) : '';

  const portalHost = getPortalOrigin().replace(/^https?:\/\//, '');

  const renderDomainSelector = (contextLabel: string) => {
    if (availableDomains.length <= 1) return null;
    return (
    <div className="p-3.5 rounded-xl bg-gray-50/90 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700/60 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-violet-500" />
          {contextLabel}
        </span>
        <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">
          {selectedDomain === getDefaultEdgeDomain() ? 'Default Stealth Mode' : 'Routing Edge Node'}
        </span>
      </div>

      <div className="relative" ref={domainDropdownRef}>
        <button
          type="button"
          onClick={() => setIsDomainDropdownOpen(!isDomainDropdownOpen)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-left text-xs font-semibold text-gray-900 dark:text-white shadow-xs hover:border-violet-400 dark:hover:border-violet-500 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="font-mono text-xs text-violet-600 dark:text-violet-400 truncate font-bold">
              {selectedDomain || 'Select Domain'}
            </span>
            {selectedDomain === getDefaultEdgeDomain() && (
              <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-semibold shrink-0">
                Default (Stealth)
              </span>
            )}
          </div>
          <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${isDomainDropdownOpen ? 'rotate-180 text-violet-600' : ''}`} />
        </button>

        {isDomainDropdownOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl bg-white dark:bg-zinc-850 border border-gray-200 dark:border-zinc-700 shadow-2xl overflow-hidden py-1">
            <div className="px-3.5 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider bg-gray-50/80 dark:bg-zinc-800/80">
              Select Routing Domain
            </div>
            {availableDomains.map((domain) => (
              <button
                key={domain}
                type="button"
                onClick={() => {
                  setSelectedDomain(domain);
                  setIsDomainDropdownOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs transition cursor-pointer ${
                  selectedDomain === domain 
                    ? 'bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-300 font-semibold' 
                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono">{domain}</span>
                  {domain === getDefaultEdgeDomain() && (
                    <span className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1 py-0.2 rounded font-semibold">
                      Default Stealth
                    </span>
                  )}
                </div>
                {selectedDomain === domain && <Check className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
        {selectedDomain === getDefaultEdgeDomain()
          ? `Operational stealth domain masks traffic director signatures on smart links and injection scripts.${portalHost ? ` Web portal and dashboard remain on ${portalHost}.` : ''}`
          : `Operational traffic routes through the selected edge node.${portalHost ? ` Web portal remains on ${portalHost}.` : ''}`}
      </p>
    </div>
    );
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={
          <span className="inline-flex items-center gap-2">
            <span>Connect &amp; Deploy</span>
            <Link
              href={`/traffic-director/plugin-guide?platform=${encodeURIComponent(snippetType)}`}
              onClick={onClose}
              title="How to use plugins in all supported platforms"
              aria-label="Open plugin and platform setup guide"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 border border-violet-500/25 transition"
            >
              <Info className="w-3.5 h-3.5" />
            </Link>
          </span>
        }
        description={
          customDomain
            ? `${linkName} (${cleanDomainHost(customDomain)})`
            : `${linkName} (${slug}.${getDefaultEdgeDomain() || '180trafficdirector.pro'})`
        }
        maxWidth="max-w-xl"
      >
        <div className="p-5 space-y-4">
          {/* Focused Project Mode Header Bar */}
          <div className="p-3 rounded-xl bg-gray-50/90 dark:bg-zinc-900/90 border border-gray-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Project Mode
                </span>
                <span className="text-xs font-bold text-gray-900 dark:text-white">
                  {modeSpec.label}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20">
                  {modeSpec.badge}
                </span>
                {modeSpec.usesBrowserPixelAutoInject && autoInjectPixel && hasPixelConfigured && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Auto-Pixel ON
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                {modeSpec.tagline}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onSwitchModeClick && (
                <button
                  type="button"
                  onClick={onSwitchModeClick}
                  className="px-2.5 py-1.5 rounded-lg border border-violet-300/70 dark:border-violet-700/70 bg-violet-50/70 dark:bg-violet-950/40 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-[11px] font-semibold text-violet-700 dark:text-violet-300 transition shrink-0 cursor-pointer"
                >
                  Switch Mode
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAllMethods((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:border-violet-400 text-[11px] font-semibold text-gray-700 dark:text-gray-200 transition shrink-0 cursor-pointer"
              >
                {showAllMethods ? `Back to ${modeSpec.shortLabel}` : 'Show All Methods'}
              </button>
            </div>
          </div>

          {!isPixelOnly && !hasRules && (
            <div className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
                  <div className="font-bold">Action Required: Add at least 1 Target Rule before deploying</div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                    This project has <strong>0 targeting rules</strong>. Until you configure a Target Page rule (e.g. Country + <code className="font-mono">fbclid / ttclid</code>), 100% of traffic will show your Safe Page.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {onAddRuleClick && (
                  <button
                    type="button"
                    onClick={onAddRuleClick}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add First Target Rule
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAllowSafeOnlyDeploy(!allowSafeOnlyDeploy)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-zinc-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-semibold hover:bg-white transition cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  {allowSafeOnlyDeploy ? 'Lock Again' : 'Unlock Safe-Only Mode'}
                </button>
              </div>
            </div>
          )}

          {/* Custom Domain & Subdomain Card (shown for smart_link, pixel_only, or when viewing all methods) */}
          {(showAllMethods || resolvedMode === 'smart_link' || resolvedMode === 'pixel_only') && (
          <div className="p-4 rounded-xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200 dark:border-white/10 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                    Custom Domain &amp; Subdomain
                    {customDomain && (
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded-full font-semibold">
                        Connected
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {connectedHost
                      ? `Routing via ${connectedHost}`
                      : `Routing via ${slug}.${mainEdgeDomain} — optionally connect a custom domain.`}
                  </p>
                </div>
              </div>
            </div>

            {(() => {
              const singleDomainUrl = customDomain && brandedUrl ? brandedUrl : `https://${slug}.${mainEdgeDomain}`;
              const singleDomainHost = connectedHost || `${slug}.${mainEdgeDomain}`;
              return (
                <div className="space-y-2.5 pt-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">
                        {customDomain ? 'Connected Domain Link' : 'Active Edge Link'}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {singleDomainHost}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={singleDomainUrl}
                        className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-800 dark:text-gray-200 select-all font-medium"
                      />
                      <button
                        type="button"
                        disabled={isDeploymentLocked}
                        onClick={() => copyToClipboard(singleDomainUrl, 'branded', 'Domain link copied!')}
                        className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer"
                      >
                        {copiedType === 'branded' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedType === 'branded' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  {customDomain ? (
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <span className="text-[11px] text-gray-500 font-mono">
                        Host: <strong>{connectedHost}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsDomainManagerOpen(true)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                        Manage Settings
                      </button>
                    </div>
                  ) : (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() => setIsDomainManagerOpen(true)}
                        className="w-full py-2.5 px-4 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold transition border border-gray-200 dark:border-zinc-800 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                        Configure Custom Domain or Subdomain
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          )}

          {/* Auto-Injected Pixel Notice for WP / PHP / Script Modes */}
          {!showAllMethods && modeSpec.usesBrowserPixelAutoInject && (
            <div className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
              autoInjectPixel && hasPixelConfigured
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/50 text-emerald-950 dark:text-emerald-100'
                : 'bg-violet-50/60 dark:bg-violet-950/25 border-violet-200/80 dark:border-violet-800/40 text-violet-950 dark:text-violet-100'
            }`}>
              <Sparkles className={`w-4 h-4 shrink-0 mt-0.5 ${autoInjectPixel && hasPixelConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-violet-600 dark:text-violet-400'}`} />
              <div>
                <div className="font-bold">
                  {autoInjectPixel && hasPixelConfigured
                    ? 'Pixel Auto-Injection Active (Target Traffic Only)'
                    : 'Zero Duplicate Pixel Tagging Needed'}
                </div>
                <p className="text-[11px] opacity-90 mt-0.5">
                  {autoInjectPixel && hasPixelConfigured
                    ? 'Your Universal Async Conversion Pixel is automatically injected before </head> for verified Target visitors only. Safe Page review bots never see your Pixel ID — do not paste it a second time.'
                    : 'Configure your Meta Pixel / Google Tag inside the Pixel Manager tab. With Auto-Inject enabled, verified Target visitors load your pixel automatically without manual HTML edits.'}
                </p>
              </div>
            </div>
          )}

          {/* Redirect Link Pixel & S2S Postback */}
          {!showAllMethods && resolvedMode === 'smart_link' && (
            <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/50 text-xs text-sky-950 dark:text-sky-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  Conversion Tracking: S2S Postback (Meta CAPI)
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(activeS2SPostbackUrl, 's2s_postback', 'S2S Postback URL copied!')}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 transition cursor-pointer"
                >
                  {copiedType === 's2s_postback' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedType === 's2s_postback' ? 'Copied' : 'Copy Postback'}
                </button>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                Redirect Links send buyers to an external offer URL via 302. If you do not own that offer site, pass conversions via this S2S Postback URL (or expand <em>Show All Methods</em> for the Checkout Pixel script).
              </p>
              <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 text-sky-300 border border-white/10 font-mono text-[10.5px] overflow-x-auto whitespace-nowrap select-all">
                {activeS2SPostbackUrl}
              </div>
            </div>
          )}

          {/* Universal Async Conversion Pixel Script (Prominent for pixel_only or Show All Methods) */}
          {(showAllMethods || isPixelOnly) && (
          <div className="p-4 rounded-xl bg-gradient-to-br from-violet-50/80 via-white to-emerald-50/60 dark:from-violet-950/30 dark:via-zinc-900 dark:to-emerald-950/20 border border-violet-200/80 dark:border-violet-800/40 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-1.5 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate">
                    Universal Async Conversion Pixel Script
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Paste once in <code className="font-mono text-violet-600 dark:text-violet-400">&lt;head&gt;</code> for Meta Pixel, CAPI &amp; Google Ads tracking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(activePixelScriptSnippet, 'pixel_script', 'Async Pixel Script copied! Paste in <head> of target pages.')}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer"
              >
                {copiedType === 'pixel_script' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedType === 'pixel_script' ? 'Copied' : 'Copy Script'}
              </button>
            </div>
            <div className="px-3 py-2 rounded-lg bg-zinc-950 text-emerald-300 border border-white/10 font-mono text-[11px] overflow-x-auto">
              <span className="whitespace-nowrap select-all">{activePixelScriptSnippet}</span>
            </div>
          </div>
          )}

          {/* Script & Gateway Integration Section (WP, PHP, Script Tag, or Show All Methods) */}
          {(showAllMethods || resolvedMode === 'wordpress_plugin' || resolvedMode === 'php_gateway' || resolvedMode === 'script_tag') && (
          <div className="space-y-3.5">
              {/* Domain Switcher */}
              {showAllMethods && renderDomainSelector('Cloaking Host & Edge Domain')}

              {/* Mode-Focused Quick Format Switcher (for script_tag) OR Full Dropdown (showAllMethods) */}
              {!showAllMethods && resolvedMode === 'script_tag' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'html_script', label: 'HTML <script> Tag' },
                      { id: 'inline_shield', label: 'Shopify / Webflow Inline' },
                      { id: 'vercel_edge', label: 'Next.js Edge' },
                      { id: 'node_express', label: 'Node / Express' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSnippetType(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        snippetType === opt.id
                          ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                          : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-zinc-800 hover:border-violet-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Custom Animated Framework Dropdown Selector (Full View) */}
              {showAllMethods && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-700 dark:text-gray-300">
                      Integration Method
                    </span>
                    <Link
                      href={`/traffic-director/plugin-guide?platform=${encodeURIComponent(snippetType)}`}
                      onClick={onClose}
                      title="View full step-by-step installation guide for all supported platforms"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 border border-violet-500/20 text-[10px] font-semibold transition"
                    >
                      <Info className="w-3 h-3" />
                      <span>All Platforms Guide</span>
                    </Link>
                  </div>
                  <span className="text-[11px] text-gray-500 font-mono truncate">
                    {selectedItem.targetFile}
                  </span>
                </div>

                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-left text-xs font-semibold text-gray-900 dark:text-white shadow-xs hover:border-violet-400 dark:hover:border-violet-500 transition"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {selectedItem.icon}
                      <span className="truncate">{selectedItem.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${selectedItem.badgeColor}`}>
                        {selectedItem.badge}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180 text-violet-600' : ''}`} />
                    </div>
                  </button>

                  {/* Dropdown Menu Popover */}
                  {isDropdownOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl bg-white dark:bg-gray-850 border border-gray-200 dark:border-zinc-800 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 max-h-[300px] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {OPTION_GROUPS.map((group, gIdx) => (
                        <div key={gIdx} className={gIdx > 0 ? 'border-t border-gray-200/80 dark:border-zinc-800/60' : ''}>
                          <div className="px-3.5 py-1.5 bg-gray-50/90 dark:bg-gray-800/80 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            {group.group}
                          </div>
                          <div className="p-1 space-y-0.5">
                            {group.items.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setSnippetType(item.id);
                                  setIsDropdownOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition ${
                                  snippetType === item.id 
                                    ? 'bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-300 font-semibold' 
                                    : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 text-left truncate">
                                  {item.icon}
                                  <div>
                                    <div className="font-medium text-xs text-gray-900 dark:text-white flex items-center gap-1.5">
                                      {item.label}
                                    </div>
                                    <div className="text-[10px] text-gray-400 font-normal">{item.frameworks}</div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${item.badgeColor}`}>
                                    {item.badge}
                                  </span>
                                  {snippetType === item.id && <Check className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              )}

              {(snippetType === 'html_script' || snippetType === 'inline_shield') && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Client-Side Fallback Only:</strong> Our Anti-Flicker Curtain prevents visual page flashes inside Chrome/mobile browsers, but raw non-JS bots (<code className="font-mono">curl</code> / View Source) can still inspect the host page HTML. For strict Meta/Google ad approval, use <strong>Standalone <code className="font-mono">index.php</code></strong> or <strong>Vercel / Next.js Edge Middleware</strong> whenever possible.
                  </div>
                </div>
              )}

              {/* Code Display Card with Fixed Size and Completely Hidden Scrollbars */}
              <div className="rounded-xl bg-gray-950 border border-gray-800 text-gray-100 overflow-hidden shadow-md relative">
                <div className="flex items-center justify-between px-3.5 py-2 bg-gray-900/95 border-b border-gray-800 text-[11px]">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-violet-400" />
                    <span className="font-medium text-gray-300 text-xs">{selectedItem.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {snippetType === 'standalone_php' && (
                      <button
                        type="button"
                        disabled={isDeploymentLocked}
                        onClick={downloadPhp}
                        className="px-2.5 py-1 rounded-md bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        Download index.php
                      </button>
                    )}
                    {snippetType === 'wordpress_php' && linkId && (
                      <button
                        type="button"
                        disabled={isDeploymentLocked}
                        onClick={downloadWordPressPlugin}
                        className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        Download Plugin .zip
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isDeploymentLocked}
                      onClick={() => copyToClipboard(selectedItem.code, 'snippet')}
                      className="px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs cursor-pointer"
                    >
                      {copiedType === 'snippet' ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                      {copiedType === 'snippet' ? 'Copied' : 'Copy Code'}
                    </button>
                  </div>
                </div>

                {isDeploymentLocked ? (
                  <div className="p-8 h-[250px] flex flex-col items-center justify-center text-center space-y-2 bg-gray-950/95">
                    <Lock className="w-7 h-7 text-amber-400" />
                    <div className="text-sm font-semibold text-white">Code Locked Until Target Rule Exists</div>
                    <p className="text-xs text-gray-400 max-w-sm">
                      Configure at least 1 Target Rule first, or click &quot;Unlock Safe-Only Mode&quot; above if you only want to verify your Safe Page.
                    </p>
                  </div>
                ) : (
                  <pre 
                    className="p-4 overflow-y-auto overflow-x-auto h-[250px] text-gray-300 text-[11.5px] leading-relaxed select-all [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden font-mono"
                  >
                    <code>{selectedItem.code}</code>
                  </pre>
                )}
              </div>

              {/* Live Tag Diagnostic Tool */}
              {(() => {
                const isServerSide = ['standalone_php', 'node_express', 'wordpress_php', 'vercel_edge'].includes(snippetType);
                return (
                  <div className="p-3.5 rounded-xl border border-gray-200 dark:border-zinc-800 space-y-2.5 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-900 dark:text-white">
                        {isServerSide ? 'Test Safe Page (Client-Side Tag Check)' : 'Test Safe Page Installation'}
                      </span>
                      <span className="text-[10px] text-gray-400">Live Crawler Diagnostic</span>
                    </div>

                    {isServerSide && (
                      <div className="p-2.5 rounded-lg bg-violet-50/80 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900/60 text-[11px] text-violet-900 dark:text-violet-200 leading-relaxed space-y-1">
                        <div className="font-semibold flex items-center gap-1.5 text-violet-700 dark:text-violet-300">
                          <Zap className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                          Zero-Footprint Server-Side Integration
                        </div>
                        <p>
                          <strong>{selectedItem.label}</strong> executes server-side before HTML renders and intentionally leaves <strong>zero client-side script tags</strong> in the page source. This is why client-side tag scanners report &quot;Tag Not Found&quot;. Your PHP gateway is verified via server evaluations or the Traffic Simulator.
                        </p>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={verificationUrl}
                        onChange={(e) => setVerificationUrl(e.target.value)}
                        placeholder="https://yourbrand.com/promo-safe-page"
                        className="flex-1 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <button
                        onClick={verifyInstallation}
                        disabled={verifying}
                        className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold transition shadow-xs shrink-0 cursor-pointer"
                      >
                        {verifying ? 'Testing...' : 'Verify'}
                      </button>
                    </div>

                    {diagnosticResult && (
                      <div className={`p-3 rounded-lg border text-xs space-y-2 ${
                        diagnosticResult.verified 
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200' 
                          : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                      }`}>
                        <div className="flex items-center justify-between font-semibold">
                          <span className="flex items-center gap-1.5">
                            {diagnosticResult.verified ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
                            {diagnosticResult.verified ? 'Tag Active & Verified' : 'Tag Not Found'}
                          </span>
                          {diagnosticResult.latencyMs && (
                            <span className="text-[10px] font-mono opacity-80">{diagnosticResult.latencyMs}ms</span>
                          )}
                        </div>
                        {diagnosticResult.summary && (
                          <p className="text-[11px] opacity-90">{diagnosticResult.summary}</p>
                        )}

                        {diagnosticResult.checks && diagnosticResult.checks.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5">
                            {diagnosticResult.checks.map((c: any, idx: number) => (
                              <div key={idx} className="flex items-start gap-1.5 text-[10.5px] leading-tight">
                                {c.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />}
                                {c.status === 'warning' && <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                                {c.status === 'failed' && <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />}
                                <div>
                                  <span className="font-semibold">{c.name}:</span> {c.message}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
          </div>
          )}

          {/* Pixel-Only Live Tag Verification Tool */}
          {!showAllMethods && isPixelOnly && (
            <div className="p-3.5 rounded-xl border border-gray-200 dark:border-zinc-800 space-y-2.5 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-900 dark:text-white">
                  Verify Pixel Script Installation
                </span>
                <span className="text-[10px] text-gray-400">Live Site Scanner</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={verificationUrl}
                  onChange={(e) => setVerificationUrl(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="flex-1 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                <button
                  type="button"
                  onClick={verifyInstallation}
                  disabled={verifying}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold transition shadow-xs shrink-0 cursor-pointer"
                >
                  {verifying ? 'Testing...' : 'Verify'}
                </button>
              </div>
              {diagnosticResult && (
                <div className={`p-3 rounded-lg border text-xs space-y-2 ${
                  diagnosticResult.verified
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200'
                }`}>
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      {diagnosticResult.verified ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
                      {diagnosticResult.verified ? 'Pixel Script Active & Verified' : 'Pixel Script Not Found'}
                    </span>
                    {diagnosticResult.latencyMs && (
                      <span className="text-[10px] font-mono opacity-80">{diagnosticResult.latencyMs}ms</span>
                    )}
                  </div>
                  {diagnosticResult.summary && (
                    <p className="text-[11px] opacity-90">{diagnosticResult.summary}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Drawer>

      {/* Embedded Domain Manager Modal */}
      {linkId && (
        <DomainManagerModal
          isOpen={isDomainManagerOpen}
          onClose={() => setIsDomainManagerOpen(false)}
          targetType="TRAFFIC_LINK"
          targetId={linkId}
          targetName={linkName}
          initialDomain={customDomain}
          apiBaseUrl={getApiBase()}
          rootDomain={getDefaultEdgeDomain()}
          onDomainSaved={() => {
            if (onDomainUpdated) onDomainUpdated();
          }}
          onDomainRemoved={() => {
            if (onDomainUpdated) onDomainUpdated();
          }}
        />
      )}
    </>
  );
}
