import { prisma, requestContext } from '@workspace/db';
import { paginateWithCursor } from '@workspace/backend-infra';
import { AttributionClassifier } from '../evaluator/attribution-classifier';
import { StructuredLogger } from '../utils/structured-logger';
import { mergeSessionJourneys, sanitizeJourneyPayload } from '../utils/journey-sanitizer';
import { 
  EvaluationResult, 
  ExtractedSignals, 
  TrafficAnalyticsQueryOptions, 
  LinkAnalyticsResponse,
  TrafficAnalyticsKPIs,
  TrafficTimeseriesPoint,
  TrafficCloakingReason,
  TrafficCountryStat,
  TrafficBreakdownItem,
  TrafficSourceStat,
  TrafficIspStat,
  TrafficRuleDeliveryStat,
  TrafficHeatmapCell,
  TrafficGeoCityStat,
  AnalyticsTimeRange
} from '../types';

const db = prisma as any;

const COUNTRY_NAMES: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  IN: 'India',
  BR: 'Brazil',
  IT: 'Italy',
  ES: 'Spain',
  NL: 'Netherlands',
  MX: 'Mexico',
  JP: 'Japan',
  SG: 'Singapore',
  AE: 'United Arab Emirates',
  SE: 'Sweden',
  CH: 'Switzerland',
  NZ: 'New Zealand',
  ZA: 'South Africa',
  PH: 'Philippines',
  ID: 'Indonesia',
  VN: 'Vietnam',
  PK: 'Pakistan',
  NG: 'Nigeria',
  KE: 'Kenya',
  EG: 'Egypt',
  SA: 'Saudi Arabia',
  TR: 'Turkey',
  PL: 'Poland',
  BE: 'Belgium',
  AT: 'Austria',
  IE: 'Ireland',
  NO: 'Norway',
  DK: 'Denmark',
  FI: 'Finland',
  PT: 'Portugal',
  GR: 'Greece',
  CZ: 'Czech Republic',
  RO: 'Romania',
  HU: 'Hungary',
  IL: 'Israel',
  TH: 'Thailand',
  MY: 'Malaysia',
  KR: 'South Korea',
  HK: 'Hong Kong',
  TW: 'Taiwan',
  AR: 'Argentina',
  CO: 'Colombia',
  CL: 'Chile',
  PE: 'Peru',
  UA: 'Ukraine',
};

function getCountryFlag(code?: string | null): string {
  if (!code || typeof code !== 'string' || code.length !== 2) return '🌐';
  const upper = code.toUpperCase();
  if (upper === 'XX' || upper === 'UN') return '🌐';
  try {
    return String.fromCodePoint(...[...upper].map(c => 127397 + c.charCodeAt(0)));
  } catch {
    return '🌐';
  }
}

function getCountryName(code?: string | null): string {
  if (!code || typeof code !== 'string') return 'Unknown';
  const upper = code.toUpperCase();
  return COUNTRY_NAMES[upper] || upper;
}

function computeDateRange(timeRange: AnalyticsTimeRange = 'today', customStart?: string | Date, customEnd?: string | Date) {
  const now = new Date();
  let start: Date;
  let end: Date = new Date(now);

  let prevStart: Date;
  let prevEnd: Date;

  switch (timeRange) {
    case 'today': {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const diffMs = end.getTime() - start.getTime();
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
      break;
    }
    case 'yesterday': {
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      start = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0, 0);
      end = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59, 999);
      
      const dayBefore = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate() - 1);
      prevStart = new Date(dayBefore.getFullYear(), dayBefore.getMonth(), dayBefore.getDate(), 0, 0, 0, 0);
      prevEnd = new Date(dayBefore.getFullYear(), dayBefore.getMonth(), dayBefore.getDate(), 23, 59, 59, 999);
      break;
    }
    case '24h': {
      start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      prevEnd = new Date(start.getTime());
      prevStart = new Date(prevEnd.getTime() - 24 * 60 * 60 * 1000);
      break;
    }
    case '7d': {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      prevEnd = new Date(start.getTime());
      prevStart = new Date(prevEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    }
    case '30d': {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      prevEnd = new Date(start.getTime());
      prevStart = new Date(prevEnd.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    }
    case 'this_month': {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const diffMs = end.getTime() - start.getTime();
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
      break;
    }
    case 'all': {
      start = new Date(0); // All time from epoch
      end = new Date(now);
      prevStart = new Date(0);
      prevEnd = new Date(0);
      break;
    }
    case 'custom': {
      start = customStart ? new Date(customStart) : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      end = customEnd ? new Date(customEnd) : new Date(now);
      const diffMs = Math.max(end.getTime() - start.getTime(), 60000);
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
      break;
    }
    default: {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const diffMs = end.getTime() - start.getTime();
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
      break;
    }
  }

  return { start, end, prevStart, prevEnd };
}

export class TrafficAnalyticsService {
  private static resolveUserId(providedUserId?: string): string | undefined {
    const id = providedUserId || requestContext.getStore()?.userId;
    return typeof id === 'string' && id.trim() ? id.trim() : undefined;
  }

  private static requireUserId(providedUserId?: string): string {
    const userId = this.resolveUserId(providedUserId);
    if (!userId) {
      throw new Error('Unauthorized: userId is required');
    }
    return userId;
  }

  // Write-behind batched ingestion state for enterprise PHP/Edge click throughput (tuned for 512MB+ containers)
  private static readonly LOG_BATCH_SIZE = 500;
  private static readonly LOG_FLUSH_INTERVAL_MS = 400;
  private static readonly MAX_PENDING_LOGS = 10_000;
  private static readonly MAX_VISITOR_CACHE = 25_000;
  private static readonly BURST_WINDOW_MS = 10 * 60 * 1000;

  private static pendingLogs: Array<{
    data: Record<string, any>;
    linkId: string;
    ruleId: string | null;
  }> = [];
  private static visitorTrackingCache = new Map<string, { windowStartMs: number; countInWindow: number }>();
  private static flushTimer: NodeJS.Timeout | null = null;
  private static activeFlushPromise: Promise<number> | null = null;
  private static totalEnqueued = 0;
  private static totalFlushed = 0;
  private static totalBatches = 0;
  private static droppedLogs = 0;
  private static flushErrors = 0;
  private static lastFlushMs = 0;
  private static lastFlushAt: string | null = null;

  private static buildTrafficLogPayload(
    linkId: string,
    result: EvaluationResult,
    signals: ExtractedSignals,
    attr: ReturnType<typeof AttributionClassifier.classifySource>,
    visitorHash: string,
    isUnique: boolean,
    fraudScore: number,
    userId?: string,
    extra?: { visitSessionId?: string; externalId?: string; sessionJourneyJson?: unknown; visitNumber?: number; adBlockerDetected?: boolean }
  ) {
    const decision = !result.isFallback ? 'target' : 'safe';
    const fallbackStatus =
      result.actionType === 'redirect_301'
        ? 301
        : result.actionType === 'redirect_307'
          ? 307
          : (result.actionType === 'proxy_safe_page' ||
              result.actionType === 'proxy_target_offer' ||
              result.actionType === 'rewrite' ||
              result.actionType === 'js_replace' ||
              (result.actionType as string) === 'direct_pixel')
            ? 200
            : 302;
    return {
      linkId,
      userId: userId || null,
      ruleId: result.matchedRuleId,
      timestamp: new Date(),
      ipAddress: signals.ipAddress,
      country: signals.country,
      region: signals.region || null,
      city: signals.city,
      postalCode: signals.postalCode || null,
      timezone: signals.timezone || null,
      clientTimezone: signals.clientTimezone || null,
      hasTimezoneDelta: Boolean(signals.hasTimezoneDelta),
      deviceType: signals.deviceType,
      deviceModel: signals.deviceModel || null,
      os: signals.os,
      osVersion: signals.osVersion || null,
      browser: signals.browser,
      browserVersion: signals.browserVersion || null,
      userAgent: signals.userAgent,
      language: signals.language || null,
      referrer: signals.referrer,
      referrerDomain: attr.referrerDomain,
      trafficChannel: attr.trafficChannel,
      adNetwork: attr.adNetwork || null,
      clickId: attr.clickId,
      clickIdType: attr.clickIdType,
      utmSource: attr.utmSource,
      utmMedium: attr.utmMedium,
      utmCampaign: attr.utmCampaign,
      utmContent: attr.utmContent,
      utmTerm: attr.utmTerm,
      utmId: attr.utmId,
      adId: attr.adId,
      adsetId: attr.adsetId,
      campaignId: attr.campaignId,
      queryParamsJson: attr.queryParamsJson ?? undefined,
      isBot: signals.isBot,
      botName: signals.botName || null,
      isSpyService: Boolean(signals.isSpyService),
      spyServiceName: signals.spyServiceName || null,
      isVpn: Boolean(signals.isVpn),
      vpnReason: signals.vpnReason || null,
      isTor: Boolean(signals.isTor),
      isWebdriver: Boolean(signals.isWebdriver),
      networkType: signals.networkType || 'unknown',
      asn: signals.asn || null,
      asnOrg: signals.asnOrg || null,
      isp: signals.isp || null,
      gpuRenderer: signals.gpuRenderer || null,
      touchPoints: signals.touchPoints !== undefined ? signals.touchPoints : null,
      screenWidth: signals.screenWidth !== undefined ? signals.screenWidth : null,
      screenHeight: signals.screenHeight !== undefined ? signals.screenHeight : null,
      viewportWidth: signals.viewportWidth !== undefined ? signals.viewportWidth : null,
      viewportHeight: signals.viewportHeight !== undefined ? signals.viewportHeight : null,
      devicePixelRatio: signals.devicePixelRatio !== undefined ? signals.devicePixelRatio : null,
      connectionEffectiveType: signals.connectionEffectiveType || null,
      connectionDownlink: signals.connectionDownlink !== undefined ? signals.connectionDownlink : null,
      connectionRtt: signals.connectionRtt !== undefined ? signals.connectionRtt : null,
      deviceMemory: signals.deviceMemory !== undefined ? signals.deviceMemory : null,
      hardwareConcurrency: signals.hardwareConcurrency !== undefined ? signals.hardwareConcurrency : null,
      landingUrl: signals.landingUrl || null,
      pageTitle: signals.pageTitle || null,
      secFetchSite: signals.secFetchSite || null,
      secFetchMode: signals.secFetchMode || null,
      secFetchDest: signals.secFetchDest || null,
      batteryLevel: signals.batteryLevel !== undefined ? signals.batteryLevel : null,
      isEmulated: signals.isEmulated || false,
      isPrefetch: Boolean(signals.isPrefetch),
      ipTrustSource: signals.ipTrustSource || null,
      riskClassification: result.assessment?.classification || null,
      riskConfidence: result.assessment?.confidence ?? null,
      isFallback: result.isFallback,
      decision,
      actionType: result.actionType || null,
      matchedRuleName: result.matchedRuleName || (result.threatBlocked ? 'Threat Shield Block' : (result.warmupBlocked ? 'DSP Warmup Lock' : null)),
      threatReason: result.threatReason || null,
      threatFeedMatched: result.threatFeedMatched || null,
      integrationMethod: signals.integrationMethod || null,
      entryDomain: signals.entryDomain || null,
      requestPath: signals.requestPath || null,
      visitorHash,
      isUnique,
      visitNumber: extra?.visitNumber ?? (isUnique ? 1 : 2),
      adBlockerDetected: typeof extra?.adBlockerDetected === 'boolean' ? extra.adBlockerDetected : null,
      fraudScore,
      deviceBrand: signals.deviceBrand || null,
      connectionType: signals.connectionType || signals.networkType || null,
      requestType: signals.requestType || null,
      filterPassedCount: result.filterPassedCount ?? null,
      filterTotalCount: result.filterTotalCount ?? null,
      filterSummary: result.filterSummary || null,
      filterEvaluations: result.filterEvaluations ?? undefined,
      visitSessionId: extra?.visitSessionId || signals.visitSessionId || null,
      externalId: extra?.externalId || signals.externalId || null,
      sessionJourneyJson: extra?.sessionJourneyJson
        ? sanitizeJourneyPayload(extra.sessionJourneyJson, extra.visitSessionId || signals.visitSessionId || 'default') ?? undefined
        : undefined,
      destinationUrl: result.destinationUrl,
      responseStatus: result.responseStatus || fallbackStatus,
      latencyMs: result.evaluationLatencyMs
    };
  }

  private static trackVisitorInMemory(linkId: string, visitorHash: string): { isUnique: boolean; isHighBurstRepeat: boolean; visitNumber: number } {
    const cacheKey = `${linkId}:${visitorHash}`;
    const now = Date.now();
    const existing = this.visitorTrackingCache.get(cacheKey);
    if (!existing) {
      if (this.visitorTrackingCache.size >= this.MAX_VISITOR_CACHE) {
        const oldestKey = this.visitorTrackingCache.keys().next().value;
        if (oldestKey !== undefined) {
          this.visitorTrackingCache.delete(oldestKey);
        }
      }
      this.visitorTrackingCache.set(cacheKey, { windowStartMs: now, countInWindow: 1 });
      return { isUnique: true, isHighBurstRepeat: false, visitNumber: 1 };
    }

    // Refresh LRU order in O(1)
    this.visitorTrackingCache.delete(cacheKey);
    if (now - existing.windowStartMs <= this.BURST_WINDOW_MS) {
      existing.countInWindow += 1;
    } else {
      existing.windowStartMs = now;
      existing.countInWindow = 2;
    }
    this.visitorTrackingCache.set(cacheKey, existing);
    return {
      isUnique: false,
      isHighBurstRepeat: existing.countInWindow >= 5,
      visitNumber: existing.countInWindow,
    };
  }

  /**
   * Non-blocking write-behind enqueue for high-throughput public routing & PHP edge hits.
   * Converts 4-5 per-request DB roundtrips into batched `createMany` + aggregated counter updates.
   */
  static enqueueTrafficLog(
    linkId: string,
    result: EvaluationResult,
    signals: ExtractedSignals,
    userId?: string,
    extra?: { visitSessionId?: string; externalId?: string; sessionJourneyJson?: unknown; adBlockerDetected?: boolean }
  ): boolean {
    try {
      this.totalEnqueued += 1;
      if (this.pendingLogs.length >= this.MAX_PENDING_LOGS) {
        this.droppedLogs += 1;
        if (this.droppedLogs === 1 || this.droppedLogs % 1000 === 0) {
          StructuredLogger.warn('analytics.queue_overflow_drop', {
            linkId,
            tenantId: userId,
            pendingCount: this.pendingLogs.length,
            droppedLogs: this.droppedLogs,
          });
        }
        return false;
      }

      const attr = AttributionClassifier.classifySource(signals);
      const visitorHash = AttributionClassifier.computeVisitorHash(linkId, signals.ipAddress, signals.userAgent);
      const { isUnique, isHighBurstRepeat, visitNumber } = this.trackVisitorInMemory(linkId, visitorHash);
      const fraudScore = AttributionClassifier.computeFraudScore(signals, isHighBurstRepeat);
      const data = this.buildTrafficLogPayload(linkId, result, signals, attr, visitorHash, isUnique, fraudScore, userId, {
        ...extra,
        visitNumber,
      });

      this.pendingLogs.push({
        data,
        linkId,
        ruleId: result.matchedRuleId || null,
      });

      if (this.pendingLogs.length >= this.LOG_BATCH_SIZE) {
        void this.flushBufferedLogs();
      } else if (!this.flushTimer) {
        this.flushTimer = setTimeout(() => {
          this.flushTimer = null;
          void this.flushBufferedLogs();
        }, this.LOG_FLUSH_INTERVAL_MS);
        this.flushTimer.unref?.();
      }
      return true;
    } catch (error: any) {
      StructuredLogger.error(
        'analytics.enqueue_traffic_log_error',
        { linkId, tenantId: userId, errorCategory: 'INTERNAL_ERROR' },
        error?.message || 'Error enqueueing traffic log'
      );
      return false;
    }
  }

  /**
   * Drains all currently queued logs to PostgreSQL using batched `createMany`
   * and aggregated per-link / per-rule counter increments. Safe under concurrent callers.
   */
  static async flushBufferedLogs(): Promise<number> {
    if (this.activeFlushPromise) {
      await this.activeFlushPromise;
      if (this.pendingLogs.length === 0) return 0;
    }

    const runFlush = async (): Promise<number> => {
      if (this.flushTimer) {
        clearTimeout(this.flushTimer);
        this.flushTimer = null;
      }

      let totalCommitted = 0;
      while (this.pendingLogs.length > 0) {
        const batch = this.pendingLogs.splice(0, this.LOG_BATCH_SIZE);
        const linkIncrements = new Map<string, number>();
        const ruleIncrements = new Map<string, number>();
        const createPayloads = batch.map((item) => {
          linkIncrements.set(item.linkId, (linkIncrements.get(item.linkId) || 0) + 1);
          if (item.ruleId) {
            ruleIncrements.set(item.ruleId, (ruleIncrements.get(item.ruleId) || 0) + 1);
          }
          return item.data;
        });

        let insertedCount = 0;
        let usedFallback = false;
        let deferredTransient = false;
        const recoveredLinkIncrements = new Map<string, number>();
        const recoveredRuleIncrements = new Map<string, number>();

        if (typeof db?.trafficLog?.createMany === 'function') {
          const tFlush0 = performance.now();
          let lastErr: any = null;
          let batchSucceeded = false;

          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await db.trafficLog.createMany({ data: createPayloads });
              insertedCount = typeof res?.count === 'number' ? res.count : batch.length;
              this.lastFlushMs = Math.round((performance.now() - tFlush0) * 100) / 100;
              this.lastFlushAt = new Date().toISOString();
              batchSucceeded = true;
              break;
            } catch (batchErr: any) {
              lastErr = batchErr;
              const msg = String(batchErr?.message || '');
              const code = String(batchErr?.code || '');
              const isRowConstraint = code === 'P2003' || code === 'P2002' || /foreign key|unique constraint/i.test(msg);
              const isOfflineMock = /not a function/i.test(msg);
              if (isRowConstraint || isOfflineMock) {
                if (isRowConstraint) {
                  this.flushErrors += 1;
                  StructuredLogger.error(
                    'analytics.flush_batch_error',
                    { errorCategory: 'DATABASE_FAILURE', batchSize: batch.length },
                    msg || 'Row constraint error during batched TrafficLog flush; falling back to per-row recovery'
                  );
                }
                usedFallback = true;
                break;
              }
              if (attempt < 2) {
                await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
              }
            }
          }

          if (!batchSucceeded && !usedFallback) {
            this.flushErrors += 1;
            const errMsg = String(lastErr?.message || '');
            const errCode = String(lastErr?.code || '');
            const isTransientDbDrop =
              errCode === 'P1001' ||
              errCode === 'P1017' ||
              errCode === 'P2024' ||
              /server has closed|econnreset|econnrefused|etimedout|connection pool|connection/i.test(errMsg);

            if (isTransientDbDrop) {
              // Avoid turning a transient socket drop into 500 blocking sequential queries; re-queue within capacity
              const headroom = Math.max(0, this.MAX_PENDING_LOGS - this.pendingLogs.length);
              if (headroom > 0) {
                this.pendingLogs.unshift(...batch.slice(0, headroom));
                if (batch.length > headroom) {
                  this.droppedLogs += batch.length - headroom;
                }
              } else {
                this.droppedLogs += batch.length;
              }
              deferredTransient = true;
              StructuredLogger.error(
                'analytics.flush_batch_error',
                { errorCategory: 'DATABASE_FAILURE', batchSize: batch.length },
                errMsg || 'Transient PostgreSQL failure during batched TrafficLog flush; batch deferred'
              );
              break;
            }

            usedFallback = true;
            StructuredLogger.error(
              'analytics.flush_batch_error',
              { errorCategory: 'DATABASE_FAILURE', batchSize: batch.length },
              errMsg || 'Batched TrafficLog retry failed; falling back to isolated per-row recovery'
            );
          }
        } else {
          usedFallback = true;
        }

        if (deferredTransient) {
          break;
        }

        if (usedFallback) {
          // Isolate any single deleted/invalid foreign-key row or test-mock without createMany
          for (const item of batch) {
            try {
              await db.trafficLog.create({ data: item.data });
              insertedCount += 1;
              recoveredLinkIncrements.set(item.linkId, (recoveredLinkIncrements.get(item.linkId) || 0) + 1);
              if (item.ruleId) {
                recoveredRuleIncrements.set(item.ruleId, (recoveredRuleIncrements.get(item.ruleId) || 0) + 1);
              }
            } catch {
              // Skip orphaned row whose parent link/rule was deleted mid-flight
            }
          }
          linkIncrements.clear();
          recoveredLinkIncrements.forEach((v, k) => linkIncrements.set(k, v));
          ruleIncrements.clear();
          recoveredRuleIncrements.forEach((v, k) => ruleIncrements.set(k, v));
        }

        if (insertedCount > 0) {
          const counterUpdates: Array<() => Promise<unknown>> = [];
          for (const [lId, count] of linkIncrements.entries()) {
            counterUpdates.push(() =>
              db.trafficLink.update({
                where: { id: lId },
                data: { totalClicks: { increment: count } }
              }).catch(() => null)
            );
          }
          for (const [rId, count] of ruleIncrements.entries()) {
            counterUpdates.push(() =>
              db.trafficRule.update({
                where: { id: rId },
                data: { matchCount: { increment: count } }
              }).catch(() => null)
            );
          }
          // Bound counter update concurrency to protect Prisma connection pool during multi-link bursts
          for (let i = 0; i < counterUpdates.length; i += 5) {
            await Promise.all(counterUpdates.slice(i, i + 5).map((fn) => fn()));
          }
          totalCommitted += insertedCount;
          this.totalFlushed += insertedCount;
          this.totalBatches += 1;
        }
      }

      return totalCommitted;
    };

    this.activeFlushPromise = runFlush();
    try {
      return await this.activeFlushPromise;
    } finally {
      this.activeFlushPromise = null;
    }
  }

  static getIngestionStats() {
    return {
      pendingCount: this.pendingLogs.length,
      maxBufferSize: this.MAX_PENDING_LOGS,
      batchSize: this.LOG_BATCH_SIZE,
      flushIntervalMs: this.LOG_FLUSH_INTERVAL_MS,
      visitorCacheSize: this.visitorTrackingCache.size,
      maxVisitorCacheSize: this.MAX_VISITOR_CACHE,
      totalEnqueued: this.totalEnqueued,
      totalFlushed: this.totalFlushed,
      totalBatches: this.totalBatches,
      droppedLogs: this.droppedLogs,
      flushErrors: this.flushErrors,
      lastFlushMs: this.lastFlushMs,
      lastFlushAt: this.lastFlushAt,
      isFlushing: Boolean(this.activeFlushPromise),
    };
  }

  static async recordTrafficLog(
    linkId: string,
    result: EvaluationResult,
    signals: ExtractedSignals,
    userId?: string,
    extra?: { visitSessionId?: string; externalId?: string; sessionJourneyJson?: unknown }
  ) {
    try {
      const attr = AttributionClassifier.classifySource(signals);
      const visitorHash = AttributionClassifier.computeVisitorHash(linkId, signals.ipAddress, signals.userAgent);

      // Indexed uniqueness & burst-repeat probe (used by synchronous/test callers)
      let isUnique = true;
      let isHighBurstRepeat = false;
      try {
        const tenMinAgo = new Date(Date.now() - this.BURST_WINDOW_MS);
        const [priorExists, burstCount] = await Promise.all([
          db.trafficLog.findFirst({
            where: { linkId, visitorHash },
            select: { id: true }
          }),
          db.trafficLog.count({
            where: { linkId, visitorHash, timestamp: { gte: tenMinAgo } }
          })
        ]);
        isUnique = !priorExists;
        isHighBurstRepeat = burstCount >= 5;
      } catch {
        // Non-fatal fallback
      }

      const fraudScore = AttributionClassifier.computeFraudScore(signals, isHighBurstRepeat);
      const payload = this.buildTrafficLogPayload(linkId, result, signals, attr, visitorHash, isUnique, fraudScore, userId, extra);

      // 1. Create full forensic log record
      const log = await db.trafficLog.create({
        data: payload
      });

      // 2. Increment click counters
      await db.trafficLink.update({
        where: { id: linkId },
        data: { totalClicks: { increment: 1 } }
      });

      if (result.matchedRuleId) {
        await db.trafficRule.update({
          where: { id: result.matchedRuleId },
          data: { matchCount: { increment: 1 } }
        });
      }

      return log;
    } catch (error: any) {
      StructuredLogger.error(
        'analytics.record_traffic_log_error',
        {
          linkId,
          tenantId: userId,
          decisionId: result?.matchedRuleId || undefined,
          classification: result?.assessment?.classification,
          datasetVersion: result?.assessment?.datasetVersion,
          errorCategory: 'DATABASE_FAILURE',
        },
        error?.message || 'Error recording traffic log'
      );
      return null;
    }
  }

  /**
   * Asynchronously attaches or merges redacted visitor behavioral journey
   * telemetry (scroll depth, stops, dwell time, CTA clicks, form inputs)
   * onto the active TrafficLog entry for Offer Analytics replay.
   */
  static async recordJourneyTelemetry(params: {
    linkId: string;
    visitSessionId?: string;
    visitorHash?: string;
    externalId?: string;
    journey: unknown;
  }) {
    try {
      const sanitized = sanitizeJourneyPayload(params.journey, params.visitSessionId || 'default');
      if (!sanitized && !params.externalId) return null;

      const findTargetRow = async () => {
        let row: any = null;
        if (params.visitSessionId) {
          row = await db.trafficLog.findFirst({
            where: { linkId: params.linkId, visitSessionId: params.visitSessionId },
            orderBy: { timestamp: 'desc' },
            select: { id: true, sessionJourneyJson: true, externalId: true }
          });
        }
        if (!row && params.visitorHash) {
          const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);
          row = await db.trafficLog.findFirst({
            where: { linkId: params.linkId, visitorHash: params.visitorHash, timestamp: { gte: thirtyMinAgo } },
            orderBy: { timestamp: 'desc' },
            select: { id: true, sessionJourneyJson: true, externalId: true }
          });
        }
        return row;
      };

      let targetRow = await findTargetRow();
      if (!targetRow) {
        await new Promise((r) => setTimeout(r, 450));
        targetRow = await findTargetRow();
      }
      if (!targetRow) return null;

      const merged = sanitized
        ? mergeSessionJourneys(targetRow.sessionJourneyJson, sanitized, sanitized.visitSessionId)
        : targetRow.sessionJourneyJson;

      const activeDwellMs =
        typeof (merged as any)?.activeDwellMs === 'number' && Number.isFinite((merged as any).activeDwellMs)
          ? Math.max(0, Math.round((merged as any).activeDwellMs))
          : undefined;
      const maxScrollDepthPct =
        typeof (merged as any)?.maxScrollDepthPct === 'number' && Number.isFinite((merged as any).maxScrollDepthPct)
          ? Math.min(100, Math.max(0, Math.round((merged as any).maxScrollDepthPct)))
          : undefined;
      const ctaClickCount =
        typeof (merged as any)?.ctaClickCount === 'number' && Number.isFinite((merged as any).ctaClickCount)
          ? Math.max(0, Math.round((merged as any).ctaClickCount))
          : (Array.isArray((merged as any)?.ctaClicks) ? (merged as any).ctaClicks.length : undefined);

      const updated = await db.trafficLog.update({
        where: { id: targetRow.id },
        data: {
          ...(params.visitSessionId ? { visitSessionId: params.visitSessionId } : {}),
          ...(params.externalId || targetRow.externalId ? { externalId: params.externalId || targetRow.externalId } : {}),
          ...(merged ? { sessionJourneyJson: merged } : {}),
          ...(activeDwellMs !== undefined ? { activeDwellMs } : {}),
          ...(maxScrollDepthPct !== undefined ? { maxScrollDepthPct } : {}),
          ...(ctaClickCount !== undefined ? { ctaClickCount } : {}),
        },
        select: { id: true }
      });

      // Backfill persistent first-party externalId onto recent same-visitor redirect rows
      if (params.externalId && params.visitorHash) {
        const halfHourAgo = new Date(Date.now() - 30 * 60 * 1000);
        await db.trafficLog.updateMany({
          where: {
            linkId: params.linkId,
            visitorHash: params.visitorHash,
            externalId: null,
            timestamp: { gte: halfHourAgo },
          },
          data: { externalId: params.externalId },
        }).catch(() => {});
      }

      return updated;
    } catch (error: any) {
      StructuredLogger.error(
        'analytics.record_journey_failed',
        { linkId: params.linkId, errorCategory: 'DATABASE_FAILURE', statusCode: 500 },
        error?.message
      );
      return null;
    }
  }

  /**
   * Comprehensive Link-Specific Analytics Suite
   */
  static async getLinkAnalytics(
    userId: string | undefined,
    linkId: string,
    options: TrafficAnalyticsQueryOptions = {}
  ): Promise<LinkAnalyticsResponse> {
    const effectiveUserId = this.requireUserId(userId);
    
    // 1. Validate Link Existence & Ownership
    const linkWhere: any = { id: linkId, userId: effectiveUserId };

    // Only scalar fields of the link are used below (id/name/slug/fallbackUrl),
    // so we intentionally do not include the related rules here. Loading every
    // rule row on each analytics request was wasted I/O.
    const link = await db.trafficLink.findFirst({
      where: linkWhere
    });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    const fallbackUrl = link.fallbackUrl || '';
    const {
      timeRange = 'today',
      startDate,
      endDate,
      country,
      routingAction,
      trafficChannel,
      clickIdType,
      asn,
      integrationMethod,
      uniqueOnly,
      isBot,
      deviceType
    } = options;
    const { start, end, prevStart, prevEnd } = computeDateRange(timeRange, startDate, endDate);

    // 2. Build unified parameterized SQL condition ($1 = linkId, $2 = fallbackUrl)
    let whereSql = `WHERE "linkId" = $1`;
    const sqlParams: any[] = [linkId, fallbackUrl];
    const fallbackIdx = '$2';
    const targetCond = `("decision" = 'target' OR ("actionType" IS NULL AND "destinationUrl" != ${fallbackIdx} AND "isBot" = false))`;
    let paramIdx = 3;

    if (timeRange !== 'all') {
      whereSql += ` AND "timestamp" >= $${paramIdx++} AND "timestamp" <= $${paramIdx++}`;
      sqlParams.push(start, end);
    }

    if (country) {
      whereSql += ` AND LOWER("country") = LOWER($${paramIdx++})`;
      sqlParams.push(country);
    }

    if (deviceType) {
      whereSql += ` AND LOWER("deviceType") = LOWER($${paramIdx++})`;
      sqlParams.push(deviceType);
    }

    if (trafficChannel) {
      whereSql += ` AND "trafficChannel" = $${paramIdx++}`;
      sqlParams.push(trafficChannel);
    }

    if (clickIdType) {
      whereSql += ` AND "clickIdType" = $${paramIdx++}`;
      sqlParams.push(clickIdType);
    }

    if (asn) {
      whereSql += ` AND "asn" = $${paramIdx++}`;
      sqlParams.push(asn);
    }

    if (integrationMethod) {
      whereSql += ` AND "integrationMethod" = $${paramIdx++}`;
      sqlParams.push(integrationMethod);
    }

    if (uniqueOnly) {
      whereSql += ` AND "isUnique" = true`;
    }

    if (isBot !== undefined) {
      whereSql += ` AND "isBot" = $${paramIdx++}`;
      sqlParams.push(isBot);
    }

    if (routingAction === 'target_offer') {
      whereSql += ` AND ${targetCond}`;
    } else if (routingAction === 'safe_page') {
      whereSql += ` AND NOT ${targetCond}`;
    } else if (routingAction === 'bot') {
      whereSql += ` AND "isBot" = true`;
    } else if (routingAction === 'datacenter') {
      whereSql += ` AND "networkType" = 'datacenter'`;
    }

    // Determine dynamic bucket granularity (auto-hourly if active span <= 48h)
    let effectiveTsStart = start;
    const effectiveTsEnd = end;
    if (timeRange === 'all') {
      const spanRows = await db.$queryRawUnsafe(
        `SELECT MIN("timestamp") as min_ts, MAX("timestamp") as max_ts FROM "TrafficLog" ${whereSql}`,
        ...sqlParams
      ) as any[];
      const minTs = spanRows[0]?.min_ts ? new Date(spanRows[0].min_ts) : null;
      if (minTs) {
        effectiveTsStart = minTs;
      } else {
        effectiveTsStart = new Date(end.getTime() - 24 * 3600 * 1000);
      }
    }

    const spanMs = Math.max(effectiveTsEnd.getTime() - effectiveTsStart.getTime(), 0);
    const isHourly = ['today', 'yesterday', '24h'].includes(timeRange) || spanMs <= 48 * 3600 * 1000;
    const isMonthly = !isHourly && spanMs > 90 * 24 * 3600 * 1000;
    const timeFormat = isHourly ? 'YYYY-MM-DD"T"HH24' : (isMonthly ? 'YYYY-MM' : 'YYYY-MM-DD');

    // 3. Ultra-Fast Parallel Database Aggregation
    const [
      kpiRows,
      prevKpiRows,
      timeseriesRows,
      countryRows,
      deviceRows,
      osRows,
      browserRows,
      referrerRows,
      cloakingRows,
      conversionRows,
      sourceRows,
      ispRows,
      ruleDeliveryRows,
      heatmapRows,
      geoCityRows,
      channelConversionRows,
      postalRows,
      utmRows,
      adHierarchyRows,
      resolutionRows,
      connSpeedRows,
      landingPageRows,
      adNetworkRows
    ] = await Promise.all([
      // 1. Current Period KPIs v2
      db.$queryRawUnsafe(`
        SELECT 
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE "isUnique" = true)::int as unique_views,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target_views,
          COUNT(*) FILTER (WHERE NOT ${targetCond})::int as safe_views,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bot_views,
          COUNT(*) FILTER (WHERE "networkType" = 'datacenter')::int as datacenter_views,
          COUNT(*) FILTER (WHERE "isBot" = false AND "networkType" != 'datacenter' AND "isVpn" = false AND "isTor" = false)::int as clean_residential_views,
          COUNT(*) FILTER (WHERE "isVpn" = true OR "isTor" = true)::int as vpn_tor_views,
          COUNT(*) FILTER (WHERE "isSpyService" = true)::int as spy_views,
          COUNT(*) FILTER (WHERE "hasTimezoneDelta" = true)::int as spoofed_tz_views,
          COALESCE(AVG("latencyMs"), 0)::int as avg_latency,
          COALESCE(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY "latencyMs"), 0)::int as p95_latency,
          COALESCE(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY "latencyMs"), 0)::int as p99_latency,
          COALESCE(AVG("fraudScore"), 0)::int as avg_fraud_score,
          COUNT(*) FILTER (WHERE "clickIdType" IS NOT NULL)::int as click_id_count,
          COALESCE(AVG("activeDwellMs") FILTER (WHERE "activeDwellMs" IS NOT NULL), 0)::int as avg_dwell_ms,
          COALESCE(AVG("maxScrollDepthPct") FILTER (WHERE "maxScrollDepthPct" IS NOT NULL), 0)::int as avg_scroll_pct,
          COUNT(*) FILTER (WHERE "adBlockerDetected" = true)::int as adblock_count
        FROM "TrafficLog"
        ${whereSql}
      `, ...sqlParams) as Promise<any[]>,

      // 2. Previous Period KPIs (same dimensions, shifted time window)
      (timeRange === 'all' || !prevStart || !prevEnd)
        ? Promise.resolve([])
        : (() => {
            const prevWhere = whereSql.replace(
              /AND "timestamp" >= \$\d+ AND "timestamp" <= \$\d+/,
              `AND "timestamp" >= $${sqlParams.length + 1} AND "timestamp" <= $${sqlParams.length + 2}`
            );
            return db.$queryRawUnsafe(`
              SELECT 
                COUNT(*)::int as total,
                COUNT(*) FILTER (WHERE ${targetCond})::int as target_views,
                COUNT(*) FILTER (WHERE "isBot" = true)::int as bot_views
              FROM "TrafficLog"
              ${prevWhere}
            `, ...sqlParams, prevStart, prevEnd) as Promise<any[]>;
          })(),

      // 3. Timeseries
      db.$queryRawUnsafe(`
        SELECT 
          TO_CHAR("timestamp", '${timeFormat}') as bucket,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE NOT ${targetCond})::int as safe,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bot,
          COUNT(*) FILTER (WHERE "networkType" = 'datacenter')::int as datacenter
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY TO_CHAR("timestamp", '${timeFormat}')
        ORDER BY bucket ASC
      `, ...sqlParams) as Promise<any[]>,

      // 4. Country Breakdown
      db.$queryRawUnsafe(`
        SELECT 
          COALESCE("country", 'XX') as code,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE NOT ${targetCond})::int as safe
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY "country"
        ORDER BY total DESC
        LIMIT 20
      `, ...sqlParams) as Promise<any[]>,

      // 5. Devices
      db.$queryRawUnsafe(`
        SELECT 
          COALESCE(NULLIF("deviceType", ''), 'unknown') as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1
        ORDER BY count DESC
      `, ...sqlParams) as Promise<any[]>,

      // 6. OS
      db.$queryRawUnsafe(`
        SELECT 
          COALESCE("os", 'Unknown OS') as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY "os"
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>,

      // 7. Browsers
      db.$queryRawUnsafe(`
        SELECT 
          COALESCE("browser", 'Unknown Browser') as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY "browser"
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>,

      // 8. Referrers
      db.$queryRawUnsafe(`
        SELECT 
          COALESCE("referrerDomain", COALESCE("referrer", 'Direct / None')) as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>,

      // 9. Cloaking Reasons
      db.$queryRawUnsafe(`
        SELECT
          COUNT(*) FILTER (WHERE ${targetCond})::int as target_rule,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bot_crawler,
          COUNT(*) FILTER (WHERE "networkType" = 'datacenter')::int as datacenter_asn,
          COUNT(*) FILTER (WHERE "isEmulated" = true)::int as emulated_device,
          COUNT(*) FILTER (WHERE NOT ${targetCond} AND "isBot" = false AND "networkType" != 'datacenter' AND "isEmulated" != true)::int as fallback_default
        FROM "TrafficLog"
        ${whereSql}
      `, ...sqlParams) as Promise<any[]>,

      // 10. Pixel & CAPI Conversion Correlation (deduplicated by eventId, excluding failed/duplicate rows)
      (timeRange === 'all'
        ? db.$queryRawUnsafe(`
            SELECT
              COUNT(DISTINCT COALESCE(NULLIF("eventId", ''), "id"))::int as total_conversions,
              COUNT(DISTINCT CASE WHEN "capiFired" = true THEN COALESCE(NULLIF("eventId", ''), "id") END)::int as capi_conversions
            FROM "TrafficPixelLog"
            WHERE "linkId" = $1 AND "isBotFiltered" = false AND "eventName" != 'PageView'
              AND COALESCE("capiStatus", '') NOT IN ('deduplicated', 'dedup_in_progress', 'failed', 'network_error', 'bot_suppressed')
          `, linkId)
        : db.$queryRawUnsafe(`
            SELECT
              COUNT(DISTINCT COALESCE(NULLIF("eventId", ''), "id"))::int as total_conversions,
              COUNT(DISTINCT CASE WHEN "capiFired" = true THEN COALESCE(NULLIF("eventId", ''), "id") END)::int as capi_conversions
            FROM "TrafficPixelLog"
            WHERE "linkId" = $1 AND "isBotFiltered" = false AND "eventName" != 'PageView'
              AND COALESCE("capiStatus", '') NOT IN ('deduplicated', 'dedup_in_progress', 'failed', 'network_error', 'bot_suppressed')
              AND "timestamp" >= $2 AND "timestamp" <= $3
          `, linkId, start, end)) as Promise<any[]>,

      // 11. Acquisition Channels & Campaign Attribution
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("trafficChannel", ''), 'Unknown') as channel,
          COALESCE(NULLIF("referrerDomain", ''), 'Direct') as referrer_domain,
          COALESCE("utmSource", '') as utm_source,
          COALESCE("utmCampaign", '') as utm_campaign,
          COALESCE("clickIdType", '') as click_id_type,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE "isUnique" = true)::int as unique_hits,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bots,
          COALESCE(AVG("fraudScore"), 0)::int as avg_fraud_score
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2, 3, 4, 5
        ORDER BY total DESC
        LIMIT 25
      `, ...sqlParams) as Promise<any[]>,

      // 12. ISP / Carrier & ASN Forensics
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("asn", ''), 'Unknown') as asn,
          COALESCE(NULLIF("asnOrg", ''), 'Unknown') as asn_org,
          COALESCE(NULLIF("isp", ''), NULLIF("asnOrg", ''), 'Unknown') as isp,
          COALESCE(NULLIF("networkType", ''), 'unknown') as network_type,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bots,
          COALESCE(AVG("fraudScore"), 0)::int as avg_fraud_score
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2, 3, 4
        ORDER BY total DESC
        LIMIT 15
      `, ...sqlParams) as Promise<any[]>,

      // 13. Rule & Delivery Method Performance
      db.$queryRawUnsafe(`
        SELECT
          COALESCE("matchedRuleName", CASE WHEN ${targetCond} THEN 'Matched Rule' ELSE 'Default Safe Fallback' END) as rule_name,
          COALESCE("actionType", 'redirect_302') as action_type,
          COALESCE("integrationMethod", 'direct_route') as integration_method,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2, 3
        ORDER BY total DESC
        LIMIT 15
      `, ...sqlParams) as Promise<any[]>,

      // 14. 24x7 Temporal Heatmap (DOW x Hour)
      db.$queryRawUnsafe(`
        SELECT
          EXTRACT(DOW FROM "timestamp")::int as dow,
          EXTRACT(HOUR FROM "timestamp")::int as hour,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "isBot" = true OR "networkType" = 'datacenter')::int as bots
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2
        ORDER BY dow ASC, hour ASC
      `, ...sqlParams) as Promise<any[]>,

      // 15. Geo Region & City Drilldown
      db.$queryRawUnsafe(`
        SELECT
          COALESCE("country", 'XX') as country,
          COALESCE(NULLIF("region", ''), 'Unknown Region') as region,
          COALESCE(NULLIF("city", ''), 'Unknown') as city,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "hasTimezoneDelta" = true)::int as spoofed_tz
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2, 3
        ORDER BY total DESC
        LIMIT 20
      `, ...sqlParams) as Promise<any[]>,

      // 16. Per-Channel Pixel & CAPI Conversion Correlation (prefers exact link log match + bounded timestamp)
      (timeRange === 'all'
        ? db.$queryRawUnsafe(`
            SELECT
              COALESCE(
                (SELECT tl."trafficChannel" FROM "TrafficLog" tl WHERE tl."linkId" = tpl."linkId" AND (tl."id" = tpl."trafficLogId" OR (tl."ipAddress" = tpl."ipAddress" AND tl."timestamp" <= tpl."timestamp")) ORDER BY (tl."id" = tpl."trafficLogId") DESC, tl."timestamp" DESC LIMIT 1),
                CASE WHEN tpl."fbc" IS NOT NULL THEN 'Meta Ads' WHEN tpl."gclid" IS NOT NULL OR tpl."wbraid" IS NOT NULL OR tpl."gbraid" IS NOT NULL THEN 'Google Ads' ELSE 'Unknown' END
              ) as channel,
              COUNT(DISTINCT COALESCE(NULLIF(tpl."eventId", ''), tpl."id"))::int as conversions
            FROM "TrafficPixelLog" tpl
            WHERE tpl."linkId" = $1 AND tpl."isBotFiltered" = false AND tpl."eventName" != 'PageView'
              AND COALESCE(tpl."capiStatus", '') NOT IN ('deduplicated', 'dedup_in_progress', 'failed', 'network_error', 'bot_suppressed')
            GROUP BY 1
          `, linkId)
        : db.$queryRawUnsafe(`
            SELECT
              COALESCE(
                (SELECT tl."trafficChannel" FROM "TrafficLog" tl WHERE tl."linkId" = tpl."linkId" AND (tl."id" = tpl."trafficLogId" OR (tl."ipAddress" = tpl."ipAddress" AND tl."timestamp" <= tpl."timestamp")) ORDER BY (tl."id" = tpl."trafficLogId") DESC, tl."timestamp" DESC LIMIT 1),
                CASE WHEN tpl."fbc" IS NOT NULL THEN 'Meta Ads' WHEN tpl."gclid" IS NOT NULL OR tpl."wbraid" IS NOT NULL OR tpl."gbraid" IS NOT NULL THEN 'Google Ads' ELSE 'Unknown' END
              ) as channel,
              COUNT(DISTINCT COALESCE(NULLIF(tpl."eventId", ''), tpl."id"))::int as conversions
            FROM "TrafficPixelLog" tpl
            WHERE tpl."linkId" = $1 AND tpl."isBotFiltered" = false AND tpl."eventName" != 'PageView'
              AND COALESCE(tpl."capiStatus", '') NOT IN ('deduplicated', 'dedup_in_progress', 'failed', 'network_error', 'bot_suppressed')
              AND tpl."timestamp" >= $2 AND tpl."timestamp" <= $3
            GROUP BY 1
          `, linkId, start, end)) as Promise<any[]>,

      // 17. Top Postal / PIN / ZIP Codes
      db.$queryRawUnsafe(`
        SELECT
          "postalCode" as postal_code,
          COALESCE("country", 'XX') as country,
          COALESCE(NULLIF("city", ''), 'Unknown') as city,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target
        FROM "TrafficLog"
        ${whereSql} AND "postalCode" IS NOT NULL AND "postalCode" != ''
        GROUP BY 1, 2, 3
        ORDER BY total DESC
        LIMIT 15
      `, ...sqlParams) as Promise<any[]>,

      // 18. Full UTM Matrix (Source / Medium / Campaign / Content / Term)
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("utmSource", ''), '—') as utm_source,
          COALESCE(NULLIF("utmMedium", ''), '—') as utm_medium,
          COALESCE(NULLIF("utmCampaign", ''), '—') as utm_campaign,
          COALESCE(NULLIF("utmContent", ''), '—') as utm_content,
          COALESCE(NULLIF("utmTerm", ''), '—') as utm_term,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bots
        FROM "TrafficLog"
        ${whereSql} AND ("utmSource" IS NOT NULL OR "utmCampaign" IS NOT NULL OR "utmMedium" IS NOT NULL OR "utmContent" IS NOT NULL OR "utmTerm" IS NOT NULL)
        GROUP BY 1, 2, 3, 4, 5
        ORDER BY total DESC
        LIMIT 20
      `, ...sqlParams) as Promise<any[]>,

      // 19. Paid Ad Hierarchy (Campaign ID -> Adset ID -> Ad ID)
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("campaignId", ''), '—') as campaign_id,
          COALESCE(NULLIF("adsetId", ''), '—') as adset_id,
          COALESCE(NULLIF("adId", ''), '—') as ad_id,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target,
          COUNT(*) FILTER (WHERE "isBot" = true)::int as bots
        FROM "TrafficLog"
        ${whereSql} AND ("campaignId" IS NOT NULL OR "adsetId" IS NOT NULL OR "adId" IS NOT NULL)
        GROUP BY 1, 2, 3
        ORDER BY total DESC
        LIMIT 20
      `, ...sqlParams) as Promise<any[]>,

      // 20. Top Screen Resolutions
      db.$queryRawUnsafe(`
        SELECT
          (CAST("screenWidth" AS text) || 'x' || CAST("screenHeight" AS text)) as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql} AND "screenWidth" IS NOT NULL AND "screenHeight" IS NOT NULL AND "screenWidth" > 0 AND "screenHeight" > 0
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>,

      // 21. Browser Network Speeds (effectiveType)
      db.$queryRawUnsafe(`
        SELECT
          UPPER(COALESCE(NULLIF("connectionEffectiveType", ''), 'Unknown')) as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql} AND "connectionEffectiveType" IS NOT NULL AND "connectionEffectiveType" != ''
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>,

      // 22. Top Landing Paths & Page Titles
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("requestPath", ''), '/') as path,
          COALESCE(NULLIF("pageTitle", ''), 'Untitled / Redirect') as title,
          COUNT(*)::int as total,
          COUNT(*) FILTER (WHERE ${targetCond})::int as target
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1, 2
        ORDER BY total DESC
        LIMIT 12
      `, ...sqlParams) as Promise<any[]>,

      // 23. Ad Networks Breakdown
      db.$queryRawUnsafe(`
        SELECT
          COALESCE(NULLIF("adNetwork", ''), COALESCE(NULLIF("trafficChannel", ''), 'Direct')) as name,
          COUNT(*)::int as count
        FROM "TrafficLog"
        ${whereSql}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10
      `, ...sqlParams) as Promise<any[]>
    ]);

    // Format KPIs v2
    const kpi = kpiRows[0] || {};
    const conv = conversionRows[0] || {};
    const totalViews = kpi.total || 0;
    const uniqueViews = kpi.unique_views ?? totalViews;
    const repeatViews = Math.max(totalViews - uniqueViews, 0);
    const targetViews = kpi.target_views || 0;
    const safeViews = kpi.safe_views || 0;
    const botViews = kpi.bot_views || 0;
    const datacenterViews = kpi.datacenter_views || 0;
    const vpnTorViews = kpi.vpn_tor_views || 0;
    const spyViews = kpi.spy_views || 0;
    const spoofedTzViews = kpi.spoofed_tz_views || 0;
    const avgLatencyMs = kpi.avg_latency || 0;
    const p95LatencyMs = kpi.p95_latency || avgLatencyMs;
    const p99LatencyMs = kpi.p99_latency || p95LatencyMs;
    const avgFraudScore = kpi.avg_fraud_score || 0;
    const clickIdCount = kpi.click_id_count || 0;
    const totalConversions = conv.total_conversions || 0;
    const capiConversions = conv.capi_conversions || 0;
    const cleanResidentialViews = Math.max(0, kpi.clean_residential_views ?? (totalViews - datacenterViews));
    const avgActiveDwellMs = kpi.avg_dwell_ms || 0;
    const avgScrollDepthPct = kpi.avg_scroll_pct || 0;
    const adBlockerRate = totalViews > 0 ? Math.round(((kpi.adblock_count || 0) / totalViews) * 1000) / 10 : 0;
    const returningVisitorRate = totalViews > 0 ? Math.round((repeatViews / totalViews) * 1000) / 10 : 0;

    const targetRate = totalViews > 0 ? Math.round((targetViews / totalViews) * 1000) / 10 : 0;
    const botRate = totalViews > 0 ? Math.round((botViews / totalViews) * 1000) / 10 : 0;
    const datacenterRate = totalViews > 0 ? Math.round((datacenterViews / totalViews) * 1000) / 10 : 0;
    const attributedClickIdRate = totalViews > 0 ? Math.round((clickIdCount / totalViews) * 1000) / 10 : 0;

    // Previous period deltas
    const prevKpi = prevKpiRows[0] || null;
    const prevTotal = prevKpi?.total || 0;
    const prevTarget = prevKpi?.target_views || 0;
    const prevBot = prevKpi?.bot_views || 0;
    const prevTargetRate = prevTotal > 0 ? (prevTarget / prevTotal) * 100 : 0;
    const prevBotRate = prevTotal > 0 ? (prevBot / prevTotal) * 100 : 0;

    const viewsDeltaPct = prevTotal > 0 
      ? Math.round(((totalViews - prevTotal) / prevTotal) * 1000) / 10 
      : (totalViews > 0 ? 100 : 0);

    const targetViewsDeltaPct = prevTarget > 0 
      ? Math.round(((targetViews - prevTarget) / prevTarget) * 1000) / 10 
      : (targetViews > 0 ? 100 : 0);

    const targetRateDeltaPct = Math.round((targetRate - prevTargetRate) * 10) / 10;
    const botRateDeltaPct = Math.round((botRate - prevBotRate) * 10) / 10;

    const kpis: TrafficAnalyticsKPIs = {
      totalViews,
      uniqueViews,
      repeatViews,
      targetViews,
      safeViews,
      targetRate,
      botViews,
      botRate,
      datacenterViews,
      datacenterRate,
      vpnTorViews,
      spyViews,
      spoofedTzViews,
      avgLatencyMs,
      p95LatencyMs,
      p99LatencyMs,
      avgFraudScore,
      attributedClickIdRate,
      totalConversions,
      capiConversions,
      avgActiveDwellMs,
      avgScrollDepthPct,
      adBlockerRate,
      returningVisitorRate,
      viewsDeltaPct,
      targetViewsDeltaPct,
      safeViewsDeltaPct: null,
      targetRateDeltaPct,
      botRateDeltaPct
    };

    // Format Timeseries cleanly using effectiveTsStart .. effectiveTsEnd
    const tsBucketMap = new Map<string, any>();
    for (const r of timeseriesRows) {
      tsBucketMap.set(r.bucket, r);
    }

    const timeseriesMap = new Map<string, TrafficTimeseriesPoint>();
    if (isHourly) {
      const cursor = new Date(Date.UTC(
        effectiveTsStart.getUTCFullYear(),
        effectiveTsStart.getUTCMonth(),
        effectiveTsStart.getUTCDate(),
        effectiveTsStart.getUTCHours(), 0, 0, 0
      ));
      const endBound = new Date(Date.UTC(
        effectiveTsEnd.getUTCFullYear(),
        effectiveTsEnd.getUTCMonth(),
        effectiveTsEnd.getUTCDate(),
        effectiveTsEnd.getUTCHours(), 0, 0, 0
      ));
      while (cursor <= endBound) {
        const year = cursor.getUTCFullYear();
        const month = String(cursor.getUTCMonth() + 1).padStart(2, '0');
        const day = String(cursor.getUTCDate()).padStart(2, '0');
        const hour = String(cursor.getUTCHours()).padStart(2, '0');
        const hourStr = `${year}-${month}-${day}T${hour}`;
        const label = spanMs > 24 * 3600 * 1000
          ? `${cursor.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })} ${hour}:00`
          : `${hour}:00`;
        const existing = tsBucketMap.get(hourStr);

        timeseriesMap.set(hourStr, {
          time: hourStr,
          timestamp: cursor.getTime(),
          label,
          total: existing?.total || 0,
          target: existing?.target || 0,
          safe: existing?.safe || 0,
          bot: existing?.bot || 0,
          datacenter: existing?.datacenter || 0
        });
        cursor.setUTCHours(cursor.getUTCHours() + 1);
      }
    } else if (isMonthly) {
      const cursor = new Date(Date.UTC(effectiveTsStart.getUTCFullYear(), effectiveTsStart.getUTCMonth(), 1));
      const endMonth = new Date(Date.UTC(effectiveTsEnd.getUTCFullYear(), effectiveTsEnd.getUTCMonth(), 1));
      while (cursor <= endMonth) {
        const year = cursor.getUTCFullYear();
        const month = String(cursor.getUTCMonth() + 1).padStart(2, '0');
        const monthStr = `${year}-${month}`;
        const label = cursor.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', year: '2-digit' });
        const existing = tsBucketMap.get(monthStr);
        timeseriesMap.set(monthStr, {
          time: monthStr,
          timestamp: cursor.getTime(),
          label,
          total: existing?.total || 0,
          target: existing?.target || 0,
          safe: existing?.safe || 0,
          bot: existing?.bot || 0,
          datacenter: existing?.datacenter || 0
        });
        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }
    } else {
      const cursor = new Date(Date.UTC(effectiveTsStart.getUTCFullYear(), effectiveTsStart.getUTCMonth(), effectiveTsStart.getUTCDate()));
      const endDay = new Date(Date.UTC(effectiveTsEnd.getUTCFullYear(), effectiveTsEnd.getUTCMonth(), effectiveTsEnd.getUTCDate()));
      while (cursor <= endDay) {
        const year = cursor.getUTCFullYear();
        const month = String(cursor.getUTCMonth() + 1).padStart(2, '0');
        const day = String(cursor.getUTCDate()).padStart(2, '0');
        const dayStr = `${year}-${month}-${day}`;
        const label = cursor.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
        const existing = tsBucketMap.get(dayStr);

        timeseriesMap.set(dayStr, {
          time: dayStr,
          timestamp: cursor.getTime(),
          label,
          total: existing?.total || 0,
          target: existing?.target || 0,
          safe: existing?.safe || 0,
          bot: existing?.bot || 0,
          datacenter: existing?.datacenter || 0
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }

    const timeseries = Array.from(timeseriesMap.values());

    // Format Cloaking Reasons
    const cr = cloakingRows[0] || {};
    const cloakingReasons: TrafficCloakingReason[] = [
      {
        reasonKey: 'bot_crawler',
        label: 'Automated Bot / Crawler Scraper',
        description: 'Known crawlers, search spiders, and automated scanners detected',
        count: cr.bot_crawler || 0,
        percentage: totalViews > 0 ? Math.round(((cr.bot_crawler || 0) / totalViews) * 1000) / 10 : 0,
        category: 'blocked' as const,
        color: '#ef4444'
      },
      {
        reasonKey: 'target_rule',
        label: 'Target Offer (Rule Matched)',
        description: 'Qualified human visitors routed to target landing page',
        count: cr.target_rule || 0,
        percentage: totalViews > 0 ? Math.round(((cr.target_rule || 0) / totalViews) * 1000) / 10 : 0,
        category: 'target' as const,
        color: '#10b981'
      },
      {
        reasonKey: 'fallback_default',
        label: 'Default Safe Page Fallback',
        description: 'Non-matching human visitors served default compliant origin',
        count: cr.fallback_default || 0,
        percentage: totalViews > 0 ? Math.round(((cr.fallback_default || 0) / totalViews) * 1000) / 10 : 0,
        category: 'safe' as const,
        color: '#6366f1'
      },
      {
        reasonKey: 'datacenter_asn',
        label: 'Datacenter ASN Firewall Drop',
        description: 'Cloud hosting proxy subnets (AWS, GCP, Meta, Azure, Hetzner) blocked',
        count: cr.datacenter_asn || 0,
        percentage: totalViews > 0 ? Math.round(((cr.datacenter_asn || 0) / totalViews) * 1000) / 10 : 0,
        category: 'safe' as const,
        color: '#f43f5e'
      },
      {
        reasonKey: 'emulated_device',
        label: 'Emulated Device / Client Hints Mismatch',
        description: 'SwiftShader software GPU or User-Agent spoofing unmasked',
        count: cr.emulated_device || 0,
        percentage: totalViews > 0 ? Math.round(((cr.emulated_device || 0) / totalViews) * 1000) / 10 : 0,
        category: 'blocked' as const,
        color: '#ec4899'
      }
    ].filter(r => r.count > 0 || totalViews === 0).sort((a, b) => b.count - a.count);

    // Format Countries
    const countryDistribution: TrafficCountryStat[] = countryRows.map((r: any) => ({
      code: (r.code || 'XX').toUpperCase(),
      name: getCountryName(r.code),
      flag: getCountryFlag(r.code),
      total: r.total,
      target: r.target,
      safe: r.safe,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0,
      percentage: totalViews > 0 ? Math.round((r.total / totalViews) * 1000) / 10 : 0
    }));

    // Format Device, OS, Browser, Referrer Breakdowns
    const deviceBreakdown: TrafficBreakdownItem[] = deviceRows.map((r: any) => ({
      name: r.name ? r.name.charAt(0).toUpperCase() + r.name.slice(1) : 'Desktop',
      count: r.count,
      percentage: totalViews > 0 ? Math.round((r.count / totalViews) * 1000) / 10 : 0
    }));

    const osBreakdown: TrafficBreakdownItem[] = osRows.map((r: any) => ({
      name: r.name || 'Unknown OS',
      count: r.count,
      percentage: totalViews > 0 ? Math.round((r.count / totalViews) * 1000) / 10 : 0
    }));

    const browserBreakdown: TrafficBreakdownItem[] = browserRows.map((r: any) => ({
      name: r.name || 'Unknown Browser',
      count: r.count,
      percentage: totalViews > 0 ? Math.round((r.count / totalViews) * 1000) / 10 : 0
    }));

    const referrerBreakdown: TrafficBreakdownItem[] = referrerRows.map((r: any) => ({
      name: r.name || 'Direct / None',
      count: r.count,
      percentage: totalViews > 0 ? Math.round((r.count / totalViews) * 1000) / 10 : 0
    }));

    const asnBreakdown: TrafficBreakdownItem[] = [
      { name: 'Residential', count: cleanResidentialViews, percentage: totalViews > 0 ? Math.round((cleanResidentialViews / totalViews) * 1000) / 10 : 0 },
      { name: 'Datacenter / Cloud', count: datacenterViews, percentage: datacenterRate },
      { name: 'Botnet / Proxies', count: botViews, percentage: botRate }
    ].filter(a => a.count > 0);

    const channelConvMap = new Map<string, number>();
    for (const cr of channelConversionRows) {
      if (cr.channel) {
        channelConvMap.set(cr.channel, cr.conversions || 0);
      }
    }

    const sourceAttribution: TrafficSourceStat[] = sourceRows.map((r: any) => ({
      channel: r.channel || 'Direct / Dark Social',
      referrerDomain: r.referrer_domain || 'Direct',
      utmSource: r.utm_source || '',
      utmCampaign: r.utm_campaign || '',
      clickIdType: r.click_id_type || '',
      total: r.total || 0,
      uniqueHits: r.unique_hits || 0,
      target: r.target || 0,
      bots: r.bots || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0,
      avgFraudScore: r.avg_fraud_score || 0,
      conversions: channelConvMap.get(r.channel || 'Direct / Dark Social') || 0
    }));

    const ispBreakdown: TrafficIspStat[] = ispRows.map((r: any) => ({
      asn: r.asn || 'Unknown',
      asnOrg: r.asn_org || 'Residential / Unclassified',
      isp: r.isp || 'Unknown ISP',
      networkType: r.network_type || 'residential',
      total: r.total || 0,
      target: r.target || 0,
      bots: r.bots || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0,
      avgFraudScore: r.avg_fraud_score || 0
    }));

    const ruleDeliveryBreakdown: TrafficRuleDeliveryStat[] = ruleDeliveryRows.map((r: any) => ({
      ruleName: r.rule_name || 'Default Safe Fallback',
      actionType: r.action_type || 'redirect_302',
      integrationMethod: r.integration_method || 'direct_route',
      total: r.total || 0,
      target: r.target || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0
    }));

    const hourlyHeatmap: TrafficHeatmapCell[] = heatmapRows.map((r: any) => ({
      dow: Number(r.dow) || 0,
      hour: Number(r.hour) || 0,
      total: r.total || 0,
      target: r.target || 0,
      bots: r.bots || 0
    }));

    const geoCityBreakdown: TrafficGeoCityStat[] = geoCityRows.map((r: any) => ({
      country: (r.country || 'XX').toUpperCase(),
      flag: getCountryFlag(r.country),
      region: r.region || 'Unknown Region',
      city: r.city || 'Unknown',
      total: r.total || 0,
      target: r.target || 0,
      spoofedTz: r.spoofed_tz || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0
    }));

    const postalBreakdown = postalRows.map((r: any) => ({
      postalCode: r.postal_code,
      country: (r.country || 'XX').toUpperCase(),
      flag: getCountryFlag(r.country),
      city: r.city || 'Unknown',
      total: r.total || 0,
      target: r.target || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0
    }));

    const utmBreakdown = (utmRows || []).map((r: any) => ({
      utmSource: r.utm_source || '—',
      utmMedium: r.utm_medium || '—',
      utmCampaign: r.utm_campaign || '—',
      utmContent: r.utm_content || '—',
      utmTerm: r.utm_term || '—',
      total: r.total || 0,
      target: r.target || 0,
      bots: r.bots || 0,
      targetRatePct: r.total > 0 ? Math.round((r.target / r.total) * 1000) / 10 : 0,
    }));

    const adHierarchyBreakdown = (adHierarchyRows || []).map((r: any) => ({
      campaignId: r.campaign_id || '—',
      adsetId: r.adset_id || '—',
      adId: r.ad_id || '—',
      total: r.total || 0,
      target: r.target || 0,
      bots: r.bots || 0,
    }));

    const techTelemetry = {
      resolutions: (resolutionRows || []).map((r: any) => ({
        name: r.name,
        count: r.count || 0,
        percentage: totalViews > 0 ? Math.round(((r.count || 0) / totalViews) * 1000) / 10 : 0,
      })),
      connectionSpeeds: (connSpeedRows || []).map((r: any) => ({
        name: r.name,
        count: r.count || 0,
        percentage: totalViews > 0 ? Math.round(((r.count || 0) / totalViews) * 1000) / 10 : 0,
      })),
      landingPages: (landingPageRows || []).map((r: any) => ({
        path: r.path || '/',
        title: r.title || 'Untitled',
        total: r.total || 0,
        target: r.target || 0,
      })),
      adNetworks: (adNetworkRows || []).map((r: any) => ({
        name: r.name || 'Direct',
        count: r.count || 0,
        percentage: totalViews > 0 ? Math.round(((r.count || 0) / totalViews) * 1000) / 10 : 0,
      })),
    };

    return {
      linkId: link.id,
      linkName: link.name,
      slug: link.slug,
      fallbackUrl: link.fallbackUrl,
      timeRange,
      startDate: effectiveTsStart.toISOString(),
      endDate: effectiveTsEnd.toISOString(),
      kpis,
      timeseries,
      cloakingReasons,
      countryDistribution,
      deviceBreakdown,
      osBreakdown,
      browserBreakdown,
      referrerBreakdown,
      asnBreakdown,
      sourceAttribution,
      ispBreakdown,
      ruleDeliveryBreakdown,
      hourlyHeatmap,
      geoCityBreakdown,
      postalBreakdown,
      utmBreakdown,
      adHierarchyBreakdown,
      techTelemetry
    };
  }

  /**
   * Cross-Link Global Overview Analytics
   */
  static async getOverviewStats(userId?: string, options: TrafficAnalyticsQueryOptions = {}) {
    const effectiveUserId = this.requireUserId(userId);
    const whereLink: any = { userId: effectiveUserId };

    // These three reads are independent, so run them in a single round-trip
    // instead of three sequential awaits.
    const [totalLinks, activeLinks, links] = await Promise.all([
      db.trafficLink.count({ where: whereLink }),
      db.trafficLink.count({ where: { ...whereLink, isActive: true } }),
      db.trafficLink.findMany({
        where: whereLink,
        select: { id: true, name: true, slug: true, totalClicks: true, fallbackUrl: true }
      })
    ]);

    const linkIds = links.map((l: any) => l.id);
    const linkMap = new Map<string, any>(links.map((l: any) => [l.id, l]));

    if (linkIds.length === 0) {
      return {
        totalLinks: 0,
        activeLinks: 0,
        totalRequests: 0,
        totalHumans: 0,
        totalBots: 0,
        totalDatacenter: 0,
        targetViews: 0,
        safeViews: 0,
        botRatio: 0,
        datacenterRatio: 0,
        targetRate: 0,
        avgLatencyMs: 0,
        anomalyDetected: false,
        anomalyMessage: null,
        topCountries: [],
        topDevices: [],
        timeseries: [],
        cloakingReasons: [],
        recentLogs: []
      };
    }

    const { timeRange = 'today', startDate, endDate } = options;
    const { start, end } = computeDateRange(timeRange, startDate, endDate);

    const logWhere: any = {
      linkId: { in: linkIds },
      timestamp: {
        gte: start,
        lte: end
      }
    };

    // The aggregation window logs and the recent-activity feed are independent
    // (recentLogs only needs linkIds), so fetch both in one round-trip.
    const [logs, recentLogs] = await Promise.all([
      db.trafficLog.findMany({
        where: logWhere,
        // Sample the MOST RECENT 500 logs in the window. The derived KPIs and
        // anomaly banner describe "recent" traffic, so descending order makes
        // the sample match the label (previously 'asc' sampled the oldest 500).
        orderBy: { timestamp: 'desc' },
        take: 500,
        select: {
          id: true,
          linkId: true,
          timestamp: true,
          country: true,
          deviceType: true,
          os: true,
          browser: true,
          isBot: true,
          botName: true,
          networkType: true,
          destinationUrl: true,
          latencyMs: true,
          ipAddress: true
        }
      }),
      db.trafficLog.findMany({
        where: { linkId: { in: linkIds } },
        orderBy: { timestamp: 'desc' },
        take: 20,
        include: {
          link: {
            select: { name: true, slug: true, fallbackUrl: true }
          }
        }
      })
    ]);

    const totalRequests = logs.length;
    let totalBots = 0;
    let totalDatacenter = 0;
    let targetViews = 0;
    let safeViews = 0;
    let totalLatency = 0;

    const countryCountMap = new Map<string, number>();
    const deviceCountMap = new Map<string, number>();

    for (const log of logs) {
      const link = linkMap.get(log.linkId);
      const fallbackUrl = link?.fallbackUrl || '';
      const isTarget = log.destinationUrl && log.destinationUrl !== fallbackUrl && !log.isBot;

      if (isTarget) targetViews++;
      else safeViews++;

      if (log.isBot) totalBots++;
      if (log.networkType === 'datacenter') totalDatacenter++;
      totalLatency += (log.latencyMs || 0);

      const c = (log.country || 'XX').toUpperCase();
      countryCountMap.set(c, (countryCountMap.get(c) || 0) + 1);

      const d = log.deviceType ? log.deviceType.charAt(0).toUpperCase() + log.deviceType.slice(1) : 'Unknown';
      deviceCountMap.set(d, (deviceCountMap.get(d) || 0) + 1);
    }

    const totalHumans = totalRequests - totalBots;
    const botRatio = totalRequests > 0 ? Math.round((totalBots / totalRequests) * 100) : 0;
    const datacenterRatio = totalRequests > 0 ? Math.round((totalDatacenter / totalRequests) * 100) : 0;
    const targetRate = totalRequests > 0 ? Math.round((targetViews / totalRequests) * 100) : 0;
    const avgLatencyMs = totalRequests > 0 ? Math.round(totalLatency / totalRequests) : 0;

    // Anomaly Sentinel
    const anomalyDetected = totalRequests >= 20 && (botRatio > 60 || datacenterRatio > 50);
    const anomalyMessage = anomalyDetected
      ? `Traffic Anomaly Alert: ${botRatio}% of recent traffic originates from automated bots / datacenter ASNs.`
      : null;

    // Time-series
    const isHourly = ['today', 'yesterday', '24h'].includes(timeRange) || (end.getTime() - start.getTime() <= 36 * 3600 * 1000);
    const timeseriesMap = new Map<string, TrafficTimeseriesPoint>();

    if (isHourly) {
      const cursor = new Date(start);
      while (cursor <= end) {
        const hourStr = cursor.toISOString().substring(0, 13);
        const label = cursor.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
        timeseriesMap.set(hourStr, {
          time: hourStr,
          timestamp: cursor.getTime(),
          label,
          total: 0,
          target: 0,
          safe: 0,
          bot: 0,
          datacenter: 0
        });
        cursor.setHours(cursor.getHours() + 1);
      }

      for (const log of logs) {
        const tsVal = log.timestamp || log.createdAt;
        if (!tsVal) continue;
        const parsedTs = new Date(tsVal);
        if (Number.isNaN(parsedTs.getTime())) continue;
        const hourStr = parsedTs.toISOString().substring(0, 13);
        const bucket = timeseriesMap.get(hourStr);
        if (bucket) {
          bucket.total++;
          const link = linkMap.get(log.linkId);
          const isTarget = log.destinationUrl && log.destinationUrl !== link?.fallbackUrl && !log.isBot;
          if (isTarget) bucket.target++;
          else bucket.safe++;
          if (log.isBot) bucket.bot++;
          if (log.networkType === 'datacenter') bucket.datacenter++;
        }
      }
    } else {
      let effectiveStart = start;
      if (timeRange === 'all' || start.getFullYear() < 2020) {
        if (logs.length > 0) {
          effectiveStart = new Date(logs[logs.length - 1].timestamp);
        } else {
          effectiveStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        }
      }
      const cursor = new Date(effectiveStart.getFullYear(), effectiveStart.getMonth(), effectiveStart.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      while (cursor <= endDay) {
        const dayStr = cursor.toISOString().substring(0, 10);
        const label = cursor.toLocaleDateString([], { month: 'short', day: 'numeric' });
        timeseriesMap.set(dayStr, {
          time: dayStr,
          timestamp: cursor.getTime(),
          label,
          total: 0,
          target: 0,
          safe: 0,
          bot: 0,
          datacenter: 0
        });
        cursor.setDate(cursor.getDate() + 1);
      }

      for (const log of logs) {
        const dayStr = new Date(log.timestamp).toISOString().substring(0, 10);
        const bucket = timeseriesMap.get(dayStr);
        if (bucket) {
          bucket.total++;
          const link = linkMap.get(log.linkId);
          const isTarget = log.destinationUrl && log.destinationUrl !== link?.fallbackUrl && !log.isBot;
          if (isTarget) bucket.target++;
          else bucket.safe++;
          if (log.isBot) bucket.bot++;
          if (log.networkType === 'datacenter') bucket.datacenter++;
        }
      }
    }

    const topCountries = Array.from(countryCountMap.entries())
      .map(([country, count]) => ({
        country,
        name: getCountryName(country),
        flag: getCountryFlag(country),
        count,
        percentage: totalRequests > 0 ? Math.round((count / totalRequests) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const topDevices = Array.from(deviceCountMap.entries())
      .map(([device, count]) => ({
        device,
        count,
        percentage: totalRequests > 0 ? Math.round((count / totalRequests) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalLinks,
      activeLinks,
      totalRequests,
      totalHumans,
      totalBots,
      totalDatacenter,
      targetViews,
      safeViews,
      botRatio,
      datacenterRatio,
      targetRate,
      avgLatencyMs,
      anomalyDetected,
      anomalyMessage,
      topCountries,
      topDevices,
      timeseries: Array.from(timeseriesMap.values()),
      recentLogs
    };
  }

  /**
   * Filtered Live Logs Stream & Inspection Service
   */
  static async getLogs(
    userId?: string, 
    options: { 
      linkId?: string; 
      isBot?: boolean; 
      timeRange?: AnalyticsTimeRange;
      startDate?: string | Date;
      endDate?: string | Date;
      action?: 'all' | 'target_offer' | 'safe_page' | 'bot' | 'datacenter';
      country?: string;
      deviceType?: string;
      trafficChannel?: string;
      clickIdType?: string;
      asn?: string;
      integrationMethod?: string;
      uniqueOnly?: boolean;
      minFraudScore?: number;
      search?: string;
      page?: number; 
      limit?: number;
      cursor?: string;
      useCursor?: boolean;
      direction?: 'forward' | 'backward';
      includeTotalCount?: boolean;
    } = {}
  ) {
    const page = options.page || 1;
    // Clamp page size to a sane range so a single request cannot ask the DB
    // for an unbounded number of rows and exhaust memory.
    const limit = Math.min(Math.max(options.limit || 50, 1), 500);
    const skip = (page - 1) * limit;

    const effectiveUserId = this.requireUserId(userId);
    const where: any = { link: { userId: effectiveUserId } };

    if (options.linkId) {
      where.linkId = options.linkId;
    }

    if (options.isBot !== undefined) {
      where.isBot = options.isBot;
    }

    if (options.country) {
      where.country = { equals: options.country, mode: 'insensitive' };
    }

    if (options.deviceType) {
      where.deviceType = { equals: options.deviceType, mode: 'insensitive' };
    }

    if (options.trafficChannel) {
      where.trafficChannel = options.trafficChannel;
    }

    if (options.clickIdType) {
      where.clickIdType = options.clickIdType;
    }

    if (options.asn) {
      where.asn = options.asn;
    }

    if (options.integrationMethod) {
      where.integrationMethod = options.integrationMethod;
    }

    if (options.uniqueOnly) {
      where.isUnique = true;
    }

    if (options.minFraudScore !== undefined && !Number.isNaN(options.minFraudScore)) {
      where.fraudScore = { gte: options.minFraudScore };
    }

    if (options.timeRange !== 'all' && (options.timeRange || options.startDate || options.endDate)) {
      const { start, end } = computeDateRange(options.timeRange || 'today', options.startDate, options.endDate);
      where.timestamp = {
        gte: start,
        lte: end
      };
    }

    if (options.action === 'bot') {
      where.isBot = true;
    } else if (options.action === 'datacenter') {
      where.networkType = 'datacenter';
    } else if (options.action === 'target_offer') {
      where.decision = 'target';
    } else if (options.action === 'safe_page') {
      where.decision = 'safe';
    }

    if (options.search) {
      where.OR = [
        { ipAddress: { contains: options.search, mode: 'insensitive' } },
        { country: { contains: options.search, mode: 'insensitive' } },
        { region: { contains: options.search, mode: 'insensitive' } },
        { city: { contains: options.search, mode: 'insensitive' } },
        { trafficChannel: { contains: options.search, mode: 'insensitive' } },
        { utmSource: { contains: options.search, mode: 'insensitive' } },
        { utmCampaign: { contains: options.search, mode: 'insensitive' } },
        { clickId: { contains: options.search, mode: 'insensitive' } },
        { asn: { contains: options.search, mode: 'insensitive' } },
        { isp: { contains: options.search, mode: 'insensitive' } },
        { matchedRuleName: { contains: options.search, mode: 'insensitive' } },
        { destinationUrl: { contains: options.search, mode: 'insensitive' } },
        { botName: { contains: options.search, mode: 'insensitive' } },
        { browser: { contains: options.search, mode: 'insensitive' } },
        { userAgent: { contains: options.search, mode: 'insensitive' } }
      ];
    }

    const selectIncludes = {
      link: {
        select: { name: true, slug: true, fallbackUrl: true }
      }
    };

    if (options.cursor !== undefined || options.useCursor) {
      const cursorLimit = Math.min(limit, 100);
      const result = await paginateWithCursor(db.trafficLog, {
        where,
        cursor: options.cursor || undefined,
        limit: cursorLimit,
        direction: options.direction || 'forward',
        sortField: 'timestamp',
        sortOrder: 'desc',
        include: selectIncludes,
        includeTotalCount: Boolean(options.includeTotalCount)
      });

      return {
        logs: result.items,
        pageInfo: result.pageInfo,
        total: result.pageInfo.totalCount,
        pagination: {
          page,
          limit: cursorLimit,
          total: result.pageInfo.totalCount || 0,
          totalPages: Math.ceil((result.pageInfo.totalCount || 0) / cursorLimit)
        }
      };
    }

    const [logs, total] = await Promise.all([
      db.trafficLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
        include: selectIncludes
      }),
      db.trafficLog.count({ where })
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  private static readonly DIMENSION_EXPRESSION_MAP: Record<string, { sqlExpr: string; orderBy: string }> = {
    date: { sqlExpr: `TO_CHAR("timestamp", 'YYYY-MM-DD')`, orderBy: `dimension_key DESC` },
    time: { sqlExpr: `TO_CHAR("timestamp", 'HH24') || ':00'`, orderBy: `dimension_key ASC` },
    days: { sqlExpr: `TRIM(TO_CHAR("timestamp", 'Day'))`, orderBy: `hits DESC` },
    flows: { sqlExpr: `COALESCE(NULLIF("matchedRuleName", ''), 'Default Safe Fallback')`, orderBy: `hits DESC` },
    countries: { sqlExpr: `COALESCE(NULLIF("country", ''), 'XX')`, orderBy: `hits DESC` },
    cities: { sqlExpr: `COALESCE(NULLIF("city", ''), 'Unknown')`, orderBy: `hits DESC` },
    devices: { sqlExpr: `COALESCE(NULLIF("deviceType", ''), 'unknown')`, orderBy: `hits DESC` },
    os: { sqlExpr: `COALESCE(NULLIF("os", ''), 'Unknown OS')`, orderBy: `hits DESC` },
    browsers: { sqlExpr: `COALESCE(NULLIF("browser", ''), 'Unknown Browser')`, orderBy: `hits DESC` },
    brands: { sqlExpr: `COALESCE(NULLIF("deviceBrand", ''), 'Unknown')`, orderBy: `hits DESC` },
    languages: { sqlExpr: `COALESCE(NULLIF("language", ''), 'Unknown')`, orderBy: `hits DESC` },
    timezones: { sqlExpr: `COALESCE(NULLIF("timezone", ''), 'Unknown')`, orderBy: `hits DESC` },
    connection_type: { sqlExpr: `COALESCE(NULLIF("connectionType", ''), COALESCE(NULLIF("networkType", ''), 'unknown'))`, orderBy: `hits DESC` },
    request_type: { sqlExpr: `COALESCE(NULLIF("requestType", ''), COALESCE("integrationMethod", 'Direct Edge'))`, orderBy: `hits DESC` },
    filters: { sqlExpr: `COALESCE(NULLIF("filterSummary", ''), 'Evaluated')`, orderBy: `hits DESC` },
    domains: { sqlExpr: `COALESCE(NULLIF("entryDomain", ''), 'Direct Host')`, orderBy: `hits DESC` },
    utm_source: { sqlExpr: `COALESCE(NULLIF("utmSource", ''), 'None')`, orderBy: `hits DESC` },
    utm_medium: { sqlExpr: `COALESCE(NULLIF("utmMedium", ''), 'None')`, orderBy: `hits DESC` },
    utm_campaign: { sqlExpr: `COALESCE(NULLIF("utmCampaign", ''), 'None')`, orderBy: `hits DESC` },
    utm_content: { sqlExpr: `COALESCE(NULLIF("utmContent", ''), 'None')`, orderBy: `hits DESC` },
    utm_term: { sqlExpr: `COALESCE(NULLIF("utmTerm", ''), 'None')`, orderBy: `hits DESC` },
    utm_id: { sqlExpr: `COALESCE(NULLIF("utmId", ''), 'None')`, orderBy: `hits DESC` },
    ad_network: { sqlExpr: `COALESCE(NULLIF("adNetwork", ''), COALESCE(NULLIF("trafficChannel", ''), 'Direct'))`, orderBy: `hits DESC` },
    campaign_id: { sqlExpr: `COALESCE(NULLIF("campaignId", ''), 'None')`, orderBy: `hits DESC` },
    adset_id: { sqlExpr: `COALESCE(NULLIF("adsetId", ''), 'None')`, orderBy: `hits DESC` },
    ad_id: { sqlExpr: `COALESCE(NULLIF("adId", ''), 'None')`, orderBy: `hits DESC` },
    resolutions: { sqlExpr: `COALESCE(CAST("screenWidth" AS text) || 'x' || CAST("screenHeight" AS text), 'Unknown')`, orderBy: `hits DESC` },
    landing_pages: { sqlExpr: `COALESCE(NULLIF("requestPath", ''), '/')`, orderBy: `hits DESC` },
    connection_speed: { sqlExpr: `UPPER(COALESCE(NULLIF("connectionEffectiveType", ''), 'Unknown'))`, orderBy: `hits DESC` },
    browser_version: { sqlExpr: `TRIM(COALESCE(NULLIF("browser", ''), 'Unknown') || ' ' || COALESCE("browserVersion", ''))`, orderBy: `hits DESC` },
    os_version: { sqlExpr: `TRIM(COALESCE(NULLIF("os", ''), 'Unknown') || ' ' || COALESCE("osVersion", ''))`, orderBy: `hits DESC` },
    device_model: { sqlExpr: `COALESCE(NULLIF("deviceModel", ''), COALESCE(NULLIF("deviceBrand", ''), 'Unknown'))`, orderBy: `hits DESC` },
  };

  /**
   * 16-Dimension Statistics Aggregator returning Hosts (Unique), Hits (Total),
   * Filtered (Safe/Blocked), Passed (Target), and Filter Ratio %.
   */
  static async getLinkDimensionAnalytics(
    linkId: string,
    userId: string | undefined,
    dimension: string,
    options: TrafficAnalyticsQueryOptions = {}
  ) {
    const effectiveUserId = this.requireUserId(userId);
    const link = await db.trafficLink.findFirst({
      where: { id: linkId, userId: effectiveUserId },
      select: { id: true, fallbackUrl: true },
    });
    if (!link) throw new Error('Link not found or unauthorized');

    const dimKey = String(dimension || 'date').toLowerCase().trim();
    const spec = this.DIMENSION_EXPRESSION_MAP[dimKey] || this.DIMENSION_EXPRESSION_MAP.date;
    const timeRange = options.timeRange || 'all';
    const { start, end } = computeDateRange(timeRange, options.startDate, options.endDate);
    const fallbackUrl = link.fallbackUrl || '';
    const targetCond = `("decision" = 'target' OR ("actionType" IS NULL AND "destinationUrl" != $2 AND "isBot" = false))`;

    const sqlParams: any[] = [linkId, fallbackUrl];
    let whereSql = `WHERE "linkId" = $1`;
    if (timeRange !== 'all') {
      sqlParams.push(start, end);
      whereSql += ` AND "timestamp" >= $${sqlParams.length - 1} AND "timestamp" <= $${sqlParams.length}`;
    }

    const limit = Math.min(Math.max(Number(options.limit || 100), 1), 500);
    const rows = (await db.$queryRawUnsafe(
      `
      SELECT
        ${spec.sqlExpr} as dimension_key,
        COUNT(DISTINCT COALESCE("visitorHash", "ipAddress"))::int as hosts,
        COUNT(*)::int as hits,
        COUNT(*) FILTER (WHERE NOT ${targetCond})::int as filtered,
        COUNT(*) FILTER (WHERE ${targetCond})::int as passed
      FROM "TrafficLog"
      ${whereSql}
      GROUP BY 1
      ORDER BY ${spec.orderBy}
      LIMIT ${limit}
      `,
      ...sqlParams
    )) as any[];

    return {
      dimension: dimKey,
      availableDimensions: Object.keys(this.DIMENSION_EXPRESSION_MAP),
      rows: (rows || []).map((r: any) => {
        const hits = Number(r.hits || 0);
        const hosts = Number(r.hosts || 0);
        const filtered = Number(r.filtered || 0);
        const passed = Number(r.passed || 0);
        return {
          key: String(r.dimension_key ?? 'Unknown'),
          hosts,
          hits,
          filtered,
          passed,
          ratio: hits > 0 ? Math.round((filtered / hits) * 1000) / 10 : 0,
        };
      }),
    };
  }

  /**
   * Full Visitor Lifetime Dossier & Behavioral Journey Profile.
   * Joins all matching TrafficLog visits (by visitorHash, externalId, visitSessionId, clickId)
   * and matching TrafficPixelLog conversions strictly scoped to linkId + userId.
   */
  static async getVisitorLifetimeProfile(
    userId: string | undefined,
    linkId: string,
    logId: string
  ) {
    const effectiveUserId = this.requireUserId(userId);
    const selectedLog = await db.trafficLog.findFirst({
      where: { id: logId, linkId, link: { userId: effectiveUserId } },
      include: {
        link: { select: { id: true, name: true, slug: true, fallbackUrl: true } }
      }
    });

    if (!selectedLog) {
      throw new Error('Traffic log record not found or unauthorized');
    }

    const buildVisitorOr = (rows: any[]) => {
      const hashes = new Set<string>();
      const externalIds = new Set<string>();
      const sessionIds = new Set<string>();
      const clickIds = new Set<string>();

      for (const r of rows) {
        if (typeof r?.visitorHash === 'string' && r.visitorHash.trim()) hashes.add(r.visitorHash.trim());
        if (typeof r?.externalId === 'string' && r.externalId.trim()) externalIds.add(r.externalId.trim());
        if (typeof r?.visitSessionId === 'string' && r.visitSessionId.trim()) sessionIds.add(r.visitSessionId.trim());
        if (typeof r?.clickId === 'string' && r.clickId.trim()) clickIds.add(r.clickId.trim());
      }

      const orList: any[] = [];
      if (hashes.size > 0) orList.push({ visitorHash: { in: Array.from(hashes).slice(0, 10) } });
      if (externalIds.size > 0) orList.push({ externalId: { in: Array.from(externalIds).slice(0, 10) } });
      if (sessionIds.size > 0) orList.push({ visitSessionId: { in: Array.from(sessionIds).slice(0, 25) } });
      if (clickIds.size > 0) orList.push({ clickId: { in: Array.from(clickIds).slice(0, 10) } });
      return orList;
    };

    let initialOr = buildVisitorOr([selectedLog]);
    if (initialOr.length === 0) {
      if (selectedLog.ipAddress && selectedLog.userAgent) {
        initialOr = [{ ipAddress: selectedLog.ipAddress, userAgent: selectedLog.userAgent }];
      } else {
        initialOr = [{ id: selectedLog.id }];
      }
    }

    const seedRows = (await db.trafficLog.findMany({
      where: { linkId, link: { userId: effectiveUserId }, OR: initialOr },
      orderBy: { timestamp: 'desc' },
      take: 50,
    })) || [selectedLog];

    const expandedOr = buildVisitorOr([selectedLog, ...seedRows]);
    const finalWhere = {
      linkId,
      link: { userId: effectiveUserId },
      OR: expandedOr.length > 0 ? expandedOr : initialOr,
    };

    const [visitRowsRaw, totalVisitsRaw] = await Promise.all([
      db.trafficLog.findMany({
        where: finalWhere,
        orderBy: { timestamp: 'desc' },
        take: 100,
      }),
      typeof db.trafficLog.count === 'function'
        ? db.trafficLog.count({ where: finalWhere })
        : Promise.resolve(seedRows.length),
    ]);

    const visitRows: any[] = Array.isArray(visitRowsRaw) && visitRowsRaw.length > 0
      ? visitRowsRaw
      : (seedRows.length > 0 ? seedRows : [selectedLog]);

    if (!visitRows.some((v) => v.id === selectedLog.id)) {
      visitRows.unshift(selectedLog);
    }

    const totalVisits = Math.max(Number(totalVisitsRaw || 0), visitRows.length);
    const chronoVisits = [...visitRows].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    let firstSeenAt = chronoVisits[0]?.timestamp || selectedLog.timestamp;
    if (totalVisits > visitRows.length && typeof db.trafficLog.findFirst === 'function') {
      const oldest = await db.trafficLog.findFirst({
        where: finalWhere,
        orderBy: { timestamp: 'asc' },
        select: { timestamp: true },
      });
      if (oldest?.timestamp) firstSeenAt = oldest.timestamp;
    }
    const lastSeenAt = chronoVisits[chronoVisits.length - 1]?.timestamp || selectedLog.timestamp;

    // Fetch matching pixel / CAPI conversions
    const ipSet = new Set<string>();
    const uaSet = new Set<string>();
    const cidSet = new Set<string>();
    for (const v of visitRows) {
      if (typeof v.ipAddress === 'string' && v.ipAddress.trim() && v.ipAddress !== 'unknown') {
        ipSet.add(v.ipAddress.trim());
      }
      if (typeof v.userAgent === 'string' && v.userAgent.trim()) {
        uaSet.add(v.userAgent.trim());
      }
      if (typeof v.clickId === 'string' && v.clickId.trim()) {
        cidSet.add(v.clickId.trim());
      }
    }

    const pixelOr: any[] = [];
    if (ipSet.size > 0) pixelOr.push({ ipAddress: { in: Array.from(ipSet).slice(0, 10) } });
    for (const cid of Array.from(cidSet).slice(0, 5)) {
      pixelOr.push({ fbc: { contains: cid } });
    }

    let pixelEvents: any[] = [];
    if (pixelOr.length > 0 && db.trafficPixelLog?.findMany) {
      const rawPixels = (await db.trafficPixelLog.findMany({
        where: { linkId, OR: pixelOr },
        orderBy: { timestamp: 'desc' },
        take: 100,
      })) || [];

      const firstMs = new Date(firstSeenAt).getTime() - 120_000;
      const lastMs = new Date(lastSeenAt).getTime() + 2 * 3600_000;
      pixelEvents = rawPixels.filter((p: any) => {
        if (p.fbc && Array.from(cidSet).some((cid) => String(p.fbc).includes(cid))) return true;
        if (p.userAgent && uaSet.has(p.userAgent)) return true;
        const tsMs = new Date(p.timestamp).getTime();
        return Number.isFinite(tsMs) && tsMs >= firstMs && tsMs <= lastMs;
      });
    }

    // Aggregate behavioral journeys across distinct sessions
    const fallbackUrl = selectedLog.link?.fallbackUrl || '';
    const sessionBucket = new Map<string, any>();
    const allScrollStops: any[] = [];
    const allCtaClicks: any[] = [];
    const allOutboundClicks: any[] = [];
    const allFormInteractions: any[] = [];
    const timelineItems: any[] = [];

    const channelsSeen = new Set<string>();
    const ipsSeen = new Set<string>();
    const geosSeen = new Set<string>();
    const ispsSeen = new Set<string>();
    const devicesSeen = new Set<string>();
    const gatewaysSeen = new Set<string>();
    const externalIdsSeen = new Set<string>();
    const clickIdsSeenMap = new Map<string, { type: string; value: string }>();

    let offerVisits = 0;
    let safeVisits = 0;
    let botHits = 0;
    let maxScrollDepthPct = 0;

    for (const v of chronoVisits) {
      const isTarget =
        v.decision === 'target' ||
        (!v.actionType && v.destinationUrl !== fallbackUrl && !v.isBot);
      if (v.isBot) botHits++;
      if (isTarget) offerVisits++;
      else safeVisits++;

      if (v.trafficChannel) channelsSeen.add(v.trafficChannel);
      if (v.ipAddress) ipsSeen.add(v.ipAddress);
      const geoLabel = [v.city && v.city !== 'Unknown' ? v.city : '', v.region || '', v.country || '']
        .filter(Boolean)
        .join(', ');
      if (geoLabel) geosSeen.add(geoLabel);
      if (v.isp || v.asnOrg) ispsSeen.add(v.isp || v.asnOrg);
      const devLabel = [v.deviceBrand || '', v.deviceType || '', v.os || '', v.browser || '']
        .filter(Boolean)
        .join(' · ');
      if (devLabel) devicesSeen.add(devLabel);
      if (v.integrationMethod) gatewaysSeen.add(v.integrationMethod);
      if (v.externalId) externalIdsSeen.add(v.externalId);
      if (v.clickIdType || v.clickId) {
        const key = `${v.clickIdType || 'click'}:${v.clickId || 'present'}`;
        clickIdsSeenMap.set(key, { type: v.clickIdType || 'click_id', value: v.clickId || 'present' });
      }

      timelineItems.push({
        type: 'visit',
        label: `${isTarget ? 'Target Offer Routed' : 'Safe Page Served'} (${v.integrationMethod || 'direct_route'})`,
        detail: `${v.trafficChannel || 'Direct'} · ${v.ipAddress || '—'}${geoLabel ? ` · ${geoLabel}` : ''} → ${v.destinationUrl}`,
        ts: new Date(v.timestamp).toISOString(),
        sourceLogId: v.id,
      });

      const sanitized = v.sessionJourneyJson
        ? sanitizeJourneyPayload(v.sessionJourneyJson, v.visitSessionId || v.id)
        : null;

      if (sanitized) {
        const bucketKey = v.visitSessionId || v.id;
        const prev = sessionBucket.get(bucketKey);
        if (!prev) {
          sessionBucket.set(bucketKey, sanitized);
        } else {
          sessionBucket.set(
            bucketKey,
            mergeSessionJourneys(prev, sanitized, bucketKey) || sanitized
          );
        }

        if (sanitized.maxScrollDepthPct > maxScrollDepthPct) {
          maxScrollDepthPct = sanitized.maxScrollDepthPct;
        }
      }
    }

    let totalActiveDwellMs = 0;
    let totalPageMs = 0;
    let totalScrollUp = 0;
    let totalScrollDown = 0;
    let totalScrollEvents = 0;
    let totalCopies = 0;
    let totalIdleCount = 0;

    for (const s of sessionBucket.values()) {
      totalActiveDwellMs += Number(s.activeDwellMs || 0);
      totalPageMs += Number(s.totalPageMs || 0);
      totalScrollUp += Number(s.scrollUpCount || 0);
      totalScrollDown += Number(s.scrollDownCount || 0);
      totalScrollEvents += Number(s.totalScrollEvents || 0);
      totalCopies += Number(s.copyCount || 0);
      totalIdleCount += Number(s.idleCount || 0);
      if (Array.isArray(s.scrollStops)) allScrollStops.push(...s.scrollStops);
      if (Array.isArray(s.ctaClicks)) allCtaClicks.push(...s.ctaClicks);
      if (Array.isArray(s.outboundClicks)) allOutboundClicks.push(...s.outboundClicks);
      if (Array.isArray(s.formInteractions)) allFormInteractions.push(...s.formInteractions);
      if (Array.isArray(s.timeline)) timelineItems.push(...s.timeline);
    }

    for (const px of pixelEvents) {
      timelineItems.push({
        type: 'conversion',
        label: `Pixel / CAPI: ${px.eventName} (${px.platform || 'meta'})`,
        detail: `Browser: ${px.browserFired ? 'Fired' : 'No'} · CAPI: ${px.capiFired ? (px.capiStatus || 'Sent') : 'Skipped'}${px.capiLatencyMs ? ` (${px.capiLatencyMs}ms)` : ''}`,
        ts: new Date(px.timestamp).toISOString(),
        pixelEventId: px.eventId,
      });
    }

    // Deduplicate timeline items & sort chronologically ascending
    const timelineDedup = new Map<string, any>();
    for (const ev of timelineItems) {
      const key = `${ev.type}|${ev.ts}|${ev.label}|${ev.detail || ''}`;
      if (!timelineDedup.has(key)) {
        timelineDedup.set(key, ev);
      }
    }
    const sortedTimeline = Array.from(timelineDedup.values())
      .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
      .slice(-250);

    // Deduplicate scroll stops & form interactions
    const dedupList = <T extends { ts?: string }>(items: T[], maxItems: number): T[] => {
      const seen = new Set<string>();
      const out: T[] = [];
      for (const item of items) {
        const key = `${item.ts || ''}|${JSON.stringify(item)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out.slice(-maxItems);
    };

    const hydratedSelectedJourney =
      (selectedLog.visitSessionId ? sessionBucket.get(selectedLog.visitSessionId) : null) ||
      sessionBucket.get(selectedLog.id) ||
      sanitizeJourneyPayload(selectedLog.sessionJourneyJson, selectedLog.visitSessionId || selectedLog.id) ||
      null;

    return {
      selectedLog: {
        ...selectedLog,
        ...(hydratedSelectedJourney ? { sessionJourneyJson: hydratedSelectedJourney } : {}),
      },
      lifetime: {
        firstSeenAt,
        lastSeenAt,
        totalVisits,
        loadedVisits: visitRows.length,
        offerVisits,
        safeVisits,
        botHits,
        conversionsCount: pixelEvents.length,
        capiDispatchedCount: pixelEvents.filter((p) => p.capiFired).length,
        totalActiveDwellMs,
        totalPageMs,
        maxScrollDepthPct,
        totalScrollUp,
        totalScrollDown,
        totalScrollEvents,
        totalCopies,
        totalIdleCount,
        ipsSeen: Array.from(ipsSeen),
        geosSeen: Array.from(geosSeen),
        ispsSeen: Array.from(ispsSeen),
        devicesSeen: Array.from(devicesSeen),
        channelsSeen: Array.from(channelsSeen),
        gatewaysSeen: Array.from(gatewaysSeen),
        externalIdsSeen: Array.from(externalIdsSeen),
        clickIdsSeen: Array.from(clickIdsSeenMap.values()),
        scrollStops: dedupList(allScrollStops, 50),
        ctaClicks: dedupList(allCtaClicks, 50),
        outboundClicks: dedupList(allOutboundClicks, 50),
        formInteractions: dedupList(allFormInteractions, 40),
        timeline: sortedTimeline,
      },
      visits: visitRows.map((v) => {
        const isTarget =
          v.decision === 'target' ||
          (!v.actionType && v.destinationUrl !== fallbackUrl && !v.isBot);
        const j = v.sessionJourneyJson
          ? sanitizeJourneyPayload(v.sessionJourneyJson, v.visitSessionId || v.id)
          : null;
        return {
          id: v.id,
          timestamp: v.timestamp,
          decision: isTarget ? 'target' : 'safe',
          actionType: v.actionType,
          integrationMethod: v.integrationMethod,
          trafficChannel: v.trafficChannel,
          clickIdType: v.clickIdType,
          clickId: v.clickId,
          ipAddress: v.ipAddress,
          country: v.country,
          region: v.region,
          city: v.city,
          isp: v.isp || v.asnOrg,
          deviceType: v.deviceType,
          os: v.os,
          browser: v.browser,
          matchedRuleName: v.matchedRuleName,
          destinationUrl: v.destinationUrl,
          fraudScore: v.fraudScore,
          latencyMs: v.latencyMs,
          visitSessionId: v.visitSessionId,
          externalId: v.externalId,
          hasJourney: Boolean(j),
          maxScrollDepthPct: j?.maxScrollDepthPct ?? 0,
          activeDwellMs: j?.activeDwellMs ?? 0,
          formsCount: Array.isArray(j?.formInteractions) ? j.formInteractions.length : 0,
        };
      }),
      pixelEvents: pixelEvents.map((p) => ({
        id: p.id,
        timestamp: p.timestamp,
        platform: p.platform,
        pixelId: p.pixelId,
        eventId: p.eventId,
        eventName: p.eventName,
        deliverySource: p.deliverySource,
        browserFired: Boolean(p.browserFired),
        capiFired: Boolean(p.capiFired),
        capiStatus: p.capiStatus,
        capiLatencyMs: p.capiLatencyMs,
        isBotFiltered: Boolean(p.isBotFiltered),
        fbp: p.fbp,
        fbc: p.fbc,
      })),
    };
  }
}
