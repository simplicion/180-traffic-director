import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { AdminAuthService, AdminPrincipal } from './admin-auth.service';
import { notifyOpsWebhookAsync } from './offering-catalog.shared';

const db = prisma as any;

const ALLOWED_CATEGORIES = new Set([
  'BUG',
  'CAPI_TRACKING',
  'BILLING',
  'DOMAIN_SSL',
  'FEATURE',
  'GENERAL',
]);
const ALLOWED_PRIORITIES = new Set(['LOW', 'NORMAL', 'HIGH', 'URGENT']);
const ALLOWED_STATUSES = new Set(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);

export class SupportTicketsService {
  private static generateTicketNumber(): string {
    const num = 1000 + crypto.randomInt(0, 9000);
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `TD-${num}-${suffix}`;
  }

  static validateCreateInput(input: Record<string, any>) {
    const subject = typeof input.subject === 'string' ? input.subject.trim().slice(0, 160) : '';
    const message = typeof input.message === 'string' ? input.message.trim().slice(0, 4000) : '';
    if (subject.length < 3) {
      throw new Error('Please enter a brief subject (at least 3 characters).');
    }
    if (message.length < 5) {
      throw new Error('Please describe your issue or question (at least 5 characters).');
    }

    const categoryRaw = typeof input.category === 'string' ? input.category.trim().toUpperCase() : 'GENERAL';
    const priorityRaw = typeof input.priority === 'string' ? input.priority.trim().toUpperCase() : 'NORMAL';

    return {
      subject,
      message,
      category: ALLOWED_CATEGORIES.has(categoryRaw) ? categoryRaw : 'GENERAL',
      priority: ALLOWED_PRIORITIES.has(priorityRaw) ? priorityRaw : 'NORMAL',
      pagePath: typeof input.pagePath === 'string' ? input.pagePath.trim().slice(0, 260) : null,
      linkId: typeof input.linkId === 'string' ? input.linkId.trim().slice(0, 100) : null,
    };
  }

  static async createTicket(
    userId: string,
    userFallback: { email?: string; name?: string; userAgent?: string },
    input: Record<string, any>
  ) {
    const validated = this.validateCreateInput(input);

    const [user, sub] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, name: true },
      }),
      db.trafficDirectorSubscription.findUnique({
        where: { userId },
        select: { planTier: true, status: true },
      }),
    ]);

    const userEmail = user?.email || userFallback.email || `${userId}@180user.local`;
    const userName = user?.name || userFallback.name || '180 Platform User';
    const planTierSnapshot = sub?.planTier || 'FREE';

    const ticket = await db.supportTicket.create({
      data: {
        ticketNumber: this.generateTicketNumber(),
        userId,
        userEmail,
        userName,
        planTierSnapshot,
        category: validated.category,
        priority: validated.priority,
        status: 'OPEN',
        subject: validated.subject,
        message: validated.message,
        pagePath: validated.pagePath,
        linkId: validated.linkId,
        userAgent: userFallback.userAgent ? userFallback.userAgent.slice(0, 300) : null,
      },
    });

    notifyOpsWebhookAsync('support_ticket_created', {
      ticketNumber: ticket.ticketNumber,
      priority: ticket.priority,
      category: ticket.category,
      userEmail: ticket.userEmail,
      subject: ticket.subject,
    });

    return ticket;
  }

  static async listUserTickets(userId: string) {
    return db.supportTicket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  static async listAdminTickets(filters: {
    status?: string;
    priority?: string;
    category?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
    const where: any = {};

    if (filters.status && filters.status !== 'ALL' && ALLOWED_STATUSES.has(filters.status.toUpperCase())) {
      where.status = filters.status.toUpperCase();
    }
    if (filters.priority && filters.priority !== 'ALL' && ALLOWED_PRIORITIES.has(filters.priority.toUpperCase())) {
      where.priority = filters.priority.toUpperCase();
    }
    if (filters.category && filters.category !== 'ALL' && ALLOWED_CATEGORIES.has(filters.category.toUpperCase())) {
      where.category = filters.category.toUpperCase();
    }
    const q = (filters.q || '').trim();
    if (q) {
      where.OR = [
        { ticketNumber: { contains: q, mode: 'insensitive' } },
        { userEmail: { contains: q, mode: 'insensitive' } },
        { userName: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [tickets, total, openCount, urgentCount] = await Promise.all([
      db.supportTicket.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.supportTicket.count({ where }),
      db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] }, priority: 'URGENT' } }),
    ]);

    return {
      tickets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        openCount,
        urgentCount,
      },
    };
  }

  static async updateAdminTicket(
    ticketId: string,
    admin: AdminPrincipal,
    payload: Record<string, any>,
    ipAddress?: string
  ) {
    const existing = await db.supportTicket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      throw new Error('Support ticket not found.');
    }

    const data: Record<string, any> = {};
    if (typeof payload.status === 'string') {
      const nextStatus = payload.status.trim().toUpperCase();
      if (!ALLOWED_STATUSES.has(nextStatus)) {
        throw new Error('Invalid support ticket status.');
      }
      data.status = nextStatus;
      if (nextStatus === 'RESOLVED' || nextStatus === 'CLOSED') {
        data.resolvedAt = existing.resolvedAt || new Date();
        data.resolvedByAdminId = admin.id;
      } else {
        data.resolvedAt = null;
      }
    }
    if (typeof payload.priority === 'string') {
      const nextPriority = payload.priority.trim().toUpperCase();
      if (ALLOWED_PRIORITIES.has(nextPriority)) {
        data.priority = nextPriority;
      }
    }
    if (typeof payload.adminReply === 'string') {
      data.adminReply = payload.adminReply.trim().slice(0, 4000);
    }
    if (typeof payload.internalNote === 'string') {
      data.internalNote = payload.internalNote.trim().slice(0, 2000);
    }

    const updated = await db.supportTicket.update({
      where: { id: ticketId },
      data,
    });

    await AdminAuthService.recordAudit(
      admin,
      'TICKET_UPDATE',
      'SupportTicket',
      ticketId,
      { status: updated.status, priority: updated.priority, ticketNumber: updated.ticketNumber },
      ipAddress
    );

    return updated;
  }
}
