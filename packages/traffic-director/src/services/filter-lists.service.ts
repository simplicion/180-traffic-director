import { prisma as db, requestContext } from '@workspace/db';
import ipaddr from 'ipaddr.js';
import { parseAndNormalizeIp } from '../utils/ip-address';

export interface CreateFilterListDTO {
  name: string;
  label?: string;
  listType: 'BLACKLIST' | 'ALLOWLIST';
  ips?: string[];
  isps?: string[];
  asns?: string[];
  userAgents?: string[];
  countries?: string[];
  referrers?: string[];
  isActive?: boolean;
}

export interface UpdateFilterListDTO extends Partial<CreateFilterListDTO> {}

function cleanStringArray(input: unknown, uppercase = false): string[] {
  const arr = Array.isArray(input)
    ? input.map((v) => String(v ?? ''))
    : typeof input === 'string'
      ? input.split(/[\r\n,]+/)
      : [];

  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of arr) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const normalized = uppercase ? trimmed.toUpperCase() : trimmed;
    if (!seen.has(normalized)) {
      seen.add(normalized);
      out.push(normalized);
    }
  }
  return out;
}

export class FilterListsService {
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

  static validateIpsAndCidrs(ips: string[]): { validIps: string[]; invalidEntries: string[] } {
    const validIps: string[] = [];
    const invalidEntries: string[] = [];
    for (const entry of ips) {
      if (entry.includes('/')) {
        try {
          ipaddr.parseCIDR(entry);
          validIps.push(entry);
        } catch {
          invalidEntries.push(entry);
        }
      } else {
        const parsed = parseAndNormalizeIp(entry);
        if (parsed.valid) {
          validIps.push(parsed.ip);
        } else {
          invalidEntries.push(entry);
        }
      }
    }
    return { validIps, invalidEntries };
  }

  static async listFilterLists(userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    return (db as any).trafficFilterList.findMany({
      where: { userId: effectiveUserId },
      include: {
        _count: {
          select: { links: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async getFilterListById(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const list = await (db as any).trafficFilterList.findFirst({
      where: { id, userId: effectiveUserId },
      include: {
        links: {
          include: {
            link: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    if (!list) {
      throw new Error('Filter list not found');
    }
    return list;
  }

  static async createFilterList(data: CreateFilterListDTO, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const name = String(data.name || '').trim();
    if (!name) throw new Error('Filter list name is required');

    const listType = String(data.listType || 'BLACKLIST').toUpperCase() === 'ALLOWLIST'
      ? 'ALLOWLIST'
      : 'BLACKLIST';

    const rawIps = cleanStringArray(data.ips);
    const { validIps, invalidEntries } = this.validateIpsAndCidrs(rawIps);
    if (invalidEntries.length > 0) {
      throw new Error(`Invalid IP or CIDR entries: ${invalidEntries.slice(0, 5).join(', ')}`);
    }

    return (db as any).trafficFilterList.create({
      data: {
        userId: effectiveUserId,
        name,
        label: data.label ? String(data.label).trim().slice(0, 60) : null,
        listType,
        ips: validIps,
        isps: cleanStringArray(data.isps),
        asns: cleanStringArray(data.asns, true).map((a) => a.replace(/^AS/i, '')),
        userAgents: cleanStringArray(data.userAgents),
        countries: cleanStringArray(data.countries, true),
        referrers: cleanStringArray(data.referrers).map((r) => r.toLowerCase()),
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      },
    });
  }

  static async updateFilterList(id: string, data: UpdateFilterListDTO, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const existing = await (db as any).trafficFilterList.findFirst({
      where: { id, userId: effectiveUserId },
    });
    if (!existing) throw new Error('Filter list not found');

    const updateData: Record<string, any> = {};
    if (data.name !== undefined) {
      const cleanName = String(data.name).trim();
      if (!cleanName) throw new Error('Filter list name cannot be empty');
      updateData.name = cleanName;
    }
    if (data.label !== undefined) {
      updateData.label = data.label ? String(data.label).trim().slice(0, 60) : null;
    }
    if (data.listType !== undefined) {
      updateData.listType = String(data.listType).toUpperCase() === 'ALLOWLIST' ? 'ALLOWLIST' : 'BLACKLIST';
    }
    if (data.ips !== undefined) {
      const { validIps, invalidEntries } = this.validateIpsAndCidrs(cleanStringArray(data.ips));
      if (invalidEntries.length > 0) {
        throw new Error(`Invalid IP or CIDR entries: ${invalidEntries.slice(0, 5).join(', ')}`);
      }
      updateData.ips = validIps;
    }
    if (data.isps !== undefined) updateData.isps = cleanStringArray(data.isps);
    if (data.asns !== undefined) {
      updateData.asns = cleanStringArray(data.asns, true).map((a) => a.replace(/^AS/i, ''));
    }
    if (data.userAgents !== undefined) updateData.userAgents = cleanStringArray(data.userAgents);
    if (data.countries !== undefined) updateData.countries = cleanStringArray(data.countries, true);
    if (data.referrers !== undefined) {
      updateData.referrers = cleanStringArray(data.referrers).map((r) => r.toLowerCase());
    }
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

    return (db as any).trafficFilterList.update({
      where: { id },
      data: updateData,
    });
  }

  static async deleteFilterList(id: string, userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const existing = await (db as any).trafficFilterList.findFirst({
      where: { id, userId: effectiveUserId },
    });
    if (!existing) throw new Error('Filter list not found');

    await (db as any).trafficFilterList.delete({ where: { id } });
    return true;
  }

  static async attachFilterListsToLink(linkId: string, filterListIds: string[], userId?: string) {
    const effectiveUserId = this.requireUserId(userId);
    const link = await db.trafficLink.findFirst({
      where: { id: linkId, userId: effectiveUserId },
      select: { id: true, slug: true, customDomain: true },
    });
    if (!link) throw new Error('Traffic link not found');

    const uniqueIds = Array.from(new Set(filterListIds.map((id) => String(id).trim()).filter(Boolean)));
    if (uniqueIds.length > 0) {
      const ownedLists = await (db as any).trafficFilterList.findMany({
        where: { id: { in: uniqueIds }, userId: effectiveUserId },
        select: { id: true },
      });
      if (ownedLists.length !== uniqueIds.length) {
        throw new Error('Unauthorized: One or more filter lists do not belong to this workspace');
      }
    }

    await (db as any).trafficLinkFilterList.deleteMany({ where: { linkId } });
    if (uniqueIds.length > 0) {
      await (db as any).trafficLinkFilterList.createMany({
        data: uniqueIds.map((filterListId, idx) => ({
          linkId,
          filterListId,
          priority: idx,
        })),
      });
    }

    return { link, attachedCount: uniqueIds.length };
  }
}
