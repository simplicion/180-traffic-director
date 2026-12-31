import type { Request, Response } from 'express';
import crypto from 'crypto';
import { getJwtSecret } from '../config/secrets';
import {
  getCache,
  setCache,
  delCache,
  publishInvalidation,
  subscribeInvalidation,
} from '@workspace/backend-infra';
import {
  SignalExtractor,
  TrustedIpResolver,
  AttributionClassifier,
  DecisionEngine,
  ThreatIntelligenceService,
  TrafficLinksService,
  TrafficAnalyticsService,
  ClientShieldGenerator,
  ReverseProxyService,
  TrafficDirectorBillingService,
  PixelManagerService,
  CapiDispatcherService,
  buildPixelOrderEventId,
  validateHttpDestinationUrl,
  escapeHtml,
  safeJsonForScript,
  StructuredLogger,
  generateRequestId,
  ClickVelocityService,
  DeveloperApiKeyService,
  DestinationHealthMonitorService,
  IpIntelligenceService,
  NetworkIntelligenceService,
  parseAndNormalizeIp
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
      const raw = PublicRoutingController.getCookieValue(cookieHeader, '__td_route');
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

  private static getRequestId(req: Request): string {
    return (req as any)?.requestId || generateRequestId(req.headers['x-request-id']);
  }

  private static toEvaluatableLink(link: any, effectiveIsActive?: boolean) {
    return {
      id: link.id,
      fallbackUrl: link.fallbackUrl,
      isActive: effectiveIsActive !== undefined ? effectiveIsActive : Boolean(link.isActive),
      warmupUntil: link.warmupUntil,
      rampUpEnabled: link.rampUpEnabled,
      rampUpDurationHours: link.rampUpDurationHours,
      datacenterBlocked: link.datacenterBlocked,
      blockSpyServices: link.blockSpyServices,
      blockVpn: link.blockVpn,
      safePageProxyMode: link.safePageProxyMode,
      reviewMode: Boolean(link.reviewMode),
      safePageHtml: link.safePageHtml,
      defaultAction: link.defaultAction || 'route_safe',
      blockIpv6: Boolean(link.blockIpv6),
      blockWithoutIsp: Boolean(link.blockWithoutIsp),
      blockBlankReferrer: Boolean(link.blockBlankReferrer),
      blockUnknownBot: Boolean(link.blockUnknownBot),
      timezoneMismatchFlag: Boolean(link.timezoneMismatchFlag),
      underAttackMode: Boolean(link.underAttackMode),
      gracePeriodClicks: typeof link.gracePeriodClicks === 'number' ? link.gracePeriodClicks : 0,
      gracePeriodMode: link.gracePeriodMode || 'safe_first',
      referrerFilterMode: link.referrerFilterMode || 'disabled',
      referrerDomains: Array.isArray(link.referrerDomains) ? link.referrerDomains : [],
      requiredUtmKeys: Array.isArray(link.requiredUtmKeys) ? link.requiredUtmKeys : [],
      attachedFilterLists: Array.isArray(link.attachedFilterLists) ? link.attachedFilterLists : [],
      threatFeeds: link.threatFeeds,
      customThreatList: link.customThreatList,
      createdAt: link.createdAt,
      maxClicksPerIpMinute: link.maxClicksPerIpMinute,
      maxClicksPerIpDay: link.maxClicksPerIpDay,
      rules: link.rules,
    };
  }

  private static signHostedRuleUrl(proto: string, host: string, slug: string, ruleId: string): string {
    const exp = Date.now() + 5 * 60_000;
    const payload = `${slug}:${ruleId}:${exp}`;
    const sig = crypto.createHmac('sha256', getJwtSecret()).update(payload).digest('base64url');
    return `${proto}://${host}/r/_proxy/rule/${encodeURIComponent(slug)}/${encodeURIComponent(ruleId)}?exp=${exp}&sig=${encodeURIComponent(sig)}`;
  }

  private static applyNoStoreHeaders(res: Response) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
    res.setHeader('Surrogate-Control', 'no-store');
    res.setHeader('Vary', 'User-Agent, CF-Connecting-IP');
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

  /**
   * Preserves incoming click IDs (fbclid, ttclid, gclid, etc.) and UTM parameters
   * on redirect/evaluation target URLs without duplicating already-present keys.
   */
  private static mergeIncomingQueryParams(
    targetUrl: string,
    incomingParams: URLSearchParams | Record<string, any> | undefined,
    excludeKeys: string[] = ['subpath', 'domain']
  ): string {
    if (!targetUrl || !incomingParams) return targetUrl;
    if (targetUrl.includes('target-page.internal') || targetUrl.includes('safe-page.internal')) {
      return targetUrl;
    }
    try {
      const parsed = new URL(targetUrl);
      const excluded = new Set(excludeKeys.map((k) => k.toLowerCase()));
      const entries: Array<[string, string]> =
        incomingParams instanceof URLSearchParams
          ? Array.from(incomingParams.entries())
          : Object.entries(incomingParams).flatMap(([k, v]) => {
              if (v === undefined || v === null) return [];
              if (Array.isArray(v)) return v.map((item) => [k, String(item ?? '')] as [string, string]);
              if (typeof v === 'object') return [];
              return [[k, String(v)]];
            });
      for (const [k, v] of entries) {
        if (!k || excluded.has(k.toLowerCase()) || v === '') continue;
        if (!parsed.searchParams.has(k)) {
          parsed.searchParams.set(k, v);
        }
      }
      return parsed.toString();
    } catch {
      return targetUrl;
    }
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
      const isCustomDomainDispatch = !req.baseUrl?.includes('/r');
      if (slug && slug !== '_domain') {
        link = await TrafficLinksService.getLinkBySlug(slug);
      } else if (isCustomDomainDispatch && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link && !slug && domainQuery) {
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
      const subpathPrecheck = req.query.subpath || pathFromParams;
      if (!subpathPrecheck) {
        const vel = ClickVelocityService.recordAndInspect(link.id, signals.ipAddress);
        signals.ipClicks1m = vel.ipClicks1m;
        signals.ipClicks24h = vel.ipClicks24h;
        signals.subnetClicks1m = vel.subnetClicks1m;
        signals.velocityBurst = vel.isBurst;
        signals.linkGraceCount = ClickVelocityService.recordLinkHit(link.id);
        if (vel.ipClicks1m >= 50 && link.userId && DestinationHealthMonitorService.shouldDispatchCooldownAlert(`bot_surge:${link.id}`, 300_000)) {
          DestinationHealthMonitorService.dispatchAlert(link.userId, {
            eventType: 'BOT_SURGE',
            linkId: link.id,
            targetUrl: link.fallbackUrl,
            details: vel,
          }).catch(() => {});
        }
      }

      // Verify active subscription / 7-day free trial status
      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      // 3. Evaluate Rule Matrix (or honor signed sticky route on subpaths/API calls from an already-evaluated session)
      const rawSubpath = req.query.subpath
        ? String(req.query.subpath).trim()
        : (pathFromParams ? String(pathFromParams).trim() : '');
      if (rawSubpath && (rawSubpath.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawSubpath))) {
        return res.status(400).send('Invalid subpath asset target');
      }
      const subpath = rawSubpath ? rawSubpath.replace(/^\/+/, '') : '';
      const cleanSubpathNoQuery = subpath ? subpath.split('?')[0] : '';
      const isNonGetReq = !['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase());
      const isStaticSubAsset = Boolean(
        cleanSubpathNoQuery &&
        /\.(png|jpe?g|svg|webp|avif|ico|gif|mp4|webm|ogv|mov|mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|mid|midi|woff2?|ttf|eot|otf|css|js|mjs|map|json|webmanifest|txt|xml|pdf)$/i.test(cleanSubpathNoQuery)
      );
      const isApiSubRoute = Boolean(cleanSubpathNoQuery && (cleanSubpathNoQuery.startsWith('api/') || cleanSubpathNoQuery === 'api'));

      let sticky = subpath ? PublicRoutingController.verifyStickyRoute(req.headers.cookie, link.id) : null;
      if (sticky && sticky.isFallback && !isStaticSubAsset && !isNonGetReq && !isApiSubRoute) {
        const whitelistCheck = ThreatIntelligenceService.checkThreat(
          signals,
          link.threatFeeds,
          link.customThreatList,
          link.attachedFilterLists
        );
        if (whitelistCheck.isWhitelisted) {
          sticky = null;
        }
      }

      const rawResult = sticky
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
            PublicRoutingController.toEvaluatableLink(link, effectiveIsActive),
            signals
          );
      const isPixelOnlyLink = (link as any)?.integrationMode === 'pixel_only' && effectiveIsActive;
      const result = isPixelOnlyLink && rawResult.isFallback
        ? {
            ...rawResult,
            isFallback: false,
            matchedRuleName: 'Pixel & Analytics Only',
            actionType: link.safePageProxyMode ? ('proxy_target_offer' as any) : ('redirect_302' as any),
            destinationUrl: link.fallbackUrl,
          }
        : rawResult;

      // 4. Non-Blocking Write-Behind Log Ingestion (only on primary page loads, not static sub-assets)
      if (!sticky) {
        TrafficAnalyticsService.enqueueTrafficLog(link.id, result as any, signals, link.userId || undefined);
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
            // Reject protocol-relative or cross-origin subpath SSRF overrides (e.g. //evil.com or http://127.0.0.1)
            const trimmedSubpath = subpath.trim();
            if (trimmedSubpath.startsWith('//') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedSubpath)) {
              return res.status(400).send('Invalid subpath asset target');
            }

            // Direct static asset, media, or backend API streaming proxy (e.g. /api/create-order, /logo.png, /audio.mp3)
            const extraQ = req.url.includes('?') ? req.url.split('?')[1] : '';
            const assetUrlObj = new URL(trimmedSubpath, parsedDest.href);
            if (assetUrlObj.origin.toLowerCase() !== parsedDest.origin.toLowerCase() || !ReverseProxyService.isSafeUrl(assetUrlObj.toString())) {
              return res.status(403).send('Subpath asset must remain within authorized destination origin');
            }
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
              const reqContentType = (req.get('content-type') || '').toLowerCase();
              if ((req as any).rawBody && Buffer.isBuffer((req as any).rawBody) && (req as any).rawBody.length > 0) {
                body = (req as any).rawBody;
              } else if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
                if (reqContentType.includes('application/x-www-form-urlencoded')) {
                  const params = new URLSearchParams();
                  for (const [k, v] of Object.entries(req.body)) {
                    if (Array.isArray(v)) {
                      for (const item of v) params.append(k, String(item ?? ''));
                    } else if (v !== undefined && v !== null) {
                      params.append(k, String(v));
                    }
                  }
                  body = params.toString();
                } else {
                  body = JSON.stringify(req.body);
                }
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
              PublicRoutingController.appendSetCookies(res, assetResult.setCookies);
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

      // Preserve non-subpath query params (click IDs, UTMs) from original request without duplicating keys
      const urlObj = new URL(req.url, 'http://localhost');
      finalDestination = PublicRoutingController.mergeIncomingQueryParams(
        finalDestination,
        urlObj.searchParams,
        ['subpath', 'domain']
      );

      // 5a. Explicit 403 Connection Drop Policy when fallback action is block_403
      if (result.isFallback && (result as any).responseStatus === 403) {
        PublicRoutingController.applyNoStoreHeaders(res);
        return res.status(403).send('Forbidden');
      }

      // 5b. Built-in Static Safe / Target HTML Hosting (HTTP 200 OK direct HTML response)
      const effectiveSafeSourceMode = (link as any).safePageSourceMode || ((link as any).safePageHtml ? 'hosted_html' : 'url');
      if (result.isFallback && !subpath && (link as any).safePageHtml && effectiveSafeSourceMode === 'hosted_html') {
        res.removeHeader('Cross-Origin-Opener-Policy');
        res.removeHeader('Cross-Origin-Resource-Policy');
        res.removeHeader('Content-Security-Policy');
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        PublicRoutingController.applyNoStoreHeaders(res);
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.status(200).send((link as any).safePageHtml);
      }

      const targetPixelUrl = PublicRoutingController.resolveTargetPixelScriptUrl(req, link, result);
      if (!result.isFallback && !subpath && (result as any).targetSourceMode === 'hosted_html' && (result as any).targetHtml) {
        res.removeHeader('Cross-Origin-Opener-Policy');
        res.removeHeader('Cross-Origin-Resource-Policy');
        res.removeHeader('Content-Security-Policy');
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        PublicRoutingController.applyNoStoreHeaders(res);
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.status(200).send(PublicRoutingController.injectPixelScriptIntoHtml((result as any).targetHtml, targetPixelUrl));
      }

      // Validate destination URL scheme & syntax before proxy or redirect execution
      const requestId = PublicRoutingController.getRequestId(req);
      const destCheck = validateHttpDestinationUrl(finalDestination);
      if (!destCheck.valid || !destCheck.normalized) {
        StructuredLogger.warn('routing.invalid_destination', {
          requestId,
          linkId: link.id,
          slug: link.slug,
          tenantId: link.userId || undefined,
          decisionId: (result as any).matchedRuleId || (result.isFallback ? 'fallback' : 'unknown'),
          errorCategory: 'INVALID_REQUEST',
          statusCode: 400,
        }, destCheck.error || 'Invalid destination URL');
        return res.status(400).send('Invalid destination URL');
      }
      finalDestination = destCheck.normalized;

      // Prevent self-referential redirect loops back to the exact same host & path
      try {
        const reqHostHeader = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim().toLowerCase();
        const reqPathClean = (req.originalUrl || req.url || '/').split('?')[0].replace(/\/+$/, '') || '/';
        const parsedFinal = new URL(finalDestination);
        const destHost = parsedFinal.host.toLowerCase();
        const destPathClean = parsedFinal.pathname.replace(/\/+$/, '') || '/';
        if (reqHostHeader && destHost === reqHostHeader && destPathClean === reqPathClean) {
          StructuredLogger.warn('routing.redirect_loop_blocked', {
            requestId,
            linkId: link.id,
            slug: link.slug,
            tenantId: link.userId || undefined,
            errorCategory: 'REDIRECT_LOOP',
            statusCode: 508,
          });
          return res.status(508).send('Redirect Loop Detected');
        }
      } catch {}

      if (!sticky && StructuredLogger.shouldSampleHotPath()) {
        const ni = (signals as any).networkIntelligence;
        StructuredLogger.info('routing.decision', {
          requestId,
          linkId: link.id,
          slug: link.slug,
          tenantId: link.userId || undefined,
          decisionId: (result as any).matchedRuleId || (result.isFallback ? 'fallback' : 'default'),
          provider: Array.isArray(ni?.source) ? ni.source.join(',') : 'local',
          datasetVersion: ni?.datasetVersion || undefined,
          classification: (result as any).assessment?.classification || (result.isFallback ? 'fallback' : 'target'),
          latencyMs: result.evaluationLatencyMs,
          actionType: result.actionType,
        });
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
            const stickyToken = PublicRoutingController.signStickyRoute({
              linkId: link.id,
              destinationUrl: result.destinationUrl,
              actionType: result.actionType,
              isFallback: result.isFallback,
              exp: Date.now() + 30 * 60 * 1000,
            });
            PublicRoutingController.appendSetCookies(res, [
              `__td_route=${encodeURIComponent(stickyToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800${isHttpsReq ? '; Secure' : ''}`
            ]);
          }
          if (streamResult.setCookies && streamResult.setCookies.length > 0) {
            PublicRoutingController.appendSetCookies(res, streamResult.setCookies);
          }

          res.setHeader('Content-Type', streamResult.contentType);
          PublicRoutingController.applyNoStoreHeaders(res);
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
          const outHtml = targetPixelUrl
            ? PublicRoutingController.injectPixelScriptIntoHtml(streamResult.html, targetPixelUrl)
            : streamResult.html;
          return res.status(streamResult.statusCode || 200).send(outHtml);
        } catch (proxyErr: any) {
          console.warn('[PublicRoutingController] Reverse proxy direct stream failed, serving seamless container fallback:', proxyErr.message);
          try {
            const containerHtml = ReverseProxyService.renderSeamlessContainer(finalDestination);
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            PublicRoutingController.applyNoStoreHeaders(res);
            return res.status(200).send(containerHtml);
          } catch (contErr: any) {
            console.warn('[PublicRoutingController] Container fallback failed, falling back to 302 redirect:', contErr.message);
          }
        }
      }

      if (normAction === 'js_replace') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        PublicRoutingController.applyNoStoreHeaders(res);
        const safeUrl = safeJsonForScript(finalDestination);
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
      PublicRoutingController.applyNoStoreHeaders(res);
      res.setHeader('Location', finalDestination);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');

      const safeUrl = safeJsonForScript(finalDestination);
      const escapedHref = escapeHtml(finalDestination);
      return res.status(statusCode).send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0;url=${escapedHref}">
  <title>Redirecting...</title>
  <script>
    try { window.location.replace(${safeUrl}); } catch(e) { window.location.href = ${safeUrl}; }
  </script>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fafafa;color:#333;">
  <div style="text-align:center;">
    <p style="font-size:14px;margin-bottom:8px;">Redirecting...</p>
    <a href="${escapedHref}" style="font-size:12px;color:#6366f1;text-decoration:none;">Click here if you are not redirected automatically</a>
  </div>
  <script>
    setTimeout(function() {
      try { window.location.replace(${safeUrl}); } catch(e) { window.location.href = ${safeUrl}; }
    }, 100);
  </script>
</body>
</html>`);
    } catch (error: any) {
      StructuredLogger.error('routing.handle_redirect_error', {
        requestId: PublicRoutingController.getRequestId(req),
        slug: String(req.params?.slug || ''),
        errorCategory: 'INTERNAL_ERROR',
        statusCode: 500,
      }, error?.message);
      return res.status(500).send('Routing Error');
    }
  }

  static async handleShieldRoute(req: Request, res: Response, existingLink?: any) {
    try {
      const rawSlug = req.params.slug || (req.params as any)['0'] || '';
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      // Express passes `next` function as 3rd arg to route handlers; only reuse preloaded link objects
      const preloaded =
        existingLink && typeof existingLink === 'object' && typeof existingLink.id === 'string'
          ? existingLink
          : null;
      let link = preloaded;
      const hasExplicitSlug = Boolean(rawSlug && rawSlug !== '_domain');
      if (!link && hasExplicitSlug) {
        link = await TrafficLinksService.getLinkBySlug(rawSlug);
      }
      if (!link && !hasExplicitSlug && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).send('Smart Link Not Found');
      }

      const signals = SignalExtractor.extractFromRequest(req);
      const vel = ClickVelocityService.recordAndInspect(link.id, signals.ipAddress);
      signals.ipClicks1m = vel.ipClicks1m;
      signals.ipClicks24h = vel.ipClicks24h;
      signals.subnetClicks1m = vel.subnetClicks1m;
      signals.velocityBurst = vel.isBurst;
      signals.linkGraceCount = ClickVelocityService.recordLinkHit(link.id);
      if (vel.ipClicks1m >= 50 && link.userId && DestinationHealthMonitorService.shouldDispatchCooldownAlert(`bot_surge:${link.id}`, 300_000)) {
        DestinationHealthMonitorService.dispatchAlert(link.userId, {
          eventType: 'BOT_SURGE',
          linkId: link.id,
          targetUrl: link.fallbackUrl,
          details: vel,
        }).catch(() => {});
      }

      // Verify active subscription / 7-day free trial status
      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      const result = DecisionEngine.evaluate(
        PublicRoutingController.toEvaluatableLink(link, effectiveIsActive),
        signals
      );

      // Non-blocking write-behind batched log
      TrafficAnalyticsService.enqueueTrafficLog(link.id, result, signals, link.userId || undefined);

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
      PublicRoutingController.applyNoStoreHeaders(res);
      return res.send(html);
    } catch (error: any) {
      console.error('[PublicRoutingController.handleShieldRoute]', error);
      return res.status(500).send('Shield Error');
    }
  }

  // In-memory cache to prevent re-obfuscating scripts on high volume requests (bounded LRU + SWR + single-flight)
  private static dynamicTagCache = new Map<string, { scriptJs: string; expiresAt: number; staleExpiresAt: number }>();
  private static inFlightTagBuilds = new Map<string, Promise<string>>();
  private static readonly MAX_TAG_CACHE_ENTRIES = 2000;
  private static readonly TAG_FRESH_TTL_MS = 15 * 60 * 1000;
  private static readonly TAG_STALE_TTL_MS = 60 * 60 * 1000;
  private static tagPubSubInitialized = false;

  static ensureCrossWorkerTagSync(): void {
    if (this.tagPubSubInitialized || !process.env.REDIS_URL?.trim()) return;
    this.tagPubSubInitialized = true;
    subscribeInvalidation('td:events:invalidate', (msg: any) => {
      if (!msg || msg.originPid === process.pid) return;
      if (msg.type === 'link' && msg.slug) {
        this.clearTagCacheLocal(String(msg.slug));
      } else if (msg.type === 'all_links') {
        this.clearTagCacheLocal();
      }
    });
  }

  private static clearTagCacheLocal(slug?: string) {
    if (slug) {
      const clean = slug.toLowerCase();
      for (const key of this.dynamicTagCache.keys()) {
        if (key.startsWith(`${clean}:`) || key.startsWith(`${slug}:`) || key.startsWith(`tag:${slug}:`) || key.startsWith(`pixel:${slug}:`)) {
          this.dynamicTagCache.delete(key);
        }
      }
    } else {
      this.dynamicTagCache.clear();
    }
  }

  private static setTagCacheEntry(cacheKey: string, scriptJs: string, ttlMs = PublicRoutingController.TAG_FRESH_TTL_MS) {
    if (this.dynamicTagCache.has(cacheKey)) {
      this.dynamicTagCache.delete(cacheKey);
    } else if (this.dynamicTagCache.size >= this.MAX_TAG_CACHE_ENTRIES) {
      const firstKey = this.dynamicTagCache.keys().next().value;
      if (firstKey !== undefined) this.dynamicTagCache.delete(firstKey);
    }
    const now = Date.now();
    this.dynamicTagCache.set(cacheKey, {
      scriptJs,
      expiresAt: now + ttlMs,
      staleExpiresAt: now + Math.max(ttlMs, this.TAG_STALE_TTL_MS),
    });
  }

  private static async getOrBuildCachedTagScript(cacheKey: string, builder: () => string): Promise<string> {
    const now = Date.now();
    const cached = PublicRoutingController.dynamicTagCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      PublicRoutingController.dynamicTagCache.delete(cacheKey);
      PublicRoutingController.dynamicTagCache.set(cacheKey, cached);
      return cached.scriptJs;
    }

    const rebuild = (): Promise<string> => {
      const existing = PublicRoutingController.inFlightTagBuilds.get(cacheKey);
      if (existing) return existing;
      const p = Promise.resolve()
        .then(() => {
          const js = builder();
          PublicRoutingController.setTagCacheEntry(cacheKey, js);
          return js;
        })
        .finally(() => {
          PublicRoutingController.inFlightTagBuilds.delete(cacheKey);
        });
      PublicRoutingController.inFlightTagBuilds.set(cacheKey, p);
      return p;
    };

    if (cached && cached.staleExpiresAt > now) {
      void rebuild().catch(() => {});
      return cached.scriptJs;
    }

    return rebuild();
  }

  public static clearTagCache(slug?: string) {
    this.clearTagCacheLocal(slug);
    if (process.env.REDIS_URL?.trim()) {
      publishInvalidation('td:events:invalidate', {
        type: slug ? 'link' : 'all_links',
        slug: slug || undefined,
        originPid: process.pid,
      }).catch(() => {});
    }
  }

  private static resolveTargetPixelScriptUrl(req: Request, link: any, result: { isFallback?: boolean }): string | null {
    const pxCfg = (link as any)?.pixelConfig;
    if (!pxCfg || (pxCfg as any).autoInjectPixel === false) return null;
    const isPixelOnlyLink = (link as any)?.integrationMode === 'pixel_only';
    if (result?.isFallback && !isPixelOnlyLink) return null;
    const hasMeta = pxCfg.activePlatform !== 'google' && Boolean(pxCfg.masterPixelId);
    const hasGoogle = pxCfg.activePlatform !== 'meta' && Boolean(pxCfg.googleConversionId);
    if (!hasMeta && !hasGoogle) return null;
    const baseUrl = PublicRoutingController.resolvePublicApiBaseUrl(req, link);
    return `${baseUrl.replace(/\/+$/, '')}/pixel/${encodeURIComponent(link.slug)}.js`;
  }

  private static injectPixelScriptIntoHtml(html: string, pixelScriptUrl: string | null): string {
    if (!pixelScriptUrl || !html || html.includes(pixelScriptUrl)) return html;
    const tag = `<script src="${escapeHtml(pixelScriptUrl)}" async></script>`;
    if (/<\/head>/i.test(html)) {
      return html.replace(/<\/head>/i, `${tag}\n</head>`);
    }
    if (/<\/body>/i.test(html)) {
      return html.replace(/<\/body>/i, `${tag}\n</body>`);
    }
    return `${tag}\n${html}`;
  }

  private static resolvePublicApiBaseUrl(req: Request, link?: any): string {
    const defaultEdgeUrl = (process.env.PUBLIC_EDGE_URL || 'https://api.180trafficdirector.pro').replace(/\/+$/, '');
    const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
    const rawHost = forwardedHost || req.get('host') || '';
    const hostname = rawHost.toLowerCase().split(':')[0].trim();
    if (!hostname) return defaultEdgeUrl;

    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost');
    let defaultEdgeHostname = '';
    try {
      defaultEdgeHostname = new URL(defaultEdgeUrl).hostname.toLowerCase();
    } catch {}
    const customDomain = typeof link?.customDomain === 'string' ? link.customDomain.toLowerCase().split(':')[0].trim() : '';
    const isTrustedHost =
      isLocal ||
      hostname === defaultEdgeHostname ||
      hostname === 'api.180trafficdirector.pro' ||
      hostname === '180trafficdirector.pro' ||
      hostname === 'traffic-director-backend.onrender.com' ||
      hostname.endsWith('.180trafficdirector.pro') ||
      hostname.endsWith('.lokaya.shop') ||
      (Boolean(customDomain) && (hostname === customDomain || hostname.endsWith(`.${customDomain}`)));

    if (!isTrustedHost) {
      return defaultEdgeUrl;
    }
    const protocol = isLocal ? (req.protocol || 'http') : 'https';
    return `${protocol}://${rawHost}`;
  }

  private static sendJsResponse(res: Response, scriptJs: string) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    // Static collector/pixel loader script is CDN-cacheable for 30s (dynamic decisions stay no-store on /evaluate & /r)
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.setHeader('CDN-Cache-Control', 'public, max-age=30');
    res.setHeader('Cloudflare-CDN-Cache-Control', 'public, max-age=30');
    res.setHeader('Vary', 'Accept-Encoding, X-Forwarded-Host, Host');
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
      const hasExplicitSlug = Boolean(cleanSlug && cleanSlug !== '_domain');
      if (hasExplicitSlug) {
        link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      }
      if (!link && !hasExplicitSlug && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).type('application/javascript').send('// Smart Link Not Found');
      }

      const apiBaseUrl = PublicRoutingController.resolvePublicApiBaseUrl(req, link);
      if (!apiBaseUrl) {
        return res.status(500).type('application/javascript').send('// Edge host is not configured');
      }
      
      const targetUrl = link.rules?.[0]?.destinationUrl || link.fallbackUrl;
      const cacheKey = `tag:${cleanSlug}:${targetUrl}:${apiBaseUrl}`;
      const scriptJs = await PublicRoutingController.getOrBuildCachedTagScript(cacheKey, () =>
        ClientShieldGenerator.generateSelfHostedPixelJs({
          slug: link.slug,
          apiBaseUrl,
          targetUrl,
          fallbackUrl: link.fallbackUrl
        })
      );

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
      let link = null;
      const hasExplicitSlug = Boolean(cleanSlug && cleanSlug !== '_domain');
      if (hasExplicitSlug) {
        link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      }
      if (!link && !hasExplicitSlug && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).type('application/javascript').send('// Smart Link Not Found');
      }

      const apiBaseUrl = PublicRoutingController.resolvePublicApiBaseUrl(req, link);
      if (!apiBaseUrl) {
        return res.status(500).type('application/javascript').send('// Edge host is not configured');
      }

      const cacheKey = `pixel:${cleanSlug}:${apiBaseUrl}`;
      const pixelCfg = (link as any).pixelConfig;
      const scriptJs = await PublicRoutingController.getOrBuildCachedTagScript(cacheKey, () =>
        ClientShieldGenerator.generateUniversalPixelTag({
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
        })
      );

      return PublicRoutingController.sendJsResponse(res, scriptJs);
    } catch (error: any) {
      console.error('[PublicRoutingController.handlePixelScript]', error);
      return res.status(500).type('application/javascript').send('// Pixel Script Error');
    }
  }

  static async handlePixelEvent(req: Request, res: Response) {
    try {
      const ipResolution = TrustedIpResolver.resolve(req, { allowBodyIp: false });
      const clientIp = ipResolution.ip;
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
      if (ipResolution.trustedProxyHeaders) {
        if (!rawUserData.country && (req.headers['x-td-visitor-country'] || req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'])) {
          rawUserData.country = String(req.headers['x-td-visitor-country'] || req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country']);
        }
        if (!rawUserData.city && (req.headers['x-td-visitor-city'] || req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city'])) {
          rawUserData.city = String(req.headers['x-td-visitor-city'] || req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city']);
        }
        if (!rawUserData.state && (req.headers['x-td-visitor-region'] || req.headers['cf-region'] || req.headers['x-vercel-ip-country-region'])) {
          rawUserData.state = String(req.headers['x-td-visitor-region'] || req.headers['cf-region'] || req.headers['x-vercel-ip-country-region']);
        }
        if (!rawUserData.postalCode && (req.headers['x-td-visitor-postal'] || req.headers['cf-postal-code'] || req.headers['x-vercel-ip-postal-code'])) {
          rawUserData.postalCode = String(req.headers['x-td-visitor-postal'] || req.headers['cf-postal-code'] || req.headers['x-vercel-ip-postal-code']);
        }
      }

      const telemetryObj = body.telemetry && typeof body.telemetry === 'object' ? body.telemetry : {};
      const serverPixelSignals = SignalExtractor.extractFromRequest(
        {
          ...req,
          body: {
            url: telemetryObj.url || body.eventSourceUrl || '',
            referrer: telemetryObj.referrer || req.headers.referer || '',
            userAgent: telemetryObj.userAgent || userAgent,
            gpuRenderer: telemetryObj.gpuRenderer,
            touchPoints: telemetryObj.touchPoints,
            isWebdriver: telemetryObj.isWebdriver,
          },
        },
        { allowBodyIp: false }
      );
      const effectiveIsBot = Boolean(
        body.isBot ||
        serverPixelSignals.isBot ||
        serverPixelSignals.isSpyService ||
        serverPixelSignals.isEmulated ||
        serverPixelSignals.isTor ||
        serverPixelSignals.networkType === 'datacenter'
      );
      const adBlockerDetected = typeof telemetryObj.adBlockerDetected === 'boolean' ? telemetryObj.adBlockerDetected : undefined;

      const slug = String(body.slug || (req.params as any).slug || '').replace(/\.js$/, '').trim();
      const eventName = body.eventName || 'PageView';
      const eventId = body.eventId || `evt_${Date.now()}`;
      const eventSourceUrl = body.eventSourceUrl || req.headers.referer || '';
      const visitSessionId = typeof body.visitSessionId === 'string' ? body.visitSessionId.trim().slice(0, 80) : undefined;
      const externalId = typeof body.externalId === 'string'
        ? body.externalId.trim().slice(0, 120)
        : (typeof rawUserData.externalId === 'string' ? rawUserData.externalId.trim().slice(0, 120) : undefined);

      if (slug && eventName === '__td_journey_heartbeat') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        setImmediate(() => {
          (async () => {
            const link = await TrafficLinksService.getLinkBySlug(slug);
            if (!link) return;
            const visitorHash = AttributionClassifier.computeVisitorHash(link.id, clientIp, userAgent);
            await TrafficAnalyticsService.recordJourneyTelemetry({
              linkId: link.id,
              visitSessionId,
              visitorHash,
              externalId,
              journey: body.journey,
            });
          })().catch((err) => {
            console.error('[PublicRoutingController.recordJourneyHeartbeat]', err);
          });
        });
        return res.json({ success: true, journeyRecorded: true, capiFired: false });
      }

      if (slug && body.journey && eventName !== 'PageView') {
        setImmediate(() => {
          (async () => {
            const link = await TrafficLinksService.getLinkBySlug(slug);
            if (!link) return;
            const visitorHash = AttributionClassifier.computeVisitorHash(link.id, clientIp, userAgent);
            await TrafficAnalyticsService.recordJourneyTelemetry({
              linkId: link.id,
              visitSessionId,
              visitorHash,
              externalId,
              journey: body.journey,
            });
          })().catch(() => {});
        });
      }

      if (slug && (body.recordAnalytics === true || eventName === 'PageView') && body.isSpaNavigation !== true) {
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
          isBotFiltered: effectiveIsBot
        });
      }

      // Queue high-volume browser PageView beacons non-blocking so DB pool saturation never drops 200 OKs
      if (eventName === 'PageView' && body.isTestEvent !== true && req.query.sync !== 'true') {
        CapiDispatcherService.enqueueLiveDispatch({
          slug,
          eventName,
          eventId,
          eventSourceUrl,
          customData: body.customData || {},
          userData: rawUserData,
          clientIp,
          userAgent,
          isBot: effectiveIsBot,
          adBlockerDetected,
          optOut: typeof body.optOut === 'boolean' ? body.optOut : undefined,
          originalEventData: body.originalEventData && typeof body.originalEventData === 'object'
            ? body.originalEventData
            : undefined
        });
        return res.json({
          success: true,
          eventId,
          capiFired: false,
          queued: true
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
        isBot: effectiveIsBot,
        adBlockerDetected,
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
    const allowBodyIp = process.env.STRICT_EDGE_EVALUATE_AUTH !== 'true';
    const serverSignals = SignalExtractor.extractFromRequest(syntheticReq, { allowBodyIp });

    const effectiveUserAgent = clientBody.userAgent || serverSignals.userAgent;
    const effectiveIp = serverSignals.ipAddress;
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
      if (sRegion && cRegion && cRegion !== 'etc' && sRegion !== cRegion) {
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
      language: typeof clientBody.language === 'string' && clientBody.language.trim()
        ? (clientBody.language.split(',')[0]?.split(';')[0]?.trim() || serverSignals.language)
        : serverSignals.language,
      touchPoints: effectiveTouchPoints,
      gpuRenderer: effectiveGpuRenderer,
      isWebdriver: Boolean(serverSignals.isWebdriver || clientBody.isWebdriver),
      screenWidth: typeof clientBody.screenWidth === 'number' ? clientBody.screenWidth : serverSignals.screenWidth,
      screenHeight: typeof clientBody.screenHeight === 'number' ? clientBody.screenHeight : serverSignals.screenHeight,
      viewportWidth: typeof clientBody.viewportWidth === 'number' ? Math.round(clientBody.viewportWidth) : serverSignals.viewportWidth,
      viewportHeight: typeof clientBody.viewportHeight === 'number' ? Math.round(clientBody.viewportHeight) : serverSignals.viewportHeight,
      devicePixelRatio: typeof clientBody.dpr === 'number' && clientBody.dpr > 0 ? Number(clientBody.dpr.toFixed(2)) : serverSignals.devicePixelRatio,
      connectionEffectiveType: typeof clientBody.connectionEffectiveType === 'string' && clientBody.connectionEffectiveType.trim()
        ? clientBody.connectionEffectiveType.trim().slice(0, 16)
        : serverSignals.connectionEffectiveType,
      connectionDownlink: typeof clientBody.downlink === 'number' ? Number(clientBody.downlink.toFixed(2)) : serverSignals.connectionDownlink,
      connectionRtt: typeof clientBody.rtt === 'number' ? Math.round(clientBody.rtt) : serverSignals.connectionRtt,
      deviceMemory: typeof clientBody.deviceMemory === 'number' ? clientBody.deviceMemory : serverSignals.deviceMemory,
      hardwareConcurrency: typeof clientBody.hardwareConcurrency === 'number' ? Math.round(clientBody.hardwareConcurrency) : serverSignals.hardwareConcurrency,
      pageTitle: typeof clientBody.pageTitle === 'string' && clientBody.pageTitle.trim()
        ? clientBody.pageTitle.trim().slice(0, 200)
        : serverSignals.pageTitle,
      landingUrl: typeof clientBody.url === 'string' && clientBody.url.trim()
        ? clientBody.url.trim().slice(0, 512)
        : serverSignals.landingUrl,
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
      const { deviceType, deviceBrand, deviceModel, os, osVersion, browser, browserVersion } = SignalExtractor.parseClientCharacteristics(effectiveUserAgent);
      mergedSignals.deviceType = deviceType;
      mergedSignals.deviceBrand = deviceBrand;
      if (!mergedSignals.deviceModel && deviceModel) mergedSignals.deviceModel = deviceModel;
      mergedSignals.os = os;
      if (!mergedSignals.osVersion && osVersion) mergedSignals.osVersion = osVersion;
      mergedSignals.browser = browser;
      if (!mergedSignals.browserVersion && browserVersion) mergedSignals.browserVersion = browserVersion;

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

    // Cloaked modes (smart_link, wordpress_plugin, php_gateway, script_tag, or legacy null)
    // already log visits in /r/ or /evaluate/. Only record website visits directly here for pixel_only mode.
    const linkMode = String((link as any).integrationMode || '').trim().toLowerCase();
    if (linkMode !== 'pixel_only') {
      return;
    }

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
          PublicRoutingController.toEvaluatableLink(link),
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

    const visitSessionId = typeof body.visitSessionId === 'string' ? body.visitSessionId.trim().slice(0, 80) : undefined;
    const externalId = typeof body.externalId === 'string'
      ? body.externalId.trim().slice(0, 120)
      : (typeof body?.userData?.externalId === 'string' ? body.userData.externalId.trim().slice(0, 120) : undefined);

    TrafficAnalyticsService.enqueueTrafficLog(
      link.id,
      result as any,
      mergedSignals,
      link.userId || undefined,
      {
        visitSessionId,
        externalId,
        sessionJourneyJson: body.journey,
      }
    );
  }

  static async handleEdgeEvaluate(req: Request, res: Response) {
    try {
      const { slug } = req.params;
      const cleanSlug = (slug || '').replace(/\.js$/, '');
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);

      let link = null;
      const hasExplicitSlug = Boolean(cleanSlug && cleanSlug !== '_domain');
      if (hasExplicitSlug) {
        link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      }
      if (!link && !hasExplicitSlug && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).json({ success: false, error: 'Smart Link Not Found' });
      }

      let rawEvalBody: any = req.body;
      if (typeof rawEvalBody === 'string') {
        try {
          rawEvalBody = JSON.parse(rawEvalBody);
        } catch {
          rawEvalBody = {};
        }
      }
      const mergedSignals = PublicRoutingController.mergeClientSignals(
        req,
        rawEvalBody && typeof rawEvalBody === 'object' ? rawEvalBody : {}
      );
      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      if (effectiveIsActive) {
        const evalVel = ClickVelocityService.recordAndInspect(link.id, mergedSignals.ipAddress);
        mergedSignals.ipClicks1m = evalVel.ipClicks1m;
        mergedSignals.ipClicks24h = evalVel.ipClicks24h;
        mergedSignals.subnetClicks1m = evalVel.subnetClicks1m;
        mergedSignals.velocityBurst = evalVel.isBurst;
        mergedSignals.linkGraceCount = ClickVelocityService.recordLinkHit(link.id);
      }

      const result = DecisionEngine.evaluate(
        PublicRoutingController.toEvaluatableLink(link, effectiveIsActive),
        mergedSignals
      );
      const isPixelOnlyLink = (link as any)?.integrationMode === 'pixel_only' && effectiveIsActive;
      const isBotTraffic = Boolean(mergedSignals.isBot || result.datacenterBlocked || mergedSignals.isEmulated);
      const pixelScriptUrl =
        isPixelOnlyLink && (!isBotTraffic || Boolean((link as any)?.pixelConfig?.fireOnBots))
          ? PublicRoutingController.resolveTargetPixelScriptUrl(req, link, { isFallback: false })
          : PublicRoutingController.resolveTargetPixelScriptUrl(req, link, result);

      // Non-blocking write-behind batched traffic logging
      TrafficAnalyticsService.enqueueTrafficLog(link.id, result, mergedSignals, link.userId || undefined);

      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'api.180trafficdirector.pro';
      const safePageSourceMode = ((link as any).safePageSourceMode as 'url' | 'local_file' | 'hosted_html') || ((link as any).safePageHtml ? 'hosted_html' : 'url');
      const safePageLocalPath = (link as any).safePageLocalPath || null;
      const safePageHostedUrl = (result.isFallback && !isPixelOnlyLink && (link as any).safePageHtml && safePageSourceMode === 'hosted_html')
        ? `${proto}://${host}/r/_proxy/safe/${encodeURIComponent(link.slug)}`
        : null;

      const targetSourceMode = ((result as any).targetSourceMode as 'url' | 'local_file' | 'hosted_html') || 'url';
      const targetLocalPath = (result as any).targetLocalPath || null;
      const targetHostedUrl =
        !result.isFallback &&
        result.matchedRuleId &&
        targetSourceMode === 'hosted_html' &&
        (result as any).targetHtml
          ? PublicRoutingController.signHostedRuleUrl(proto, host, link.slug, result.matchedRuleId)
          : null;

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      PublicRoutingController.applyNoStoreHeaders(res);
      const ni = (mergedSignals as any).networkIntelligence;
      if (StructuredLogger.shouldSampleHotPath()) {
        StructuredLogger.info('edge.evaluate', {
          requestId: PublicRoutingController.getRequestId(req),
          linkId: link.id,
          slug: link.slug,
          tenantId: link.userId || undefined,
          decisionId: (result as any).matchedRuleId || (result.isFallback ? 'fallback' : 'default'),
          provider: Array.isArray(ni?.source) ? ni.source.join(',') : 'local',
          datasetVersion: ni?.datasetVersion || undefined,
          classification: (result as any).assessment?.classification || 'unknown',
          latencyMs: result.evaluationLatencyMs,
        });
      }
      const resolvedDestinationUrl = isPixelOnlyLink
        ? link.fallbackUrl
        : !result.isFallback
        ? PublicRoutingController.mergeIncomingQueryParams(
            result.destinationUrl,
            mergedSignals.queryParams,
            ['subpath', 'domain']
          )
        : result.destinationUrl;

      return res.json({
        success: true,
        route: isPixelOnlyLink ? 'target' : (result.isFallback ? 'fallback' : 'target'),
        defaultAction: (result as any).defaultAction || (link as any).defaultAction || 'route_safe',
        responseStatus: isPixelOnlyLink ? 200 : ((result as any).responseStatus || 200),
        destinationUrl: resolvedDestinationUrl,
        safePageSourceMode,
        safePageLocalPath,
        safePageHostedUrl,
        targetSourceMode,
        targetLocalPath,
        targetHostedUrl,
        ...(pixelScriptUrl ? { pixelScriptUrl } : {}),
        actionType: safePageHostedUrl ? 'proxy_safe_page' : result.actionType,
        matchedRule: isPixelOnlyLink ? 'Pixel & Analytics Only' : (result.matchedRuleName || null),
        filterSummary: (result as any).filterSummary || null,
        isBot: isBotTraffic,
        latencyMs: result.evaluationLatencyMs
      });
    } catch (error: any) {
      StructuredLogger.error('edge.evaluate_error', {
        requestId: PublicRoutingController.getRequestId(req),
        slug: String(req.params?.slug || ''),
        errorCategory: 'INTERNAL_ERROR',
        statusCode: 500,
      }, error?.message);
      return res.status(500).json({ success: false, error: 'Evaluation Error' });
    }
  }

  private static readonly EDGE_ELIGIBLE_CONDITION_TYPES = new Set([
    'traffic_channel',
    'click_id',
    'bot_status',
    'vpn_status',
    'country',
    'geo_country',
    'geo_region',
    'geo_city',
    'geo_postal_code',
    'geo_timezone',
    'device',
    'device_type',
    'os',
    'browser',
    'referrer',
    'referrer_domain',
    'url_param',
    'query_param',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
    'utm_id',
    'custom_utm',
    'ip',
    'ip_address',
    'isp',
    'isp_provider',
    'asn',
    'asn_provider',
    'network_type',
    'language',
  ]);

  private static readonly EDGE_ELIGIBLE_OPERATORS = new Set([
    'equals',
    'not_equals',
    'in',
    'not_in',
    'contains',
    'not_contains',
    'starts_with',
    'exists',
    'not_exists',
    'regex',
  ]);

  private static readonly EDGE_ELIGIBLE_ACTIONS = new Set([
    'redirect_301',
    'redirect_302',
    'redirect_307',
    'js_replace',
    'route_safe',
    'route_target',
    'block_403',
  ]);

  public static getEdgeSnapshotSecret(): string {
    const explicit = (process.env.EDGE_PROXY_SECRET || '').trim();
    if (explicit) return explicit;
    return crypto.createHmac('sha256', getJwtSecret()).update('td-edge-snapshot-v1').digest('hex');
  }

  public static verifyEdgeProxySecret(req: Request): boolean {
    const provided = String(req.headers['x-td-edge-secret'] || '').trim();
    if (!provided) return false;
    const expected = PublicRoutingController.getEdgeSnapshotSecret();
    const a = Buffer.from(provided, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  private static signEdgeCapability(kind: string, subject: string, expMs: number): string {
    const payload = `${kind}:${subject}:${expMs}`;
    return crypto.createHmac('sha256', getJwtSecret()).update(payload).digest('base64url');
  }

  private static verifyEdgeCapability(kind: string, subject: string, expMs: number, sig: string): boolean {
    if (!sig || !Number.isFinite(expMs) || Date.now() > expMs) return false;
    const expected = PublicRoutingController.signEdgeCapability(kind, subject, expMs);
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(sig), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  /**
   * Public sanitized rule snapshot for Cloudflare Workers edge evaluation.
   * Strips tenant userId, CAPI tokens, private notes, and webhook secrets.
   */
  static async handleEdgeSnapshot(req: Request, res: Response) {
    try {
      PublicRoutingController.applyNoStoreHeaders(res);
      if (!PublicRoutingController.verifyEdgeProxySecret(req)) {
        return res.status(401).json({ success: false, error: 'Unauthorized edge snapshot access' });
      }

      const slug = String(req.params.slug || '').replace(/\.js$/, '').trim();
      const domainQuery = (req.query.domain as string) || (req.headers['x-forwarded-host'] as string) || (req.headers.host as string);
      const hasExplicitSlug = Boolean(slug && slug !== '_domain');

      let link = hasExplicitSlug ? await TrafficLinksService.getLinkBySlug(slug) : null;
      if (!link && !hasExplicitSlug && domainQuery) {
        link = await TrafficLinksService.getLinkByCustomDomain(domainQuery);
      }
      if (!link) {
        return res.status(404).json({ success: false, error: 'Smart Link Not Found' });
      }

      const isSubActive = link.userId
        ? await TrafficDirectorBillingService.isUserSubscriptionActive(link.userId)
        : true;
      const effectiveIsActive = Boolean(link.isActive && isSubActive);

      const activeRules = Array.isArray(link.rules) ? link.rules.filter((r: any) => r && r.isActive !== false) : [];
      const sanitizedRules = activeRules.map((r: any) => ({
        id: String(r.id),
        name: String(r.name || ''),
        priority: Number(r.priority || 0),
        destinationUrl: String(r.destinationUrl || ''),
        actionType: String(r.actionType || 'redirect_302'),
        weight: typeof r.weight === 'number' ? r.weight : 100,
        splitGroup: r.splitGroup || null,
        expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
        conditions: Array.isArray(r.conditions) ? r.conditions : [],
      }));

      const usesSplitOrExpiry = sanitizedRules.some(
        (r: any) =>
          Boolean(r.splitGroup) ||
          r.weight < 100 ||
          Boolean(r.expiresAt) ||
          !PublicRoutingController.EDGE_ELIGIBLE_ACTIONS.has(String(r.actionType).toLowerCase()) ||
          !r.conditions.every(
            (c: any) =>
              c &&
              PublicRoutingController.EDGE_ELIGIBLE_CONDITION_TYPES.has(String(c.type || '').toLowerCase()) &&
              PublicRoutingController.EDGE_ELIGIBLE_OPERATORS.has(String(c.operator || 'equals').toLowerCase())
          )
      );

      const safeSourceMode = String((link as any).safePageSourceMode || 'url').toLowerCase();
      const hasOriginOnlySafe = Boolean((link as any).safePageProxyMode || (link as any).safePageHtml || safeSourceMode === 'hosted_html' || safeSourceMode === 'local_file');
      const hasOriginOnlyRuleTarget = activeRules.some(
        (r: any) =>
          String(r.targetSourceMode || 'url').toLowerCase() !== 'url' ||
          Boolean(r.targetHtml) ||
          Boolean(r.targetLocalPath)
      );
      const hasWarmup = Boolean(link.warmupUntil && new Date(link.warmupUntil).getTime() > Date.now());
      const rawThreatList = Array.isArray(link.customThreatList) ? link.customThreatList : [];
      const hasIpv6CidrThreat = rawThreatList.some(
        (item: any) => item && String(item.type || '').toLowerCase() === 'cidr' && String(item.value || '').includes(':') && String(item.value || '').includes('/')
      );
      const hasOriginOnlyFlags = Boolean(
        link.shieldMode === 'client_shield' ||
        String((link as any).integrationMode || '').toLowerCase() === 'pixel_only' ||
        Boolean((link as any).pixelConfig?.autoInjectPixel && ((link as any).pixelConfig?.masterPixelId || (link as any).pixelConfig?.googleConversionId)) ||
        (link as any).reviewMode ||
        (link as any).timezoneMismatchFlag ||
        (link as any).underAttackMode ||
        (link as any).rampUpEnabled ||
        hasIpv6CidrThreat ||
        Number((link as any).gracePeriodClicks || 0) > 0 ||
        Number((link as any).maxClicksPerIpMinute || 0) > 0 ||
        Number((link as any).maxClicksPerIpDay || 0) > 0 ||
        (Array.isArray((link as any).attachedFilterLists) && (link as any).attachedFilterLists.length > 0) ||
        (Array.isArray((link as any).requiredUtmKeys) && (link as any).requiredUtmKeys.length > 0) ||
        ((link as any).referrerFilterMode && (link as any).referrerFilterMode !== 'disabled')
      );

      const edgeEligible = Boolean(
        effectiveIsActive &&
        !usesSplitOrExpiry &&
        !hasOriginOnlySafe &&
        !hasOriginOnlyRuleTarget &&
        !hasWarmup &&
        !hasOriginOnlyFlags
      );

      const telemetryExp = Date.now() + 15 * 60_000;
      const telemetrySig = PublicRoutingController.signEdgeCapability('edge-telemetry', `${link.slug}:${link.id}`, telemetryExp);
      const ipIntelSig = PublicRoutingController.signEdgeCapability('edge-ip-intel', link.slug, telemetryExp);

      const sanitizedThreatList = rawThreatList
        .filter((item: any) => item && item.type && item.value && (item.mode || item.action))
        .map((item: any) => {
          const rawAct = String(item.mode || item.action || '').toLowerCase();
          const normalizedAction = rawAct === 'whitelist' || rawAct === 'allow' ? 'allow' : 'block';
          return {
            type: String(item.type).toLowerCase(),
            value: String(item.value).trim(),
            action: normalizedAction,
            mode: normalizedAction === 'allow' ? 'whitelist' : 'blacklist',
          };
        });

      return res.json({
        success: true,
        edgeEligible,
        slug: link.slug,
        linkId: link.id,
        isActive: effectiveIsActive,
        defaultAction: (link as any).defaultAction || 'route_safe',
        fallbackUrl: link.fallbackUrl,
        datacenterBlocked: Boolean(link.datacenterBlocked),
        blockSpyServices: Boolean((link as any).blockSpyServices),
        blockVpn: Boolean((link as any).blockVpn),
        blockIpv6: Boolean((link as any).blockIpv6),
        blockWithoutIsp: Boolean((link as any).blockWithoutIsp),
        blockBlankReferrer: Boolean((link as any).blockBlankReferrer),
        blockUnknownBot: Boolean((link as any).blockUnknownBot),
        threatFeeds: link.threatFeeds || {},
        customThreatList: sanitizedThreatList,
        rules: sanitizedRules,
        telemetryExp,
        telemetrySig,
        ipIntelSig,
      });
    } catch (error: any) {
      StructuredLogger.error('edge.snapshot_error', {
        requestId: PublicRoutingController.getRequestId(req),
        slug: String(req.params?.slug || ''),
        errorCategory: 'INTERNAL_ERROR',
        statusCode: 500,
      }, error?.message);
      return res.status(500).json({ success: false, error: 'Snapshot Error' });
    }
  }

  /**
   * High-speed offline MMDB IP intelligence lookup for Cloudflare Workers when evaluating
   * server-to-server PHP payloads whose visitor IP differs from Cloudflare's TCP peer IP.
   * Requires a signed edge snapshot capability token.
   */
  static handleEdgeIpIntel(req: Request, res: Response) {
    try {
      const slug = String(req.query.slug || '').trim();
      const ip = String(req.query.ip || '').trim();
      const exp = Number(req.query.exp || 0);
      const sig = String(req.query.sig || '');

      if (!slug || !PublicRoutingController.verifyEdgeCapability('edge-ip-intel', slug, exp, sig)) {
        return res.status(401).json({ success: false, error: 'Unauthorized edge capability token' });
      }

      const parsed = parseAndNormalizeIp(ip);
      if (!parsed.valid) {
        return res.status(400).json({ success: false, error: 'Invalid IP address' });
      }

      const ipInfo = IpIntelligenceService.lookup(parsed.ip);
      const ni = NetworkIntelligenceService.classifySync(parsed.ip);
      const isDatacenter = Boolean(ni.hosting || ni.connectionType === 'hosting' || ni.connectionType === 'cloud');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.json({
        success: true,
        ip: parsed.ip,
        country: ipInfo.country || 'XX',
        asn: ni.asn ? String(ni.asn) : (ipInfo.asn || ''),
        asnOrg: ni.organization || ni.isp || ipInfo.asnOrg || '',
        networkType: ni.connectionType || 'unknown',
        isDatacenter,
        isVpn: Boolean(ni.vpn),
        isTor: Boolean(ni.tor),
        isProxy: Boolean(ni.proxy),
      });
    } catch {
      return res.status(500).json({ success: false, error: 'IP lookup failed' });
    }
  }

  /**
   * Authenticated async edge telemetry ingestion endpoint called via ctx.waitUntil
   * after Cloudflare Workers complete <5ms autonomous edge evaluation.
   */
  static async handleEdgeTelemetry(req: Request, res: Response) {
    try {
      const slug = String(req.params.slug || '').trim();
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const exp = Number(body.telemetryExp || 0);
      const sig = String(body.telemetrySig || '');
      const linkId = String(body.linkId || '').trim();

      if (!slug || !linkId || !PublicRoutingController.verifyEdgeCapability('edge-telemetry', `${slug}:${linkId}`, exp, sig)) {
        return res.status(401).json({ success: false, error: 'Invalid edge telemetry signature' });
      }

      const link = await TrafficLinksService.getLinkBySlug(slug);
      if (!link || link.id !== linkId) {
        return res.status(404).json({ success: false, error: 'Smart Link Not Found' });
      }

      const memRssMb = process.memoryUsage().rss / (1024 * 1024);
      const qStats = TrafficAnalyticsService.getIngestionStats();
      const maxRssMb = Number(process.env.TD_TELEMETRY_SHED_RSS_MB || 410);
      if (memRssMb > maxRssMb || qStats.pendingCount >= Math.floor(qStats.maxBufferSize * 0.85)) {
        return res.status(202).json({
          success: true,
          shed: true,
          enqueued: 0,
          rssMb: Math.round(memRssMb),
        });
      }

      const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 100) : [body.event || body];
      let enqueued = 0;
      for (const ev of rawEvents) {
        if (!ev || typeof ev !== 'object') continue;
        const syntheticReq = {
          ...req,
          headers: {
            'user-agent': String(ev.userAgent || ''),
            referer: String(ev.referrer || ''),
            'x-forwarded-host': String(ev.entryDomain || ''),
          },
          query: ev.queryParams && typeof ev.queryParams === 'object' ? ev.queryParams : {},
          ip: String(ev.ipAddress || '127.0.0.1'),
          body: {
            ip: String(ev.ipAddress || '127.0.0.1'),
            userAgent: String(ev.userAgent || ''),
            referrer: String(ev.referrer || ''),
            url: String(ev.url || ''),
            integrationMethod: String(ev.integrationMethod || 'cloudflare_edge'),
          },
        };
        const signals = SignalExtractor.extractFromRequest(syntheticReq, { allowBodyIp: true });
        if (ev.country) signals.country = String(ev.country);
        if (ev.asn) signals.asn = String(ev.asn);
        if (ev.asnOrg) signals.asnOrg = String(ev.asnOrg);
        if (ev.networkType) signals.networkType = String(ev.networkType) as any;
        if (typeof ev.isBot === 'boolean') signals.isBot = ev.isBot;
        if (typeof ev.isVpn === 'boolean') signals.isVpn = ev.isVpn;
        if (typeof ev.isTor === 'boolean') signals.isTor = ev.isTor;

        const evalRes: any = {
          destinationUrl: String(ev.destinationUrl || link.fallbackUrl),
          isFallback: Boolean(ev.isFallback),
          matchedRuleId: ev.matchedRuleId || null,
          matchedRuleName: ev.matchedRuleName || (ev.isFallback ? 'Edge Safe Fallback' : null),
          actionType: ev.actionType || 'redirect_302',
          responseStatus: Number(ev.responseStatus || (ev.isFallback ? 200 : 302)),
          evaluationLatencyMs: Number(ev.latencyMs || 1),
          threatBlocked: Boolean(ev.threatBlocked),
          threatReason: ev.threatReason || null,
        };

        if (TrafficAnalyticsService.enqueueTrafficLog(link.id, evalRes, signals, link.userId || undefined)) {
          enqueued++;
        }
      }

      return res.status(202).json({ success: true, enqueued });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error?.message || 'Edge telemetry error' });
    }
  }

  private static async isAuthorizedProxyTarget(targetUrl: string): Promise<{ authorized: boolean; registeredOrigin: boolean }> {
    if (process.env.PROXY_ALLOW_UNLISTED === 'true') {
      return { authorized: true, registeredOrigin: true };
    }
    const cachedAllowed = ReverseProxyService.isOriginCachedAllowed(targetUrl);
    const registered = await TrafficLinksService.isRegisteredDestinationOrigin(targetUrl);
    return {
      authorized: cachedAllowed || registered,
      registeredOrigin: registered,
    };
  }

  static async handleProxyStream(req: Request, res: Response) {
    try {
      const targetUrl = String(req.query.url || '').trim();
      if (!targetUrl || !ReverseProxyService.isSafeUrl(targetUrl)) {
        return res.status(400).send('Invalid or blocked proxy destination URL');
      }
      const authz = await PublicRoutingController.isAuthorizedProxyTarget(targetUrl);
      if (!authz.authorized) {
        return res.status(403).send('Proxy destination is not authorized for an active Smart Link');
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
        PublicRoutingController.appendSetCookies(res, streamResult.setCookies);
      }

      res.setHeader('Content-Type', streamResult.contentType);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      return res.status(streamResult.statusCode || 200).send(streamResult.html);
    } catch (err: any) {
      const msg = String(err?.message || 'Internal error');
      const errorCategory = msg.includes('SSRF') || msg.includes('blocked') ? 'SSRF_BLOCKED' : 'INTERNAL_ERROR';
      StructuredLogger.error('proxy.stream_error', {
        requestId: PublicRoutingController.getRequestId(req),
        errorCategory,
        statusCode: 500,
      }, msg);
      return res.status(500).send('Proxy Stream Error: ' + msg);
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
      const authz = await PublicRoutingController.isAuthorizedProxyTarget(assetUrl);
      if (!authz.authorized) {
        return res.status(403).send('Proxy asset origin is not authorized for an active Smart Link');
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
      };

      if (authz.registeredOrigin) {
        if (req.get('cookie')) customHeaders['cookie'] = req.get('cookie')!;
        if (req.get('authorization')) customHeaders['authorization'] = req.get('authorization')!;
      }

      if (req.get('content-type')) {
        customHeaders['content-type'] = req.get('content-type')!;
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
        PublicRoutingController.appendSetCookies(res, assetResult.setCookies);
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
      const msg = String(err?.message || 'Internal error');
      const errorCategory = msg.includes('SSRF') || msg.includes('blocked') ? 'SSRF_BLOCKED' : 'INTERNAL_ERROR';
      StructuredLogger.error('proxy.asset_error', {
        requestId: PublicRoutingController.getRequestId(req),
        errorCategory,
        statusCode: 500,
      }, msg);
      return res.status(500).send('Proxy Asset Error: ' + msg);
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
      PublicRoutingController.applyNoStoreHeaders(res);
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).send((link as any).safePageHtml);
    } catch (err: any) {
      console.error('[PublicRoutingController.handleHostedSafePage]', err);
      return res.status(500).send('Hosted Safe Page Error');
    }
  }

  static async handleHostedRulePage(req: Request, res: Response) {
    try {
      const slug = String(req.params.slug || '');
      const ruleId = String(req.params.ruleId || '');
      const exp = Number(req.query.exp || 0);
      const sig = String(req.query.sig || '');
      if (!slug || !ruleId || !exp || !sig || Date.now() > exp) {
        return res.status(403).send('Expired or invalid target token');
      }

      const payload = `${slug}:${ruleId}:${exp}`;
      const expected = crypto.createHmac('sha256', getJwtSecret()).update(payload).digest('base64url');
      if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return res.status(403).send('Invalid target token signature');
      }

      const link = await TrafficLinksService.getLinkBySlug(slug);
      const matchedRule = Array.isArray(link?.rules)
        ? link.rules.find((r: any) => r.id === ruleId && r.targetHtml)
        : null;
      if (!matchedRule?.targetHtml) {
        return res.status(404).send('Hosted Rule Target Not Found');
      }

      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('X-Frame-Options');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      PublicRoutingController.applyNoStoreHeaders(res);
      res.setHeader('Access-Control-Allow-Origin', '*');
      const hostedPixelUrl = PublicRoutingController.resolveTargetPixelScriptUrl(req, link, { isFallback: false });
      return res.status(200).send(PublicRoutingController.injectPixelScriptIntoHtml(matchedRule.targetHtml, hostedPixelUrl));
    } catch (err: any) {
      console.error('[PublicRoutingController.handleHostedRulePage]', err);
      return res.status(500).send('Hosted Rule Target Error');
    }
  }

  static async handleMyIp(req: Request, res: Response) {
    try {
      const signals = SignalExtractor.extractFromRequest(req);
      res.setHeader('Access-Control-Allow-Origin', '*');
      PublicRoutingController.applyNoStoreHeaders(res);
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

  /**
   * Server-to-Server (S2S) Affiliate Tracker Conversion Postback (/postback/:slug)
   * Supports Keitaro, Binom, Voluum, and server checkout webhooks via GET query or POST JSON.
   */
  static async handleS2SPostback(req: Request, res: Response) {
    try {
      const cleanSlug = String(req.params.slug || '').trim().toLowerCase();
      if (!cleanSlug) {
        return res.status(400).json({ success: false, error: 'Smart Link slug is required' });
      }

      const link = await TrafficLinksService.getLinkBySlug(cleanSlug);
      if (!link) {
        return res.status(404).json({ success: false, error: 'Smart Link Not Found' });
      }

      const rawApiKey =
        (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7).trim() : '') ||
        String(req.query.api_key || req.body?.api_key || '').trim();
      if (rawApiKey) {
        const keyAuth = await DeveloperApiKeyService.authenticate(rawApiKey, 'postbacks:write');
        if (!keyAuth || keyAuth.userId !== link.userId) {
          return res.status(401).json({ success: false, error: 'Unauthorized postback API key or missing postbacks:write scope' });
        }
      }

      const clickId = String(req.query.click_id || req.query.subid || req.body?.click_id || req.body?.subid || '').trim();
      if (!clickId) {
        return res.status(400).json({ success: false, error: 'click_id (or subid) parameter is required' });
      }

      const rawEvent = String(req.query.event || req.body?.event || req.body?.eventName || 'Purchase').trim();
      const eventName = /^[A-Za-z][A-Za-z0-9 _-]{0,49}$/.test(rawEvent) ? rawEvent : 'Purchase';
      const payoutNum = Number(req.query.payout ?? req.query.value ?? req.body?.payout ?? req.body?.value ?? 0);
      const currency = String(req.query.currency || req.body?.currency || 'USD').trim().toUpperCase().slice(0, 8) || 'USD';

      const s2sPick = (qKey: string, bKey?: string) => {
        const val = req.query[qKey] ?? (bKey ? req.query[bKey] : undefined) ?? req.body?.[qKey] ?? (bKey ? req.body?.[bKey] : undefined);
        return typeof val === 'string' && val.trim() ? val.trim() : undefined;
      };
      const explicitEventId = s2sPick('event_id', 'eventId');
      const explicitOrderId = s2sPick('order_id', 'orderId');
      const eventId = explicitEventId
        ? explicitEventId.slice(0, 140)
        : explicitOrderId
          ? buildPixelOrderEventId(cleanSlug, eventName, explicitOrderId)
          : `td_s2s_${cleanSlug}_${clickId}_${eventName.toLowerCase().replace(/\s+/g, '_')}`;

      const ipResolution = TrustedIpResolver.resolve(req, { allowBodyIp: false });
      const resolvedClientIp = s2sPick('client_ip', 'clientIp') || ipResolution.ip;
      const resolvedUserAgent = s2sPick('client_ua', 'clientUa') || req.get('user-agent') || '180-S2S-Postback/1.0';
      const rawFbclid = s2sPick('fbclid');
      const rawFbc = s2sPick('fbc') || (rawFbclid ? `fb.1.${Date.now()}.${rawFbclid}` : undefined);

      const dispatchRes = await CapiDispatcherService.ingestAndDispatch({
        slug: cleanSlug,
        eventName,
        eventId,
        eventSourceUrl: s2sPick('event_source_url', 'eventSourceUrl') || link.fallbackUrl || '',
        clientIp: resolvedClientIp,
        userAgent: resolvedUserAgent,
        customData: {
          value: Number.isFinite(payoutNum) ? payoutNum : 0,
          currency,
          order_id: s2sPick('order_id', 'orderId') || clickId,
          content_name: `S2S Postback (${cleanSlug})`,
        },
        userData: {
          externalId: s2sPick('external_id', 'externalId') || clickId,
          email: s2sPick('email', 'em'),
          phone: s2sPick('phone', 'ph'),
          firstName: s2sPick('first_name', 'firstName'),
          lastName: s2sPick('last_name', 'lastName'),
          city: s2sPick('city', 'ct'),
          state: s2sPick('state', 'st'),
          postalCode: s2sPick('postal_code', 'postalCode'),
          country: s2sPick('country'),
          fbp: s2sPick('fbp'),
          fbc: rawFbc,
        },
        browserFired: false,
      });

      StructuredLogger.info('postback.s2s_received', {
        requestId: PublicRoutingController.getRequestId(req),
        linkId: link.id,
        slug: cleanSlug,
        tenantId: link.userId || undefined,
        decisionId: eventId,
      });

      PublicRoutingController.applyNoStoreHeaders(res);
      return res.json({
        success: true,
        eventId,
        clickId,
        eventName,
        payout: Number.isFinite(payoutNum) ? payoutNum : 0,
        currency,
        dispatch: dispatchRes,
      });
    } catch (err: any) {
      StructuredLogger.error(
        'postback.s2s_error',
        { requestId: PublicRoutingController.getRequestId(req), errorCategory: 'INTERNAL_ERROR', statusCode: 500 },
        err?.message
      );
      return res.status(500).json({ success: false, error: err?.message || 'Postback error' });
    }
  }
}
