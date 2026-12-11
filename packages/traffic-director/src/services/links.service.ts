import { prisma, requestContext } from '@workspace/db';
import { CreateTrafficLinkDTO, UpdateTrafficLinkDTO, DEFAULT_LINK_THREAT_FEEDS } from '../types';
import { TrafficDirectorBillingService } from './billing.service';
import { BloomFilter } from '../utils/bloom-filter';

const db = prisma as any;

export class TrafficLinksService {
  private static slugBloom = new BloomFilter(10000, 0.001);
  private static domainBloom = new BloomFilter(10000, 0.001);
  private static bloomWarmed = false;
  private static bloomWarmPromise: Promise<void> | null = null;
  private static linkLookupCache = new Map<string, { link: any; expiresAt: number }>();
  private static readonly LINK_CACHE_TTL_MS = 15_000;

  static async ensureBloomWarmed(): Promise<void> {
    if (this.bloomWarmed) return;
    if (this.bloomWarmPromise) return this.bloomWarmPromise;
    this.bloomWarmPromise = (async () => {
      try {
        const [links, registries] = await Promise.all([
          db.trafficLink.findMany({ select: { slug: true, customDomain: true }, take: 10000 }),
          typeof db.domainRegistry?.findMany === 'function'
            ? db.domainRegistry.findMany({ where: { type: 'TRAFFIC_LINK' }, select: { domain: true }, take: 10000 })
            : Promise.resolve([]),
        ]);
        for (const l of links || []) {
          if (l.slug) {
            this.slugBloom.add(l.slug);
            this.slugBloom.add(String(l.slug).replace(/[-_]/g, ''));
          }
          if (l.customDomain) {
            this.domainBloom.add(l.customDomain);
            const prefix = String(l.customDomain).split('.')[0];
            if (prefix) {
              this.domainBloom.add(prefix);
              this.domainBloom.add(prefix.replace(/[-_]/g, ''));
            }
          }
        }
        for (const r of registries || []) {
          if (r.domain) {
            this.domainBloom.add(r.domain);
            const prefix = String(r.domain).split('.')[0];
            if (prefix) {
              this.domainBloom.add(prefix);
              this.domainBloom.add(prefix.replace(/[-_]/g, ''));
            }
          }
        }
        this.bloomWarmed = true;
      } catch {
        // Non-fatal: DB lookup still proceeds safely
      } finally {
        this.bloomWarmPromise = null;
      }
    })();
    return this.bloomWarmPromise;
  }

  static invalidateLinkCache(slug?: string, customDomain?: string) {
    if (!slug && !customDomain) {
      this.linkLookupCache.clear();
      return;
    }
    if (slug) this.linkLookupCache.delete(`slug:${slug.toLowerCase()}`);
    if (customDomain) this.linkLookupCache.clear();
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
    return providedUserId || requestContext.getStore()?.userId;
  }

  static async getLinks(userId?: string, options: { page?: number; limit?: number; search?: string; isActive?: boolean } = {}) {
    const page = options.page || 1;
    const limit = options.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    const effectiveUserId = this.resolveUserId(userId);
    if (effectiveUserId) {
      where.userId = effectiveUserId;
    }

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
      try {
        const ids = links.map((l: any) => l.id);
        const rawModes = await db.$queryRawUnsafe(
          `SELECT "id", "safePageProxyMode", "reviewMode", "safePageHtml", "safePageSourceMode", "safePageLocalPath" FROM "TrafficLink" WHERE "id" = ANY($1::text[])`,
          ids
        );
        const modeMap = new Map((rawModes as any[]).map((r: any) => [r.id, r]));
        for (const l of links) {
          const r = modeMap.get(l.id);
          if (r) {
            l.safePageProxyMode = Boolean(r.safePageProxyMode);
            (l as any).reviewMode = Boolean(r.reviewMode);
            (l as any).safePageHtml = r.safePageHtml ?? null;
            (l as any).safePageSourceMode = r.safePageSourceMode || 'url';
            (l as any).safePageLocalPath = r.safePageLocalPath ?? null;
          }
        }
      } catch (e) {}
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
    const effectiveUserId = this.resolveUserId(userId);
    const where: any = { id: linkId };
    if (effectiveUserId) {
      where.userId = effectiveUserId;
    }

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
        _count: {
          select: { logs: true }
        }
      }
    });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    try {
      const raw = await db.$queryRawUnsafe(
        `SELECT "safePageProxyMode", "reviewMode", "safePageHtml", "safePageSourceMode", "safePageLocalPath" FROM "TrafficLink" WHERE "id" = $1`,
        link.id
      );
      if (raw && raw[0]) {
        link.safePageProxyMode = Boolean(raw[0].safePageProxyMode);
        (link as any).reviewMode = Boolean(raw[0].reviewMode);
        (link as any).safePageHtml = raw[0].safePageHtml ?? null;
        (link as any).safePageSourceMode = raw[0].safePageSourceMode || 'url';
        (link as any).safePageLocalPath = raw[0].safePageLocalPath ?? null;
      }
    } catch (e) {}

    const tags = Array.isArray(link.tags) ? link.tags : [];
    (link as any).blockSpyServices = tags.length === 0 ? true : tags.includes('block_spy');
    (link as any).blockVpn = tags.length === 0 ? true : tags.includes('block_vpn');

    if (link) {
      if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
      if (!link.customThreatList) link.customThreatList = [];
    }
    return { link };
  }

  static async getLinkBySlug(slug: string) {
    const cleanSlug = (slug || '').trim().toLowerCase();
    if (!cleanSlug) return null;

    const cached = this.linkLookupCache.get(`slug:${cleanSlug}`);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.link;
    }

    await this.ensureBloomWarmed();
    if (this.bloomWarmed && !this.slugBloom.mightContain(cleanSlug)) {
      return null;
    }

    const link = await db.trafficLink.findUnique({
      where: { slug },
      include: {
        rules: {
          where: { isActive: true },
          orderBy: { priority: 'asc' }
        },
        pixelConfig: {
          include: {
            events: {
              where: { isEnabled: true },
              orderBy: { createdAt: 'asc' }
            }
          }
        }
      }
    });

    if (link) {
      const tags = Array.isArray(link.tags) ? link.tags : [];
      (link as any).blockSpyServices = tags.length === 0 ? true : tags.includes('block_spy');
      (link as any).blockVpn = tags.length === 0 ? true : tags.includes('block_vpn');
      try {
        const raw = await db.$queryRawUnsafe(
          `SELECT "safePageProxyMode", "reviewMode", "safePageHtml", "safePageSourceMode", "safePageLocalPath" FROM "TrafficLink" WHERE "id" = $1`,
          link.id
        );
        if (raw && raw[0]) {
          link.safePageProxyMode = Boolean(raw[0].safePageProxyMode);
          (link as any).reviewMode = Boolean(raw[0].reviewMode);
          (link as any).safePageHtml = raw[0].safePageHtml ?? null;
          (link as any).safePageSourceMode = raw[0].safePageSourceMode || 'url';
          (link as any).safePageLocalPath = raw[0].safePageLocalPath ?? null;
        }
      } catch (e) {}
    }

    if (link) {
      if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
      if (!link.customThreatList) link.customThreatList = [];
      this.slugBloom.add(cleanSlug);
      this.slugBloom.add(cleanSlug.replace(/[-_]/g, ''));
      this.linkLookupCache.set(`slug:${cleanSlug}`, { link, expiresAt: Date.now() + this.LINK_CACHE_TTL_MS });
    }

    return link;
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
    const cleanDomain = domain.toLowerCase().split(':')[0].trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    const cached = this.linkLookupCache.get(`domain:${cleanDomain}`);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.link;
    }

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
      subdomainPrefix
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
      return null;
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
      const tags = Array.isArray(link.tags) ? link.tags : [];
      (link as any).blockSpyServices = tags.length === 0 ? true : tags.includes('block_spy');
      (link as any).blockVpn = tags.length === 0 ? true : tags.includes('block_vpn');
      try {
        const raw = await db.$queryRawUnsafe(
          `SELECT "safePageProxyMode", "reviewMode", "safePageHtml", "safePageSourceMode", "safePageLocalPath" FROM "TrafficLink" WHERE "id" = $1`,
          link.id
        );
        if (raw && raw[0]) {
          link.safePageProxyMode = Boolean(raw[0].safePageProxyMode);
          (link as any).reviewMode = Boolean(raw[0].reviewMode);
          (link as any).safePageHtml = raw[0].safePageHtml ?? null;
          (link as any).safePageSourceMode = raw[0].safePageSourceMode || 'url';
          (link as any).safePageLocalPath = raw[0].safePageLocalPath ?? null;
        }
      } catch (e) {}
    }

    if (link) {
      if (!link.threatFeeds) link.threatFeeds = DEFAULT_LINK_THREAT_FEEDS;
      if (!link.customThreatList) link.customThreatList = [];
      this.domainBloom.add(cleanDomain);
      if (subdomainPrefix) {
        this.domainBloom.add(subdomainPrefix);
        this.domainBloom.add(subdomainPrefix.replace(/[-_]/g, ''));
      }
      this.linkLookupCache.set(`domain:${cleanDomain}`, { link, expiresAt: Date.now() + this.LINK_CACHE_TTL_MS });
    }

    return link;
  }

  private static sanitizeLocalSafePath(rawPath?: string | null): string | null {
    if (!rawPath) return null;
    const cleaned = String(rawPath).trim().replace(/\\/g, '/').replace(/\0/g, '').replace(/\.\.+/g, '').replace(/^\/+/, '');
    return cleaned.length > 0 ? cleaned : null;
  }

  private static async persistSafePageExtensions(linkObj: any, data: any) {
    if (data.safePageProxyMode !== undefined) {
      try {
        await db.$executeRawUnsafe(
          `UPDATE "TrafficLink" SET "safePageProxyMode" = $1 WHERE "id" = $2`,
          Boolean(data.safePageProxyMode),
          linkObj.id
        );
        linkObj.safePageProxyMode = Boolean(data.safePageProxyMode);
      } catch (e) {}
    }

    if (data.reviewMode !== undefined) {
      try {
        await db.$executeRawUnsafe(
          `UPDATE "TrafficLink" SET "reviewMode" = $1 WHERE "id" = $2`,
          Boolean(data.reviewMode),
          linkObj.id
        );
        linkObj.reviewMode = Boolean(data.reviewMode);
      } catch (e) {}
    }

    if (data.safePageHtml !== undefined) {
      try {
        const htmlVal = data.safePageHtml && String(data.safePageHtml).trim().length > 0 ? String(data.safePageHtml) : null;
        await db.$executeRawUnsafe(
          `UPDATE "TrafficLink" SET "safePageHtml" = $1 WHERE "id" = $2`,
          htmlVal,
          linkObj.id
        );
        linkObj.safePageHtml = htmlVal;
      } catch (e) {}
    }

    if (data.safePageSourceMode !== undefined) {
      try {
        const validMode = ['url', 'local_file', 'hosted_html'].includes(data.safePageSourceMode) ? data.safePageSourceMode : 'url';
        await db.$executeRawUnsafe(
          `UPDATE "TrafficLink" SET "safePageSourceMode" = $1 WHERE "id" = $2`,
          validMode,
          linkObj.id
        );
        linkObj.safePageSourceMode = validMode;
      } catch (e) {}
    }

    if (data.safePageLocalPath !== undefined) {
      try {
        const pathVal = this.sanitizeLocalSafePath(data.safePageLocalPath);
        await db.$executeRawUnsafe(
          `UPDATE "TrafficLink" SET "safePageLocalPath" = $1 WHERE "id" = $2`,
          pathVal,
          linkObj.id
        );
        linkObj.safePageLocalPath = pathVal;
      } catch (e) {}
    }
  }

  static async createLink(userId: string | undefined, data: any) {
    let effectiveUserId = this.resolveUserId(userId) || data.userId;
    if (!effectiveUserId) {
      const fallbackUser = await db.user.findFirst().catch(() => null);
      if (fallbackUser) {
        effectiveUserId = fallbackUser.id;
      } else {
        throw new Error('User context is required to create a traffic link');
      }
    }

    const linkName = data.name || data.title || 'Untitled Link';
    const rawSlug = data.slug || linkName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.random().toString(36).substring(2, 7);
    const cleanedSlug = rawSlug.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    const finalFallbackUrl = data.fallbackUrl || data.destinationUrl || data.targetUrl || ((data.safePageHtml || data.safePageSourceMode === 'local_file') ? 'https://safe-page.internal' : '');
    if (!finalFallbackUrl) {
      throw new Error('A destination or fallback URL is required to create a traffic link');
    }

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

    const link = await db.trafficLink.create({
      data: {
        userId: effectiveUserId,
        name: linkName,
        slug: cleanedSlug,
        description: data.description,
        fallbackUrl: finalFallbackUrl,
        customDomain: resolvedCustomDomain,
        tags: data.tags || [],
        warmupUntil: data.warmupUntil ? new Date(data.warmupUntil) : undefined,
        rampUpEnabled: data.rampUpEnabled !== undefined ? Boolean(data.rampUpEnabled) : false,
        rampUpDurationHours: data.rampUpDurationHours !== undefined ? Number(data.rampUpDurationHours) : 12,
        shieldMode: data.shieldMode || 'server',
        datacenterBlocked: data.datacenterBlocked ?? true,
        threatFeeds: data.threatFeeds !== undefined ? data.threatFeeds : DEFAULT_LINK_THREAT_FEEDS,
        customThreatList: data.customThreatList !== undefined ? data.customThreatList : []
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
    this.invalidateLinkCache();

    if (data.cloakedUrl || data.safePageUrl) {
      try {
        const rule = await db.trafficRule.create({
          data: {
            linkId: link.id,
            userId: effectiveUserId,
            name: 'Default Cloak Rule',
            priority: 0,
            isActive: true,
            destinationUrl: data.cloakedUrl || data.safePageUrl,
            actionType: 'redirect_302',
            conditions: [],
            weight: 100,
          }
        });
        if (rule) {
          link.rules = [rule];
        }
      } catch (e) {}
    }

    await this.persistSafePageExtensions(link, data);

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
      effectiveUserId = this.resolveUserId(undefined);
    } else {
      effectiveUserId = this.resolveUserId(userIdOrLinkId);
      linkId = linkIdOrData as string;
      data = maybeData as UpdateTrafficLinkDTO;
    }

    const where: any = { id: linkId };
    if (effectiveUserId) {
      where.userId = effectiveUserId;
    }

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
    if (data.fallbackUrl !== undefined) updateData.fallbackUrl = data.fallbackUrl;
    if (data.customDomain !== undefined) updateData.customDomain = data.customDomain;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.isActive !== undefined) {
      if (data.isActive === true) {
        const existingLink = await db.trafficLink.findUnique({ where: { id: linkId }, select: { userId: true } });
        const targetUserId = existingLink?.userId || effectiveUserId;
        if (targetUserId) {
          const billingStatus = await TrafficDirectorBillingService.getSubscriptionStatus(targetUserId);
          if (!billingStatus?.subscription?.isSubscriptionActive || !billingStatus?.subscription?.cloakingEnabled) {
            throw new Error('Active subscription or 7-day free trial required to activate Smart Link cloaking.');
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
    if (data.threatFeeds !== undefined) updateData.threatFeeds = data.threatFeeds;
    if (data.customThreatList !== undefined) updateData.customThreatList = data.customThreatList;

    const updated = await db.trafficLink.update({
      where: { id: linkId },
      data: updateData,
      include: {
        rules: {
          orderBy: { priority: 'asc' }
        }
      }
    });

    await this.persistSafePageExtensions(updated, data);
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
    this.invalidateLinkCache();

    return { link: updated };
  }

  static async deleteLink(userId: string | undefined, linkId: string) {
    const effectiveUserId = this.resolveUserId(userId);
    const where: any = { id: linkId };
    if (effectiveUserId) {
      where.userId = effectiveUserId;
    }

    const existing = await db.trafficLink.findFirst({ where });

    if (!existing) {
      throw new Error('Traffic link not found or unauthorized');
    }

    await db.trafficLink.delete({
      where: { id: linkId }
    });
    this.invalidateLinkCache();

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
