import { prisma } from '@workspace/db';
import { TrafficDirectorBillingService, TrafficLinksService } from '@workspace/traffic-director';
import { AdminAuthService, AdminPrincipal } from './admin-auth.service';
import {
  ADMIN_COURSE_CATALOG,
  ADMIN_SERVICE_CATALOG,
  CanonicalOfferingMeta,
  findCanonicalOffering,
} from './offering-catalog.shared';

const db = prisma as any;

export interface NormalizedSubmissionLead {
  submissionId: string;
  submittedAt: string;
  offeringType: 'course' | 'service';
  selectedOffering: string;
  offeringTitle: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  websiteUrl: string;
  monthlyBudget: string;
  experienceLevel: string;
  targetVertical: string;
  primaryGoal: string;
  requirementsNotes: string;
  sourcePage: string;
  utmSource: string;
  utmCampaign: string;
  fbclid: string;
  paymentStatus: 'PAID' | 'UNPAID';
  amount: number;
  currency: 'INR' | 'USD';
  pipelineStage: string;
  paymentReference: string | null;
  adminNote: string | null;
  markedPaidAt: string | null;
}

const VALID_PIPELINE_STAGES = new Set(['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'PAID', 'ARCHIVED']);
const VALID_PLAN_TIERS = new Set(['FREE', 'STARTER', 'PRO', 'ENTERPRISE']);

export function normalizeInquirySubmissionRow(
  sub: any,
  defaultOfferingType: 'course' | 'service'
): NormalizedSubmissionLead {
  const fieldsMap: Record<string, string> = {};
  const values = Array.isArray(sub?.values) ? sub.values : [];

  for (const v of values) {
    const rawKey = (v?.field?.mapping || v?.field?.label || '').trim().toLowerCase();
    const normKey = rawKey.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (normKey && v?.value !== undefined && v?.value !== null) {
      fieldsMap[normKey] = String(v.value);
    }
  }

  const pick = (...keys: string[]) => {
    for (const k of keys) {
      if (fieldsMap[k] !== undefined && fieldsMap[k] !== '') return fieldsMap[k];
    }
    return '';
  };

  const payment = sub?.offeringPayment || null;
  const paymentStatus: 'PAID' | 'UNPAID' =
    payment?.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID';

  const offeringType: 'course' | 'service' =
    pick('offering_type') === 'course'
      ? 'course'
      : pick('offering_type') === 'service'
      ? 'service'
      : defaultOfferingType;

  return {
    submissionId: String(sub.id),
    submittedAt: sub.submittedAt ? new Date(sub.submittedAt).toISOString() : new Date().toISOString(),
    offeringType,
    selectedOffering: pick('selected_offering', 'service_slug', 'course_slug') || 'unassigned',
    offeringTitle: pick('offering_title', 'service_title') || '',
    fullName: pick('full_name', 'name') || 'Unknown Lead',
    email: pick('email') || '',
    phone: pick('phone', 'whatsapp') || '',
    company: pick('company') || '',
    websiteUrl: pick('website_url') || '',
    monthlyBudget: pick('monthly_budget') || '',
    experienceLevel: pick('experience_level') || '',
    targetVertical: pick('target_vertical') || '',
    primaryGoal: pick('primary_goal', 'goal') || '',
    requirementsNotes: pick('requirements_notes', 'notes') || '',
    sourcePage: pick('source_page') || sub.referrer || '',
    utmSource: pick('utm_source') || '',
    utmCampaign: pick('utm_campaign') || '',
    fbclid: pick('fbclid') || '',
    paymentStatus,
    amount: typeof payment?.amount === 'number' ? payment.amount : Number(payment?.amount || 0),
    currency: payment?.currency === 'USD' ? 'USD' : 'INR',
    pipelineStage: payment?.pipelineStage || (paymentStatus === 'PAID' ? 'PAID' : 'NEW'),
    paymentReference: payment?.paymentReference || null,
    adminNote: payment?.adminNote || null,
    markedPaidAt: payment?.markedPaidAt ? new Date(payment.markedPaidAt).toISOString() : null,
  };
}

export function computeOfferingRollup(
  meta: CanonicalOfferingMeta,
  leads: NormalizedSubmissionLead[]
) {
  let paidCount = 0;
  let unpaidCount = 0;
  let revenueInr = 0;
  let revenueUsd = 0;

  for (const lead of leads) {
    if (lead.paymentStatus === 'PAID') {
      paidCount += 1;
      const amt = lead.amount > 0 ? lead.amount : lead.currency === 'USD' ? meta.priceUsd : meta.priceInr;
      if (lead.currency === 'USD') {
        revenueUsd += amt;
      } else {
        revenueInr += amt;
      }
    } else {
      unpaidCount += 1;
    }
  }

  return {
    slug: meta.slug,
    offeringType: meta.offeringType,
    title: meta.title,
    category: meta.category,
    badge: meta.badge,
    defaultPriceInr: meta.priceInr,
    defaultPriceUsd: meta.priceUsd,
    billingCycle: meta.billingCycle,
    totalFillouts: leads.length,
    paidCount,
    unpaidCount,
    revenueInr,
    revenueUsd,
    estimatedCombinedInr: Math.round(revenueInr + revenueUsd * 84),
    unpaidPipelineInr: unpaidCount * meta.priceInr,
  };
}

export class AdminOpsService {
  static async ensureSchema(): Promise<void> {
    const ddl = [
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "blockedReason" TEXT`,
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "blockedAt" TIMESTAMP(3)`,
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedByAdminId" TEXT`,
      `CREATE TABLE IF NOT EXISTS "AdminAccount" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "email" TEXT NOT NULL UNIQUE,
        "name" TEXT NOT NULL DEFAULT '180 Operations Admin',
        "passwordHash" TEXT NOT NULL,
        "role" TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "failedAttempts" INTEGER NOT NULL DEFAULT 0,
        "lockedUntil" TIMESTAMP(3),
        "lastLoginAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS "SupportTicket" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "ticketNumber" TEXT NOT NULL UNIQUE,
        "userId" TEXT NOT NULL,
        "userEmail" TEXT NOT NULL,
        "userName" TEXT NOT NULL,
        "planTierSnapshot" TEXT NOT NULL DEFAULT 'FREE',
        "category" TEXT NOT NULL DEFAULT 'GENERAL',
        "priority" TEXT NOT NULL DEFAULT 'NORMAL',
        "status" TEXT NOT NULL DEFAULT 'OPEN',
        "subject" TEXT NOT NULL,
        "message" TEXT NOT NULL,
        "pagePath" TEXT,
        "linkId" TEXT,
        "userAgent" TEXT,
        "adminReply" TEXT,
        "internalNote" TEXT,
        "resolvedByAdminId" TEXT,
        "resolvedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS "OfferingPaymentRecord" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "submissionId" TEXT NOT NULL UNIQUE,
        "offeringType" TEXT NOT NULL,
        "offeringSlug" TEXT NOT NULL,
        "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
        "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "currency" TEXT NOT NULL DEFAULT 'INR',
        "pipelineStage" TEXT NOT NULL DEFAULT 'NEW',
        "paymentReference" TEXT,
        "adminNote" TEXT,
        "markedPaidAt" TIMESTAMP(3),
        "updatedByAdminId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS "AdminAuditLog" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "adminId" TEXT NOT NULL,
        "adminEmail" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "targetType" TEXT NOT NULL,
        "targetId" TEXT NOT NULL,
        "details" JSONB,
        "ipAddress" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
    ];

    for (const stmt of ddl) {
      await db.$executeRawUnsafe(stmt);
    }
  }

  private static async loadInquirySubmissions(offeringType: 'course' | 'service') {
    const vanitySlug =
      offeringType === 'course'
        ? process.env.PUBLIC_COURSE_INQUIRY_FORM_SLUG || '180-courses-inquiry'
        : process.env.PUBLIC_SERVICE_INQUIRY_FORM_SLUG || '180-services-inquiry';

    const form = await db.form.findFirst({
      where: { slug: vanitySlug },
      select: { id: true, slug: true, title: true },
    });

    if (!form) {
      return [];
    }

    const rawSubs = await db.formSubmission.findMany({
      where: { formId: form.id },
      orderBy: { submittedAt: 'desc' },
      take: 500,
      include: {
        offeringPayment: true,
        values: {
          include: {
            field: {
              select: { mapping: true, label: true },
            },
          },
        },
      },
    });

    return rawSubs.map((sub: any) => normalizeInquirySubmissionRow(sub, offeringType));
  }

  static async getOverviewStats() {
    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(startOfToday.getTime() - 13 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      softDeletedUsers,
      paidUsers,
      todaySignups,
      last7dSignups,
      last30dSignups,
      recentUserDates,
      openTickets,
      inProgressTickets,
      urgentOpenTickets,
      resolvedTickets,
      recentTickets,
      courseRollup,
      serviceRollup,
      recentAuditLogs,
    ] = await Promise.all([
      db.user.count({ where: { deletedAt: null } }),
      db.user.count({ where: { deletedAt: null, isActive: true } }),
      db.user.count({ where: { deletedAt: null, isActive: false } }),
      db.user.count({ where: { deletedAt: { not: null } } }),
      db.trafficDirectorSubscription.count({
        where: {
          status: 'ACTIVE',
          OR: [{ planTier: { not: 'FREE' } }, { amountCharged: { gt: 0 } }],
          user: { deletedAt: null },
        },
      }),
      db.user.count({ where: { deletedAt: null, createdAt: { gte: startOfToday } } }),
      db.user.count({ where: { deletedAt: null, createdAt: { gte: sevenDaysAgo } } }),
      db.user.count({ where: { deletedAt: null, createdAt: { gte: thirtyDaysAgo } } }),
      db.user.findMany({
        where: { deletedAt: null, createdAt: { gte: fourteenDaysAgo } },
        select: { createdAt: true },
        take: 500,
      }),
      db.supportTicket.count({ where: { status: 'OPEN' } }),
      db.supportTicket.count({ where: { status: 'IN_PROGRESS' } }),
      db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] }, priority: 'URGENT' } }),
      db.supportTicket.count({ where: { status: { in: ['RESOLVED', 'CLOSED'] } } }),
      db.supportTicket.findMany({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: 6,
      }),
      this.listOfferingsWithMetrics('course'),
      this.listOfferingsWithMetrics('service'),
      db.adminAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const freeUsers = Math.max(0, totalUsers - paidUsers);

    // Build 14-day daily signup trend
    const dailyMap = new Map<string, number>();
    for (let i = 0; i < 14; i++) {
      const d = new Date(fourteenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      dailyMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const row of recentUserDates) {
      const key = new Date(row.createdAt).toISOString().slice(0, 10);
      if (dailyMap.has(key)) {
        dailyMap.set(key, (dailyMap.get(key) || 0) + 1);
      }
    }
    const growthSeries = Array.from(dailyMap.entries()).map(([date, signups]) => ({
      date,
      label: date.slice(5),
      signups,
    }));

    return {
      users: {
        totalUsers,
        activeUsers,
        blockedUsers,
        softDeletedUsers,
        paidUsers,
        freeUsers,
        todaySignups,
        last7dSignups,
        last30dSignups,
        growthSeries,
      },
      courses: {
        ...courseRollup.totals,
        items: courseRollup.items,
      },
      services: {
        ...serviceRollup.totals,
        items: serviceRollup.items,
      },
      support: {
        openTickets,
        inProgressTickets,
        urgentOpenTickets,
        resolvedTickets,
        recentTickets,
      },
      recentAuditLogs,
    };
  }

  static async listOfferingsWithMetrics(offeringType: 'course' | 'service') {
    const catalog = offeringType === 'course' ? ADMIN_COURSE_CATALOG : ADMIN_SERVICE_CATALOG;
    const allLeads = await this.loadInquirySubmissions(offeringType);

    const items = catalog.map((meta) => {
      const matching = allLeads.filter((l: NormalizedSubmissionLead) => l.selectedOffering === meta.slug);
      return computeOfferingRollup(meta, matching);
    });

    const totals = items.reduce(
      (acc, item) => ({
        totalFillouts: acc.totalFillouts + item.totalFillouts,
        paidCount: acc.paidCount + item.paidCount,
        unpaidCount: acc.unpaidCount + item.unpaidCount,
        revenueInr: acc.revenueInr + item.revenueInr,
        revenueUsd: acc.revenueUsd + item.revenueUsd,
        estimatedCombinedInr: acc.estimatedCombinedInr + item.estimatedCombinedInr,
        unpaidPipelineInr: acc.unpaidPipelineInr + item.unpaidPipelineInr,
      }),
      {
        totalFillouts: 0,
        paidCount: 0,
        unpaidCount: 0,
        revenueInr: 0,
        revenueUsd: 0,
        estimatedCombinedInr: 0,
        unpaidPipelineInr: 0,
      }
    );

    return { items, totals };
  }

  static async getOfferingDetail(
    offeringType: 'course' | 'service',
    slug: string,
    filters: { paymentStatus?: string; q?: string } = {}
  ) {
    const meta = findCanonicalOffering(offeringType, slug);
    if (!meta) {
      throw new Error('Offering not found.');
    }

    const allLeads = await this.loadInquirySubmissions(offeringType);
    const matchingLeads = allLeads.filter(
      (l: NormalizedSubmissionLead) => l.selectedOffering === slug
    );

    const summary = computeOfferingRollup(meta, matchingLeads);

    let filtered = matchingLeads;
    if (filters.paymentStatus === 'PAID' || filters.paymentStatus === 'UNPAID') {
      filtered = filtered.filter((l: NormalizedSubmissionLead) => l.paymentStatus === filters.paymentStatus);
    }
    const q = (filters.q || '').trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((l: NormalizedSubmissionLead) =>
        `${l.fullName} ${l.email} ${l.phone} ${l.company} ${l.requirementsNotes} ${l.paymentReference || ''}`
          .toLowerCase()
          .includes(q)
      );
    }

    return {
      offering: summary,
      submissions: filtered,
    };
  }

  static async updateSubmissionPaymentStatus(
    submissionId: string,
    admin: AdminPrincipal,
    payload: {
      paymentStatus: 'PAID' | 'UNPAID';
      amount?: number;
      currency?: 'INR' | 'USD';
      pipelineStage?: string;
      paymentReference?: string;
      adminNote?: string;
    },
    ipAddress?: string
  ) {
    const sub = await db.formSubmission.findUnique({
      where: { id: submissionId },
      include: {
        form: { select: { slug: true } },
        offeringPayment: true,
        values: { include: { field: { select: { mapping: true, label: true } } } },
      },
    });

    if (!sub) {
      throw new Error('Form submission not found.');
    }

    const courseSlug = process.env.PUBLIC_COURSE_INQUIRY_FORM_SLUG || '180-courses-inquiry';
    const defaultType: 'course' | 'service' = sub.form?.slug === courseSlug ? 'course' : 'service';
    const normalized = normalizeInquirySubmissionRow(sub, defaultType);
    const meta = findCanonicalOffering(normalized.offeringType, normalized.selectedOffering);

    const nextStatus: 'PAID' | 'UNPAID' = payload.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID';
    const nextCurrency: 'INR' | 'USD' = payload.currency === 'USD' ? 'USD' : 'INR';

    let nextAmount =
      payload.amount !== undefined && payload.amount !== null && Number.isFinite(Number(payload.amount))
        ? Math.max(0, Number(payload.amount))
        : sub.offeringPayment?.amount ?? 0;

    if (nextStatus === 'PAID' && nextAmount <= 0 && meta) {
      nextAmount = nextCurrency === 'USD' ? meta.priceUsd : meta.priceInr;
    }
    if (nextStatus === 'UNPAID' && payload.amount === undefined) {
      nextAmount = 0;
    }

    const stageUpper = (payload.pipelineStage || '').trim().toUpperCase();
    const nextStage = VALID_PIPELINE_STAGES.has(stageUpper)
      ? stageUpper
      : nextStatus === 'PAID'
      ? 'PAID'
      : sub.offeringPayment?.pipelineStage === 'PAID'
      ? 'CONTACTED'
      : sub.offeringPayment?.pipelineStage || 'NEW';

    const record = await db.offeringPaymentRecord.upsert({
      where: { submissionId },
      update: {
        paymentStatus: nextStatus,
        amount: nextAmount,
        currency: nextCurrency,
        pipelineStage: nextStage,
        paymentReference:
          payload.paymentReference !== undefined
            ? payload.paymentReference.trim().slice(0, 120) || null
            : sub.offeringPayment?.paymentReference || null,
        adminNote:
          payload.adminNote !== undefined
            ? payload.adminNote.trim().slice(0, 1000) || null
            : sub.offeringPayment?.adminNote || null,
        markedPaidAt: nextStatus === 'PAID' ? new Date() : null,
        updatedByAdminId: admin.id,
      },
      create: {
        submissionId,
        offeringType: normalized.offeringType,
        offeringSlug: normalized.selectedOffering,
        paymentStatus: nextStatus,
        amount: nextAmount,
        currency: nextCurrency,
        pipelineStage: nextStage,
        paymentReference: payload.paymentReference ? payload.paymentReference.trim().slice(0, 120) : null,
        adminNote: payload.adminNote ? payload.adminNote.trim().slice(0, 1000) : null,
        markedPaidAt: nextStatus === 'PAID' ? new Date() : null,
        updatedByAdminId: admin.id,
      },
    });

    await AdminAuthService.recordAudit(
      admin,
      nextStatus === 'PAID' ? 'PAYMENT_MARK_PAID' : 'PAYMENT_MARK_UNPAID',
      'OfferingPaymentRecord',
      submissionId,
      {
        offeringType: normalized.offeringType,
        offeringSlug: normalized.selectedOffering,
        amount: nextAmount,
        currency: nextCurrency,
        paymentReference: record.paymentReference,
      },
      ipAddress
    );

    return record;
  }

  static async listUsers(filters: {
    status?: string;
    plan?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));

    const where: any = {};
    const statusFilter = (filters.status || 'ALL').toUpperCase();
    if (statusFilter === 'ACTIVE') {
      where.deletedAt = null;
      where.isActive = true;
    } else if (statusFilter === 'BLOCKED') {
      where.deletedAt = null;
      where.isActive = false;
    } else if (statusFilter === 'DELETED') {
      where.deletedAt = { not: null };
    } else if (statusFilter === 'NOT_DELETED') {
      where.deletedAt = null;
    }

    const planFilter = (filters.plan || 'ALL').toUpperCase();
    if (planFilter === 'PAID') {
      where.trafficDirectorSubscription = {
        is: {
          status: 'ACTIVE',
          OR: [{ planTier: { not: 'FREE' } }, { amountCharged: { gt: 0 } }],
        },
      };
    } else if (planFilter === 'FREE') {
      where.NOT = {
        trafficDirectorSubscription: {
          is: {
            status: 'ACTIVE',
            OR: [{ planTier: { not: 'FREE' } }, { amountCharged: { gt: 0 } }],
          },
        },
      };
    }

    const q = (filters.q || '').trim();
    if (q) {
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { name: { contains: q, mode: 'insensitive' } },
        { id: { contains: q } },
      ];
    }

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isActive: true,
          blockedReason: true,
          blockedAt: true,
          deletedAt: true,
          createdAt: true,
          updatedAt: true,
          trafficDirectorSubscription: {
            select: {
              planTier: true,
              status: true,
              maxLinks: true,
              amountCharged: true,
              currency: true,
              currentPeriodEnd: true,
            },
          },
          _count: {
            select: {
              trafficLinks: true,
              forms: true,
              supportTickets: true,
            },
          },
        },
      }),
      db.user.count({ where }),
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  static async blockUser(userId: string, admin: AdminPrincipal, reason?: string, ipAddress?: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, deletedAt: true } });
    if (!user) throw new Error('User not found.');
    if (user.email.toLowerCase() === admin.email.toLowerCase()) {
      throw new Error('Cannot block the currently signed-in administrator email.');
    }

    const cleanReason = (reason || 'Blocked by administrator').trim().slice(0, 300);

    const updated = await db.$transaction(async (tx: any) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          blockedReason: cleanReason,
          blockedAt: new Date(),
        },
      });
      await tx.trafficLink.updateMany({
        where: { userId },
        data: { isActive: false },
      });
      return u;
    });

    TrafficLinksService.invalidateLinkCache();
    await AdminAuthService.recordAudit(admin, 'USER_BLOCK', 'User', userId, { reason: cleanReason }, ipAddress);
    return updated;
  }

  static async unblockUser(userId: string, admin: AdminPrincipal, ipAddress?: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, deletedAt: true } });
    if (!user) throw new Error('User not found.');
    if (user.deletedAt) {
      throw new Error('Restore this soft-deleted user before unblocking.');
    }

    const updated = await db.user.update({
      where: { id: userId },
      data: {
        isActive: true,
        blockedReason: null,
        blockedAt: null,
      },
    });

    await AdminAuthService.recordAudit(admin, 'USER_UNBLOCK', 'User', userId, {}, ipAddress);
    return updated;
  }

  /**
   * Soft delete ONLY — preserves all referential audit trails, forms, and billing records.
   */
  static async softDeleteUser(userId: string, admin: AdminPrincipal, reason?: string, ipAddress?: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, deletedAt: true } });
    if (!user) throw new Error('User not found.');
    if (user.email.toLowerCase() === admin.email.toLowerCase()) {
      throw new Error('Cannot delete the currently signed-in administrator email.');
    }
    if (user.deletedAt) {
      return user;
    }

    const updated = await db.$transaction(async (tx: any) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: {
          deletedAt: new Date(),
          isActive: false,
          blockedReason: (reason || 'Soft deleted by administrator').trim().slice(0, 300),
          deletedByAdminId: admin.id,
        },
      });
      await tx.trafficLink.updateMany({
        where: { userId },
        data: { isActive: false },
      });
      return u;
    });

    TrafficLinksService.invalidateLinkCache();
    await AdminAuthService.recordAudit(admin, 'USER_SOFT_DELETE', 'User', userId, { reason }, ipAddress);
    return updated;
  }

  static async restoreUser(userId: string, admin: AdminPrincipal, ipAddress?: string) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new Error('User not found.');

    const updated = await db.user.update({
      where: { id: userId },
      data: {
        deletedAt: null,
        isActive: true,
        blockedReason: null,
        blockedAt: null,
        deletedByAdminId: null,
      },
    });

    await AdminAuthService.recordAudit(admin, 'USER_RESTORE', 'User', userId, {}, ipAddress);
    return updated;
  }

  static async overrideUserPlan(
    userId: string,
    admin: AdminPrincipal,
    payload: { planTier: string; maxLinks?: number; amountCharged?: number; currency?: string },
    ipAddress?: string
  ) {
    const planTier = (payload.planTier || 'FREE').trim().toUpperCase();
    if (!VALID_PLAN_TIERS.has(planTier)) {
      throw new Error('Invalid plan tier.');
    }

    const defaultLinksByTier: Record<string, number> = {
      FREE: 1,
      STARTER: 3,
      PRO: 11,
      ENTERPRISE: 33,
    };

    const maxLinks = payload.maxLinks ? Math.max(1, Number(payload.maxLinks)) : defaultLinksByTier[planTier] || 1;
    const amountCharged =
      payload.amountCharged !== undefined ? Math.max(0, Number(payload.amountCharged)) : 0;
    const currency = payload.currency === 'INR' ? 'INR' : 'USD';

    const sub = await db.trafficDirectorSubscription.upsert({
      where: { userId },
      update: {
        planTier,
        maxLinks,
        status: 'ACTIVE',
        amountCharged,
        currency,
      },
      create: {
        userId,
        planTier,
        maxLinks,
        status: 'ACTIVE',
        amountCharged,
        currency,
      },
    });

    TrafficDirectorBillingService.invalidateSubscriptionCache(userId);
    await AdminAuthService.recordAudit(
      admin,
      'USER_PLAN_OVERRIDE',
      'User',
      userId,
      { planTier, maxLinks, amountCharged, currency },
      ipAddress
    );

    return sub;
  }

  static async listAuditLogs(filters: { action?: string; q?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
    const where: any = {};
    if (filters.action && filters.action !== 'ALL') {
      where.action = filters.action.trim().toUpperCase();
    }
    const q = (filters.q || '').trim();
    if (q) {
      where.OR = [
        { adminEmail: { contains: q, mode: 'insensitive' } },
        { targetId: { contains: q, mode: 'insensitive' } },
        { targetType: { contains: q, mode: 'insensitive' } },
        { action: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [logs, total] = await Promise.all([
      db.adminAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.adminAuditLog.count({ where }),
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
