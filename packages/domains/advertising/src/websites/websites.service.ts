import crypto from 'crypto';
import { prisma, requestContext } from '@workspace/db';
import { buildDefaultWebsiteConfig } from './default-config';
import { FormCapiService } from '../forms/form-capi.service';
import { SubmissionMeta } from '../forms/forms.service';

export { buildDefaultWebsiteConfig } from './default-config';

function sanitizeWebsiteForClient(site: any, publicMode = false) {
  if (!site || typeof site !== 'object') return site;
  const out = { ...site };
  if (out.config && typeof out.config === 'object') {
    const clean = FormCapiService.sanitizeSettingsForClient(out.config);
    if (publicMode && clean?.metaCapi) {
      clean.metaCapi = {
        enabled: Boolean(clean.metaCapi.enabled),
        pixelId: clean.metaCapi.pixelId || '',
        eventName: clean.metaCapi.eventName || 'Lead',
        currency: clean.metaCapi.currency || 'INR',
      };
    }
    out.config = clean;
  }
  return out;
}

const db = prisma as any;

/**
 * Typed service error. `statusCode` is what the controller returns; `code` is stable for the frontend.
 */
export class WebsiteServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;
  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.name = 'WebsiteServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const notFound = () => new WebsiteServiceError('WEBSITE_NOT_FOUND', 'Website not found', 404);

function resolveUser(userId: string | undefined | null): string {
  const effective = userId || requestContext.getStore()?.userId;
  if (!effective || typeof effective !== 'string') {
    throw new WebsiteServiceError('USER_REQUIRED', 'Authentication is required for websites', 401);
  }
  return effective;
}

/**
 * User-scoped Website Builder service.
 * Every authenticated operation scopes strictly by `userId`.
 */
export class WebsitesService {
  static async getWebsites(userId: string) {
    const uId = resolveUser(userId);
    const websites = await db.website.findMany({
      where: { userId: uId },
      orderBy: { createdAt: 'desc' }
    });

    return { websites: websites.map((w: any) => sanitizeWebsiteForClient(w)), company: null };
  }

  static async checkAvailability(slug?: string, customDomain?: string) {
    if (slug) {
      const cleanSlug = slug.trim().toLowerCase();
      const [existingReg, existingSite] = await Promise.all([
        db.domainRegistry.findFirst({ where: { domain: cleanSlug } }),
        db.website.findFirst({ where: { slug: cleanSlug } })
      ]);
      if (existingReg || existingSite) {
        return { available: false, reason: 'This subdomain is already in use by a website or traffic link.' };
      }
    }

    if (customDomain) {
      const cleanDomain = customDomain.trim().toLowerCase();
      const [existingReg, existingSite] = await Promise.all([
        db.domainRegistry.findFirst({ where: { domain: cleanDomain } }),
        db.website.findFirst({ where: { customDomain: cleanDomain } })
      ]);
      if (existingReg || existingSite) {
        return { available: false, reason: 'This custom domain is already taken.' };
      }
    }

    return { available: true };
  }

  static async createWebsite(userId: string, data: any) {
    const uId = resolveUser(userId);
    const { name, slug, template, config, customDomain } = data || {};

    if (!name || typeof name !== 'string' || !slug || typeof slug !== 'string') {
      throw new WebsiteServiceError('INVALID_INPUT', 'Website name and slug are required.', 400);
    }

    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '');
    if (!cleanSlug) {
      throw new WebsiteServiceError('INVALID_INPUT', 'A valid subdomain slug is required.', 400);
    }

    const existing = await db.domainRegistry.findFirst({ where: { domain: cleanSlug } });
    const existingSite = await db.website.findFirst({ where: { slug: cleanSlug } });
    if (existing || existingSite) {
      throw new WebsiteServiceError('DOMAIN_TAKEN', 'This subdomain is already in use by another website.', 409);
    }

    const cleanCustomDomain = typeof customDomain === 'string' && customDomain.trim() ? customDomain.trim().toLowerCase() : null;
    if (cleanCustomDomain) {
      const existingDomain = await db.domainRegistry.findFirst({ where: { domain: cleanCustomDomain } });
      if (existingDomain) {
        throw new WebsiteServiceError('DOMAIN_TAKEN', 'This custom domain is already taken.', 409);
      }
    }

    const website = await db.website.create({
      data: {
        userId: uId,
        name: name.trim(),
        slug: cleanSlug,
        customDomain: cleanCustomDomain,
        template: template || 'default',
        config: FormCapiService.prepareSettingsForStorage(config || buildDefaultWebsiteConfig(name)),
        owner: uId,
        status: 'active'
      }
    });

    await db.domainRegistry.create({
      data: {
        domain: cleanSlug,
        type: 'ADVERTISING_WEBSITE',
        targetId: website.id,
        userId: uId
      }
    }).catch(() => {});

    if (cleanCustomDomain) {
      await db.domainRegistry.create({
        data: {
          domain: cleanCustomDomain,
          type: 'ADVERTISING_WEBSITE',
          targetId: website.id,
          userId: uId
        }
      }).catch(() => {});
    }

    return sanitizeWebsiteForClient(website);
  }

  /** Loads a website owned by the user, or throws WEBSITE_NOT_FOUND (404). */
  static async findOwnedWebsite(userId: string, id: string) {
    const uId = resolveUser(userId);
    if (!id || typeof id !== 'string') throw notFound();
    const website = await db.website.findFirst({ where: { id, userId: uId } });
    if (!website) throw notFound();
    return website;
  }

  static async getWebsite(userId: string, id: string) {
    const website = await WebsitesService.findOwnedWebsite(userId, id);
    return sanitizeWebsiteForClient(website);
  }

  static async updateWebsite(userId: string, id: string, data: any) {
    const { name, slug, template, config, publishedConfig, isPublished, status, customDomain } = data || {};

    const currentWebsite = await WebsitesService.findOwnedWebsite(userId, id);
    const uId = currentWebsite.userId as string;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (template !== undefined) updateData.template = template;
    if (config !== undefined) {
      updateData.config = FormCapiService.prepareSettingsForStorage(config, currentWebsite.config);
    }
    if (publishedConfig !== undefined) {
      updateData.publishedConfig = FormCapiService.prepareSettingsForStorage(
        publishedConfig,
        currentWebsite.publishedConfig || currentWebsite.config
      );
    }
    if (isPublished !== undefined) updateData.isPublished = isPublished;
    if (status !== undefined) updateData.status = status;

    const cleanSlug = typeof slug === 'string' && slug.trim().length > 0 ? slug.trim().toLowerCase() : '';
    const slugChanged = Boolean(cleanSlug) && cleanSlug !== currentWebsite.slug;
    if (slugChanged) {
      const existing = await db.domainRegistry.findFirst({ where: { domain: cleanSlug } });
      if (existing && (existing.type !== 'ADVERTISING_WEBSITE' || existing.targetId !== id)) {
        throw new WebsiteServiceError('DOMAIN_TAKEN', 'This subdomain is already in use by another website.', 409);
      }
      updateData.slug = cleanSlug;
    }

    if (customDomain !== undefined) {
      const cleanCustom = typeof customDomain === 'string' && customDomain.trim() ? customDomain.trim().toLowerCase() : null;
      if (cleanCustom) {
        const existing = await db.domainRegistry.findFirst({ where: { domain: cleanCustom } });
        if (existing && (existing.type !== 'ADVERTISING_WEBSITE' || existing.targetId !== id)) {
          throw new WebsiteServiceError('DOMAIN_TAKEN', 'Custom domain already taken', 409);
        }
      }
      updateData.customDomain = cleanCustom;
    }

    const { count } = await db.website.updateMany({
      where: { id, userId: uId },
      data: updateData
    });
    if (!count) throw notFound();
    const website = await db.website.findFirst({ where: { id, userId: uId } });

    if (slugChanged) {
      await db.domainRegistry.deleteMany({
        where: { domain: currentWebsite.slug, type: 'ADVERTISING_WEBSITE', targetId: id }
      });
      const alreadyRegistered = await db.domainRegistry.findFirst({ where: { domain: cleanSlug } });
      if (!alreadyRegistered) {
        await db.domainRegistry.create({
          data: { domain: cleanSlug, type: 'ADVERTISING_WEBSITE', targetId: id, userId: uId }
        }).catch(() => {});
      }
    }

    if (customDomain !== undefined) {
      const cleanCustom = updateData.customDomain;
      if (currentWebsite.customDomain && currentWebsite.customDomain !== cleanCustom) {
        await db.domainRegistry.deleteMany({
          where: { domain: currentWebsite.customDomain, type: 'ADVERTISING_WEBSITE', targetId: id }
        });
      }
      if (cleanCustom && cleanCustom !== currentWebsite.customDomain) {
        await db.domainRegistry.create({
          data: {
            domain: cleanCustom,
            type: 'ADVERTISING_WEBSITE',
            targetId: id,
            userId: uId
          }
        }).catch(() => {});
      }
    }

    return sanitizeWebsiteForClient(website);
  }

  static async deleteWebsite(userId: string, id: string) {
    const currentWebsite = await WebsitesService.findOwnedWebsite(userId, id);

    const { count } = await db.website.deleteMany({ where: { id, userId: currentWebsite.userId } });
    if (!count) throw notFound();

    await db.domainRegistry.deleteMany({
      where: { type: 'ADVERTISING_WEBSITE', targetId: id }
    });

    return true;
  }

  static async getWebsitePixels(userId: string, websiteId: string) {
    await WebsitesService.findOwnedWebsite(userId, websiteId);
    return db.pixel.findMany({ where: { websiteId } });
  }

  static async createWebsitePixel(userId: string, websiteId: string, data: any) {
    const website = await WebsitesService.findOwnedWebsite(userId, websiteId);
    const { provider, pixelId, status } = data || {};
    if (!provider || typeof provider !== 'string' || !pixelId || typeof pixelId !== 'string') {
      throw new WebsiteServiceError('INVALID_INPUT', 'provider and pixelId are required.', 400);
    }

    return db.pixel.create({
      data: {
        provider,
        pixelId,
        ...(typeof status === 'string' ? { status } : {}),
        websiteId,
        userId: website.userId
      }
    });
  }

  static async getWebsiteStats(userId: string, websiteId: string) {
    const website = await WebsitesService.findOwnedWebsite(userId, websiteId);
    return {
      views: (website.stats as any)?.views || 0,
      leads: (website.stats as any)?.leads || 0,
    };
  }

  // --- Public Endpoints ---

  static async publicGetWebsite(domain: string) {
    if (!domain) throw new Error('Domain is required');

    const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':')[0];
    const rootDomain = (process.env.ROOT_DOMAIN || process.env.DEFAULT_EDGE_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim().toLowerCase();
    const isSubdomain = (rootDomain && cleanDomain.endsWith(`.${rootDomain}`)) || cleanDomain.includes('localhost');
    const subdomainSlug = isSubdomain ? cleanDomain.split('.')[0] : (!cleanDomain.includes('.') ? cleanDomain : null);

    let website = await db.website.findFirst({
      where: {
        OR: [
          { customDomain: cleanDomain },
          { slug: cleanDomain },
          ...(subdomainSlug ? [{ slug: subdomainSlug }] : [])
        ],
        status: 'active'
      }
    });

    if (!website && cleanDomain.startsWith('www.')) {
      const baseDomain = cleanDomain.slice(4);
      website = await db.website.findFirst({
        where: { customDomain: baseDomain, status: 'active' }
      });
    }

    if (!website) {
      // Fallback: DomainRegistry lookup
      const reg = await db.domainRegistry.findFirst({
        where: {
          domain: { in: [cleanDomain, ...(subdomainSlug ? [subdomainSlug] : [])] },
          type: 'ADVERTISING_WEBSITE'
        }
      });
      if (reg?.targetId) {
        website = await db.website.findFirst({
          where: { id: reg.targetId, status: 'active' }
        });
      }
    }

    if (!website) {
      throw new Error('Website not found');
    }

    // Fire and forget view count update
    Promise.resolve().then(async () => {
      try {
        const stats: any = website.stats || { views: 0 };
        stats.views = (stats.views || 0) + 1;

        const today = new Date().toISOString().slice(0, 10);
        stats.viewsByDate = stats.viewsByDate || {};
        stats.viewsByDate[today] = (stats.viewsByDate[today] || 0) + 1;

        await db.website.update({ where: { id: website.id }, data: { stats } });
      } catch (_) {}
    });

    const pixels = await db.pixel.findMany({
      where: { websiteId: website.id, status: 'active' }
    });

    if (website.isPublished && website.publishedConfig) {
      website.config = website.publishedConfig;
    }

    return { website: sanitizeWebsiteForClient(website, true), pixels };
  }

  static async submitWebsiteLead(
    domain: string,
    payload: { name?: string; email?: string; phone?: string; message?: string; [key: string]: any },
    meta?: SubmissionMeta
  ) {
    const rawSiteResult = await (async () => {
      const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':')[0];
      const rootDomain = (process.env.ROOT_DOMAIN || process.env.DEFAULT_EDGE_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim().toLowerCase();
      const isSubdomain = (rootDomain && cleanDomain.endsWith(`.${rootDomain}`)) || cleanDomain.includes('localhost');
      const subdomainSlug = isSubdomain ? cleanDomain.split('.')[0] : (!cleanDomain.includes('.') ? cleanDomain : null);
      let site = await db.website.findFirst({
        where: {
          OR: [{ customDomain: cleanDomain }, { slug: cleanDomain }, ...(subdomainSlug ? [{ slug: subdomainSlug }] : [])],
          status: 'active',
        },
      });
      if (!site) {
        return WebsitesService.publicGetWebsite(domain);
      }
      const sitePixels = await db.pixel.findMany({ where: { websiteId: site.id, status: 'active' } });
      if (site.isPublished && site.publishedConfig) site.config = site.publishedConfig;
      return { website: site, pixels: sitePixels };
    })();
    const { website, pixels } = rawSiteResult;

    // ─── Input validation (public, unauthenticated endpoint) ───────────────
    const clip = (v: any, max: number): string | null => {
      if (v === undefined || v === null) return null;
      const s = String(v).trim();
      if (!s) return null;
      return s.slice(0, max);
    };

    const name = clip(payload.name, 200);
    const email = clip(payload.email, 320);
    const phone = clip(payload.phone, 40);
    const message = clip(payload.message, 5000);

    // Require at least one meaningful field so empty/bot posts don't create leads.
    if (!name && !email && !phone && !message) {
      throw new Error('Lead submission requires at least a name, email, phone, or message');
    }

    if (email) {
      const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailPattern.test(email)) {
        throw new Error('Please enter a valid email address');
      }
    }

    if (phone) {
      const digitsOnly = phone.replace(/\D/g, '');
      if (digitsOnly.length < 7 || digitsOnly.length > 15) {
        throw new Error('Please enter a valid phone number');
      }
    }

    // Bound the raw payload so a crafted body can't store an unbounded blob.
    const MAX_DATA_KEYS = 50;
    const MAX_DATA_VALUE_LEN = 5000;
    const safeData: Record<string, any> = {};
    if (payload && typeof payload === 'object') {
      for (const key of Object.keys(payload).slice(0, MAX_DATA_KEYS)) {
        const val = (payload as any)[key];
        safeData[key.slice(0, 100)] =
          typeof val === 'string' ? val.slice(0, MAX_DATA_VALUE_LEN) : val;
      }
    }

    const submission = await db.websiteFormSubmission.create({
      data: {
        websiteId: website.id,
        userId: website.userId,
        name,
        email,
        phone,
        message,
        data: safeData,
        status: 'new',
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || null
      }
    });

    // Update lead counter asynchronously + dispatch Meta CAPI if configured
    const eventId =
      (meta?.eventId && meta.eventId.trim()) ||
      (typeof payload.eventId === 'string' && payload.eventId.trim()) ||
      crypto.randomUUID();
    const siteConfig = (website.config || {}) as Record<string, any>;
    const siteCapi = { ...(siteConfig.metaCapi || {}) };
    const activeFbPixel = (pixels || []).find((p: any) => String(p.provider || '').toLowerCase() === 'facebook' && p.pixelId);
    const resolvedPixelId = (siteCapi.pixelId || activeFbPixel?.pixelId || process.env.META_PIXEL_ID || '').trim();
    const shouldDispatchCapi = Boolean(
      (siteCapi.enabled || activeFbPixel) &&
        resolvedPixelId &&
        (siteCapi.accessTokenEnc || process.env.META_CAPI_ACCESS_TOKEN)
    );
    const effectiveEventName = (siteCapi.eventName || 'Lead').trim() || 'Lead';
    const currency = (meta?.currency || payload.currency || siteCapi.currency || 'INR').toString().trim().toUpperCase().slice(0, 3);
    const numericVal =
      meta?.value !== undefined
        ? Number(meta.value)
        : payload.amount !== undefined || payload.value !== undefined || payload.budget !== undefined
        ? Number(String(payload.amount ?? payload.value ?? payload.budget).replace(/[^0-9.-]/g, ''))
        : siteCapi.defaultValue;
    const resolvedValue = Number.isFinite(numericVal) ? numericVal : undefined;
    const orderId = (meta?.orderId || payload.order_id || payload.orderId || undefined) as string | undefined;

    Promise.resolve().then(async () => {
      try {
        const stats: any = website.stats || { views: 0, leads: 0 };
        stats.leads = (stats.leads || 0) + 1;
        await db.website.update({ where: { id: website.id }, data: { stats } });
      } catch (_) {}
    });

    if (shouldDispatchCapi) {
      const fbclid = meta?.fbclid || (typeof payload.fbclid === 'string' ? payload.fbclid : undefined);
      const resolvedFbc = meta?.fbc || FormCapiService.synthesizeFbc(fbclid);
      setImmediate(() => {
        FormCapiService.dispatchSubmissionEvent({
          formId: website.id,
          submissionId: submission.id,
          persistTelemetryTable: null,
          formName: website.name,
          metaCapi: {
            ...siteCapi,
            enabled: true,
            pixelId: resolvedPixelId,
            eventName: effectiveEventName,
            currency,
          },
          fallbackEventName: effectiveEventName,
          eventId,
          eventTimeUnix: Math.floor(Date.now() / 1000),
          eventSourceUrl: meta?.eventSourceUrl || meta?.referrer || undefined,
          ipAddress: meta?.ipAddress,
          userAgent: meta?.userAgent,
          fbp: meta?.fbp,
          fbc: resolvedFbc,
          fbclid,
          userData: {
            email: email || undefined,
            phone: phone || undefined,
            firstName: payload.first_name || payload.firstName,
            lastName: payload.last_name || payload.lastName,
            fullName: name || undefined,
            city: payload.city,
            state: payload.state,
            postalCode: payload.postal_code || payload.zip || payload.pincode,
            country: payload.country || siteCapi.defaultCountry,
            externalId: submission.id,
          },
          customData: {
            currency,
            value: resolvedValue,
            contentName: website.name,
            orderId,
          },
        }).catch(() => {});
      });
    }

    return {
      submission,
      eventId,
      pixelEventName: effectiveEventName,
      customData: {
        currency,
        value: resolvedValue,
        orderId,
        contentName: website.name,
      },
    };
  }
}
