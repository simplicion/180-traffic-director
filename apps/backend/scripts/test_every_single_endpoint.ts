import http from 'http';

// Backend under test, e.g. the local dev server. Requires ENABLE_DEV_LOGIN=true and DEV_LOGIN_EMAIL on that server.
const testApiUrl = (process.env.TEST_API_URL || '').trim();
if (!testApiUrl) {
  console.error('TEST_API_URL is not set. Point it at the backend you want to test.');
  process.exit(1);
}
const testApi = new URL(testApiUrl);

interface TestResult {
  endpoint: string;
  method: string;
  status: number;
  passed: boolean;
  notes?: string;
  error?: any;
}

const results: TestResult[] = [];
let passCount = 0;
let failCount = 0;

function logResult(r: TestResult) {
  results.push(r);
  if (r.passed) {
    passCount++;
    console.log(`  ✓ [PASS] [${r.method}] ${r.endpoint} (${r.status}) ${r.notes || ''}`);
  } else {
    failCount++;
    console.error(`  ✗ [FAIL] [${r.method}] ${r.endpoint} (${r.status}) - ${r.error || 'Unexpected response'}`);
  }
}

function req(options: http.RequestOptions, postData?: any): Promise<{ status: number; data: any; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const payload = typeof postData === 'object' ? JSON.stringify(postData) : postData;
    const reqHeaders: http.OutgoingHttpHeaders = {
      ...options.headers,
    };
    if (payload) {
      reqHeaders['Content-Type'] = reqHeaders['Content-Type'] || 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const r = http.request({
      host: testApi.hostname,
      port: Number(testApi.port) || (testApi.protocol === 'https:' ? 443 : 80),
      ...options,
      headers: reqHeaders,
    }, (res) => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        let parsed = raw;
        try {
          parsed = JSON.parse(raw);
        } catch (_) {}
        resolve({ status: res.statusCode || 0, data: parsed, headers: res.headers });
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

async function runFullEndpointVerification() {
  console.log('\n================================================================');
  console.log('   180 TRAFFIC DIRECTOR: EXHAUSTIVE 100% ENDPOINT VERIFICATION   ');
  console.log('================================================================\n');

  // 1. Health
  const health = await req({ path: '/health', method: 'GET' });
  logResult({
    endpoint: '/health',
    method: 'GET',
    status: health.status,
    passed: health.status === 200 && health.data?.status === 'healthy',
    notes: `Service: ${health.data?.service}`
  });

  // 2. OAuth Dev Token
  const auth = await req({ path: '/oauth/dev-token', method: 'POST' }, {});
  const token = auth.data?.token;
  logResult({
    endpoint: '/oauth/dev-token',
    method: 'POST',
    status: auth.status,
    passed: auth.status === 200 && typeof token === 'string' && token.length > 20,
    notes: `Token issued for: ${auth.data?.user?.email}`
  });

  const authHeaders = { Authorization: `Bearer ${token}` };

  // Ensure the synthetic dev test user has an active PRO plan so link/rule CRUD tests work on fresh DBs
  const preStatus = await req({ path: '/api/v1/traffic-director/billing/status', method: 'GET', headers: authHeaders });
  const preTier = String(preStatus.data?.planTier || preStatus.data?.currentPlan?.tier || 'FREE').toUpperCase();
  if (preTier === 'FREE' || Number(preStatus.data?.limits?.maxLinks || 0) < 2) {
    await req({ path: '/api/v1/traffic-director/billing/confirm-session', method: 'POST', headers: authHeaders }, {
      sessionId: `dev_sub_pro_${Date.now()}_exhaustive`
    });
  }

  // 3. Overview stats
  const overview = await req({ path: '/api/v1/traffic-director/overview', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/overview',
    method: 'GET',
    status: overview.status,
    passed: overview.status === 200 && overview.data?.success === true,
    notes: `Total Links: ${overview.data?.data?.totalLinks}, Requests: ${overview.data?.data?.totalRequests}`
  });

  // 4. Logs
  const logs = await req({ path: '/api/v1/traffic-director/logs?limit=5', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/logs',
    method: 'GET',
    status: logs.status,
    passed: logs.status === 200 && Array.isArray(logs.data?.data?.logs),
    notes: `Logs count: ${logs.data?.data?.logs?.length ?? 0}`
  });

  // 5. Check slug
  const testSlug = `exhaustive_${Date.now()}`;
  const checkSlug = await req({ path: `/api/v1/traffic-director/check-slug?slug=${testSlug}`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/check-slug',
    method: 'GET',
    status: checkSlug.status,
    passed: checkSlug.status === 200 && checkSlug.data?.data?.available === true,
    notes: `Slug "${testSlug}" available: ${checkSlug.data?.data?.available}`
  });

  // 6. Threats intelligence
  const threats = await req({ path: '/api/v1/traffic-director/threats', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/threats',
    method: 'GET',
    status: threats.status,
    passed: threats.status === 200 && threats.data?.success === true,
    notes: `Feeds available: ${threats.data?.data?.feeds?.length ?? 0}`
  });

  // 7. Threats toggle feed
  const toggleFeed = await req({ path: '/api/v1/traffic-director/threats/toggle', method: 'POST', headers: authHeaders }, {
    feedKey: 'tor_exit_nodes',
    enabled: true
  });
  logResult({
    endpoint: '/api/v1/traffic-director/threats/toggle',
    method: 'POST',
    status: toggleFeed.status,
    passed: toggleFeed.status === 200 && toggleFeed.data?.success === true,
    notes: `Toggled feed: ${JSON.stringify(toggleFeed.data?.data || {})}`
  });

  // 8. Threats sync tor
  const syncTor = await req({ path: '/api/v1/traffic-director/threats/sync-tor', method: 'POST', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/threats/sync-tor',
    method: 'POST',
    status: syncTor.status,
    passed: syncTor.status === 200 && syncTor.data?.success === true,
    notes: `Tor nodes synced: ${syncTor.data?.data?.totalNodes || 0}`
  });

  // 9. Threats custom entry create
  const customThreat = await req({ path: '/api/v1/traffic-director/threats/custom', method: 'POST', headers: authHeaders }, {
    name: 'Exhaustive Test Threat IP',
    type: 'IP_ADDRESS',
    value: '198.51.100.222',
    description: 'Blocked during exhaustive automated verification',
    action: 'BLOCK'
  });
  const threatEntryId = customThreat.data?.data?.id;
  logResult({
    endpoint: '/api/v1/traffic-director/threats/custom',
    method: 'POST',
    status: customThreat.status,
    passed: (customThreat.status === 200 || customThreat.status === 201) && Boolean(threatEntryId),
    notes: `Created threat ID: ${threatEntryId}`
  });

  // 10. Threats custom entry delete
  if (threatEntryId) {
    const delThreat = await req({ path: `/api/v1/traffic-director/threats/custom/${threatEntryId}`, method: 'DELETE', headers: authHeaders });
    logResult({
      endpoint: `/api/v1/traffic-director/threats/custom/:entryId`,
      method: 'DELETE',
      status: delThreat.status,
      passed: delThreat.status === 200,
      notes: `Deleted threat ID: ${threatEntryId}`
    });
  }

  // 11. Links - CREATE
  const createLink = await req({ path: '/api/v1/traffic-director/links', method: 'POST', headers: authHeaders }, {
    name: 'Exhaustive Test Smart Link',
    slug: testSlug,
    fallbackUrl: 'https://backup-safe.example.com',
    status: 'ACTIVE',
    rampUpEnabled: false,
    datacenterBlocked: true
  });
  const createdLink = createLink.data?.data?.link || createLink.data?.data;
  const linkId = createdLink?.id;
  logResult({
    endpoint: '/api/v1/traffic-director/links',
    method: 'POST',
    status: createLink.status,
    passed: (createLink.status === 200 || createLink.status === 201) && Boolean(linkId),
    notes: `Created linkId: ${linkId}`
  });

  // 12. Links - LIST
  const listLinks = await req({ path: '/api/v1/traffic-director/links?page=1&limit=10', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/links',
    method: 'GET',
    status: listLinks.status,
    passed: listLinks.status === 200 && Array.isArray(listLinks.data?.data?.links || listLinks.data?.data),
    notes: `Total links fetched: ${(listLinks.data?.data?.links || listLinks.data?.data)?.length}`
  });

  // 13. Links - GET BY ID
  const getLink = await req({ path: `/api/v1/traffic-director/links/${linkId}`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId`,
    method: 'GET',
    status: getLink.status,
    passed: getLink.status === 200 && (getLink.data?.data?.link || getLink.data?.data)?.id === linkId,
    notes: `Fetched link slug: ${(getLink.data?.data?.link || getLink.data?.data)?.slug}`
  });

  // 14. Links - PUT (Update)
  const putLink = await req({ path: `/api/v1/traffic-director/links/${linkId}`, method: 'PUT', headers: authHeaders }, {
    name: 'Exhaustive Test Smart Link (Updated via PUT)'
  });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId`,
    method: 'PUT',
    status: putLink.status,
    passed: putLink.status === 200,
    notes: `Updated name via PUT`
  });

  // 15. Links - PATCH (Partial Update)
  const patchLink = await req({ path: `/api/v1/traffic-director/links/${linkId}`, method: 'PATCH', headers: authHeaders }, {
    description: 'Updated via PATCH test'
  });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId`,
    method: 'PATCH',
    status: patchLink.status,
    passed: patchLink.status === 200,
    notes: `Updated description via PATCH`
  });

  // 16. Links - ANALYTICS
  const linkAnalytics = await req({ path: `/api/v1/traffic-director/links/${linkId}/analytics`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/analytics`,
    method: 'GET',
    status: linkAnalytics.status,
    passed: linkAnalytics.status === 200 && linkAnalytics.data?.success === true,
    notes: `Analytics success: ${linkAnalytics.data?.success}`
  });

  // 17. Rules - CREATE
  const createRule = await req({ path: `/api/v1/traffic-director/links/${linkId}/rules`, method: 'POST', headers: authHeaders }, {
    name: 'Canada Target Route',
    priority: 10,
    isActive: true,
    actionType: 'redirect_302',
    destinationUrl: 'https://ca-offer.example.com/promo',
    conditions: [{ type: 'geo_country', operator: 'equals', value: 'CA' }]
  });
  const ruleObj = createRule.data?.data?.rule || createRule.data?.data;
  const ruleId = ruleObj?.id;
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/rules`,
    method: 'POST',
    status: createRule.status,
    passed: (createRule.status === 200 || createRule.status === 201) && Boolean(ruleId),
    notes: `Created ruleId: ${ruleId}`
  });

  // 18. Rules - LIST
  const listRules = await req({ path: `/api/v1/traffic-director/links/${linkId}/rules`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/rules`,
    method: 'GET',
    status: listRules.status,
    passed: listRules.status === 200 && Array.isArray(listRules.data?.data?.rules || listRules.data?.data),
    notes: `Rules count: ${(listRules.data?.data?.rules || listRules.data?.data)?.length}`
  });

  // 19. Rules - PUT
  const putRule = await req({ path: `/api/v1/traffic-director/rules/${ruleId}`, method: 'PUT', headers: authHeaders }, {
    name: 'Canada Target Route (Updated via PUT)',
    destinationUrl: 'https://ca-offer.example.com/promo-v2'
  });
  logResult({
    endpoint: `/api/v1/traffic-director/rules/:ruleId`,
    method: 'PUT',
    status: putRule.status,
    passed: putRule.status === 200,
    notes: `Updated rule via PUT`
  });

  // 20. Rules - PATCH
  const patchRule = await req({ path: `/api/v1/traffic-director/rules/${ruleId}`, method: 'PATCH', headers: authHeaders }, {
    name: 'Canada Target Route (Updated via PATCH)'
  });
  logResult({
    endpoint: `/api/v1/traffic-director/rules/:ruleId`,
    method: 'PATCH',
    status: patchRule.status,
    passed: patchRule.status === 200,
    notes: `Updated rule via PATCH`
  });

  // 21. Rules - REORDER
  const reorderRules = await req({ path: `/api/v1/traffic-director/links/${linkId}/rules/reorder`, method: 'POST', headers: authHeaders }, {
    orderedRuleIds: [ruleId]
  });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/rules/reorder`,
    method: 'POST',
    status: reorderRules.status,
    passed: reorderRules.status === 200,
    notes: `Reordered rules successfully`
  });

  // 22. Pixel - UPSERT
  const upsertPixel = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel`, method: 'POST', headers: authHeaders }, {
    masterPixelId: '112233445566778',
    backupPixelIds: ['998877665544332'],
    enableCapi: true
  });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/pixel`,
    method: 'POST',
    status: upsertPixel.status,
    passed: upsertPixel.status === 200 && upsertPixel.data?.data?.masterPixelId === '112233445566778',
    notes: `Upserted master pixel: ${upsertPixel.data?.data?.masterPixelId}`
  });

  // 23. Pixel - GET
  const getPixel = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/pixel`,
    method: 'GET',
    status: getPixel.status,
    passed: getPixel.status === 200 && getPixel.data?.data?.masterPixelId === '112233445566778',
    notes: `Fetched pixel config`
  });

  // 24. Pixel - LOGS
  const pixelLogs = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel/logs?limit=5`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/pixel/logs`,
    method: 'GET',
    status: pixelLogs.status,
    passed: pixelLogs.status === 200 && Array.isArray(pixelLogs.data?.data),
    notes: `Pixel logs count: ${pixelLogs.data?.data?.length ?? 0}`
  });

  // 25. Pixel - DELETE
  const deletePixel = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel`, method: 'DELETE', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId/pixel`,
    method: 'DELETE',
    status: deletePixel.status,
    passed: deletePixel.status === 200 && deletePixel.data?.success === true,
    notes: `Deleted pixel configuration`
  });

  // Re-save pixel for edge testing
  await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel`, method: 'POST', headers: authHeaders }, {
    masterPixelId: '112233445566778',
    enableCapi: true
  });

  // 26. Verify Tag - POST /verify-tag
  const verifyTag = await req({ path: '/api/v1/traffic-director/verify-tag', method: 'POST', headers: authHeaders }, {
    slug: testSlug,
    url: 'https://example.com'
  });
  logResult({
    endpoint: '/api/v1/traffic-director/verify-tag',
    method: 'POST',
    status: verifyTag.status,
    passed: verifyTag.status === 200 && verifyTag.data?.success === true,
    notes: `Tag verifier response: ${verifyTag.data?.summary}`
  });

  // 28. Billing Status - GET /billing/status
  const billingStatus = await req({ path: '/api/v1/traffic-director/billing/status', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/billing/status',
    method: 'GET',
    status: billingStatus.status,
    passed: billingStatus.status === 200 && (billingStatus.data?.success === true || typeof billingStatus.data?.planTier === 'string' || typeof billingStatus.data?.tier === 'string'),
    notes: `Plan: ${billingStatus.data?.planTier || billingStatus.data?.tier || billingStatus.data?.currentPlan?.tier}`
  });

  // 29. Validate Coupon - POST /billing/validate-coupon
  const coupon = await req({ path: '/api/v1/traffic-director/billing/validate-coupon', method: 'POST', headers: authHeaders }, {
    couponCode: 'SAVE20',
    planTier: 'STARTER'
  });
  logResult({
    endpoint: '/api/v1/traffic-director/billing/validate-coupon',
    method: 'POST',
    status: coupon.status,
    passed: coupon.status === 200 && coupon.data?.success === true,
    notes: `Coupon validated (valid: ${coupon.data?.valid})`
  });

  // 30. Create Checkout Session - POST /billing/create-checkout
  const checkout = await req({ path: '/api/v1/traffic-director/billing/create-checkout', method: 'POST', headers: authHeaders }, {
    planTier: 'PRO'
  });
  const checkoutSessionId = checkout.data?.sessionId;
  logResult({
    endpoint: '/api/v1/traffic-director/billing/create-checkout',
    method: 'POST',
    status: checkout.status,
    passed: checkout.status === 200 && checkout.data?.success === true && Boolean(checkoutSessionId),
    notes: `Checkout session created: ${checkoutSessionId}`
  });

  // 31. Confirm Checkout Session - POST /billing/confirm-session (Security: fail-closed when session is still PENDING)
  if (checkoutSessionId) {
    const confirmSub = await req({ path: '/api/v1/traffic-director/billing/confirm-session', method: 'POST', headers: authHeaders }, {
      sessionId: checkoutSessionId
    });
    logResult({
      endpoint: '/api/v1/traffic-director/billing/confirm-session',
      method: 'POST',
      status: confirmSub.status,
      passed: confirmSub.status === 400 && String(confirmSub.data?.error || '').toLowerCase().includes('not been captured'),
      notes: `Fail-closed gate verified for uncaptured session (${confirmSub.status}): ${confirmSub.data?.error}`
    });
  }

  // 32. Billing Webhook - POST /billing/webhook
  const webhookRes = await req({ path: '/api/v1/traffic-director/billing/webhook', method: 'POST' }, {
    event: 'ping',
    data: { timestamp: Date.now() }
  });
  logResult({
    endpoint: '/api/v1/traffic-director/billing/webhook',
    method: 'POST',
    status: webhookRes.status,
    passed: webhookRes.status === 200,
    notes: `Webhook handled`
  });

  // 33. Public Edge Routing - POST /evaluate/:slug
  const edgeEval = await req({ path: `/evaluate/${testSlug}`, method: 'POST' }, {
    clientIp: '24.48.0.1',
    userAgent: 'Mozilla/5.0 Test'
  });
  logResult({
    endpoint: '/evaluate/:slug',
    method: 'POST',
    status: edgeEval.status,
    passed: edgeEval.status === 200 && edgeEval.data?.success === true,
    notes: `Edge evaluation route: ${edgeEval.data?.route}, latency: ${edgeEval.data?.latencyMs}ms`
  });

  // 31. Public Edge Routing - POST /api/v1/traffic-director/evaluate/:slug (Alias)
  const edgeEvalAlias = await req({ path: `/api/v1/traffic-director/evaluate/${testSlug}`, method: 'POST' }, {
    clientIp: '24.48.0.1'
  });
  logResult({
    endpoint: '/api/v1/traffic-director/evaluate/:slug',
    method: 'POST',
    status: edgeEvalAlias.status,
    passed: edgeEvalAlias.status === 200 && edgeEvalAlias.data?.success === true,
    notes: `Alias evaluated successfully`
  });

  // 32. Dynamic Script Tag - GET /tag/:slug.js & Universal Pixel - GET /pixel/:slug.js
  const tagJs = await req({ path: `/tag/${testSlug}.js`, method: 'GET' });
  logResult({
    endpoint: '/tag/:slug.js',
    method: 'GET',
    status: tagJs.status,
    passed: tagJs.status === 200 && typeof tagJs.data === 'string' && tagJs.data.length > 500,
    notes: `Stealth JS preloader generated (${String(tagJs.data).length} chars)`
  });

  const pixelBundleJs = await req({ path: `/pixel/${testSlug}.js`, method: 'GET' });
  logResult({
    endpoint: '/pixel/:slug.js',
    method: 'GET',
    status: pixelBundleJs.status,
    passed: pixelBundleJs.status === 200 && typeof pixelBundleJs.data === 'string' && pixelBundleJs.data.includes('112233445566778'),
    notes: `Universal Pixel JS bundle generated with Master Pixel ID`
  });

  // 33. Dynamic Script Tag - GET /api/v1/traffic-director/tag/:slug (Alias)
  const tagAlias = await req({ path: `/api/v1/traffic-director/tag/${testSlug}`, method: 'GET' });
  logResult({
    endpoint: '/api/v1/traffic-director/tag/:slug',
    method: 'GET',
    status: tagAlias.status,
    passed: tagAlias.status === 200 && typeof tagAlias.data === 'string',
    notes: `Alias script generated`
  });

  // 34. Pixel Event - POST /pixel/event
  const pixelEvent = await req({ path: '/pixel/event', method: 'POST' }, {
    slug: testSlug,
    eventName: 'ViewContent',
    eventId: `test_evt_${Date.now()}`
  });
  logResult({
    endpoint: '/pixel/event',
    method: 'POST',
    status: pixelEvent.status,
    passed: pixelEvent.status === 200 && pixelEvent.data?.success === true,
    notes: `Pixel event ingested`
  });

  // 35. Pixel Event - POST /api/v1/traffic-director/pixel/event (Alias)
  const pixelEventAlias = await req({ path: '/api/v1/traffic-director/pixel/event', method: 'POST' }, {
    slug: testSlug,
    eventName: 'ViewContent',
    eventId: `test_evt_alias_${Date.now()}`
  });
  logResult({
    endpoint: '/api/v1/traffic-director/pixel/event',
    method: 'POST',
    status: pixelEventAlias.status,
    passed: pixelEventAlias.status === 200 && pixelEventAlias.data?.success === true,
    notes: `Pixel event alias ingested`
  });

  // 36. Public Redirect - GET /r/:slug
  const redirect = await req({ path: `/r/${testSlug}`, method: 'GET' });
  logResult({
    endpoint: '/r/:slug',
    method: 'GET',
    status: redirect.status,
    passed: redirect.status === 301 || redirect.status === 302 || redirect.status === 200,
    notes: `Redirect code: ${redirect.status}, Location: ${redirect.headers['location'] || 'Inline body'}`
  });

  // 37. Client Shield Route - GET /shield/:slug
  const shield = await req({ path: `/shield/${testSlug}`, method: 'GET' });
  logResult({
    endpoint: '/shield/:slug',
    method: 'GET',
    status: shield.status,
    passed: shield.status === 200 && typeof shield.data === 'string',
    notes: `Shield page rendered, size: ${shield.data?.length} chars`
  });

  // 38. Client Shield Route - GET /api/v1/traffic-director/shield/:slug (Alias)
  const shieldAlias = await req({ path: `/api/v1/traffic-director/shield/${testSlug}`, method: 'GET' });
  logResult({
    endpoint: '/api/v1/traffic-director/shield/:slug',
    method: 'GET',
    status: shieldAlias.status,
    passed: shieldAlias.status === 200 && typeof shieldAlias.data === 'string',
    notes: `Shield alias rendered`
  });

  // 39. Reverse Proxy Stream - SSRF protection on internal target
  const streamProxy = await req({ path: '/stream-proxy?url=http%3A%2F%2F127.0.0.1%3A8080', method: 'GET' });
  logResult({
    endpoint: '/stream-proxy',
    method: 'GET',
    status: streamProxy.status,
    passed: streamProxy.status === 400 || streamProxy.status === 403,
    notes: `Stream proxy SSRF guard response: ${streamProxy.status}`
  });

  // 40. Reverse Proxy Asset - SSRF protection on metadata IP
  const assetProxy = await req({ path: '/asset-proxy?url=http%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data', method: 'GET' });
  logResult({
    endpoint: '/asset-proxy',
    method: 'GET',
    status: assetProxy.status,
    passed: assetProxy.status === 400 || assetProxy.status === 403,
    notes: `Asset proxy SSRF guard response: ${assetProxy.status}`
  });

  // 40b. Phase 8-25 Exhaustive Coverage Sweep (Catalogs, Filter Lists, Developer Keys/Forms, Monitor, Team, Pixel Health, Support, Sanitizer)
  const catOptions = await req({ path: '/api/v1/traffic-director/catalog/options', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/catalog/options',
    method: 'GET',
    status: catOptions.status,
    passed: catOptions.status === 200 && catOptions.data?.success === true && Array.isArray(catOptions.data?.data?.countries),
    notes: `Countries: ${catOptions.data?.data?.countries?.length || 0}`
  });

  const catGeo = await req({ path: '/api/v1/traffic-director/catalog/geo?type=cities&country=IN&q=Mum', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/catalog/geo',
    method: 'GET',
    status: catGeo.status,
    passed: catGeo.status === 200 && catGeo.data?.success === true && Array.isArray(catGeo.data?.data?.items),
    notes: `Geo matches: ${catGeo.data?.data?.items?.length || 0}`
  });

  const createFl = await req({ path: '/api/v1/traffic-director/filter-lists', method: 'POST', headers: authHeaders }, {
    name: `Exhaustive Filter ${Date.now()}`,
    listType: 'ALLOWLIST',
    countries: ['US', 'CA']
  });
  const flId = createFl.data?.data?.list?.id || createFl.data?.data?.id;
  logResult({
    endpoint: '/api/v1/traffic-director/filter-lists',
    method: 'POST',
    status: createFl.status,
    passed: (createFl.status === 200 || createFl.status === 201) && Boolean(flId),
    notes: `Filter list: ${flId}`
  });

  const listFl = await req({ path: '/api/v1/traffic-director/filter-lists', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/filter-lists',
    method: 'GET',
    status: listFl.status,
    passed: listFl.status === 200 && Array.isArray(listFl.data?.data?.lists),
    notes: `Lists: ${listFl.data?.data?.lists?.length || 0}`
  });

  if (flId) {
    const getFl = await req({ path: `/api/v1/traffic-director/filter-lists/${flId}`, method: 'GET', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/filter-lists/:listId',
      method: 'GET',
      status: getFl.status,
      passed: getFl.status === 200,
      notes: `Fetched single filter list`
    });

    const putFl = await req({ path: `/api/v1/traffic-director/filter-lists/${flId}`, method: 'PUT', headers: authHeaders }, {
      name: `Updated Filter ${Date.now()}`,
      listType: 'ALLOWLIST',
      countries: ['US', 'CA', 'GB']
    });
    logResult({
      endpoint: '/api/v1/traffic-director/filter-lists/:listId',
      method: 'PUT',
      status: putFl.status,
      passed: putFl.status === 200,
      notes: `Updated filter list via PUT`
    });

    const patchFl = await req({ path: `/api/v1/traffic-director/filter-lists/${flId}`, method: 'PATCH', headers: authHeaders }, {
      countries: ['US', 'IN']
    });
    logResult({
      endpoint: '/api/v1/traffic-director/filter-lists/:listId',
      method: 'PATCH',
      status: patchFl.status,
      passed: patchFl.status === 200,
      notes: `Patched filter list via PATCH`
    });

    const attachFl = await req({ path: `/api/v1/traffic-director/links/${linkId}/filter-lists`, method: 'POST', headers: authHeaders }, {
      filterListIds: [flId]
    });
    logResult({
      endpoint: '/api/v1/traffic-director/links/:linkId/filter-lists',
      method: 'POST',
      status: attachFl.status,
      passed: attachFl.status === 200 && attachFl.data?.success === true,
      notes: `Attached filter list`
    });
    const delFl = await req({ path: `/api/v1/traffic-director/filter-lists/${flId}`, method: 'DELETE', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/filter-lists/:listId',
      method: 'DELETE',
      status: delFl.status,
      passed: delFl.status === 200,
      notes: `Deleted filter list`
    });
  }

  const osmRes = await req({ path: '/api/v1/traffic-director/catalog/osm-places?q=Mumbai&limit=3', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/catalog/osm-places',
    method: 'GET',
    status: osmRes.status,
    passed: osmRes.status === 200 && osmRes.data?.success === true && Array.isArray(osmRes.data?.data?.items),
    notes: `OSM places count: ${osmRes.data?.data?.items?.length ?? 0}`
  });

  // Trigger a link hit + poll briefly so TrafficLog has at least 1 row for profile inspector
  await req({ path: `/evaluate/${testSlug}`, method: 'POST' }, {
    clientIp: '24.48.0.1',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  });
  let linkLogId = '';
  for (let i = 0; i < 15; i++) {
    const linkLogsRes = await req({ path: `/api/v1/traffic-director/logs?linkId=${linkId}&limit=5`, method: 'GET', headers: authHeaders });
    const rows = linkLogsRes.data?.data?.logs || [];
    if (rows.length > 0 && rows[0]?.id) {
      linkLogId = rows[0].id;
      break;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (linkLogId) {
    const logProfile = await req({ path: `/api/v1/traffic-director/links/${linkId}/logs/${linkLogId}/profile`, method: 'GET', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/links/:linkId/logs/:logId/profile',
      method: 'GET',
      status: logProfile.status,
      passed: logProfile.status === 200 && logProfile.data?.success === true,
      notes: `Visitor lifetime profile fetched`
    });
  } else {
    const missingProfile = await req({ path: `/api/v1/traffic-director/links/${linkId}/logs/nonexistent-log/profile`, method: 'GET', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/links/:linkId/logs/:logId/profile',
      method: 'GET',
      status: missingProfile.status,
      passed: missingProfile.status === 404,
      notes: `Profile route fails closed cleanly (404)`
    });
  }

  const dimAnalytics = await req({ path: `/api/v1/traffic-director/links/${linkId}/analytics/dimension?dim=country`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/links/:linkId/analytics/dimension',
    method: 'GET',
    status: dimAnalytics.status,
    passed: dimAnalytics.status === 200 && dimAnalytics.data?.success === true,
    notes: `Dimension breakdown rows: ${dimAnalytics.data?.data?.rows?.length ?? 0}`
  });

  const pixelHealth = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel/health`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/links/:linkId/pixel/health',
    method: 'GET',
    status: pixelHealth.status,
    passed: pixelHealth.status === 200 && pixelHealth.data?.success === true,
    notes: `Pixel EMQ health fetched`
  });

  // Pixel Test Event negative gate (invalid code rejected cleanly before network call)
  const pixelTestGate = await req({ path: `/api/v1/traffic-director/links/${linkId}/pixel/test`, method: 'POST', headers: authHeaders }, {
    testEventCode: '!!',
    eventName: 'Lead'
  });
  logResult({
    endpoint: '/api/v1/traffic-director/links/:linkId/pixel/test',
    method: 'POST',
    status: pixelTestGate.status,
    passed: pixelTestGate.status === 400 && pixelTestGate.data?.success === false,
    notes: `Test event route validates code cleanly (${pixelTestGate.status})`
  });

  const embedScript = await req({ path: '/form-embed.js', method: 'GET' });
  logResult({
    endpoint: '/form-embed.js',
    method: 'GET',
    status: embedScript.status,
    passed: embedScript.status === 200 && typeof embedScript.data === 'string' && embedScript.data.includes('180workspace:form:resize'),
    notes: `Form embed bundle served (${String(embedScript.data).length} chars)`
  });

  const vanityInquiryGate = await req({ path: '/api/public/forms/inquiry', method: 'POST' }, {
    offeringType: 'invalid_type',
    name: 'Exh Check'
  });
  logResult({
    endpoint: '/api/public/forms/inquiry',
    method: 'POST',
    status: vanityInquiryGate.status,
    passed: vanityInquiryGate.status === 400 && vanityInquiryGate.data?.success === false,
    notes: `Vanity inquiry route validates offering payload (${vanityInquiryGate.status})`
  });

  const wpZip = await req({ path: `/api/v1/traffic-director/links/${linkId}/wordpress-plugin.zip`, method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/links/:linkId/wordpress-plugin.zip',
    method: 'GET',
    status: wpZip.status,
    passed: wpZip.status === 200 && String(wpZip.headers['content-type'] || '').includes('zip'),
    notes: `WP plugin zip served`
  });

  const s2sPostback = await req({ path: `/postback/${testSlug}?click_id=ck_exh_1&event=Purchase&payout=199&currency=USD`, method: 'POST' }, {});
  logResult({
    endpoint: '/postback/:slug',
    method: 'POST',
    status: s2sPostback.status,
    passed: s2sPostback.status === 200 && s2sPostback.data?.success === true,
    notes: `S2S postback ingested`
  });

  const createDevKey = await req({ path: '/api/v1/traffic-director/developer/keys', method: 'POST', headers: authHeaders }, {
    name: `Exhaustive Key ${Date.now()}`,
    scopes: ['forms:read', 'forms:write', 'forms:schema']
  });
  const devKeyId = createDevKey.data?.data?.key?.id || createDevKey.data?.data?.id || createDevKey.data?.id;
  const devKeySecret = createDevKey.data?.secret || createDevKey.data?.data?.secret;
  logResult({
    endpoint: '/api/v1/traffic-director/developer/keys',
    method: 'POST',
    status: createDevKey.status,
    passed: (createDevKey.status === 200 || createDevKey.status === 201) && Boolean(devKeyId) && Boolean(devKeySecret),
    notes: `Issued td_live_ key`
  });

  const listDevKeys = await req({ path: '/api/v1/traffic-director/developer/keys', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/developer/keys',
    method: 'GET',
    status: listDevKeys.status,
    passed: listDevKeys.status === 200,
    notes: `Listed developer keys`
  });

  // Negative auth & scope security assertions
  const unauthLinks = await req({ path: '/api/v1/traffic-director/links', method: 'GET' });
  logResult({
    endpoint: '/api/v1/traffic-director/links (unauth 401 gate)',
    method: 'GET',
    status: unauthLinks.status,
    passed: unauthLinks.status === 401,
    notes: `Rejected unauthenticated access cleanly`
  });

  if (devKeySecret) {
    const devAuth = { Authorization: `Bearer ${devKeySecret}` };
    const wrongScopeLinks = await req({ path: '/api/v1/traffic-director/links', method: 'GET', headers: devAuth });
    logResult({
      endpoint: '/api/v1/traffic-director/links (scope 403 gate)',
      method: 'GET',
      status: wrongScopeLinks.status,
      passed: wrongScopeLinks.status === 403,
      notes: `Forms-only td_live_ key rejected on links route (${wrongScopeLinks.status})`
    });

    const devCreateForm = await req({ path: '/api/v1/developer/forms', method: 'POST', headers: devAuth }, {
      title: `Exhaustive Dev Form ${Date.now()}`,
      fields: [{ label: 'Full Name', mapping: 'full_name', type: 'TEXT', required: true }, { label: 'Email', mapping: 'email', type: 'EMAIL', required: true }]
    });
    const exForm = devCreateForm.data?.data?.form;
    logResult({
      endpoint: '/api/v1/developer/forms',
      method: 'POST',
      status: devCreateForm.status,
      passed: devCreateForm.status === 201 && Boolean(exForm?.id),
      notes: `Created dev form ${exForm?.slug}`
    });

    if (exForm?.slug && exForm?.apiKey) {
      const fkeyHeaders = { 'X-API-Key': exForm.apiKey };
      const devListForms = await req({ path: '/api/v1/developer/forms', method: 'GET', headers: devAuth });
      logResult({
        endpoint: '/api/v1/developer/forms',
        method: 'GET',
        status: devListForms.status,
        passed: devListForms.status === 200,
        notes: `Listed developer forms`
      });

      const devSchemaGet = await req({ path: `/api/v1/developer/forms/${exForm.slug}/schema`, method: 'GET', headers: devAuth });
      logResult({
        endpoint: '/api/v1/developer/forms/:idOrSlug/schema',
        method: 'GET',
        status: devSchemaGet.status,
        passed: devSchemaGet.status === 200 && Array.isArray(devSchemaGet.data?.data?.fields),
        notes: `Fetched dev form schema (${devSchemaGet.data?.data?.fields?.length} fields)`
      });

      const devSchemaPut = await req({ path: `/api/v1/developer/forms/${exForm.slug}/schema`, method: 'PUT', headers: devAuth }, {
        mode: 'merge',
        fields: [{ label: 'Phone', mapping: 'phone', type: 'PHONE', required: false }]
      });
      logResult({
        endpoint: '/api/v1/developer/forms/:idOrSlug/schema',
        method: 'PUT',
        status: devSchemaPut.status,
        passed: devSchemaPut.status === 200,
        notes: `Upserted Phone field via dev schema API`
      });

      const pubSchemaGet = await req({ path: `/api/public/forms/${exForm.slug}/api/schema`, method: 'GET', headers: fkeyHeaders });
      logResult({
        endpoint: '/api/public/forms/:idOrSlug/api/schema',
        method: 'GET',
        status: pubSchemaGet.status,
        passed: pubSchemaGet.status === 200 && Array.isArray(pubSchemaGet.data?.data?.fields),
        notes: `Fetched public X-API-Key form schema`
      });

      const pubSchemaPut = await req({ path: `/api/public/forms/${exForm.slug}/api/schema`, method: 'PUT', headers: fkeyHeaders }, {
        mode: 'merge',
        fields: [{ label: 'Company', mapping: 'company', type: 'TEXT', required: false }]
      });
      logResult({
        endpoint: '/api/public/forms/:idOrSlug/api/schema',
        method: 'PUT',
        status: pubSchemaPut.status,
        passed: pubSchemaPut.status === 200 && pubSchemaPut.data?.data?.fields?.length === 4,
        notes: `Seeded Company field`
      });

      const pubFormGet = await req({ path: `/api/public/forms/${exForm.slug}?view=false`, method: 'GET' });
      logResult({
        endpoint: '/api/public/forms/:slug',
        method: 'GET',
        status: pubFormGet.status,
        passed: pubFormGet.status === 200 && Boolean(pubFormGet.data?.data?.form?.slug),
        notes: `Public form definition loaded`
      });

      const submitFormRes = await req({ path: `/api/public/forms/${exForm.slug}/submit`, method: 'POST' }, {
        full_name: 'Exhaustive Lead',
        email: 'exh@example.com',
        company: 'Acme'
      });
      logResult({
        endpoint: '/api/public/forms/:slug/submit',
        method: 'POST',
        status: submitFormRes.status,
        passed: submitFormRes.status === 201,
        notes: `Submitted flat JSON lead`
      });

      const captureFormRes = await req({ path: `/api/public/capture/${exForm.slug}`, method: 'POST' }, {
        full_name: 'Capture Lead 2',
        email: 'cap2@example.com',
        phone: '+919876543211'
      });
      logResult({
        endpoint: '/api/public/capture/:slug',
        method: 'POST',
        status: captureFormRes.status,
        passed: captureFormRes.status === 201,
        notes: `Captured headless JSON lead`
      });

      const pubSubsRes = await req({ path: `/api/public/forms/${exForm.slug}/api/submissions`, method: 'GET', headers: fkeyHeaders });
      logResult({
        endpoint: '/api/public/forms/:idOrSlug/api/submissions',
        method: 'GET',
        status: pubSubsRes.status,
        passed: pubSubsRes.status === 200 && pubSubsRes.data?.submissions?.length === 2,
        notes: `Fetched form submissions`
      });

      await req({ path: `/api/forms/${exForm.id}`, method: 'DELETE', headers: authHeaders });
    }
  }

  if (devKeyId) {
    const revokeKey = await req({ path: `/api/v1/traffic-director/developer/keys/${devKeyId}`, method: 'DELETE', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/developer/keys/:keyId',
      method: 'DELETE',
      status: revokeKey.status,
      passed: revokeKey.status === 200,
      notes: `Revoked td_live_ key`
    });
  }

  const monitorRes = await req({ path: '/api/v1/traffic-director/monitor/health', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/monitor/health',
    method: 'GET',
    status: monitorRes.status,
    passed: monitorRes.status === 200 && monitorRes.data?.success === true,
    notes: `Monitor overview fetched`
  });

  const monitorCheckRes = await req({ path: `/api/v1/traffic-director/monitor/check/${linkId}`, method: 'POST', headers: authHeaders }, {
    url: 'https://example.com'
  });
  logResult({
    endpoint: '/api/v1/traffic-director/monitor/check/:linkId',
    method: 'POST',
    status: monitorCheckRes.status,
    passed: monitorCheckRes.status === 200 && monitorCheckRes.data?.success === true,
    notes: `Link health check executed`
  });

  const webhookCreateRes = await req({ path: '/api/v1/traffic-director/monitor/webhooks', method: 'POST', headers: authHeaders }, {
    name: 'Exhaustive Hook',
    url: 'https://hooks.example.com/exhaustive-alert',
    events: ['destination.down']
  });
  const createdHookId = webhookCreateRes.data?.data?.webhook?.id || webhookCreateRes.data?.data?.id;
  logResult({
    endpoint: '/api/v1/traffic-director/monitor/webhooks',
    method: 'POST',
    status: webhookCreateRes.status,
    passed: webhookCreateRes.status === 201 && Boolean(createdHookId),
    notes: `Created alert webhook`
  });

  const webhooksListRes = await req({ path: '/api/v1/traffic-director/monitor/webhooks', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/monitor/webhooks',
    method: 'GET',
    status: webhooksListRes.status,
    passed: webhooksListRes.status === 200 && Array.isArray(webhooksListRes.data?.data?.webhooks),
    notes: `Listed alert webhooks`
  });

  if (createdHookId) {
    const webhookDelRes = await req({ path: `/api/v1/traffic-director/monitor/webhooks/${createdHookId}`, method: 'DELETE', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/monitor/webhooks/:webhookId',
      method: 'DELETE',
      status: webhookDelRes.status,
      passed: webhookDelRes.status === 200,
      notes: `Deleted alert webhook`
    });
  }

  const teamRes = await req({ path: '/api/v1/traffic-director/team', method: 'GET', headers: authHeaders });
  logResult({
    endpoint: '/api/v1/traffic-director/team',
    method: 'GET',
    status: teamRes.status,
    passed: teamRes.status === 200 && teamRes.data?.success === true,
    notes: `Team roster fetched`
  });

  const teamInviteRes = await req({ path: '/api/v1/traffic-director/team', method: 'POST', headers: authHeaders }, {
    email: `teammate-${Date.now()}@example.com`,
    name: 'Exhaustive Analyst',
    role: 'analyst'
  });
  const invitedMemberId = teamInviteRes.data?.data?.member?.id || teamInviteRes.data?.data?.id;
  logResult({
    endpoint: '/api/v1/traffic-director/team',
    method: 'POST',
    status: teamInviteRes.status,
    passed: teamInviteRes.status === 201 && Boolean(invitedMemberId),
    notes: `Invited team member`
  });

  if (invitedMemberId) {
    const teamDelRes = await req({ path: `/api/v1/traffic-director/team/${invitedMemberId}`, method: 'DELETE', headers: authHeaders });
    logResult({
      endpoint: '/api/v1/traffic-director/team/:memberId',
      method: 'DELETE',
      status: teamDelRes.status,
      passed: teamDelRes.status === 200,
      notes: `Removed team member`
    });
  }

  const supportRes = await req({ path: '/api/v1/support/tickets', method: 'POST', headers: authHeaders }, {
    subject: 'Exhaustive Suite Support Check',
    message: 'Verifying direct support email mailto generation.',
    category: 'GENERAL'
  });
  const supportEmail = supportRes.data?.data?.supportEmail || supportRes.data?.supportEmail;
  logResult({
    endpoint: '/api/v1/support/tickets',
    method: 'POST',
    status: supportRes.status,
    passed: supportRes.status === 201 && supportEmail === 'simplicion.com@gmail.com',
    notes: `Support target: ${supportEmail}`
  });

  const sanitizerCaps = await req({ path: '/api/v1/public/creative-sanitizer/capabilities', method: 'GET' });
  logResult({
    endpoint: '/api/v1/public/creative-sanitizer/capabilities',
    method: 'GET',
    status: sanitizerCaps.status,
    passed: sanitizerCaps.status === 200 && sanitizerCaps.data?.success === true,
    notes: `Sanitizer capabilities fetched`
  });

  // Creative sanitizer multipart JPEG inspection
  const tinyJpeg = Buffer.from([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x0a, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xff, 0xd9
  ]);
  const inspectForm = new FormData();
  inspectForm.append('file', new Blob([tinyJpeg], { type: 'image/jpeg' }), 'probe.jpg');
  const inspectResp = await fetch(`${testApiUrl.replace(/\/+$/, '')}/api/v1/public/creative-sanitizer/inspect`, {
    method: 'POST',
    body: inspectForm
  });
  const inspectJson = (await inspectResp.json()) as any;
  logResult({
    endpoint: '/api/v1/public/creative-sanitizer/inspect',
    method: 'POST',
    status: inspectResp.status,
    passed:
      inspectResp.status === 200 &&
      inspectJson?.success === true &&
      inspectJson?.data?.metadata?.format === 'jpeg' &&
      inspectJson?.data?.metadata?.hasExif === true,
    notes: `Detected EXIF segment in JPEG`
  });

  // 41. Rules - DELETE
  const delRule = await req({ path: `/api/v1/traffic-director/rules/${ruleId}`, method: 'DELETE', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/rules/:ruleId`,
    method: 'DELETE',
    status: delRule.status,
    passed: delRule.status === 200,
    notes: `Deleted rule ID: ${ruleId}`
  });

  // 42. Links - Create extra link for bulk delete test
  const extraSlug = `bulk_test_${Date.now()}`;
  const extraLinkRes = await req({ path: '/api/v1/traffic-director/links', method: 'POST', headers: authHeaders }, {
    name: 'Bulk Delete Candidate',
    slug: extraSlug,
    fallbackUrl: 'https://backup-safe.example.com'
  });
  const extraLinkId = extraLinkRes.data?.data?.link?.id || extraLinkRes.data?.data?.id;

  // 43. Links - Bulk Delete via POST /links/bulk-delete
  const bulkDeletePost = await req({ path: '/api/v1/traffic-director/links/bulk-delete', method: 'POST', headers: authHeaders }, {
    linkIds: [extraLinkId]
  });
  logResult({
    endpoint: '/api/v1/traffic-director/links/bulk-delete',
    method: 'POST',
    status: bulkDeletePost.status,
    passed: bulkDeletePost.status === 200 && bulkDeletePost.data?.success === true,
    notes: `Bulk deleted via POST`
  });

  // 44. Links - Bulk Delete via DELETE /links/bulk
  const extraSlug2 = `bulk_test_del_${Date.now()}`;
  const extraLinkRes2 = await req({ path: '/api/v1/traffic-director/links', method: 'POST', headers: authHeaders }, {
    name: 'Bulk Delete Candidate 2',
    slug: extraSlug2,
    fallbackUrl: 'https://backup-safe.example.com'
  });
  const extraLinkId2 = extraLinkRes2.data?.data?.link?.id || extraLinkRes2.data?.data?.id;

  const bulkDeleteHttp = await req({ path: '/api/v1/traffic-director/links/bulk', method: 'DELETE', headers: authHeaders }, {
    linkIds: [extraLinkId2]
  });
  logResult({
    endpoint: '/api/v1/traffic-director/links/bulk',
    method: 'DELETE',
    status: bulkDeleteHttp.status,
    passed: bulkDeleteHttp.status === 200 && bulkDeleteHttp.data?.success === true,
    notes: `Bulk deleted via DELETE method`
  });

  // 45. Links - DELETE by ID (Cleanup)
  const delLink = await req({ path: `/api/v1/traffic-director/links/${linkId}`, method: 'DELETE', headers: authHeaders });
  logResult({
    endpoint: `/api/v1/traffic-director/links/:linkId`,
    method: 'DELETE',
    status: delLink.status,
    passed: delLink.status === 200,
    notes: `Deleted test link ID: ${linkId}`
  });

  // Summary
  console.log('\n================================================================');
  console.log('              EXHAUSTIVE TEST RESULTS SUMMARY                   ');
  console.log('================================================================');
  console.log(`Total Endpoints Tested : ${passCount + failCount}`);
  console.log(`Endpoints Passed       : ${passCount} ✓`);
  console.log(`Endpoints Failed       : ${failCount} ✗`);
  console.log(`Overall Health Status  : ${failCount === 0 ? '100% ALL ACTIVE & HEALTHY 🚀' : 'ISSUES DETECTED ⚠️'}`);
  console.log('================================================================\n');

  if (failCount > 0) {
    process.exit(1);
  }
}

runFullEndpointVerification().catch(err => {
  console.error('Fatal Test Error:', err);
  process.exit(1);
});
