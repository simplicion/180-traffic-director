import { Request, Response } from 'express';
import { AdminAuthService } from '../services/admin-auth.service';
import { AdminOpsService } from '../services/admin-ops.service';
import { SupportTicketsService } from '../services/support-tickets.service';

export class AdminPortalController {
  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body || {};
      const result = await AdminAuthService.login(email, password, req.ip);
      return res.json({ success: true, data: result });
    } catch (err: any) {
      return res.status(401).json({
        success: false,
        error: err?.message || 'Invalid administrator credentials.',
      });
    }
  }

  static async me(req: any, res: Response) {
    return res.json({ success: true, data: req.admin });
  }

  static async overview(_req: Request, res: Response) {
    try {
      const data = await AdminOpsService.getOverviewStats();
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.overview]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load overview metrics.' });
    }
  }

  static async listCourses(_req: Request, res: Response) {
    try {
      const data = await AdminOpsService.listOfferingsWithMetrics('course');
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.listCourses]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load courses.' });
    }
  }

  static async getCourseDetail(req: Request, res: Response) {
    try {
      const slug = String(req.params.slug || '');
      const data = await AdminOpsService.getOfferingDetail('course', slug, {
        paymentStatus: typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
      });
      return res.json({ success: true, data });
    } catch (err: any) {
      const status = err?.message === 'Offering not found.' ? 404 : 500;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to load course details.' });
    }
  }

  static async listServices(_req: Request, res: Response) {
    try {
      const data = await AdminOpsService.listOfferingsWithMetrics('service');
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.listServices]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load services.' });
    }
  }

  static async getServiceDetail(req: Request, res: Response) {
    try {
      const slug = String(req.params.slug || '');
      const data = await AdminOpsService.getOfferingDetail('service', slug, {
        paymentStatus: typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
      });
      return res.json({ success: true, data });
    } catch (err: any) {
      const status = err?.message === 'Offering not found.' ? 404 : 500;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to load service details.' });
    }
  }

  static async updateSubmissionPayment(req: any, res: Response) {
    try {
      const submissionId = String(req.params.submissionId || '');
      const record = await AdminOpsService.updateSubmissionPaymentStatus(
        submissionId,
        req.admin,
        req.body || {},
        req.ip
      );
      return res.json({ success: true, data: record });
    } catch (err: any) {
      const status = err?.message === 'Form submission not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to update payment status.' });
    }
  }

  static async listSupportTickets(req: Request, res: Response) {
    try {
      const data = await SupportTicketsService.listAdminTickets({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.listSupportTickets]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load support tickets.' });
    }
  }

  static async updateSupportTicket(req: any, res: Response) {
    try {
      const updated = await SupportTicketsService.updateAdminTicket(
        String(req.params.id || ''),
        req.admin,
        req.body || {},
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = err?.message === 'Support ticket not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Failed to update ticket.' });
    }
  }

  static async listUsers(req: Request, res: Response) {
    try {
      const data = await AdminOpsService.listUsers({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        plan: typeof req.query.plan === 'string' ? req.query.plan : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.listUsers]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load users.' });
    }
  }

  static async blockUser(req: any, res: Response) {
    try {
      const updated = await AdminOpsService.blockUser(
        String(req.params.userId || ''),
        req.admin,
        req.body?.reason,
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = err?.message === 'User not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Unable to block user.' });
    }
  }

  static async unblockUser(req: any, res: Response) {
    try {
      const updated = await AdminOpsService.unblockUser(
        String(req.params.userId || ''),
        req.admin,
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = err?.message === 'User not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Unable to unblock user.' });
    }
  }

  static async softDeleteUser(req: any, res: Response) {
    try {
      const updated = await AdminOpsService.softDeleteUser(
        String(req.params.userId || ''),
        req.admin,
        req.body?.reason,
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = err?.message === 'User not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Unable to soft-delete user.' });
    }
  }

  static async restoreUser(req: any, res: Response) {
    try {
      const updated = await AdminOpsService.restoreUser(
        String(req.params.userId || ''),
        req.admin,
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = err?.message === 'User not found.' ? 404 : 400;
      return res.status(status).json({ success: false, error: err?.message || 'Unable to restore user.' });
    }
  }

  static async overrideUserPlan(req: any, res: Response) {
    try {
      const updated = await AdminOpsService.overrideUserPlan(
        String(req.params.userId || ''),
        req.admin,
        req.body || {},
        req.ip
      );
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update plan.' });
    }
  }

  static async listAuditLogs(req: Request, res: Response) {
    try {
      const data = await AdminOpsService.listAuditLogs({
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      return res.json({ success: true, data });
    } catch (err: any) {
      console.error('[AdminPortalController.listAuditLogs]', err?.message || err);
      return res.status(500).json({ success: false, error: 'Failed to load audit logs.' });
    }
  }
}
