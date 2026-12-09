import { prisma } from '@workspace/db';
import { PixelManagerService } from './pixel.service';
import { IpIntelligenceService } from './ip-intelligence.service';
import { CapiUserData, CapiCustomData } from '../types';

export interface IngestPixelEventParams {
  slug: string;
  eventName: string;
  eventId: string;
  eventSourceUrl: string;
  customData?: CapiCustomData;
  userData?: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    externalId?: string;
    fbp?: string;
    fbc?: string;
  };
  clientIp?: string;
  userAgent?: string;
  isBot?: boolean;
}

export interface CapiDispatchResult {
  success: boolean;
  eventId: string;
  browserFired?: boolean;
  capiFired: boolean;
  isBotFiltered: boolean;
  eventsReceived?: number;
  error?: string;
  latencyMs?: number;
}

/**
 * Meta Conversions API (CAPI) Dispatcher & Queue Engine
 * 
 * Handles server-to-server conversion dispatch to Meta Graph API v19.0+,
 * deduplication with browser events via shared `event_id`, and threat-shielded bot suppression.
 */
export class CapiDispatcherService {
  private static readonly GRAPH_API_VERSION = process.env.META_API_VERSION || 'v22.0';
  private static readonly GRAPH_API_HOST = 'https://graph.facebook.com';

  /**
   * Ingests a client event and dispatches to Meta CAPI if eligible.
   */
  /**
   * Posts an event payload to the Meta Graph API with bounded retries.
   *
   * Retries only on transient conditions (network/timeout, HTTP 429, HTTP 5xx)
   * so that a momentary Meta outage or rate-limit does not silently drop a
   * conversion. Non-transient errors (e.g. 400 bad payload, invalid token) are
   * returned immediately since retrying them is pointless.
   */
  private static async postToMetaWithRetry(
    targetUrl: string,
    requestBody: unknown,
    maxAttempts = 3,
    perAttemptTimeoutMs = 3500
  ): Promise<{ ok: boolean; eventsReceived?: number; status?: number; error?: string }> {
    let lastError: string | undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), perAttemptTimeoutMs);

      try {
        const response = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        const resJson: any = await response.json().catch(() => ({}));

        if (response.ok) {
          return { ok: true, eventsReceived: resJson?.events_received || 1 };
        }

        lastError = resJson?.error?.message || `HTTP ${response.status}`;
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === maxAttempts) {
          return { ok: false, status: response.status, error: lastError };
        }
      } catch (err: any) {
        clearTimeout(timeoutId);
        lastError = err?.message || 'Meta API Timeout';
        if (attempt === maxAttempts) {
          return { ok: false, error: lastError };
        }
      }

      // Linear backoff between attempts (150ms, 300ms, ...)
      await new Promise(resolve => setTimeout(resolve, 150 * attempt));
    }

    return { ok: false, error: lastError };
  }

  static async ingestAndDispatch(params: IngestPixelEventParams): Promise<CapiDispatchResult> {
    const startTime = Date.now();
    const {
      slug,
      eventName,
      eventId,
      eventSourceUrl,
      customData = {},
      userData = {},
      clientIp,
      userAgent,
      isBot = false
    } = params;

    const cleanSlug = slug.replace(/\.js$/, '');

    // 1. Resolve Link & Pixel Configuration
    const link = await prisma.trafficLink.findUnique({
      where: { slug: cleanSlug },
      include: { pixelConfig: true }
    });

    if (!link || !link.pixelConfig) {
      return {
        success: false,
        eventId,
        capiFired: false,
        isBotFiltered: false,
        error: 'Pixel configuration not found for link'
      };
    }

    const cfg = link.pixelConfig;

    // If Meta is not active on this link, skip Meta CAPI
    if (cfg.activePlatform === 'google' || !cfg.masterPixelId) {
      return {
        success: true,
        eventId,
        capiFired: false,
        isBotFiltered: false
      };
    }

    // 2. Bot Shield Check (Preserve Meta Ads Machine Learning)
    if (isBot && !cfg.fireOnBots) {
      // Record suppressed event in pixel log for audit transparency
      setImmediate(async () => {
        try {
          await prisma.trafficPixelLog.create({
            data: {
              linkId: link.id,
              userId: link.userId,
              platform: cfg.activePlatform === 'google' ? 'google' : 'meta',
              pixelId: (cfg.activePlatform === 'google' ? cfg.googleConversionId : cfg.masterPixelId) || 'pixel',
              eventId,
              eventName,
              deliverySource: 'server_capi',
              browserFired: false,
              capiFired: false,
              capiStatus: 'bot_suppressed',
              capiLatencyMs: Date.now() - startTime,
              isBotFiltered: true,
              ipAddress: clientIp || null,
              userAgent: userAgent || null
            }
          });
        } catch (err) { console.error('[CapiDispatcherService.logWriteError]', err); }
      });

      return {
        success: true,
        eventId,
        capiFired: false,
        isBotFiltered: true,
        error: 'Event filtered: bot/emulated traffic suppressed'
      };
    }

    // 2b. If Google Only platform mode, record Google Ads Enhanced telemetry
    if (cfg.activePlatform === 'google') {
      setImmediate(async () => {
        try {
          await prisma.trafficPixelLog.create({
            data: {
              linkId: link.id,
              userId: link.userId,
              platform: 'google',
              pixelId: cfg.googleConversionId || 'AW-GOOGLE',
              eventId,
              eventName,
              deliverySource: 'gtag_enhanced',
              browserFired: true,
              capiFired: false,
              capiStatus: 'gtag_dispatched',
              capiLatencyMs: Date.now() - startTime,
              isBotFiltered: false,
              ipAddress: clientIp || null,
              userAgent: userAgent || null
            }
          });
        } catch (err) { console.error('[CapiDispatcherService.logWriteError]', err); }
      });

      return {
        success: true,
        eventId,
        browserFired: true,
        capiFired: false,
        isBotFiltered: false
      };
    }

    // 3. Verify CAPI is enabled and has token
    if (!cfg.enableCapi || !cfg.capiTokenEnc) {
      return {
        success: true,
        eventId,
        capiFired: false,
        isBotFiltered: false
      };
    }

    // 4. Decrypt Meta CAPI Access Token
    const plainToken = PixelManagerService.decryptToken(cfg.capiTokenEnc);
    if (!plainToken) {
      return {
        success: false,
        eventId,
        capiFired: false,
        isBotFiltered: false,
        error: 'Failed to decrypt Meta CAPI token'
      };
    }

    // 4b. Server-side deduplication guard.
    // If a CAPI dispatch for this (link, eventId) already succeeded, do not
    // fire a second server event — client retries or double-fires would
    // otherwise double-count the conversion in Meta.
    try {
      const alreadyFired = await prisma.trafficPixelLog.findFirst({
        where: { linkId: link.id, eventId, capiFired: true },
        select: { id: true }
      });
      if (alreadyFired) {
        return {
          success: true,
          eventId,
          browserFired: true,
          capiFired: true,
          isBotFiltered: false,
          eventsReceived: 0,
          latencyMs: Date.now() - startTime
        };
      }
    } catch (dedupErr) {
      // A dedup-lookup failure must not block the dispatch; log and proceed.
      console.error('[CapiDispatcherService.dedupLookupError]', dedupErr);
    }

    // 5. Assemble Normalized Meta CAPI Payload (Advanced Matching + Offline MMDB Geo Enrichment)
    const geoCountry = !userData.country && clientIp
      ? IpIntelligenceService.lookup(clientIp).country
      : undefined;

    const normalizedUserData: CapiUserData = PixelManagerService.normalizeUserData({
      email: userData.email,
      phone: userData.phone,
      firstName: userData.firstName,
      lastName: userData.lastName,
      city: userData.city,
      state: userData.state,
      postalCode: userData.postalCode,
      country: userData.country || geoCountry,
      externalId: userData.externalId,
      ipAddress: clientIp,
      userAgent,
      fbp: userData.fbp,
      fbc: userData.fbc
    });

    const eventPayload: any = {
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      // Prefer the real event URL; fall back to the link's configured
      // destination rather than a fabricated domain, which would lower Event
      // Match Quality and risk Meta rejecting the event.
      event_source_url: eventSourceUrl || link.fallbackUrl || undefined,
      action_source: 'website',
      user_data: normalizedUserData,
      custom_data: customData
    };

    const requestBody: any = {
      data: [eventPayload]
    };

    if (cfg.testEventCode) {
      requestBody.test_event_code = cfg.testEventCode;
    }

    if (cfg.enableLdu) {
      requestBody.data_processing_options = ['LDU'];
      requestBody.data_processing_options_country = 1;
      requestBody.data_processing_options_state = 1000;
    }

    // 6. Execute Dispatch to Meta Graph API
    let capiStatus = 'success';
    let eventsReceived = 1;
    let dispatchError: string | undefined;

    const targetUrl = `${this.GRAPH_API_HOST}/${this.GRAPH_API_VERSION}/${cfg.masterPixelId}/events?access_token=${encodeURIComponent(plainToken)}`;

    const dispatch = await this.postToMetaWithRetry(targetUrl, requestBody);
    if (dispatch.ok) {
      eventsReceived = dispatch.eventsReceived || 1;
    } else {
      // A transient failure surviving all retries is distinguished from an
      // HTTP-level rejection so the log reflects the true failure mode.
      capiStatus = dispatch.status ? 'failed' : 'network_error';
      dispatchError = dispatch.error || 'Meta API dispatch failed';
    }

    const latencyMs = Date.now() - startTime;

    // 7. Non-blocking Asynchronous Log Persistence
    if (cfg.activePlatform === 'both' && cfg.googleConversionId) {
      setImmediate(async () => {
        try {
          await prisma.trafficPixelLog.create({
            data: {
              linkId: link.id,
              userId: link.userId,
              platform: 'google',
              pixelId: cfg.googleConversionId,
              eventId,
              eventName,
              deliverySource: 'gtag_enhanced',
              browserFired: true,
              capiFired: false,
              capiStatus: 'gtag_dispatched',
              capiLatencyMs: 0,
              isBotFiltered: false,
              ipAddress: clientIp || null,
              userAgent: userAgent || null
            }
          });
        } catch (err) { console.error('[CapiDispatcherService.logWriteError]', err); }
      });
    }

    setImmediate(async () => {
      try {
        await prisma.trafficPixelLog.create({
          data: {
            linkId: link.id,
            userId: link.userId,
            platform: 'meta',
            pixelId: cfg.masterPixelId || 'meta_pixel',
            eventId,
            eventName,
            deliverySource: 'hybrid_dedup',
            browserFired: true,
            capiFired: capiStatus === 'success',
            capiStatus,
            capiLatencyMs: latencyMs,
            isBotFiltered: false,
            ipAddress: clientIp || null,
            userAgent: userAgent || null,
            fbp: userData.fbp || null,
            fbc: userData.fbc || null
          }
        });
      } catch (logErr) {
        console.error('[CapiDispatcherService.logError]', logErr);
      }
    });

    return {
      success: capiStatus === 'success',
      eventId,
      browserFired: true,
      capiFired: capiStatus === 'success',
      isBotFiltered: false,
      eventsReceived,
      latencyMs,
      error: dispatchError
    };
  }
}
