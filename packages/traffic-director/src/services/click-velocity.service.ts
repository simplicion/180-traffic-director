import { getCache, setCache, atomicIncrWithTtl } from '@workspace/backend-infra';
import { parseAndNormalizeIp } from '../utils/ip-address';

export interface VelocityTelemetry {
  normalizedIp: string;
  subnetKey: string;
  ipClicks1m: number;
  ipClicks24h: number;
  subnetClicks1m: number;
  isBurst: boolean;
  recordedAt: string;
}

interface VelocityBucket {
  minuteWindowStart: number;
  minuteCount: number;
  dayWindowStart: number;
  dayCount: number;
}

/**
 * High-speed bounded in-memory sliding-window click velocity tracker
 * with optional async Redis synchronization when REDIS_URL is set.
 *
 * Tracks exact normalized IPs (IPv4/IPv6) as well as /24 (IPv4) and /64 (IPv6) subnets
 * to catch high-frequency scrapers and automated click-fraud bursts in sub-millisecond time.
 */
export class ClickVelocityService {
  private static readonly MAX_ENTRIES = 20_000;
  private static readonly MINUTE_MS = 60_000;
  private static readonly DAY_MS = 24 * 60 * 60_000;
  private static readonly DEFAULT_BURST_1M = 10;
  private static readonly DEFAULT_SUBNET_BURST_1M = 30;

  private static ipBuckets = new Map<string, VelocityBucket>();
  private static subnetBuckets = new Map<string, VelocityBucket>();
  private static linkWarmupCounters = new Map<string, number>();
  private static lastRedisVelSyncAt = new Map<string, number>();
  private static pendingWarmupRedisDeltas = new Map<string, number>();
  private static warmupFlushTimer: NodeJS.Timeout | null = null;

  static extractSubnetKey(normalizedIp: string, version: 4 | 6 | null): string {
    if (!normalizedIp) return 'unknown';
    if (version === 4) {
      const octets = normalizedIp.split('.');
      return octets.length === 4 ? `${octets[0]}.${octets[1]}.${octets[2]}.0/24` : normalizedIp;
    }
    if (version === 6) {
      // Expand minimal /64 prefix cleanly by extracting top 4 hextets when canonicalized
      const parts = normalizedIp.split('::');
      const left = parts[0] ? parts[0].split(':').filter(Boolean) : [];
      const right = parts[1] ? parts[1].split(':').filter(Boolean) : [];
      let full: string[] = [];
      if (parts.length === 2) {
        const missing = Math.max(0, 8 - (left.length + right.length));
        full = [...left, ...Array(missing).fill('0'), ...right];
      } else {
        full = left;
      }
      const prefix64 = full.slice(0, 4).map((h) => h.padStart(4, '0')).join(':');
      return prefix64 ? `${prefix64}::/64` : normalizedIp;
    }
    return normalizedIp;
  }

  private static incrementBucket(
    map: Map<string, VelocityBucket>,
    key: string,
    now: number
  ): VelocityBucket {
    let bucket = map.get(key);
    if (!bucket) {
      if (map.size >= this.MAX_ENTRIES) {
        const firstKey = map.keys().next().value;
        if (firstKey !== undefined) map.delete(firstKey);
      }
      bucket = {
        minuteWindowStart: now,
        minuteCount: 0,
        dayWindowStart: now,
        dayCount: 0,
      };
      map.set(key, bucket);
    }

    if (now - bucket.minuteWindowStart >= this.MINUTE_MS) {
      bucket.minuteWindowStart = now;
      bucket.minuteCount = 0;
    }
    if (now - bucket.dayWindowStart >= this.DAY_MS) {
      bucket.dayWindowStart = now;
      bucket.dayCount = 0;
    }

    bucket.minuteCount += 1;
    bucket.dayCount += 1;
    return bucket;
  }

  private static readBucket(map: Map<string, VelocityBucket>, key: string, now: number): { minuteCount: number; dayCount: number } {
    const bucket = map.get(key);
    if (!bucket) return { minuteCount: 0, dayCount: 0 };
    return {
      minuteCount: now - bucket.minuteWindowStart < this.MINUTE_MS ? bucket.minuteCount : 0,
      dayCount: now - bucket.dayWindowStart < this.DAY_MS ? bucket.dayCount : 0,
    };
  }

  /**
   * Synchronously records a hit on the hot edge path and returns current velocity counts.
   * Optionally mirrors non-blocking snapshot updates to Redis when REDIS_URL is configured.
   */
  static recordAndInspect(
    linkId: string,
    rawIp: string,
    nowMs: number = Date.now()
  ): VelocityTelemetry {
    const parsed = parseAndNormalizeIp(rawIp || '');
    const normalizedIp = parsed.valid ? parsed.ip : String(rawIp || 'unknown').trim() || 'unknown';
    const subnet = parsed.valid ? this.extractSubnetKey(normalizedIp, parsed.version) : normalizedIp;

    const ipKey = `${linkId}:${normalizedIp}`;
    const subKey = `${linkId}:sub:${subnet}`;

    const ipBucket = this.incrementBucket(this.ipBuckets, ipKey, nowMs);
    const subBucket = this.incrementBucket(this.subnetBuckets, subKey, nowMs);

    const isBurst =
      ipBucket.minuteCount > this.DEFAULT_BURST_1M ||
      subBucket.minuteCount > this.DEFAULT_SUBNET_BURST_1M;

    if (process.env.REDIS_URL?.trim() && (isBurst || ipBucket.minuteCount % 10 === 0)) {
      const lastSync = this.lastRedisVelSyncAt.get(ipKey) || 0;
      if (nowMs - lastSync >= 2000) {
        if (this.lastRedisVelSyncAt.size >= this.MAX_ENTRIES) {
          const oldest = this.lastRedisVelSyncAt.keys().next().value;
          if (oldest !== undefined) this.lastRedisVelSyncAt.delete(oldest);
        }
        this.lastRedisVelSyncAt.set(ipKey, nowMs);
        setCache(`td:vel:${ipKey}`, { m: ipBucket.minuteCount, d: ipBucket.dayCount, t: nowMs }, 86400).catch(() => {});
      }
    }

    return {
      normalizedIp,
      subnetKey: subnet,
      ipClicks1m: ipBucket.minuteCount,
      ipClicks24h: ipBucket.dayCount,
      subnetClicks1m: subBucket.minuteCount,
      isBurst,
      recordedAt: new Date(nowMs).toISOString(),
    };
  }

  /**
   * Read-only inspection without mutating counters.
   */
  static inspect(linkId: string, rawIp: string, nowMs: number = Date.now()): VelocityTelemetry {
    const parsed = parseAndNormalizeIp(rawIp || '');
    const normalizedIp = parsed.valid ? parsed.ip : String(rawIp || 'unknown').trim() || 'unknown';
    const subnet = parsed.valid ? this.extractSubnetKey(normalizedIp, parsed.version) : normalizedIp;

    const ipStats = this.readBucket(this.ipBuckets, `${linkId}:${normalizedIp}`, nowMs);
    const subStats = this.readBucket(this.subnetBuckets, `${linkId}:sub:${subnet}`, nowMs);

    return {
      normalizedIp,
      subnetKey: subnet,
      ipClicks1m: ipStats.minuteCount,
      ipClicks24h: ipStats.dayCount,
      subnetClicks1m: subStats.minuteCount,
      isBurst:
        ipStats.minuteCount > this.DEFAULT_BURST_1M ||
        subStats.minuteCount > this.DEFAULT_SUBNET_BURST_1M,
      recordedAt: new Date(nowMs).toISOString(),
    };
  }

  static async hydrateFromRedis(linkId: string, rawIp: string): Promise<void> {
    if (!process.env.REDIS_URL?.trim()) return;
    const parsed = parseAndNormalizeIp(rawIp || '');
    const normalizedIp = parsed.valid ? parsed.ip : String(rawIp || '').trim();
    if (!normalizedIp) return;
    const ipKey = `${linkId}:${normalizedIp}`;
    try {
      const saved = await getCache(`td:vel:${ipKey}`);
      if (saved && typeof saved.t === 'number') {
        const now = Date.now();
        if (!this.ipBuckets.has(ipKey)) {
          this.ipBuckets.set(ipKey, {
            minuteWindowStart: saved.t,
            minuteCount: now - saved.t < this.MINUTE_MS ? Number(saved.m || 0) : 0,
            dayWindowStart: saved.t,
            dayCount: now - saved.t < this.DAY_MS ? Number(saved.d || 0) : 0,
          });
        }
      }
    } catch {}
  }

  static recordLinkHit(linkId: string): number {
    const prev = this.linkWarmupCounters.get(linkId);
    const next = (prev || 0) + 1;
    if (prev !== undefined) this.linkWarmupCounters.delete(linkId);
    else if (this.linkWarmupCounters.size >= this.MAX_ENTRIES) {
      const firstKey = this.linkWarmupCounters.keys().next().value;
      if (firstKey !== undefined) this.linkWarmupCounters.delete(firstKey);
    }
    this.linkWarmupCounters.set(linkId, next);
    if (process.env.REDIS_URL?.trim()) {
      this.pendingWarmupRedisDeltas.set(linkId, (this.pendingWarmupRedisDeltas.get(linkId) || 0) + 1);
      if (!this.warmupFlushTimer) {
        this.warmupFlushTimer = setTimeout(() => {
          this.warmupFlushTimer = null;
          const batch = Array.from(this.pendingWarmupRedisDeltas.entries());
          this.pendingWarmupRedisDeltas.clear();
          for (const [id] of batch) {
            atomicIncrWithTtl(`td:warmup:${id}`, 7 * 86400 * 1000).catch(() => {});
          }
        }, 1000);
        this.warmupFlushTimer.unref?.();
      }
    }
    return next;
  }

  static inspectLinkHitCount(linkId: string): number {
    return this.linkWarmupCounters.get(linkId) || 0;
  }

  static resetForTests(): void {
    this.ipBuckets.clear();
    this.subnetBuckets.clear();
    this.linkWarmupCounters.clear();
    this.lastRedisVelSyncAt.clear();
    this.pendingWarmupRedisDeltas.clear();
    if (this.warmupFlushTimer) {
      clearTimeout(this.warmupFlushTimer);
      this.warmupFlushTimer = null;
    }
  }
}
