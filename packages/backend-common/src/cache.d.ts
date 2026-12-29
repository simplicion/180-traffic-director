import Redis from 'ioredis';
export declare let redisClient: Redis | null;
export declare function getRedisClient(): Redis | null;
export declare const getCache: (key: string) => Promise<any | null>;
export declare const setCache: (key: string, value: any, ttlSeconds?: number) => Promise<void>;
export declare const delCache: (key: string) => Promise<void>;
export declare const atomicIncrWithTtl: (key: string, windowMs: number) => Promise<{
    count: number;
    ttlMs: number;
} | null>;
export declare const atomicDecr: (key: string) => Promise<void>;
export declare const pingRedis: () => Promise<{
    configured: boolean;
    connected: boolean;
    latencyMs: number | null;
    status: string;
}>;
export declare const publishInvalidation: (channel: string, payload: unknown) => Promise<void>;
export declare const subscribeInvalidation: (channel: string, handler: (payload: any) => void) => (() => void);
export declare const closeRedisConnections: () => Promise<void>;
export declare const getCachedData: (key: string) => Promise<any | null>;
export declare const setCachedData: (key: string, value: any, ttlSeconds?: number) => Promise<void>;
export declare const clearCache: (key: string) => Promise<void>;
