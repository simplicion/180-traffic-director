import assert from 'assert';
import crypto from 'crypto';
import express from 'express';
import http from 'http';
import net from 'net';
import jwt from 'jsonwebtoken';
import { prisma } from '@workspace/db';
import {
  encodePng,
  extractForensicLsb,
  frameRealtimeManager,
  ImageFrameService,
  parseAndValidateFrameSvg,
  sha256Hex,
} from '@workspace/image-manipulation';
import { protect } from '../src/middleware/auth';
import { imageProtectedRoutes, imagePublicRoutes } from '../src/image-manipulation/image-manipulation.routes';
import { ImageManipulationController } from '../src/image-manipulation/image-manipulation.controller';

function makeTestPng(r: number, g: number, b: number, w = 80, h = 60): Buffer {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    rgba[o] = (r + (i % 40)) & 0xff;
    rgba[o + 1] = (g + (i % 30)) & 0xff;
    rgba[o + 2] = (b + (i % 20)) & 0xff;
    rgba[o + 3] = 255;
  }
  return encodePng(w, h, rgba);
}

/**
 * Lightweight deterministic in-memory Prisma adapter for ImageFrame models so E2E HTTP + WS tests
 * run reliably in isolated environments without requiring external DB network access.
 */
function installInMemoryImageDb() {
  const db = prisma as any;
  const frames: any[] = [];
  const versions: any[] = [];
  const tokens: any[] = [];
  const auditLogs: any[] = [];

  db.$executeRawUnsafe = async () => 0;
  db.$queryRawUnsafe = async () => [];
  db.$transaction = async (fn: any) => fn(db);
  db.user = {
    findFirst: async () => null,
    findUnique: async ({ where }: any) => {
      if (where?.id === 'user-owner-A') {
        return { id: 'user-owner-A', email: 'a@example.com', country: 'US', isActive: true, deletedAt: null };
      }
      if (where?.id === 'user-owner-B') {
        return { id: 'user-owner-B', email: 'b@example.com', country: 'US', isActive: true, deletedAt: null };
      }
      return null;
    },
  };

  const subs: Record<string, any> = {
    'user-owner-A': {
      id: 'sub-owner-a',
      userId: 'user-owner-A',
      planTier: 'PRO',
      maxLinks: 3,
      status: 'ACTIVE',
      amountCharged: 35,
      currency: 'USD',
      currentPeriodStart: new Date(),
      autoRenew: true,
    },
    'user-owner-B': {
      id: 'sub-owner-b',
      userId: 'user-owner-B',
      planTier: 'FREE',
      maxLinks: 0,
      status: 'INACTIVE',
      amountCharged: 0,
      currency: 'USD',
      currentPeriodStart: new Date(),
      autoRenew: false,
    },
  };

  db.trafficDirectorSubscription = {
    findUnique: async ({ where }: any) => subs[where?.userId] || null,
    create: async ({ data }: any) => {
      subs[data.userId] = { id: crypto.randomUUID(), ...data };
      return subs[data.userId];
    },
    update: async ({ where, data }: any) => {
      if (subs[where?.userId]) Object.assign(subs[where.userId], data);
      return subs[where?.userId] || null;
    },
    upsert: async ({ where, create, update }: any) => {
      if (subs[where?.userId]) {
        Object.assign(subs[where.userId], update);
        return subs[where.userId];
      }
      subs[create.userId] = { id: crypto.randomUUID(), ...create };
      return subs[create.userId];
    },
  };

  db.trafficLink = { count: async () => 0 };
  db.form = { count: async () => 0 };
  db.website = { count: async () => 0 };

  db.imageFrame = {
    findMany: async ({ where }: any = {}) => {
      return frames
        .filter((f) => !where?.userId || f.userId === where.userId)
        .map((f) => ({
          ...f,
          versions: versions.filter((v) => v.frameId === f.id).sort((a, b) => b.version - a.version),
          _count: {
            versions: versions.filter((v) => v.frameId === f.id).length,
            tokens: tokens.filter((t) => t.frameId === f.id).length,
            auditLogs: auditLogs.filter((a) => a.frameId === f.id).length,
          },
        }));
    },
    findFirst: async ({ where }: any) => {
      return (
        frames.find((f) => {
          if (where?.userId && f.userId !== where.userId) return false;
          if (where?.OR) {
            return where.OR.some((c: any) => (c.id && f.id === c.id) || (c.frameCode && f.frameCode === c.frameCode));
          }
          return true;
        }) || null
      );
    },
    findUnique: async ({ where }: any) => {
      return frames.find((f) => (where.id ? f.id === where.id : f.frameCode === where.frameCode)) || null;
    },
    create: async ({ data }: any) => {
      const row = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
      frames.push(row);
      return row;
    },
    update: async ({ where, data }: any) => {
      const f = frames.find((x) => x.id === where.id);
      if (!f) throw new Error('Not found');
      Object.assign(f, data, { updatedAt: new Date() });
      return f;
    },
    delete: async ({ where }: any) => {
      const idx = frames.findIndex((x) => x.id === where.id);
      if (idx >= 0) frames.splice(idx, 1);
      return { id: where.id };
    },
  };

  db.imageFrameVersion = {
    create: async ({ data }: any) => {
      const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
      versions.push(row);
      return row;
    },
    findUnique: async ({ where }: any) => {
      const key = where?.frameId_version;
      return versions.find((v) => v.frameId === key.frameId && v.version === key.version) || null;
    },
    findMany: async ({ where }: any) => {
      return versions.filter((v) => v.frameId === where.frameId).sort((a, b) => b.version - a.version);
    },
    deleteMany: async ({ where }: any) => {
      for (let i = versions.length - 1; i >= 0; i--) {
        if (versions[i].frameId === where.frameId) versions.splice(i, 1);
      }
      return { count: 1 };
    },
  };

  db.imageFrameToken = {
    create: async ({ data }: any) => {
      const row = {
        id: crypto.randomUUID(),
        isRevoked: false,
        viewCount: 0,
        lastAccessedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      tokens.push(row);
      return row;
    },
    findFirst: async ({ where }: any) => {
      return (
        tokens.find((t) => {
          if (where.id && t.id !== where.id) return false;
          if (where.frameId && t.frameId !== where.frameId) return false;
          if (where.userId && t.userId !== where.userId) return false;
          if (where.tokenHash && t.tokenHash !== where.tokenHash) return false;
          if (where.watermarkTag && t.watermarkTag !== where.watermarkTag) return false;
          return true;
        }) || null
      );
    },
    findMany: async ({ where }: any) => {
      return tokens.filter((t) => t.frameId === where.frameId && (!where.userId || t.userId === where.userId));
    },
    update: async ({ where, data }: any) => {
      const t = tokens.find((x) => x.id === where.id);
      if (t) {
        if (data.viewCount?.increment) t.viewCount += data.viewCount.increment;
        Object.entries(data).forEach(([k, v]) => {
          if (k !== 'viewCount') t[k] = v;
        });
      }
      return t;
    },
    updateMany: async ({ where, data }: any) => {
      tokens.filter((t) => t.frameId === where.frameId).forEach((t) => Object.assign(t, data));
      return { count: 1 };
    },
    deleteMany: async ({ where }: any) => {
      for (let i = tokens.length - 1; i >= 0; i--) {
        if (tokens[i].frameId === where.frameId) tokens.splice(i, 1);
      }
      return { count: 1 };
    },
  };

  db.imageFrameAuditLog = {
    create: async ({ data }: any) => {
      const row = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
      auditLogs.push(row);
      return row;
    },
    findMany: async ({ where }: any) => {
      return auditLogs.filter((a) => a.frameId === where.frameId);
    },
    deleteMany: async ({ where }: any) => {
      for (let i = auditLogs.length - 1; i >= 0; i--) {
        if (auditLogs[i].frameId === where.frameId) auditLogs.splice(i, 1);
      }
      return { count: 1 };
    },
  };
}

/**
 * Minimal RFC 6455 WebSocket test client over Node net/http to verify live WS push & close codes.
 */
function connectRawWsClient(port: number, path: string): Promise<{
  sendJson: (obj: any) => void;
  messages: any[];
  waitFor: (pred: (m: any) => boolean, timeoutMs?: number) => Promise<any>;
  waitForClose: (timeoutMs?: number) => Promise<number>;
  close: () => void;
}> {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13',
      },
    });

    req.on('upgrade', (_res, socket: net.Socket, head) => {
      const messages: any[] = [];
      let closeCode: number | null = null;
      let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);

      const parseFrames = () => {
        while (buf.length >= 2) {
          const opcode = buf[0] & 0x0f;
          let len = buf[1] & 0x7f;
          let off = 2;
          if (len === 126) {
            if (buf.length < 4) return;
            len = buf.readUInt16BE(2);
            off = 4;
          }
          if (buf.length < off + len) return;
          const payload = buf.subarray(off, off + len);
          buf = buf.subarray(off + len);
          if (opcode === 0x1) {
            try {
              messages.push(JSON.parse(payload.toString('utf8')));
            } catch {}
          } else if (opcode === 0x8) {
            closeCode = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
          }
        }
      };

      socket.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        parseFrames();
      });
      socket.on('close', () => {
        if (closeCode === null) closeCode = 1006;
      });
      parseFrames();

      const sendJson = (obj: any) => {
        const data = Buffer.from(JSON.stringify(obj), 'utf8');
        const mask = crypto.randomBytes(4);
        const hdr = Buffer.alloc(data.length < 126 ? 6 : 8);
        hdr[0] = 0x81;
        if (data.length < 126) {
          hdr[1] = 0x80 | data.length;
          mask.copy(hdr, 2);
        } else {
          hdr[1] = 0x80 | 126;
          hdr.writeUInt16BE(data.length, 2);
          mask.copy(hdr, 4);
        }
        const masked = Buffer.alloc(data.length);
        for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i % 4];
        socket.write(Buffer.concat([hdr, masked]));
      };

      const waitFor = (pred: (m: any) => boolean, timeoutMs = 4000) =>
        new Promise<any>((res, rej) => {
          const t0 = Date.now();
          const iv = setInterval(() => {
            const found = messages.find(pred);
            if (found) {
              clearInterval(iv);
              res(found);
            } else if (Date.now() - t0 > timeoutMs) {
              clearInterval(iv);
              rej(new Error('WS message timeout'));
            }
          }, 25);
        });

      const waitForClose = (timeoutMs = 4000) =>
        new Promise<number>((res, rej) => {
          const t0 = Date.now();
          const iv = setInterval(() => {
            if (closeCode !== null) {
              clearInterval(iv);
              res(closeCode);
            } else if (Date.now() - t0 > timeoutMs) {
              clearInterval(iv);
              rej(new Error('WS close timeout'));
            }
          }, 25);
        });

      resolve({
        sendJson,
        messages,
        waitFor,
        waitForClose,
        close: () => socket.destroy(),
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function run() {
  console.log('\n=== [E2E TEST] 180 Image Manipulation Live HTTP + WebSocket Simulation ===\n');

  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_180_image_lab';
  installInMemoryImageDb();
  ImageFrameService.wireRealtimeAuth();

  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.get('/i/:frameCode', ImageManipulationController.edgeServeImage);
  app.use('/api/public/frames', imagePublicRoutes);
  app.use('/api/v1/image-manipulation', protect, imageProtectedRoutes);

  const server = http.createServer(app);
  frameRealtimeManager.attachToServer(server);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as net.AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const ownerJwtA = jwt.sign({ userId: 'user-owner-A', email: 'a@example.com' }, process.env.JWT_SECRET);
  const ownerJwtB = jwt.sign({ userId: 'user-owner-B', email: 'b@example.com' }, process.env.JWT_SECRET);

  try {
    // 1. Auth enforcement & Frame creation
    const unauth = await fetch(`${baseUrl}/api/v1/image-manipulation/frames`);
    assert.strictEqual(unauth.status, 401, 'Management API must reject unauthenticated requests');

    const v1Png = makeTestPng(20, 90, 220, 96, 72);
    const createRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Promo Banner Live',
        imageBase64: `data:image/png;base64,${v1Png.toString('base64')}`,
        viewerOrigin: 'https://180trafficdirector.pro',
      }),
    });
    assert.strictEqual(createRes.status, 201);
    const created = (await createRes.json()).data;
    const frameId = created.frame.id;
    const frameCode = created.frame.frameCode;
    assert(/^MF-\d{16}$/.test(frameCode), `Expected 16-digit frameCode, got ${frameCode}`);
    console.log(`  [PASS] 1. Auth guard + Created 16-digit ${frameCode}`);

    // Free-tier billing gate verification (userId B with FREE inactive plan cannot create frame)
    const freeQuotaRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Blocked Free Frame',
        imageBase64: `data:image/png;base64,${v1Png.toString('base64')}`,
      }),
    });
    assert.strictEqual(freeQuotaRes.status, 403, 'FREE plan must be blocked from creating frames (403)');
    console.log('  [PASS] 1b. Subscription quota gate verified (FREE tier returns 403)');

    // 2. Strict User Isolation (userId B cannot access userId A's frame)
    const crossUser = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}`, {
      headers: { Authorization: `Bearer ${ownerJwtB}` },
    });
    assert.strictEqual(crossUser.status, 404, 'Cross-user frame access must return 404');
    console.log('  [PASS] 2. Strict userId isolation enforced (cross-user returns 404)');

    // 3. Download Live SVG & verify passive SVG passes zero-script whitelist
    const liveSvgRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/svg`, {
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    assert.strictEqual(liveSvgRes.status, 200);
    const liveSvgText = await liveSvgRes.text();
    assert(liveSvgText.includes('id="live-image"') && liveSvgText.includes('visibility="hidden"'), 'SVG live-image should stay hidden until script loads');
    assert(!liveSvgText.includes('href="http'), 'Static SVG must not embed an unguarded external <image href="http..."> that renders broken in offline/WhatsApp previews');
    assert(liveSvgText.includes('id="mf-live-sync"') && liveSvgText.includes('/ws/frames/'), 'SVG should embed WS live-sync script');

    const svgRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/svg?mode=passive`, {
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    assert.strictEqual(svgRes.status, 200);
    const svgText = await svgRes.text();
    const parsedSvg = parseAndValidateFrameSvg(svgText);
    assert.strictEqual(parsedSvg.frameId, frameCode);

    const vsRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/viewer-session`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    assert.strictEqual(vsRes.status, 200);
    const vsJson = (await vsRes.json()).data;
    assert.strictEqual(vsJson.frameCode, frameCode);
    assert(vsJson.token && vsJson.token.length >= 20, 'Viewer session should provide active token');
    console.log('  [PASS] 3. Live SVG generated/validated & owner viewer-session resolved');

    // 4. Issue Scoped Recipient Tokens (Viewer A + Viewer B + Geo-Fenced Viewer C)
    const tokARes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Recipient A' }),
    });
    const tokA = (await tokARes.json()).data;

    const tokBRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Recipient B' }),
    });
    const tokB = (await tokBRes.json()).data;

    const tokCRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Geo US Only', allowedCountries: ['US'] }),
    });
    const tokC = (await tokCRes.json()).data;

    // 5. Connect 2 Live WebSocket Viewers + 1 Bad-Token Rejection (4401)
    const badWs = await connectRawWsClient(port, `/ws/frames/${frameCode}`);
    badWs.sendJson({ type: 'auth', token: 'invalid-token-1234567890' });
    const badCode = await badWs.waitForClose();
    assert.strictEqual(badCode, 4401, 'Invalid WS token must close with 4401');

    const wsA = await connectRawWsClient(port, `/ws/frames/${frameCode}`);
    wsA.sendJson({ type: 'auth', token: tokA.rawToken });
    const subA = await wsA.waitFor((m) => m.event === 'subscribed');
    assert.strictEqual(subA.version, 1);

    const wsB = await connectRawWsClient(port, `/ws/frames/${frameCode}`);
    wsB.sendJson({ type: 'auth', token: tokB.rawToken });
    const subB = await wsB.waitFor((m) => m.event === 'subscribed');
    assert.strictEqual(subB.version, 1);
    console.log('  [PASS] 4-5. Bad WS rejected (4401); 2 concurrent WebSocket viewers subscribed');

    // 6. Stage Recipe (pixelate redaction + badge) -> verify isolation -> Approve -> live WS push + SHA-256
    const stageRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/stage-recipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipe: {
          adjustments: { brightness: 12 },
          redactRegions: [{ x: 20, y: 20, w: 50, h: 40, mode: 'pixelate', intensity: 10 }],
          watermark: { text: 'LIVE-V2', opacity: 0.75, position: 'bottom-right' },
        },
      }),
    });
    assert.strictEqual(stageRes.status, 202);

    const unapprovedFetch = await fetch(`${baseUrl}/api/public/frames/${frameCode}/content/2`, {
      headers: { Authorization: `Bearer ${tokA.rawToken}` },
    });
    assert.strictEqual(unapprovedFetch.status, 404, 'Staged pending version must not be served publicly');

    const [approveRes, approveRaceRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerJwtA}` },
      }),
      fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerJwtA}` },
      }),
    ]);
    const statuses = [approveRes.status, approveRaceRes.status].sort();
    assert.deepStrictEqual(statuses, [200, 409], 'Concurrent double-approve must serialize cleanly (one 200, one 409)');
    const winningApprove = approveRes.status === 200 ? approveRes : approveRaceRes;
    const approved = (await winningApprove.json()).data;
    assert.strictEqual(approved.version, 2);

    const [evA, evB] = await Promise.all([
      wsA.waitFor((m) => m.event === 'image_updated' && m.version === 2),
      wsB.waitFor((m) => m.event === 'image_updated' && m.version === 2),
    ]);
    assert.strictEqual(evA.sha256, approved.sha256);
    assert.strictEqual(evB.sha256, approved.sha256);

    const v2ContentRes = await fetch(`${baseUrl}${evA.image_url}`, {
      headers: { Authorization: `Bearer ${tokA.rawToken}` },
    });
    assert.strictEqual(v2ContentRes.status, 200);
    const v2Bytes = Buffer.from(await v2ContentRes.arrayBuffer());
    assert.strictEqual(sha256Hex(v2Bytes), approved.sha256);

    const v2NotMod = await fetch(`${baseUrl}${evA.image_url}`, {
      headers: { Authorization: `Bearer ${tokA.rawToken}`, 'If-None-Match': `"${approved.sha256}"` },
    });
    assert.strictEqual(v2NotMod.status, 304, 'Matching If-None-Match ETag should return 304');
    console.log('  [PASS] 6. Staged recipe isolated, double-approve serialized, pushed live, SHA-256 & 304 ETag verified');

    // 7. Edge Delivery: Geo-fence (explicit deny + missing country deny), Crawler Safe-Fallback (v1), and Forensic LSB Watermark Leak Trace
    const geoDenied = await fetch(`${baseUrl}/i/${frameCode}?token=${encodeURIComponent(tokC.rawToken)}`, {
      headers: { 'cf-ipcountry': 'IN', 'User-Agent': 'Mozilla/5.0' },
    });
    assert.strictEqual(geoDenied.status, 403, 'Geo-fenced token must block IN when restricted to US');

    const geoMissingDenied = await fetch(`${baseUrl}/i/${frameCode}?token=${encodeURIComponent(tokC.rawToken)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    assert.strictEqual(geoMissingDenied.status, 403, 'Geo-fenced token must block requests with missing/unknown country');

    const crawlerRes = await fetch(`${baseUrl}/i/${frameCode}?token=${encodeURIComponent(tokC.rawToken)}`, {
      headers: { 'cf-ipcountry': 'US', 'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' },
    });
    assert.strictEqual(crawlerRes.status, 200);
    assert.strictEqual(crawlerRes.headers.get('x-edge-safe-fallback'), 'true');
    assert.strictEqual(crawlerRes.headers.get('x-frame-version'), '1');

    const edgeWmRes = await fetch(`${baseUrl}/i/${frameCode}.png?token=${encodeURIComponent(tokA.rawToken)}&wm=1`, {
      headers: { 'User-Agent': 'Mozilla/5.0 Chrome/126.0' },
    });
    assert.strictEqual(edgeWmRes.status, 200);
    assert.strictEqual(edgeWmRes.headers.get('x-forensic-watermark'), tokA.tokenRecord.watermarkTag);
    const wmPngBytes = Buffer.from(await edgeWmRes.arrayBuffer());

    const shareRes = await fetch(`${baseUrl}/api/public/frames/${frameCode}/share?token=${encodeURIComponent(tokA.rawToken)}`);
    assert.strictEqual(shareRes.status, 200);
    const shareHtml = await shareRes.text();
    assert(shareHtml.includes('property="og:image"') && shareHtml.includes(`/i/${frameCode}.png`), 'Share card must emit og:image .png URL');

    const traceRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/decode-watermark`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: `data:image/png;base64,${wmPngBytes.toString('base64')}` }),
    });
    const traceJson = (await traceRes.json()).data;
    assert.strictEqual(traceJson.found, true);
    assert.strictEqual(traceJson.matchedToken.id, tokA.tokenRecord.id);
    console.log(`  [PASS] 7. Edge geo-fence, crawler safe-fallback, & forensic LSB leak tracer matched ${tokA.tokenRecord.watermarkTag}`);

    // 8. BitMorph Simulation API
    const elephantPng = makeTestPng(200, 210, 220, 96, 72);
    const bmRes = await fetch(`${baseUrl}/api/v1/image-manipulation/bitmorph/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceBase64: `data:image/png;base64,${elephantPng.toString('base64')}`,
        targetBase64: `data:image/png;base64,${v1Png.toString('base64')}`,
        mode: 'both',
        keepBits: 4,
        iters: 60,
        autoMask: true,
      }),
    });
    assert.strictEqual(bmRes.status, 200);
    const bmJson = (await bmRes.json()).data;
    assert(bmJson.metrics.psnrAfterDb > bmJson.metrics.psnrBeforeDb);
    assert.strictEqual(bmJson.metrics.eachTargetPixelUsedAtMostOnce, true);
    console.log(`  [PASS] 8. BitMorph API verified (PSNR ${bmJson.metrics.psnrBeforeDb} -> ${bmJson.metrics.psnrAfterDb} dB)`);

    // 9. Scoped Token Revocation (4403) + Global Kill Switch + Rollback
    await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/tokens/${tokA.tokenRecord.id}/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    const codeA = await wsA.waitForClose();
    assert.strictEqual(codeA, 4403, 'Revoked token WS must close with 4403');

    const manifestB = await fetch(`${baseUrl}/api/public/frames/${frameCode}/manifest`, {
      headers: { Authorization: `Bearer ${tokB.rawToken}` },
    });
    assert.strictEqual(manifestB.status, 200, 'Non-revoked Recipient B must stay active');

    const rbRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/rollback/1`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    const rbJson = (await rbRes.json()).data;
    assert.strictEqual(rbJson.version, 3);
    assert.strictEqual(rbJson.sha256, created.frame.sha256);

    await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    const codeB = await wsB.waitForClose();
    assert.strictEqual(codeB, 4403, 'Global frame revoke must close all remaining sockets with 4403');

    const revokedSvgPng = await fetch(`${baseUrl}/i/${frameCode}?token=${encodeURIComponent(tokB.rawToken)}&live_svg=1&w=96&h=72`);
    assert.strictEqual(revokedSvgPng.status, 200);
    assert.strictEqual(revokedSvgPng.headers.get('x-frame-status'), 'blocked');

    // Verify full delete + new 16-digit frame ID never collides/reuses deleted ID
    const delRes = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    assert.strictEqual(delRes.status, 200);
    const afterDelDetail = await fetch(`${baseUrl}/api/v1/image-manipulation/frames/${frameId}`, {
      headers: { Authorization: `Bearer ${ownerJwtA}` },
    });
    assert.strictEqual(afterDelDetail.status, 404);

    const create2Res = await fetch(`${baseUrl}/api/v1/image-manipulation/frames`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerJwtA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Second Frame After Delete',
        imageBase64: `data:image/png;base64,${v1Png.toString('base64')}`,
        viewerOrigin: 'https://180trafficdirector.pro',
      }),
    });
    assert.strictEqual(create2Res.status, 201);
    const frameCode2 = (await create2Res.json()).data.frame.frameCode;
    assert(/^MF-\d{16}$/.test(frameCode2), `Expected 16-digit ID, got ${frameCode2}`);
    assert.notStrictEqual(frameCode2, frameCode, 'Deleted frame ID must never be reused');

    console.log(`  [PASS] 9. Per-recipient revoke (4403), rollback v3, blocked live_svg, delete + unique 16-digit ${frameCode2} verified`);
    console.log('\nALL LIVE HTTP + WEBSOCKET E2E SIMULATION TESTS PASSED!\n');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
