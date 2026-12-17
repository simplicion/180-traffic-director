import { Router } from 'express';
import { PublicRoutingController } from '../controllers/public-routing.controller';

const router = Router();

// Fast Public Redirect & Proxy Routes
router.all('/_proxy/stream', PublicRoutingController.handleProxyStream);
router.all('/_proxy/asset', PublicRoutingController.handleProxyAsset);
router.get('/_proxy/safe/:slug', PublicRoutingController.handleHostedSafePage);
router.get('/_proxy/rule/:slug/:ruleId', PublicRoutingController.handleHostedRulePage);
router.get('/_proxy/my-ip', PublicRoutingController.handleMyIp);
router.all('/shield/:slug', PublicRoutingController.handleShieldRoute);
router.all('/tag/:slug', PublicRoutingController.handleDynamicTag);
router.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
router.post('/pixel/event', PublicRoutingController.handlePixelEvent);
router.get('/pixel/:slug', PublicRoutingController.handlePixelScript);
router.all('/postback/:slug', PublicRoutingController.handleS2SPostback);
router.all(['/:slug', '/:slug/*'], PublicRoutingController.handleRedirect);

export default router;
