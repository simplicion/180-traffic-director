import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { notifyOpsWebhookAsync } from './offering-catalog.shared';

const db = prisma as any;

export const SUPPORT_RECIPIENT_EMAIL = (
  process.env.SUPPORT_EMAIL || 'simplicion.com@gmail.com'
).trim();

const ALLOWED_CATEGORIES = new Set([
  'BUG',
  'CAPI_TRACKING',
  'BILLING',
  'DOMAIN_SSL',
  'FEATURE',
  'GENERAL',
]);
const ALLOWED_PRIORITIES = new Set(['LOW', 'NORMAL', 'HIGH', 'URGENT']);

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

  static buildSupportMailtoUrl(params: {
    ticketNumber: string;
    category: string;
    priority: string;
    subject: string;
    message: string;
    userEmail?: string;
    userName?: string;
    planTierSnapshot?: string;
    pagePath?: string | null;
    linkId?: string | null;
  }): string {
    const emailSubject = `[180 Support][${params.priority}][${params.category}] ${params.subject} (${params.ticketNumber})`;
    const bodyLines = [
      `Ticket Ref: ${params.ticketNumber}`,
      `Category: ${params.category}`,
      `Priority: ${params.priority}`,
      params.userName ? `Name: ${params.userName}` : null,
      params.userEmail ? `Account Email: ${params.userEmail}` : null,
      params.planTierSnapshot ? `Plan Tier: ${params.planTierSnapshot}` : null,
      params.pagePath ? `Page Route: ${params.pagePath}` : null,
      params.linkId ? `Smart Link ID: ${params.linkId}` : null,
      '',
      'Details:',
      params.message,
    ].filter((line): line is string => line !== null);

    return `mailto:${SUPPORT_RECIPIENT_EMAIL}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  }

  static async createTicket(
    userId: string,
    userFallback: { email?: string; name?: string; userAgent?: string },
    input: Record<string, any>
  ) {
    const validated = this.validateCreateInput(input);

    let user: any = null;
    let sub: any = null;
    try {
      [user, sub] = await Promise.all([
        db.user?.findUnique
          ? db.user.findUnique({
              where: { id: userId },
              select: { id: true, email: true, name: true },
            }).catch(() => null)
          : Promise.resolve(null),
        db.trafficDirectorSubscription?.findUnique
          ? db.trafficDirectorSubscription.findUnique({
              where: { userId },
              select: { planTier: true, status: true },
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
    } catch {
      // Non-blocking profile lookup fallback
    }

    const ticketNumber = this.generateTicketNumber();
    const userEmail = user?.email || userFallback.email || `${userId}@180user.local`;
    const userName = user?.name || userFallback.name || '180 Platform User';
    const planTierSnapshot = sub?.planTier || 'FREE';

    const mailtoUrl = this.buildSupportMailtoUrl({
      ticketNumber,
      category: validated.category,
      priority: validated.priority,
      subject: validated.subject,
      message: validated.message,
      userEmail,
      userName,
      planTierSnapshot,
      pagePath: validated.pagePath,
      linkId: validated.linkId,
    });

    // Best-effort server email dispatch when SMTP is configured
    let emailDispatched = false;
    try {
      const { EmailService } = require('@workspace/backend-common');
      if (EmailService?.sendEmail) {
        const res = await EmailService.sendEmail({
          to: SUPPORT_RECIPIENT_EMAIL,
          subject: `[180 Support][${validated.priority}][${validated.category}] ${validated.subject} (${ticketNumber})`,
          html: `<div style="font-family:sans-serif;line-height:1.5;color:#111">
            <h2>New 180 Traffic Director Support Request (${ticketNumber})</h2>
            <p><strong>From:</strong> ${userName} (${userEmail})</p>
            <p><strong>Plan:</strong> ${planTierSnapshot} &bull; <strong>Category:</strong> ${validated.category} &bull; <strong>Priority:</strong> ${validated.priority}</p>
            ${validated.pagePath ? `<p><strong>Route:</strong> ${validated.pagePath}</p>` : ''}
            ${validated.linkId ? `<p><strong>Link ID:</strong> ${validated.linkId}</p>` : ''}
            <hr />
            <p style="white-space:pre-wrap">${validated.message.replace(/</g, '&lt;')}</p>
          </div>`,
          category: EmailService.CATEGORIES?.SYSTEM || 'SYSTEM',
        });
        emailDispatched = Boolean(res?.success);
      }
    } catch {
      // Fall back cleanly to direct client mailto composer
    }

    notifyOpsWebhookAsync('support_ticket_created', {
      ticketNumber,
      priority: validated.priority,
      category: validated.category,
      userEmail,
      subject: validated.subject,
      supportEmail: SUPPORT_RECIPIENT_EMAIL,
    });

    return {
      ticketNumber,
      supportEmail: SUPPORT_RECIPIENT_EMAIL,
      mailtoUrl,
      emailDispatched,
      category: validated.category,
      priority: validated.priority,
      subject: validated.subject,
      message: validated.message,
      pagePath: validated.pagePath,
      linkId: validated.linkId,
      createdAt: new Date().toISOString(),
    };
  }
}
