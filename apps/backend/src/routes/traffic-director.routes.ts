import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisRateLimitStore } from '@workspace/traffic-director';
import { TrafficDirectorController } from '../controllers/traffic-director.controller';
import { requireInteractiveSession, requireScope } from '../middleware/auth';

const router = Router();
const pixelWebhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:pixel_webhook:'),
  message: { success: false, error: 'Too many webhook requests. Retry shortly.' }
});

// Reference Catalogs & Geo Search
router.get('/catalog/options', TrafficDirectorController.getCatalogOptions);
router.get('/catalog/geo', TrafficDirectorController.searchGeoCatalog);
router.get('/catalog/osm-places', TrafficDirectorController.searchOsmPlaces);

// Overview & Analytics
router.get('/overview', requireScope('analytics:read'), TrafficDirectorController.getOverviewStats);
router.get('/logs', requireScope('analytics:read'), TrafficDirectorController.getLogs);
router.get('/check-slug', requireScope('links:read'), TrafficDirectorController.checkSlug);
router.post('/verify-tag', requireScope('links:read'), TrafficDirectorController.verifyTagInstallation);

// Threat Intelligence & Dataset Freshness
router.get('/threats', requireScope('links:read'), TrafficDirectorController.getThreatIntelligence);
router.post('/threats/toggle', requireScope('links:write'), TrafficDirectorController.toggleThreatFeed);
router.post('/threats/custom', requireScope('links:write'), TrafficDirectorController.createCustomThreatEntry);
router.delete('/threats/custom/:entryId', requireScope('links:write'), TrafficDirectorController.deleteCustomThreatEntry);
router.post('/threats/sync-tor', requireInteractiveSession, TrafficDirectorController.syncTorExitNodes);
router.get('/intelligence/health', requireScope('links:read'), TrafficDirectorController.getIntelligenceHealth);

// Links CRUD
router.get('/links', requireScope('links:read'), TrafficDirectorController.getLinks);
router.post('/links', requireScope('links:write'), TrafficDirectorController.createLink);
router.post('/links/bulk-delete', requireScope('links:write'), TrafficDirectorController.bulkDeleteLinks);
router.delete('/links/bulk', requireScope('links:write'), TrafficDirectorController.bulkDeleteLinks);
router.get('/links/:linkId', requireScope('links:read'), TrafficDirectorController.getLinkById);
router.get('/links/:linkId/analytics', requireScope('analytics:read'), TrafficDirectorController.getLinkAnalytics);
router.get('/links/:linkId/analytics/dimension', requireScope('analytics:read'), TrafficDirectorController.getLinkDimensionAnalytics);
router.get('/links/:linkId/logs/:logId/profile', requireScope('analytics:read'), TrafficDirectorController.getVisitorLogProfile);
router.put('/links/:linkId', requireScope('links:write'), TrafficDirectorController.updateLink);
router.patch('/links/:linkId', requireScope('links:write'), TrafficDirectorController.updateLink);
router.delete('/links/:linkId', requireScope('links:write'), TrafficDirectorController.deleteLink);

// Universal Pixel & CAPI Management
router.get('/links/:linkId/pixel', requireScope('links:read'), TrafficDirectorController.getPixelConfig);
router.post('/links/:linkId/pixel', requireScope('links:write'), TrafficDirectorController.upsertPixelConfig);
router.delete('/links/:linkId/pixel', requireScope('links:write'), TrafficDirectorController.deletePixelConfig);
router.get('/links/:linkId/pixel/logs', requireScope('analytics:read'), TrafficDirectorController.getPixelLogs);
router.get('/links/:linkId/pixel/health', requireScope('analytics:read'), TrafficDirectorController.getPixelHealthMetrics);
router.post('/links/:linkId/pixel/test', requireScope('links:write'), TrafficDirectorController.sendPixelTestEvent);
router.post('/pixel/180pay/webhook', pixelWebhookLimiter, TrafficDirectorController.handlePixel180PayWebhook);

// Rules CRUD
router.get('/links/:linkId/rules', requireScope('links:read'), TrafficDirectorController.getRules);
router.post('/links/:linkId/rules', requireScope('links:write'), TrafficDirectorController.createRule);
router.put('/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.updateRule);
router.patch('/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.updateRule);
router.delete('/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.deleteRule);
router.put('/links/:linkId/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.updateRule);
router.patch('/links/:linkId/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.updateRule);
router.delete('/links/:linkId/rules/:ruleId', requireScope('links:write'), TrafficDirectorController.deleteRule);
router.post('/links/:linkId/rules/reorder', requireScope('links:write'), TrafficDirectorController.reorderRules);

// Reusable Global Filter Lists
router.get('/filter-lists', requireScope('links:read'), TrafficDirectorController.listFilterLists);
router.post('/filter-lists', requireScope('links:write'), TrafficDirectorController.createFilterList);
router.get('/filter-lists/:listId', requireScope('links:read'), TrafficDirectorController.getFilterListById);
router.put('/filter-lists/:listId', requireScope('links:write'), TrafficDirectorController.updateFilterList);
router.patch('/filter-lists/:listId', requireScope('links:write'), TrafficDirectorController.updateFilterList);
router.delete('/filter-lists/:listId', requireScope('links:write'), TrafficDirectorController.deleteFilterList);
router.post('/links/:linkId/filter-lists', requireScope('links:write'), TrafficDirectorController.attachFilterListsToLink);

// Subscriptions & 180 Pay Billing
router.get('/billing/status', requireInteractiveSession, TrafficDirectorController.getBillingStatus);
router.post('/billing/validate-coupon', requireInteractiveSession, TrafficDirectorController.validateCoupon);
router.post('/billing/create-checkout', requireInteractiveSession, TrafficDirectorController.createBillingCheckout);
router.post('/billing/confirm-session', requireInteractiveSession, TrafficDirectorController.confirmBillingSession);
router.post('/billing/webhook', TrafficDirectorController.handleBillingWebhook);

// Developer API Keys & WordPress Plugin ZIP
router.get('/developer/keys', requireInteractiveSession, TrafficDirectorController.listDeveloperKeys);
router.post('/developer/keys', requireInteractiveSession, TrafficDirectorController.createDeveloperKey);
router.delete('/developer/keys/:keyId', requireInteractiveSession, TrafficDirectorController.revokeDeveloperKey);
router.get('/links/:linkId/wordpress-plugin.zip', requireScope('links:read'), TrafficDirectorController.downloadWordPressPluginZip);

// Destination Health Monitor & Webhook Alerts
router.get('/monitor/health', requireScope('monitor:read'), TrafficDirectorController.getMonitorOverview);
router.post('/monitor/check/:linkId', requireScope('monitor:read'), TrafficDirectorController.checkLinkMonitorHealth);
router.get('/monitor/webhooks', requireScope('monitor:read'), TrafficDirectorController.listMonitorWebhooks);
router.post('/monitor/webhooks', requireInteractiveSession, TrafficDirectorController.createMonitorWebhook);
router.delete('/monitor/webhooks/:webhookId', requireInteractiveSession, TrafficDirectorController.deleteMonitorWebhook);

// Agency Team RBAC
router.get('/team', requireInteractiveSession, TrafficDirectorController.listTeamMembers);
router.post('/team', requireInteractiveSession, TrafficDirectorController.inviteTeamMember);
router.patch('/team/:memberId', requireInteractiveSession, TrafficDirectorController.updateTeamMemberRole);
router.delete('/team/:memberId', requireInteractiveSession, TrafficDirectorController.removeTeamMember);

export default router;
