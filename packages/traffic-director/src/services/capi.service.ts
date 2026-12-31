import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { StructuredLogger } from '../utils/structured-logger';
import { PixelManagerService } from './pixel.service';
import { IpIntelligenceService } from './ip-intelligence.service';
import { PixelEventReceiptService } from './pixel-event-receipt.service';
import { TrafficLinksService } from './links.service';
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
    gender?: string;
    dob?: string;
    subscriptionId?: string;
    fbp?: string;
    fbc?: string;
    gclid?: string;
    wbraid?: string;
    gbraid?: string;
  };
  optOut?: boolean;
  originalEventData?: Record<string, unknown>;
  testEventCode?: string;
  isTestEvent?: boolean;
  clientIp?: string;
  userAgent?: string;
  browserFired?: boolean;
  isBot?: boolean;
  deliverySource?: string;
  trafficLogId?: string;
  adBlockerDetected?: boolean;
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
  userDataKeysSent?: string[];
  testEventCodeUsed?: string;
  destinationResults?: Array<{
    pixelId: string;
    success: boolean;
    capiFired?: boolean;
    skipped?: boolean;
    eventsReceived?: number;
    error?: string;
    latencyMs?: number;
  }>;
}

interface CapiDestination {
  pixelId: string;
  tokenEnc: string;
  eventNames: string[];
  testEventCode?: string;
}

export function selectCapiDestinations(
  masterPixelId: string,
  masterTokenEnc: string | null | undefined,
  masterEventNames: unknown,
  additionalDestinations: unknown,
  eventName: string,
  masterTestEventCode?: string
): CapiDestination[] {
  const allowsEvent = (eventNames: unknown) =>
    !Array.isArray(eventNames) ||
    eventNames.length === 0 ||
    eventNames.includes('*') ||
    eventNames.includes(eventName);
  const destinations: CapiDestination[] = [];
  const seen = new Set<string>();

  if (masterPixelId && masterTokenEnc && allowsEvent(masterEventNames)) {
    destinations.push({
      pixelId: masterPixelId,
      tokenEnc: masterTokenEnc,
      eventNames: Array.isArray(masterEventNames) ? masterEventNames.filter((name): name is string => typeof name === 'string') : [],
      testEventCode: masterTestEventCode
    });
    seen.add(masterPixelId);
  }

  if (!Array.isArray(additionalDestinations)) return destinations;
  for (const raw of additionalDestinations) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const destination = raw as Record<string, unknown>;
    const pixelId = typeof destination.pixelId === 'string' ? destination.pixelId : '';
    const tokenEnc = typeof destination.tokenEnc === 'string' ? destination.tokenEnc : '';
    const eventNames = Array.isArray(destination.eventNames) ? destination.eventNames : [];
    if (
      !destination.enabled ||
      !/^\d{12,18}$/.test(pixelId) ||
      !tokenEnc ||
      seen.has(pixelId) ||
      !allowsEvent(eventNames)
    ) continue;

    destinations.push({
      pixelId,
      tokenEnc,
      eventNames: eventNames.filter((name): name is string => typeof name === 'string'),
      testEventCode: typeof destination.testEventCode === 'string' ? destination.testEventCode : undefined
    });
    seen.add(pixelId);
  }
  return destinations;
}

export function buildCapiReceiptEventId(pixelId: string, eventId: string): string {
  return `capi_${crypto.createHash('sha256').update(`${pixelId}\0${eventId}`).digest('hex')}`;
}

export function createCapiRequestBody(
  event: Record<string, unknown>,
  testEventCode?: string
): Record<string, unknown> {
  return {
    data: [event],
    ...(testEventCode ? { test_event_code: testEventCode } : {})
  };
}

export function buildPixelOrderEventId(slug: string, eventName: string, orderId: string): string {
  const cleanSlug = slug.replace(/\.js$/, '').trim();
  const cleanEventName = eventName.trim().toLowerCase();
  const cleanOrderId = orderId.trim();
  if (!cleanSlug || !cleanEventName || !cleanOrderId) {
    throw new Error('Slug, event name, and order ID are required for a stable order event ID');
  }
  return `td_${encodeURIComponent(cleanSlug)}_${cleanEventName}_${encodeURIComponent(cleanOrderId)}`;
}

/**
 * Meta Conversions API (CAPI) Dispatcher & Queue Engine
 * 
 * Handles server-to-server conversion dispatch to Meta Graph API v22.0+,
 * deduplication with browser events via shared `event_id`, and threat-shielded bot suppression.
 */
export class CapiDispatcherService {
  private static readonly GRAPH_API_VERSION = process.env.META_API_VERSION || 'v22.0';
  private static readonly GRAPH_API_HOST = 'https://graph.facebook.com';
  private static readonly MAX_PENDING_PIXEL_LOGS = 10_000;
  private static readonly PIXEL_LOG_BATCH_SIZE = 250;
  private static readonly PIXEL_FLUSH_INTERVAL_MS = 400;
  private static readonly MAX_ASYNC_CAPI_QUEUE = 10_000;
  private static readonly CAPI_CONCURRENCY = 25;

  private static pendingPixelLogs: Array<Record<string, any>> = [];
  private static pixelFlushTimer: NodeJS.Timeout | null = null;
  private static activePixelFlushPromise: Promise<number> | null = null;
  private static pendingCapiTasks: Array<() => Promise<void>> = [];
  private static activeCapiWorkers = 0;
  private static droppedPixelLogs = 0;
  private static droppedCapiTasks = 0;

  static getQueueStats() {
    return {
      pendingPixelLogs: this.pendingPixelLogs.length,
      pendingCapiTasks: this.pendingCapiTasks.length,
      activeCapiWorkers: this.activeCapiWorkers,
      droppedPixelLogs: this.droppedPixelLogs,
      droppedCapiTasks: this.droppedCapiTasks,
    };
  }

  static enqueueLiveDispatch(params: IngestPixelEventParams): boolean {
    if (this.pendingCapiTasks.length >= this.MAX_ASYNC_CAPI_QUEUE) {
      this.droppedCapiTasks += 1;
      return false;
    }
    this.pendingCapiTasks.push(async () => {
      await this.ingestAndDispatch(params);
    });
    this.drainAsyncCapiQueue();
    return true;
  }

  private static drainAsyncCapiQueue(): void {
    while (this.activeCapiWorkers < this.CAPI_CONCURRENCY && this.pendingCapiTasks.length > 0) {
      const task = this.pendingCapiTasks.shift();
      if (!task) break;
      this.activeCapiWorkers += 1;
      void task()
        .catch(() => {})
        .finally(() => {
          this.activeCapiWorkers = Math.max(0, this.activeCapiWorkers - 1);
          if (this.pendingCapiTasks.length > 0) {
            this.drainAsyncCapiQueue();
          }
        });
    }
  }

  static async flushBufferedPixelLogs(): Promise<number> {
    if (this.activePixelFlushPromise) {
      await this.activePixelFlushPromise;
      if (this.pendingPixelLogs.length === 0) return 0;
    }
    const run = async (): Promise<number> => {
      if (this.pixelFlushTimer) {
        clearTimeout(this.pixelFlushTimer);
        this.pixelFlushTimer = null;
      }
      let committed = 0;
      const db = prisma as any;
      while (this.pendingPixelLogs.length > 0) {
        const batch = this.pendingPixelLogs.splice(0, this.PIXEL_LOG_BATCH_SIZE);
        if (typeof db?.trafficPixelLog?.createMany === 'function') {
          let batchOk = false;
          let fallbackRows = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const res = await db.trafficPixelLog.createMany({ data: batch });
              committed += typeof res?.count === 'number' ? res.count : batch.length;
              batchOk = true;
              break;
            } catch (err: any) {
              const code = String(err?.code || '');
              if (code === 'P2002' || code === 'P2003') {
                fallbackRows = true;
                break;
              }
              if (attempt === 0) await new Promise((r) => setTimeout(r, 40));
            }
          }
          if (batchOk) continue;
          if (!fallbackRows) {
            const headroom = Math.max(0, this.MAX_PENDING_PIXEL_LOGS - this.pendingPixelLogs.length);
            if (headroom > 0) this.pendingPixelLogs.unshift(...batch.slice(0, headroom));
            break;
          }
        }
        for (const row of batch) {
          try {
            await prisma.trafficPixelLog.create({ data: row as any });
            committed += 1;
          } catch {}
        }
      }
      return committed;
    };
    this.activePixelFlushPromise = run();
    try {
      return await this.activePixelFlushPromise;
    } finally {
      this.activePixelFlushPromise = null;
    }
  }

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

        const errObj = resJson?.error;
        const msgParts = [errObj?.message, errObj?.error_user_title, errObj?.error_user_msg].filter(
          (v, idx, arr) => typeof v === 'string' && v.trim() && arr.indexOf(v) === idx
        );
        const subcodeSuffix = errObj?.error_subcode ? ` (subcode ${errObj.error_subcode})` : '';
        lastError = (msgParts.length > 0 ? msgParts.join(' — ') : `HTTP ${response.status}`) + subcodeSuffix;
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

  private static queuePixelLog(data: {
    linkId: string;
    userId: string | null;
    platform: string;
    pixelId: string;
    eventId: string;
    eventName: string;
    deliverySource: string;
    browserFired: boolean;
    capiFired: boolean;
    capiStatus: string;
    capiLatencyMs: number;
    isBotFiltered: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
    fbp?: string | null;
    fbc?: string | null;
    gclid?: string | null;
    wbraid?: string | null;
    gbraid?: string | null;
    trafficLogId?: string | null;
    capiErrorReason?: string | null;
    emqFieldCount?: number | null;
    adBlockerDetected?: boolean | null;
  }) {
    if (this.pendingPixelLogs.length >= this.MAX_PENDING_PIXEL_LOGS) {
      this.droppedPixelLogs += 1;
      if (this.droppedPixelLogs === 1 || this.droppedPixelLogs % 1000 === 0) {
        StructuredLogger.warn('capi.pixel_log_overflow_drop', { linkId: data.linkId, pendingCount: this.pendingPixelLogs.length, droppedPixelLogs: this.droppedPixelLogs });
      }
      return;
    }
    this.pendingPixelLogs.push({
      linkId: data.linkId,
      userId: data.userId,
      platform: data.platform,
      pixelId: data.pixelId,
      eventId: data.eventId,
      eventName: data.eventName,
      deliverySource: data.deliverySource,
      browserFired: data.browserFired,
      capiFired: data.capiFired,
      capiStatus: data.capiStatus,
      capiLatencyMs: data.capiLatencyMs,
      isBotFiltered: data.isBotFiltered,
      ipAddress: data.ipAddress || null,
      userAgent: data.userAgent || null,
      fbp: data.fbp || null,
      fbc: data.fbc || null,
      gclid: data.gclid || null,
      wbraid: data.wbraid || null,
      gbraid: data.gbraid || null,
      trafficLogId: data.trafficLogId || null,
      capiErrorReason: data.capiErrorReason || null,
      emqFieldCount: typeof data.emqFieldCount === 'number' ? data.emqFieldCount : null,
      adBlockerDetected: typeof data.adBlockerDetected === 'boolean' ? data.adBlockerDetected : null,
    });
    if (this.pendingPixelLogs.length >= this.PIXEL_LOG_BATCH_SIZE) {
      void this.flushBufferedPixelLogs();
    } else if (!this.pixelFlushTimer) {
      this.pixelFlushTimer = setTimeout(() => {
        this.pixelFlushTimer = null;
        void this.flushBufferedPixelLogs();
      }, this.PIXEL_FLUSH_INTERVAL_MS);
      this.pixelFlushTimer.unref?.();
    }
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
      browserFired = true,
      isBot = false,
      deliverySource,
      optOut,
      originalEventData,
      trafficLogId,
      adBlockerDetected
    } = params;

    const cleanSlug = slug.replace(/\.js$/, '');

    // 1. Resolve Link & Pixel Configuration via L1/Redis SWR cache (avoiding per-event DB queries)
    // Bypass L1 cache when DATABASE_URL is absent (mocked unit tests) or during live test-event verification
    const bypassLinkCache = !process.env.DATABASE_URL?.trim() || Boolean(params.isTestEvent);
    let link = bypassLinkCache
      ? null
      : await TrafficLinksService.getLinkBySlug(cleanSlug).catch(() => null);
    if (!link) {
      link = await prisma.trafficLink.findUnique({
        where: { slug: cleanSlug },
        include: { pixelConfig: true }
      });
    }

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
    const hasMeta = cfg.activePlatform !== 'google' && Boolean(cfg.masterPixelId);
    const hasGoogle = cfg.activePlatform !== 'meta' && Boolean(cfg.googleConversionId);

    if (!hasMeta && !hasGoogle) {
      return {
        success: true,
        eventId,
        capiFired: false,
        isBotFiltered: false
      };
    }

    // 2. Bot Shield Check (Preserve Meta & Google Ads Machine Learning)
    if (isBot && !cfg.fireOnBots) {
      CapiDispatcherService.queuePixelLog({
        linkId: link.id,
        userId: link.userId,
        platform: hasMeta ? 'meta' : 'google',
        pixelId: (hasMeta ? cfg.masterPixelId : cfg.googleConversionId) || 'pixel',
        eventId,
        eventName,
        deliverySource: 'server_capi',
        browserFired: false,
        capiFired: false,
        capiStatus: 'bot_suppressed',
        capiLatencyMs: Date.now() - startTime,
        isBotFiltered: true,
        ipAddress: clientIp,
        userAgent,
        fbp: userData.fbp,
        fbc: userData.fbc,
        gclid: userData.gclid || null,
        wbraid: userData.wbraid || null,
        gbraid: userData.gbraid || null,
        trafficLogId: trafficLogId || null,
        adBlockerDetected: typeof adBlockerDetected === 'boolean' ? adBlockerDetected : null
      });

      return {
        success: true,
        eventId,
        capiFired: false,
        isBotFiltered: true,
        error: 'Event filtered: bot/emulated traffic suppressed'
      };
    }

    // 2b. Record Google Ads Enhanced telemetry whenever Google Tag is active
    if (hasGoogle && cfg.googleConversionId) {
      CapiDispatcherService.queuePixelLog({
        linkId: link.id,
        userId: link.userId,
        platform: 'google',
        pixelId: cfg.googleConversionId,
        eventId,
        eventName,
        deliverySource: deliverySource ? `${deliverySource}_gtag` : 'gtag_enhanced',
        browserFired,
        capiFired: false,
        capiStatus: 'gtag_dispatched',
        capiLatencyMs: 0,
        isBotFiltered: false,
        ipAddress: clientIp,
        userAgent,
        fbp: userData.fbp,
        fbc: userData.fbc,
        gclid: userData.gclid || null,
        wbraid: userData.wbraid || null,
        gbraid: userData.gbraid || null,
        trafficLogId: trafficLogId || null,
        adBlockerDetected: typeof adBlockerDetected === 'boolean' ? adBlockerDetected : null
      });
    }

    if (!hasMeta || !cfg.masterPixelId) {
      return {
        success: true,
        eventId,
        browserFired,
        capiFired: false,
        isBotFiltered: false
      };
    }

    // 3. Verify CAPI is enabled and has destinations; still persist browser pixel events for dashboard visibility
    const effectiveMasterEventNames = (cfg as any).capiSendAllEvents === false
      ? cfg.masterCapiEventNames
      : ['*'];
    const destinations = cfg.enableCapi
      ? selectCapiDestinations(
          cfg.masterPixelId,
          cfg.capiTokenEnc,
          effectiveMasterEventNames,
          cfg.capiDestinations,
          eventName,
          cfg.testEventCode
        )
      : [];

    if (!cfg.enableCapi || destinations.length === 0) {
      CapiDispatcherService.queuePixelLog({
        linkId: link.id,
        userId: link.userId,
        platform: 'meta',
        pixelId: cfg.masterPixelId,
        eventId,
        eventName,
        deliverySource: deliverySource || 'browser_pixel',
        browserFired,
        capiFired: false,
        capiStatus: !cfg.enableCapi ? 'browser_only' : 'no_capi_token',
        capiLatencyMs: Date.now() - startTime,
        isBotFiltered: false,
        ipAddress: clientIp,
        userAgent,
        fbp: userData.fbp,
        fbc: userData.fbc,
        gclid: userData.gclid || null,
        wbraid: userData.wbraid || null,
        gbraid: userData.gbraid || null,
        trafficLogId: trafficLogId || null,
        adBlockerDetected: typeof adBlockerDetected === 'boolean' ? adBlockerDetected : null
      });

      return {
        success: true,
        eventId,
        browserFired,
        capiFired: false,
        isBotFiltered: false
      };
    }

    const readyDestinations = destinations.map((destination) => ({
      ...destination,
      accessToken: PixelManagerService.decryptToken(destination.tokenEnc)
    }));

    // Assemble the shared normalized event payload once for all selected datasets.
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
      gender: userData.gender,
      dob: userData.dob,
      subscriptionId: userData.subscriptionId,
      ipAddress: clientIp,
      userAgent,
      fbp: userData.fbp,
      fbc: userData.fbc
    });

    const configuredFields = Array.isArray((cfg as any).capiUserDataFields) && (cfg as any).capiUserDataFields.length > 0
      ? (cfg as any).capiUserDataFields as string[]
      : ['*'];
    const sendAllFields = configuredFields.includes('*');
    const filteredUserData: CapiUserData = sendAllFields
      ? normalizedUserData
      : (Object.fromEntries(
          Object.entries(normalizedUserData).filter(([fieldKey]) => configuredFields.includes(fieldKey))
        ) as CapiUserData);
    const userDataKeysSent = Object.keys(filteredUserData);

    const rawSourceUrl = (eventSourceUrl || link.fallbackUrl || '').trim();
    let validSourceUrl: string | undefined;
    if (rawSourceUrl) {
      try {
        const parsed = new URL(rawSourceUrl.startsWith('http') ? rawSourceUrl : `https://${rawSourceUrl}`);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          validSourceUrl = parsed.toString();
        }
      } catch {
        validSourceUrl = undefined;
      }
    }

    const eventPayload: any = {
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      // Prefer the real event URL; fall back to the link's configured
      // destination rather than a fabricated domain, which would lower Event
      // Match Quality and risk Meta rejecting the event.
      ...(validSourceUrl ? { event_source_url: validSourceUrl } : {}),
      action_source: 'website',
      user_data: filteredUserData,
      custom_data: customData,
      ...(optOut !== undefined ? { opt_out: optOut } : {}),
      ...(originalEventData ? { original_event_data: originalEventData } : {})
    };

    const requestBody = createCapiRequestBody(eventPayload);
    if (cfg.enableLdu) {
      requestBody.data_processing_options = ['LDU'];
      const country = (userData.country || geoCountry || '').trim().toLowerCase();
      const isUnitedStates = ['us', 'usa', 'united states', 'united states of america'].includes(country);
      const state = (userData.state || '').trim().toLowerCase();
      requestBody.data_processing_options_country = isUnitedStates ? 1 : 0;
      requestBody.data_processing_options_state =
        isUnitedStates && (state === 'ca' || state === 'california') ? 1000 : 0;
    }

    const destinationResults: NonNullable<CapiDispatchResult['destinationResults']> = [];
    const isTestEvent = params.isTestEvent === true || Boolean(params.testEventCode);
    for (const destination of readyDestinations) {
      const latencyStart = Date.now();
      const targetTestEventCode = isTestEvent
        ? destination.pixelId === cfg.masterPixelId
          ? params.testEventCode || cfg.testEventCode
          : destination.testEventCode
        : undefined;
      if (isTestEvent && !targetTestEventCode) {
        destinationResults.push({
          pixelId: destination.pixelId,
          success: true,
          capiFired: false,
          skipped: true,
          error: 'No Test Event Code is configured for this dataset'
        });
        continue;
      }
      if (!destination.accessToken) {
        destinationResults.push({
          pixelId: destination.pixelId,
          success: false,
          capiFired: false,
          error: 'Meta CAPI access token could not be decrypted'
        });
        continue;
      }
      const receiptEventId = buildCapiReceiptEventId(destination.pixelId, eventId);
      let receiptClaim = await PixelEventReceiptService.claim(link.id, receiptEventId);

      if (receiptClaim === 'claimed') {
        const legacySuccess = await prisma.trafficPixelLog.findFirst({
          where: { linkId: link.id, eventId, pixelId: destination.pixelId, capiFired: true },
          select: { capiStatus: true }
        });
        if (legacySuccess) {
          await PixelEventReceiptService.finish(
            link.id,
            receiptEventId,
            'succeeded',
            legacySuccess.capiStatus || 'success'
          );
          receiptClaim = 'duplicate';
        }
      }

      if (receiptClaim !== 'claimed') {
        const duplicateSucceeded = receiptClaim === 'duplicate';
        destinationResults.push({
          pixelId: destination.pixelId,
          success: true,
          capiFired: duplicateSucceeded,
          skipped: true,
          eventsReceived: 0,
          latencyMs: Date.now() - latencyStart,
          ...(duplicateSucceeded ? {} : { error: 'A dispatch for this destination is already in progress.' })
        });
        CapiDispatcherService.queuePixelLog({
          linkId: link.id,
          userId: link.userId,
          platform: 'meta',
          pixelId: destination.pixelId,
          eventId,
          eventName,
          deliverySource: 'hybrid_dedup',
          browserFired,
          capiFired: false,
          capiStatus: duplicateSucceeded ? 'deduplicated' : 'dedup_in_progress',
          capiLatencyMs: Date.now() - latencyStart,
          isBotFiltered: false,
          ipAddress: clientIp || null,
          userAgent: userAgent || null,
          fbp: userData.fbp || null,
          fbc: userData.fbc || null
        });
        continue;
      }

      const targetUrl = `${this.GRAPH_API_HOST}/${this.GRAPH_API_VERSION}/${destination.pixelId}/events?access_token=${encodeURIComponent(destination.accessToken)}`;
      const targetBody = createCapiRequestBody(eventPayload, targetTestEventCode);
      if (cfg.enableLdu) {
        targetBody.data_processing_options = requestBody.data_processing_options;
        targetBody.data_processing_options_country = requestBody.data_processing_options_country;
        targetBody.data_processing_options_state = requestBody.data_processing_options_state;
      }
      const dispatch = await this.postToMetaWithRetry(targetUrl, targetBody);
      const capiStatus = dispatch.ok ? 'success' : dispatch.status ? 'failed' : 'network_error';
      const latencyMs = Date.now() - latencyStart;

      await PixelEventReceiptService.finish(
        link.id,
        receiptEventId,
        dispatch.ok ? 'succeeded' : 'failed',
        capiStatus
      );

      destinationResults.push({
        pixelId: destination.pixelId,
        success: dispatch.ok,
        capiFired: dispatch.ok,
        eventsReceived: dispatch.ok ? dispatch.eventsReceived || 1 : 0,
        error: dispatch.ok ? undefined : dispatch.error || 'Meta API dispatch failed',
        latencyMs
      });

      CapiDispatcherService.queuePixelLog({
        linkId: link.id,
        userId: link.userId,
        platform: 'meta',
        pixelId: destination.pixelId,
        eventId,
        eventName,
        deliverySource: deliverySource || (destination.pixelId === cfg.masterPixelId ? 'hybrid_dedup' : 'capi_fanout'),
        browserFired,
        capiFired: dispatch.ok,
        capiStatus,
        capiErrorReason: dispatch.ok ? null : (dispatch.error ? String(dispatch.error).slice(0, 240) : 'Meta API dispatch failed'),
        emqFieldCount: userDataKeysSent.length,
        capiLatencyMs: latencyMs,
        isBotFiltered: false,
        ipAddress: clientIp || null,
        userAgent: userAgent || null,
        fbp: userData.fbp || null,
        fbc: userData.fbc || null,
        gclid: userData.gclid || null,
        wbraid: userData.wbraid || null,
        gbraid: userData.gbraid || null,
        trafficLogId: trafficLogId || null,
        adBlockerDetected: typeof adBlockerDetected === 'boolean' ? adBlockerDetected : null
      });
    }

    const latencyMs = Date.now() - startTime;
    const capiFired = destinationResults.some((result) => result.capiFired);
    const allSucceeded = destinationResults.every((result) => result.success);
    const eventsReceived = destinationResults.reduce((total, result) => total + (result.eventsReceived || 0), 0);
    const errors = destinationResults
      .filter((result) => !result.success && result.error)
      .map((result) => `${result.pixelId}: ${result.error}`);

    return {
      success: allSucceeded,
      eventId,
      browserFired,
      capiFired,
      isBotFiltered: false,
      eventsReceived,
      latencyMs,
      userDataKeysSent,
      ...(isTestEvent ? { testEventCodeUsed: params.testEventCode || cfg.testEventCode || undefined } : {}),
      error: errors.length ? errors.join('; ') : undefined,
      destinationResults
    };
  }
}
