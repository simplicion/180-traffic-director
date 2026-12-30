import Redis from 'ioredis';

// Track active Redis client lazily so runtime/test REDIS_URL changes work cleanly
let activeRedisUrl = '';
let activeSubscriberUrl = '';
export let redisClient: Redis | null = null;
let subscriberClient: Redis | null = null;
const invalidationHandlers = new Map<string, Set<(payload: any) => void>>();
let lastWarnAt = 0;

function warnThrottled(msg: string, err?: any): void {
  const now = Date.now();
  if (now - lastWarnAt > 15_000) {
    lastWarnAt = now;
    console.warn(msg, err?.message || err || '');
  }
}

export function getRedisClient(): Redis | null {
  const url = (process.env.REDIS_URL || '').trim();
  if (!url) {
    if (redisClient) {
      redisClient.disconnect();
      redisClient = null;
      activeRedisUrl = '';
    }
    return null;
  }

  if (redisClient && activeRedisUrl === url) {
    return redisClient;
  }

  if (redisClient) {
    redisClient.disconnect();
  }

  activeRedisUrl = url;
  redisClient = new Redis(url, {
    maxRetriesPerRequest: 1,
    commandTimeout: 250,
    connectTimeout: 2000,
    enableReadyCheck: true,
    enableOfflineQueue: false,
    enableAutoPipelining: true,
    retryStrategy: (times: number) => Math.min(times * 200, 3000),
  });

  redisClient.on('error', (err: any) => {
    warnThrottled('[Redis Cache] Error (failing open):', err);
  });

  redisClient.on('connect', () => {
    console.log('[Redis Cache] Connected successfully');
  });

  return redisClient;
}

// Initialize eagerly if REDIS_URL is already present at boot
getRedisClient();

export const getCache = async (key: string): Promise<any | null> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return null;
  try {
    const data = await client.get(key);
    if (data) return JSON.parse(data);
    return null;
  } catch (e) {
    warnThrottled(`[Redis Cache] Get error for key ${key}:`, e);
    return null;
  }
};

export const setCache = async (key: string, value: any, ttlSeconds: number = 300): Promise<void> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return;
  try {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    await client.setex(key, safeTtl, JSON.stringify(value));
  } catch (e) {
    warnThrottled(`[Redis Cache] Set error for key ${key}:`, e);
  }
};

export const delCache = async (key: string): Promise<void> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return;
  try {
    await client.del(key);
  } catch (e) {
    warnThrottled(`[Redis Cache] Del error for key ${key}:`, e);
  }
};

/**
 * Atomic single-roundtrip Redis counter with fixed-window TTL.
 * Uses Lua EVAL so INCR + conditional PEXPIRE execute atomically with zero race conditions.
 */
const ATOMIC_INCR_LUA = `
local c = redis.call('INCR', KEYS[1])
if c == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  return {c, tonumber(ARGV[1])}
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {c, ttl}
`;

export const atomicIncrWithTtl = async (
  key: string,
  windowMs: number
): Promise<{ count: number; ttlMs: number } | null> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return null;
  const safeWindowMs = Math.max(1000, Math.floor(windowMs));
  try {
    const res = (await client.eval(ATOMIC_INCR_LUA, 1, key, String(safeWindowMs))) as [number, number];
    const count = Number(res?.[0] || 0);
    const ttlMs = Number(res?.[1] || safeWindowMs);
    if (count > 0) {
      return { count, ttlMs };
    }
    return null;
  } catch (e) {
    warnThrottled(`[Redis Cache] Atomic INCR error for key ${key}:`, e);
    return null;
  }
};

const ATOMIC_DECR_LUA = `
local cur = tonumber(redis.call('GET', KEYS[1]) or '0')
if cur > 0 then
  return redis.call('DECR', KEYS[1])
end
return 0
`;

export const atomicDecr = async (key: string): Promise<void> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return;
  try {
    await client.eval(ATOMIC_DECR_LUA, 1, key);
  } catch {}
};

export const pingRedis = async (): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs: number | null;
  status: string;
}> => {
  const url = (process.env.REDIS_URL || '').trim();
  if (!url) {
    return { configured: false, connected: false, latencyMs: null, status: 'unconfigured' };
  }
  const client = getRedisClient();
  if (!client) {
    return { configured: true, connected: false, latencyMs: null, status: 'disconnected' };
  }
  if (client.status === 'wait' || client.status === 'connecting' || client.status === 'connect') {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 400);
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      client.once('ready', done);
      client.once('error', done);
    });
  }
  if (client.status !== 'ready') {
    return { configured: true, connected: false, latencyMs: null, status: client.status || 'connecting' };
  }
  const t0 = performance.now();
  try {
    await client.ping();
    return {
      configured: true,
      connected: true,
      latencyMs: Math.round((performance.now() - t0) * 100) / 100,
      status: client.status,
    };
  } catch {
    return { configured: true, connected: false, latencyMs: null, status: client.status || 'error' };
  }
};

function ensureSubscriberClient(): Redis | null {
  const url = (process.env.REDIS_URL || '').trim();
  if (!url) {
    if (subscriberClient) {
      subscriberClient.disconnect();
      subscriberClient = null;
      activeSubscriberUrl = '';
    }
    return null;
  }
  if (subscriberClient && activeSubscriberUrl === url && subscriberClient.status !== 'end') {
    return subscriberClient;
  }
  if (subscriberClient) {
    subscriberClient.disconnect();
    subscriberClient = null;
  }
  activeSubscriberUrl = url;
  subscriberClient = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    enableOfflineQueue: false,
    retryStrategy: (times: number) => Math.min(times * 300, 5000),
  });
  subscriberClient.on('ready', () => {
    for (const ch of invalidationHandlers.keys()) {
      subscriberClient?.subscribe(ch).catch(() => {});
    }
  });
  subscriberClient.on('error', (err: any) => {
    warnThrottled('[Redis PubSub] Subscriber error:', err);
  });
  subscriberClient.on('message', (channel: string, rawMsg: string) => {
    const handlers = invalidationHandlers.get(channel);
    if (!handlers || handlers.size === 0) return;
    let parsed: any = rawMsg;
    try {
      parsed = JSON.parse(rawMsg);
    } catch {}
    for (const fn of handlers) {
      try {
        fn(parsed);
      } catch {}
    }
  });
  return subscriberClient;
}

export const publishInvalidation = async (channel: string, payload: unknown): Promise<void> => {
  const client = getRedisClient();
  if (!client || client.status !== 'ready') return;
  try {
    await client.publish(channel, JSON.stringify(payload));
  } catch (e) {
    warnThrottled(`[Redis PubSub] Publish error on ${channel}:`, e);
  }
};

export const subscribeInvalidation = (
  channel: string,
  handler: (payload: any) => void
): (() => void) => {
  let set = invalidationHandlers.get(channel);
  const isNewChannel = !set;
  if (!set) {
    set = new Set();
    invalidationHandlers.set(channel, set);
  }
  set.add(handler);

  const sub = ensureSubscriberClient();
  if (sub && isNewChannel && sub.status === 'ready') {
    sub.subscribe(channel).catch(() => {});
  }

  return () => {
    const handlers = invalidationHandlers.get(channel);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        invalidationHandlers.delete(channel);
        subscriberClient?.unsubscribe(channel).catch(() => {});
      }
    }
  };
};

export const closeRedisConnections = async (): Promise<void> => {
  const ops: Promise<any>[] = [];
  if (redisClient) {
    const c = redisClient;
    redisClient = null;
    activeRedisUrl = '';
    if (c.status === 'ready') {
      ops.push(c.quit().catch(() => c.disconnect(false)));
    } else {
      try { c.disconnect(false); } catch {}
    }
  }
  if (subscriberClient) {
    const s = subscriberClient;
    subscriberClient = null;
    activeSubscriberUrl = '';
    invalidationHandlers.clear();
    if (s.status === 'ready') {
      ops.push(s.quit().catch(() => s.disconnect(false)));
    } else {
      try { s.disconnect(false); } catch {}
    }
  }
  if (ops.length > 0) {
    await Promise.allSettled(ops);
  }
};

// Aliases used across the codebase
export const getCachedData = getCache;
export const setCachedData = setCache;
export const clearCache = delCache;
