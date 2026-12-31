import { URL } from 'url';
import dns from 'dns';
import http from 'http';
import https from 'https';
import zlib from 'zlib';
import { promisify } from 'util';
import { isInternalOrNonRoutableIp, parseAndNormalizeIp } from '../utils/ip-address';
import { escapeHtml } from '../utils/url-validator';

const gunzipAsync = promisify(zlib.gunzip);
const inflateAsync = promisify(zlib.inflate);
const brotliDecompressAsync = promisify(zlib.brotliDecompress);
const MAX_UPSTREAM_RESPONSE_BYTES = 8 * 1024 * 1024;

export type DnsLookupFn = (
  hostname: string
) => Promise<Array<{ address: string; family: 4 | 6 }>>;

const NATIVE_FETCH = globalThis.fetch;

export interface ProxyResponse {
  statusCode: number;
  headers: Record<string, string>;
  html: string;
  isCached: boolean;
  latencyMs: number;
}

export interface ProxyAssetResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: Buffer;
  contentType: string;
  setCookies?: string[];
  isCached: boolean;
  latencyMs: number;
}

export interface ProxyCacheEntry {
  html: string;
  statusCode: number;
  headers: Record<string, string>;
  expiresAt: number;
}

export interface ProxyAssetCacheEntry {
  body: Buffer;
  statusCode: number;
  contentType: string;
  headers: Record<string, string>;
  expiresAt: number;
}

export class ReverseProxyService {
  private static cache = new Map<string, ProxyCacheEntry>();
  private static htmlCacheBytes = 0;
  private static assetCache = new Map<string, ProxyAssetCacheEntry>();
  private static assetCacheBytes = 0;
  private static allowedOrigins = new Map<string, number>();
  private static MAX_CACHE_ENTRIES = 500;
  private static MAX_HTML_CACHE_BYTES = 32 * 1024 * 1024;
  private static MAX_SINGLE_HTML_CACHE_BYTES = 2 * 1024 * 1024;
  private static MAX_ASSET_CACHE_ENTRIES = 1000;
  private static MAX_ASSET_CACHE_BYTES = 64 * 1024 * 1024;
  private static MAX_SINGLE_CACHED_ASSET_BYTES = 2 * 1024 * 1024;
  private static MAX_ALLOWED_ORIGINS = 5000;
  private static ALLOWED_ORIGIN_TTL_MS = 60 * 60 * 1000; // 1 hour
  private static CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
  private static ASSET_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
  private static MAX_REDIRECT_HOPS = 3;

  /**
   * Registers an origin as an authorized proxy target (e.g. from a streamed TrafficLink destination).
   */
  static allowProxyOrigin(targetUrl: string): void {
    try {
      const origin = new URL(targetUrl).origin.toLowerCase();
      if (this.allowedOrigins.size >= this.MAX_ALLOWED_ORIGINS) {
        const firstKey = this.allowedOrigins.keys().next().value;
        if (firstKey) this.allowedOrigins.delete(firstKey);
      }
      this.allowedOrigins.set(origin, Date.now() + this.ALLOWED_ORIGIN_TTL_MS);
    } catch {}
  }

  static isOriginCachedAllowed(targetUrl: string): boolean {
    try {
      const origin = new URL(targetUrl).origin.toLowerCase();
      const exp = this.allowedOrigins.get(origin);
      if (!exp) return false;
      if (exp <= Date.now()) {
        this.allowedOrigins.delete(origin);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validates if a target URL is safe to fetch (Prevents SSRF attacks).
   * Blocks non-HTTP(S) schemes, embedded credentials, local/internal hostnames,
   * obfuscated IP literals, and IPv4/IPv6 special-purpose non-routable ranges.
   */
  static isSafeUrl(targetUrl: string): boolean {
    try {
      if (!targetUrl || typeof targetUrl !== 'string') return false;
      const trimmed = targetUrl.trim();
      if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return false;
      }
      if (parsed.username || parsed.password) {
        return false;
      }

      const rawHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
      if (!rawHost) return false;

      const unbracketed = rawHost.startsWith('[') && rawHost.endsWith(']')
        ? rawHost.slice(1, -1)
        : rawHost;

      // Block local, link-local, and cloud metadata hostnames
      if (
        unbracketed === 'localhost' ||
        unbracketed === 'ip6-localhost' ||
        unbracketed === 'ip6-loopback' ||
        unbracketed === 'metadata.google.internal' ||
        unbracketed === 'metadata' ||
        unbracketed.endsWith('.localhost') ||
        unbracketed.endsWith('.local') ||
        unbracketed.endsWith('.internal') ||
        unbracketed.endsWith('.localdomain')
      ) {
        return false;
      }

      // Reject obfuscated integer/hex/octal IPv4 hostnames (e.g., 2130706433, 0x7f000001, 0177.0.0.1)
      if (/^\d+$/.test(unbracketed) || /^0x[0-9a-f]+$/i.test(unbracketed) || /^0[0-7]+\./.test(unbracketed)) {
        return false;
      }

      // If hostname is an IP literal (IPv4 or IPv6), validate via ipaddr.js
      if (unbracketed.includes(':') || /^(\d{1,3}\.){3}\d{1,3}$/.test(unbracketed)) {
        const parsedIp = parseAndNormalizeIp(unbracketed);
        if (!parsedIp.valid) return false;
        if (isInternalOrNonRoutableIp(parsedIp.ip)) return false;
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Resolves DNS A & AAAA records and ensures every resolved IP is publicly routable.
   * Defends against DNS-based SSRF and dual-stack bypasses.
   */
  static async resolveAndValidateUrl(
    targetUrl: string,
    dnsLookupFn?: DnsLookupFn
  ): Promise<{ url: URL; pinnedIp: string; family: 4 | 6 }> {
    const clean = targetUrl.trim();
    if (!this.isSafeUrl(clean)) {
      throw new Error(`Invalid or blocked destination URL: ${clean}`);
    }

    const parsed = new URL(clean);
    const rawHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
    const unbracketed = rawHost.startsWith('[') && rawHost.endsWith(']')
      ? rawHost.slice(1, -1)
      : rawHost;

    // Direct IP literal already validated by isSafeUrl
    const directIp = parseAndNormalizeIp(unbracketed);
    if (directIp.valid && directIp.version) {
      if (isInternalOrNonRoutableIp(directIp.ip)) {
        throw new Error(`Blocked internal IP destination: ${directIp.ip}`);
      }
      return { url: parsed, pinnedIp: directIp.ip, family: directIp.version };
    }

    const lookup: DnsLookupFn = dnsLookupFn || (async (hostname: string) => {
      const records = await dns.promises.lookup(hostname, { all: true, verbatim: true });
      return records.map((r) => ({ address: r.address, family: (r.family === 6 ? 6 : 4) as 4 | 6 }));
    });

    const records = await lookup(unbracketed);
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error(`DNS resolution returned no records for ${unbracketed}`);
    }

    let firstValid: { ip: string; family: 4 | 6 } | null = null;
    for (const rec of records) {
      const norm = parseAndNormalizeIp(rec.address);
      if (!norm.valid || !norm.version) {
        throw new Error(`DNS returned invalid IP address for ${unbracketed}: ${rec.address}`);
      }
      if (isInternalOrNonRoutableIp(norm.ip)) {
        throw new Error(`Blocked SSRF DNS resolution to internal address ${norm.ip} for ${unbracketed}`);
      }
      if (!firstValid) {
        firstValid = { ip: norm.ip, family: norm.version };
      }
    }

    if (!firstValid) {
      throw new Error(`No valid routable addresses resolved for ${unbracketed}`);
    }

    return { url: parsed, pinnedIp: firstValid.ip, family: firstValid.family };
  }

  private static async sendPinnedHttpRequest(
    targetUrl: URL,
    pinnedIp: string,
    family: 4 | 6,
    init: { method: string; headers: Record<string, string>; body?: any; timeoutMs: number }
  ): Promise<{ status: number; headers: Headers; text: () => Promise<string>; arrayBuffer: () => Promise<ArrayBuffer> }> {
    return new Promise((resolve, reject) => {
      const isHttps = targetUrl.protocol === 'https:';
      const transport = isHttps ? https : http;
      const reqHeaders: Record<string, string> = { ...init.headers };
      // Avoid requesting br unless handled; zlib handles gzip, deflate, br
      const req = transport.request(
        {
          protocol: targetUrl.protocol,
          hostname: targetUrl.hostname,
          port: targetUrl.port ? Number(targetUrl.port) : (isHttps ? 443 : 80),
          path: `${targetUrl.pathname}${targetUrl.search}`,
          method: init.method,
          headers: reqHeaders,
          lookup: ((_hostname: string, opts: any, cb: any) => {
            if (typeof opts === 'function') {
              return opts(null, pinnedIp, family);
            }
            if (opts && opts.all) {
              return cb(null, [{ address: pinnedIp, family }]);
            }
            return cb(null, pinnedIp, family);
          }) as any,
          servername: isHttps ? targetUrl.hostname : undefined,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          let abortedForSize = false;
          res.on('data', (chunk: Buffer) => {
            if (abortedForSize) return;
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > MAX_UPSTREAM_RESPONSE_BYTES) {
              abortedForSize = true;
              req.destroy(new Error('Upstream response exceeded 8MB safety limit'));
              return;
            }
            chunks.push(buf);
          });
          res.on('end', () => {
            void (async () => {
              const rawBuf = Buffer.concat(chunks);
              const enc = String(res.headers['content-encoding'] || '').toLowerCase();
              let decoded = rawBuf;
              try {
                if (enc.includes('gzip')) decoded = await gunzipAsync(rawBuf);
                else if (enc.includes('deflate')) decoded = await inflateAsync(rawBuf);
                else if (enc.includes('br')) decoded = await brotliDecompressAsync(rawBuf);
              } catch {
                decoded = rawBuf;
              }

              const hdrs = new Headers();
              for (const [k, v] of Object.entries(res.headers)) {
                if (Array.isArray(v)) {
                  for (const item of v) hdrs.append(k, item);
                } else if (typeof v === 'string') {
                  hdrs.set(k, v);
                }
              }

              resolve({
                status: res.statusCode || 200,
                headers: hdrs,
                text: async () => decoded.toString('utf8'),
                arrayBuffer: async () => {
                  const ab = new ArrayBuffer(decoded.length);
                  new Uint8Array(ab).set(decoded);
                  return ab;
                },
              });
            })();
          });
          res.on('error', reject);
        }
      );

      req.setTimeout(init.timeoutMs, () => {
        req.destroy(new Error(`Upstream timeout after ${init.timeoutMs}ms`));
      });
      req.on('error', reject);

      if (init.body !== undefined && init.method !== 'GET' && init.method !== 'HEAD') {
        req.write(init.body);
      }
      req.end();
    });
  }

  /**
   * Executes an HTTP(S) fetch with SSRF DNS validation on every redirect hop
   * and IP pinning against DNS rebinding.
   */
  static async fetchWithSsrfGuard(
    targetUrl: string,
    init: { method?: string; headers?: Record<string, string>; body?: any; signal?: AbortSignal; timeoutMs?: number } = {},
    options: { dnsLookupFn?: DnsLookupFn; maxRedirects?: number } = {}
  ): Promise<{ status: number; headers: Headers; text: () => Promise<string>; arrayBuffer: () => Promise<ArrayBuffer> }> {
    const maxRedirects = options.maxRedirects ?? this.MAX_REDIRECT_HOPS;
    const method = (init.method || 'GET').toUpperCase();
    const headers = init.headers || {};
    const timeoutMs = init.timeoutMs || 8000;

    let currentUrl = targetUrl.trim();
    const useMockFetch = globalThis.fetch !== NATIVE_FETCH;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      let validatedUrl: URL;
      let pinnedIp = '';
      let family: 4 | 6 = 4;

      if (useMockFetch && !options.dnsLookupFn) {
        if (!this.isSafeUrl(currentUrl)) {
          throw new Error(`Invalid or blocked destination URL: ${currentUrl}`);
        }
        validatedUrl = new URL(currentUrl);
      } else {
        const resolved = await this.resolveAndValidateUrl(currentUrl, options.dnsLookupFn);
        validatedUrl = resolved.url;
        pinnedIp = resolved.pinnedIp;
        family = resolved.family;
      }

      const response = useMockFetch
        ? await globalThis.fetch(validatedUrl.toString(), {
            method,
            headers,
            body: method !== 'GET' && method !== 'HEAD' ? init.body : undefined,
            signal: init.signal,
            redirect: 'manual',
          })
        : await this.sendPinnedHttpRequest(validatedUrl, pinnedIp, family, {
            method,
            headers,
            body: init.body,
            timeoutMs,
          });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return response;
        }
        if (hop >= maxRedirects) {
          throw new Error(`Exceeded maximum redirect hops (${maxRedirects})`);
        }
        currentUrl = new URL(location, validatedUrl).toString();
        continue;
      }

      return response;
    }

    throw new Error(`Exceeded maximum redirect hops (${maxRedirects})`);
  }

  /**
   * Helper to detect MIME type from extension or URL
   */
  private static detectMimeType(urlPath: string, upstreamType?: string | null): string {
    const cleanPath = urlPath.split('?')[0].toLowerCase();
    if (cleanPath.endsWith('.js') || cleanPath.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
    if (cleanPath.endsWith('.css')) return 'text/css; charset=utf-8';
    if (cleanPath.endsWith('.json') || cleanPath.endsWith('.map')) return 'application/json; charset=utf-8';
    if (cleanPath.endsWith('.webmanifest') || cleanPath.endsWith('.manifest')) return 'application/manifest+json';
    if (cleanPath.endsWith('.svg')) return 'image/svg+xml';
    if (cleanPath.endsWith('.png')) return 'image/png';
    if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) return 'image/jpeg';
    if (cleanPath.endsWith('.webp')) return 'image/webp';
    if (cleanPath.endsWith('.avif')) return 'image/avif';
    if (cleanPath.endsWith('.ico')) return 'image/x-icon';
    if (cleanPath.endsWith('.gif')) return 'image/gif';
    if (cleanPath.endsWith('.woff2')) return 'font/woff2';
    if (cleanPath.endsWith('.woff')) return 'font/woff';
    if (cleanPath.endsWith('.ttf')) return 'font/ttf';
    if (cleanPath.endsWith('.otf')) return 'font/otf';
    if (cleanPath.endsWith('.eot')) return 'application/vnd.ms-fontobject';
    // Audio formats
    if (cleanPath.endsWith('.mp3')) return 'audio/mpeg';
    if (cleanPath.endsWith('.wav')) return 'audio/wav';
    if (cleanPath.endsWith('.ogg') || cleanPath.endsWith('.oga') || cleanPath.endsWith('.opus')) return 'audio/ogg';
    if (cleanPath.endsWith('.m4a') || cleanPath.endsWith('.aac')) return 'audio/mp4';
    if (cleanPath.endsWith('.flac')) return 'audio/flac';
    if (cleanPath.endsWith('.weba')) return 'audio/webm';
    if (cleanPath.endsWith('.mid') || cleanPath.endsWith('.midi')) return 'audio/midi';
    // Video formats
    if (cleanPath.endsWith('.mp4')) return 'video/mp4';
    if (cleanPath.endsWith('.webm')) return 'video/webm';
    if (cleanPath.endsWith('.ogv')) return 'video/ogg';
    if (cleanPath.endsWith('.mov')) return 'video/quicktime';
    if (cleanPath.endsWith('.html') || cleanPath.endsWith('.htm')) return 'text/html; charset=utf-8';
    if (cleanPath.endsWith('.pdf')) return 'application/pdf';
    
    if (upstreamType && upstreamType !== 'text/plain') {
      return upstreamType;
    }
    return 'application/octet-stream';
  }

  /**
   * Generates a seamless, responsive, full-screen live viewport container
   */
  static renderSeamlessContainer(targetUrl: string, title?: string): string {
    const cleanUrl = targetUrl.trim();
    const streamUrl = `/r/_proxy/stream?url=${encodeURIComponent(cleanUrl)}`;
    const pageTitle = escapeHtml(title || 'Welcome');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${pageTitle}</title>
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #000;
    }
    #viewport-frame {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      border: none;
      margin: 0;
      padding: 0;
      display: block;
      background: transparent;
    }
  </style>
</head>
<body>
  <iframe 
    id="viewport-frame" 
    src="${streamUrl}" 
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
    allowfullscreen>
  </iframe>
  <script>
    // Sync browser tab title from embedded frame once loaded
    window.addEventListener('message', function(e) {
      if (e.data && e.data.type === '__TD_TITLE__' && e.data.title) {
        document.title = e.data.title;
      }
    });
  </script>
</body>
</html>`;
  }

  static extractAndRewriteSetCookies(headers: Headers, isHttps = true): string[] {
    let rawCookies: string[] = [];
    if (typeof (headers as any).getSetCookie === 'function') {
      rawCookies = (headers as any).getSetCookie();
    } else {
      const single = headers.get('set-cookie');
      if (single) rawCookies = [single];
    }
    return rawCookies
      .filter(Boolean)
      .map((c) => {
        let rewritten = c.replace(/;\s*Domain=[^;]+/gi, '');
        if (!isHttps) {
          rewritten = rewritten.replace(/;\s*Secure\b/gi, '');
        }
        return rewritten;
      });
  }

  static filterForwardCookies(rawCookieHeader?: string): string | undefined {
    if (!rawCookieHeader) return undefined;
    const filtered = rawCookieHeader
      .split(';')
      .map((p) => p.trim())
      .filter((p) => p && !p.startsWith('__td_route=') && !p.startsWith('__td_sticky_'))
      .join('; ');
    return filtered || undefined;
  }

  /**
   * Fetches target URL, removes framing/CORS restrictions, and rewrites assets & favicons
   */
  static async fetchAndStreamHtml(
    targetUrl: string,
    options: {
      requestOrigin?: string;
      customHeaders?: Record<string, string>;
      timeoutMs?: number;
      dnsLookupFn?: DnsLookupFn;
    } = {}
  ): Promise<{ statusCode: number; html: string; contentType: string; title: string; setCookies: string[] }> {
    const cleanUrl = targetUrl.trim();
    if (!this.isSafeUrl(cleanUrl)) {
      throw new Error(`Invalid or blocked destination URL: ${cleanUrl}`);
    }
    this.allowProxyOrigin(cleanUrl);

    const parsedUrl = new URL(cleanUrl);
    const origin = `${parsedUrl.protocol}//${parsedUrl.host}`;
    const cleanReqOrigin = options.requestOrigin ? options.requestOrigin.replace(/\/+$/, '') : '';
    const assetProxyBase = cleanReqOrigin ? `${cleanReqOrigin}/r/_proxy/asset` : '/r/_proxy/asset';

    const resolveSubresourceUrl = (rawVal: string, allowExternalHost = false): string | null => {
      const trimmed = (rawVal || '').trim();
      if (
        !trimmed ||
        /^(?:data:|blob:|javascript:|mailto:|tel:|#)/i.test(trimmed) ||
        trimmed.startsWith('/r/_proxy/') ||
        trimmed.includes('/r/_proxy/asset')
      ) {
        return null;
      }
      try {
        if (trimmed.startsWith('//')) {
          const abs = `${parsedUrl.protocol}${trimmed}`;
          if (allowExternalHost || new URL(abs).host === parsedUrl.host) return abs;
          return null;
        }
        if (/^https?:\/\//i.test(trimmed)) {
          if (allowExternalHost || new URL(trimmed).host === parsedUrl.host) return trimmed;
          return null;
        }
        // Relative path (/assets/..., ./assets/..., ../img.png, assets/app.css)
        return new URL(trimmed, cleanUrl).toString();
      } catch {
        return null;
      }
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 8000);

    try {
      const fetchHeaders: Record<string, string> = {
        'User-Agent': options.customHeaders?.['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': options.customHeaders?.['accept-language'] || 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      };
      const fwdCookie = this.filterForwardCookies(options.customHeaders?.['cookie']);
      if (fwdCookie) {
        fetchHeaders['Cookie'] = fwdCookie;
      }

      const response = await this.fetchWithSsrfGuard(
        cleanUrl,
        {
          method: 'GET',
          headers: fetchHeaders,
          signal: controller.signal,
          timeoutMs: options.timeoutMs || 8000
        },
        { dnsLookupFn: options.dnsLookupFn }
      );

      clearTimeout(timeoutId);
      const isHttpsReq = !options.requestOrigin || options.requestOrigin.startsWith('https://');
      const setCookies = this.extractAndRewriteSetCookies(response.headers, isHttpsReq);

      let html = await response.text();

      // Extract real document title
      const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
      const pageTitle = titleMatch ? titleMatch[1].trim() : 'Website';

      // 1. Strip any embedded Traffic Director client evaluation tags & anti-flicker styles
      // so they don't execute or hide content when served via reverse proxy
      html = html.replace(/<style[^>]*id=["']__td_(?:cloak_hide|cloak_guard|target_lock)__["'][^>]*>[\s\S]*?<\/style>/gi, '');
      html = html.replace(/<script[^>]*src=["'][^"']*(?:\/tag\/|\/shield\/|\/evaluate\/|\.180workspace\.com\/tag)[^"']*["'][^>]*>\s*<\/script>/gi, '');
      html = html.replace(/<script[^>]*src=["'][^"']*(?:\/tag\/|\/shield\/|\/evaluate\/|\.180workspace\.com\/tag)[^"']*["'][^>]*\/>/gi, '');

      // 2. Neutralize top-level frame-busting scripts & CSP / X-Frame meta headers
      html = html.replace(/if\s*\(\s*top\s*!==?\s*self\s*\)/gi, 'if (false)');
      html = html.replace(/top\.location\s*=/gi, 'window.location =');
      html = html.replace(/window\.top\.location\s*=/gi, 'window.location =');
      html = html.replace(/<meta[^>]*http-equiv=["']?(Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi, '');

      // 3. Strip all crossorigin and integrity attributes to eliminate browser CORS blocks on subresources
      html = html.replace(/\s+crossorigin(=["'][^"']*["']|(?=[\s>]))/gi, '');
      html = html.replace(/\s+integrity=["'][^"']*["']/gi, '');

      // 4. Rewrite scripts, stylesheets, modulepreloads, and favicons through the edge asset proxy
      // Handles /..., ./..., ../..., bare relative paths, //..., and same-origin URLs seamlessly
      html = html.replace(/<(script|link)([^>]*?)>/gi, (_match, tag, attrs) => {
        let updatedAttrs = attrs;
        const tagLower = tag.toLowerCase();

        if (tagLower === 'script') {
          const srcMatch = updatedAttrs.match(/\bsrc=["']([^"']+)["']/i);
          if (srcMatch) {
            const absoluteAsset = resolveSubresourceUrl(srcMatch[1]);
            if (absoluteAsset) {
              const proxiedSrc = `${assetProxyBase}?url=${encodeURIComponent(absoluteAsset)}`;
              updatedAttrs = updatedAttrs.replace(/\bsrc=["'][^"']+["']/i, `src="${proxiedSrc}"`);
            }
          }
        }

        if (tagLower === 'link') {
          const relMatch = updatedAttrs.match(/\brel=["']([^"']+)["']/i);
          const relVal = (relMatch ? relMatch[1] : '').toLowerCase();
          const isNonAssetRel = /\b(preconnect|dns-prefetch|canonical|alternate)\b/.test(relVal);
          const hrefMatch = updatedAttrs.match(/\bhref=["']([^"']+)["']/i);
          if (hrefMatch && !isNonAssetRel) {
            const absoluteAsset = resolveSubresourceUrl(hrefMatch[1]);
            if (absoluteAsset) {
              const proxiedHref = `${assetProxyBase}?url=${encodeURIComponent(absoluteAsset)}`;
              updatedAttrs = updatedAttrs.replace(/\bhref=["'][^"']+["']/i, `href="${proxiedHref}"`);
            }
          }
        }

        return `<${tag}${updatedAttrs}>`;
      });

      // 5. Rewrite media tags (audio, video, source, track) through the edge asset proxy
      html = html.replace(/<(audio|video|source|track)([^>]*?)>/gi, (_match, tag, attrs) => {
        let updatedAttrs = attrs;
        const srcMatch = updatedAttrs.match(/\bsrc=["']([^"']+)["']/i);
        if (srcMatch) {
          const absoluteAsset = resolveSubresourceUrl(srcMatch[1]);
          if (absoluteAsset) {
            const proxiedSrc = `${assetProxyBase}?url=${encodeURIComponent(absoluteAsset)}`;
            updatedAttrs = updatedAttrs.replace(/\bsrc=["'][^"']+["']/i, `src="${proxiedSrc}"`);
          }
        }
        return `<${tag}${updatedAttrs}>`;
      });

      // 6. Ensure a real destination favicon is present in <head>
      if (!/<link[^>]*rel=["'](icon|shortcut icon)["']/i.test(html)) {
        const defaultFaviconUrl = `${origin}/favicon.ico`;
        const faviconTag = `\n  <link rel="icon" href="${assetProxyBase}?url=${encodeURIComponent(defaultFaviconUrl)}">`;
        if (/<head[^>]*>/i.test(html)) {
          html = html.replace(/(<head[^>]*>)/i, `$1${faviconTag}`);
        }
      }

      // 7. Rewrite remaining relative & same-origin media/image attributes (./assets/..., /assets/..., poster, srcset, inline url(...))
      html = html
        .replace(/\b(src|poster|data-src)=["']([^"']+)["']/gi, (m, attr, rawVal) => {
          const absoluteAsset = resolveSubresourceUrl(rawVal);
          if (!absoluteAsset) return m;
          return `${attr}="${assetProxyBase}?url=${encodeURIComponent(absoluteAsset)}"`;
        })
        .replace(/\b(srcset|data-srcset)=["']([^"']+)["']/gi, (_m, attr, val) => {
          const rewritten = val.split(',').map((part: string) => {
            const trimmedPart = part.trim();
            if (!trimmedPart) return trimmedPart;
            const tokens = trimmedPart.split(/\s+/);
            const absUrl = resolveSubresourceUrl(tokens[0]);
            if (!absUrl) return trimmedPart;
            tokens[0] = `${assetProxyBase}?url=${encodeURIComponent(absUrl)}`;
            return tokens.join(' ');
          }).join(', ');
          return `${attr}="${rewritten}"`;
        })
        .replace(/url\(\s*["']?([^"')]+)["']?\s*\)/gi, (m, rawVal) => {
          const absUrl = resolveSubresourceUrl(rawVal);
          if (!absUrl) return m;
          return `url("${assetProxyBase}?url=${encodeURIComponent(absUrl)}")`;
        });

      // 8. Rewrite internal links (<a href>) and forms (<form action>) pointing to origin so clicking internal navigation stays on the cloaked domain
      const originEscaped = origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const originHostEscaped = parsedUrl.host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const linkRegex = new RegExp(`\\b(href|action)=["'](?:${originEscaped}|https?:\\/\\/${originHostEscaped}|\\/\\/${originHostEscaped})(\\/[^"']*)?["']`, 'gi');
      html = html.replace(linkRegex, (_match, attr, path) => {
        return `${attr}="${path || '/'}"`;
      });

      // 9. Inject SPA path normalizer, media & network interceptor, and audio unlocker into <head> (WITHOUT <base href>)
      const targetPath = parsedUrl.pathname || '/';
      const escapeInlineJsStr = (val: string) => JSON.stringify(String(val || '')).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
      const compatScript = `<script id="__td_compat__">
(function() {
  try {
    var targetOrigin = ${escapeInlineJsStr(origin)};
    var targetPath = ${escapeInlineJsStr(targetPath)};
    var assetProxyBase = ${escapeInlineJsStr(assetProxyBase)};

    // Helper to resolve full asset URL
    function resolveAssetUrl(u) {
      if (!u || typeof u !== 'string') return u;
      if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith(assetProxyBase) || u.startsWith('/r/') || u.indexOf('/r/_proxy/') !== -1) return u;
      var full = '';
      if (u.startsWith('//')) {
        full = window.location.protocol + u;
      } else if (u.startsWith('/')) {
        full = targetOrigin + u;
      } else if (u.startsWith(targetOrigin)) {
        full = u;
      } else if (u.startsWith(window.location.origin)) {
        if (!u.startsWith(window.location.origin + assetProxyBase) && !u.startsWith(window.location.origin + '/r/')) {
          full = targetOrigin + u.substring(window.location.origin.length);
        }
      } else if (!u.startsWith('http://') && !u.startsWith('https://')) {
        full = targetOrigin + '/' + u.replace(/^\\.\\//, '');
      } else {
        var isBypass = /google-analytics\\.com|googletagmanager\\.com|analytics\\.google\\.com|doubleclick\\.net|connect\\.facebook\\.net|facebook\\.com\\/tr|analytics\\.tiktok\\.com|bat\\.bing\\.com|clarity\\.ms|hotjar\\.com|pay\\.vaishora\\.com|180core\\.cloud|razorpay\\.com|stripe\\.com|cashfree\\.com|phonepe\\.com|paypal\\.com/i.test(u);
        if (!isBypass) {
          full = u;
        }
      }
      return full ? (assetProxyBase + '?url=' + encodeURIComponent(full)) : u;
    }

    // SPA Router Path Normalizer (Next.js App Router, Vite, Nuxt, Remix, SvelteKit)
    var curPath = window.location.pathname;
    if (curPath.startsWith('/r/') || curPath.startsWith('/sites/') || (curPath !== targetPath && targetPath !== '/')) {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(window.history.state, '', targetPath + window.location.search + window.location.hash);
      }
    }

    // Intercept window.Audio constructor so dynamic new Audio('/audio.mp3') proxies seamlessly
    var OrigAudio = window.Audio;
    if (OrigAudio) {
      window.Audio = function(src) {
        var proxiedSrc = src ? resolveAssetUrl(src) : src;
        var audioInstance = new OrigAudio(proxiedSrc);
        audioInstance.crossOrigin = 'anonymous';
        return audioInstance;
      };
      window.Audio.prototype = OrigAudio.prototype;
    }

    // Intercept media and image property setters (HTMLAudioElement, HTMLVideoElement, HTMLSourceElement, HTMLImageElement)
    var mediaClasses = [window.HTMLAudioElement, window.HTMLVideoElement, window.HTMLSourceElement, window.HTMLMediaElement, window.HTMLImageElement];
    mediaClasses.forEach(function(cls) {
      if (cls && cls.prototype) {
        var proto = cls.prototype;
        var srcDesc = Object.getOwnPropertyDescriptor(proto, 'src');
        if (srcDesc && srcDesc.set) {
          var origSet = srcDesc.set;
          var origGet = srcDesc.get;
          Object.defineProperty(proto, 'src', {
            get: function() { return origGet ? origGet.call(this) : this.getAttribute('src'); },
            set: function(val) {
              var rewritten = resolveAssetUrl(val);
              return origSet.call(this, rewritten);
            },
            configurable: true,
            enumerable: true
          });
        }
      }
    });

    // Intercept dynamic <script src> and <link href> setters for lazy-loaded SPA chunks (Next.js/Webpack/Vite)
    try {
      if (window.HTMLScriptElement && window.HTMLScriptElement.prototype) {
        var scDesc = Object.getOwnPropertyDescriptor(window.HTMLScriptElement.prototype, 'src');
        if (scDesc && scDesc.set) {
          var origScSet = scDesc.set;
          var origScGet = scDesc.get;
          Object.defineProperty(window.HTMLScriptElement.prototype, 'src', {
            get: function() { return origScGet ? origScGet.call(this) : this.getAttribute('src'); },
            set: function(val) { return origScSet.call(this, resolveAssetUrl(val)); },
            configurable: true,
            enumerable: true
          });
        }
      }
      if (window.HTMLLinkElement && window.HTMLLinkElement.prototype) {
        var lkDesc = Object.getOwnPropertyDescriptor(window.HTMLLinkElement.prototype, 'href');
        if (lkDesc && lkDesc.set) {
          var origLkSet = lkDesc.set;
          var origLkGet = lkDesc.get;
          Object.defineProperty(window.HTMLLinkElement.prototype, 'href', {
            get: function() { return origLkGet ? origLkGet.call(this) : this.getAttribute('href'); },
            set: function(val) {
              var rel = (this.getAttribute && this.getAttribute('rel') || '').toLowerCase();
              if (rel === 'canonical' || rel === 'alternate' || rel === 'preconnect' || rel === 'dns-prefetch') {
                return origLkSet.call(this, val);
              }
              return origLkSet.call(this, resolveAssetUrl(val));
            },
            configurable: true,
            enumerable: true
          });
        }
      }
      if (window.Element && window.Element.prototype && window.Element.prototype.setAttribute) {
        var origSetAttr = window.Element.prototype.setAttribute;
        window.Element.prototype.setAttribute = function(name, value) {
          try {
            var attrLower = String(name || '').toLowerCase();
            var tag = this.tagName ? this.tagName.toUpperCase() : '';
            if (attrLower === 'src' && (tag === 'IMG' || tag === 'AUDIO' || tag === 'VIDEO' || tag === 'SOURCE' || tag === 'SCRIPT')) {
              value = resolveAssetUrl(String(value || ''));
            } else if (attrLower === 'href' && tag === 'LINK') {
              var relAttr = (this.getAttribute('rel') || '').toLowerCase();
              if (relAttr !== 'canonical' && relAttr !== 'alternate' && relAttr !== 'preconnect' && relAttr !== 'dns-prefetch') {
                value = resolveAssetUrl(String(value || ''));
              }
            }
          } catch(saErr) {}
          return origSetAttr.call(this, name, value);
        };
      }
    } catch(domPatchErr) {}

    // Intercept window.fetch for RSC flight payloads, RUM beacons, dynamic audio/asset chunks, and backend API calls
    var originalFetch = window.fetch;
    if (originalFetch) {
      window.fetch = function(resource, init) {
        try {
          var urlStr = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : '');
          if (urlStr && !urlStr.startsWith('data:') && !urlStr.startsWith('blob:') && !urlStr.startsWith(assetProxyBase) && !urlStr.startsWith('/r/') && urlStr.indexOf('/r/_proxy/') === -1) {
            var fullTarget = '';
            if (urlStr.startsWith('//')) {
              fullTarget = window.location.protocol + urlStr;
            } else if (urlStr.startsWith('/')) {
              fullTarget = targetOrigin + urlStr;
            } else if (urlStr.startsWith(targetOrigin)) {
              fullTarget = urlStr;
            } else if (urlStr.startsWith(window.location.origin)) {
              if (!urlStr.startsWith(window.location.origin + assetProxyBase) && !urlStr.startsWith(window.location.origin + '/r/')) {
                fullTarget = targetOrigin + urlStr.substring(window.location.origin.length);
              }
            } else if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) {
              fullTarget = targetOrigin + '/' + urlStr.replace(/^\\.\\//, '');
            } else if (urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
              var isBypass = /google-analytics\\.com|googletagmanager\\.com|analytics\\.google\\.com|doubleclick\\.net|connect\\.facebook\\.net|facebook\\.com\\/tr|analytics\\.tiktok\\.com|bat\\.bing\\.com|clarity\\.ms|hotjar\\.com|pay\\.vaishora\\.com|180core\\.cloud|razorpay\\.com|stripe\\.com|cashfree\\.com|phonepe\\.com|paypal\\.com/i.test(urlStr);
              if (!isBypass) {
                fullTarget = urlStr;
              }
            }
            if (fullTarget) {
              var proxiedUrl = assetProxyBase + '?url=' + encodeURIComponent(fullTarget);
              if (typeof resource === 'string') {
                resource = proxiedUrl;
              } else if (resource && typeof resource === 'object' && resource instanceof Request) {
                try {
                  resource = new Request(proxiedUrl, resource);
                } catch(reqErr) {
                  resource = proxiedUrl;
                }
              } else {
                resource = proxiedUrl;
              }
            }
          }
        } catch(fe) {}
        return originalFetch.call(this, resource, init);
      };
    }

    // Intercept navigator.sendBeacon for analytics/form beacons to target origin
    if (window.navigator && typeof window.navigator.sendBeacon === 'function') {
      var origSendBeacon = window.navigator.sendBeacon.bind(window.navigator);
      window.navigator.sendBeacon = function(url, data) {
        try {
          if (typeof url === 'string' && !url.startsWith('data:') && !url.startsWith('blob:') && url.indexOf('/r/_proxy/') === -1) {
            var beaconTarget = '';
            if (url.startsWith('/')) beaconTarget = targetOrigin + url;
            else if (url.startsWith(targetOrigin)) beaconTarget = url;
            else if (!url.startsWith('http://') && !url.startsWith('https://')) beaconTarget = targetOrigin + '/' + url.replace(/^\\.\\//, '');
            if (beaconTarget) {
              url = assetProxyBase + '?url=' + encodeURIComponent(beaconTarget);
            }
          }
        } catch(be) {}
        return origSendBeacon(url, data);
      };
    }

    // Intercept window.EventSource (SSE) for relative/same-origin real-time streams
    if (window.EventSource) {
      var OrigEventSource = window.EventSource;
      window.EventSource = function(url, eventSourceInitDict) {
        try {
          if (typeof url === 'string' && url.indexOf('/r/_proxy/') === -1) {
            if (url.startsWith('/')) url = assetProxyBase + '?url=' + encodeURIComponent(targetOrigin + url);
            else if (url.startsWith(targetOrigin)) url = assetProxyBase + '?url=' + encodeURIComponent(url);
          }
        } catch(esErr) {}
        return new OrigEventSource(url, eventSourceInitDict);
      };
      window.EventSource.prototype = OrigEventSource.prototype;
    }

    // Intercept window.open so same-origin popups/downloads stay on cloaked origin (leaves payment gateways untouched)
    var origWindowOpen = window.open;
    if (origWindowOpen) {
      window.open = function(url, target, features) {
        try {
          if (typeof url === 'string' && url.startsWith(targetOrigin)) {
            url = window.location.origin + url.substring(targetOrigin.length);
          }
        } catch(woErr) {}
        return origWindowOpen.call(this, url, target, features);
      };
    }

    // Intercept XMLHttpRequest for relative XHR / Audio buffer calls / backend API calls
    var OriginalXHR = window.XMLHttpRequest;
    if (OriginalXHR) {
      var origOpen = OriginalXHR.prototype.open;
      OriginalXHR.prototype.open = function(method, url, async, user, password) {
        try {
          if (typeof url === 'string' && !url.startsWith('data:') && !url.startsWith('blob:') && !url.startsWith(assetProxyBase) && !url.startsWith('/r/') && url.indexOf('/r/_proxy/') === -1) {
            var fullTarget = '';
            if (url.startsWith('//')) {
              fullTarget = window.location.protocol + url;
            } else if (url.startsWith('/')) {
              fullTarget = targetOrigin + url;
            } else if (url.startsWith(targetOrigin)) {
              fullTarget = url;
            } else if (url.startsWith(window.location.origin)) {
              if (!url.startsWith(window.location.origin + assetProxyBase) && !url.startsWith(window.location.origin + '/r/')) {
                fullTarget = targetOrigin + url.substring(window.location.origin.length);
              }
            } else if (!url.startsWith('http://') && !url.startsWith('https://')) {
              fullTarget = targetOrigin + '/' + url.replace(/^\\.\\//, '');
            } else if (url.startsWith('http://') || url.startsWith('https://')) {
              var isBypass = /google-analytics\\.com|googletagmanager\\.com|analytics\\.google\\.com|doubleclick\\.net|connect\\.facebook\\.net|facebook\\.com\\/tr|analytics\\.tiktok\\.com|bat\\.bing\\.com|clarity\\.ms|hotjar\\.com|pay\\.vaishora\\.com|180core\\.cloud|razorpay\\.com|stripe\\.com|cashfree\\.com|phonepe\\.com|paypal\\.com/i.test(url);
              if (!isBypass) {
                fullTarget = url;
              }
            }
            if (fullTarget) {
              url = assetProxyBase + '?url=' + encodeURIComponent(fullTarget);
            }
          }
        } catch(xe) {}
        return origOpen.call(this, method, url, async !== false, user, password);
      };
    }

    // Auto-unlock Audio & Resume Web Audio Context on first user interaction (Bypasses Browser Autoplay Restrictions)
    var unlockAudio = function() {
      try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          if (window.__td_audio_ctx__ && window.__td_audio_ctx__.state === 'suspended') {
            window.__td_audio_ctx__.resume();
          }
        }
        var audios = document.querySelectorAll('audio, video');
        audios.forEach(function(el) {
          if (el.paused && (el.autoplay || el.dataset.tdAutoplay === 'true')) {
            el.play().catch(function(){});
          }
        });
      } catch(e) {}
    };
    ['click', 'touchstart', 'touchend', 'keydown', 'pointerdown', 'mousedown'].forEach(function(evt) {
      window.addEventListener(evt, unlockAudio, { once: false, passive: true });
    });

    // Auto-recover any broken image/media loads to target origin
    window.addEventListener('error', function(e) {
      try {
        var target = e.target;
        if (target && (target.tagName === 'IMG' || target.tagName === 'AUDIO' || target.tagName === 'VIDEO') && target.src && !target.dataset.tdRetried) {
          target.dataset.tdRetried = 'true';
          var rawSrc = target.getAttribute('src') || target.src;
          if (rawSrc && rawSrc.indexOf('/r/_proxy/asset') === -1) {
            target.src = resolveAssetUrl(rawSrc);
            if (target.tagName === 'AUDIO' || target.tagName === 'VIDEO') {
              target.load();
              if (target.autoplay) target.play().catch(function(){});
            }
          }
        }
      } catch(ee) {}
    }, true);

    // Title broadcaster for parent container
    if (document.title && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: '__TD_TITLE__', title: document.title }, '*');
    }
  } catch (e) {}
})();
</script>`;

      const animationFallback = `<style id="__td_anim_fix__">@keyframes __td_reveal{to{opacity:1 !important; visibility:visible !important; transform:none !important; filter:none !important;}} [style*="opacity: 0"], [style*="opacity:0"], [class*="opacity-0"] { animation: __td_reveal 0.01s forwards 0.35s !important; }</style>`;
      const injection = `\n  ${animationFallback}\n  ${compatScript}`;

      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/(<head[^>]*>)/i, `$1${injection}`);
      } else if (/<html[^>]*>/i.test(html)) {
        html = html.replace(/(<html[^>]*>)/i, `$1\n<head>${injection}</head>`);
      } else {
        html = `<head>${injection}</head>\n${html}`;
      }

      return {
        statusCode: response.status,
        html,
        contentType: response.headers.get('content-type') || 'text/html; charset=utf-8',
        title: pageTitle,
        setCookies
      };
    } catch (err: any) {
      clearTimeout(timeoutId);
      throw new Error(`Failed to stream proxied page: ${err.message}`);
    }
  }

  /**
   * Universal Asset Streamer: Fetches JS, CSS, Fonts, Images, and Beacons with Universal CORS
   */
  static async fetchAndStreamAsset(
    assetUrl: string,
    options: {
      method?: string;
      body?: any;
      customHeaders?: Record<string, string>;
      timeoutMs?: number;
      bypassCache?: boolean;
      dnsLookupFn?: DnsLookupFn;
    } = {}
  ): Promise<ProxyAssetResponse> {
    const startTime = performance.now();
    const cleanUrl = assetUrl.trim();

    if (!this.isSafeUrl(cleanUrl)) {
      throw new Error(`Invalid or blocked asset URL: ${cleanUrl}`);
    }

    const now = Date.now();
    const cacheKey = cleanUrl;
    const method = (options.method || 'GET').toUpperCase();
    const isGetOrHead = method === 'GET' || method === 'HEAD';

    // 1. Check memory cache for static assets (only for GET/HEAD)
    if (!options.bypassCache && isGetOrHead) {
      const cached = this.assetCache.get(cacheKey);
      if (cached) {
        if (cached.expiresAt > now) {
          this.assetCache.delete(cacheKey);
          this.assetCache.set(cacheKey, cached);
          const latencyMs = Math.round(performance.now() - startTime);
          return {
            statusCode: cached.statusCode,
            headers: cached.headers,
            body: cached.body,
            contentType: cached.contentType,
            isCached: true,
            latencyMs
          };
        }
        this.assetCacheBytes = Math.max(0, this.assetCacheBytes - cached.body.length);
        this.assetCache.delete(cacheKey);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 10000);

    const targetOriginHeader = new URL(cleanUrl).origin;
    const requestHeaders: Record<string, string> = {
      'User-Agent': options.customHeaders?.['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      'Accept': options.customHeaders?.['accept'] || '*/*',
      'Accept-Language': options.customHeaders?.['accept-language'] || 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Origin': targetOriginHeader,
      'Referer': cleanUrl
    };
    if (options.customHeaders) {
      for (const [key, val] of Object.entries(options.customHeaders)) {
        if (val) {
          if (key.toLowerCase() === 'cookie') {
            const filtered = this.filterForwardCookies(val);
            if (filtered) requestHeaders['Cookie'] = filtered;
          } else {
            requestHeaders[key] = val;
          }
        }
      }
    }

    try {
      const response = await this.fetchWithSsrfGuard(
        cleanUrl,
        {
          method,
          headers: requestHeaders,
          body: !isGetOrHead ? options.body : undefined,
          signal: controller.signal,
          timeoutMs: options.timeoutMs || 10000
        },
        { dnsLookupFn: options.dnsLookupFn }
      );

      clearTimeout(timeoutId);
      const setCookies = this.extractAndRewriteSetCookies(response.headers, true);

      const arrayBuffer = await response.arrayBuffer();
      let body = Buffer.from(arrayBuffer);
      const upstreamContentType = response.headers.get('content-type');
      const contentType = this.detectMimeType(cleanUrl, upstreamContentType);

      // Resolve relative url(...) imports inside proxied stylesheets (e.g. ./fonts/font.woff2)
      if (isGetOrHead && contentType.includes('text/css') && body.length < 2 * 1024 * 1024) {
        const cssText = body.toString('utf8');
        const rewrittenCss = cssText.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/gi, (m, rawUrl) => {
          const t = (rawUrl || '').trim();
          if (!t || /^(?:data:|blob:|https?:|\/\/|#)/i.test(t) || t.includes('/r/_proxy/')) return m;
          try {
            const abs = new URL(t, cleanUrl).toString();
            return `url("/r/_proxy/asset?url=${encodeURIComponent(abs)}")`;
          } catch {
            return m;
          }
        });
        body = Buffer.from(rewrittenCss, 'utf8');
      }

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': isGetOrHead ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache, no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Expose-Headers': '*',
        'Timing-Allow-Origin': '*',
        'X-Powered-By': '180workspace-Traffic-Director'
      };

      if (response.headers.get('content-range')) {
        headers['Content-Range'] = response.headers.get('content-range')!;
      }

      // Cache if within per-asset (2MB) & total byte budget (64MB) and is GET/HEAD
      if (isGetOrHead && body.length <= this.MAX_SINGLE_CACHED_ASSET_BYTES) {
        const existing = this.assetCache.get(cacheKey);
        if (existing) {
          this.assetCacheBytes = Math.max(0, this.assetCacheBytes - existing.body.length);
          this.assetCache.delete(cacheKey);
        }
        while (
          (this.assetCache.size >= this.MAX_ASSET_CACHE_ENTRIES ||
            this.assetCacheBytes + body.length > this.MAX_ASSET_CACHE_BYTES) &&
          this.assetCache.size > 0
        ) {
          const firstKey = this.assetCache.keys().next().value;
          if (!firstKey) break;
          const evicted = this.assetCache.get(firstKey);
          if (evicted) this.assetCacheBytes = Math.max(0, this.assetCacheBytes - evicted.body.length);
          this.assetCache.delete(firstKey);
        }

        this.assetCache.set(cacheKey, {
          body,
          statusCode: response.status,
          contentType,
          headers,
          expiresAt: now + this.ASSET_CACHE_TTL_MS
        });
        this.assetCacheBytes += body.length;
      }

      const latencyMs = Math.round(performance.now() - startTime);

      return {
        statusCode: response.status,
        headers,
        body,
        contentType,
        setCookies,
        isCached: false,
        latencyMs
      };
    } catch (err: any) {
      clearTimeout(timeoutId);
      throw new Error(`Failed to fetch proxied asset: ${err.message}`);
    }
  }

  /**
   * Fetches target URL and injects <base href> so all assets (CSS, JS, images) load seamlessly
   */
  static async fetchAndMirror(
    targetUrl: string,
    options: {
      bypassCache?: boolean;
      timeoutMs?: number;
      customHeaders?: Record<string, string>;
    } = {}
  ): Promise<ProxyResponse> {
    const startTime = performance.now();
    const cleanUrl = targetUrl.trim();

    if (!this.isSafeUrl(cleanUrl)) {
      throw new Error(`Invalid or blocked destination URL: ${cleanUrl}`);
    }

    const now = Date.now();
    const cacheKey = cleanUrl;

    // Check memory cache
    if (!options.bypassCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        if (cached.expiresAt > now) {
          this.cache.delete(cacheKey);
          this.cache.set(cacheKey, cached);
          const latencyMs = Math.round(performance.now() - startTime);
          return {
            statusCode: cached.statusCode,
            headers: cached.headers,
            html: cached.html,
            isCached: true,
            latencyMs
          };
        }
        this.htmlCacheBytes = Math.max(0, this.htmlCacheBytes - Buffer.byteLength(cached.html, 'utf8'));
        this.cache.delete(cacheKey);
      }
    }

    const { statusCode, html, contentType } = await this.fetchAndStreamHtml(cleanUrl, {
      customHeaders: options.customHeaders,
      timeoutMs: options.timeoutMs
    });

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=180, stale-while-revalidate=86400',
      'X-Powered-By': '180workspace-Traffic-Director',
      'Access-Control-Allow-Origin': '*'
    };

    // Store in byte-bounded LRU cache
    const htmlByteLen = Buffer.byteLength(html, 'utf8');
    if (htmlByteLen <= this.MAX_SINGLE_HTML_CACHE_BYTES) {
      const existing = this.cache.get(cacheKey);
      if (existing) {
        this.htmlCacheBytes = Math.max(0, this.htmlCacheBytes - Buffer.byteLength(existing.html, 'utf8'));
        this.cache.delete(cacheKey);
      }
      while (
        (this.cache.size >= this.MAX_CACHE_ENTRIES ||
          this.htmlCacheBytes + htmlByteLen > this.MAX_HTML_CACHE_BYTES) &&
        this.cache.size > 0
      ) {
        const firstKey = this.cache.keys().next().value;
        if (!firstKey) break;
        const evicted = this.cache.get(firstKey);
        if (evicted) {
          this.htmlCacheBytes = Math.max(0, this.htmlCacheBytes - Buffer.byteLength(evicted.html, 'utf8'));
        }
        this.cache.delete(firstKey);
      }

      this.cache.set(cacheKey, {
        html,
        statusCode,
        headers,
        expiresAt: now + this.CACHE_TTL_MS
      });
      this.htmlCacheBytes += htmlByteLen;
    }

    const latencyMs = Math.round(performance.now() - startTime);

    return {
      statusCode,
      headers,
      html,
      isCached: false,
      latencyMs
    };
  }

  /**
   * Clears in-memory proxy cache for a specific URL or all entries
   */
  static clearCache(targetUrl?: string) {
    if (targetUrl) {
      const k = targetUrl.trim();
      const existingHtml = this.cache.get(k);
      if (existingHtml) {
        this.htmlCacheBytes = Math.max(0, this.htmlCacheBytes - Buffer.byteLength(existingHtml.html, 'utf8'));
      }
      this.cache.delete(k);
      const existing = this.assetCache.get(k);
      if (existing) this.assetCacheBytes = Math.max(0, this.assetCacheBytes - existing.body.length);
      this.assetCache.delete(k);
    } else {
      this.cache.clear();
      this.htmlCacheBytes = 0;
      this.assetCache.clear();
      this.assetCacheBytes = 0;
    }
  }
}
