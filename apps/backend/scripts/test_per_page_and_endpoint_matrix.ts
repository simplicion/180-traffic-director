/**
 * Phase 7 Per-Page & Public Edge Endpoint Verification Matrix
 * Runs a real local Express HTTP server mounting actual routes, JWT auth middleware (`protect`),
 * PublicRoutingController, TrafficDirectorController, and DomainsController with an in-memory
 * Prisma mock store so every page/endpoint contract and security boundary is tested offline.
 */
import assert from 'assert';
import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import { prisma } from '@workspace/db';
import { generateRequestId, PixelManagerService, TrafficLinksService } from '@workspace/traffic-director';
import { getJwtSecret } from '../src/config/secrets';
import { protect } from '../src/middleware/auth';
import publicRoutingRoutes from '../src/routes/public-routing.routes';
import trafficDirectorRoutes from '../src/routes/traffic-director.routes';
import creativeSanitizerRoutes from '../src/routes/creative-sanitizer.routes';
import { domainsRoutes } from '../src/advertising';
import { PublicRoutingController } from '../src/controllers/public-routing.controller';

process.env.TRAFFIC_DIRECTOR_SECRET_KEY =
  process.env.TRAFFIC_DIRECTOR_SECRET_KEY || 'phase7_matrix_test_secret_key_32chars';
process.env.TRAFFIC_DIRECTOR_WEBHOOK_SECRET =
  process.env.TRAFFIC_DIRECTOR_WEBHOOK_SECRET || 'phase7_matrix_test_webhook_secret_32chars';

const db = prisma as any;

const TENANT_A = 'tenant_a_user_001';
const TENANT_B = 'tenant_b_user_002';

const mockLinkA = {
  id: 'link_a_1',
  userId: TENANT_A,
  name: 'Offer Link A',
  slug: 'offer-a',
  customDomain: null,
  fallbackUrl: 'https://safe.example.org/home',
  isActive: true,
  warmupUntil: null,
  rampUpEnabled: false,
  rampUpDurationHours: 24,
  shieldMode: 'server_redirect',
  datacenterBlocked: true,
  safePageProxyMode: false,
  reviewMode: false,
  safePageHtml: null,
  safePageSourceMode: 'url',
  safePageLocalPath: null,
  tags: ['block_spy', 'block_vpn'],
  threatFeeds: { meta_reviewers: true, ad_spy_tools: true, datacenter_asns: true, tor_exit_nodes: true, vpn_anonymizers: false },
  customThreatList: [],
  createdAt: new Date(Date.now() - 86400_000),
  updatedAt: new Date(),
  rules: [
    {
      id: 'rule_a_1',
      linkId: 'link_a_1',
      name: 'India Clean Rule',
      priority: 1,
      isActive: true,
      weight: 100,
      actionType: 'redirect_302',
      destinationUrl: 'https://offer.example.com/checkout',
      conditions: JSON.stringify([{ type: 'geo_country', operator: 'equals', value: 'IN' }]),
      expiresAt: null,
    },
  ],
  pixelConfig: null,
};

const mockHostedSafeLink = {
  ...mockLinkA,
  id: 'link_a_hosted',
  slug: 'hosted-safe',
  safePageSourceMode: 'hosted_html',
  safePageHtml: '<!doctype html><html><body><h1>Safe Landing Page</h1></body></html>',
  rules: [
    {
      id: 'rule_hosted_1',
      linkId: 'link_a_hosted',
      name: 'US Offer',
      priority: 1,
      isActive: true,
      weight: 100,
      actionType: 'redirect_302',
      destinationUrl: 'https://offer.example.com/us',
      conditions: JSON.stringify([{ type: 'geo_country', operator: 'equals', value: 'US' }]),
      expiresAt: null,
    },
  ],
};

const mockBadUrlLink = {
  ...mockLinkA,
  id: 'link_bad_url',
  slug: 'bad-url-link',
  fallbackUrl: 'javascript:alert(1)',
  rules: [],
};

const mockPixelRow = {
  id: 'pix_1',
  linkId: 'link_a_1',
  userId: TENANT_A,
  masterPixelId: '123456789012345',
  backupPixelIds: [],
  enableCapi: true,
  capiAccessToken: PixelManagerService.encryptToken('EAA_SUPER_SECRET_META_TOKEN_12345'),
  capiTestEventCode: 'TEST1234',
  fireOnBots: false,
  trackPageViews: true,
  trackOutbound: true,
  events: [{ id: 'ev_1', eventName: 'Purchase', triggerType: 'url_contains', selector: '/thanks', isEnabled: true }],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockHostedRuleLink = {
  ...mockLinkA,
  id: 'link_hosted_rule',
  userId: TENANT_A,
  name: 'Hosted Offer Rule Link',
  slug: 'hosted-rule-link',
  fallbackUrl: 'https://safe.example.com',
  isActive: true,
  datacenterBlocked: false,
  rules: [
    {
      id: 'r_hosted_200',
      linkId: 'link_hosted_rule',
      name: 'Direct 200 HTML Offer',
      priority: 0,
      isActive: true,
      destinationUrl: 'https://target-page.internal',
      targetSourceMode: 'hosted_html',
      targetHtml: '<html><body>Hosted Offer 200 OK</body></html>',
      actionType: 'proxy_target_offer',
      weight: 100,
      conditions: [],
    },
  ],
};

const mockLinksStore = new Map<string, any>([
  [mockLinkA.id, mockLinkA],
  [mockHostedSafeLink.id, mockHostedSafeLink],
  [mockBadUrlLink.id, mockBadUrlLink],
  [mockHostedRuleLink.id, mockHostedRuleLink],
]);

// Patch Prisma delegates with tenant-aware in-memory stubs for offline HTTP matrix verification
db.user = {
  findUnique: async ({ where }: any) => {
    if (where?.id === TENANT_A) return { id: TENANT_A, email: 'a@example.com', name: 'Tenant A', role: 'USER' };
    if (where?.id === TENANT_B) return { id: TENANT_B, email: 'b@example.com', name: 'Tenant B', role: 'USER' };
    return null;
  },
};

db.trafficLink = {
  findMany: async ({ where }: any) => {
    const all = Array.from(mockLinksStore.values());
    if (where?.userId) return all.filter((l) => l.userId === where.userId);
    return all;
  },
  count: async ({ where }: any) => {
    const all = Array.from(mockLinksStore.values());
    if (where?.userId) return all.filter((l) => l.userId === where.userId).length;
    return all.length;
  },
  findUnique: async ({ where }: any) => {
    if (where?.slug) {
      return Array.from(mockLinksStore.values()).find((l) => l.slug === where.slug) || null;
    }
    if (where?.id) return mockLinksStore.get(where.id) || null;
    return null;
  },
  findFirst: async ({ where }: any) => {
    return Array.from(mockLinksStore.values()).find((l) => {
      if (where?.id && l.id !== where.id) return false;
      if (where?.userId && l.userId !== where.userId) return false;
      if (where?.isActive !== undefined && l.isActive !== where.isActive) return false;
      return true;
    }) || null;
  },
  create: async ({ data }: any) => {
    const created = { id: `link_${mockLinksStore.size + 1}`, ...data, rules: [], createdAt: new Date(), updatedAt: new Date() };
    mockLinksStore.set(created.id, created);
    return created;
  },
  update: async ({ where, data }: any) => {
    const existing = mockLinksStore.get(where.id);
    if (!existing) throw new Error('Not found');
    const updated = { ...existing, ...data, updatedAt: new Date() };
    mockLinksStore.set(updated.id, updated);
    return updated;
  },
  delete: async ({ where }: any) => {
    const existing = mockLinksStore.get(where.id);
    if (!existing) throw new Error('Not found');
    mockLinksStore.delete(where.id);
    return existing;
  },
  deleteMany: async () => ({ count: 1 }),
};

db.trafficRule = {
  findMany: async ({ where }: any) => {
    const all = mockLinksStore.get(where?.linkId)?.rules || [];
    return all.filter((r: any) => {
      if (where?.splitGroup !== undefined && r.splitGroup !== where.splitGroup) return false;
      if (where?.isActive !== undefined && r.isActive !== where.isActive) return false;
      if (where?.NOT?.id && r.id === where.NOT.id) return false;
      return true;
    });
  },
  findUnique: async ({ where }: any) => {
    for (const l of mockLinksStore.values()) {
      for (const r of l.rules || []) {
        if (r.id === where?.id) return { ...r, link: l };
      }
    }
    return null;
  },
  findFirst: async ({ where }: any) => {
    for (const l of mockLinksStore.values()) {
      for (const r of l.rules || []) {
        if (where?.id && r.id !== where.id) continue;
        return { ...r, link: l };
      }
    }
    return null;
  },
  create: async ({ data }: any) => {
    const link = mockLinksStore.get(data.linkId);
    const created = { id: `rule_${Date.now()}`, ...data };
    if (link) link.rules.push(created);
    return created;
  },
  update: async ({ where, data }: any) => ({ id: where?.id || 'rule_1', ...data }),
  updateMany: async () => ({ count: 1 }),
  delete: async () => ({}),
  $transaction: async () => [],
};
db.$transaction = async (ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(db));

db.trafficLog = {
  create: async () => ({ id: 'log_1' }),
  findMany: async ({ where }: any) => [
    {
      id: 'log_a_1',
      linkId: 'link_a_1',
      ipAddress: '2001:db8::1',
      country: 'IN',
      deviceType: 'mobile',
      actionTaken: 'redirect_302',
      destinationUrl: 'https://offer.example.com/checkout',
      networkType: 'residential',
      isBot: false,
      timestamp: new Date(),
      createdAt: new Date(),
      link: { id: 'link_a_1', name: 'Offer Link A', slug: 'offer-a', userId: TENANT_A },
    },
  ].filter((row) => !where?.link?.userId || row.link.userId === where.link.userId),
  count: async ({ where }: any) => (where?.link?.userId === TENANT_B ? 0 : 1),
  groupBy: async () => [],
};

const mockFilterListsStore = new Map<string, any>();
const mockLinkFilterListRels: Array<{ linkId: string; filterListId: string; priority: number }> = [];

db.trafficFilterList = {
  findMany: async ({ where }: any) => {
    const all = Array.from(mockFilterListsStore.values());
    return all
      .filter((fl) => (!where?.userId || fl.userId === where.userId) && (!where?.id?.in || where.id.in.includes(fl.id)))
      .map((fl) => ({ ...fl, _count: { links: mockLinkFilterListRels.filter((r) => r.filterListId === fl.id).length } }));
  },
  findFirst: async ({ where }: any) => {
    const fl = mockFilterListsStore.get(where?.id);
    if (!fl || (where?.userId && fl.userId !== where.userId)) return null;
    return { ...fl, links: [] };
  },
  create: async ({ data }: any) => {
    const id = `fl_${mockFilterListsStore.size + 1}`;
    const item = { id, ...data, createdAt: new Date(), updatedAt: new Date() };
    mockFilterListsStore.set(id, item);
    return item;
  },
  update: async ({ where, data }: any) => {
    const existing = mockFilterListsStore.get(where.id);
    const updated = { ...existing, ...data, updatedAt: new Date() };
    mockFilterListsStore.set(where.id, updated);
    return updated;
  },
  delete: async ({ where }: any) => {
    mockFilterListsStore.delete(where.id);
    return {};
  },
};

db.trafficLinkFilterList = {
  deleteMany: async ({ where }: any) => {
    for (let i = mockLinkFilterListRels.length - 1; i >= 0; i--) {
      if (mockLinkFilterListRels[i].linkId === where?.linkId) mockLinkFilterListRels.splice(i, 1);
    }
    return { count: 1 };
  },
  createMany: async ({ data }: any) => {
    for (const row of data || []) mockLinkFilterListRels.push(row);
    return { count: (data || []).length };
  },
};

db.trafficPixelConfig = {
  findUnique: async ({ where }: any) => (where?.linkId === 'link_a_1' ? mockPixelRow : null),
  upsert: async ({ create, update }: any) => ({ ...mockPixelRow, ...create, ...update }),
  create: async ({ data }: any) => ({ ...mockPixelRow, ...data }),
  update: async ({ data }: any) => ({ ...mockPixelRow, ...data }),
  delete: async () => mockPixelRow,
};
db.trafficPixelEvent = {
  deleteMany: async () => ({ count: 0 }),
  createMany: async () => ({ count: 0 }),
};
db.pixelConfiguration = db.trafficPixelConfig;
db.pixelEvent = db.trafficPixelEvent;
db.trafficPixelLog = {
  findMany: async () => [],
  count: async () => 0,
  groupBy: async () => [],
};

db.trafficDirectorSubscription = {
  findUnique: async ({ where }: any) => ({
    id: 'sub_1',
    userId: where.userId,
    planTier: 'PRO',
    status: 'ACTIVE',
    trialEndsAt: null,
    currentPeriodEnd: new Date(Date.now() + 30 * 86400_000),
    maxLinks: 50,
  }),
};

db.form = { count: async () => 0 };
db.website = { count: async () => 0 };
db.imageFrame = { count: async () => 0 };
db.trafficDirectorPaymentSession = { findFirst: async () => null };

db.domainRegistry = {
  findMany: async ({ where }: any) =>
    !where?.userId || where?.userId === TENANT_A
      ? [{ id: 'dom_1', domain: 'go.tenanta.com', userId: TENANT_A, type: 'TRAFFIC_LINK', targetId: 'link_a_1', status: 'VERIFIED' }]
      : [],
  findFirst: async ({ where }: any) => {
    const reqDomain = where?.domain?.in ? where.domain.in : [where?.domain];
    if (reqDomain.includes('go.tenanta.com')) {
      return { id: 'dom_1', domain: 'go.tenanta.com', userId: TENANT_A, type: 'TRAFFIC_LINK', targetId: 'link_a_1', status: 'VERIFIED' };
    }
    return null;
  },
  findUnique: async ({ where }: any) => {
    if (where?.domain === 'go.tenanta.com') {
      return { id: 'dom_1', domain: 'go.tenanta.com', userId: TENANT_A, type: 'TRAFFIC_LINK', targetId: 'link_a_1', status: 'VERIFIED' };
    }
    return null;
  },
  create: async ({ data }: any) => ({ id: 'dom_new', ...data, status: 'PENDING', createdAt: new Date() }),
};

db.$executeRawUnsafe = async () => 1;
db.$queryRawUnsafe = async () => [];

async function httpRequest(
  baseUrl: string,
  method: string,
  path: string,
  options: { headers?: Record<string, string>; body?: any } = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string; buffer: Buffer }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      url,
      {
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(payload)) } : {}),
          ...(options.headers || {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            text: buf.toString('utf8'),
            buffer: buf,
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function main() {
  console.log('========================================================================');
  console.log('  PHASE 7: PER-PAGE & PUBLIC EDGE HTTP CONTRACT VERIFICATION MATRIX     ');
  console.log('========================================================================\n');

  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const requestId = generateRequestId(req.headers['x-request-id']);
    (req as any).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ status: 'healthy' }));
  app.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
  app.all('/tag/:slug', PublicRoutingController.handleDynamicTag);
  app.post('/pixel/event', PublicRoutingController.handlePixelEvent);
  app.get('/pixel/:slug', PublicRoutingController.handlePixelScript);
  app.all('/postback/:slug', PublicRoutingController.handleS2SPostback);
  app.all('/shield/:slug', PublicRoutingController.handleShieldRoute);
  app.use('/r', publicRoutingRoutes);
  app.use('/api/v1/public/creative-sanitizer', creativeSanitizerRoutes);
  app.use('/api/v1/traffic-director', protect, trafficDirectorRoutes);
  app.use('/api/v1/domains', protect, domainsRoutes);
  app.get('/api/users', protect, (req: any, res) => {
    return res.json({ success: true, users: [{ id: req.userId }], data: { users: [{ id: req.userId }] } });
  });
  app.all('*', (req, res, next) => {
    const host = (req.headers['x-forwarded-host'] as string) || (req.headers.host as string) || '';
    if (host.includes('go.tenanta.com')) {
      return PublicRoutingController.handleRedirect(req, res);
    }
    next();
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const tokenA = jwt.sign({ userId: TENANT_A, id: TENANT_A }, getJwtSecret(), { expiresIn: '1h' });
  const tokenB = jwt.sign({ userId: TENANT_B, id: TENANT_B }, getJwtSecret(), { expiresIn: '1h' });

  let passed = 0;
  let total = 0;
  async function check(name: string, fn: () => Promise<void>) {
    total++;
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(`     Error: ${err?.message || err}`);
      process.exitCode = 1;
    }
  }

  try {
    mockLinksStore.set('link_loop', {
      ...mockLinkA,
      id: 'link_loop',
      slug: 'loop-me',
      fallbackUrl: `http://127.0.0.1:${address.port}/r/loop-me`,
      rules: [],
    });
    for (const actionType of ['redirect_301', 'redirect_307', 'js_replace']) {
      const slug = `action-${actionType}`;
      mockLinksStore.set(slug, {
        ...mockLinkA,
        id: slug,
        slug,
        rules: [
          {
            id: `r_${slug}`,
            linkId: slug,
            name: actionType,
            priority: 1,
            isActive: true,
            weight: 100,
            actionType,
            destinationUrl: 'https://offer.example.com/variant',
            conditions: [],
            expiresAt: null,
          },
        ],
      });
    }
    TrafficLinksService.invalidateLinkCache();

    // ─── A. Public Edge & Routing Endpoints ─────────────────────────────
    await check('GET /health returns 200 healthy + X-Request-Id header', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/health');
      assert.strictEqual(r.status, 200);
      assert.ok(r.headers['x-request-id'], 'Expected X-Request-Id response header');
      assert.strictEqual(JSON.parse(r.text).status, 'healthy');
    });

    await check('GET /r/:slug evaluates cleanly with real Location header and query preservation', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/r/offer-a?utm_source=test&gclid=xyz123', {
        headers: {
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
          'accept-language': 'en-IN,en;q=0.9',
          'cf-ipcountry': 'IN',
        },
      });
      assert.strictEqual(r.status, 302);
      const loc = String(r.headers.location || '');
      assert.ok(loc.startsWith('https://offer.example.com/checkout'), `Unexpected Location: ${loc}`);
      assert.ok(loc.includes('utm_source=test'), 'Must preserve query params');
    });

    await check('GET /r/:slug serves HTTP 200 hosted_html when configured for fallback traffic', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/r/hosted-safe', {
        headers: { 'user-agent': 'Mozilla/5.0', 'cf-ipcountry': 'CA' },
      });
      assert.strictEqual(r.status, 200);
      assert.ok(r.text.includes('<h1>Safe Landing Page</h1>'));
    });

    await check('GET /r/:slug rejects unsafe javascript: destination URL with HTTP 400', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/r/bad-url-link', {
        headers: { 'user-agent': 'Mozilla/5.0' },
      });
      assert.strictEqual(r.status, 400);
    });

    await check('POST /evaluate/:slug returns safePageSourceMode and decision JSON', async () => {
      const r = await httpRequest(baseUrl, 'POST', '/evaluate/offer-a', {
        body: {
          ipAddress: '49.36.120.15',
          headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 14)', 'cf-ipcountry': 'IN' },
        },
      });
      assert.strictEqual(r.status, 200);
      const data = JSON.parse(r.text);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.safePageSourceMode, 'url');
      assert.strictEqual(typeof data.latencyMs, 'number');
    });

    await check('GET /tag/:slug.js compiles executable JavaScript', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/tag/offer-a.js');
      assert.strictEqual(r.status, 200);
      assert.ok(String(r.headers['content-type']).includes('javascript'));
      assert.doesNotThrow(() => new Function(r.text));
    });

    await check('GET /pixel/:slug.js returns compiled JS with suppressAds guard', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/pixel/offer-a.js');
      assert.strictEqual(r.status, 200);
      assert.ok(r.text.includes('suppressAds'));
      assert.doesNotThrow(() => new Function(r.text));
    });

    await check('GET /shield/:slug serves HTML shield with valid status', async () => {
      const r = await httpRequest(baseUrl, 'GET', '/shield/offer-a');
      assert.strictEqual(r.status, 200);
      assert.ok(String(r.headers['content-type']).includes('text/html'));
    });

    await check('GET /r/_proxy/stream & /r/_proxy/asset block internal SSRF targets (400) & unauthorized origins (403)', async () => {
      const ssrf1 = await httpRequest(baseUrl, 'GET', `/r/_proxy/stream?url=${encodeURIComponent('http://127.0.0.1:4005/health')}`);
      assert.strictEqual(ssrf1.status, 400);
      const ssrf2 = await httpRequest(baseUrl, 'GET', `/r/_proxy/asset?url=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`);
      assert.strictEqual(ssrf2.status, 400);
      const unauth = await httpRequest(baseUrl, 'GET', `/r/_proxy/stream?url=${encodeURIComponent('https://evil-unregistered.example.net/')}`);
      assert.strictEqual(unauth.status, 403);
    });

    await check('POST /pixel/event processes public beacon safely without crashing when IP spoofed', async () => {
      const r = await httpRequest(baseUrl, 'POST', '/pixel/event', {
        headers: { 'x-forwarded-for': '8.8.8.8' },
        body: { slug: 'offer-a', eventName: 'PageView', eventId: 'ev_matrix_1' },
      });
      assert.ok(r.status === 200 || r.status === 202, `Unexpected status ${r.status}: ${r.text}`);
    });

    // ─── B. Authenticated Management Page Contracts & Tenant Isolation ───
    await check('Unauthenticated management routes reject with HTTP 401', async () => {
      const paths = [
        '/api/v1/traffic-director/links',
        '/api/v1/traffic-director/overview',
        '/api/v1/traffic-director/logs',
        '/api/v1/traffic-director/intelligence/health',
        '/api/v1/traffic-director/billing/status',
        '/api/v1/domains/go.tenanta.com/status',
      ];
      for (const p of paths) {
        const r = await httpRequest(baseUrl, 'GET', p);
        assert.strictEqual(r.status, 401, `Expected 401 on unauthenticated GET ${p}, got ${r.status}`);
      }
    });

    await check('/traffic-director/links page: GET scoped links & reject javascript: fallbackUrl', async () => {
      const rA = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rA.status, 200);
      const dataA = JSON.parse(rA.text);
      const linksA = dataA.data?.links || dataA.links;
      assert.strictEqual(linksA.length, 8);

      const rB = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.strictEqual(rB.status, 200);
      const dataB = JSON.parse(rB.text);
      const linksB = dataB.data?.links || dataB.links;
      assert.strictEqual(linksB.length, 0, 'Tenant B must see 0 links owned by Tenant A');

      const badCreate = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Bad', slug: 'bad-link', fallbackUrl: 'javascript:alert(1)' },
      });
      assert.strictEqual(badCreate.status, 400);
    });

    await check('/traffic-director/links/[linkId] Rules Tab: IPv6 CIDR rule CRUD + cross-tenant block', async () => {
      const rRuleOk = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/rules', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          name: 'IPv6 Range Rule',
          actionType: 'redirect_302',
          destinationUrl: 'https://offer.example.com/v6',
          conditions: [{ type: 'ip_address', operator: 'in_cidr', value: '2001:db8::/32' }],
        },
      });
      assert.ok(rRuleOk.status === 200 || rRuleOk.status === 201, `Expected 200/201, got ${rRuleOk.status}: ${rRuleOk.text}`);

      const rRuleBadScheme = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/rules', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Bad Rule', actionType: 'redirect_302', destinationUrl: 'data:text/html,xss', conditions: [] },
      });
      assert.strictEqual(rRuleBadScheme.status, 400);

      const rCrossGet = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.ok(rCrossGet.status === 403 || rCrossGet.status === 404, `Cross-tenant GET link must fail, got ${rCrossGet.status}`);
    });

    await check('/traffic-director/links/[linkId] Threat Drawer: /threats, /intelligence/health & malformed CIDR rejection', async () => {
      const rHealth = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/intelligence/health', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rHealth.status, 200);
      const health = JSON.parse(rHealth.text);
      assert.strictEqual(health.success, true);
      assert.ok(health.data?.datasets || health.datasets, 'Expected dataset registry health report');

      const rBadCustom = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/threats/custom', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { linkId: 'link_a_1', type: 'cidr', value: '2001:db8::/999', action: 'block' },
      });
      assert.strictEqual(rBadCustom.status, 400, `Expected 400 on invalid /999 CIDR, got ${rBadCustom.status}`);
    });

    await check('/traffic-director/links/[linkId] Pixel Tab: GET pixel masks encrypted token', async () => {
      const rPix = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/pixel', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rPix.status, 200);
      assert.ok(!rPix.text.includes('EAA_SUPER_SECRET_META_TOKEN_12345'), 'Decrypted secret CAPI token must not be exposed in API response');
    });

    await check('/traffic-director/logs & Analytics Tab: tenant-scoped log retrieval', async () => {
      const rLogsA = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/logs?limit=10', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rLogsA.status, 200);
      const logsBodyA = JSON.parse(rLogsA.text);
      assert.strictEqual((logsBodyA.data?.logs || logsBodyA.logs).length, 1);

      const rLogsB = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/logs?limit=10', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.strictEqual(rLogsB.status, 200);
      const logsBodyB = JSON.parse(rLogsB.text);
      assert.strictEqual((logsBodyB.data?.logs || logsBodyB.logs).length, 0);
    });

    await check('/traffic-director/subscription & /api/v1/domains tenant checks', async () => {
      const rBill = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/billing/status', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rBill.status, 200);
      assert.strictEqual(JSON.parse(rBill.text).subscription.planTier, 'PRO');

      const rDomCross = await httpRequest(baseUrl, 'POST', '/api/v1/domains', {
        headers: { Authorization: `Bearer ${tokenB}` },
        body: { domain: 'hijack.tenantb.com', type: 'TRAFFIC_LINK', targetId: 'link_a_1' },
      });
      assert.strictEqual(rDomCross.status, 403, 'Tenant B must be blocked from attaching a custom domain to Tenant A link');

      const rDomStatusA = await httpRequest(baseUrl, 'GET', '/api/v1/domains/go.tenanta.com/status', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rDomStatusA.status, 200);
      const rDomStatusB = await httpRequest(baseUrl, 'GET', '/api/v1/domains/go.tenanta.com/status', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.ok(rDomStatusB.status === 403 || rDomStatusB.status === 404 || rDomStatusB.status === 500, 'Cross-tenant domain status must be rejected');
      const rDomDelB = await httpRequest(baseUrl, 'DELETE', '/api/v1/domains/go.tenanta.com', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.ok(rDomDelB.status === 403 || rDomDelB.status === 404 || rDomDelB.status === 500, 'Cross-tenant domain delete must be rejected');
    });

    await check('Edge protections: custom-domain / routing, protocol-relative subpath //evil.com block, & self-loop 508', async () => {
      // Custom domain resolution via host header
      const rCustom = await httpRequest(baseUrl, 'GET', '/', {
        headers: { 'x-forwarded-host': 'go.tenanta.com', 'cf-ipcountry': 'IN', 'user-agent': 'Mozilla/5.0' },
      });
      assert.strictEqual(rCustom.status, 302);
      assert.ok(String(rCustom.headers.location).startsWith('https://offer.example.com/checkout'));

      // Protocol-relative subpath SSRF attempt (//evil.com/secret.js) must be rejected with 400
      const rSubpathSsrf = await httpRequest(baseUrl, 'GET', `/r/offer-a?subpath=${encodeURIComponent('//evil.com/steal.js')}`, {
        headers: { 'cf-ipcountry': 'IN', 'user-agent': 'Mozilla/5.0' },
      });
      assert.strictEqual(rSubpathSsrf.status, 400);

      // Self-referential loop on same host/path returns 508
      const rLoop = await httpRequest(baseUrl, 'GET', '/r/loop-me', {
        headers: { 'user-agent': 'Mozilla/5.0' },
      });
      assert.strictEqual(rLoop.status, 508);
    });

    await check('Rules Tab actions: GET overview, check-slug, verify-tag SSRF defense, & reorderRules cache invalidation', async () => {
      const rOv = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/overview', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rOv.status, 200);

      const rSlug = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/check-slug?slug=brand-new-slug', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rSlug.status, 200);
      assert.strictEqual(JSON.parse(rSlug.text).data?.available, true);

      const rVerifySsrf = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/verify-tag', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { slug: 'offer-a', url: 'http://169.254.169.254/latest/meta-data/' },
      });
      assert.ok(rVerifySsrf.status === 200 || rVerifySsrf.status === 400);
      const checksText = rVerifySsrf.text.toLowerCase();
      assert.ok(!checksText.includes('ami-id'), 'Must never leak metadata body on verify-tag');

      const rReorder = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/rules/reorder', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { orderedRuleIds: ['rule_a_1'] },
      });
      assert.strictEqual(rReorder.status, 200);
    });

    await check('Threat Drawer lifecycle: POST IPv6 CIDR -> GET threats -> DELETE entry -> toggle feed', async () => {
      const rCreate = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/threats/custom', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'IPv6 Office Range', type: 'cidr', value: '2001:0db8:0000::/32', mode: 'whitelist' },
      });
      assert.strictEqual(rCreate.status, 201);
      const entry = JSON.parse(rCreate.text).data;
      assert.strictEqual(entry.value, '2001:db8::/32', 'Canonical normalized IPv6 CIDR expected');

      const rList = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/threats', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rList.status, 200);
      assert.ok(JSON.parse(rList.text).data.customEntries.some((e: any) => e.id === entry.id));

      const rToggle = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/threats/toggle', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { feedKey: 'meta_reviewers', enabled: false },
      });
      assert.strictEqual(rToggle.status, 200);

      const rDel = await httpRequest(baseUrl, 'DELETE', `/api/v1/traffic-director/threats/custom/${entry.id}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rDel.status, 200);
    });

    await check('Analytics Tab, Pixel Health, Billing coupon/webhook & /api/users profile isolation', async () => {
      const rAnA = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/analytics', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rAnA.status, 200);
      const rAnB = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/analytics', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.ok(rAnB.status === 403 || rAnB.status === 404 || rAnB.status === 500, 'Cross-tenant analytics must fail');

      const rPixH = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/pixel/health', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rPixH.status, 200);

      const rCoupon = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/billing/validate-coupon', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { code: 'INVALID_CODE_XYZ' },
      });
      assert.ok(rCoupon.status === 200 || rCoupon.status === 400);

      const rUsersUnauth = await httpRequest(baseUrl, 'GET', '/api/users');
      assert.strictEqual(rUsersUnauth.status, 401);
      const rUsersAuth = await httpRequest(baseUrl, 'GET', '/api/users', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rUsersAuth.status, 200);
      assert.strictEqual(JSON.parse(rUsersAuth.text).users[0].id, TENANT_A);
    });

    await check('Complete action & CRUD sweep: 301/307/js_replace, PUT/DELETE links & rules, pixel upsert/logs, billing webhook HMAC', async () => {
      // Redirect action variants: 301, 307, js_replace
      for (const actionType of ['redirect_301', 'redirect_307', 'js_replace']) {
        const slug = `action-${actionType}`;
        const rAct = await httpRequest(baseUrl, 'GET', `/r/${slug}`, {
          headers: { 'user-agent': 'Mozilla/5.0' },
        });
        if (actionType === 'redirect_301') assert.strictEqual(rAct.status, 301);
        if (actionType === 'redirect_307') assert.strictEqual(rAct.status, 307);
        if (actionType === 'js_replace') {
          assert.strictEqual(rAct.status, 200);
          assert.ok(rAct.text.includes('window.location.replace'));
        }
      }

      // PUT /links/:linkId (cross-tenant blocked, owner succeeds + safePage* native write without $executeRawUnsafe)
      const rUpdCross = await httpRequest(baseUrl, 'PUT', '/api/v1/traffic-director/links/link_a_1', {
        headers: { Authorization: `Bearer ${tokenB}` },
        body: { name: 'Hijacked' },
      });
      assert.ok(rUpdCross.status === 403 || rUpdCross.status === 404 || rUpdCross.status === 400);

      const rUpdOk = await httpRequest(baseUrl, 'PUT', '/api/v1/traffic-director/links/link_a_1', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Offer Link A Updated', safePageSourceMode: 'hosted_html' },
      });
      assert.strictEqual(rUpdOk.status, 200);

      // PUT /rules/:ruleId (cross-tenant blocked, owner succeeds) & DELETE /rules/:ruleId cross-tenant blocked
      const rRuleUpdOk = await httpRequest(baseUrl, 'PUT', '/api/v1/traffic-director/rules/rule_a_1', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'India Clean Rule Updated' },
      });
      assert.strictEqual(rRuleUpdOk.status, 200);
      const rRuleDelCross = await httpRequest(baseUrl, 'DELETE', '/api/v1/traffic-director/rules/rule_a_1', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.ok(rRuleDelCross.status >= 400, 'Cross-tenant deleteRule must be rejected');

      // Pixel upsert + pixel logs
      const rPixUpsert = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/pixel', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { masterPixelId: '123456789012345', enableCapi: true, capiAccessToken: 'EAA_NEW_SECRET_TOKEN_9876' },
      });
      assert.strictEqual(rPixUpsert.status, 200);
      assert.ok(!rPixUpsert.text.includes('EAA_NEW_SECRET_TOKEN_9876'), 'Upsert response must not leak raw CAPI token');

      const rPixLogs = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/pixel/logs', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rPixLogs.status, 200);

      // Billing webhook invalid signature rejected
      const rWebhookBad = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/billing/webhook', {
        headers: { 'x-180-signature': 'invalid_sig' },
        body: { event: 'payment.completed' },
      });
      assert.ok(rWebhookBad.status === 400 || rWebhookBad.status === 401 || rWebhookBad.status === 403 || rWebhookBad.status === 500);
    });

    await check('Phase 8 Hub: Developer API keys (`td_live_...` auth), WP plugin .zip, S2S postback, health monitor & team RBAC', async () => {
      // 1. Issue scoped td_live_ API key -> authenticate management GET /links -> revoke -> reject 401
      const rKeyCreate = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/developer/keys', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'CI Automation Key', scopes: ['links:read', 'postbacks:write'] },
      });
      assert.strictEqual(rKeyCreate.status, 201);
      const { key, secret } = JSON.parse(rKeyCreate.text).data;
      assert.ok(secret.startsWith('td_live_'));

      const rApiKeyLinks = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${secret}` },
      });
      assert.strictEqual(rApiKeyLinks.status, 200, 'td_live_ key must authenticate protected API requests');

      // Scope enforcement check: read-only API key must receive 403 on POST /links
      const rApiKeyScopeDenied = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${secret}` },
        body: { name: 'Denied', slug: 'denied-slug', fallbackUrl: 'https://safe.example.com' },
      });
      assert.strictEqual(rApiKeyScopeDenied.status, 403, 'API key missing links:write must get HTTP 403');

      // 2. S2S Postback with authorized API key
      const rPostback = await httpRequest(
        baseUrl,
        'GET',
        `/postback/offer-a?click_id=s2s_ck_999&event=Purchase&payout=149.00&currency=USD`,
        { headers: { Authorization: `Bearer ${secret}` } }
      );
      assert.strictEqual(rPostback.status, 200);
      assert.strictEqual(JSON.parse(rPostback.text).eventId, 'td_s2s_offer-a_s2s_ck_999_purchase');

      // Revoke API key -> verify 401
      const rRevoke = await httpRequest(baseUrl, 'DELETE', `/api/v1/traffic-director/developer/keys/${key.id}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rRevoke.status, 200);
      const rAfterRevoke = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links', {
        headers: { Authorization: `Bearer ${secret}` },
      });
      assert.strictEqual(rAfterRevoke.status, 401);

      // 3. WordPress Plugin .zip download returns binary PKZIP archive
      const rWpZip = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/wordpress-plugin.zip', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rWpZip.status, 200);
      assert.ok(String(rWpZip.headers['content-type']).includes('application/zip'));
      assert.strictEqual(rWpZip.buffer.readUInt32LE(0), 0x04034b50, 'Must emit valid PKZIP archive');

      // 4. Health Monitor SSRF rejection + webhook CRUD
      const rWhSsrf = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/monitor/webhooks', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Bad Metadata', url: 'http://169.254.169.254/latest' },
      });
      assert.strictEqual(rWhSsrf.status, 400);

      const rWhOk = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/monitor/webhooks', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Ops Slack', url: 'https://hooks.slack.com/services/T000/B000/XXXX', channel: 'slack' },
      });
      assert.strictEqual(rWhOk.status, 201);
      const whId = JSON.parse(rWhOk.text).data.webhook.id;
      const rWhDel = await httpRequest(baseUrl, 'DELETE', `/api/v1/traffic-director/monitor/webhooks/${whId}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rWhDel.status, 200);

      // 5. Team RBAC CRUD & cross-tenant isolation
      const rTeamInvite = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/team', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { email: 'analyst@agency.com', role: 'analyst' },
      });
      assert.strictEqual(rTeamInvite.status, 201);
      const memId = JSON.parse(rTeamInvite.text).data.member.id;

      const rTeamListB = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/team', {
        headers: { Authorization: `Bearer ${tokenB}` },
      });
      assert.strictEqual(rTeamListB.status, 200);
      assert.strictEqual(JSON.parse(rTeamListB.text).data.members.length, 0);

      const rTeamDel = await httpRequest(baseUrl, 'DELETE', `/api/v1/traffic-director/team/${memId}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rTeamDel.status, 200);
    });

    // ─────────────────────────────────────────────────────────────────────
    // CHECK 24: Phases 9-14 HTTP Matrix (Catalogs, Filter Lists, 16-Dim, Domains)
    // ─────────────────────────────────────────────────────────────────────
    await check('Catalog Options & Geo Search API (Authenticated + Counts)', async () => {
      const rCat = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/catalog/options', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rCat.status, 200);
      const cat = JSON.parse(rCat.text).data;
      assert.strictEqual(cat.counts.countries, 250);
      assert.ok(cat.counts.timezones >= 400);
      assert.ok(cat.counts.browsers >= 150);

      const rGeo = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/catalog/geo?type=city&country=IN&q=Mumbai', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rGeo.status, 200);
      assert.ok(JSON.parse(rGeo.text).data.items.some((x: any) => x.value === 'Mumbai'));

      const rOsmUnauth = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/catalog/osm-places?q=Connaught%20Place');
      assert.strictEqual(rOsmUnauth.status, 401);

      const origFetch = globalThis.fetch;
      try {
        (globalThis as any).fetch = async () => ({
          ok: true,
          json: async () => ({
            features: [
              { properties: { name: 'Connaught Place', city: 'New Delhi', country: 'India', countrycode: 'in', postcode: '110001' } },
            ],
          }),
        });
        const rOsm = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/catalog/osm-places?q=Connaught%20Place', {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        assert.strictEqual(rOsm.status, 200);
        const osmItems = JSON.parse(rOsm.text).data.items;
        assert.ok(osmItems.some((x: any) => x.meta?.postcode === '110001'));
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    await check('Reusable Global Filter Lists CRUD & Cross-Tenant Isolation', async () => {
      const rBadIp = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/filter-lists', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Bad CIDR', listType: 'BLACKLIST', ips: ['999.999.0.1'] },
      });
      assert.strictEqual(rBadIp.status, 400);

      const rCreate = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/filter-lists', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { name: 'Office Team', label: 'QA', listType: 'ALLOWLIST', ips: ['203.0.113.5'] },
      });
      assert.strictEqual(rCreate.status, 201);
      const listId = JSON.parse(rCreate.text).data.list.id;

      // Cross-tenant attach attempt by Tenant B to Tenant A's filter list or link -> 403/400
      const rCrossAttach = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/filter-lists', {
        headers: { Authorization: `Bearer ${tokenB}` },
        body: { filterListIds: [listId] },
      });
      assert.ok([400, 403].includes(rCrossAttach.status));

      // Tenant A attach & delete
      const rAttach = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/filter-lists', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: { filterListIds: [listId] },
      });
      assert.strictEqual(rAttach.status, 200);

      const rDel = await httpRequest(baseUrl, 'DELETE', `/api/v1/traffic-director/filter-lists/${listId}`, {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rDel.status, 200);
    });

    await check('16-Dimension Statistics Endpoint + Domains List Scoping', async () => {
      const rDim = await httpRequest(baseUrl, 'GET', '/api/v1/traffic-director/links/link_a_1/analytics/dimension?dim=brands', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rDim.status, 200);
      const dimData = JSON.parse(rDim.text).data;
      assert.strictEqual(dimData.dimension, 'brands');
      assert.strictEqual(dimData.availableDimensions.length, 16);

      const rDomList = await httpRequest(baseUrl, 'GET', '/api/v1/domains', {
        headers: { Authorization: `Bearer ${tokenA}` },
      });
      assert.strictEqual(rDomList.status, 200);
      assert.ok(Array.isArray(JSON.parse(rDomList.text).data.domains));
    });

    await check('Split Group 100% Cap Validation + Per-Rule Hosted HTML Signing', async () => {
      // Seed split rules totaling 100% on link_a_1 mock, attempt creating an extra 50% rule -> 400
      const linkA = mockLinksStore.get('link_a_1');
      linkA.rules.push({
        id: 'rule_split_existing',
        linkId: 'link_a_1',
        name: 'Existing 60%',
        priority: 0,
        isActive: true,
        splitGroup: 'g_http',
        weight: 60,
        destinationUrl: 'https://offer.example.com/a',
        actionType: 'redirect_302',
        conditions: [],
      });

      const rOverflow = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/rules', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          name: 'Overflow 50%',
          destinationUrl: 'https://offer.example.com/b',
          splitGroup: 'g_http',
          weight: 50,
          conditions: [],
        },
      });
      assert.strictEqual(rOverflow.status, 400, 'Must reject split rule exceeding 100%');

      const rHostedCreate = await httpRequest(baseUrl, 'POST', '/api/v1/traffic-director/links/link_a_1/rules', {
        headers: { Authorization: `Bearer ${tokenA}` },
        body: {
          name: 'Controller Hosted Offer Rule',
          targetSourceMode: 'hosted_html',
          targetHtml: '<html><body>Controller Created Hosted Offer</body></html>',
          actionType: 'proxy_target_offer',
          weight: 50,
          splitGroup: 'g_hosted_create',
          conditions: [],
        },
      });
      assert.strictEqual(rHostedCreate.status, 201, 'Controller createRule must accept hosted_html without destinationUrl');
      assert.strictEqual(JSON.parse(rHostedCreate.text).data?.rule?.targetSourceMode, 'hosted_html');

      // Evaluate pre-warmed hosted_html rule link via /evaluate/:slug + signed /r/_proxy/rule/:slug/:ruleId
      const rEvalHosted = await httpRequest(baseUrl, 'POST', '/r/evaluate/hosted-rule-link', {
        body: {
          ip: '103.21.125.44',
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148 Safari/604.1',
          referrer: 'https://l.instagram.com/',
        },
      });
      assert.strictEqual(rEvalHosted.status, 200);
      const evalJson = JSON.parse(rEvalHosted.text);
      assert.strictEqual(evalJson.route, 'target');
      assert.strictEqual(evalJson.targetSourceMode, 'hosted_html');
      assert.ok(evalJson.targetHostedUrl?.includes('/_proxy/rule/hosted-rule-link/r_hosted_200'));

      const signedPath = new URL(evalJson.targetHostedUrl).pathname + new URL(evalJson.targetHostedUrl).search;
      const rFetchHosted = await httpRequest(baseUrl, 'GET', signedPath);
      assert.strictEqual(rFetchHosted.status, 200);
      assert.ok(rFetchHosted.text.includes('Hosted Offer 200 OK'));

      const rBadSig = await httpRequest(baseUrl, 'GET', '/r/_proxy/rule/hosted-rule-link/r_hosted_200?exp=9999999999999&sig=bad_sig');
      assert.strictEqual(rBadSig.status, 403);
    });

    await check('Public Creative Sanitizer API (/capabilities + /inspect + FFmpeg bitexact MP4 strip)', async () => {
      const rCaps = await httpRequest(baseUrl, 'GET', '/api/v1/public/creative-sanitizer/capabilities');
      assert.strictEqual(rCaps.status, 200);
      const capsJson = JSON.parse(rCaps.text).data;
      assert.strictEqual(capsJson.ffmpegAvailable, true);

      // Inspect endpoint on synthetic dirty JPEG -> detects EXIF + SHA-256
      const exifBody = Buffer.from('Exif\0\0Canon EOS R5 GPSLatitude 28.6', 'ascii');
      const segLen = exifBody.length + 2;
      const dirtyJpgBuf = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xe1, (segLen >> 8) & 0xff, segLen & 0xff]),
        exifBody,
        Buffer.from([0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]),
      ]);
      const inspectForm = new FormData();
      inspectForm.append('file', new Blob([dirtyJpgBuf], { type: 'image/jpeg' }), 'ad.jpg');
      const rInspect = await fetch(`${baseUrl}/api/v1/public/creative-sanitizer/inspect`, {
        method: 'POST',
        body: inspectForm,
      });
      assert.strictEqual(rInspect.status, 200);
      const inspectJson = (await rInspect.json()) as any;
      assert.strictEqual(inspectJson.data.metadata.format, 'jpeg');
      assert.strictEqual(inspectJson.data.metadata.hasExif, true);
      assert.strictEqual(inspectJson.data.metadata.hasGpsHint, true);

      // Invalid binary signature must fail with 400
      const badForm = new FormData();
      badForm.append('file', new Blob([Buffer.from('not-a-valid-video-payload-1234567890')]), 'fake.mp4');
      const rBad = await fetch(`${baseUrl}/api/v1/public/creative-sanitizer/sanitize-video`, {
        method: 'POST',
        body: badForm,
      });
      assert.strictEqual(rBad.status, 400);

      // Real FFmpeg generated dirty MP4 -> HTTP 200 clean MP4
      const { execFileSync } = require('child_process');
      const osMod = require('os');
      const fsMod = require('fs');
      const pathMod = require('path');
      const tmpDir = fsMod.mkdtempSync(pathMod.join(osMod.tmpdir(), 'td-http-san-'));
      try {
        const dirtyPath = pathMod.join(tmpDir, 'in.mp4');
        execFileSync(
          'ffmpeg',
          [
            '-y',
            '-f',
            'lavfi',
            '-i',
            'color=c=red:s=96x96:d=0.4',
            '-metadata',
            'title=DirtyHttpTest',
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            dirtyPath,
          ],
          { stdio: 'pipe' }
        );
        const mp4Bytes = fsMod.readFileSync(dirtyPath);
        const okForm = new FormData();
        okForm.append('file', new Blob([mp4Bytes], { type: 'video/mp4' }), 'dirty.mp4');
        okForm.append('config', JSON.stringify({ mode: 'manual', flip: 'horizontal', videoGrain: 3 }));
        const rOk = await fetch(`${baseUrl}/api/v1/public/creative-sanitizer/sanitize-video`, {
          method: 'POST',
          body: okForm,
        });
        assert.strictEqual(rOk.status, 200);
        assert.strictEqual(rOk.headers.get('x-td-after-clean'), 'true');
        assert.notStrictEqual(rOk.headers.get('x-td-before-sha256'), rOk.headers.get('x-td-after-sha256'));
        const outBuf = Buffer.from(await rOk.arrayBuffer());
        assert.ok(outBuf.length > 500 && outBuf.subarray(4, 8).toString('ascii') === 'ftyp');
      } finally {
        fsMod.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  } finally {
    server.close();
  }

  console.log('\n========================================================================');
  console.log(`  PHASE 7 MATRIX COMPLETE: ${passed}/${total} CHECKS PASSED                `);
  console.log('========================================================================\n');
}

main().catch((err) => {
  console.error('Fatal matrix runner error:', err);
  process.exit(1);
});
