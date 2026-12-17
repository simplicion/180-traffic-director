import { getCache, setCache, delCache } from '@workspace/backend-infra';

export interface RateLimitStoreResult {
  totalHits: number;
  resetTime: Date;
}

/**
 * Distributed Redis-backed rate-limit store compatible with express-rate-limit v7.
 * Falls back transparently to bounded in-memory counters if Redis is unconfigured or errors.
 */
export class RedisRateLimitStore {
  private windowMs = 60_000;
  readonly prefix: string;
  private readonly fallbackHits = new Map<string, { count: number; resetAt: number }>();
  private readonly maxFallbackKeys = 10_000;

  constructor(prefix = 'td:rl:') {
    this.prefix = prefix;
  }

  init(options: { windowMs: number }): void {
    if (options && typeof options.windowMs === 'number' && options.windowMs > 0) {
      this.windowMs = options.windowMs;
    }
  }

  private incrementFallback(key: string): RateLimitStoreResult {
    const now = Date.now();
    const existing = this.fallbackHits.get(key);
    if (!existing || existing.resetAt <= now) {
      if (this.fallbackHits.size >= this.maxFallbackKeys) {
        const oldest = this.fallbackHits.keys().next().value;
        if (oldest !== undefined) this.fallbackHits.delete(oldest);
      }
      const resetAt = now + this.windowMs;
      this.fallbackHits.set(key, { count: 1, resetAt });
      return { totalHits: 1, resetTime: new Date(resetAt) };
    }
    existing.count += 1;
    return { totalHits: existing.count, resetTime: new Date(existing.resetAt) };
  }

  async increment(key: string): Promise<RateLimitStoreResult> {
    if (!process.env.REDIS_URL?.trim()) {
      return this.incrementFallback(key);
    }
    const fullKey = `${this.prefix}${key}`;
    try {
      const now = Date.now();
      const existing = await getCache(fullKey);
      if (existing && typeof existing.count === 'number' && typeof existing.resetAt === 'number' && existing.resetAt > now) {
        const nextCount = existing.count + 1;
        const ttlSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        await setCache(fullKey, { count: nextCount, resetAt: existing.resetAt }, ttlSec);
        return { totalHits: nextCount, resetTime: new Date(existing.resetAt) };
      }
      const resetAt = now + this.windowMs;
      const ttlSec = Math.max(1, Math.ceil(this.windowMs / 1000));
      await setCache(fullKey, { count: 1, resetAt }, ttlSec);
      return { totalHits: 1, resetTime: new Date(resetAt) };
    } catch {
      return this.incrementFallback(key);
    }
  }

  async decrement(key: string): Promise<void> {
    if (!process.env.REDIS_URL?.trim()) {
      const existing = this.fallbackHits.get(key);
      if (existing && existing.count > 0) existing.count -= 1;
      return;
    }
    try {
      const fullKey = `${this.prefix}${key}`;
      const existing = await getCache(fullKey);
      if (existing && typeof existing.count === 'number' && existing.count > 0 && existing.resetAt > Date.now()) {
        const ttlSec = Math.max(1, Math.ceil((existing.resetAt - Date.now()) / 1000));
        await setCache(fullKey, { count: existing.count - 1, resetAt: existing.resetAt }, ttlSec);
      }
    } catch {}
  }

  async resetKey(key: string): Promise<void> {
    this.fallbackHits.delete(key);
    if (process.env.REDIS_URL?.trim()) {
      try {
        await delCache(`${this.prefix}${key}`);
      } catch {}
    }
  }
}
