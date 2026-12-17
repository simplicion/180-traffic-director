import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisRateLimitStore } from '@workspace/traffic-director';
import { TrafficDirectorController } from '../controllers/traffic-director.controller';
import { requireScope } from '../middleware/auth';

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
router.get('/overview', TrafficDirectorController.getOverviewStats);
router.get('/logs', TrafficDirectorController.getLogs);
router.get('/check-slug', TrafficDirectorController.checkSlug);
router.post('/verify-tag', TrafficDirectorController.verifyTagInstallation);

// Threat Intelligence & Dataset Freshness
router.get('/threats', TrafficDirectorController.getThreatIntelligence);
router.post('/threats/toggle', TrafficDirectorController.toggleThreatFeed);
router.post('/threats/custom', TrafficDirectorController.createCustomThreatEntry);
router.delete('/threats/custom/:entryId', TrafficDirectorController.deleteCustomThreatEntry);
router.post('/threats/sync-tor', TrafficDirectorController.syncTorExitNodes);
router.get('/intelligence/health', TrafficDirectorController.getIntelligenceHealth);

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

// Reusable Global Filter Lists
router.get('/filter-lists', TrafficDirectorController.listFilterLists);
router.post('/filter-lists', TrafficDirectorController.createFilterList);
router.get('/filter-lists/:listId', TrafficDirectorController.getFilterListById);
router.put('/filter-lists/:listId', TrafficDirectorController.updateFilterList);
router.patch('/filter-lists/:listId', TrafficDirectorController.updateFilterList);
router.delete('/filter-lists/:listId', TrafficDirectorController.deleteFilterList);
router.post('/links/:linkId/filter-lists', requireScope('links:write'), TrafficDirectorController.attachFilterListsToLink);

// Subscriptions & 180 Pay Billing
router.get('/billing/status', TrafficDirectorController.getBillingStatus);
router.post('/billing/validate-coupon', TrafficDirectorController.validateCoupon);
router.post('/billing/create-checkout', TrafficDirectorController.createBillingCheckout);
router.post('/billing/confirm-session', TrafficDirectorController.confirmBillingSession);
router.post('/billing/webhook', TrafficDirectorController.handleBillingWebhook);

// Developer API Keys & WordPress Plugin ZIP
router.get('/developer/keys', TrafficDirectorController.listDeveloperKeys);
router.post('/developer/keys', TrafficDirectorController.createDeveloperKey);
router.delete('/developer/keys/:keyId', TrafficDirectorController.revokeDeveloperKey);
router.get('/links/:linkId/wordpress-plugin.zip', TrafficDirectorController.downloadWordPressPluginZip);

// Destination Health Monitor & Webhook Alerts
router.get('/monitor/health', requireScope('monitor:read'), TrafficDirectorController.getMonitorOverview);
router.post('/monitor/check/:linkId', requireScope('monitor:read'), TrafficDirectorController.checkLinkMonitorHealth);
router.get('/monitor/webhooks', TrafficDirectorController.listMonitorWebhooks);
router.post('/monitor/webhooks', TrafficDirectorController.createMonitorWebhook);
router.delete('/monitor/webhooks/:webhookId', TrafficDirectorController.deleteMonitorWebhook);

// Agency Team RBAC
router.get('/team', TrafficDirectorController.listTeamMembers);
router.post('/team', TrafficDirectorController.inviteTeamMember);
router.patch('/team/:memberId', TrafficDirectorController.updateTeamMemberRole);
router.delete('/team/:memberId', TrafficDirectorController.removeTeamMember);

export default router;
