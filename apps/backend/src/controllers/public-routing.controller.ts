import type { Request, Response } from 'express';
import crypto from 'crypto';
import { getJwtSecret } from '../config/secrets';
import {
  SignalExtractor,
  DecisionEngine,
  TrafficLinksService,
  TrafficAnalyticsService,
  ClientShieldGenerator,
  ReverseProxyService,
  TrafficDirectorBillingService,
  CapiDispatcherService
} from '@workspace/traffic-director';

interface StickyRoutePayload {
  linkId: string;
  destinationUrl: string;
  actionType: string;
  isFallback: boolean;
  exp: number;
}

export class PublicRoutingController {
  private static getCookieValue(cookieHeader: string | undefined, name: string): string | null {
    if (!cookieHeader) return null;
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx).trim() === name) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
    return null;
  }

  private static signStickyRoute(payload: StickyRoutePayload): string {
    const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getJwtSecret()).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  private static verifyStickyRoute(cookieHeader: string | undefined, expectedLinkId: string): StickyRoutePayload | null {
    try {
      const raw = this.getCookieValue(cookieHeader, '__td_route');
      if (!raw || !raw.includes('.')) return null;
      const [data, sig] = raw.split('.');
      if (!data || !sig) return null;
      const expectedSig = crypto.createHmac('sha256', getJwtSecret()).update(data).digest('base64url');
      if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
        return null;
      }
      const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as StickyRoutePayload;
      if (!parsed || parsed.linkId !== expectedLinkId || !parsed.exp || Date.now() > parsed.exp) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  private static appendSetCookies(res: Response, cookies: string[]) {
    if (!cookies || cookies.length === 0) return;
    const existing = res.getHeader('Set-Cookie');
    const merged: string[] = Array.isArray(existing)
      ? existing.map(String)
      : existing
        ? [String(existing)]
        : [];
    res.setHeader('Set-Cookie', [...merged, ...cookies]);
  }
  static async handleRedirect(req: Request, res: Response) {
    try {
      const rawSlug = req.params.slug || (req.params as any)['0'] || '';
      let slug = rawSlug;
      let pathFromParams = '';
      if (slug.includes('/')) {
        const parts = slug.split('/');
        slug = parts[0];
        pathFromParams = parts.slice(1).join('/');
      } else if ((req.params as any)['0']) {
        pathFromParams = (req.params as any)['0'];
      }

      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      let link = null;
      if (slug && slug !== '_domain') {
        link = await TrafficLinksService.getLinkBySlug(slug);
      }
      
      if (!link && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }

      if (!link) {
        return res.status(404).send('Smart Link Not Found');
      }

      // If link is configured for client-side shield, render the shield probe page
      if (link.shieldMode === 'client_shield') {
        return PublicRoutingController.handleShieldRoute(req, res, link);
      }

      // 2. Extract Signals from Client Request
      const signals = SignalExtractor.extractFromRequest(req);

      // Verify active subscription / 7-day free trial status
      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      // 3. Evaluate Rule Matrix (or honor signed sticky route on subpaths/API calls from an already-evaluated session)
      const subpath = req.query.subpath
        ? String(req.query.subpath).replace(/^\/+/, '')
        : (pathFromParams ? String(pathFromParams).replace(/^\/+/, '') : '');
      const sticky = subpath ? this.verifyStickyRoute(req.headers.cookie, link.id) : null;

      const result = sticky
        ? {
            destinationUrl: sticky.destinationUrl,
            actionType: sticky.actionType,
            isFallback: sticky.isFallback,
            matchedRuleId: null,
            matchedRuleName: 'Sticky Session',
            datacenterBlocked: false,
            evaluationLatencyMs: 0,
          }
        : DecisionEngine.evaluate(
            {
              id: link.id,
              fallbackUrl: link.fallbackUrl,
              isActive: effectiveIsActive,
              warmupUntil: link.warmupUntil,
              rampUpEnabled: link.rampUpEnabled,
              rampUpDurationHours: link.rampUpDurationHours,
              datacenterBlocked: link.datacenterBlocked,
              blockSpyServices: (link as any).blockSpyServices,
              blockVpn: (link as any).blockVpn,
              safePageProxyMode: (link as any).safePageProxyMode,
              reviewMode: Boolean((link as any).reviewMode),
              safePageHtml: (link as any).safePageHtml,
              threatFeeds: link.threatFeeds,
              customThreatList: link.customThreatList,
              createdAt: (link as any).createdAt,
              rules: link.rules
            },
            signals
          );

      // 4. Asynchronous Non-Blocking Log Ingestion (only on primary page loads, not static sub-assets)
      if (!sticky) {
        setImmediate(async () => {
          try {
            await TrafficAnalyticsService.recordTrafficLog(link.id, result as any, signals, link.userId || undefined);
          } catch (err) {
            console.error('[PublicRoutingController] Async log error:', err);
          }
        });
      }

      // 5. Compute destination URL and handle subpaths for assets or deep routes
      let finalDestination = result.destinationUrl;
      
      if (subpath) {
        try {
          const parsedDest = new URL(finalDestination);
          const isNonGet = !['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase());
          const cleanSubpathNoQuery = subpath.split('?')[0];
          const isStaticAsset = /\.(png|jpe?g|svg|webp|avif|ico|gif|mp4|webm|ogv|mov|mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|mid|midi|woff2?|ttf|eot|otf|css|js|mjs|map|json|webmanifest|txt|xml|pdf)$/i.test(cleanSubpathNoQuery);
          const isApiSubpath = cleanSubpathNoQuery.startsWith('api/') || cleanSubpathNoQuery === 'api';

          if (isStaticAsset || isNonGet || isApiSubpath) {
            // Direct static asset, media, or backend API streaming proxy (e.g. /api/create-order, /logo.png, /audio.mp3)
            const extraQ = req.url.includes('?') ? req.url.split('?')[1] : '';
            const assetUrlObj = new URL(subpath, parsedDest.href);
            if (extraQ && !assetUrlObj.search) {
              assetUrlObj.search = extraQ;
            }
            const method = (req.method || 'GET').toUpperCase();
            if (method === 'OPTIONS') {
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
              res.setHeader('Access-Control-Allow-Headers', '*');
              return res.status(204).end();
            }

            let body: any = undefined;
            if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
              if ((req as any).rawBody && Buffer.isBuffer((req as any).rawBody) && (req as any).rawBody.length > 0) {
                body = (req as any).rawBody;
              } else if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
                body = JSON.stringify(req.body);
              } else if (typeof req.body === 'string') {
                body = req.body;
              }
            }

            const customHeaders: Record<string, string> = {
              'user-agent': req.get('user-agent') || '',
              'accept-language': req.get('accept-language') || '',
              'accept': req.get('accept') || '*/*',
              'range': req.get('range') || '',
              'cookie': req.get('cookie') || ''
            };
            if (req.get('content-type')) customHeaders['content-type'] = req.get('content-type')!;
            if (req.get('authorization')) customHeaders['authorization'] = req.get('authorization')!;

            const assetResult = await ReverseProxyService.fetchAndStreamAsset(assetUrlObj.toString(), {
              method,
              body,
              bypassCache: method !== 'GET' && method !== 'HEAD' || isApiSubpath,
              customHeaders
            });

            res.removeHeader('Cross-Origin-Opener-Policy');
            res.removeHeader('Cross-Origin-Resource-Policy');
            res.removeHeader('Content-Security-Policy');
            res.removeHeader('X-Frame-Options');

            if (assetResult.setCookies && assetResult.setCookies.length > 0) {
              this.appendSetCookies(res, assetResult.setCookies);
            }

            res.setHeader('Content-Type', assetResult.contentType);
            res.setHeader('Accept-Ranges', 'bytes');
            if (assetResult.headers['Content-Range']) {
              res.setHeader('Content-Range', assetResult.headers['Content-Range']);
            }
            res.setHeader('Cache-Control', (method === 'GET' && !isApiSubpath) ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache, no-store');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
            res.setHeader('Access-Control-Allow-Headers', '*');
            res.setHeader('Timing-Allow-Origin', '*');
            return res.status(assetResult.statusCode || 200).send(assetResult.body);
          } else {
            // Append page subpath to destination
            finalDestination = new URL(subpath, parsedDest.href).toString();
          }
        } catch (e) {}
      }

      // Preserve non-subpath query params from original request
      const urlObj = new URL(req.url, 'http://localhost');
      urlObj.searchParams.delete('subpath');
      urlObj.searchParams.delete('domain');
      const extraQuery = urlObj.searchParams.toString();
      if (extraQuery) {
        const separator = finalDestination.includes('?') ? '&' : '?';
        finalDestination = `${finalDestination}${separator}${extraQuery}`;
      }

      // 5b. Built-in Static Safe Page Hosting (HTTP 200 OK direct HTML response on fallback)
      const effectiveSafeSourceMode = (link as any).safePageSourceMode || ((link as any).safePageHtml ? 'hosted_html' : 'url');
      if (result.isFallback && !subpath && (link as any).safePageHtml && effectiveSafeSourceMode === 'hosted_html') {
        res.removeHeader('Cross-Origin-Opener-Policy');
        res.removeHeader('Cross-Origin-Resource-Policy');
        res.removeHeader('Content-Security-Policy');
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.status(200).send((link as any).safePageHtml);
      }

      // 6. Action Execution: Reverse Proxy (HTTP 200 OK) vs JavaScript Replace vs Standard 302 Redirect
      const normAction = (result.actionType || '').toLowerCase().trim();
      const shouldProxyInPlace = normAction === 'proxy_safe_page' || normAction === 'proxy_target_offer' || normAction === 'rewrite' || normAction.includes('proxy');

      if (shouldProxyInPlace) {
        try {
          const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
          const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
          const isHttpsReq = rawProto !== 'http';
          const requestOrigin = rawHost ? `${isHttpsReq ? 'https' : 'http'}://${rawHost}` : undefined;

          const streamResult = await ReverseProxyService.fetchAndStreamHtml(finalDestination, {
            requestOrigin,
            customHeaders: {
              'user-agent': req.get('user-agent') || '',
              'accept-language': req.get('accept-language') || '',
              'cookie': req.get('cookie') || ''
            }
          });

          res.removeHeader('Cross-Origin-Opener-Policy');
          res.removeHeader('Cross-Origin-Resource-Policy');
          res.removeHeader('Content-Security-Policy');
          res.removeHeader('X-Frame-Options');

          // Issue signed sticky route cookie on root navigation so subsequent /api/* and subpath fetches stay consistent
          if (!subpath) {
            const stickyToken = this.signStickyRoute({
              linkId: link.id,
              destinationUrl: result.destinationUrl,
              actionType: result.actionType,
              isFallback: result.isFallback,
              exp: Date.now() + 30 * 60 * 1000,
            });
            this.appendSetCookies(res, [
              `__td_route=${encodeURIComponent(stickyToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800${isHttpsReq ? '; Secure' : ''}`
            ]);
          }
          if (streamResult.setCookies && streamResult.setCookies.length > 0) {
            this.appendSetCookies(res, streamResult.setCookies);
          }

          res.setHeader('Content-Type', streamResult.contentType);
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
          return res.status(streamResult.statusCode || 200).send(streamResult.html);
        } catch (proxyErr: any) {
          console.warn('[PublicRoutingController] Reverse proxy direct stream failed, serving seamless container fallback:', proxyErr.message);
          try {
            const containerHtml = ReverseProxyService.renderSeamlessContainer(finalDestination);
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            return res.status(200).send(containerHtml);
          } catch (contErr: any) {
            console.warn('[PublicRoutingController] Container fallback failed, falling back to 302 redirect:', contErr.message);
          }
        }
      }

      if (normAction === 'js_replace') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        const safeUrl = JSON.stringify(finalDestination);
        return res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><script>try{window.location.replace(${safeUrl});}catch(e){window.location.href=${safeUrl};}</script></head><body></body></html>`);
      }

      // Default Standard Redirect (302 / 301 / 307)
      const statusCode = normAction === 'redirect_301' 
        ? 301 
        : (normAction === 'redirect_307' ? 307 : 302);

      // Strip COOP / CSP / X-Frame-Options headers from Helmet that can break cross-origin redirection
      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('X-Frame-Options');

      // Add no-cache headers so dynamic routing is re-evaluated on each request
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Location', finalDestination);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');

      const safeUrl = JSON.stringify(finalDestination);
      return res.status(statusCode).send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0;url=${finalDestination}">
  <title>Redirecting...</title>
  <script>
    try { window.location.replace(${safeUrl}); } catch(e) { window.location.href = ${safeUrl}; }
  </script>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fafafa;color:#333;">
  <div style="text-align:center;">
    <p style="font-size:14px;margin-bottom:8px;">Redirecting...</p>
    <a href="${finalDestination}" style="font-size:12px;color:#6366f1;text-decoration:none;">Click here if you are not redirected automatically</a>
  </div>
  <script>
    setTimeout(function() {
      try { window.location.replace(${safeUrl}); } catch(e) { window.location.href = ${safeUrl}; }
    }, 100);
  </script>
</body>
</html>`);
    } catch (error: any) {
      console.error('[PublicRoutingController.handleRedirect]', error);
      return res.status(500).send('Routing Error');
    }
  }

  static async handleShieldRoute(req: Request, res: Response, existingLink?: any) {
    try {
      const rawSlug = req.params.slug || (req.params as any)['0'] || '';
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      let link = existingLink || null;
      if (!link && rawSlug && rawSlug !== '_domain') {
        link = await TrafficLinksService.getLinkBySlug(rawSlug);
      }
      if (!link && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).send('Smart Link Not Found');
      }

      const signals = SignalExtractor.extractFromRequest(req);

      // Verify active subscription / 7-day free trial status
      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      const result = DecisionEngine.evaluate(
        {
          id: link.id,
          fallbackUrl: link.fallbackUrl,
          isActive: effectiveIsActive,
          warmupUntil: link.warmupUntil,
          rampUpEnabled: link.rampUpEnabled,
          rampUpDurationHours: link.rampUpDurationHours,
          datacenterBlocked: link.datacenterBlocked,
          blockSpyServices: (link as any).blockSpyServices,
          blockVpn: (link as any).blockVpn,
          safePageProxyMode: (link as any).safePageProxyMode,
          reviewMode: Boolean((link as any).reviewMode),
          safePageHtml: (link as any).safePageHtml,
          threatFeeds: link.threatFeeds,
          customThreatList: link.customThreatList,
          createdAt: (link as any).createdAt,
          rules: link.rules
        },
        signals
      );

      // Async log
      setImmediate(async () => {
        try {
          await TrafficAnalyticsService.recordTrafficLog(link.id, result, signals);
        } catch (err) {
          console.error('[PublicRoutingController.shield] Async log error:', err);
        }
      });

      let finalDestination = result.destinationUrl;
      const originalQuery = req.url.includes('?') ? req.url.split('?')[1] : '';
      if (originalQuery) {
        const separator = finalDestination.includes('?') ? '&' : '?';
        finalDestination = `${finalDestination}${separator}${originalQuery}`;
      }

      const html = ClientShieldGenerator.generateShieldHtml({
        slug: link.slug,
        linkName: link.name,
        targetUrl: finalDestination,
        fallbackUrl: link.fallbackUrl,
        datacenterBlocked: link.datacenterBlocked
      });

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.send(html);
    } catch (error: any) {
      console.error('[PublicRoutingController.handleShieldRoute]', error);
      return res.status(500).send('Shield Error');
    }
  }

  // In-memory cache to prevent re-obfuscating scripts on high volume requests
  private static dynamicTagCache = new Map<string, { scriptJs: string; expiresAt: number }>();

  public static clearTagCache(slug?: string) {
    if (slug) {
      for (const key of this.dynamicTagCache.keys()) {
        if (key.startsWith(`${slug}:`) || key.startsWith(`tag:${slug}:`) || key.startsWith(`pixel:${slug}:`)) {
          this.dynamicTagCache.delete(key);
        }
      }
    } else {
      this.dynamicTagCache.clear();
    }
  }

  private static resolvePublicApiBaseUrl(req: Request): string {
    const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
    const host = forwardedHost || req.get('host');
    const isLocal = host?.includes('localhost') || host?.includes('127.0.0.1');
    const protocol = isLocal ? (req.protocol || 'http') : 'https';
    return host
      ? `${protocol}://${host}`
      : (process.env.PUBLIC_EDGE_URL || 'https://api.180trafficdirector.pro').replace(/\/+$/, '');
  }

  private static sendJsResponse(res: Response, scriptJs: string) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(scriptJs);
  }

  /**
   * Cloaking Gatekeeper Tag (/tag/:slug.js)
   * Always serves the anti-flicker client shield script regardless of pixel configuration.
   */
  static async handleDynamicTag(req: Request, res: Response) {
    try {
      const { slug } = req.params;
      const cleanSlug = (slug || '').replace(/\.js$/, '');
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      let link = null;
      if (cleanSlug && cleanSlug !== '_domain') {
        link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      }
      if (!link && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).type('application/javascript').send('// Smart Link Not Found');
      }

      const apiBaseUrl = PublicRoutingController.resolvePublicApiBaseUrl(req);
      if (!apiBaseUrl) {
        return res.status(500).type('application/javascript').send('// Edge host is not configured');
      }
      
      const targetUrl = link.rules?.[0]?.destinationUrl || link.fallbackUrl;
      const cacheKey = `tag:${cleanSlug}:${targetUrl}:${apiBaseUrl}`;
      const now = Date.now();
      
      // Cache for 15 minutes to avoid expensive JS generation on every edge hit
      const cached = PublicRoutingController.dynamicTagCache.get(cacheKey);
      let scriptJs = '';
      
      if (cached && cached.expiresAt > now) {
        scriptJs = cached.scriptJs;
      } else {
        scriptJs = ClientShieldGenerator.generateSelfHostedPixelJs({
          slug: link.slug,
          apiBaseUrl,
          targetUrl,
          fallbackUrl: link.fallbackUrl
        });
        
        PublicRoutingController.dynamicTagCache.set(cacheKey, {
          scriptJs,
          expiresAt: now + 15 * 60 * 1000 
        });
      }

      return PublicRoutingController.sendJsResponse(res, scriptJs);
    } catch (error: any) {
      console.error('[PublicRoutingController.handleDynamicTag]', error);
      return res.status(500).type('application/javascript').send('// Dynamic Tag Error');
    }
  }

  /**
   * Async Universal Conversion Pixel & CAPI Script (/pixel/:slug.js)
   * Dedicated conversion script to embed on Offer, Checkout, and Thank-You pages.
   */
  static async handlePixelScript(req: Request, res: Response) {
    try {
      const { slug } = req.params;
      const cleanSlug = (slug || '').replace(/\.js$/, '');
      if (!cleanSlug || cleanSlug === 'event') {
        return res.status(404).type('application/javascript').send('// Smart Link Slug Required');
      }

      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);
      let link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      if (!link && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).type('application/javascript').send('// Smart Link Not Found');
      }

      const apiBaseUrl = PublicRoutingController.resolvePublicApiBaseUrl(req);
      if (!apiBaseUrl) {
        return res.status(500).type('application/javascript').send('// Edge host is not configured');
      }

      const cacheKey = `pixel:${cleanSlug}:${apiBaseUrl}`;
      const now = Date.now();
      const cached = PublicRoutingController.dynamicTagCache.get(cacheKey);
      let scriptJs = '';

      if (cached && cached.expiresAt > now) {
        scriptJs = cached.scriptJs;
      } else {
        const pixelCfg = (link as any).pixelConfig;
        scriptJs = ClientShieldGenerator.generateUniversalPixelTag({
          slug: link.slug,
          apiBaseUrl,
          activePlatform: pixelCfg?.activePlatform || 'both',
          masterPixelId: pixelCfg?.masterPixelId || null,
          backupPixelIds: pixelCfg?.backupPixelIds || [],
          enableCapi: pixelCfg?.enableCapi ?? true,
          enableLdu: pixelCfg?.enableLdu ?? false,
          googleConversionId: pixelCfg?.googleConversionId || null,
          googleConversionLabels: pixelCfg?.googleConversionLabels || {},
          enableGoogleEnhancedConversions: pixelCfg?.enableGoogleEnhancedConversions ?? true,
          enableGoogleConsentMode: pixelCfg?.enableGoogleConsentMode ?? true,
          googleDefaultConsent: pixelCfg?.googleDefaultConsent || 'granted',
          fireOnBots: pixelCfg?.fireOnBots ?? false,
          trackPageViews: pixelCfg?.trackPageViews ?? true,
          trackOutbound: pixelCfg?.trackOutbound ?? true,
          events: pixelCfg?.events || []
        });

        PublicRoutingController.dynamicTagCache.set(cacheKey, {
          scriptJs,
          expiresAt: now + 15 * 60 * 1000
        });
      }

      return PublicRoutingController.sendJsResponse(res, scriptJs);
    } catch (error: any) {
      console.error('[PublicRoutingController.handlePixelScript]', error);
      return res.status(500).type('application/javascript').send('// Pixel Script Error');
    }
  }

  static async handlePixelEvent(req: Request, res: Response) {
    try {
      const clientIp = (req.headers['cf-connecting-ip'] as string) ||
                       (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
                       req.socket?.remoteAddress || '';
      const userAgent = req.headers['user-agent'] || '';
      let body: any = req.body;
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body);
        } catch {
          return res.status(400).json({ success: false, error: 'Pixel event body must contain valid JSON' });
        }
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({ success: false, error: 'Pixel event body must be a JSON object' });
      }

      const rawUserData = body.userData && typeof body.userData === 'object' && !Array.isArray(body.userData)
        ? { ...body.userData }
        : {};
      if (!rawUserData.country && req.headers['cf-ipcountry']) {
        rawUserData.country = String(req.headers['cf-ipcountry']);
      }
      if (!rawUserData.city && req.headers['cf-ipcity']) {
        rawUserData.city = String(req.headers['cf-ipcity']);
      }
      if (!rawUserData.state && req.headers['cf-region']) {
        rawUserData.state = String(req.headers['cf-region']);
      }
      if (!rawUserData.postalCode && req.headers['cf-postal-code']) {
        rawUserData.postalCode = String(req.headers['cf-postal-code']);
      }

      const slug = String(body.slug || (req.params as any).slug || '').replace(/\.js$/, '').trim();
      const eventName = body.eventName || 'PageView';
      const eventId = body.eventId || `evt_${Date.now()}`;
      const eventSourceUrl = body.eventSourceUrl || req.headers.referer || '';

      if (slug && (body.recordAnalytics === true || eventName === 'PageView')) {
        setImmediate(() => {
          PublicRoutingController.recordPixelWebsiteVisit(req, slug, body, clientIp, userAgent).catch((err) => {
            console.error('[PublicRoutingController.recordPixelWebsiteVisit]', err);
          });
        });
      }

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (body.analyticsOnly === true) {
        return res.json({
          success: true,
          eventId,
          capiFired: false,
          analyticsRecorded: true,
          isBotFiltered: Boolean(body.isBot)
        });
      }

      const result = await CapiDispatcherService.ingestAndDispatch({
        slug,
        eventName,
        eventId,
        eventSourceUrl,
        customData: body.customData || {},
        userData: rawUserData,
        clientIp,
        userAgent,
        isBot: Boolean(body.isBot),
        optOut: typeof body.optOut === 'boolean' ? body.optOut : undefined,
        originalEventData: body.originalEventData && typeof body.originalEventData === 'object'
          ? body.originalEventData
          : undefined
      });

      return res.json(result);
    } catch (err: any) {
      console.error('[PublicRoutingController.handlePixelEvent]', err);
      return res.status(500).json({ success: false, error: err.message || 'Internal error' });
    }
  }

  private static mergeClientSignals(req: Request, clientBody: any) {
    const syntheticReq = {
      ...req,
      headers: req.headers,
      query: req.query,
      ip: req.ip,
      socket: req.socket,
      body: clientBody || {}
    };
    const serverSignals = SignalExtractor.extractFromRequest(syntheticReq);

    const effectiveUserAgent = clientBody.userAgent || serverSignals.userAgent;
    const effectiveIp = clientBody.clientIp || serverSignals.ipAddress;
    const effectiveTouchPoints = typeof clientBody.touchPoints === 'number' ? clientBody.touchPoints : serverSignals.touchPoints;
    const effectiveGpuRenderer = clientBody.gpuRenderer || serverSignals.gpuRenderer;

    const clientTz = clientBody.clientTimezone;
    let hasTimezoneDelta = serverSignals.hasTimezoneDelta;
    let isVpn = serverSignals.isVpn;
    let vpnReason = serverSignals.vpnReason;

    if (clientTz && serverSignals.timezone) {
      const normalizeTz = (t: string) => t.toLowerCase().replace(/_/g, '/').split('/')[0];
      const sRegion = normalizeTz(serverSignals.timezone);
      const cRegion = normalizeTz(clientTz);
      if (sRegion !== cRegion) {
        hasTimezoneDelta = true;
        isVpn = true;
        vpnReason = `Timezone mismatch (IP: ${serverSignals.timezone} vs Client: ${clientTz})`;
      }
    }

    const hasEmulatedGpu = Boolean(
      effectiveGpuRenderer &&
      /swiftshader|llvmpipe|software rasterizer|virtualbox|vmware/i.test(String(effectiveGpuRenderer))
    );
    const isClientHeadless = Boolean(clientBody.isWebdriver || hasEmulatedGpu);

    const mergedSignals = {
      ...serverSignals,
      ipAddress: effectiveIp,
      userAgent: effectiveUserAgent,
      referrer: clientBody.referrer || serverSignals.referrer,
      touchPoints: effectiveTouchPoints,
      gpuRenderer: effectiveGpuRenderer,
      isWebdriver: Boolean(serverSignals.isWebdriver || clientBody.isWebdriver),
      screenWidth: typeof clientBody.screenWidth === 'number' ? clientBody.screenWidth : serverSignals.screenWidth,
      screenHeight: typeof clientBody.screenHeight === 'number' ? clientBody.screenHeight : serverSignals.screenHeight,
      integrationMethod: (typeof clientBody.integrationMethod === 'string' && clientBody.integrationMethod.trim()) || serverSignals.integrationMethod,
      clientTimezone: clientTz || serverSignals.clientTimezone,
      hasTimezoneDelta,
      isVpn,
      vpnReason,
      isEmulated: Boolean(serverSignals.isEmulated || isClientHeadless),
      isBot: Boolean(serverSignals.isBot || isClientHeadless),
      botName: serverSignals.botName || (clientBody.isWebdriver ? 'HeadlessWebDriver' : (hasEmulatedGpu ? 'EmulatedGPU' : undefined))
    };

    if (clientBody.userAgent) {
      const { deviceType, os, browser } = SignalExtractor.parseClientCharacteristics(effectiveUserAgent);
      mergedSignals.deviceType = deviceType;
      mergedSignals.os = os;
      mergedSignals.browser = browser;

      for (const bot of [
        { name: 'Googlebot', regex: /googlebot/i },
        { name: 'Bingbot', regex: /bingbot/i },
        { name: 'FacebookExternalHit', regex: /facebookexternalhit/i },
        { name: 'Twitterbot', regex: /twitterbot/i },
        { name: 'LinkedInBot', regex: /linkedinbot/i },
        { name: 'PythonRequests', regex: /python-requests/i },
        { name: 'cURL', regex: /curl\//i },
        { name: 'HeadlessChrome', regex: /headlesschrome/i }
      ]) {
        if (bot.regex.test(effectiveUserAgent)) {
          mergedSignals.isBot = true;
          mergedSignals.botName = bot.name;
          break;
        }
      }
    }

    return mergedSignals;
  }

  private static async recordPixelWebsiteVisit(
    req: Request,
    cleanSlug: string,
    body: any,
    clientIp: string,
    userAgent: string
  ) {
    const link = await TrafficLinksService.getLinkBySlug(cleanSlug);
    if (!link) return;

    const telemetry = body.telemetry && typeof body.telemetry === 'object' ? body.telemetry : {};
    const mergedSignals = PublicRoutingController.mergeClientSignals(req, {
      url: telemetry.url || body.eventSourceUrl || req.headers.referer || '',
      referrer: telemetry.referrer || req.headers.referer || '',
      userAgent: telemetry.userAgent || userAgent,
      clientIp,
      clientTimezone: telemetry.clientTimezone,
      screenWidth: telemetry.screenWidth,
      screenHeight: telemetry.screenHeight,
      touchPoints: telemetry.touchPoints,
      gpuRenderer: telemetry.gpuRenderer,
      isWebdriver: telemetry.isWebdriver,
      integrationMethod: telemetry.integrationMethod || 'universal_pixel'
    });

    if (body.isBot) {
      mergedSignals.isBot = true;
    }

    const hasRules = Array.isArray(link.rules) && link.rules.length > 0;
    const result = hasRules
      ? DecisionEngine.evaluate(
          {
            id: link.id,
            fallbackUrl: link.fallbackUrl,
            isActive: link.isActive,
            warmupUntil: link.warmupUntil,
            rampUpEnabled: link.rampUpEnabled,
            rampUpDurationHours: link.rampUpDurationHours,
            datacenterBlocked: link.datacenterBlocked,
            blockSpyServices: (link as any).blockSpyServices,
            blockVpn: (link as any).blockVpn,
            safePageProxyMode: (link as any).safePageProxyMode,
            reviewMode: Boolean((link as any).reviewMode),
            safePageHtml: (link as any).safePageHtml,
            threatFeeds: link.threatFeeds,
            customThreatList: link.customThreatList,
            createdAt: (link as any).createdAt,
            rules: link.rules
          },
          mergedSignals
        )
      : (() => {
          const isThreatOrBot = Boolean(
            mergedSignals.isBot ||
            mergedSignals.isEmulated ||
            mergedSignals.isSpyService ||
            mergedSignals.isVpn ||
            mergedSignals.isTor ||
            (link.datacenterBlocked && mergedSignals.networkType === 'datacenter')
          );
          return {
            matchedRuleId: null,
            matchedRuleName: isThreatOrBot ? 'Bot / Threat Shield Filtered' : 'Direct Website Visit (Universal Pixel)',
            destinationUrl: body.eventSourceUrl || link.fallbackUrl || '',
            actionType: 'direct_pixel' as any,
            isFallback: isThreatOrBot,
            threatBlocked: isThreatOrBot,
            datacenterBlocked: Boolean(link.datacenterBlocked && mergedSignals.networkType === 'datacenter'),
            evaluationLatencyMs: 1,
            signals: mergedSignals
          };
        })();

    await TrafficAnalyticsService.recordTrafficLog(link.id, result as any, mergedSignals, link.userId || undefined);
  }

  static async handleEdgeEvaluate(req: Request, res: Response) {
    try {
      const { slug } = req.params;
      const cleanSlug = (slug || '').replace(/\.js$/, '');
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      let link = null;
      if (cleanSlug && cleanSlug !== '_domain') {
        link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      }
      if (!link && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).json({ success: false, error: 'Smart Link Not Found' });
      }

      const mergedSignals = PublicRoutingController.mergeClientSignals(req, req.body || {});

      const result = DecisionEngine.evaluate(
        {
          id: link.id,
          fallbackUrl: link.fallbackUrl,
          isActive: link.isActive,
          warmupUntil: link.warmupUntil,
          rampUpEnabled: link.rampUpEnabled,
          rampUpDurationHours: link.rampUpDurationHours,
          datacenterBlocked: link.datacenterBlocked,
          blockSpyServices: (link as any).blockSpyServices,
          blockVpn: (link as any).blockVpn,
          safePageProxyMode: (link as any).safePageProxyMode,
          reviewMode: Boolean((link as any).reviewMode),
          safePageHtml: (link as any).safePageHtml,
          threatFeeds: link.threatFeeds,
          customThreatList: link.customThreatList,
          createdAt: (link as any).createdAt,
          rules: link.rules
        },
        mergedSignals
      );

      // Asynchronous traffic logging
      setImmediate(async () => {
        try {
          await TrafficAnalyticsService.recordTrafficLog(link.id, result, mergedSignals, link.userId || undefined);
        } catch (err) {
          console.error('[PublicRoutingController.handleEdgeEvaluate] Log error:', err);
        }
      });

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'api.180trafficdirector.pro';
      const safePageSourceMode = ((link as any).safePageSourceMode as 'url' | 'local_file' | 'hosted_html') || ((link as any).safePageHtml ? 'hosted_html' : 'url');
      const safePageLocalPath = (link as any).safePageLocalPath || null;
      const safePageHostedUrl = (result.isFallback && (link as any).safePageHtml && safePageSourceMode === 'hosted_html')
        ? `${proto}://${host}/r/_proxy/safe/${encodeURIComponent(link.slug)}`
        : null;

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return res.json({
        success: true,
        route: result.isFallback ? 'fallback' : 'target',
        destinationUrl: result.destinationUrl,
        safePageSourceMode,
        safePageLocalPath,
        safePageHostedUrl,
        actionType: safePageHostedUrl ? 'proxy_safe_page' : result.actionType,
        matchedRule: result.matchedRuleName || null,
        isBot: Boolean(mergedSignals.isBot || result.datacenterBlocked || mergedSignals.isEmulated),
        latencyMs: result.evaluationLatencyMs
      });
    } catch (error: any) {
      console.error('[PublicRoutingController.handleEdgeEvaluate]', error);
      return res.status(500).json({ success: false, error: 'Evaluation Error' });
    }
  }

  static async handleProxyStream(req: Request, res: Response) {
    try {
      const targetUrl = String(req.query.url || '').trim();
      if (!targetUrl || !ReverseProxyService.isSafeUrl(targetUrl)) {
        return res.status(400).send('Invalid or blocked proxy destination URL');
      }

      const rawHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      const rawProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
      const requestOrigin = rawHost ? `${rawProto === 'http' ? 'http' : 'https'}://${rawHost}` : undefined;

      const streamResult = await ReverseProxyService.fetchAndStreamHtml(targetUrl, {
        requestOrigin,
        customHeaders: {
          'user-agent': req.get('user-agent') || '',
          'accept-language': req.get('accept-language') || '',
          'cookie': req.get('cookie') || ''
        }
      });

      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('X-Frame-Options');

      if (streamResult.setCookies && streamResult.setCookies.length > 0) {
        this.appendSetCookies(res, streamResult.setCookies);
      }

      res.setHeader('Content-Type', streamResult.contentType);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      return res.status(streamResult.statusCode || 200).send(streamResult.html);
    } catch (err: any) {
      console.error('[PublicRoutingController.handleProxyStream]', err);
      return res.status(500).send('Proxy Stream Error: ' + (err.message || 'Internal error'));
    }
  }

  static async handleProxyAsset(req: Request, res: Response) {
    try {
      if ((req.method || '').toUpperCase() === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
        res.setHeader('Access-Control-Allow-Headers', '*');
        return res.status(204).end();
      }
      const assetUrl = String(req.query.url || '').trim();
      if (!assetUrl || !ReverseProxyService.isSafeUrl(assetUrl)) {
        return res.status(400).send('Invalid or blocked asset URL');
      }

      const method = (req.method || 'GET').toUpperCase();
      let body: any = undefined;
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        if ((req as any).rawBody && Buffer.isBuffer((req as any).rawBody) && (req as any).rawBody.length > 0) {
          body = (req as any).rawBody;
        } else if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
          body = JSON.stringify(req.body);
        } else if (typeof req.body === 'string') {
          body = req.body;
        }
      }

      const customHeaders: Record<string, string> = {
        'user-agent': req.get('user-agent') || '',
        'accept-language': req.get('accept-language') || '',
        'accept': req.get('accept') || '*/*',
        'range': req.get('range') || '',
        'cookie': req.get('cookie') || ''
      };

      if (req.get('content-type')) {
        customHeaders['content-type'] = req.get('content-type')!;
      }
      if (req.get('authorization')) {
        customHeaders['authorization'] = req.get('authorization')!;
      }

      const assetResult = await ReverseProxyService.fetchAndStreamAsset(assetUrl, {
        method,
        body,
        bypassCache: method !== 'GET' && method !== 'HEAD',
        customHeaders
      });

      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('X-Frame-Options');

      if (assetResult.setCookies && assetResult.setCookies.length > 0) {
        this.appendSetCookies(res, assetResult.setCookies);
      }

      res.setHeader('Content-Type', assetResult.contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      if (assetResult.headers['Content-Range']) {
        res.setHeader('Content-Range', assetResult.headers['Content-Range']);
      }
      res.setHeader('Cache-Control', method === 'GET' ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache, no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD');
      res.setHeader('Access-Control-Allow-Headers', '*');
      res.setHeader('Timing-Allow-Origin', '*');
      return res.status(assetResult.statusCode || 200).send(assetResult.body);
    } catch (err: any) {
      console.error('[PublicRoutingController.handleProxyAsset]', err);
      return res.status(500).send('Proxy Asset Error: ' + (err.message || 'Internal error'));
    }
  }

  static async handleHostedSafePage(req: Request, res: Response) {
    try {
      const slug = String(req.params.slug || '');
      const link = await TrafficLinksService.getLinkBySlug(slug);
      if (!link || !(link as any).safePageHtml) {
        return res.status(404).send('Hosted Safe Page Not Found');
      }

      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('X-Frame-Options');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).send((link as any).safePageHtml);
    } catch (err: any) {
      console.error('[PublicRoutingController.handleHostedSafePage]', err);
      return res.status(500).send('Hosted Safe Page Error');
    }
  }

  static async handleMyIp(req: Request, res: Response) {
    try {
      const signals = SignalExtractor.extractFromRequest(req);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.json({
        success: true,
        ip: signals.ipAddress,
        country: signals.country || null,
        asn: signals.asn || null,
        asnOrg: signals.asnOrg || null,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || 'Failed to detect IP' });
    }
  }
}
