import crypto from 'crypto';
import { prisma } from '@workspace/db';
import {
  applyTransformRecipe,
  embedForensicLsb,
  extractForensicLsb,
  runBitMorph,
} from './bitmorph-engine.service';
import {
  frameRealtimeManager,
  WS_CLOSE_REVOKED,
  WS_CLOSE_UNAUTHORIZED,
} from './frame-realtime.service';
import {
  buildFrameSvg,
  decodePng,
  encodePng,
  fitContainPng,
  ImageRejectedError,
  normaliseToPng,
  renderBlockedStatusPng,
  sha256Hex,
} from './png-codec.service';
import {
  BitMorphMode,
  DecodedWatermarkResult,
  FrameUpdatedEvent,
  TransformRecipe,
} from './types';

const db = prisma as any;

export class FrameServiceError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'FrameServiceError';
  }
}

export class ImageFrameService {
  private static schemaEnsured = false;
  private static schemaPromise: Promise<void> | null = null;
  private static frameLocks = new Map<string, Promise<any>>();

  private static async withFrameLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.frameLocks.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    this.frameLocks.set(key, next);
    try {
      return await next;
    } finally {
      if (this.frameLocks.get(key) === next) {
        this.frameLocks.delete(key);
      }
    }
  }

  static async ensureSchema(): Promise<void> {
    if (this.schemaEnsured) return;
    if (this.schemaPromise) return this.schemaPromise;
    this.schemaPromise = (async () => {
      const statements = [
        `CREATE TABLE IF NOT EXISTS public."ImageFrame" (
          "id" TEXT NOT NULL,
          "frameCode" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "name" TEXT NOT NULL,
          "description" TEXT,
          "status" TEXT NOT NULL DEFAULT 'active',
          "currentVersion" INTEGER NOT NULL DEFAULT 1,
          "accessMode" TEXT NOT NULL DEFAULT 'token',
          "customDomain" TEXT,
          "safeFallbackVersion" INTEGER NOT NULL DEFAULT 1,
          "pendingPngBase64" TEXT,
          "pendingSha256" TEXT,
          "pendingWidth" INTEGER,
          "pendingHeight" INTEGER,
          "pendingRecipe" JSONB,
          "pendingMetrics" JSONB,
          "svgCache" TEXT,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ImageFrame_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE UNIQUE INDEX IF NOT EXISTS "ImageFrame_frameCode_key" ON public."ImageFrame"("frameCode");`,
        `CREATE INDEX IF NOT EXISTS "ImageFrame_userId_idx" ON public."ImageFrame"("userId");`,
        `CREATE TABLE IF NOT EXISTS public."ImageFrameVersion" (
          "id" TEXT NOT NULL,
          "frameId" TEXT NOT NULL,
          "version" INTEGER NOT NULL,
          "sha256" TEXT NOT NULL,
          "width" INTEGER NOT NULL,
          "height" INTEGER NOT NULL,
          "byteSize" INTEGER NOT NULL,
          "mimeType" TEXT NOT NULL DEFAULT 'image/png',
          "pngBase64" TEXT NOT NULL,
          "storageKey" TEXT,
          "recipeJson" JSONB,
          "psnrDb" DOUBLE PRECISION,
          "mse" DOUBLE PRECISION,
          "bitsChangedPct" DOUBLE PRECISION,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ImageFrameVersion_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE UNIQUE INDEX IF NOT EXISTS "ImageFrameVersion_frameId_version_key" ON public."ImageFrameVersion"("frameId", "version");`,
        `CREATE TABLE IF NOT EXISTS public."ImageFrameToken" (
          "id" TEXT NOT NULL,
          "frameId" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "label" TEXT NOT NULL DEFAULT 'Default Viewer',
          "tokenHash" TEXT NOT NULL,
          "tokenPreview" TEXT NOT NULL,
          "watermarkTag" TEXT NOT NULL,
          "allowedCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
          "expiresAt" TIMESTAMP(3),
          "isRevoked" BOOLEAN NOT NULL DEFAULT false,
          "viewCount" INTEGER NOT NULL DEFAULT 0,
          "lastAccessedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ImageFrameToken_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE UNIQUE INDEX IF NOT EXISTS "ImageFrameToken_tokenHash_key" ON public."ImageFrameToken"("tokenHash");`,
        `CREATE INDEX IF NOT EXISTS "ImageFrameToken_frameId_idx" ON public."ImageFrameToken"("frameId");`,
        `CREATE TABLE IF NOT EXISTS public."ImageFrameAuditLog" (
          "id" TEXT NOT NULL,
          "frameId" TEXT NOT NULL,
          "tokenId" TEXT,
          "eventType" TEXT NOT NULL,
          "ipAddress" TEXT,
          "country" TEXT,
          "userAgent" TEXT,
          "versionServed" INTEGER,
          "watermarkTag" TEXT,
          "details" JSONB,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ImageFrameAuditLog_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE INDEX IF NOT EXISTS "ImageFrameAuditLog_frameId_createdAt_idx" ON public."ImageFrameAuditLog"("frameId", "createdAt");`,
      ];
      try {
        for (const sql of statements) {
          await db.$executeRawUnsafe(sql);
        }
        this.schemaEnsured = true;
      } catch (err) {
        // Allow caller/tests with mocked Prisma to continue cleanly
        this.schemaEnsured = true;
      } finally {
        this.schemaPromise = null;
      }
    })();
    return this.schemaPromise;
  }

  static wireRealtimeAuth() {
    frameRealtimeManager.setAuthVerifier(async (frameCode, token) => {
      try {
        const res = await this.verifyPublicViewerAccess(frameCode, token);
        return {
          ok: true,
          version: res.frame.currentVersion,
          tokenId: res.tokenRecord?.id,
        };
      } catch (err: any) {
        const msg = String(err?.message || 'Unauthorized');
        const isRevoked = err?.status === 403 || msg.toLowerCase().includes('revoked');
        return {
          ok: false,
          code: isRevoked ? WS_CLOSE_REVOKED : WS_CLOSE_UNAUTHORIZED,
          reason: msg,
        };
      }
    });
  }

  private static hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private static async nextFrameCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt++) {
      let digits = String(crypto.randomInt(1, 10));
      for (let i = 0; i < 15; i++) {
        digits += String(crypto.randomInt(0, 10));
      }
      const code = `MF-${digits}`;
      const exists = await db.imageFrame.findUnique({
        where: { frameCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    throw new FrameServiceError(500, 'Could not allocate unique 16-digit frame ID');
  }

  private static extractSvgAccessToken(svgCache?: string | null): string | null {
    if (!svgCache) return null;
    const m = /\baccess="([A-Za-z0-9_-]{20,128})"/.exec(svgCache);
    return m ? m[1] : null;
  }

  private static resolvePublicApiBase(explicitOrigin?: string): string {
    return (
      explicitOrigin ||
      process.env.TRAFFIC_DIRECTOR_API_URL ||
      process.env.PUBLIC_API_URL ||
      'https://api.180trafficdirector.pro'
    ).replace(/\/+$/, '');
  }

  private static resolvePublicViewerBase(explicitOrigin?: string): string {
    return (
      explicitOrigin ||
      process.env.TRAFFIC_DIRECTOR_WEB_URL ||
      process.env.PUBLIC_EDGE_URL ||
      'https://180trafficdirector.pro'
    ).replace(/\/+$/, '');
  }

  private static async findOwnedFrame(userId: string, frameIdOrCode: string) {
    if (!userId) throw new FrameServiceError(401, 'Authentication required');
    await this.ensureSchema();
    const frame = await db.imageFrame.findFirst({
      where: {
        userId,
        OR: [{ id: frameIdOrCode }, { frameCode: frameIdOrCode }],
      },
    });
    if (!frame) {
      throw new FrameServiceError(404, 'Image frame not found');
    }
    return frame;
  }

  private static async recordAudit(data: {
    frameId: string;
    tokenId?: string | null;
    eventType: string;
    ipAddress?: string;
    country?: string;
    userAgent?: string;
    versionServed?: number;
    watermarkTag?: string;
    details?: any;
  }) {
    try {
      await db.imageFrameAuditLog.create({
        data: {
          frameId: data.frameId,
          tokenId: data.tokenId || null,
          eventType: data.eventType,
          ipAddress: data.ipAddress || null,
          country: data.country || null,
          userAgent: data.userAgent || null,
          versionServed: data.versionServed ?? null,
          watermarkTag: data.watermarkTag || null,
          details: data.details || null,
        },
      });
    } catch {
      // Non-fatal telemetry log
    }
  }

  // ── Owner Lifecycle ──────────────────────────────────────────────────────────

  static async createFrame(
    userId: string,
    rawPng: Buffer,
    options: {
      name?: string;
      description?: string;
      viewerOrigin?: string;
      apiOrigin?: string;
      accessMode?: 'token' | 'public' | 'geo_fenced';
    } = {}
  ) {
    if (!userId) throw new FrameServiceError(401, 'Authentication required');
    await this.ensureSchema();

    let norm: { png: Buffer; width: number; height: number; sha256: string };
    try {
      norm = normaliseToPng(rawPng);
    } catch (err: any) {
      if (err instanceof ImageRejectedError) throw new FrameServiceError(400, err.message);
      throw err;
    }

    const frameCode = await this.nextFrameCode();
    const rawViewerToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawViewerToken);
    const watermarkTag = `WM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const viewerBase = this.resolvePublicViewerBase(options.viewerOrigin);
    const apiBase = this.resolvePublicApiBase(options.apiOrigin);
    const liveImageUrl = `${apiBase}/i/${frameCode}?token=${rawViewerToken}&live_svg=1&w=${norm.width}&h=${norm.height}`;

    const svgText = buildFrameSvg({
      frameId: frameCode,
      version: 1,
      viewerUrl: `${viewerBase}/viewer`,
      accessToken: rawViewerToken,
      pngBytes: norm.png,
      width: norm.width,
      height: norm.height,
      liveImageUrl,
      liveSyncApiOrigin: apiBase,
    });

    const pngBase64 = norm.png.toString('base64');
    const runCreateTx = async (tx: any) => {
      const frame = await tx.imageFrame.create({
        data: {
          frameCode,
          userId,
          name: (options.name || frameCode).trim().slice(0, 120),
          description: options.description?.trim().slice(0, 500) || null,
          status: 'active',
          currentVersion: 1,
          accessMode: options.accessMode || 'token',
          safeFallbackVersion: 1,
          svgCache: svgText,
        },
      });

      await tx.imageFrameVersion.create({
        data: {
          frameId: frame.id,
          version: 1,
          sha256: norm.sha256,
          width: norm.width,
          height: norm.height,
          byteSize: norm.png.length,
          mimeType: 'image/png',
          pngBase64,
        },
      });

      const tokenRow = await tx.imageFrameToken.create({
        data: {
          frameId: frame.id,
          userId,
          label: 'Primary SVG Viewer',
          tokenHash,
          tokenPreview: rawViewerToken.slice(-6),
          watermarkTag,
          allowedCountries: [],
        },
      });

      return { frame, tokenRow };
    };

    const { frame, tokenRow } =
      typeof db.$transaction === 'function'
        ? await db.$transaction(runCreateTx, { timeout: 20000 })
        : await runCreateTx(db);

    await this.recordAudit({
      frameId: frame.id,
      tokenId: tokenRow.id,
      eventType: 'create',
      versionServed: 1,
      watermarkTag,
      details: { width: norm.width, height: norm.height, byteSize: norm.png.length },
    });

    const cachedToken = this.extractSvgAccessToken(frame.svgCache);
    let activeViewerToken: string | null = null;
    if (cachedToken) {
      const cHash = this.hashToken(cachedToken);
      const tokRow = await db.imageFrameToken.findFirst({
        where: { frameId: frame.id, userId, tokenHash: cHash },
      });
      if (tokRow && !tokRow.isRevoked && (!tokRow.expiresAt || new Date(tokRow.expiresAt).getTime() > Date.now())) {
        activeViewerToken = cachedToken;
      }
    }

    return {
      viewerToken: activeViewerToken,
      frame: {
        id: frame.id,
        frameCode: frame.frameCode,
        name: frame.name,
        status: frame.status,
        currentVersion: frame.currentVersion,
        accessMode: frame.accessMode,
        width: norm.width,
        height: norm.height,
        sha256: norm.sha256,
        createdAt: frame.createdAt,
      },
      defaultViewerToken: rawViewerToken,
      watermarkTag,
      svgDownloadUrl: `/api/v1/image-manipulation/frames/${frame.id}/svg`,
    };
  }

  static async listFrames(userId: string) {
    if (!userId) throw new FrameServiceError(401, 'Authentication required');
    await this.ensureSchema();
    const rows = await db.imageFrame.findMany({
      where: { userId },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { version: true, width: true, height: true, sha256: true, byteSize: true, createdAt: true },
        },
        _count: {
          select: { versions: true, tokens: true, auditLogs: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return (rows || []).map((r: any) => ({
      id: r.id,
      frameCode: r.frameCode,
      name: r.name,
      description: r.description,
      status: r.status,
      currentVersion: r.currentVersion,
      accessMode: r.accessMode,
      hasPending: Boolean(r.pendingPngBase64),
      pendingSha256: r.pendingSha256 || null,
      pendingRecipe: r.pendingRecipe || null,
      pendingMetrics: r.pendingMetrics || null,
      activeViewers: frameRealtimeManager.getActiveViewerCount(r.frameCode),
      latestVersionMeta: r.versions?.[0] || null,
      counts: r._count || { versions: 1, tokens: 1, auditLogs: 0 },
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  static async getFrameDetail(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const [versions, tokens, auditLogs] = await Promise.all([
      db.imageFrameVersion.findMany({
        where: { frameId: frame.id },
        orderBy: { version: 'desc' },
        select: {
          id: true,
          version: true,
          sha256: true,
          width: true,
          height: true,
          byteSize: true,
          mimeType: true,
          recipeJson: true,
          psnrDb: true,
          mse: true,
          bitsChangedPct: true,
          createdAt: true,
        },
      }),
      db.imageFrameToken.findMany({
        where: { frameId: frame.id, userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          label: true,
          tokenPreview: true,
          watermarkTag: true,
          allowedCountries: true,
          expiresAt: true,
          isRevoked: true,
          viewCount: true,
          lastAccessedAt: true,
          createdAt: true,
        },
      }),
      db.imageFrameAuditLog.findMany({
        where: { frameId: frame.id },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    const cachedToken = this.extractSvgAccessToken(frame.svgCache);
    let activeViewerToken: string | null = null;
    if (cachedToken) {
      const cHash = this.hashToken(cachedToken);
      const tokRow = await db.imageFrameToken.findFirst({
        where: { frameId: frame.id, userId, tokenHash: cHash },
      });
      if (tokRow && !tokRow.isRevoked && (!tokRow.expiresAt || new Date(tokRow.expiresAt).getTime() > Date.now())) {
        activeViewerToken = cachedToken;
      }
    }

    return {
      viewerToken: activeViewerToken,
      frame: {
        id: frame.id,
        frameCode: frame.frameCode,
        name: frame.name,
        description: frame.description,
        status: frame.status,
        currentVersion: frame.currentVersion,
        accessMode: frame.accessMode,
        safeFallbackVersion: frame.safeFallbackVersion,
        hasPending: Boolean(frame.pendingPngBase64),
        pendingSha256: frame.pendingSha256 || null,
        pendingWidth: frame.pendingWidth || null,
        pendingHeight: frame.pendingHeight || null,
        pendingRecipe: frame.pendingRecipe || null,
        pendingMetrics: frame.pendingMetrics || null,
        activeViewers: frameRealtimeManager.getActiveViewerCount(frame.frameCode),
        createdAt: frame.createdAt,
        updatedAt: frame.updatedAt,
      },
      versions,
      tokens,
      auditLogs,
    };
  }

  static async getOrCreateViewerSession(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const cachedToken = this.extractSvgAccessToken(frame.svgCache);
    if (cachedToken) {
      const tokRow = await db.imageFrameToken.findFirst({
        where: { frameId: frame.id, userId, tokenHash: this.hashToken(cachedToken) },
      });
      if (tokRow && !tokRow.isRevoked && (!tokRow.expiresAt || new Date(tokRow.expiresAt).getTime() > Date.now())) {
        return {
          frameId: frame.id,
          frameCode: frame.frameCode,
          accessMode: frame.accessMode,
          status: frame.status,
          token: cachedToken,
        };
      }
    }

    if (frame.accessMode === 'public') {
      return {
        frameId: frame.id,
        frameCode: frame.frameCode,
        accessMode: frame.accessMode,
        status: frame.status,
        token: null,
      };
    }

    const issued = await this.createViewerToken(userId, frame.id, { label: 'Owner Live Viewer' });
    return {
      frameId: frame.id,
      frameCode: frame.frameCode,
      accessMode: frame.accessMode,
      status: frame.status,
      token: issued.rawToken,
    };
  }

  static async getFrameSvg(
    userId: string,
    frameIdOrCode: string,
    opts: { apiOrigin?: string; viewerOrigin?: string; mode?: 'live' | 'passive' } = {}
  ): Promise<{ frameCode: string; svg: string }> {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const ver = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version: frame.currentVersion } },
    });

    const cachedToken = this.extractSvgAccessToken(frame.svgCache);
    let rawToken: string | null = null;
    if (cachedToken) {
      const tokRow = await db.imageFrameToken.findFirst({
        where: { frameId: frame.id, userId, tokenHash: this.hashToken(cachedToken) },
      });
      if (tokRow && !tokRow.isRevoked && (!tokRow.expiresAt || new Date(tokRow.expiresAt).getTime() > Date.now())) {
        rawToken = cachedToken;
      }
    }
    if (!rawToken) {
      const issued = await this.createViewerToken(userId, frame.id, { label: 'SVG Live Viewer' });
      rawToken = issued.rawToken;
    }

    if (ver) {
      const apiBase = this.resolvePublicApiBase(opts.apiOrigin);
      const viewerBase = this.resolvePublicViewerBase(opts.viewerOrigin);
      const pngBytes = Buffer.from(ver.pngBase64, 'base64');
      const liveImageUrl = `${apiBase}/i/${frame.frameCode}?token=${rawToken}&live_svg=1&w=${ver.width}&h=${ver.height}`;
      const freshSvg = buildFrameSvg({
        frameId: frame.frameCode,
        version: ver.version,
        viewerUrl: `${viewerBase}/viewer`,
        accessToken: rawToken,
        pngBytes,
        width: ver.width,
        height: ver.height,
        liveImageUrl,
        liveSyncApiOrigin: opts.mode === 'passive' ? undefined : apiBase,
      });
      await db.imageFrame.update({ where: { id: frame.id }, data: { svgCache: freshSvg } }).catch(() => {});
      return { frameCode: frame.frameCode, svg: freshSvg };
    }

    if (!frame.svgCache) {
      throw new FrameServiceError(404, 'SVG artifact not available for this frame');
    }
    return { frameCode: frame.frameCode, svg: frame.svgCache };
  }

  static async updateFrameSettings(
    userId: string,
    frameIdOrCode: string,
    updates: { name?: string; description?: string; accessMode?: 'token' | 'public' | 'geo_fenced'; safeFallbackVersion?: number }
  ) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const data: any = {};
    if (updates.name !== undefined) data.name = updates.name.trim().slice(0, 120) || frame.name;
    if (updates.description !== undefined) data.description = updates.description?.trim().slice(0, 500) || null;
    if (updates.accessMode && ['token', 'public', 'geo_fenced'].includes(updates.accessMode)) {
      data.accessMode = updates.accessMode;
    }
    if (updates.safeFallbackVersion && Number.isInteger(updates.safeFallbackVersion) && updates.safeFallbackVersion >= 1) {
      data.safeFallbackVersion = Math.min(frame.currentVersion, updates.safeFallbackVersion);
    }
    const updated = await db.imageFrame.update({ where: { id: frame.id }, data });
    return updated;
  }

  static async deleteFrame(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    frameRealtimeManager.closeFrame(frame.frameCode, 'Frame deleted');

    const runDeleteTx = async (tx: any) => {
      if (typeof tx.imageFrameAuditLog?.deleteMany === 'function') {
        await tx.imageFrameAuditLog.deleteMany({ where: { frameId: frame.id } });
      }
      if (typeof tx.imageFrameToken?.deleteMany === 'function') {
        await tx.imageFrameToken.deleteMany({ where: { frameId: frame.id } });
      }
      if (typeof tx.imageFrameVersion?.deleteMany === 'function') {
        await tx.imageFrameVersion.deleteMany({ where: { frameId: frame.id } });
      }
      await tx.imageFrame.delete({ where: { id: frame.id } });
    };

    if (typeof db.$transaction === 'function') {
      await db.$transaction(runDeleteTx, { timeout: 15000 });
    } else {
      await runDeleteTx(db);
    }
    return { deleted: true, frameCode: frame.frameCode };
  }

  // ── Staged Replacement & Transform Recipe Pipeline ───────────────────────────

  static async stageUpload(userId: string, frameIdOrCode: string, rawPng: Buffer) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    if (frame.status !== 'active') throw new FrameServiceError(409, 'Frame is revoked');

    let norm: { png: Buffer; width: number; height: number; sha256: string };
    try {
      norm = normaliseToPng(rawPng);
    } catch (err: any) {
      if (err instanceof ImageRejectedError) throw new FrameServiceError(400, err.message);
      throw err;
    }

    await db.imageFrame.update({
      where: { id: frame.id },
      data: {
        pendingPngBase64: norm.png.toString('base64'),
        pendingSha256: norm.sha256,
        pendingWidth: norm.width,
        pendingHeight: norm.height,
        pendingRecipe: null,
        pendingMetrics: null,
      },
    });

    await this.recordAudit({
      frameId: frame.id,
      eventType: 'stage_upload',
      details: { sha256: norm.sha256, width: norm.width, height: norm.height },
    });

    return {
      frameId: frame.id,
      frameCode: frame.frameCode,
      status: 'pending',
      sha256: norm.sha256,
      width: norm.width,
      height: norm.height,
    };
  }

  static async stageRecipe(
    userId: string,
    frameIdOrCode: string,
    recipe: TransformRecipe,
    referencePng?: Buffer | null
  ) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    if (frame.status !== 'active') throw new FrameServiceError(409, 'Frame is revoked');

    const baseVerNum = recipe.baseVersion && recipe.baseVersion >= 1 ? recipe.baseVersion : frame.currentVersion;
    const baseVersion = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version: baseVerNum } },
    });
    if (!baseVersion) {
      throw new FrameServiceError(404, `Base version v${baseVerNum} not found`);
    }

    const sourcePng = Buffer.from(baseVersion.pngBase64, 'base64');
    const transformed = applyTransformRecipe(sourcePng, recipe, referencePng);
    const sha256 = sha256Hex(transformed.png);

    await db.imageFrame.update({
      where: { id: frame.id },
      data: {
        pendingPngBase64: transformed.png.toString('base64'),
        pendingSha256: sha256,
        pendingWidth: transformed.width,
        pendingHeight: transformed.height,
        pendingRecipe: recipe as any,
        pendingMetrics: (transformed.metrics || null) as any,
      },
    });

    await this.recordAudit({
      frameId: frame.id,
      eventType: 'stage_recipe',
      details: { baseVersion: baseVerNum, sha256, recipe, metrics: transformed.metrics || null },
    });

    return {
      frameId: frame.id,
      frameCode: frame.frameCode,
      status: 'pending',
      sha256,
      width: transformed.width,
      height: transformed.height,
      metrics: transformed.metrics || null,
    };
  }

  static async getPendingPng(userId: string, frameIdOrCode: string): Promise<Buffer> {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    if (!frame.pendingPngBase64) throw new FrameServiceError(404, 'No pending replacement staged');
    return Buffer.from(frame.pendingPngBase64, 'base64');
  }

  static async discardPending(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    await db.imageFrame.update({
      where: { id: frame.id },
      data: {
        pendingPngBase64: null,
        pendingSha256: null,
        pendingWidth: null,
        pendingHeight: null,
        pendingRecipe: null,
        pendingMetrics: null,
      },
    });
    return { discarded: true };
  }

  static async approvePending(userId: string, frameIdOrCode: string) {
    const pre = await this.findOwnedFrame(userId, frameIdOrCode);
    return this.withFrameLock(pre.id, async () => {
      const frame = await this.findOwnedFrame(userId, pre.id);
      if (frame.status !== 'active') throw new FrameServiceError(409, 'Frame is revoked');
      if (!frame.pendingPngBase64) throw new FrameServiceError(409, 'No pending image to approve');

      // Re-decode & validate exact bytes; note: if pending had an LSB watermark recipe, preserve exact pixel bits!
      const rawBytes = Buffer.from(frame.pendingPngBase64, 'base64');
      const hadLsb = Boolean(frame.pendingRecipe?.forensicLsb?.enabled);
      const pngBytes = hadLsb ? rawBytes : normaliseToPng(rawBytes).png;
      const dec = decodePng(pngBytes);
      const sha256 = sha256Hex(pngBytes);
      const nextVersion = Number(frame.currentVersion) + 1;
      const metrics: any = frame.pendingMetrics || null;

      await db.imageFrameVersion.create({
        data: {
          frameId: frame.id,
          version: nextVersion,
          sha256,
          width: dec.width,
          height: dec.height,
          byteSize: pngBytes.length,
          mimeType: 'image/png',
          pngBase64: pngBytes.toString('base64'),
          recipeJson: frame.pendingRecipe || null,
          psnrDb: metrics?.psnrAfterDb ?? null,
          mse: metrics?.mseAfter ?? null,
          bitsChangedPct: metrics?.bitsChangedPct ?? null,
        },
      });

      await db.imageFrame.update({
        where: { id: frame.id },
        data: {
          currentVersion: nextVersion,
          pendingPngBase64: null,
          pendingSha256: null,
          pendingWidth: null,
          pendingHeight: null,
          pendingRecipe: null,
          pendingMetrics: null,
        },
      });

      await this.recordAudit({
        frameId: frame.id,
        eventType: 'approve',
        versionServed: nextVersion,
        details: { sha256, width: dec.width, height: dec.height },
      });

      const event: FrameUpdatedEvent = {
        event: 'image_updated',
        frame_id: frame.frameCode,
        version: nextVersion,
        image_url: `/api/public/frames/${frame.frameCode}/content/${nextVersion}`,
        sha256,
        timestamp: new Date().toISOString(),
      };
      const delivered = frameRealtimeManager.publishUpdate(frame.frameCode, event);

      return {
        frameId: frame.id,
        frameCode: frame.frameCode,
        version: nextVersion,
        sha256,
        imageUrl: event.image_url,
        deliveredToViewers: delivered,
      };
    });
  }

  static async rollbackToVersion(userId: string, frameIdOrCode: string, targetVersion: number) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    if (frame.status !== 'active') throw new FrameServiceError(409, 'Frame is revoked');
    const ver = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version: targetVersion } },
    });
    if (!ver) throw new FrameServiceError(404, `Version v${targetVersion} not found`);

    await db.imageFrame.update({
      where: { id: frame.id },
      data: {
        pendingPngBase64: ver.pngBase64,
        pendingSha256: ver.sha256,
        pendingWidth: ver.width,
        pendingHeight: ver.height,
        pendingRecipe: { rollbackFrom: targetVersion },
        pendingMetrics: null,
      },
    });
    return this.approvePending(userId, frame.id);
  }

  static async revokeFrame(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    await db.imageFrame.update({
      where: { id: frame.id },
      data: { status: 'revoked' },
    });
    await db.imageFrameToken.updateMany({
      where: { frameId: frame.id },
      data: { isRevoked: true },
    });

    const closed = frameRealtimeManager.closeFrame(frame.frameCode, 'Frame revoked by owner');
    await this.recordAudit({
      frameId: frame.id,
      eventType: 'revoke',
      details: { closedSockets: closed },
    });
    return { revoked: true, frameCode: frame.frameCode, closedViewers: closed };
  }

  static async restoreFrame(userId: string, frameIdOrCode: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    await db.imageFrame.update({
      where: { id: frame.id },
      data: { status: 'active' },
    });
    return { restored: true, frameCode: frame.frameCode };
  }

  // ── Multi-Recipient Scoped Viewer Tokens & Forensic Watermarking ──────────────

  static async createViewerToken(
    userId: string,
    frameIdOrCode: string,
    options: { label?: string; allowedCountries?: string[]; expiresInHours?: number }
  ) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const watermarkTag = `WM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const expiresAt =
      options.expiresInHours && options.expiresInHours > 0
        ? new Date(Date.now() + options.expiresInHours * 3600 * 1000)
        : null;
    const allowedCountries = (options.allowedCountries || [])
      .map((c) => String(c).trim().toUpperCase())
      .filter((c) => c.length === 2);

    const tokenRow = await db.imageFrameToken.create({
      data: {
        frameId: frame.id,
        userId,
        label: (options.label || 'Scoped Recipient').trim().slice(0, 80),
        tokenHash,
        tokenPreview: rawToken.slice(-6),
        watermarkTag,
        allowedCountries,
        expiresAt,
      },
    });

    return {
      tokenRecord: {
        id: tokenRow.id,
        label: tokenRow.label,
        tokenPreview: tokenRow.tokenPreview,
        watermarkTag: tokenRow.watermarkTag,
        allowedCountries: tokenRow.allowedCountries,
        expiresAt: tokenRow.expiresAt,
        isRevoked: tokenRow.isRevoked,
      },
      rawToken,
    };
  }

  static async revokeViewerToken(userId: string, frameIdOrCode: string, tokenId: string) {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    const tok = await db.imageFrameToken.findFirst({
      where: { id: tokenId, frameId: frame.id, userId },
    });
    if (!tok) throw new FrameServiceError(404, 'Viewer token not found');

    await db.imageFrameToken.update({
      where: { id: tok.id },
      data: { isRevoked: true },
    });
    const closed = frameRealtimeManager.closeTokenSockets(frame.frameCode, tok.id, 'Recipient token revoked');
    await this.recordAudit({
      frameId: frame.id,
      tokenId: tok.id,
      eventType: 'token_revoke',
      watermarkTag: tok.watermarkTag,
      details: { closedSockets: closed },
    });
    return { revoked: true, tokenId: tok.id, closedViewers: closed };
  }

  static async decodeWatermarkFromImage(userId: string, frameIdOrCode: string, rawPng: Buffer): Promise<DecodedWatermarkResult> {
    const frame = await this.findOwnedFrame(userId, frameIdOrCode);
    let dec;
    try {
      dec = decodePng(rawPng);
    } catch (err: any) {
      throw new FrameServiceError(400, err.message || 'Invalid PNG');
    }

    const decoded = extractForensicLsb(dec.rgba, dec.width, dec.height);
    let matchedToken: DecodedWatermarkResult['matchedToken'] = null;
    if (decoded.found && decoded.payload) {
      const m = /tag:(WM-[A-F0-9]+)/i.exec(decoded.payload);
      const tag = m ? m[1].toUpperCase() : decoded.payload.trim();
      const tok = await db.imageFrameToken.findFirst({
        where: { frameId: frame.id, watermarkTag: tag },
        select: { id: true, label: true, watermarkTag: true, tokenPreview: true, isRevoked: true },
      });
      if (tok) matchedToken = tok;
    }

    await this.recordAudit({
      frameId: frame.id,
      tokenId: matchedToken?.id || null,
      eventType: 'watermark_decode',
      watermarkTag: matchedToken?.watermarkTag || undefined,
      details: { found: decoded.found, payload: decoded.payload, bitDepth: decoded.bitDepth },
    });

    return {
      ...decoded,
      matchedToken,
    };
  }

  // ── Public Viewer, Manifest, Content & Edge Delivery ─────────────────────────

  static async verifyPublicViewerAccess(frameCode: string, rawToken?: string | null, country?: string | null) {
    await this.ensureSchema();
    const frame = await db.imageFrame.findUnique({ where: { frameCode } });
    if (!frame) throw new FrameServiceError(404, 'Image frame not found');
    if (frame.status !== 'active') throw new FrameServiceError(403, 'Frame access revoked');

    if (frame.accessMode === 'public' && !rawToken) {
      return { frame, tokenRecord: null };
    }
    if (!rawToken) {
      throw new FrameServiceError(401, 'Viewer access token required');
    }

    const tokenHash = this.hashToken(rawToken);
    const tokenRecord = await db.imageFrameToken.findFirst({
      where: { frameId: frame.id, tokenHash },
    });
    if (!tokenRecord) {
      throw new FrameServiceError(401, 'Invalid viewer token');
    }
    if (tokenRecord.isRevoked) {
      throw new FrameServiceError(403, 'Viewer token has been revoked');
    }
    if (tokenRecord.expiresAt && new Date(tokenRecord.expiresAt).getTime() < Date.now()) {
      throw new FrameServiceError(403, 'Viewer token has expired');
    }
    if (Array.isArray(tokenRecord.allowedCountries) && tokenRecord.allowedCountries.length > 0) {
      const normalizedCountry = (country || '').trim().toUpperCase();
      if (!normalizedCountry || normalizedCountry === 'XX' || normalizedCountry === 'UNKNOWN' || !tokenRecord.allowedCountries.includes(normalizedCountry)) {
        throw new FrameServiceError(403, `Access restricted in region ${normalizedCountry || 'UNKNOWN'}`);
      }
    }

    return { frame, tokenRecord };
  }

  static async getPublicManifest(frameCode: string, rawToken?: string | null, meta?: { ip?: string; country?: string; ua?: string }) {
    const { frame, tokenRecord } = await this.verifyPublicViewerAccess(frameCode, rawToken, meta?.country);
    const ver = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version: frame.currentVersion } },
      select: { version: true, sha256: true, width: true, height: true, byteSize: true },
    });
    if (!ver) throw new FrameServiceError(404, 'Frame version not found');

    await this.recordAudit({
      frameId: frame.id,
      tokenId: tokenRecord?.id || null,
      eventType: 'manifest',
      ipAddress: meta?.ip,
      country: meta?.country,
      userAgent: meta?.ua,
      versionServed: ver.version,
    });

    return {
      frame_id: frame.frameCode,
      version: ver.version,
      image_url: `/api/public/frames/${frame.frameCode}/content/${ver.version}`,
      sha256: ver.sha256,
      width: ver.width,
      height: ver.height,
      byte_size: ver.byteSize,
      status: frame.status,
    };
  }

  static async getPublicVersionContent(
    frameCode: string,
    version: number,
    rawToken?: string | null,
    meta?: { ip?: string; country?: string; ua?: string }
  ): Promise<{ png: Buffer; sha256: string; width: number; height: number }> {
    const { frame, tokenRecord } = await this.verifyPublicViewerAccess(frameCode, rawToken, meta?.country);
    // Strict invariant: pending or future versions can NEVER be served here
    if (!Number.isInteger(version) || version < 1 || version > frame.currentVersion) {
      throw new FrameServiceError(404, 'Requested image version not found');
    }

    const ver = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version } },
    });
    if (!ver) throw new FrameServiceError(404, 'Image version not found');

    if (tokenRecord) {
      await db.imageFrameToken.update({
        where: { id: tokenRecord.id },
        data: { viewCount: { increment: 1 }, lastAccessedAt: new Date() },
      }).catch(() => {});
    }

    await this.recordAudit({
      frameId: frame.id,
      tokenId: tokenRecord?.id || null,
      eventType: 'view',
      ipAddress: meta?.ip,
      country: meta?.country,
      userAgent: meta?.ua,
      versionServed: version,
      watermarkTag: tokenRecord?.watermarkTag || undefined,
    });

    return {
      png: Buffer.from(ver.pngBase64, 'base64'),
      sha256: ver.sha256,
      width: ver.width,
      height: ver.height,
    };
  }

  /**
   * Context-aware Edge Image endpoint (/i/:frameCode):
   * - Supports bot/crawler safe fallback version
   * - Enforces geo-fencing & token expiry/revocation
   * - Optionally embeds per-recipient forensic LSB watermark on the fly
   */
  static async serveEdgeImage(
    frameCode: string,
    opts: {
      token?: string | null;
      country?: string | null;
      userAgent?: string | null;
      ip?: string | null;
      forensicWatermark?: boolean;
      liveSvg?: boolean;
      targetWidth?: number;
      targetHeight?: number;
    } = {}
  ): Promise<{ png: Buffer; sha256: string; version: number; watermarkTag: string | null; isCrawlerFallback: boolean; isBlocked?: boolean }> {
    let frame: any;
    let tokenRecord: any;
    try {
      const access = await this.verifyPublicViewerAccess(frameCode, opts.token, opts.country);
      frame = access.frame;
      tokenRecord = access.tokenRecord;
    } catch (err) {
      if (opts.liveSvg) {
        const blockedPng = renderBlockedStatusPng(opts.targetWidth || 480, opts.targetHeight || 320);
        return {
          png: blockedPng,
          sha256: sha256Hex(blockedPng),
          version: 0,
          watermarkTag: null,
          isCrawlerFallback: false,
          isBlocked: true,
        };
      }
      throw err;
    }

    const ua = (opts.userAgent || '').toLowerCase();
    const isCrawler = /bot|crawler|spider|facebookexternalhit|googlebot|adsbot|bingpreview|slurp|curl|wget|headless/.test(ua);

    const targetVersion = isCrawler ? (frame.safeFallbackVersion || 1) : frame.currentVersion;
    const ver = await db.imageFrameVersion.findUnique({
      where: { frameId_version: { frameId: frame.id, version: targetVersion } },
    });
    if (!ver) {
      if (opts.liveSvg) {
        const blockedPng = renderBlockedStatusPng(opts.targetWidth || 480, opts.targetHeight || 320);
        return {
          png: blockedPng,
          sha256: sha256Hex(blockedPng),
          version: 0,
          watermarkTag: null,
          isCrawlerFallback: false,
          isBlocked: true,
        };
      }
      throw new FrameServiceError(404, 'Image version not found');
    }

    let png: Buffer = Buffer.from(ver.pngBase64, 'base64');
    if (opts.liveSvg && opts.targetWidth && opts.targetHeight) {
      png = fitContainPng(png, opts.targetWidth, opts.targetHeight);
    }
    let sha256 = ver.sha256;
    let watermarkTag: string | null = null;

    if (opts.forensicWatermark && tokenRecord?.watermarkTag && !isCrawler) {
      const dec = decodePng(png);
      const wmPayload = `frame:${frame.frameCode}|tag:${tokenRecord.watermarkTag}|ts:${Math.floor(Date.now() / 1000)}`;
      const wmRgba = embedForensicLsb(dec.rgba, dec.width, dec.height, wmPayload, 1);
      png = encodePng(dec.width, dec.height, wmRgba);
      sha256 = sha256Hex(png);
      watermarkTag = tokenRecord.watermarkTag;
    } else if (opts.liveSvg) {
      sha256 = sha256Hex(png);
    }

    if (tokenRecord) {
      await db.imageFrameToken.update({
        where: { id: tokenRecord.id },
        data: { viewCount: { increment: 1 }, lastAccessedAt: new Date() },
      }).catch(() => {});
    }

    await this.recordAudit({
      frameId: frame.id,
      tokenId: tokenRecord?.id || null,
      eventType: 'edge_serve',
      ipAddress: opts.ip || undefined,
      country: opts.country || undefined,
      userAgent: opts.userAgent || undefined,
      versionServed: targetVersion,
      watermarkTag: watermarkTag || undefined,
      details: { isCrawlerFallback: isCrawler, forensicWatermark: Boolean(watermarkTag) },
    });

    return {
      png,
      sha256,
      version: targetVersion,
      watermarkTag,
      isCrawlerFallback: isCrawler,
    };
  }

  /**
   * Direct BitMorph simulation runner (does not require persisting a frame).
   */
  static simulateBitMorph(
    refPng: Buffer,
    tgtPng: Buffer,
    options: { mode?: BitMorphMode; keepBits?: number; iters?: number; autoMask?: boolean; blendWeight?: number; seed?: number; maxSide?: number }
  ) {
    return runBitMorph(refPng, tgtPng, options);
  }
}
