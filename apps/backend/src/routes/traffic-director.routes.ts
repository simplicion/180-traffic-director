import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { TrafficDirectorController } from '../controllers/traffic-director.controller';

const router = Router();
const pixelWebhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many webhook requests. Retry shortly.' }
});

// Overview & Analytics
router.get('/overview', TrafficDirectorController.getOverviewStats);
router.get('/logs', TrafficDirectorController.getLogs);
router.get('/check-slug', TrafficDirectorController.checkSlug);
router.post('/verify-tag', TrafficDirectorController.verifyTagInstallation);

// Tor Exit Node Directory Sync
router.post('/threats/sync-tor', TrafficDirectorController.syncTorExitNodes);

// Links CRUD
router.get('/links', TrafficDirectorController.getLinks);
router.post('/links', TrafficDirectorController.createLink);
router.post('/links/bulk-delete', TrafficDirectorController.bulkDeleteLinks);
router.delete('/links/bulk', TrafficDirectorController.bulkDeleteLinks);
router.get('/links/:linkId', TrafficDirectorController.getLinkById);
router.get('/links/:linkId/analytics', TrafficDirectorController.getLinkAnalytics);
router.put('/links/:linkId', TrafficDirectorController.updateLink);
router.patch('/links/:linkId', TrafficDirectorController.updateLink);
router.delete('/links/:linkId', TrafficDirectorController.deleteLink);

// Universal Pixel & CAPI Management
router.get('/links/:linkId/pixel', TrafficDirectorController.getPixelConfig);
router.post('/links/:linkId/pixel', TrafficDirectorController.upsertPixelConfig);
router.delete('/links/:linkId/pixel', TrafficDirectorController.deletePixelConfig);
router.get('/links/:linkId/pixel/logs', TrafficDirectorController.getPixelLogs);
router.get('/links/:linkId/pixel/health', TrafficDirectorController.getPixelHealthMetrics);
router.post('/links/:linkId/pixel/test', TrafficDirectorController.sendPixelTestEvent);
router.post('/pixel/180pay/webhook', pixelWebhookLimiter, TrafficDirectorController.handlePixel180PayWebhook);

// Rules CRUD
router.get('/links/:linkId/rules', TrafficDirectorController.getRules);
router.post('/links/:linkId/rules', TrafficDirectorController.createRule);
router.put('/rules/:ruleId', TrafficDirectorController.updateRule);
router.patch('/rules/:ruleId', TrafficDirectorController.updateRule);
router.delete('/rules/:ruleId', TrafficDirectorController.deleteRule);
router.put('/links/:linkId/rules/:ruleId', TrafficDirectorController.updateRule);
router.patch('/links/:linkId/rules/:ruleId', TrafficDirectorController.updateRule);
router.delete('/links/:linkId/rules/:ruleId', TrafficDirectorController.deleteRule);
router.post('/links/:linkId/rules/reorder', TrafficDirectorController.reorderRules);

// Subscriptions & 180 Pay Billing
router.get('/billing/status', TrafficDirectorController.getBillingStatus);
router.post('/billing/validate-coupon', TrafficDirectorController.validateCoupon);
router.post('/billing/create-checkout', TrafficDirectorController.createBillingCheckout);
router.post('/billing/confirm-session', TrafficDirectorController.confirmBillingSession);
router.post('/billing/webhook', TrafficDirectorController.handleBillingWebhook);

export default router;
