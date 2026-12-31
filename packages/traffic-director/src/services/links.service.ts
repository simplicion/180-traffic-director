import { prisma, requestContext } from '@workspace/db';
import { getCache, setCache, delCache, publishInvalidation, subscribeInvalidation } from '@workspace/backend-infra';
import { CreateTrafficLinkDTO, UpdateTrafficLinkDTO, DEFAULT_LINK_THREAT_FEEDS } from '../types';
import { TrafficDirectorBillingService } from './billing.service';
import { BloomFilter } from '../utils/bloom-filter';
import { validateHttpDestinationUrl } from '../utils/url-validator';
import { isAllowedTrafficSourcePreset } from '../catalogs/ad-networks';

const db = prisma as any;

export class TrafficLinksService {
  private static slugBloom = new BloomFilter(10000, 0.001);
  private static domainBloom = new BloomFilter(10000, 0.001);
  private static bloomWarmed = false;
  private static bloomWarmPromise: Promise<void> | null = null;
  private static bloomLastWarmedAt = 0;
  private static readonly BLOOM_REFRESH_INTERVAL_MS = 60_000;
  private static linkLookupCache = new Map<string, { link: any; expiresAt: number; staleExpiresAt: number }>();
  private static inFlightLinkLookups = new Map<string, Promise<any>>();
  private static readonly MAX_LINK_CACHE_ENTRIES = 5000;
  private static readonly LINK_CACHE_TTL_MS = 30_000;
  private static readonly LINK_NEGATIVE_CACHE_TTL_MS = 10_000;
  private static readonly LINK_STALE_TTL_MS = 300_000;
  private static localCacheEpoch = 0;
  private static redisLinkEpoch = 0;
  private static pubSubInitialized = false;

  static ensureCrossWorkerInvalidation(): void {
    if (this.pubSubInitialized || !process.env.REDIS_URL?.trim()) return;
    this.pubSubInitialized = true;
    subscribeInvalidation('td:events:invalidate', (msg: any) => {
      if (!msg || (msg.originPid === process.pid && !msg.forceLocal)) return;
      if (msg.type === 'link') {
        this.clearLocalLinkEntries(msg.slug, msg.customDomain);
      } else if (msg.type === 'all_links') {
        if (typeof msg.epoch === 'number' && msg.epoch > this.redisLinkEpoch) {
          this.redisLinkEpoch = msg.epoch;
        }
        this.clearLocalLinkEntries();
      } else if (msg.type === 'bloom_add') {
        if (msg.slug) {
          const clean = String(msg.slug).trim().toLowerCase();
          this.slugBloom.add(clean);
          this.slugBloom.add(clean.replace(/[-_]/g, ''));
          this.linkLookupCache.delete(`slug:${clean}`);
        }
        if (msg.customDomain) {
          const dom = String(msg.customDomain).trim().toLowerCase();
          this.domainBloom.add(dom);
          this.linkLookupCache.delete(`domain:${dom}`);
          const prefix = dom.split('.')[0];
          if (prefix) {
            this.domainBloom.add(prefix);
            this.domainBloom.add(prefix.replace(/[-_]/g, ''));
          }
        }
      }
    });
  }

  private static clearLocalLinkEntries(slug?: string, customDomain?: string): void {
    this.localCacheEpoch++;
    if (!slug && !customDomain) {
      this.linkLookupCache.clear();
      this.inFlightLinkLookups.clear();
      return;
    }
    const cleanSlug = slug ? slug.toLowerCase() : '';
    const cleanDomain = customDomain ? customDomain.toLowerCase().split(':')[0].trim() : '';
    if (cleanSlug) {
      this.linkLookupCache.delete(`slug:${cleanSlug}`);
      this.inFlightLinkLookups.delete(`slug:${cleanSlug}`);
    }
    for (const [key, entry] of this.linkLookupCache.entries()) {
      if (!key.startsWith('domain:')) continue;
      const entrySlug = String(entry?.link?.slug || '').toLowerCase();
      const entryDomain = String(entry?.link?.customDomain || '').toLowerCase();
      if (
        (cleanSlug && entrySlug === cleanSlug) ||
        (cleanDomain && (key === `domain:${cleanDomain}` || entryDomain === cleanDomain))
      ) {
        this.linkLookupCache.delete(key);
        this.inFlightLinkLookups.delete(key);
      }
    }
  }

  private static setLinkCacheEntry(key: string, link: any, ttlMs = this.LINK_CACHE_TTL_MS): void {
    if (this.linkLookupCache.has(key)) {
      this.linkLookupCache.delete(key);
    } else if (this.linkLookupCache.size >= this.MAX_LINK_CACHE_ENTRIES) {
      const firstKey = this.linkLookupCache.keys().next().value;
      if (firstKey !== undefined) this.linkLookupCache.delete(firstKey);
    }
    const now = Date.now();
    this.linkLookupCache.set(key, {
      link,
      expiresAt: now + ttlMs,
      staleExpiresAt: link === null ? now + ttlMs : now + Math.max(ttlMs, this.LINK_STALE_TTL_MS),
    });
  }

  private static touchLinkCacheEntry(key: string, entry: { link: any; expiresAt: number; staleExpiresAt: number }): void {
    this.linkLookupCache.delete(key);
    this.linkLookupCache.set(key, entry);
  }

  private static readonly ALLOWED_INTEGRATION_MODES = new Set([
    'smart_link',
    'wordpress_plugin',
    'php_gateway',
    'script_tag',
    'pixel_only',
  ]);

  private static normalizeIntegrationMode(raw?: string | null): string | null {
    if (!raw) return null;
    const clean = String(raw).trim().toLowerCase();
    return this.ALLOWED_INTEGRATION_MODES.has(clean) ? clean : null;
  }

  private static buildStarterRuleConditions(preset?: string | null): any[] {
    switch (String(preset || '').trim().toLowerCase()) {
      case 'tiktok_mobile':
        return [
          { type: 'traffic_channel', operator: 'in', value: 'TikTok Ads' },
          { type: 'click_id', operator: 'equals', value: 'any' },
          { type: 'bot_status', operator: 'equals', value: 'human' },
        ];
      case 'meta_buyers':
        return [
          { type: 'traffic_channel', operator: 'in', value: 'Meta Ads,Instagram' },
          { type: 'click_id', operator: 'equals', value: 'any' },
          { type: 'bot_status', operator: 'equals', value: 'human' },
          { type: 'vpn_status', operator: 'equals', value: 'clean' },
        ];
      case 'google_buyers':
        return [
          { type: 'traffic_channel', operator: 'equals', value: 'Google Ads' },
          { type: 'click_id', operator: 'equals', value: 'any' },
          { type: 'bot_status', operator: 'equals', value: 'human' },
        ];
      case 'all_humans':
        return [
          { type: 'bot_status', operator: 'equals', value: 'human' },
          { type: 'vpn_status', operator: 'equals', value: 'clean' },
        ];
      default:
        return [];
    }
  }

  private static normalizeSafePageFields(link: any): void {
    if (!link) return;
    link.integrationMode = this.normalizeIntegrationMode(link.integrationMode);
    link.safePageProxyMode = Boolean(link.safePageProxyMode);
    link.reviewMode = Boolean(link.reviewMode);
    link.safePageHtml = link.safePageHtml ?? null;
    link.safePageSourceMode = link.safePageSourceMode || 'url';
    link.safePageLocalPath = link.safePageLocalPath ?? null;
    const tf = link.threatFeeds && typeof link.threatFeeds === 'object' ? link.threatFeeds : {};
    link.maxClicksPerIpMinute =
      typeof tf._maxClicksPerIpMinute === 'number' && tf._maxClicksPerIpMinute > 0
        ? tf._maxClicksPerIpMinute
        : null;
    link.maxClicksPerIpDay =
      typeof tf._maxClicksPerIpDay === 'number' && tf._maxClicksPerIpDay > 0
        ? tf._maxClicksPerIpDay
        : null;
    link.trafficSourcePreset = link.trafficSourcePreset || 'other';
    link.defaultAction = link.defaultAction || 'route_safe';
    link.blockIpv6 = Boolean(link.blockIpv6);
    link.blockWithoutIsp = Boolean(link.blockWithoutIsp);
    link.blockBlankReferrer = Boolean(link.blockBlankReferrer);
    link.blockUnknownBot = Boolean(link.blockUnknownBot);
    link.timezoneMismatchFlag = Boolean(link.timezoneMismatchFlag);
    link.underAttackMode = Boolean(link.underAttackMode);
    link.gracePeriodClicks = typeof link.gracePeriodClicks === 'number' ? link.gracePeriodClicks : 0;
    link.gracePeriodMode = link.gracePeriodMode || 'safe_first';
    link.referrerFilterMode = link.referrerFilterMode || 'disabled';
    link.referrerDomains = Array.isArray(link.referrerDomains) ? link.referrerDomains : [];
    link.requiredUtmKeys = Array.isArray(link.requiredUtmKeys) ? link.requiredUtmKeys : [];
    if (Array.isArray(link.filterListLinks)) {
      link.attachedFilterLists = link.filterListLinks
        .map((rel: any) => rel?.filterList)
        .filter((fl: any) => Boolean(fl && fl.isActive !== false));
    } else if (!Array.isArray(link.attachedFilterLists)) {
      link.attachedFilterLists = [];
    }
    if (Array.isArray(link.rules)) {
      for (const rule of link.rules) {
        if (rule) {
          rule.targetSourceMode = rule.targetSourceMode || 'url';
          rule.targetLocalPath = rule.targetLocalPath ?? null;
          rule.targetHtml = rule.targetHtml ?? null;
        }
        if (rule && typeof rule.conditions === 'string') {
          try {
            const parsed = JSON.parse(rule.conditions);
            if (Array.isArray(parsed)) {
              rule.conditions = parsed;
            }
          } catch {
            // Preserve invalid JSON string so DecisionEngine safely skips and logs a warning
          }
        }
      }
    }
  }

  static async ensureBloomWarmed(): Promise<void> {
    if (!process.env.DATABASE_URL?.trim()) {
      return;
    }
    const now = Date.now();
    if (this.bloomWarmed) {
      if (now - this.bloomLastWarmedAt > this.BLOOM_REFRESH_INTERVAL_MS && !this.bloomWarmPromise) {
        void this.runBloomWarmup();
      }
      return;
    }
    if (this.bloomWarmPromise) return this.bloomWarmPromise;
    return this.runBloomWarmup();
  }

  private static runBloomWarmup(): Promise<void> {
    if (this.bloomWarmPromise) return this.bloomWarmPromise;
    if (!process.env.DATABASE_URL?.trim()) {
      return Promise.resolve();
    }
    this.bloomWarmPromise = (async () => {
      try {
        const PAGE_SIZE = 500;
        const MAX_WARM_ROWS = 50_000;
        const links: Array<{ id: string; slug: string | null; customDomain: string | null }> = [];
        let linkCursor: string | undefined;
        while (links.length < MAX_WARM_ROWS) {
          const batch = await db.trafficLink.findMany({
            select: { id: true, slug: true, customDomain: true },
            orderBy: { id: 'asc' },
            take: PAGE_SIZE,
            ...(linkCursor ? { cursor: { id: linkCursor }, skip: 1 } : {}),
          });
          if (!Array.isArray(batch) || batch.length === 0) break;
          links.push(...batch);
          if (batch.length < PAGE_SIZE) break;
          linkCursor = batch[batch.length - 1].id;
        }

        const registries: Array<{ id: string; domain: string | null }> = [];
        if (typeof db.domainRegistry?.findMany === 'function') {
          let regCursor: string | undefined;
          while (registries.length < MAX_WARM_ROWS) {
            const batch = await db.domainRegistry.findMany({
              where: { type: 'TRAFFIC_LINK' },
              select: { id: true, domain: true },
              orderBy: { id: 'asc' },
              take: PAGE_SIZE,
              ...(regCursor ? { cursor: { id: regCursor }, skip: 1 } : {}),
            });
            if (!Array.isArray(batch) || batch.length === 0) break;
            registries.push(...batch);
            if (batch.length < PAGE_SIZE) break;
            regCursor = batch[batch.length - 1].id;
          }
        }

        const nextSlugBloom = new BloomFilter(Math.max(10_000, links.length * 2), 0.001);
        const nextDomainBloom = new BloomFilter(Math.max(10_000, (links.length + registries.length) * 3), 0.001);

        for (const l of links) {
          if (l.slug) {
            const clean = String(l.slug).trim().toLowerCase();
            nextSlugBloom.add(clean);
            nextSlugBloom.add(clean.replace(/[-_]/g, ''));
          }
          if (l.customDomain) {
            const dom = String(l.customDomain).trim().toLowerCase();
            nextDomainBloom.add(dom);
            const prefix = dom.split('.')[0];
            if (prefix) {
              nextDomainBloom.add(prefix);
              nextDomainBloom.add(prefix.replace(/[-_]/g, ''));
            }
          }
        }
        for (const r of registries) {
          if (r.domain) {
            const dom = String(r.domain).trim().toLowerCase();
            nextDomainBloom.add(dom);
            const prefix = dom.split('.')[0];
            if (prefix) {
              nextDomainBloom.add(prefix);
              nextDomainBloom.add(prefix.replace(/[-_]/g, ''));
            }
          }
        }
        this.slugBloom = nextSlugBloom;
        this.domainBloom = nextDomainBloom;
        this.bloomWarmed = true;
        this.bloomLastWarmedAt = Date.now();
      } catch {
        // Non-fatal: DB lookup still proceeds safely
      } finally {
        this.bloomWarmPromise = null;
      }
    })();
    return this.bloomWarmPromise;
  }

  static invalidateLinkCache(slug?: string, customDomain?: string) {
    this.clearLocalLinkEntries(slug, customDomain);
    const isGlobal = !slug && !customDomain;
    const nextEpoch = isGlobal ? Math.max(Date.now(), this.redisLinkEpoch + 1) : this.redisLinkEpoch;
    if (isGlobal) {
      this.redisLinkEpoch = nextEpoch;
    }
    if (process.env.REDIS_URL?.trim()) {
      if (slug) {
        delCache(`td:link:slug:${slug.toLowerCase()}`).catch(() => {});
      }
      if (customDomain) {
        const cleanDom = customDomain.toLowerCase().split(':')[0].trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
        if (cleanDom) delCache(`td:link:domain:${cleanDom}`).catch(() => {});
      }
      if (isGlobal) {
        setCache('td:link:epoch', nextEpoch, 86400).catch(() => {});
      }
      publishInvalidation('td:events:invalidate', {
        type: isGlobal ? 'all_links' : 'link',
        epoch: isGlobal ? nextEpoch : undefined,
        slug: slug || undefined,
        customDomain: customDomain || undefined,
        originPid: process.pid,
      }).catch(() => {});
    }
  }

  /**
   * Checks whether a given URL's origin matches any active TrafficLink fallbackUrl
   * or TrafficRule destinationUrl. Used to prevent unauthenticated open proxy abuse.
   */
  static async isRegisteredDestinationOrigin(targetUrl: string): Promise<boolean> {
    let targetOrigin: string;
    try {
      targetOrigin = new URL(targetUrl).origin.toLowerCase();
    } catch {
      return false;
    }

    // Fast path: check already-cached links in memory
    for (const entry of this.linkLookupCache.values()) {
      const link = entry.link;
      if (!link) continue;
      try {
        if (link.fallbackUrl && new URL(link.fallbackUrl).origin.toLowerCase() === targetOrigin) {
          return true;
        }
        for (const r of link.rules || []) {
          if (r.destinationUrl && new URL(r.destinationUrl).origin.toLowerCase() === targetOrigin) {
            return true;
          }
        }
      } catch {}
    }

    try {
      const host = new URL(targetUrl).hostname.toLowerCase();
      const [matchingLink, matchingRule] = await Promise.all([
        db.trafficLink.findFirst({
          where: { isActive: true, fallbackUrl: { contains: host, mode: 'insensitive' } },
          select: { fallbackUrl: true },
        }),
        db.trafficRule.findFirst({
          where: { isActive: true, destinationUrl: { contains: host, mode: 'insensitive' } },
          select: { destinationUrl: true },
        }),
      ]);
      if (matchingLink?.fallbackUrl) {
        try {
          if (new URL(matchingLink.fallbackUrl).origin.toLowerCase() === targetOrigin) return true;
        } catch {}
      }
      if (matchingRule?.destinationUrl) {
        try {
          if (new URL(matchingRule.destinationUrl).origin.toLowerCase() === targetOrigin) return true;
        } catch {}
      }
    } catch {
      // Non-fatal DB unavailability fallback: caller checks ReverseProxyService cache
    }
    return false;
  }

  static getBloomStats() {
    return {
      warmed: this.bloomWarmed,
      slugBloom: this.slugBloom.getStats(),
      domainBloom: this.domainBloom.getStats(),
      cacheEntries: this.linkLookupCache.size,
    };
  }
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

  static async getLinks(userId?: string, options: { page?: number; limit?: number; search?: string; isActive?: boolean } = {}) {
    const page = options.page || 1;
    const limit = Math.min(Math.max(options.limit || 20, 1), 200);
    const skip = (page - 1) * limit;

    const effectiveUserId = this.requireUserId(userId);
    const where: any = { userId: effectiveUserId };

    if (options.search) {
      where.OR = [
        { name: { contains: options.search, mode: 'insensitive' } },
        { slug: { contains: options.search, mode: 'insensitive' } }
      ];
    }

    if (options.isActive !== undefined) {
      where.isActive = options.isActive;
    }

    const [links, total] = await Promise.all([
      db.trafficLink.findMany({
        where,
        include: {
          rules: {
            orderBy: { priority: 'asc' }
          },
          pixelConfig: {
            include: {
              events: true
            }
          },
          filterListLinks: {
            orderBy: { priority: 'asc' },
            include: {
              filterList: true
            }
          },
          _count: {
            select: { logs: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit
      }),
      db.trafficLink.count({ where })
    ]);

    if (links && links.length > 0) {
      const linkIds = links.map((l: any) => String(l.id));
      const metricsByLink = new Map<string, {
        todayVisitors: number;
        yesterdayVisitors: number;
        realUsersCount: number;
        botUsersCount: number;
        topCountry: string | null;
      }>();

      try {
        if (typeof db.$queryRawUnsafe === 'function') {
          const now = new Date();
          const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          const prev24h = new Date(now.getTime() - 48 * 60 * 60 * 1000);

          const [countsRows, countryRows] = await Promise.all([
            db.$queryRawUnsafe(
              `SELECT
                 l."linkId",
                 COUNT(*) FILTER (WHERE l."timestamp" >= $3)::int AS today_visitors,
                 COUNT(*) FILTER (WHERE l."timestamp" >= $4 AND l."timestamp" < $3)::int AS yesterday_visitors,
                 COUNT(*) FILTER (WHERE l."isBot" = false)::int AS real_users,
                 COUNT(*) FILTER (WHERE l."isBot" = true)::int AS bot_users
               FROM "TrafficLog" l
               INNER JOIN "TrafficLink" tl ON tl."id" = l."linkId"
               WHERE tl."userId" = $1
                 AND l."linkId" = ANY($2::text[])
               GROUP BY l."linkId"`,
              effectiveUserId,
              linkIds,
              last24h,
              prev24h
            ),
            db.$queryRawUnsafe(
              `SELECT DISTINCT ON (l."linkId")
                 l."linkId",
                 UPPER(l."country") AS top_country
               FROM "TrafficLog" l
               INNER JOIN "TrafficLink" tl ON tl."id" = l."linkId"
               WHERE tl."userId" = $1
                 AND l."linkId" = ANY($2::text[])
                 AND l."country" IS NOT NULL
                 AND l."country" <> ''
                 AND UPPER(l."country") <> 'XX'
               GROUP BY l."linkId", UPPER(l."country")
               ORDER BY l."linkId", COUNT(*) DESC`,
              effectiveUserId,
              linkIds
            )
          ]);

          for (const row of countsRows || []) {
            metricsByLink.set(String(row.linkId), {
              todayVisitors: Number(row.today_visitors || 0),
              yesterdayVisitors: Number(row.yesterday_visitors || 0),
              realUsersCount: Number(row.real_users || 0),
              botUsersCount: Number(row.bot_users || 0),
              topCountry: null,
            });
          }
          for (const crow of countryRows || []) {
            const existingMetric = metricsByLink.get(String(crow.linkId)) || {
              todayVisitors: 0,
              yesterdayVisitors: 0,
              realUsersCount: 0,
              botUsersCount: 0,
              topCountry: null,
            };
            existingMetric.topCountry = crow.top_country ? String(crow.top_country) : null;
            metricsByLink.set(String(crow.linkId), existingMetric);
          }
        }
      } catch {
        // Non-fatal fallback if TrafficLog query is unavailable
      }

      for (const l of links) {
        this.normalizeSafePageFields(l);
        const metric = metricsByLink.get(String(l.id)) || {
          todayVisitors: 0,
          yesterdayVisitors: 0,
          realUsersCount: 0,
          botUsersCount: 0,
          topCountry: null,
        };
        const growthRatePct = metric.yesterdayVisitors > 0
          ? Math.round(((metric.todayVisitors - metric.yesterdayVisitors) / metric.yesterdayVisitors) * 100)
          : metric.todayVisitors > 0
            ? 100
            : 0;
        const totalEvaluated = metric.realUsersCount + metric.botUsersCount;
        const realUserRatePct = totalEvaluated > 0
          ? Math.round((metric.realUsersCount / totalEvaluated) * 100)
          : 100;

        const pxCfg = l.pixelConfig;
        const metaPixelAdded = Boolean(pxCfg?.masterPixelId && pxCfg?.activePlatform !== 'google');
        const hasBackupCapi = Array.isArray(pxCfg?.capiDestinations) &&
          pxCfg.capiDestinations.some((d: any) => Boolean(d?.enabled && d?.tokenEnc));
        const capiAdded = Boolean(pxCfg?.enableCapi && (pxCfg?.capiTokenEnc || hasBackupCapi));
        const googleTagAdded = Boolean(pxCfg?.googleConversionId && pxCfg?.activePlatform !== 'meta');

        if (pxCfg) {
          l.pixelConfig = {
            ...pxCfg,
            hasCapiToken: Boolean(pxCfg.capiTokenEnc),
            capiTokenEnc: undefined,
            capiDestinations: Array.isArray(pxCfg.capiDestinations)
              ? pxCfg.capiDestinations.map((d: any) => ({ ...d, tokenEnc: undefined, hasAccessToken: Boolean(d?.tokenEnc) }))
              : [],
          };
        }

        l.campaignSummary = {
          rulesCount: Array.isArray(l.rules) ? l.rules.length : 0,
          metaPixelAdded,
          capiAdded,
          googleTagAdded,
          todayVisitors: metric.todayVisitors,
          yesterdayVisitors: metric.yesterdayVisitors,
          growthRatePct,
          realUsersCount: metric.realUsersCount,
          botUsersCount: metric.botUsersCount,
          realUserRatePct,
          topCountry: metric.topCountry,
        };
      }
    }

    return {
      links,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getLinkById(userId: string | undefined, linkId: string) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { id: linkId, userId: effectiveUserId };

    const link = await db.trafficLink.findFirst({
      where,
      include: {
        rules: {
          orderBy: { priority: 'asc' }
        },
        pixelConfig: {
          include: {
            events: true
          }
        },
        filterListLinks: {
          orderBy: { priority: 'asc' },
          include: {
            filterList: true
          }
        },
        _count: {
          select: { logs: true }
        }
      }
    });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    this.normalizeSafePageFields(link);

    const applyShieldFlags = (targetLink: any) => TrafficLinksService.applyDerivedShieldFlags(targetLink);
    applyShieldFlags(link);

    if (link) {
      if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
      if (!link.customThreatList) link.customThreatList = [];
    }
    return { link };
  }

  private static applyDerivedShieldFlags(link: any) {
    if (!link) return;
    const tags = Array.isArray(link.tags) ? link.tags : [];
    const hasExplicitShieldTag =
      tags.includes('block_spy') ||
      tags.includes('block_vpn') ||
      tags.includes('allow_spy') ||
      tags.includes('allow_vpn');
    const isPixelOnly = String(link.integrationMode || '').toLowerCase() === 'pixel_only' || tags.includes('pixel_only');
    link.blockSpyServices = isPixelOnly
      ? false
      : hasExplicitShieldTag
        ? tags.includes('block_spy')
        : true;
    link.blockVpn = isPixelOnly
      ? false
      : hasExplicitShieldTag
        ? tags.includes('block_vpn')
        : true;
  }

  static async getLinkBySlug(slug: string) {
    this.ensureCrossWorkerInvalidation();
    const cleanSlug = (slug || '').trim().toLowerCase();
    if (!cleanSlug) return null;

    const cacheKey = `slug:${cleanSlug}`;
    const now = Date.now();
    const cached = this.linkLookupCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      this.touchLinkCacheEntry(cacheKey, cached);
      return cached.link;
    }

    const fetchAndCache = (): Promise<any> => {
      const existingFlight = this.inFlightLinkLookups.get(cacheKey);
      if (existingFlight) return existingFlight;

      const flight = (async () => {
        try {
          await this.ensureBloomWarmed();
          if (this.bloomWarmed && !this.slugBloom.mightContain(cleanSlug)) {
            this.setLinkCacheEntry(cacheKey, null, this.LINK_NEGATIVE_CACHE_TTL_MS);
            return null;
          }

          if (process.env.REDIS_URL?.trim()) {
            const [remoteEpochRaw, redisPayload] = await Promise.all([
              getCache('td:link:epoch').catch(() => null),
              getCache(`td:link:slug:${cleanSlug}`).catch(() => null),
            ]);
            const remoteEpoch = typeof remoteEpochRaw === 'number' ? remoteEpochRaw : 0;
            if (remoteEpoch > this.redisLinkEpoch) {
              this.redisLinkEpoch = remoteEpoch;
            }
            const entryEpoch = redisPayload && typeof redisPayload === 'object' && 'link' in redisPayload
              ? Number(redisPayload.epoch || 0)
              : 0;
            const resolvedRedisLink = redisPayload && typeof redisPayload === 'object' && 'link' in redisPayload
              ? redisPayload.link
              : redisPayload;
            if (resolvedRedisLink && entryEpoch >= Math.max(remoteEpoch, this.redisLinkEpoch)) {
              this.slugBloom.add(cleanSlug);
              this.setLinkCacheEntry(cacheKey, resolvedRedisLink);
              return resolvedRedisLink;
            }
          }

          let link = await db.trafficLink.findUnique({
            where: { slug: slug !== cleanSlug ? slug : cleanSlug },
            include: this.ROUTING_LINK_INCLUDE,
          });
          if (!link && slug !== cleanSlug) {
            link = await db.trafficLink.findUnique({
              where: { slug: cleanSlug },
              include: this.ROUTING_LINK_INCLUDE,
            });
          }

          if (link) {
            this.applyDerivedShieldFlags(link);
            this.normalizeSafePageFields(link);
            if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
            if (!link.customThreatList) link.customThreatList = [];
            this.slugBloom.add(cleanSlug);
            this.slugBloom.add(cleanSlug.replace(/[-_]/g, ''));
            this.setLinkCacheEntry(cacheKey, link);
            if (process.env.REDIS_URL?.trim()) {
              setCache(
                `td:link:slug:${cleanSlug}`,
                { epoch: this.redisLinkEpoch, link },
                Math.ceil(this.LINK_CACHE_TTL_MS / 1000)
              ).catch(() => {});
            }
          } else {
            this.setLinkCacheEntry(cacheKey, null, this.LINK_NEGATIVE_CACHE_TTL_MS);
          }

          return link;
        } finally {
          this.inFlightLinkLookups.delete(cacheKey);
        }
      })();

      this.inFlightLinkLookups.set(cacheKey, flight);
      return flight;
    };

    // Stale-while-revalidate: serve stale link immediately while 1 background fetch refreshes Postgres/Redis
    if (cached && cached.staleExpiresAt > now) {
      void fetchAndCache().catch(() => {});
      return cached.link;
    }

    return fetchAndCache();
  }

  private static readonly ROUTING_LINK_INCLUDE = {
    rules: {
      where: { isActive: true },
      orderBy: { priority: 'asc' },
    },
    pixelConfig: {
      include: {
        events: {
          where: { isEnabled: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    },
    filterListLinks: {
      orderBy: { priority: 'asc' },
      include: {
        filterList: true,
      },
    },
  };

  /**
   * Returns the single-label subdomain if the host belongs to a managed platform root domain
   * (e.g. "video-bundles.180trafficdirector.pro" -> "video-bundles"), or null otherwise.
   */
  private static getPlatformSubdomainLabel(cleanWithoutWww: string): string | null {
    const platformRoots = [
      process.env.EDGE_ROOT_DOMAIN,
      process.env.DEFAULT_EDGE_DOMAIN,
      process.env.ROOT_DOMAIN,
      process.env.NEXT_PUBLIC_ROOT_DOMAIN,
      process.env.NEXT_PUBLIC_MAIN_DOMAIN,
      process.env.NEXT_PUBLIC_DEFAULT_EDGE_DOMAIN,
      '180trafficdirector.pro',
      'lokaya.shop',
    ]
      .filter(Boolean)
      .map((r) => String(r).trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, ''));

    const matchedRoot = platformRoots.find(
      (root) => cleanWithoutWww !== root && cleanWithoutWww.endsWith(`.${root}`)
    );
    if (!matchedRoot) return null;

    const label = cleanWithoutWww.slice(0, -(matchedRoot.length + 1));
    if (!label || label.includes('.') || this.RESERVED_SUBDOMAINS.has(label)) {
      return null;
    }
    return label;
  }

  static async getLinkByCustomDomain(domain: string) {
    this.ensureCrossWorkerInvalidation();
    const cleanDomain = domain.toLowerCase().split(':')[0].trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    const cacheKey = `domain:${cleanDomain}`;
    const now = Date.now();
    const cached = this.linkLookupCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      this.touchLinkCacheEntry(cacheKey, cached);
      return cached.link;
    }

    const fetchAndCacheDomain = (): Promise<any> => {
      const existingFlight = this.inFlightLinkLookups.get(cacheKey);
      if (existingFlight) return existingFlight;

      const flight = (async () => {
        try {
          const cleanWithoutWww = cleanDomain.replace(/\.www\./i, '.').replace(/^www\./i, '');
          const cleanWithWww = cleanDomain.includes('.www.') ? cleanDomain : cleanDomain.replace(/([^.]+)\.(180trafficdirector\.pro)/i, '$1.www.$2');
          const subdomainPrefix = cleanWithoutWww.includes('.') ? cleanWithoutWww.split('.')[0] : cleanWithoutWww;
          const compactPrefix = subdomainPrefix.replace(/[-_]/g, '');
          const platformSubLabel = this.getPlatformSubdomainLabel(cleanWithoutWww);

          const candidateDomains = Array.from(new Set([
            cleanDomain,
            cleanWithoutWww,
            cleanWithWww,
            `${cleanDomain}.localhost`,
            `${cleanWithoutWww}.localhost`,
            cleanDomain.replace('.localhost', ''),
            cleanWithoutWww.replace('.localhost', ''),
          ])).filter(Boolean);

          await this.ensureBloomWarmed();
          const inDomainBloom =
            candidateDomains.some((d) => this.domainBloom.mightContain(d)) ||
            (compactPrefix ? this.domainBloom.mightContain(compactPrefix) : false);
          const inSlugBloom = Boolean(
            platformSubLabel &&
            (this.slugBloom.mightContain(platformSubLabel) || (compactPrefix ? this.slugBloom.mightContain(compactPrefix) : false))
          );
          if (this.bloomWarmed && !inDomainBloom && !inSlugBloom) {
            this.setLinkCacheEntry(cacheKey, null, this.LINK_NEGATIVE_CACHE_TTL_MS);
            return null;
          }

          if (process.env.REDIS_URL?.trim()) {
            const [remoteEpochRaw, redisDomPayload] = await Promise.all([
              getCache('td:link:epoch').catch(() => null),
              getCache(`td:link:domain:${cleanDomain}`).catch(() => null),
            ]);
            const remoteEpoch = typeof remoteEpochRaw === 'number' ? remoteEpochRaw : 0;
            if (remoteEpoch > this.redisLinkEpoch) {
              this.redisLinkEpoch = remoteEpoch;
            }
            const entryEpoch = redisDomPayload && typeof redisDomPayload === 'object' && 'link' in redisDomPayload
              ? Number(redisDomPayload.epoch || 0)
              : 0;
            const resolvedDomLink = redisDomPayload && typeof redisDomPayload === 'object' && 'link' in redisDomPayload
              ? redisDomPayload.link
              : redisDomPayload;
            if (resolvedDomLink && entryEpoch >= Math.max(remoteEpoch, this.redisLinkEpoch)) {
              this.domainBloom.add(cleanDomain);
              this.setLinkCacheEntry(cacheKey, resolvedDomLink);
              return resolvedDomLink;
            }
          }

          // 1. Try finding in DomainRegistry
          const registry = await db.domainRegistry.findFirst({
            where: {
              domain: { in: candidateDomains },
              type: 'TRAFFIC_LINK'
            }
          });

          let link = null;
          if (registry?.targetId) {
            link = await db.trafficLink.findUnique({
              where: { id: registry.targetId },
              include: this.ROUTING_LINK_INCLUDE,
            });
          }

          // 2. Fallback: Search TrafficLink directly by customDomain
          if (!link) {
            link = await db.trafficLink.findFirst({
              where: {
                OR: candidateDomains.map(d => ({ customDomain: d }))
              },
              include: this.ROUTING_LINK_INCLUDE,
            });
          }

          // 3. Fallback for managed platform subdomains (e.g. *.180trafficdirector.pro or *.lokaya.shop):
          // resolve by slug, cross-platform customDomain prefix, or hyphen/underscore-normalized match.
          if (!link && platformSubLabel) {
            link = await db.trafficLink.findUnique({
              where: { slug: platformSubLabel },
              include: this.ROUTING_LINK_INCLUDE,
            });

            if (!link) {
              link = await db.trafficLink.findFirst({
                where: {
                  customDomain: { startsWith: `${platformSubLabel}.` },
                },
                include: this.ROUTING_LINK_INCLUDE,
              });
            }

            if (!link && compactPrefix) {
              try {
                const matchedRows: Array<{ id: string }> = await db.$queryRawUnsafe(
                  `SELECT "id" FROM "TrafficLink"
                   WHERE LOWER(REPLACE(REPLACE("slug", '-', ''), '_', '')) = $1
                      OR LOWER(REPLACE(REPLACE(SPLIT_PART(COALESCE("customDomain", ''), '.', 1), '-', ''), '_', '')) = $1
                   LIMIT 1`,
                  compactPrefix
                );
                if (matchedRows?.[0]?.id) {
                  link = await db.trafficLink.findUnique({
                    where: { id: matchedRows[0].id },
                    include: this.ROUTING_LINK_INCLUDE,
                  });
                }
              } catch (e) {}
            }
          }

          if (link) {
            this.applyDerivedShieldFlags(link);
            this.normalizeSafePageFields(link);
            if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
            if (!link.customThreatList) link.customThreatList = [];
            this.domainBloom.add(cleanDomain);
            if (subdomainPrefix) {
              this.domainBloom.add(subdomainPrefix);
              this.domainBloom.add(subdomainPrefix.replace(/[-_]/g, ''));
            }
            this.setLinkCacheEntry(cacheKey, link);
            if (process.env.REDIS_URL?.trim()) {
              setCache(
                `td:link:domain:${cleanDomain}`,
                { epoch: this.redisLinkEpoch, link },
                Math.ceil(this.LINK_CACHE_TTL_MS / 1000)
              ).catch(() => {});
            }
          } else {
            this.setLinkCacheEntry(cacheKey, null, this.LINK_NEGATIVE_CACHE_TTL_MS);
          }

          return link;
        } finally {
          this.inFlightLinkLookups.delete(cacheKey);
        }
      })();

      this.inFlightLinkLookups.set(cacheKey, flight);
      return flight;
    };

    if (cached && cached.staleExpiresAt > now) {
      void fetchAndCacheDomain().catch(() => {});
      return cached.link;
    }

    return fetchAndCacheDomain();
  }

  private static sanitizeLocalSafePath(rawPath?: string | null): string | null {
    if (!rawPath) return null;
    const cleaned = String(rawPath).trim().replace(/\\/g, '/').replace(/\0/g, '').replace(/\.\.+/g, '').replace(/^\/+/, '');
    return cleaned.length > 0 ? cleaned : null;
  }

  private static extractSafePageWriteFields(data: any): Record<string, any> {
    const out: Record<string, any> = {};
    if (data.safePageProxyMode !== undefined) out.safePageProxyMode = Boolean(data.safePageProxyMode);
    if (data.reviewMode !== undefined) out.reviewMode = Boolean(data.reviewMode);
    if (data.safePageHtml !== undefined) {
      out.safePageHtml = data.safePageHtml && String(data.safePageHtml).trim().length > 0 ? String(data.safePageHtml) : null;
    }
    if (data.safePageSourceMode !== undefined) {
      out.safePageSourceMode = ['url', 'local_file', 'hosted_html'].includes(data.safePageSourceMode)
        ? data.safePageSourceMode
        : 'url';
    }
    if (data.integrationMode !== undefined) {
      out.integrationMode = data.integrationMode === null ? null : this.normalizeIntegrationMode(data.integrationMode);
    }
    if (data.safePageLocalPath !== undefined) {
      out.safePageLocalPath = this.sanitizeLocalSafePath(data.safePageLocalPath);
    }
    if (data.flowLabel !== undefined) {
      out.flowLabel = data.flowLabel ? String(data.flowLabel).trim().slice(0, 80) : null;
    }
    if (data.purposeDescription !== undefined) {
      out.purposeDescription = data.purposeDescription ? String(data.purposeDescription).trim().slice(0, 280) : null;
    }
    if (data.trafficSourcePreset !== undefined) {
      out.trafficSourcePreset = isAllowedTrafficSourcePreset(data.trafficSourcePreset)
        ? String(data.trafficSourcePreset)
        : 'other';
    }
    if (data.defaultAction !== undefined) {
      const allowedDefault = ['route_safe', 'route_target', 'block_403'];
      out.defaultAction = allowedDefault.includes(String(data.defaultAction))
        ? String(data.defaultAction)
        : 'route_safe';
    }
    if (data.blockIpv6 !== undefined) out.blockIpv6 = Boolean(data.blockIpv6);
    if (data.blockWithoutIsp !== undefined) out.blockWithoutIsp = Boolean(data.blockWithoutIsp);
    if (data.blockBlankReferrer !== undefined) out.blockBlankReferrer = Boolean(data.blockBlankReferrer);
    if (data.blockUnknownBot !== undefined) out.blockUnknownBot = Boolean(data.blockUnknownBot);
    if (data.timezoneMismatchFlag !== undefined) out.timezoneMismatchFlag = Boolean(data.timezoneMismatchFlag);
    if (data.underAttackMode !== undefined) out.underAttackMode = Boolean(data.underAttackMode);
    if (data.gracePeriodClicks !== undefined) {
      const gp = Number(data.gracePeriodClicks);
      out.gracePeriodClicks = Number.isFinite(gp) && gp > 0 ? Math.floor(gp) : 0;
    }
    if (data.gracePeriodMode !== undefined) {
      out.gracePeriodMode = data.gracePeriodMode === 'allow_before_filter' ? 'allow_before_filter' : 'safe_first';
    }
    if (data.referrerFilterMode !== undefined) {
      out.referrerFilterMode = ['disabled', 'allow_only', 'block_listed'].includes(String(data.referrerFilterMode))
        ? String(data.referrerFilterMode)
        : 'disabled';
    }
    if (data.referrerDomains !== undefined) {
      const rawArr = Array.isArray(data.referrerDomains)
        ? data.referrerDomains
        : String(data.referrerDomains || '').split(/[\r\n,]+/);
      out.referrerDomains = Array.from(
        new Set(rawArr.map((s: any) => String(s ?? '').trim().toLowerCase()).filter(Boolean))
      );
    }
    if (data.requiredUtmKeys !== undefined) {
      const rawArr = Array.isArray(data.requiredUtmKeys)
        ? data.requiredUtmKeys
        : String(data.requiredUtmKeys || '').split(/[\r\n,]+/);
      out.requiredUtmKeys = Array.from(
        new Set(rawArr.map((s: any) => String(s ?? '').trim()).filter(Boolean))
      );
    }
    return out;
  }

  static async createLink(userId: string | undefined, data: any) {
    const effectiveUserId = this.requireUserId(userId || data?.userId);

    const linkName = data.name || data.title || 'Untitled Link';
    const rawSlug = data.slug || linkName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.random().toString(36).substring(2, 7);
    const cleanedSlug = rawSlug.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    const integrationMode = this.normalizeIntegrationMode(data.integrationMode);
    const isPixelOnly = integrationMode === 'pixel_only';
    const rawFallbackUrl =
      data.fallbackUrl ||
      data.destinationUrl ||
      ((data.safePageHtml || data.safePageSourceMode === 'local_file' || integrationMode === 'wordpress_plugin' || isPixelOnly)
        ? 'https://safe-page.internal'
        : data.targetUrl || '');
    if (!rawFallbackUrl) {
      throw new Error('A destination or fallback URL is required to create a traffic link');
    }
    const validatedFallback = validateHttpDestinationUrl(rawFallbackUrl);
    if (!validatedFallback.valid || !validatedFallback.normalized) {
      throw new Error(validatedFallback.error || 'Invalid fallback URL');
    }
    const finalFallbackUrl = validatedFallback.normalized;

    // Validate slug format
    const availability = await this.checkSlugAvailability(cleanedSlug);
    if (!availability.available) {
      throw new Error(availability.reason);
    }

    // Server-Side Billing Gatekeeper: Strictly enforce quota & active subscription status
    await TrafficDirectorBillingService.assertCanCreateLink(effectiveUserId);

    const resolvedCustomDomain =
      data.customDomain && String(data.customDomain).trim()
        ? String(data.customDomain).trim().toLowerCase()
        : await this.allocateUniqueSubdomain(cleanedSlug);

    const baseCreateFeeds =
      data.threatFeeds !== undefined && typeof data.threatFeeds === 'object' && data.threatFeeds !== null
        ? { ...data.threatFeeds }
        : { ...DEFAULT_LINK_THREAT_FEEDS };
    if ((data as any).maxClicksPerIpMinute !== undefined) {
      const n = Number((data as any).maxClicksPerIpMinute);
      baseCreateFeeds._maxClicksPerIpMinute = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    }
    if ((data as any).maxClicksPerIpDay !== undefined) {
      const n = Number((data as any).maxClicksPerIpDay);
      baseCreateFeeds._maxClicksPerIpDay = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    }

    const defaultShieldMode =
      data.shieldMode ||
      (integrationMode === 'script_tag' ? 'client_shield' : 'server');
    const resolvedTags = Array.isArray(data.tags) && data.tags.length > 0
      ? data.tags
      : (isPixelOnly ? ['pixel_only'] : []);

    const link = await db.trafficLink.create({
      data: {
        userId: effectiveUserId,
        name: linkName,
        slug: cleanedSlug,
        description: data.description,
        fallbackUrl: finalFallbackUrl,
        customDomain: resolvedCustomDomain,
        tags: resolvedTags,
        warmupUntil: data.warmupUntil ? new Date(data.warmupUntil) : undefined,
        rampUpEnabled: data.rampUpEnabled !== undefined ? Boolean(data.rampUpEnabled) : false,
        rampUpDurationHours: data.rampUpDurationHours !== undefined ? Number(data.rampUpDurationHours) : 12,
        shieldMode: defaultShieldMode,
        integrationMode,
        datacenterBlocked: isPixelOnly ? false : (data.datacenterBlocked ?? true),
        threatFeeds: baseCreateFeeds,
        customThreatList: data.customThreatList !== undefined ? data.customThreatList : [],
        ...this.extractSafePageWriteFields(data),
        ...(isPixelOnly && data.defaultAction === undefined ? { defaultAction: 'route_target' } : {}),
      },
      include: {
        rules: true
      }
    });

    if (resolvedCustomDomain && typeof db.domainRegistry?.create === 'function') {
      try {
        const existingReg = await db.domainRegistry.findFirst({ where: { domain: resolvedCustomDomain }, select: { id: true } });
        if (!existingReg) {
          await db.domainRegistry.create({
            data: {
              domain: resolvedCustomDomain,
              type: 'TRAFFIC_LINK',
              targetId: link.id,
              userId: effectiveUserId,
              status: 'ACTIVE',
              sslStatus: 'ACTIVE',
              isApex: false,
              verifiedAt: new Date(),
            }
          });
        }
      } catch (e) {}
    }

    this.slugBloom.add(cleanedSlug);
    this.slugBloom.add(cleanedSlug.replace(/[-_]/g, ''));
    if (resolvedCustomDomain) {
      this.domainBloom.add(resolvedCustomDomain);
      const prefix = resolvedCustomDomain.split('.')[0];
      if (prefix) {
        this.domainBloom.add(prefix);
        this.domainBloom.add(prefix.replace(/[-_]/g, ''));
      }
    }
    this.invalidateLinkCache(cleanedSlug, resolvedCustomDomain || undefined);
    if (process.env.REDIS_URL?.trim()) {
      publishInvalidation('td:events:invalidate', {
        type: 'bloom_add',
        slug: cleanedSlug,
        customDomain: resolvedCustomDomain || undefined,
        originPid: process.pid,
      }).catch(() => {});
    }

    const starterTargetUrl = (data.targetUrl || data.cloakedUrl || '').trim();
    const starterTargetMode = data.targetSourceMode === 'local_file' || data.targetSourceMode === 'hosted_html'
      ? data.targetSourceMode
      : 'url';
    const starterLocalPath = starterTargetMode === 'local_file'
      ? (this.sanitizeLocalSafePath(data.targetLocalPath) || 'offer.html')
      : null;
    const starterDestUrl = starterTargetMode === 'local_file'
      ? (starterTargetUrl || 'https://target-page.internal')
      : (starterTargetUrl || data.safePageUrl || '');
    const presetKey = String(data.starterRulePreset || '').trim().toLowerCase();
    const shouldCreateStarterRule = Boolean(
      !isPixelOnly &&
      presetKey !== 'none' &&
      (starterDestUrl || (starterTargetMode === 'local_file' && starterLocalPath))
    );

    if (shouldCreateStarterRule) {
      const validatedTarget = validateHttpDestinationUrl(starterDestUrl);
      if (validatedTarget.valid && validatedTarget.normalized) {
        try {
          const allowedActions = ['redirect_302', 'redirect_301', 'redirect_307', 'proxy_target_offer', 'js_replace', 'rewrite'];
          const actionType = allowedActions.includes(String(data.targetActionType || ''))
            ? String(data.targetActionType)
            : 'redirect_302';
          const starterConditions = this.buildStarterRuleConditions(presetKey);
          const ruleLabelMap: Record<string, string> = {
            tiktok_mobile: 'TikTok Buyers Rule',
            meta_buyers: 'Meta & IG Buyers Rule',
            google_buyers: 'Google Ads Buyers Rule',
            all_humans: 'Verified Humans Rule',
          };
          const rule = await db.trafficRule.create({
            data: {
              linkId: link.id,
              userId: effectiveUserId,
              name: ruleLabelMap[presetKey] || 'Default Cloak Rule',
              priority: 0,
              isActive: true,
              destinationUrl: validatedTarget.normalized,
              actionType,
              targetSourceMode: starterTargetMode,
              targetLocalPath: starterLocalPath,
              conditions: starterConditions,
              weight: 100,
            }
          });
          if (rule) {
            link.rules = [rule];
          }
        } catch (e) {}
      }
    }

    this.normalizeSafePageFields(link);
    if (Array.isArray((data as any).filterListIds) && (data as any).filterListIds.length > 0) {
      try {
        const ids = Array.from(new Set((data as any).filterListIds.map((id: any) => String(id).trim()).filter(Boolean)));
        const owned = await db.trafficFilterList.findMany({
          where: { id: { in: ids }, userId: effectiveUserId },
          select: { id: true },
        });
        if (owned.length > 0) {
          await db.trafficLinkFilterList.createMany({
            data: owned.map((o: any, idx: number) => ({
              linkId: link.id,
              filterListId: o.id,
              priority: idx,
            })),
          });
        }
      } catch {}
    }
    return { link };
  }

  static async updateLink(
    userIdOrLinkId: string | undefined, 
    linkIdOrData: string | UpdateTrafficLinkDTO, 
    maybeData?: UpdateTrafficLinkDTO
  ) {
    let effectiveUserId: string | undefined;
    let linkId: string;
    let data: UpdateTrafficLinkDTO;

    if (typeof linkIdOrData === 'object' && linkIdOrData !== null && maybeData === undefined) {
      linkId = userIdOrLinkId as string;
      data = linkIdOrData as UpdateTrafficLinkDTO;
      effectiveUserId = this.requireUserId(undefined);
    } else {
      effectiveUserId = this.requireUserId(userIdOrLinkId);
      linkId = linkIdOrData as string;
      data = maybeData as UpdateTrafficLinkDTO;
    }

    const where: any = { id: linkId, userId: effectiveUserId };

    const existing = await db.trafficLink.findFirst({ where });

    if (!existing) {
      throw new Error('Traffic link not found or unauthorized');
    }

    if (data.slug && data.slug !== existing.slug) {
      const cleanedSlug = data.slug.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
      const availability = await this.checkSlugAvailability(cleanedSlug, linkId);
      if (!availability.available) {
        throw new Error(availability.reason);
      }
      data.slug = cleanedSlug;
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.slug !== undefined) updateData.slug = data.slug;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.fallbackUrl !== undefined) {
      const validatedFallback = validateHttpDestinationUrl(data.fallbackUrl);
      if (!validatedFallback.valid || !validatedFallback.normalized) {
        throw new Error(validatedFallback.error || 'Invalid fallback URL');
      }
      updateData.fallbackUrl = validatedFallback.normalized;
    }
    if (data.customDomain !== undefined) updateData.customDomain = data.customDomain;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.isActive !== undefined) {
      if (data.isActive === true) {
        const existingLink = await db.trafficLink.findUnique({ where: { id: linkId }, select: { userId: true } });
        const targetUserId = existingLink?.userId || effectiveUserId;
        if (targetUserId) {
          const billingStatus = await TrafficDirectorBillingService.getSubscriptionStatus(targetUserId);
          if (!billingStatus?.subscription?.isSubscriptionActive || !billingStatus?.subscription?.cloakingEnabled) {
            throw new Error('An active subscription is required to activate Smart Link cloaking.');
          }
        }
      }
      updateData.isActive = data.isActive;
    }
    if (data.warmupUntil !== undefined) updateData.warmupUntil = data.warmupUntil ? new Date(data.warmupUntil) : null;
    if (data.rampUpEnabled !== undefined) updateData.rampUpEnabled = data.rampUpEnabled;
    if (data.rampUpDurationHours !== undefined) updateData.rampUpDurationHours = Number(data.rampUpDurationHours);
    if (data.shieldMode !== undefined) updateData.shieldMode = data.shieldMode;
    if (data.datacenterBlocked !== undefined) updateData.datacenterBlocked = data.datacenterBlocked;
    if (
      data.threatFeeds !== undefined ||
      (data as any).maxClicksPerIpMinute !== undefined ||
      (data as any).maxClicksPerIpDay !== undefined
    ) {
      const mergedFeeds: Record<string, any> = {
        ...(existing.threatFeeds && typeof existing.threatFeeds === 'object' ? existing.threatFeeds : {}),
        ...(data.threatFeeds && typeof data.threatFeeds === 'object' ? data.threatFeeds : {}),
      };
      if ((data as any).maxClicksPerIpMinute !== undefined) {
        const n = Number((data as any).maxClicksPerIpMinute);
        mergedFeeds._maxClicksPerIpMinute = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
      }
      if ((data as any).maxClicksPerIpDay !== undefined) {
        const n = Number((data as any).maxClicksPerIpDay);
        mergedFeeds._maxClicksPerIpDay = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
      }
      updateData.threatFeeds = mergedFeeds;
    }
    if (data.customThreatList !== undefined) updateData.customThreatList = data.customThreatList;
    Object.assign(updateData, this.extractSafePageWriteFields(data));

    if (data.integrationMode !== undefined) {
      const nextMode = data.integrationMode === null ? null : this.normalizeIntegrationMode(data.integrationMode);
      const existingTags = Array.isArray(existing.tags) ? (existing.tags as string[]) : [];
      const wasPixelOnly = existing.integrationMode === 'pixel_only' || existingTags.includes('pixel_only');
      if (nextMode === 'pixel_only') {
        if (data.tags === undefined) {
          updateData.tags = Array.from(new Set([...existingTags, 'pixel_only']));
        }
        if (data.datacenterBlocked === undefined) updateData.datacenterBlocked = false;
        if (data.defaultAction === undefined) updateData.defaultAction = 'route_target';
        if (data.shieldMode === undefined) updateData.shieldMode = 'server';
      } else if (nextMode && wasPixelOnly) {
        if (data.tags === undefined) {
          updateData.tags = existingTags.filter((t) => t !== 'pixel_only');
        }
        if (data.datacenterBlocked === undefined) updateData.datacenterBlocked = true;
        if (data.defaultAction === undefined) updateData.defaultAction = 'route_safe';
        if (data.shieldMode === undefined) {
          updateData.shieldMode = nextMode === 'script_tag' ? 'client_shield' : 'server';
        }
      } else if (nextMode && data.integrationMode !== existing.integrationMode && data.shieldMode === undefined) {
        updateData.shieldMode = nextMode === 'script_tag' ? 'client_shield' : 'server';
      }
    }

    const updated = await db.trafficLink.update({
      where: { id: linkId },
      data: updateData,
      include: {
        rules: {
          orderBy: { priority: 'asc' }
        }
      }
    });

    this.normalizeSafePageFields(updated);
    if (Array.isArray((data as any).filterListIds)) {
      try {
        const ids = Array.from(new Set((data as any).filterListIds.map((id: any) => String(id).trim()).filter(Boolean)));
        await db.trafficLinkFilterList.deleteMany({ where: { linkId } });
        if (ids.length > 0) {
          const owned = await db.trafficFilterList.findMany({
            where: { id: { in: ids }, userId: effectiveUserId },
            select: { id: true },
          });
          if (owned.length > 0) {
            await db.trafficLinkFilterList.createMany({
              data: owned.map((o: any, idx: number) => ({
                linkId,
                filterListId: o.id,
                priority: idx,
              })),
            });
          }
        }
      } catch {}
    }
    try {
      if (typeof db.trafficLinkFilterList?.findMany === 'function') {
        const latestRels = await db.trafficLinkFilterList.findMany({
          where: { linkId },
          orderBy: { priority: 'asc' },
          include: { filterList: true },
        });
        (updated as any).filterListLinks = latestRels;
        this.normalizeSafePageFields(updated);
      }
    } catch {}
    this.slugBloom.add(updated.slug);
    this.slugBloom.add(String(updated.slug).replace(/[-_]/g, ''));
    if (updated.customDomain) {
      this.domainBloom.add(updated.customDomain);
      const prefix = String(updated.customDomain).split('.')[0];
      if (prefix) {
        this.domainBloom.add(prefix);
        this.domainBloom.add(prefix.replace(/[-_]/g, ''));
      }
    }
    this.invalidateLinkCache(updated.slug, updated.customDomain || undefined);
    if (existing.slug !== updated.slug || existing.customDomain !== updated.customDomain) {
      this.invalidateLinkCache(existing.slug, existing.customDomain || undefined);
    }
    if (process.env.REDIS_URL?.trim()) {
      publishInvalidation('td:events:invalidate', {
        type: 'bloom_add',
        slug: updated.slug,
        customDomain: updated.customDomain || undefined,
        originPid: process.pid,
      }).catch(() => {});
    }

    return { link: updated };
  }

  static async deleteLink(userId: string | undefined, linkId: string) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { id: linkId, userId: effectiveUserId };

    const existing = await db.trafficLink.findFirst({ where });

    if (!existing) {
      throw new Error('Traffic link not found or unauthorized');
    }

    await db.trafficLink.delete({
      where: { id: linkId }
    });
    this.invalidateLinkCache(existing.slug, existing.customDomain || undefined);

    return { success: true };
  }

  static async checkSlugAvailability(slug: string, excludeLinkId?: string): Promise<{ available: boolean; slug: string; reason?: string }> {
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/^-+|-+$/g, '');
    if (!cleanSlug) {
      return { available: false, slug: cleanSlug, reason: 'Slug cannot be empty.' };
    }

    const existing = await db.trafficLink.findUnique({
      where: { slug: cleanSlug }
    });

    if (!existing) {
      return { available: true, slug: cleanSlug };
    }

    if (excludeLinkId && existing.id === excludeLinkId) {
      return { available: true, slug: cleanSlug };
    }

    return { available: false, slug: cleanSlug, reason: 'This slug is already in use.' };
  }

  private static readonly RESERVED_SUBDOMAINS = new Set([
    'www', 'api', 'pay', 'app', 'admin', 'mail', 'cdn', 'static', 'assets',
    'docs', 'blog', 'status', 'dashboard', 'auth', 'sso', 'edge', 'portal', 'ns1', 'ns2'
  ]);

  /**
   * Allocates a collision-free, non-reserved platform subdomain for a newly created Smart Link.
   */
  static async allocateUniqueSubdomain(rawSlug: string, edgeRootDomain?: string): Promise<string> {
    const edgeRoot = (
      edgeRootDomain ||
      process.env.EDGE_ROOT_DOMAIN ||
      process.env.DEFAULT_EDGE_DOMAIN ||
      '180trafficdirector.pro'
    )
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');

    const baseLabel =
      rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'go';

    const candidates: string[] = [];
    if (!this.RESERVED_SUBDOMAINS.has(baseLabel)) {
      candidates.push(`${baseLabel}.${edgeRoot}`);
    }
    for (let i = 1; i <= 25; i++) {
      candidates.push(`${baseLabel}-${i}.${edgeRoot}`);
    }
    candidates.push(`${baseLabel}-${Math.floor(100 + Math.random() * 900)}.${edgeRoot}`);
    candidates.push(`${baseLabel}-${Date.now().toString(36).slice(-4)}.${edgeRoot}`);

    for (const candidate of candidates) {
      const [existingLink, existingDomain] = await Promise.all([
        db.trafficLink.findFirst({ where: { customDomain: candidate }, select: { id: true } }),
        typeof db.domainRegistry?.findFirst === 'function'
          ? db.domainRegistry.findFirst({ where: { domain: candidate }, select: { id: true } })
          : Promise.resolve(null),
      ]);
      if (!existingLink && !existingDomain) {
        return candidate;
      }
    }

    return `${baseLabel}-${Date.now().toString(36)}.${edgeRoot}`;
  }
}
