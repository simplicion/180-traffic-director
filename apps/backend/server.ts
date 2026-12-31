import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import axios from 'axios';
import dotenv from 'dotenv';
import path from 'path';
import { protect } from './src/middleware/auth';
import { getJwtSecret } from './src/config/secrets';
import trafficDirectorRoutes from './src/routes/traffic-director.routes';
import publicRoutingRoutes from './src/routes/public-routing.routes';
import creativeSanitizerRoutes from './src/routes/creative-sanitizer.routes';
import supportRoutes from './src/routes/support.routes';
import marketingRoutes from './src/routes/marketing.routes';
import { PublicRoutingController } from './src/controllers/public-routing.controller';
import {
  advertisingProtectedRoutes,
  advertisingPublicRoutes,
  formBuilderRoutes,
  developerFormsRoutes,
  websiteRoutes,
  mediaUploadRoutes,
  domainsRoutes,
  uploadDir,
} from './src/advertising';
import { TorExitSyncService, CapiTokenHealthService, CapiDispatcherService, DestinationHealthMonitorService, RedisRateLimitStore, StructuredLogger, generateRequestId, TrafficAnalyticsService, TrafficLinksService, TrafficDirectorBillingService, TrustedIpResolver } from '@workspace/traffic-director';
import { pingRedis, closeRedisConnections } from '@workspace/backend-infra';
import { FormCapiService } from '@workspace/advertising';
import { registerFormLinkedPixelBridge } from './src/advertising/forms/linked-pixel-bridge';
import { ImageFrameService, frameRealtimeManager } from '@workspace/image-manipulation';
import { imageProtectedRoutes, imagePublicRoutes } from './src/image-manipulation/image-manipulation.routes';
import { ImageManipulationController } from './src/image-manipulation/image-manipulation.controller';

// Load environment configuration
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// Dedicated Traffic Director Backend Server (User Scoped)
const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 2));
app.use((req, res, next) => {
  const requestId = generateRequestId(req.headers['x-request-id']);
  (req as any).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
});
const PORT = process.env.PORT || process.env.TD_PORT || process.env.TRAFFIC_DIRECTOR_PORT || 4005;

function isPlatformHostname(hostHeader: string): boolean {
  const cleanHost = hostHeader.toLowerCase().split(':')[0].trim();
  return (
    cleanHost === '180trafficdirector.pro' ||
    cleanHost === 'www.180trafficdirector.pro' ||
    cleanHost === 'api.180trafficdirector.pro' ||
    cleanHost === 'localhost' ||
    cleanHost === '127.0.0.1' ||
    cleanHost.endsWith('.onrender.com')
  );
}

function resolveTargetDashboardUrl(_req: express.Request): string {
  const webUrl = (process.env.TRAFFIC_DIRECTOR_WEB_URL || '').replace(/\/+$/, '');
  return `${webUrl}/traffic-director/links`;
}

// Basic security headers
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: false
}));

// CORS configuration supporting frontend apps, edge scripts, and landing pages
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or public script tags)
    if (!origin) return callback(null, true);
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-user-id',
    'x-company-id',
    'x-180-signature',
    'x-180-timestamp',
    'x-td-payment-signature',
    'x-td-payment-timestamp',
    'Range'
  ]
}));

// Request body parsers (bounded public hot-route 256kb limit; retain rawBody only for signed webhooks)
const PUBLIC_HOT_PATHS = ['/evaluate/', '/api/v1/traffic-director/evaluate/', '/pixel/', '/api/v1/traffic-director/pixel/', '/postback/', '/api/v1/traffic-director/postback/', '/api/v1/traffic-director/edge-telemetry/', '/tag/', '/api/v1/traffic-director/tag/'];
const isPublicHotPath = (url: string) => PUBLIC_HOT_PATHS.some((prefix) => url.startsWith(prefix));
const hotTextParser = express.text({ type: 'text/plain', limit: '256kb' });
const hotJsonParser = express.json({ limit: '256kb' });
const hotUrlParser = express.urlencoded({ extended: true, limit: '256kb' });
const defaultTextParser = express.text({ type: 'text/plain', limit: '1mb' });
const defaultJsonParser = express.json({
  limit: '25mb',
  verify: (req: any, _res, buf) => {
    if (typeof req.originalUrl === 'string' && (req.originalUrl.includes('webhook') || req.originalUrl.includes('asset-proxy'))) {
      req.rawBody = buf;
    }
  }
});
const defaultUrlParser = express.urlencoded({
  extended: true,
  limit: '25mb',
  verify: (req: any, _res, buf) => {
    if (typeof req.originalUrl === 'string' && (req.originalUrl.includes('webhook') || req.originalUrl.includes('asset-proxy'))) {
      req.rawBody = buf;
    }
  }
});
app.use((req, res, next) => (isPublicHotPath(req.originalUrl || '') ? hotTextParser(req, res, next) : defaultTextParser(req, res, next)));
app.use((req, res, next) => (isPublicHotPath(req.originalUrl || '') ? hotJsonParser(req, res, next) : defaultJsonParser(req, res, next)));
app.use((req, res, next) => (isPublicHotPath(req.originalUrl || '') ? hotUrlParser(req, res, next) : defaultUrlParser(req, res, next)));

// Health & Telemetry Status Check
app.get(['/health', '/status'], async (_req, res) => {
  const redis = await pingRedis();
  res.json({
    status: 'healthy',
    service: '180 Traffic Director Dedicated Edge Backend',
    port: PORT,
    workerPid: process.pid,
    timestamp: new Date().toISOString(),
    redis,
    ingestionQueue: TrafficAnalyticsService.getIngestionStats(),
    capiQueue: CapiDispatcherService.getQueueStats(),
  });
});

// Root Gateway Handler - Seamlessly redirects web browsers to Dashboard or serves Edge JSON
app.get(['/', '/dashboard', '/links', '/traffic-director'], (req, res, next) => {
  const host = (req.headers['x-forwarded-host'] as string) || (req.headers.host as string) || '';
  const isPlatformHost = isPlatformHostname(host);

  // If this request is arriving at root on a connected custom domain or platform subdomain (not the main platform landing host)
  if (!isPlatformHost && req.path === '/') {
    return PublicRoutingController.handleRedirect(req, res);
  }

  const targetDashboard = resolveTargetDashboardUrl(req);

  // Return JSON if requested via format=json, Accept header, or curl/API client
  const acceptsHtml = req.accepts('html');
  const wantsJson = req.query.format === 'json' || req.query.json === 'true' || req.headers.accept?.includes('application/json');

  if (wantsJson || !acceptsHtml) {
    return res.json({
      status: 'online',
      service: '180 Traffic Director Dedicated Edge Backend',
      version: '1.0.0',
      port: PORT,
      webAppUrl: targetDashboard,
      endpoints: {
        health: '/health',
        redirects: '/r/:slug',
        dynamicTags: '/tag/:slug.js',
        universalPixel: '/pixel/:slug.js',
        edgeEvaluate: '/evaluate/:slug',
        capiPixel: '/pixel/event',
        managementApi: '/api/v1/traffic-director'
      }
    });
  }

  // Instant browser redirect with high-fidelity splash page fallback
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="refresh" content="0; url=${targetDashboard}">
  <title>180 Traffic Director • Edge Gateway</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at 50% 20%, #1e1b4b 0%, #090a0f 80%);
      color: #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 20px;
    }
    .card {
      background: rgba(15, 23, 42, 0.75);
      border: 1px solid rgba(99, 102, 241, 0.25);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: 24px;
      padding: 40px;
      max-width: 480px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(99, 102, 241, 0.15);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 14px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: rgba(16, 185, 129, 0.15);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.3);
      margin-bottom: 20px;
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
    }
    h1 {
      font-size: 22px;
      font-weight: 800;
      margin: 0 0 12px 0;
      color: #ffffff;
      letter-spacing: -0.02em;
    }
    p {
      font-size: 13.5px;
      color: #94a3b8;
      line-height: 1.6;
      margin: 0 0 28px 0;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 13px 24px;
      background: #4f46e5;
      color: white;
      text-decoration: none;
      font-size: 13.5px;
      font-weight: 600;
      border-radius: 14px;
      transition: all 0.2s ease;
      box-shadow: 0 4px 14px rgba(79, 70, 229, 0.4);
    }
    .btn:hover {
      background: #4338ca;
      transform: translateY(-1px);
    }
    .footer-links {
      margin-top: 24px;
      padding-top: 20px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 11.5px;
      color: #64748b;
    }
    .footer-links a {
      color: #818cf8;
      text-decoration: none;
      margin: 0 8px;
    }
    .footer-links a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge"><span class="dot"></span> Edge Backend Active</div>
    <h1>180 Traffic Director</h1>
    <p>Dedicated Edge Routing & CAPI Decision Engine is running on port ${PORT}. Redirecting to your dashboard...</p>
    <a href="${targetDashboard}" class="btn">Open Web App Dashboard →</a>
    <div class="footer-links">
      <a href="/health">Health Endpoint</a> •
      <a href="/?format=json">JSON Specs</a>
    </div>
  </div>
  <script>
    setTimeout(function() {
      window.location.replace("${targetDashboard}");
    }, 400);
  </script>
</body>
</html>`);
});

// ─── Local Dev OAuth Token Issuer ───────────────────────────────────────────
// Disabled unless explicitly enabled outside production. Never expose this on a live server.
app.post('/oauth/dev-token', async (req, res) => {
  const devLoginEnabled = process.env.ENABLE_DEV_LOGIN === 'true' && process.env.NODE_ENV !== 'production';
  if (!devLoginEnabled) {
    return res.status(404).json({ success: false, error: 'Not found' });
  }
  try {
    const { prisma } = require('@workspace/db');
    const jwt = require('jsonwebtoken');
    const email = (process.env.DEV_LOGIN_EMAIL || '').trim();
    if (!email) {
      return res.status(500).json({ success: false, error: 'DEV_LOGIN_EMAIL is not configured in environment' });
    }
    
    let user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } }
    });

    if (!user) {
      try {
        user = await prisma.user.create({
          data: {
            email,
            name: 'Simplicion Admin',
            role: 'ADMIN',
          }
        });
      } catch (createErr: any) {
        if (createErr?.code === 'P2002') {
          await prisma.$executeRawUnsafe(
            `UPDATE "User" SET "deletedAt" = NULL, "isActive" = true WHERE LOWER(email) = LOWER($1)`,
            email
          ).catch(() => {});
          user = await prisma.user.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } }
          });
        }
        if (!user) {
          throw createErr;
        }
      }
    }

    const secret = getJwtSecret();
    const token = jwt.sign(
      { 
        id: user.id, 
        sub: user.id, 
        userId: user.id, 
        email: user.email, 
        role: user.role || 'admin' 
      },
      secret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (err: any) {
    console.error('[TrafficDirectorDevToken] Error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ─── 180 Core OAuth 2.0 Authorization Code Exchange (Server-to-Server) ─────
app.post(['/oauth/exchange', '/oauth/token', '/api/auth/exchange'], async (req, res) => {
  try {
    const { code, redirect_uri, code_verifier } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, error: 'Authorization code is required' });
    }

    const clientId = (process.env.TRAFFIC_DIRECTOR_CLIENT_ID || process.env.CLIENT_ID || '').trim();
    const clientSecret = (process.env.TRAFFIC_DIRECTOR_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      return res.status(500).json({ success: false, error: 'OAuth client credentials are not configured in environment' });
    }
    const defaultWebUrl = (process.env.TRAFFIC_DIRECTOR_WEB_URL || '').replace(/\/+$/, '');
    const redirectUri = redirect_uri || (defaultWebUrl ? `${defaultWebUrl}/callback` : '');

    // 1. Server-to-server exchange with 180 Core Auth Server
    const tokenPayload: any = {
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    };
    if (code_verifier) tokenPayload.code_verifier = code_verifier;

    const coreApiBase = (process.env.CORE_BACKEND_URL || process.env.AUTH_SERVER_URL || '').replace(/\/+$/, '');
    if (!coreApiBase) {
      return res.status(500).json({ success: false, error: 'Authentication service endpoint is not configured in environment' });
    }

    const coreRes = await axios.post(`${coreApiBase}/api/oauth/token`, tokenPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    const tokenData = coreRes.data;
    const profileUser = tokenData.user || {};
    const email = (profileUser.email || '').trim();
    if (!email) {
      return res.status(401).json({ success: false, error: 'Identity provider did not return an email for this account' });
    }

    // 2. Ensure user exists in dedicated 180trafficdirector_db
    const { prisma } = require('@workspace/db');
    let user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } }
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: profileUser.name || profileUser.username || '180 User',
          role: profileUser.role || 'ADMIN',
        }
      });
    }

    // 3. Issue edge access token
    const secret = getJwtSecret();
    const jwt = require('jsonwebtoken');
    const localToken = jwt.sign(
      {
        id: user.id,
        sub: user.id,
        userId: user.id,
        email: user.email,
        role: user.role || 'admin',
        coreSub: profileUser.sub || profileUser.id
      },
      secret,
      { expiresIn: '7d' }
    );

    return res.json({
      success: true,
      access_token: localToken,
      token: localToken,
      id_token: tokenData.id_token,
      core_access_token: tokenData.access_token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatarUrl: profileUser.picture || profileUser.avatarUrl
      }
    });
  } catch (err: any) {
    console.error('[OAuthExchange] Error:', err.response?.data || err.message);
    return res.status(500).json({
      success: false,
      error: err.response?.data?.error_description || err.response?.data?.error || err.message || 'Token exchange failed'
    });
  }
});

const edgeControlPlaneLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => TrustedIpResolver.resolve(req, { allowBodyIp: false }).ip || req.ip || 'unknown',
  skip: (req) => PublicRoutingController.verifyEdgeProxySecret(req),
  store: new RedisRateLimitStore('td:rl:edge-ctrl:'),
  message: { success: false, error: 'Too many edge control-plane probes.' },
});

const pixelIngestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.PIXEL_RATE_LIMIT_MAX || 6000),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => TrustedIpResolver.resolve(req, { allowBodyIp: false }).ip || req.ip || 'unknown',
  skip: (req) => PublicRoutingController.verifyEdgeProxySecret(req),
  store: new RedisRateLimitStore('td:rl:pixel:'),
  message: { success: false, error: 'Conversion ingestion rate limit exceeded.' },
});

const proxyRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.PROXY_RATE_LIMIT_MAX || 240),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => TrustedIpResolver.resolve(req, { allowBodyIp: false }).ip || req.ip || 'unknown',
  skip: (req) => PublicRoutingController.verifyEdgeProxySecret(req),
  store: new RedisRateLimitStore('td:rl:proxy:'),
  message: { success: false, error: 'Proxy streaming rate limit exceeded.' },
});

// ─── Public Edge Routing & Tag Generators ───────────────────────────────────
// Direct tag, evaluation, pixel event, and reverse proxy handlers
app.options('/evaluate/:slug', (_req, res) => res.status(200).end());
app.post('/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
app.all('/evaluate/:slug', (_req, res) => {
  res.setHeader('Allow', 'POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST with visitor payload.' });
});

app.options('/api/v1/traffic-director/evaluate/:slug', (_req, res) => res.status(200).end());
app.post('/api/v1/traffic-director/evaluate/:slug', PublicRoutingController.handleEdgeEvaluate);
app.get('/api/v1/traffic-director/edge-snapshot/:slug', edgeControlPlaneLimiter, PublicRoutingController.handleEdgeSnapshot);
app.get('/api/v1/traffic-director/edge-ip-intel', edgeControlPlaneLimiter, PublicRoutingController.handleEdgeIpIntel);
app.post('/api/v1/traffic-director/edge-telemetry/:slug', pixelIngestLimiter, PublicRoutingController.handleEdgeTelemetry);
app.all('/api/v1/traffic-director/evaluate/:slug', (_req, res) => {
  res.setHeader('Allow', 'POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST with visitor payload.' });
});

app.all('/tag/:slug', PublicRoutingController.handleDynamicTag);
app.all('/api/v1/traffic-director/tag/:slug', PublicRoutingController.handleDynamicTag);

app.options('/pixel/event', (_req, res) => res.status(200).end());
app.post('/pixel/event', pixelIngestLimiter, PublicRoutingController.handlePixelEvent);
app.get('/pixel/:slug', PublicRoutingController.handlePixelScript);
app.all('/postback/:slug', pixelIngestLimiter, PublicRoutingController.handleS2SPostback);
app.all('/api/v1/traffic-director/postback/:slug', pixelIngestLimiter, PublicRoutingController.handleS2SPostback);

app.options('/api/v1/traffic-director/pixel/event', (_req, res) => res.status(200).end());
app.post('/api/v1/traffic-director/pixel/event', pixelIngestLimiter, PublicRoutingController.handlePixelEvent);
app.get('/api/v1/traffic-director/pixel/:slug', PublicRoutingController.handlePixelScript);

app.all('/shield/:slug', PublicRoutingController.handleShieldRoute);
app.all('/api/v1/traffic-director/shield/:slug', PublicRoutingController.handleShieldRoute);

app.all('/stream-proxy', proxyRateLimiter, PublicRoutingController.handleProxyStream);
app.all('/api/v1/traffic-director/stream-proxy', proxyRateLimiter, PublicRoutingController.handleProxyStream);

app.all('/asset-proxy', proxyRateLimiter, PublicRoutingController.handleProxyAsset);
app.all('/api/v1/traffic-director/asset-proxy', proxyRateLimiter, PublicRoutingController.handleProxyAsset);

// Public redirect route /r/:slug
app.use('/r', publicRoutingRoutes);

// Static uploads for Website Builder & 180 Forms media (hardened against MIME sniffing / inline script execution)
app.use('/uploads', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'none'; script-src 'none'");
  next();
}, express.static(uploadDir));

// Serve external website form embed script from backend origin as well as Cloudflare Pages root
app.get('/form-embed.js', (_req, res) => {
  const candidatePaths = [
    path.resolve(__dirname, '../frontend/public/form-embed.js'),
    path.resolve(process.cwd(), '../frontend/public/form-embed.js'),
    path.resolve(process.cwd(), 'apps/frontend/public/form-embed.js'),
  ];
  const fs = require('fs');
  const found = candidatePaths.find((p) => fs.existsSync(p));
  if (!found) {
    return res.status(404).type('application/javascript').send('/* form-embed.js not found */');
  }
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  return res.sendFile(found);
});

registerFormLinkedPixelBridge();

// ─── Public 180 Forms, Headless Capture & Website Builder Resolution ────────
// These endpoints are unauthenticated and write to the DB (form submissions,
// lead captures), so they are throttled per-IP to blunt spam / enumeration /
// DoS. The core redirect path (/r/:slug) is deliberately NOT limited here.
const publicApiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 requests per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateLimitStore('td:rl:public:'),
  message: { success: false, error: 'Too many requests, please try again shortly.' },
});
// Public Image Frame Edge Delivery & Viewer APIs
app.get('/i/:frameCode', ImageManipulationController.edgeServeImage);
app.use('/api/public/frames', imagePublicRoutes);
app.use('/api/v1/public/creative-sanitizer', publicApiLimiter, creativeSanitizerRoutes);
app.use('/api/v1/marketing', marketingRoutes);

app.use(
  '/api/public',
  (req, res, next) => {
    if (
      req.method === 'POST' &&
      (/^\/forms\/[^/]+\/payment-confirmation$/.test(req.path) ||
        /^\/(?:forms\/)?offerings\/180pay-webhook$/.test(req.path))
    ) {
      return next();
    }
    return publicApiLimiter(req, res, next);
  },
  advertisingPublicRoutes
);

// ─── Authenticated Management API ───────────────────────────────────────────
app.use('/api/v1/traffic-director', protect, trafficDirectorRoutes);
app.use('/api/v1/support', protect, supportRoutes);
app.use('/api/v1/image-manipulation', protect, imageProtectedRoutes);
app.use('/api/v1/advertising', protect, advertisingProtectedRoutes);
app.use('/api/v1/developer/forms', protect, developerFormsRoutes);
app.use('/api/v1/domains', protect, domainsRoutes);
app.use('/api/forms', protect, formBuilderRoutes);
app.use('/api/websites', protect, websiteRoutes);
app.use('/api/files', protect, mediaUploadRoutes);
app.use('/api/v1/workspace-tools/storage', protect, mediaUploadRoutes);

// Compatibility endpoints used by 180 Forms & AI Drawer components
app.get('/api/users', protect, async (req: any, res) => {
  try {
    const userId = req.userId || req.user?.id;
    const { prisma } = require('@workspace/db');
    const user = userId
      ? await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, name: true, email: true, avatarUrl: true, role: true }
        })
      : null;
    return res.json({ success: true, users: user ? [user] : [], data: { users: user ? [user] : [] } });
  } catch (err: any) {
    return res.json({ success: true, users: [], data: { users: [] } });
  }
});

app.get('/api/v1/ai/status', protect, (_req, res) => {
  const configured = Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
  return res.json({
    success: true,
    configured,
    available: configured,
    provider: process.env.GEMINI_API_KEY ? 'gemini' : process.env.OPENAI_API_KEY ? 'openai' : null
  });
});

// Subpath and root fallback for connected custom domains and subdomains
app.all('*', (req, res, next) => {
  const host = (req.headers['x-forwarded-host'] as string) || (req.headers.host as string) || '';
  const isPlatformHost = isPlatformHostname(host);
  const isInternalPlatformPath =
    req.path.startsWith('/api/v1/') ||
    req.path.startsWith('/api/public') ||
    req.path.startsWith('/api/forms') ||
    req.path.startsWith('/api/websites') ||
    req.path.startsWith('/api/files') ||
    req.path === '/api/users' ||
    req.path.startsWith('/i/') ||
    req.path.startsWith('/ws/') ||
    req.path.startsWith('/uploads');

  if (!isPlatformHost && !isInternalPlatformPath) {
    return PublicRoutingController.handleRedirect(req, res);
  }
  next();
});

// 404 Fallback for unmapped routes
app.use((req, res) => {
  const targetDashboard = resolveTargetDashboardUrl(req);

  if (req.accepts('html')) {
    return res.status(404).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>404 • Not Found - 180 Traffic Director</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090a0f; color: #f1f5f9; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
    .card { background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 20px; padding: 36px; max-width: 460px; text-align: center; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 700; background: rgba(239, 68, 68, 0.15); color: #f87171; margin-bottom: 16px; }
    h1 { font-size: 20px; font-weight: 800; margin: 0 0 10px 0; color: #ffffff; }
    p { font-size: 13px; color: #94a3b8; line-height: 1.6; margin: 0 0 24px 0; }
    .btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 24px; background: #4f46e5; color: white; text-decoration: none; font-size: 13px; font-weight: 600; border-radius: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">404 Not Found</div>
    <h1>Endpoint Not Found</h1>
    <p>The requested route <code>${req.path}</code> was not found on the edge gateway.</p>
    <a href="${targetDashboard}" class="btn">Go to Dashboard →</a>
  </div>
</body>
</html>`);
  }

  return res.status(404).json({
    success: false,
    error: `Endpoint not found: ${req.method} ${req.path}`,
    availableEndpoints: ['/health', '/r/:slug', '/tag/:slug.js', '/evaluate/:slug', '/pixel/event', '/api/v1/traffic-director']
  });
});

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const statusCode = err?.status || 500;
  if (statusCode >= 500) {
    StructuredLogger.error(
      'http.unhandled_error',
      {
        requestId: (req as any)?.requestId,
        statusCode,
        errorCategory: 'INTERNAL_ERROR',
        method: req?.method,
        path: req?.path,
      },
      err?.message || 'Internal Server Error'
    );
  } else if (StructuredLogger.shouldSampleHotPath()) {
    StructuredLogger.warn(
      'http.client_error',
      {
        requestId: (req as any)?.requestId,
        statusCode,
        errorCategory: 'INVALID_REQUEST',
        method: req?.method,
        path: req?.path,
      },
      err?.message || 'Client Request Error'
    );
  }
  if (res.headersSent) {
    return next(err);
  }
  res.status(statusCode).json({
    success: false,
    error: err?.message || 'Internal Server Error',
    requestId: (req as any)?.requestId,
  });
});

const isMaintenanceWorker = !process.env.TD_CLUSTER_WORKER_INDEX || process.env.TD_CLUSTER_WORKER_INDEX === '0';

// Wire WebSocket Auth & Start Server
if (isMaintenanceWorker) {
  ImageFrameService.wireRealtimeAuth();
}
const httpServer = app.listen(Number(PORT), '0.0.0.0', 4096, () => {
  console.log(`\n================================================================`);
  console.log(` 🚀 180 TRAFFIC DIRECTOR DEDICATED BACKEND ONLINE (PID ${process.pid})`);
  console.log(` 🌐 Dedicated Edge Port: ${PORT}`);
  console.log(` 🛡️  Edge Public Redirects: /r/:slug`);
  console.log(` 🖼️  Remote Image Studio:   /api/v1/image-manipulation & /i/:frameCode`);
  console.log(` 📦 Dynamic Pixel Tags:   /tag/:slug.js`);
  console.log(` ⚡ CAPI Beacon Ingest:    /pixel/event`);
  console.log(` 🔑 Management API:       /api/v1/traffic-director`);
  console.log(`================================================================\n`);

  // Wire cross-worker Redis Pub/Sub invalidation & pre-warm Bloom/Tor/subscription state on every worker boot
  TrafficLinksService.ensureCrossWorkerInvalidation();
  TrafficDirectorBillingService.ensureCrossWorkerSubSync();
  PublicRoutingController.ensureCrossWorkerTagSync();
  TorExitSyncService.ensureCrossWorkerSync();
  TrafficLinksService.ensureBloomWarmed().catch(() => {});
  TorExitSyncService.hydrateFromRedis().catch(() => {});

  if (isMaintenanceWorker) {
    // Ensure Image Manipulation / MirrorFrame tables exist cleanly in Postgres
    ImageFrameService.ensureSchema().catch((e: any) => {
      console.warn('[ImageFrameService] Schema sync warning:', e?.message || e);
    });

    // Start background Tor exit node synchronization
    TorExitSyncService.syncTorExitNodes().catch((e: any) => {
      console.warn('[TorExitSync] Initial sync warning:', e.message);
    });

    // Ensure FormSubmission Meta CAPI columns exist cleanly in Postgres
    FormCapiService.ensureSubmissionCapiColumns().catch((e: any) => {
      console.warn('[FormCapiService] Column sync warning:', e?.message || e);
    });

    // Start daily CAPI access-token health sweep (expiry alerting)
    CapiTokenHealthService.startScheduledSweep();
    DestinationHealthMonitorService.startScheduledSweep();
    console.log(' 🩺 CAPI token-health & destination uptime sweeps scheduled');
  }
});
frameRealtimeManager.attachToServer(httpServer);

// Align HTTP keep-alive timeouts above Cloudflare/Render reverse-proxy pools (60s+)
httpServer.keepAliveTimeout = 65_000;
httpServer.headersTimeout = 66_000;
httpServer.requestTimeout = 30_000;

let isShuttingDown = false;
async function gracefulShutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[Shutdown] Received ${signal} — flushing buffered traffic logs...`);
  try {
    const drainResult = await Promise.race([
      Promise.all([
        TrafficAnalyticsService.flushBufferedLogs(),
        CapiDispatcherService.flushBufferedPixelLogs(),
      ]),
      new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 3_500)),
    ]);
    if (drainResult === 'timeout') {
      console.warn('[Shutdown] Flush drain budget (3.5s) exceeded; proceeding to close sockets.');
    } else {
      console.log(`[Shutdown] Flushed ${drainResult[0]} traffic log(s) and ${drainResult[1]} pixel log(s). Closing Redis & HTTP server.`);
    }
  } catch (err: any) {
    console.warn('[Shutdown] Error flushing buffered logs:', err?.message || err);
  }
  await closeRedisConnections().catch(() => {});
  httpServer.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5_000).unref?.();
}

process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
