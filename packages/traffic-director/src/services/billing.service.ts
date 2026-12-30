import crypto from 'crypto';
import axios from 'axios';
import { prisma as db } from '@workspace/db';
import { getCache, setCache, delCache, publishInvalidation, subscribeInvalidation } from '@workspace/backend-infra';

function getCorePrisma(): any {
  try {
    const core = require('@workspace/db-180core');
    return core.developersPrisma || core.corePrisma || null;
  } catch {
    return null;
  }
}

export type TrafficDirectorTier = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE' | 'LIFETIME';

export interface PlanDefinition {
  tier: TrafficDirectorTier;
  name: string;
  price: number;
  currency: string;
  interval: string;
  maxLinks: number;
  maxForms: number;
  maxWebsites: number;
  maxImageFrames: number;
  features: string[];
  basePriceUsd?: number;
  currencySymbol?: string;
  exchangeRate?: number;
}

// ─── Live Currency Conversion Cache (1-Hour TTL) ───────────────────────────
let cachedRates: Record<string, number> | null = null;
let lastRatesFetchTime = 0;

export async function fetchLiveExchangeRates(): Promise<Record<string, number>> {
  const now = Date.now();
  if (!cachedRates || now - lastRatesFetchTime > 3600000) {
    try {
      const response = await axios.get('https://api.exchangerate-api.com/v4/latest/USD', { timeout: 5000 });
      if (response.data?.rates) {
        cachedRates = response.data.rates;
        lastRatesFetchTime = now;
      }
    } catch (error) {
      console.warn('[TrafficDirectorBilling] Live exchange rate fetch failed, using fallback rates:', error);
    }
  }

  return (
    cachedRates || {
      USD: 1.0,
      INR: 85.5,
      EUR: 0.92,
      GBP: 0.79,
      CAD: 1.36,
      AUD: 1.53,
      AED: 3.67,
      SGD: 1.34,
      JPY: 152.0,
    }
  );
}

export function resolveCurrencySymbol(currencyCode: string): string {
  try {
    const code = (currencyCode || 'USD').toString().trim().toUpperCase();
    return (
      (0)
        .toLocaleString('en-US', {
          style: 'currency',
          currency: code,
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        })
        .replace(/\d/g, '')
        .trim() || (code === 'INR' ? '₹' : '$')
    );
  } catch {
    return currencyCode === 'INR' ? '₹' : '$';
  }
}

export const DEFAULT_TRAFFIC_DIRECTOR_PLANS: Record<TrafficDirectorTier, PlanDefinition> = {
  FREE: {
    tier: 'FREE',
    name: 'No Active Plan',
    price: 0,
    currency: 'USD',
    interval: 'none',
    maxLinks: 0,
    maxForms: 0,
    maxWebsites: 0,
    maxImageFrames: 0,
    features: [
      'Select Starter, Pro, Enterprise, or Lifetime to activate quotas',
    ],
  },
  STARTER: {
    tier: 'STARTER',
    name: 'Starter Edge',
    price: 24,
    currency: 'USD',
    interval: 'monthly',
    maxLinks: 1,
    maxForms: 1,
    maxWebsites: 1,
    maxImageFrames: 1,
    features: [
      '1 Active Smart Link',
      '1 180 Form & Headless Lead Endpoint',
      '1 Published Website (Website Builder)',
      '1 Creative Cloaking Image Frame',
      'Zero-Latency Anycast Routing',
      'Official Tor Exit Node Blacklist & Bot Shields',
    ],
  },
  PRO: {
    tier: 'PRO',
    name: 'Pro Armor',
    price: 35,
    currency: 'USD',
    interval: 'monthly',
    maxLinks: 3,
    maxForms: 3,
    maxWebsites: 3,
    maxImageFrames: 3,
    features: [
      'Up to 3 Active Smart Links',
      'Up to 3 180 Forms & Headless Endpoints',
      'Up to 3 Published Websites',
      'Up to 3 Creative Cloaking Image Frames',
      'Dynamic Client-Side Shield Injection',
      'Full Forensic Telemetry, CAPI & Custom Domains (3)',
    ],
  },
  ENTERPRISE: {
    tier: 'ENTERPRISE',
    name: 'Enterprise Sovereign',
    price: 119,
    currency: 'USD',
    interval: 'monthly',
    maxLinks: 11,
    maxForms: 11,
    maxWebsites: 11,
    maxImageFrames: 11,
    features: [
      'Up to 11 Active Smart Links, 11 Forms & 11 Websites',
      'Up to 11 Creative Cloaking Image Frames',
      'Sub-Millisecond Zero-Database Tor RAM Sets',
      'Comprehensive Spy-Tool & Competitor Shields',
      'Up to 11 Custom Domains & Safe Pages',
      'Real-Time Live Edge Telemetry & Team RBAC',
    ],
  },
  LIFETIME: {
    tier: 'LIFETIME',
    name: 'Lifetime Sovereign',
    price: 1199,
    currency: 'USD',
    interval: 'lifetime',
    maxLinks: 33,
    maxForms: 33,
    maxWebsites: 33,
    maxImageFrames: 33,
    features: [
      'One-Time Payment — Never Pay Monthly Again',
      '33 Active Smart Links, 33 Forms & 33 Websites',
      '33 Creative Cloaking Image Frames for Lifetime',
      '33 Custom Domains, Safe Pages & CAPI Pipelines',
      'Full Enterprise Forensic Analytics & API Access',
      'Priority Dedicated Edge Operations Support',
    ],
  },
};

export const TRAFFIC_DIRECTOR_PLANS = DEFAULT_TRAFFIC_DIRECTOR_PLANS;

export class TrafficDirectorBillingService {
  private static activeSubCache = new Map<string, { isActive: boolean; expiresAt: number; staleExpiresAt: number }>();
  private static inFlightSubChecks = new Map<string, Promise<boolean>>();
  private static fullHealAttemptAt = new Map<string, number>();
  private static readonly MAX_SUB_CACHE = 10_000;
  private static readonly SUB_FRESH_TTL_MS = 60_000;
  private static readonly SUB_STALE_TTL_MS = 300_000;
  private static readonly FULL_HEAL_COOLDOWN_MS = 15 * 60_000;
  private static subPubSubInitialized = false;

  private static setSubCacheEntry(userId: string, isActive: boolean): void {
    this.activeSubCache.delete(userId);
    if (this.activeSubCache.size >= this.MAX_SUB_CACHE) {
      const oldest = this.activeSubCache.keys().next().value;
      if (oldest !== undefined) this.activeSubCache.delete(oldest);
    }
    const ts = Date.now();
    this.activeSubCache.set(userId, {
      isActive,
      expiresAt: ts + this.SUB_FRESH_TTL_MS,
      staleExpiresAt: ts + this.SUB_STALE_TTL_MS,
    });
  }

  static ensureCrossWorkerSubSync(): void {
    if (this.subPubSubInitialized || !process.env.REDIS_URL?.trim()) return;
    this.subPubSubInitialized = true;
    subscribeInvalidation('td:events:invalidate', (msg: any) => {
      if (!msg || msg.originPid === process.pid) return;
      if (msg.type === 'sub' && msg.userId) {
        this.activeSubCache.delete(String(msg.userId));
        this.inFlightSubChecks.delete(String(msg.userId));
      }
    });
  }

  private static cachedPlans: Record<TrafficDirectorTier, PlanDefinition> | null = null;
  private static lastPlansFetchTime = 0;

  /**
   * Dynamically resolves official subscription plans from 180 Pay database & central platform.
   * Enables project-specific subscription tiers configured directly in 180 Pay.
   */
  static async getPlans(): Promise<Record<TrafficDirectorTier, PlanDefinition>> {
    const now = Date.now();
    if (this.cachedPlans && now - this.lastPlansFetchTime < 60000) {
      return this.cachedPlans;
    }

    try {
      const { clientId } = this.getClientCredentials();
      const projectAppId = process.env.TRAFFIC_DIRECTOR_PROJECT_ID || clientId;

      // 1. Fetch live subscription plans registered under this project in 180 Pay
      const corePrisma = getCorePrisma();
      const dbPlans = corePrisma?.subscriptionPlan ? await (corePrisma as any).subscriptionPlan.findMany({
        where: {
          appId: { in: [projectAppId, clientId] },
          isActive: true,
        },
        orderBy: { amount: 'asc' },
      }) : null;

      if (dbPlans && dbPlans.length > 0) {
        const resolved: Record<TrafficDirectorTier, PlanDefinition> = { ...DEFAULT_TRAFFIC_DIRECTOR_PLANS };

        for (const p of dbPlans) {
          const meta = (p.metadata as any) || {};
          let tier: TrafficDirectorTier = 'STARTER';

          if (meta.tier) {
            tier = String(meta.tier).toUpperCase() as TrafficDirectorTier;
          } else if (p.planCode.includes('lifetime')) {
            tier = 'LIFETIME';
          } else if (p.planCode.includes('enterprise')) {
            tier = 'ENTERPRISE';
          } else if (p.planCode.includes('pro')) {
            tier = 'PRO';
          } else if (p.planCode.includes('free') || p.amount === 0) {
            tier = 'FREE';
          } else {
            tier = 'STARTER';
          }

          const rawFeatures = Array.isArray(meta.features)
            ? meta.features
            : typeof meta.features === 'string'
            ? [meta.features]
            : DEFAULT_TRAFFIC_DIRECTOR_PLANS[tier].features;

          const maxLinks = typeof meta.maxLinks === 'number'
            ? meta.maxLinks
            : (tier === 'LIFETIME' ? 33 : tier === 'ENTERPRISE' ? 11 : tier === 'PRO' ? 3 : 1);

          resolved[tier] = {
            tier,
            name: p.name || DEFAULT_TRAFFIC_DIRECTOR_PLANS[tier].name,
            price: p.amount,
            currency: p.currency || 'USD',
            interval: p.interval || (tier === 'LIFETIME' ? 'lifetime' : 'monthly'),
            maxLinks,
            maxForms: typeof meta.maxForms === 'number' ? meta.maxForms : maxLinks,
            maxWebsites: typeof meta.maxWebsites === 'number' ? meta.maxWebsites : maxLinks,
            maxImageFrames: typeof meta.maxImageFrames === 'number' ? meta.maxImageFrames : maxLinks,
            features: rawFeatures.map((f: any) => (typeof f === 'object' && f ? f.text : String(f))),
          };
        }

        this.cachedPlans = resolved;
        this.lastPlansFetchTime = now;
        return resolved;
      }
    } catch (err) {
      console.warn('[TrafficDirectorBilling] Could not load dynamic plans from 180 Pay, using platform defaults:', err);
    }

    return DEFAULT_TRAFFIC_DIRECTOR_PLANS;
  }

  static invalidateSubscriptionCache(userId: string) {
    if (userId) {
      this.activeSubCache.delete(userId);
      this.inFlightSubChecks.delete(userId);
      this.fullHealAttemptAt.delete(userId);
      if (process.env.REDIS_URL?.trim()) {
        delCache(`td:sub:${userId}`).catch(() => {});
        publishInvalidation('td:events:invalidate', {
          type: 'sub',
          userId,
          originPid: process.pid,
        }).catch(() => {});
      }
    }
  }

  /**
   * Fast edge check if user has an active paid subscription.
   * Uses lightweight record lookup (no FX conversion or 5-table quota counts),
   * Redis L2 shared cache, single-flight deduplication, and 60s fresh / 5m stale SWR.
   */
  static async isUserSubscriptionActive(userId: string): Promise<boolean> {
    if (!userId) return true;
    this.ensureCrossWorkerSubSync();
    const now = Date.now();
    const cached = this.activeSubCache.get(userId);
    if (cached && cached.expiresAt > now) {
      // Promote LRU hit
      this.activeSubCache.delete(userId);
      this.activeSubCache.set(userId, cached);
      return cached.isActive;
    }

    const refresh = (): Promise<boolean> => {
      const existingFlight = this.inFlightSubChecks.get(userId);
      if (existingFlight) return existingFlight;

      const flight = (async () => {
        try {
          if (process.env.REDIS_URL?.trim()) {
            const redisSub = await getCache(`td:sub:${userId}`).catch(() => null);
            if (redisSub && typeof redisSub.isActive === 'boolean') {
              this.setSubCacheEntry(userId, redisSub.isActive);
              return redisSub.isActive;
            }
          }

          let sub = await this.getSubscriptionRecord(userId);
          const needsHeal = !sub || sub.status !== 'ACTIVE' || (sub.planTier?.toUpperCase() || 'FREE') === 'FREE';
          if (needsHeal) {
            const lastHeal = this.fullHealAttemptAt.get(userId) || 0;
            if (!sub || Date.now() - lastHeal > this.FULL_HEAL_COOLDOWN_MS) {
              if (this.fullHealAttemptAt.size >= this.MAX_SUB_CACHE) {
                const oldestHeal = this.fullHealAttemptAt.keys().next().value;
                if (oldestHeal !== undefined) this.fullHealAttemptAt.delete(oldestHeal);
              }
              this.fullHealAttemptAt.set(userId, Date.now());
              const statusRes = await this.getSubscriptionStatus(userId);
              sub = statusRes?.subscription
                ? { status: statusRes.subscription.isSubscriptionActive ? 'ACTIVE' : 'INACTIVE', planTier: statusRes.subscription.planTier || 'STARTER' }
                : sub;
            }
          }
          const isActive = Boolean(sub && sub.status === 'ACTIVE' && (String(sub.planTier || 'FREE').toUpperCase() !== 'FREE'));
          this.setSubCacheEntry(userId, isActive);
          if (process.env.REDIS_URL?.trim()) {
            setCache(`td:sub:${userId}`, { isActive }, Math.ceil(this.SUB_FRESH_TTL_MS / 1000)).catch(() => {});
          }
          return isActive;
        } catch {
          return cached ? cached.isActive : true; // Fail open if DB error
        } finally {
          this.inFlightSubChecks.delete(userId);
        }
      })();

      this.inFlightSubChecks.set(userId, flight);
      return flight;
    };

    if (cached && cached.staleExpiresAt > now) {
      void refresh().catch(() => {});
      return cached.isActive;
    }

    return refresh();
  }


  private static get180PayBaseUrl(): string {
    if (process.env.ONE_EIGHTY_PAY_CORE_URL && !process.env.ONE_EIGHTY_PAY_CORE_URL.includes('core-backend')) {
      return process.env.ONE_EIGHTY_PAY_CORE_URL;
    }
    if (process.env.CORE_BACKEND_INTERNAL_URL && !process.env.CORE_BACKEND_INTERNAL_URL.includes('core-backend')) {
      return process.env.CORE_BACKEND_INTERNAL_URL;
    }
    if (process.env.CORE_BACKEND_URL) {
      return process.env.CORE_BACKEND_URL;
    }
    return process.env.IDENTITY_SERVER_URL || '';
  }

  private static getClientCredentials(): { clientId: string; clientSecret: string } {
    return {
      clientId: (process.env.TRAFFIC_DIRECTOR_CLIENT_ID || process.env.CLIENT_ID || '').trim(),
      clientSecret: (process.env.TRAFFIC_DIRECTOR_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim(),
    };
  }

  private static async getSubscriptionRecord(userId: string): Promise<any> {
    try {
      if ((db as any).trafficDirectorSubscription?.findUnique) {
        return await (db as any).trafficDirectorSubscription.findUnique({
          where: { userId },
        });
      }
      const rows: any = await (db as any).$queryRawUnsafe(
        `SELECT * FROM "TrafficDirectorSubscription" WHERE "userId" = $1 LIMIT 1`,
        userId
      );
      return rows?.[0] || null;
    } catch (err) {
      return null;
    }
  }

  private static async createSubscriptionRecord(data: any): Promise<any> {
    try {
      if ((db as any).trafficDirectorSubscription?.create) {
        try {
          return await (db as any).trafficDirectorSubscription.create({ data });
        } catch (prismaErr: any) {
          if (prismaErr?.code === 'P2003') return null;
          // Fall through to raw query fallback
        }
      }
      const rows: any = await (db as any).$queryRawUnsafe(
        `INSERT INTO "TrafficDirectorSubscription" 
         ("id", "userId", "planTier", "maxLinks", "status", "oneEightySubId", "amountCharged", "currency", "couponApplied", "discountAmount", "trialStartedAt", "trialEndsAt", "currentPeriodStart", "currentPeriodEnd", "nextBillingDate", "autoRenew", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
         RETURNING *`,
        data.userId,
        data.planTier || 'FREE',
        data.maxLinks !== undefined ? data.maxLinks : 0,
        data.status || 'INACTIVE',
        data.oneEightySubId || null,
        data.amountCharged || 0,
        data.currency || 'USD',
        data.couponApplied || null,
        data.discountAmount || 0,
        data.trialStartedAt || null,
        data.trialEndsAt || null,
        data.currentPeriodStart || new Date(),
        data.currentPeriodEnd || null,
        data.nextBillingDate || null,
        data.autoRenew !== undefined ? data.autoRenew : false
      );
      return rows?.[0] || null;
    } catch (err) {
      return null;
    }
  }

  private static async upsertSubscriptionRecord(userId: string, updateData: any, createData: any): Promise<any> {
    this.invalidateSubscriptionCache(userId);
    try {
      if ((db as any).trafficDirectorSubscription?.upsert) {
        try {
          return await (db as any).trafficDirectorSubscription.upsert({
            where: { userId },
            update: updateData,
            create: createData,
          });
        } catch (upsertErr: any) {
          try {
            return await (db as any).trafficDirectorSubscription.update({
              where: { userId },
              data: updateData,
            });
          } catch (_) {
            // fall through to raw query fallback
          }
        }
      }
      const rows: any = await (db as any).$queryRawUnsafe(
        `INSERT INTO "TrafficDirectorSubscription"
         ("id", "userId", "planTier", "maxLinks", "status", "oneEightySubId", "amountCharged", "currency", "couponApplied", "discountAmount", "trialStartedAt", "trialEndsAt", "currentPeriodStart", "currentPeriodEnd", "nextBillingDate", "autoRenew", "createdAt", "updatedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
         ON CONFLICT ("userId") DO UPDATE SET
           "planTier" = EXCLUDED."planTier",
           "maxLinks" = EXCLUDED."maxLinks",
           "status" = EXCLUDED."status",
           "oneEightySubId" = EXCLUDED."oneEightySubId",
           "amountCharged" = EXCLUDED."amountCharged",
           "currency" = EXCLUDED."currency",
           "couponApplied" = EXCLUDED."couponApplied",
           "discountAmount" = EXCLUDED."discountAmount",
           "trialStartedAt" = COALESCE(EXCLUDED."trialStartedAt", "TrafficDirectorSubscription"."trialStartedAt"),
           "trialEndsAt" = COALESCE(EXCLUDED."trialEndsAt", "TrafficDirectorSubscription"."trialEndsAt"),
           "currentPeriodStart" = EXCLUDED."currentPeriodStart",
           "currentPeriodEnd" = EXCLUDED."currentPeriodEnd",
           "nextBillingDate" = EXCLUDED."nextBillingDate",
           "autoRenew" = EXCLUDED."autoRenew",
           "updatedAt" = NOW()
         RETURNING *`,
        userId,
        createData.planTier || 'STARTER',
        createData.maxLinks !== undefined ? createData.maxLinks : 2,
        createData.status || 'ACTIVE',
        createData.oneEightySubId || null,
        createData.amountCharged || 25.0,
        createData.currency || 'USD',
        createData.couponApplied || null,
        createData.discountAmount || 0,
        createData.trialStartedAt || null,
        createData.trialEndsAt || null,
        createData.currentPeriodStart || new Date(),
        createData.currentPeriodEnd || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        createData.nextBillingDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        createData.autoRenew !== undefined ? createData.autoRenew : true
      );
      return rows?.[0] || null;
    } catch (err) {
      return null;
    }
  }

  private static async updateSubscriptionStatusRecord(userId: string, status: string, autoRenew?: boolean): Promise<any> {
    this.invalidateSubscriptionCache(userId);
    try {
      if ((db as any).trafficDirectorSubscription?.updateMany) {
        return await (db as any).trafficDirectorSubscription.updateMany({
          where: { userId },
          data: autoRenew !== undefined ? { status, autoRenew } : { status },
        });
      }
      if (autoRenew !== undefined) {
        return await (db as any).$executeRawUnsafe(
          `UPDATE "TrafficDirectorSubscription" SET "status" = $1, "autoRenew" = $2, "updatedAt" = NOW() WHERE "userId" = $3`,
          status,
          autoRenew,
          userId
        );
      }
      return await (db as any).$executeRawUnsafe(
        `UPDATE "TrafficDirectorSubscription" SET "status" = $1, "updatedAt" = NOW() WHERE "userId" = $2`,
        status,
        userId
      );
    } catch (err) {
      return null;
    }
  }

  /**
   * Resolve user currency and live FX rate from USD to requested payment currency
   */
  static async getUserCurrencyInfo(userId?: string): Promise<{ currency: string; rate: number; country: string; symbol: string }> {
    let currency = 'INR';
    let country = 'IN';

    if (userId) {
      try {
        const user = await (db as any).user.findUnique({
          where: { id: userId },
          select: { country: true },
        }).catch(() => null);
        if (user?.country) {
          country = user.country.toUpperCase();
          if (!user?.currency && (country === 'IN' || country === 'INDIA')) {
            currency = 'INR';
          }
        }
      } catch (err) {
        console.warn('[TrafficDirectorBilling] Could not resolve user currency:', err);
      }
    }

    const rates = await fetchLiveExchangeRates();
    const rate = rates[currency] || (currency === 'INR' ? 85.5 : 1);
    const symbol = resolveCurrencySymbol(currency);

    return { currency, rate, country, symbol };
  }


  /**
   * 1. Get current user subscription status & link quota usage
   */
  static async getSubscriptionStatus(userId: string) {
    if (!userId) {
      throw new Error('userId is required');
    }

    const { currency, rate, country, symbol } = await this.getUserCurrencyInfo(userId);

    let sub = await this.getSubscriptionRecord(userId);

    if (!sub) {
      // No free trial: new accounts start INACTIVE until a paid plan is activated
      const now = new Date();
      sub = await this.createSubscriptionRecord({
        userId,
        planTier: 'FREE',
        maxLinks: 0,
        status: 'INACTIVE',
        amountCharged: 0,
        currency: 'USD',
        trialStartedAt: null,
        trialEndsAt: null,
        currentPeriodStart: now,
        currentPeriodEnd: null,
        nextBillingDate: null,
        autoRenew: false,
      });

      if (!sub) {
        sub = {
          userId,
          planTier: 'FREE',
          maxLinks: 0,
          status: 'INACTIVE',
          amountCharged: 0,
          currency: 'USD',
          trialStartedAt: null,
          trialEndsAt: null,
          currentPeriodStart: now,
          currentPeriodEnd: null,
          nextBillingDate: null,
          autoRenew: false,
        };
      }
    }

    // Free trial feature removed: only PAID ACTIVE plans grant active status
    const isTrialing = false;
    const isTrialExpired = false;
    const trialDaysLeft = 0;

    if (sub.status === 'TRIALING') {
      await this.updateSubscriptionStatusRecord(userId, 'INACTIVE');
      sub.status = 'INACTIVE';
    }

    // ─── Self-Healing Auto-Sync: Recover active subscriptions from 180 Pay captured sessions ───
    if (!sub || sub.status !== 'ACTIVE' || sub.status === 'EXPIRED' || sub.planTier === 'FREE') {
      try {
        const corePrisma = getCorePrisma();
        const capturedSession = corePrisma?.checkoutSession ? await (corePrisma as any).checkoutSession.findFirst({
          where: {
            status: 'CAPTURED',
            metadata: { path: ['userId'], equals: userId },
          },
          orderBy: { completedAt: 'desc' },
        }) : null;

        if (capturedSession && capturedSession.completedAt) {
          const completedTime = new Date(capturedSession.completedAt).getTime();
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
          const sessMeta = (capturedSession.metadata as any) || {};
          const isLifetimeSess =
            String(sessMeta.planTier || '').toUpperCase() === 'LIFETIME' ||
            String(sessMeta.planCode || '').toLowerCase().includes('lifetime') ||
            String(capturedSession.title || '').toLowerCase().includes('lifetime');
          if (isLifetimeSess || Date.now() - completedTime < thirtyDaysMs) {
            sub = await this.activateSubscriptionFromSessionRecord(userId, capturedSession);
          }
        }
      } catch (healErr) {
        console.warn('[TrafficDirectorBilling] Self-healing sync check error:', healErr);
      }
    }

    const isSubscriptionActive = sub.status === 'ACTIVE' && (sub.planTier?.toUpperCase() || 'FREE') !== 'FREE';

    const [currentLinksCount, activeLinksCount, currentFormsCount, currentWebsitesCount, currentImageFramesCount] = await Promise.all([
      (db as any).trafficLink.count({ where: { userId } }),
      (db as any).trafficLink.count({ where: { userId, isActive: true } }),
      (db as any).form?.count ? (db as any).form.count({ where: { userId } }).catch(() => 0) : Promise.resolve(0),
      (db as any).website?.count ? (db as any).website.count({ where: { userId } }).catch(() => 0) : Promise.resolve(0),
      (db as any).imageFrame?.count ? (db as any).imageFrame.count({ where: { userId } }).catch(() => 0) : Promise.resolve(0),
    ]);

    const planTier = (sub.planTier?.toUpperCase() as TrafficDirectorTier) || 'FREE';
    const dynamicPlans = await this.getPlans();
    const planMeta = dynamicPlans[planTier] || dynamicPlans.STARTER;
    const isLifetime = planTier === 'LIFETIME' || planMeta.interval === 'lifetime';
    // Starter gets 1, Pro gets 3, Enterprise gets 11, Lifetime gets 33. Unpaid accounts get 0.
    const maxLinks =
      planTier === 'FREE'
        ? 0
        : planMeta.maxLinks === -1
        ? -1
        : Math.max(sub.maxLinks !== undefined ? sub.maxLinks : 0, planMeta.maxLinks);
    const maxForms = maxLinks;
    const maxWebsites = maxLinks;
    const maxImageFrames = maxLinks;

    const isUnlimited = maxLinks === -1;
    // Guard against division-by-zero (max <= 0 from a misconfigured plan) which would yield NaN/Infinity.
    const usedPercent = (used: number, max: number) =>
      max > 0 ? Math.min(100, Math.round((used / max) * 100)) : used > 0 ? 100 : 0;
    const quotaUsedPercent = isUnlimited ? 0 : usedPercent(currentLinksCount, maxLinks);
    const formsQuotaUsedPercent = isUnlimited ? 0 : usedPercent(currentFormsCount, maxForms);
    const websitesQuotaUsedPercent = isUnlimited ? 0 : usedPercent(currentWebsitesCount, maxWebsites);
    const imageFramesQuotaUsedPercent = isUnlimited ? 0 : usedPercent(currentImageFramesCount, maxImageFrames);

    // canCreateMore*: active paid subscription AND quota available
    const canCreateMoreLinks = isSubscriptionActive && (isUnlimited || currentLinksCount < maxLinks);
    const canCreateMoreForms = isSubscriptionActive && (isUnlimited || currentFormsCount < maxForms);
    const canCreateMoreWebsites = isSubscriptionActive && (isUnlimited || currentWebsitesCount < maxWebsites);
    const canCreateMoreImageFrames = isSubscriptionActive && (isUnlimited || currentImageFramesCount < maxImageFrames);

    // Advanced analytics unlocked for PRO, ENTERPRISE, and LIFETIME when subscription is active
    const hasAdvancedAnalytics = isSubscriptionActive && (planTier === 'PRO' || planTier === 'ENTERPRISE' || planTier === 'LIFETIME');

    const availablePlans = Object.values(dynamicPlans)
      .filter((p) => p.tier !== 'FREE')
      .map((p) => {
        const localizedPrice = currency === 'INR' ? Math.round(p.price * rate) : Number((p.price * rate).toFixed(2));
        return {
          ...p,
          basePriceUsd: p.price,
          price: localizedPrice,
          currency,
          currencySymbol: symbol,
          exchangeRate: rate,
        };
      });

    return {
      success: true,
      subscription: {
        id: sub.id,
        userId: sub.userId,
        planTier,
        planName: planMeta.name,
        price: planMeta.price,
        interval: planMeta.interval,
        isLifetime,
        currency: sub.currency || currency,
        currencySymbol: symbol,
        status: sub.status,
        oneEightySubId: sub.oneEightySubId,
        amountCharged: sub.amountCharged,
        couponApplied: sub.couponApplied,
        discountAmount: sub.discountAmount,
        trialStartedAt: sub.trialStartedAt,
        trialEndsAt: sub.trialEndsAt,
        isTrialing,
        trialDaysLeft,
        isTrialExpired,
        isSubscriptionActive,
        currentPeriodStart: sub.currentPeriodStart,
        currentPeriodEnd: isLifetime ? null : sub.currentPeriodEnd,
        nextBillingDate: isLifetime ? null : sub.nextBillingDate,
        autoRenew: isLifetime ? false : sub.autoRenew,
        maxLinks,
        maxForms,
        maxWebsites,
        maxImageFrames,
        isUnlimited,
        currentLinksCount,
        activeLinksCount,
        currentFormsCount,
        currentWebsitesCount,
        currentImageFramesCount,
        quotaUsedPercent,
        formsQuotaUsedPercent,
        websitesQuotaUsedPercent,
        imageFramesQuotaUsedPercent,
        canCreateMoreLinks,
        canCreateMoreForms,
        canCreateMoreWebsites,
        canCreateMoreImageFrames,
        hasAdvancedAnalytics,
        cloakingEnabled: isSubscriptionActive,
      },
      availablePlans,
      currency,
      currencySymbol: symbol,
      exchangeRate: rate,
      country,
    };
  }

  /**
   * Server-side gatekeeper: strictly asserts whether a user is allowed to create a new link.
   * Prevents any client-side bypass of link limits, quotas, and trial expiration.
   */
  static async assertCanCreateLink(userId: string): Promise<void> {
    if (!userId) {
      throw new Error('SUBSCRIPTION_REQUIRED: Authentication user context required.');
    }

    const billingStatus = await this.getSubscriptionStatus(userId);
    const sub = billingStatus?.subscription;

    if (!sub) {
      throw new Error('SUBSCRIPTION_REQUIRED: Unable to verify billing account status.');
    }

    if (!sub.isSubscriptionActive) {
      throw new Error('SUBSCRIPTION_REQUIRED: An active subscription is required to create Smart Links. Please select a plan in Billing.');
    }

    if (!sub.canCreateMoreLinks) {
      throw new Error(
        `SUBSCRIPTION_REQUIRED: Plan link limit reached: Your ${sub.planName || sub.planTier} plan allows a maximum of ${sub.maxLinks} Smart Links (${sub.currentLinksCount}/${sub.maxLinks} used). Please upgrade your subscription in Billing to create more links.`
      );
    }
  }

  /**
   * Server-side gatekeeper for 180 Forms creation.
   */
  static async assertCanCreateForm(userId: string): Promise<void> {
    if (!userId) {
      throw new Error('SUBSCRIPTION_REQUIRED: Authentication user context required.');
    }

    const billingStatus = await this.getSubscriptionStatus(userId);
    const sub = billingStatus?.subscription;

    if (!sub) {
      throw new Error('SUBSCRIPTION_REQUIRED: Unable to verify billing account status.');
    }

    if (!sub.isSubscriptionActive) {
      throw new Error('SUBSCRIPTION_REQUIRED: An active subscription is required to create Forms. Please select a plan in Subscription.');
    }

    if (!sub.canCreateMoreForms) {
      throw new Error(
        `SUBSCRIPTION_REQUIRED: Plan form limit reached: Your ${sub.planName || sub.planTier} plan allows a maximum of ${sub.maxForms} Forms (${sub.currentFormsCount}/${sub.maxForms} used). Please upgrade your plan to create more forms.`
      );
    }
  }

  /**
   * Server-side gatekeeper for Website Builder creation.
   */
  static async assertCanCreateWebsite(userId: string): Promise<void> {
    if (!userId) {
      throw new Error('SUBSCRIPTION_REQUIRED: Authentication user context required.');
    }

    const billingStatus = await this.getSubscriptionStatus(userId);
    const sub = billingStatus?.subscription;

    if (!sub) {
      throw new Error('SUBSCRIPTION_REQUIRED: Unable to verify billing account status.');
    }

    if (!sub.isSubscriptionActive) {
      throw new Error('SUBSCRIPTION_REQUIRED: An active subscription is required to create Websites. Please select a plan in Subscription.');
    }

    if (!sub.canCreateMoreWebsites) {
      throw new Error(
        `SUBSCRIPTION_REQUIRED: Plan website limit reached: Your ${sub.planName || sub.planTier} plan allows a maximum of ${sub.maxWebsites} Websites (${sub.currentWebsitesCount}/${sub.maxWebsites} used). Please upgrade your plan to create more websites.`
      );
    }
  }

  /**
   * Server-side gatekeeper for Creative Cloaking (Image Manipulation Frame) creation.
   */
  static async assertCanCreateImageFrame(userId: string): Promise<void> {
    if (!userId) {
      throw new Error('SUBSCRIPTION_REQUIRED: Authentication user context required.');
    }

    const billingStatus = await this.getSubscriptionStatus(userId);
    const sub = billingStatus?.subscription;

    if (!sub) {
      throw new Error('SUBSCRIPTION_REQUIRED: Unable to verify billing account status.');
    }

    if (!sub.isSubscriptionActive) {
      throw new Error('SUBSCRIPTION_REQUIRED: An active subscription is required to create Creative Cloaking frames. Please select a plan in Subscription.');
    }

    if (!sub.canCreateMoreImageFrames) {
      throw new Error(
        `SUBSCRIPTION_REQUIRED: Plan Creative Cloaking limit reached: Your ${sub.planName || sub.planTier} plan allows a maximum of ${sub.maxImageFrames} Creative Cloaking frames (${sub.currentImageFramesCount}/${sub.maxImageFrames} used). Please upgrade your plan.`
      );
    }
  }

  /**
   * 2. Validate discount coupon using existing platform coupon engine
   */
  static async validateCoupon(couponCode: string, targetTier: TrafficDirectorTier = 'PRO') {
    if (!couponCode || !couponCode.trim()) {
      throw new Error('Please enter a coupon code');
    }

    const code = couponCode.trim().toUpperCase();

    // Find candidate apps for Traffic Director
    const candidateAppIds = [
      process.env.TRAFFIC_DIRECTOR_PROJECT_ID,
      process.env.TRAFFIC_DIRECTOR_CLIENT_ID,
      process.env.CLIENT_ID,
    ].filter(Boolean) as string[];

    // Fetch matching coupon from 180 Core database if connected or via remote API
    const corePrisma = getCorePrisma();
    let coupon: any = null;
    if (corePrisma?.coupon) {
      coupon = await (corePrisma as any).coupon.findFirst({
        where: {
          appId: { in: candidateAppIds },
          code: { equals: code, mode: 'insensitive' },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!coupon) {
        coupon = await (corePrisma as any).coupon.findFirst({
          where: {
            code: { equals: code, mode: 'insensitive' },
            isActive: true,
          },
          orderBy: { createdAt: 'desc' },
        });
      }
    } else {
      try {
        const coreUrl = this.get180PayBaseUrl();
        const res = await axios.post(`${coreUrl}/api/v1/coupons/validate`, { code }, { timeout: 5000 });
        if (res.data?.coupon) {
          coupon = res.data.coupon;
        }
      } catch (_) {}
    }

    if (!coupon || !coupon.isActive) {
      throw new Error('Invalid or inactive coupon code');
    }

    if (coupon.validFrom && new Date(coupon.validFrom) > new Date()) {
      throw new Error('This coupon is not active yet');
    }

    if (coupon.validUntil && new Date(coupon.validUntil) < new Date()) {
      throw new Error('This coupon code has expired');
    }

    if (coupon.maxRedemptions && coupon.redemptionsCount >= coupon.maxRedemptions) {
      throw new Error('This coupon code has reached its maximum usage limit');
    }

    const dynamicPlans = await this.getPlans();
    const tierMeta = dynamicPlans[targetTier] || dynamicPlans.PRO;
    const originalPrice = tierMeta.price;

    let discountAmount = 0;
    const isPercentage = String(coupon.discountType).toUpperCase() === 'PERCENTAGE';
    if (isPercentage) {
      const pctDiscount = Math.round((originalPrice * (coupon.discountValue / 100)) * 100) / 100;
      discountAmount = pctDiscount;
    } else {
      discountAmount = Math.min(originalPrice, coupon.discountValue);
    }

    const finalPrice = Math.max(0, Math.round((originalPrice - discountAmount) * 100) / 100);

    return {
      valid: true,
      couponCode: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      originalPrice,
      discountAmount,
      finalPrice,
      currency: 'USD',
      message: `Coupon "${coupon.code}" applied successfully! You save $${discountAmount.toFixed(2)}.`,
    };
  }

  /**
   * 3. Create a 180 Pay Subscription Checkout Session via REST API with live currency conversion
   * Automatically converts USD base price into the requested payment currency.
   */
  static async createSubscriptionCheckout(options: {
    userId: string;
    planTier: TrafficDirectorTier;
    couponCode?: string;
    returnUrl?: string;
    cancelUrl?: string;
  }) {
    const { userId, planTier, couponCode, returnUrl, cancelUrl } = options;

    const dynamicPlans = await this.getPlans();
    const planMeta = dynamicPlans[planTier];
    if (!planMeta) {
      throw new Error(`Invalid subscription plan tier: ${planTier}`);
    }

    let finalAmountUsd = planMeta.price;
    let appliedCoupon: string | null = null;
    let discountAmount = 0;

    if (couponCode) {
      try {
        const couponResult = await this.validateCoupon(couponCode, planTier);
        finalAmountUsd = couponResult.finalPrice;
        appliedCoupon = couponResult.couponCode;
        discountAmount = couponResult.discountAmount;
      } catch (err: any) {
        throw new Error(`Coupon error: ${err.message}`);
      }
    }

    // ─── Live Currency Conversion: Convert USD to Requested Country Payment Currency ───
    const { currency, rate, country, symbol } = await this.getUserCurrencyInfo(userId);
    const convertedAmount = currency === 'INR'
      ? Math.round(finalAmountUsd * rate)
      : Number((finalAmountUsd * rate).toFixed(2));

    const { clientId, clientSecret } = this.getClientCredentials();
    const payBaseUrl = this.get180PayBaseUrl();

    const isLifetimePlan = planTier === 'LIFETIME' || planMeta.interval === 'lifetime';

    // Call 180 Pay to create the subscription / one-time checkout session in localized currency
    const payload = {
      clientId,
      clientSecret,
      planCode: `traffic-${planTier.toLowerCase()}`,
      amount: convertedAmount,
      currency: currency,
      title: `180 Traffic Director ${planMeta.name}`,
      description: isLifetimePlan
        ? `Lifetime access for ${planMeta.maxLinks} Smart Links, Forms, Websites & Creative Cloaking.`
        : `Recurring monthly subscription for ${planMeta.maxLinks === -1 ? 'Unlimited' : planMeta.maxLinks} Smart Links, Forms, Websites & Creative Cloaking.`,
      mode: isLifetimePlan ? 'payment' : 'subscription',
      returnUrl: returnUrl || (process.env.TRAFFIC_DIRECTOR_WEB_URL ? `${process.env.TRAFFIC_DIRECTOR_WEB_URL}/traffic-director/subscription?status=success` : '/traffic-director/subscription?status=success'),
      cancelUrl: cancelUrl || (process.env.TRAFFIC_DIRECTOR_WEB_URL ? `${process.env.TRAFFIC_DIRECTOR_WEB_URL}/traffic-director/subscription?status=cancelled` : '/traffic-director/subscription?status=cancelled'),
      metadata: {
        userId,
        planTier,
        interval: planMeta.interval,
        couponCode: appliedCoupon,
        discountAmount,
        originalPriceUsd: planMeta.price,
        finalPriceUsd: finalAmountUsd,
        exchangeRate: rate,
        baseCurrency: 'USD',
        convertedCurrency: currency,
        country,
        isTrafficDirectorSubscription: true,
        isLifetime: isLifetimePlan,
      },
    };

    const candidateUrls = Array.from(new Set([
      payBaseUrl,
      process.env.CORE_BACKEND_INTERNAL_URL,
      process.env.CORE_BACKEND_URL,
      process.env.IDENTITY_SERVER_URL,
    ])).filter(Boolean) as string[];

    let sessionResponse: any = null;
    let lastError: any = null;

    for (const url of candidateUrls) {
      const endpoints = isLifetimePlan
        ? [`${url}/api/v1/checkout/sessions`, `${url}/api/v1/subscriptions/sessions`]
        : [`${url}/api/v1/subscriptions/sessions`, `${url}/api/v1/checkout/sessions`];
      for (const endpoint of endpoints) {
        try {
          sessionResponse = await axios.post(endpoint, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 5000,
          });
          if (sessionResponse?.data?.sessionId || sessionResponse?.data?.success) {
            break;
          }
        } catch (apiErr: any) {
          lastError = apiErr;
        }
      }
      if (sessionResponse?.data?.sessionId || sessionResponse?.data?.success) {
        break;
      }
    }

    if (!sessionResponse) {
      if (process.env.NODE_ENV !== 'production' || !payBaseUrl) {
        const devSessionId = `dev_sub_${planTier.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        return {
          success: true,
          sessionId: devSessionId,
          checkoutUrl: `${returnUrl || (process.env.TRAFFIC_DIRECTOR_WEB_URL ? `${process.env.TRAFFIC_DIRECTOR_WEB_URL}/traffic-director/subscription` : '/traffic-director/subscription')}?session_id=${devSessionId}&status=dev_preview`,
          amount: convertedAmount,
          currency: currency,
          currencySymbol: symbol,
          basePriceUsd: finalAmountUsd,
          exchangeRate: rate,
          planTier,
          planName: planMeta.name,
          appliedCoupon,
          discountAmount,
        };
      }
      const msg = lastError?.response?.data?.error || lastError?.message || 'Failed to initiate 180 Pay checkout session';
      throw new Error(`180 Pay Gateway Error: ${msg}`);
    }

    const data = sessionResponse.data;
    if (!data.success && !data.sessionId) {
      throw new Error(data.error || 'Failed to initiate 180 Pay checkout session');
    }

    return {
      success: true,
      sessionId: data.sessionId,
      checkoutUrl: data.checkoutUrl,
      amount: convertedAmount,
      currency: currency,
      currencySymbol: symbol,
      basePriceUsd: finalAmountUsd,
      exchangeRate: rate,
      planTier,
      planName: planMeta.name,
      appliedCoupon,
      discountAmount,
    };
  }

  /**
   * Helper to activate and update subscription record from a CAPTURED 180 Pay session
   */
  static async activateSubscriptionFromSessionRecord(userId: string, session: any): Promise<any> {
    const metadata = (session.metadata as any) || {};
    let planTier: TrafficDirectorTier = 'STARTER';
    const rawTier = metadata.planTier || metadata.tier;
    const rawCode = metadata.planCode || session.planId || '';

    if (rawTier) {
      planTier = String(rawTier).toUpperCase() as TrafficDirectorTier;
    } else if (rawCode) {
      const codeLower = String(rawCode).toLowerCase();
      if (codeLower.includes('lifetime')) planTier = 'LIFETIME';
      else if (codeLower.includes('enterprise')) planTier = 'ENTERPRISE';
      else if (codeLower.includes('pro')) planTier = 'PRO';
      else if (codeLower.includes('starter')) planTier = 'STARTER';
    } else if (session.title?.toLowerCase().includes('lifetime')) {
      planTier = 'LIFETIME';
    } else if (session.title?.toLowerCase().includes('enterprise')) {
      planTier = 'ENTERPRISE';
    } else if (session.title?.toLowerCase().includes('pro')) {
      planTier = 'PRO';
    }
    // NOTE: No amount-based tier fallback. The charged `amount` is in the
    // customer's currency (e.g. INR), so a numeric threshold both misreads
    // non-USD payments and over-grants in USD (an $80 PRO payment is >= 75 and
    // would wrongly unlock ENTERPRISE). When tier can't be derived from
    // planTier/planCode/title we default to STARTER (least privilege) rather
    // than guessing high.

    const dynamicPlans = await this.getPlans();
    const planMeta = dynamicPlans[planTier] || dynamicPlans.STARTER;
    const isLifetime = planTier === 'LIFETIME' || planMeta.interval === 'lifetime';

    const startDate = session.completedAt ? new Date(session.completedAt) : new Date();
    const endDate = isLifetime ? null : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);
    const nextBilling = endDate;

    const updateFields = {
      planTier,
      maxLinks: planMeta.maxLinks,
      status: 'ACTIVE',
      oneEightySubId: session.id,
      amountCharged: session.amount !== undefined ? session.amount : planMeta.price,
      currency: session.currency || 'USD',
      couponApplied: session.couponCode || metadata.couponCode || null,
      discountAmount: session.discountAmount || metadata.discountAmount || 0,
      currentPeriodStart: startDate,
      currentPeriodEnd: endDate,
      nextBillingDate: nextBilling,
      autoRenew: !isLifetime,
    };

    const createFields = {
      userId,
      ...updateFields,
    };

    const record = await this.upsertSubscriptionRecord(userId, updateFields, createFields);
    this.invalidateSubscriptionCache(userId);
    return record || { ...createFields, id: session.id };
  }

  /**
   * Synchronously verify and activate subscription using a CAPTURED 180 Pay checkout session.
   * Provides immediate, fail-safe entitlement without waiting for asynchronous webhooks.
   */
  static async confirmSessionPayment(userId: string, sessionId: string) {
    if (!userId || !sessionId) {
      throw new Error('userId and sessionId are required');
    }

    const corePrisma = getCorePrisma();
    let session: any = null;
    if (corePrisma?.checkoutSession) {
      session = await (corePrisma as any).checkoutSession.findUnique({
        where: { id: sessionId },
      });
    } else {
      try {
        const coreUrl = this.get180PayBaseUrl();
        const res = await axios.get(`${coreUrl}/api/v1/checkout/sessions/${sessionId}`, { timeout: 5000 });
        session = res.data?.session || res.data;
      } catch (_) {}
    }

    if (!session) {
      if (sessionId.startsWith('dev_sub_') && process.env.NODE_ENV !== 'production') {
        let devTier: TrafficDirectorTier = 'PRO';
        if (sessionId.includes('_lifetime_')) devTier = 'LIFETIME';
        else if (sessionId.includes('_starter_')) devTier = 'STARTER';
        else if (sessionId.includes('_enterprise_')) devTier = 'ENTERPRISE';
        else if (sessionId.includes('_pro_')) devTier = 'PRO';

        const dynamicPlans = await this.getPlans();
        const tierPrice =
          dynamicPlans[devTier]?.price ||
          (devTier === 'LIFETIME' ? 1199 : devTier === 'ENTERPRISE' ? 119 : devTier === 'STARTER' ? 24 : 35);

        const updatedRecord = await this.activateSubscriptionFromSessionRecord(userId, {
          id: sessionId,
          status: 'CAPTURED',
          amount: tierPrice,
          currency: 'USD',
          metadata: { userId, planTier: devTier },
        });
        return {
          success: true,
          message: 'Dev subscription successfully confirmed and activated',
          subscription: updatedRecord,
          planTier: updatedRecord?.planTier || devTier,
        };
      }
      throw new Error(`Checkout session ${sessionId} not found`);
    }

    if (session.status !== 'CAPTURED') {
      throw new Error(`Checkout session has not been captured yet (current status: ${session.status})`);
    }

    const meta = (session.metadata as any) || {};
    const sessionOwner = meta.userId;
    if (sessionOwner && sessionOwner !== userId) {
      throw new Error('Checkout session does not belong to this user');
    }

    const updatedRecord = await this.activateSubscriptionFromSessionRecord(userId, session);

    return {
      success: true,
      message: 'Subscription successfully confirmed and activated',
      subscription: updatedRecord,
      planTier: updatedRecord?.planTier || meta.planTier || 'PRO',
    };
  }

  /**
   * Verify HMAC-SHA256 signature from 180 Pay webhook dispatcher
   */
  static verifyWebhookSignature(payloadString: string, signatureHeader: string, secret?: string, timestampHeader?: string): boolean {
    const webhookSecret = secret || process.env.TRAFFIC_DIRECTOR_WEBHOOK_SECRET || process.env.TRAFFIC_DIRECTOR_CLIENT_SECRET || process.env.CLIENT_SECRET;
    const isProd = process.env.NODE_ENV === 'production';
    // No secret configured: fail CLOSED in production (never trust an
    // unverifiable paid-subscription webhook), allow in dev for local testing.
    if (!webhookSecret) return !isProd;
    // Secret is configured but the request carries no signature → reject.
    if (!signatureHeader) return false;

    try {
      // 1. Stripe-compatible format: t=TIMESTAMP,v1=SIGNATURE
      if (signatureHeader.includes('v1=')) {
        const parts = signatureHeader.split(',');
        const tPart = parts.find((p) => p.startsWith('t='))?.replace('t=', '');
        const v1Part = parts.find((p) => p.startsWith('v1='))?.replace('v1=', '');
        if (!tPart || !v1Part) return false;

        const signPayload = `${tPart}.${payloadString}`;
        const expected = crypto.createHmac('sha256', webhookSecret).update(signPayload).digest('hex');
        if (expected.length !== v1Part.length) return false;
        return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1Part));
      }

      // 2. 180 Pay standard format: raw hex signature with X-180-Timestamp header
      const cleanSig = signatureHeader.trim();
      if (timestampHeader) {
        const signPayloadWithTs = `${timestampHeader.trim()}.${payloadString}`;
        const expectedWithTs = crypto.createHmac('sha256', webhookSecret).update(signPayloadWithTs).digest('hex');
        if (expectedWithTs.length === cleanSig.length && crypto.timingSafeEqual(Buffer.from(expectedWithTs), Buffer.from(cleanSig))) {
          return true;
        }
      }

      // 3. Raw HMAC over payload without timestamp prefix
      const expectedDirect = crypto.createHmac('sha256', webhookSecret).update(payloadString).digest('hex');
      if (expectedDirect.length === cleanSig.length && crypto.timingSafeEqual(Buffer.from(expectedDirect), Buffer.from(cleanSig))) {
        return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  /**
   * 4. Process incoming signed webhook from 180 Pay
   */
  static async handleWebhookEvent(payload: any, signatureHeader?: string, rawBody?: string, secret?: string, timestampHeader?: string) {
    // In production an unsigned webhook (no signature or no raw body to verify
    // against) must be rejected outright — otherwise a caller could activate a
    // paid subscription by simply omitting the signature.
    if (process.env.NODE_ENV === 'production' && (!signatureHeader || !rawBody)) {
      throw new Error('Unsigned webhook rejected: signature header and raw body are required');
    }
    if (signatureHeader && rawBody) {
      const isValid = this.verifyWebhookSignature(rawBody, signatureHeader, secret, timestampHeader);
      if (!isValid) {
        throw new Error('Invalid HMAC-SHA256 webhook signature from 180 Pay');
      }
    }

    const { event, data } = payload;
    if (!event || !data) return { received: false, error: 'Malformed payload' };

    const metadata = data.metadata || {};
    const userId = metadata.userId;

    if (!userId) {
      return { received: true, ignored: true, reason: 'No userId in metadata' };
    }

    this.invalidateSubscriptionCache(userId);

    if (
      event === 'subscription.activated' ||
      event === 'subscription.renewed' ||
      event === 'payment.succeeded' ||
      event === 'payment.captured'
    ) {
      let planTier: TrafficDirectorTier = 'STARTER';
      const rawTier = metadata.planTier || metadata.tier;
      const rawCode = data.planCode || metadata.planCode || '';

      if (rawTier) {
        planTier = String(rawTier).toUpperCase() as TrafficDirectorTier;
      } else if (rawCode) {
        const codeLower = String(rawCode).toLowerCase();
        if (codeLower.includes('lifetime')) planTier = 'LIFETIME';
        else if (codeLower.includes('enterprise')) planTier = 'ENTERPRISE';
        else if (codeLower.includes('pro')) planTier = 'PRO';
        else if (codeLower.includes('starter')) planTier = 'STARTER';
      } else if (data.title?.toLowerCase().includes('lifetime')) {
        planTier = 'LIFETIME';
      } else if (data.title?.toLowerCase().includes('enterprise')) {
        planTier = 'ENTERPRISE';
      } else if (data.title?.toLowerCase().includes('pro')) {
        planTier = 'PRO';
      }
      // NOTE: No amount-based tier fallback — see activateSubscriptionFromSessionRecord.
      // Charged amount is currency-dependent and over-grants; default STARTER (least privilege).

      const dynamicPlans = await this.getPlans();
      const planMeta = dynamicPlans[planTier] || dynamicPlans.STARTER;
      const isLifetime = planTier === 'LIFETIME' || planMeta.interval === 'lifetime';

      const startDate = data.currentPeriodStart
        ? new Date(data.currentPeriodStart)
        : data.timestamp
        ? new Date(data.timestamp)
        : new Date();
      const endDate = isLifetime
        ? null
        : data.currentPeriodEnd
        ? new Date(data.currentPeriodEnd)
        : new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);
      const nextBilling = isLifetime ? null : (data.nextBillingDate ? new Date(data.nextBillingDate) : endDate);

      const updateFields = {
        planTier,
        maxLinks: planMeta.maxLinks,
        status: 'ACTIVE',
        oneEightySubId: data.subscriptionId || data.sessionId,
        amountCharged: data.amount !== undefined ? data.amount : planMeta.price,
        currency: data.currency || 'USD',
        couponApplied: metadata.couponCode || null,
        discountAmount: metadata.discountAmount || 0,
        currentPeriodStart: startDate,
        currentPeriodEnd: endDate,
        nextBillingDate: nextBilling,
        autoRenew: !isLifetime,
      };

      const createFields = {
        userId,
        ...updateFields,
      };

      await this.upsertSubscriptionRecord(userId, updateFields, createFields);

      return { received: true, updated: true, userId, planTier };
    }

    if (event === 'subscription.payment_failed') {
      await this.updateSubscriptionStatusRecord(userId, 'PAST_DUE');
      return { received: true, updated: true, userId, status: 'PAST_DUE' };
    }

    if (event === 'subscription.cancelled') {
      await this.updateSubscriptionStatusRecord(userId, 'CANCELLED', false);
      return { received: true, updated: true, userId, status: 'CANCELLED' };
    }

    return { received: true, unhandled: true, event };
  }
}
