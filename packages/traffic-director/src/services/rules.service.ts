import { prisma, requestContext } from '@workspace/db';
import { CreateTrafficRuleDTO, UpdateTrafficRuleDTO } from '../types';
import { TrafficLinksService } from './links.service';
import { validateHttpDestinationUrl } from '../utils/url-validator';

const db = prisma as any;

export class TrafficRulesService {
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

  private static sanitizeLocalTargetPath(rawPath?: string | null): string | null {
    if (!rawPath) return null;
    const cleaned = String(rawPath).trim().replace(/\\/g, '/').replace(/\0/g, '').replace(/\.\.+/g, '').replace(/^\/+/, '');
    return cleaned.length > 0 ? cleaned : null;
  }

  private static async assertSplitGroupBudget(
    linkId: string,
    splitGroup: string | null | undefined,
    nextWeight: number,
    isActive: boolean,
    excludeRuleId?: string
  ): Promise<void> {
    const cleanGroup = typeof splitGroup === 'string' ? splitGroup.trim() : '';
    if (!cleanGroup || !isActive) return;
    if (!Number.isFinite(nextWeight) || nextWeight < 0 || nextWeight > 100) {
      throw new Error('Rule traffic split weight must be between 0% and 100%.');
    }

    const siblings = await db.trafficRule.findMany({
      where: {
        linkId,
        splitGroup: cleanGroup,
        isActive: true,
        ...(excludeRuleId ? { NOT: { id: excludeRuleId } } : {}),
      },
      select: { id: true, weight: true },
    });

    const siblingSum = (siblings || []).reduce((acc: number, s: any) => acc + Math.max(0, Number(s?.weight ?? 0)), 0);
    const total = siblingSum + nextWeight;
    if (total > 100) {
      throw new Error(
        `Traffic split group "${cleanGroup}" exceeds 100% allocation (${siblingSum}% + ${nextWeight}% = ${total}%). Total across split rules cannot exceed 100%.`
      );
    }
  }

  static async getRulesByLinkId(userId: string | undefined, linkId: string) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { id: linkId, userId: effectiveUserId };

    const link = await db.trafficLink.findFirst({ where });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    const rules = await db.trafficRule.findMany({
      where: { linkId },
      orderBy: { priority: 'asc' },
      take: 100
    });

    return { rules };
  }

  static async createRule(userId: string | undefined, data: CreateTrafficRuleDTO) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { id: data.linkId, userId: effectiveUserId };

    const link = await db.trafficLink.findFirst({
      where,
      include: {
        rules: {
          select: { priority: true },
          orderBy: { priority: 'desc' },
          take: 1
        }
      }
    });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    // Determine default priority if not provided
    const nextPriority = data.priority !== undefined 
      ? data.priority 
      : (link.rules[0]?.priority !== undefined ? link.rules[0].priority + 1 : 0);

    const targetSourceMode = ['url', 'local_file', 'hosted_html'].includes(String(data.targetSourceMode || 'url'))
      ? String(data.targetSourceMode)
      : 'url';
    const rawDest = data.destinationUrl || (targetSourceMode !== 'url' ? 'https://target-page.internal' : '');
    const validatedDest = validateHttpDestinationUrl(rawDest);
    if (!validatedDest.valid || !validatedDest.normalized) {
      throw new Error(validatedDest.error || 'Invalid rule destination URL');
    }

    const weightVal = data.weight !== undefined ? Number(data.weight) : 100;
    const activeVal = data.isActive !== undefined ? Boolean(data.isActive) : true;
    const splitGroupVal = data.splitGroup ? String(data.splitGroup).trim().slice(0, 60) : null;
    await this.assertSplitGroupBudget(data.linkId, splitGroupVal, weightVal, activeVal);

    const createPayload = {
      data: {
        linkId: data.linkId,
        userId: effectiveUserId || link.userId,
        name: data.name,
        priority: nextPriority,
        destinationUrl: validatedDest.normalized,
        actionType: data.actionType || 'redirect_302',
        targetSourceMode,
        targetLocalPath: data.targetLocalPath !== undefined ? this.sanitizeLocalTargetPath(data.targetLocalPath) : null,
        targetHtml: data.targetHtml !== undefined && String(data.targetHtml).trim() ? String(data.targetHtml) : null,
        splitGroup: splitGroupVal,
        conditions: JSON.stringify(data.conditions || []),
        weight: weightVal,
        isActive: activeVal
      }
    };

    let rule;
    try {
      rule = await db.trafficRule.create(createPayload);
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isLegacyNullConstraint =
        err?.code === 'P2011' ||
        /null constraint violation/i.test(msg) && /(ruleType|matchMode|companyId)/i.test(msg);

      if (!isLegacyNullConstraint) {
        throw err;
      }

      // Self-heal legacy NOT NULL columns (e.g., ruleType / matchMode) in existing databases and retry once
      await db.$executeRawUnsafe(`
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='TrafficRule' AND column_name='ruleType') THEN
            ALTER TABLE public."TrafficRule" ALTER COLUMN "ruleType" SET DEFAULT 'custom';
            ALTER TABLE public."TrafficRule" ALTER COLUMN "ruleType" DROP NOT NULL;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='TrafficRule' AND column_name='matchMode') THEN
            ALTER TABLE public."TrafficRule" ALTER COLUMN "matchMode" SET DEFAULT 'match';
            ALTER TABLE public."TrafficRule" ALTER COLUMN "matchMode" DROP NOT NULL;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='TrafficRule' AND column_name='companyId') THEN
            ALTER TABLE public."TrafficRule" ALTER COLUMN "companyId" DROP NOT NULL;
          END IF;
        END $$;
      `);

      rule = await db.trafficRule.create(createPayload);
    }

    TrafficLinksService.invalidateLinkCache(link.slug, link.customDomain || undefined);
    return { rule };
  }

  static async updateRule(userId: string | undefined, ruleId: string, data: UpdateTrafficRuleDTO) {
    const effectiveUserId = this.requireUserId(userId);
    const rule = await db.trafficRule.findUnique({
      where: { id: ruleId },
      include: { link: true }
    });

    if (!rule || rule.link.userId !== effectiveUserId) {
      throw new Error('Traffic rule not found or unauthorized');
    }

    let validatedDestUrl: string | undefined;
    const nextSourceMode = data.targetSourceMode !== undefined
      ? (['url', 'local_file', 'hosted_html'].includes(String(data.targetSourceMode)) ? String(data.targetSourceMode) : 'url')
      : (rule.targetSourceMode || 'url');

    if (data.destinationUrl !== undefined || (data.targetSourceMode !== undefined && nextSourceMode !== 'url')) {
      const candidate = data.destinationUrl || rule.destinationUrl || 'https://target-page.internal';
      const validatedDest = validateHttpDestinationUrl(candidate);
      if (!validatedDest.valid || !validatedDest.normalized) {
        throw new Error(validatedDest.error || 'Invalid rule destination URL');
      }
      validatedDestUrl = validatedDest.normalized;
    }

    const nextSplitGroup = data.splitGroup !== undefined
      ? (data.splitGroup ? String(data.splitGroup).trim().slice(0, 60) : null)
      : rule.splitGroup;
    const nextWeight = data.weight !== undefined ? Number(data.weight) : Number(rule.weight ?? 100);
    const nextActive = data.isActive !== undefined ? Boolean(data.isActive) : Boolean(rule.isActive);
    await this.assertSplitGroupBudget(rule.linkId, nextSplitGroup, nextWeight, nextActive, ruleId);

    const updated = await db.trafficRule.update({
      where: { id: ruleId },
      data: {
        name: data.name !== undefined ? data.name : undefined,
        priority: data.priority !== undefined ? data.priority : undefined,
        destinationUrl: validatedDestUrl,
        actionType: data.actionType !== undefined ? data.actionType : undefined,
        targetSourceMode: data.targetSourceMode !== undefined ? nextSourceMode : undefined,
        targetLocalPath: data.targetLocalPath !== undefined ? this.sanitizeLocalTargetPath(data.targetLocalPath) : undefined,
        targetHtml: data.targetHtml !== undefined
          ? (data.targetHtml && String(data.targetHtml).trim() ? String(data.targetHtml) : null)
          : undefined,
        splitGroup: data.splitGroup !== undefined ? nextSplitGroup : undefined,
        conditions: data.conditions !== undefined ? JSON.stringify(data.conditions) : undefined,
        weight: data.weight !== undefined ? nextWeight : undefined,
        isActive: data.isActive !== undefined ? nextActive : undefined
      }
    });

    TrafficLinksService.invalidateLinkCache(rule.link?.slug, rule.link?.customDomain || undefined);
    return { rule: updated };
  }

  static async deleteRule(userId: string | undefined, ruleId: string) {
    const effectiveUserId = this.requireUserId(userId);
    const rule = await db.trafficRule.findUnique({
      where: { id: ruleId },
      include: { link: true }
    });

    if (!rule || rule.link.userId !== effectiveUserId) {
      throw new Error('Traffic rule not found or unauthorized');
    }

    await db.trafficRule.delete({
      where: { id: ruleId }
    });

    TrafficLinksService.invalidateLinkCache(rule.link?.slug, rule.link?.customDomain || undefined);
    return { success: true };
  }

  static async reorderRules(userId: string | undefined, linkId: string, orderedRuleIds: string[]) {
    const effectiveUserId = this.requireUserId(userId);
    const where: any = { id: linkId, userId: effectiveUserId };

    const link = await db.trafficLink.findFirst({ where });

    if (!link) {
      throw new Error('Traffic link not found or unauthorized');
    }

    const updates = orderedRuleIds.map((ruleId, index) =>
      db.trafficRule.updateMany({
        where: { id: ruleId, linkId },
        data: { priority: index }
      })
    );

    await db.$transaction(updates);
    TrafficLinksService.invalidateLinkCache(link.slug, link.customDomain || undefined);

    const rules = await db.trafficRule.findMany({
      where: { linkId },
      orderBy: { priority: 'asc' }
    });

    return { rules };
  }
}
