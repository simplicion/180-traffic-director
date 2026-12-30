"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearCache = exports.setCachedData = exports.getCachedData = exports.closeRedisConnections = exports.subscribeInvalidation = exports.publishInvalidation = exports.pingRedis = exports.atomicDecr = exports.atomicIncrWithTtl = exports.delCache = exports.setCache = exports.getCache = exports.redisClient = void 0;
exports.getRedisClient = getRedisClient;
const ioredis_1 = __importDefault(require("ioredis"));
// Track active Redis client lazily so runtime/test REDIS_URL changes work cleanly
let activeRedisUrl = '';
let activeSubscriberUrl = '';
exports.redisClient = null;
let subscriberClient = null;
const invalidationHandlers = new Map();
let lastWarnAt = 0;
function warnThrottled(msg, err) {
    const now = Date.now();
    if (now - lastWarnAt > 15_000) {
        lastWarnAt = now;
        console.warn(msg, err?.message || err || '');
    }
}
function getRedisClient() {
    const url = (process.env.REDIS_URL || '').trim();
    if (!url) {
        if (exports.redisClient) {
            exports.redisClient.disconnect();
            exports.redisClient = null;
            activeRedisUrl = '';
        }
        return null;
    }
    if (exports.redisClient && activeRedisUrl === url) {
        return exports.redisClient;
    }
    if (exports.redisClient) {
        exports.redisClient.disconnect();
    }
    activeRedisUrl = url;
    exports.redisClient = new ioredis_1.default(url, {
        maxRetriesPerRequest: 1,
        commandTimeout: 250,
        connectTimeout: 2000,
        enableReadyCheck: true,
        enableOfflineQueue: false,
        enableAutoPipelining: true,
        retryStrategy: (times) => Math.min(times * 200, 3000),
    });
    exports.redisClient.on('error', (err) => {
        warnThrottled('[Redis Cache] Error (failing open):', err);
    });
    exports.redisClient.on('connect', () => {
        console.log('[Redis Cache] Connected successfully');
    });
    return exports.redisClient;
}
// Initialize eagerly if REDIS_URL is already present at boot
getRedisClient();
const getCache = async (key) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return null;
    try {
        const data = await client.get(key);
        if (data)
            return JSON.parse(data);
        return null;
    }
    catch (e) {
        warnThrottled(`[Redis Cache] Get error for key ${key}:`, e);
        return null;
    }
};
exports.getCache = getCache;
const setCache = async (key, value, ttlSeconds = 300) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return;
    try {
        const safeTtl = Math.max(1, Math.floor(ttlSeconds));
        await client.setex(key, safeTtl, JSON.stringify(value));
    }
    catch (e) {
        warnThrottled(`[Redis Cache] Set error for key ${key}:`, e);
    }
};
exports.setCache = setCache;
const delCache = async (key) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return;
    try {
        await client.del(key);
    }
    catch (e) {
        warnThrottled(`[Redis Cache] Del error for key ${key}:`, e);
    }
};
exports.delCache = delCache;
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
const atomicIncrWithTtl = async (key, windowMs) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return null;
    const safeWindowMs = Math.max(1000, Math.floor(windowMs));
    try {
        const res = (await client.eval(ATOMIC_INCR_LUA, 1, key, String(safeWindowMs)));
        const count = Number(res?.[0] || 0);
        const ttlMs = Number(res?.[1] || safeWindowMs);
        if (count > 0) {
            return { count, ttlMs };
        }
        return null;
    }
    catch (e) {
        warnThrottled(`[Redis Cache] Atomic INCR error for key ${key}:`, e);
        return null;
    }
};
exports.atomicIncrWithTtl = atomicIncrWithTtl;
const ATOMIC_DECR_LUA = `
local cur = tonumber(redis.call('GET', KEYS[1]) or '0')
if cur > 0 then
  return redis.call('DECR', KEYS[1])
end
return 0
`;
const atomicDecr = async (key) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return;
    try {
        await client.eval(ATOMIC_DECR_LUA, 1, key);
    }
    catch { }
};
exports.atomicDecr = atomicDecr;
const pingRedis = async () => {
    const url = (process.env.REDIS_URL || '').trim();
    if (!url) {
        return { configured: false, connected: false, latencyMs: null, status: 'unconfigured' };
    }
    const client = getRedisClient();
    if (!client) {
        return { configured: true, connected: false, latencyMs: null, status: 'disconnected' };
    }
    if (client.status === 'wait' || client.status === 'connecting' || client.status === 'connect') {
        await new Promise((resolve) => {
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
    }
    catch {
        return { configured: true, connected: false, latencyMs: null, status: client.status || 'error' };
    }
};
exports.pingRedis = pingRedis;
function ensureSubscriberClient() {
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
    subscriberClient = new ioredis_1.default(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 2000,
        enableOfflineQueue: false,
        retryStrategy: (times) => Math.min(times * 300, 5000),
    });
    subscriberClient.on('ready', () => {
        for (const ch of invalidationHandlers.keys()) {
            subscriberClient?.subscribe(ch).catch(() => { });
        }
    });
    subscriberClient.on('error', (err) => {
        warnThrottled('[Redis PubSub] Subscriber error:', err);
    });
    subscriberClient.on('message', (channel, rawMsg) => {
        const handlers = invalidationHandlers.get(channel);
        if (!handlers || handlers.size === 0)
            return;
        let parsed = rawMsg;
        try {
            parsed = JSON.parse(rawMsg);
        }
        catch { }
        for (const fn of handlers) {
            try {
                fn(parsed);
            }
            catch { }
        }
    });
    return subscriberClient;
}
const publishInvalidation = async (channel, payload) => {
    const client = getRedisClient();
    if (!client || client.status !== 'ready')
        return;
    try {
        await client.publish(channel, JSON.stringify(payload));
    }
    catch (e) {
        warnThrottled(`[Redis PubSub] Publish error on ${channel}:`, e);
    }
};
exports.publishInvalidation = publishInvalidation;
const subscribeInvalidation = (channel, handler) => {
    let set = invalidationHandlers.get(channel);
    const isNewChannel = !set;
    if (!set) {
        set = new Set();
        invalidationHandlers.set(channel, set);
    }
    set.add(handler);
    const sub = ensureSubscriberClient();
    if (sub && isNewChannel && sub.status === 'ready') {
        sub.subscribe(channel).catch(() => { });
    }
    return () => {
        const handlers = invalidationHandlers.get(channel);
        if (handlers) {
            handlers.delete(handler);
            if (handlers.size === 0) {
                invalidationHandlers.delete(channel);
                subscriberClient?.unsubscribe(channel).catch(() => { });
            }
        }
    };
};
exports.subscribeInvalidation = subscribeInvalidation;
const closeRedisConnections = async () => {
    const ops = [];
    if (exports.redisClient) {
        const c = exports.redisClient;
        exports.redisClient = null;
        activeRedisUrl = '';
        ops.push(c.quit().catch(() => c.disconnect()));
    }
    if (subscriberClient) {
        const s = subscriberClient;
        subscriberClient = null;
        activeSubscriberUrl = '';
        invalidationHandlers.clear();
        ops.push(s.quit().catch(() => s.disconnect()));
    }
    if (ops.length > 0) {
        await Promise.allSettled(ops);
    }
};
exports.closeRedisConnections = closeRedisConnections;
// Aliases used across the codebase
exports.getCachedData = exports.getCache;
exports.setCachedData = exports.setCache;
exports.clearCache = exports.delCache;
