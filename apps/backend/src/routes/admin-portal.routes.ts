import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AdminPortalController } from '../controllers/admin-portal.controller';
import { requireAdminPortal } from '../middleware/admin-auth';

const router = Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many login attempts. Please wait 15 minutes.' },
});

router.post('/auth/login', adminLoginLimiter, AdminPortalController.login);

router.use(requireAdminPortal);

router.get('/auth/me', AdminPortalController.me);
router.get('/overview', AdminPortalController.overview);

router.get('/offerings/courses', AdminPortalController.listCourses);
router.get('/offerings/courses/:slug', AdminPortalController.getCourseDetail);
router.get('/offerings/services', AdminPortalController.listServices);
router.get('/offerings/services/:slug', AdminPortalController.getServiceDetail);
router.patch('/offerings/submissions/:submissionId/payment', AdminPortalController.updateSubmissionPayment);

router.get('/support/tickets', AdminPortalController.listSupportTickets);
router.patch('/support/tickets/:id', AdminPortalController.updateSupportTicket);

router.get('/users', AdminPortalController.listUsers);
router.post('/users/:userId/block', AdminPortalController.blockUser);
router.post('/users/:userId/unblock', AdminPortalController.unblockUser);
router.delete('/users/:userId', AdminPortalController.softDeleteUser);
router.post('/users/:userId/restore', AdminPortalController.restoreUser);
router.patch('/users/:userId/plan', AdminPortalController.overrideUserPlan);
router.get('/audit-logs', AdminPortalController.listAuditLogs);

export default router;
