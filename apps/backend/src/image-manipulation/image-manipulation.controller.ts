import { Request, Response } from 'express';
import {
  FrameServiceError,
  ImageFrameService,
  frameRealtimeManager,
  parseAndValidateFrameSvg,
  ImageRejectedError,
} from '@workspace/image-manipulation';
import { SignalExtractor, TrafficDirectorBillingService } from '@workspace/traffic-director';

function extractUserId(req: any): string {
  const uid = req.userId || req.user?.id;
  if (!uid) {
    throw new FrameServiceError(401, 'Authentication required');
  }
  return String(uid);
}

function extractBearerOrQueryToken(req: Request): string | null {
  const auth = req.headers.authorization || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  const q = req.query.token;
  if (typeof q === 'string' && q.trim()) return q.trim();
  return null;
}

function parseBase64Buffer(input?: string | null): Buffer | null {
  if (!input || typeof input !== 'string') return null;
  const cleaned = input.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleaned) return null;
  return Buffer.from(cleaned, 'base64');
}

function resolveStrictGeoCountry(req: Request, signals: { country?: string; ipAddress?: string }): string {
  const rawHeader =
    (req.headers['x-td-visitor-country'] as string) ||
    (req.headers['cf-ipcountry'] as string) ||
    (req.headers['x-country-code'] as string) ||
    (req.headers['x-geo-country'] as string) ||
    '';
  const hdr = rawHeader.trim().toUpperCase();
  if (hdr) {
    return hdr === 'XX' || hdr === 'T1' ? 'UNKNOWN' : hdr;
  }
  const ip = (signals.ipAddress || '').trim();
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'unknown') {
    return 'UNKNOWN';
  }
  return (signals.country || 'UNKNOWN').trim().toUpperCase();
}

function handleError(res: Response, err: any) {
  if (err instanceof FrameServiceError) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  if (err instanceof ImageRejectedError || err instanceof SyntaxError) {
    return res.status(400).json({ success: false, error: err.message });
  }
  console.error('[ImageManipulationController]', err);
  return res.status(500).json({ success: false, error: err?.message || 'Internal Server Error' });
}

function resolveRequestOrigin(req: Request): string | undefined {
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
  if (!host) return undefined;
  const protoHeader = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const proto = protoHeader.split(',')[0].trim();
  return `${proto}://${host.split(',')[0].trim()}`;
}

export class ImageManipulationController {
  // ── Owner Endpoints (/api/v1/image-manipulation/*) ───────────────────────────

  static async listFrames(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const frames = await ImageFrameService.listFrames(userId);
      return res.json({ success: true, data: frames });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async createFrame(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      await TrafficDirectorBillingService.assertCanCreateImageFrame(userId);
      const file = (req as any).file;
      const rawBuf: Buffer | null = file?.buffer || parseBase64Buffer(req.body?.imageBase64);
      if (!rawBuf) {
        return res.status(400).json({ success: false, error: 'PNG file or imageBase64 is required' });
      }
      const result = await ImageFrameService.createFrame(userId, rawBuf, {
        name: req.body?.name,
        description: req.body?.description,
        viewerOrigin: req.body?.viewerOrigin,
        apiOrigin: req.body?.apiOrigin || resolveRequestOrigin(req),
        accessMode: req.body?.accessMode,
      });
      return res.status(201).json({ success: true, data: result });
    } catch (err: any) {
      if (err?.message && String(err.message).includes('SUBSCRIPTION_REQUIRED')) {
        return res.status(403).json({
          success: false,
          code: 'SUBSCRIPTION_REQUIRED',
          error: String(err.message).replace(/^SUBSCRIPTION_REQUIRED:\s*/i, ''),
        });
      }
      return handleError(res, err);
    }
  }

  static async getFrameDetail(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const detail = await ImageFrameService.getFrameDetail(userId, String(req.params.frameId));
      return res.json({ success: true, data: detail });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getFrameSvg(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const viewerOrigin = typeof req.query.viewerOrigin === 'string' ? req.query.viewerOrigin : undefined;
      const mode = req.query.mode === 'passive' ? 'passive' : 'live';
      const { frameCode, svg } = await ImageFrameService.getFrameSvg(userId, String(req.params.frameId), {
        apiOrigin: resolveRequestOrigin(req),
        viewerOrigin,
        mode,
      });
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${frameCode}.svg"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(svg);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getViewerSession(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const session = await ImageFrameService.getOrCreateViewerSession(userId, String(req.params.frameId));
      return res.json({ success: true, data: session });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const updated = await ImageFrameService.updateFrameSettings(userId, String(req.params.frameId), req.body || {});
      return res.json({ success: true, data: updated });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async deleteFrame(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.deleteFrame(userId, String(req.params.frameId));
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async stageUpload(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const file = (req as any).file;
      const rawBuf: Buffer | null = file?.buffer || parseBase64Buffer(req.body?.imageBase64);
      if (!rawBuf) {
        return res.status(400).json({ success: false, error: 'PNG file or imageBase64 is required' });
      }
      const result = await ImageFrameService.stageUpload(userId, String(req.params.frameId), rawBuf);
      return res.status(202).json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async stageRecipe(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      let recipe = req.body?.recipe ?? req.body;
      if (typeof recipe === 'string') recipe = JSON.parse(recipe);
      const files = (req as any).files as Record<string, any[]> | undefined;
      const refFile = files?.reference?.[0]?.buffer || (req as any).file?.buffer;
      const refBuf = refFile || parseBase64Buffer(req.body?.referenceBase64);

      const result = await ImageFrameService.stageRecipe(
        userId,
        String(req.params.frameId),
        recipe || {},
        refBuf
      );
      return res.status(202).json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async getPending(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const png = await ImageFrameService.getPendingPng(userId, String(req.params.frameId));
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(png);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async discardPending(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.discardPending(userId, String(req.params.frameId));
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async approvePending(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.approvePending(userId, String(req.params.frameId));
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async rollbackVersion(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const ver = parseInt(String(req.params.version), 10);
      if (!Number.isInteger(ver) || ver < 1) {
        return res.status(400).json({ success: false, error: 'Invalid version number' });
      }
      const result = await ImageFrameService.rollbackToVersion(userId, String(req.params.frameId), ver);
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async revokeFrame(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.revokeFrame(userId, String(req.params.frameId));
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async restoreFrame(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.restoreFrame(userId, String(req.params.frameId));
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async createToken(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.createViewerToken(userId, String(req.params.frameId), {
        label: req.body?.label,
        allowedCountries: Array.isArray(req.body?.allowedCountries) ? req.body.allowedCountries : [],
        expiresInHours: req.body?.expiresInHours ? Number(req.body.expiresInHours) : undefined,
      });
      return res.status(201).json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async revokeToken(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const result = await ImageFrameService.revokeViewerToken(
        userId,
        String(req.params.frameId),
        String(req.params.tokenId)
      );
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async decodeWatermark(req: Request, res: Response) {
    try {
      const userId = extractUserId(req);
      const file = (req as any).file;
      const rawBuf = file?.buffer || parseBase64Buffer(req.body?.imageBase64);
      if (!rawBuf) {
        return res.status(400).json({ success: false, error: 'PNG file or imageBase64 is required' });
      }
      const result = await ImageFrameService.decodeWatermarkFromImage(
        userId,
        String(req.params.frameId),
        rawBuf
      );
      return res.json({ success: true, data: result });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async simulateBitMorph(req: Request, res: Response) {
    try {
      extractUserId(req);
      const files = (req as any).files as Record<string, any[]> | undefined;
      const refBuf = files?.reference?.[0]?.buffer || parseBase64Buffer(req.body?.referenceBase64);
      const tgtBuf = files?.target?.[0]?.buffer || parseBase64Buffer(req.body?.targetBase64);
      if (!refBuf || !tgtBuf) {
        return res.status(400).json({ success: false, error: 'Both reference and target PNG images are required' });
      }

      const sim = ImageFrameService.simulateBitMorph(refBuf, tgtBuf, {
        mode: req.body?.mode || 'permute',
        keepBits: req.body?.keepBits !== undefined ? Number(req.body.keepBits) : 4,
        iters: req.body?.iters !== undefined ? Number(req.body.iters) : 200,
        autoMask: req.body?.autoMask === true || req.body?.autoMask === 'true',
        blendWeight: req.body?.blendWeight !== undefined ? Number(req.body.blendWeight) : 0,
        seed: req.body?.seed !== undefined ? Number(req.body.seed) : 0,
        maxSide: req.body?.maxSide !== undefined
          ? Math.max(64, Math.min(640, Number(req.body.maxSide) || 320))
          : 320,
      });

      return res.json({
        success: true,
        data: {
          morphedBase64: `data:image/png;base64,${sim.morphedPng.toString('base64')}`,
          sideBySideBase64: `data:image/png;base64,${sim.sideBySidePng.toString('base64')}`,
          maskBase64: sim.maskPng ? `data:image/png;base64,${sim.maskPng.toString('base64')}` : null,
          metrics: sim.metrics,
          samples: sim.samples,
        },
      });
    } catch (err) {
      return handleError(res, err);
    }
  }

  // ── Public Viewer, Manifest, SSE Stream & Edge Image Delivery ────────────────

  static async publicManifest(req: Request, res: Response) {
    try {
      const token = extractBearerOrQueryToken(req);
      const signals = SignalExtractor.extractFromRequest(req);
      const strictCountry = resolveStrictGeoCountry(req, signals);
      const manifest = await ImageFrameService.getPublicManifest(String(req.params.frameCode), token, {
        ip: signals.ipAddress,
        country: strictCountry,
        ua: signals.userAgent,
      });
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-store');
      return res.json(manifest);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicContent(req: Request, res: Response) {
    try {
      const token = extractBearerOrQueryToken(req);
      const version = parseInt(String(req.params.version), 10);
      const signals = SignalExtractor.extractFromRequest(req);
      const strictCountry = resolveStrictGeoCountry(req, signals);
      const content = await ImageFrameService.getPublicVersionContent(
        String(req.params.frameCode),
        version,
        token,
        { ip: signals.ipAddress, country: strictCountry, ua: signals.userAgent }
      );
      const etag = `"${content.sha256}"`;
      if (req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('ETag', etag);
      res.setHeader('X-Image-SHA256', content.sha256);
      return res.send(content.png);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicStreamSse(req: Request, res: Response) {
    try {
      const token = extractBearerOrQueryToken(req);
      const signals = SignalExtractor.extractFromRequest(req);
      const strictCountry = resolveStrictGeoCountry(req, signals);
      const { frame, tokenRecord } = await ImageFrameService.verifyPublicViewerAccess(
        String(req.params.frameCode),
        token,
        strictCountry
      );

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      res.write(
        `event: subscribed\ndata: ${JSON.stringify({
          event: 'subscribed',
          frame_id: frame.frameCode,
          version: frame.currentVersion,
        })}\n\n`
      );

      const unregister = frameRealtimeManager.registerSse(
        frame.frameCode,
        res,
        tokenRecord?.id || null
      );
      const heartbeat = setInterval(() => {
        try {
          res.write(`: keepalive ${Date.now()}\n\n`);
        } catch {
          clearInterval(heartbeat);
        }
      }, 20_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        unregister();
      });
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicSharePage(req: Request, res: Response) {
    try {
      const rawCode = String(req.params.frameCode || '').replace(/\.(png|jpe?g|webp|svg)$/i, '');
      const token = extractBearerOrQueryToken(req);
      const signals = SignalExtractor.extractFromRequest(req);
      const strictCountry = resolveStrictGeoCountry(req, signals);

      const manifest = await ImageFrameService.getPublicManifest(rawCode, token, {
        ip: signals.ipAddress,
        country: strictCountry,
        ua: signals.userAgent,
      });

      const origin = resolveRequestOrigin(req) || 'https://api.180trafficdirector.pro';
      const viewerBase = (
        process.env.TRAFFIC_DIRECTOR_WEB_URL ||
        process.env.PUBLIC_EDGE_URL ||
        'https://180trafficdirector.pro'
      ).replace(/\/+$/, '');
      const tokQuery = token ? `&token=${encodeURIComponent(token)}` : '';
      const ogImageUrl = `${origin}/i/${encodeURIComponent(rawCode)}.png?v=${manifest.version}${tokQuery}`;
      const targetViewerUrl = token
        ? `${viewerBase}/viewer?frame=${encodeURIComponent(rawCode)}&token=${encodeURIComponent(token)}`
        : `${viewerBase}/viewer?frame=${encodeURIComponent(rawCode)}`;

      const safeTitle = String(manifest.frame_id || rawCode).replace(/[<>"&]/g, '');
      const safeOgImg = ogImageUrl.replace(/"/g, '&quot;');
      const safeViewer = targetViewerUrl.replace(/"/g, '&quot;');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="Open live dynamic image viewer" />
  <meta property="og:image" content="${safeOgImg}" />
  <meta property="og:type" content="website" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:image" content="${safeOgImg}" />
  <meta http-equiv="refresh" content="0;url=${safeViewer}" />
</head>
<body style="margin:0;background:#090a0f;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;">
  <p>Opening live viewer… <a href="${safeViewer}" style="color:#8b5cf6;">Click here</a></p>
  <script>window.location.replace(${JSON.stringify(targetViewerUrl)});</script>
</body>
</html>`);
    } catch {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(403).send(`<!DOCTYPE html><html><head><title>Access Unavailable</title></head><body style="margin:0;background:#090a0f;color:#f43f5e;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;"><p>This dynamic image link has expired or been revoked.</p></body></html>`);
    }
  }

  static async edgeServeImage(req: Request, res: Response) {
    try {
      const cleanFrameCode = String(req.params.frameCode || '').replace(/\.(png|jpe?g|webp)$/i, '');
      const token = extractBearerOrQueryToken(req);
      const signals = SignalExtractor.extractFromRequest(req);
      const strictCountry = resolveStrictGeoCountry(req, signals);
      const forensicWatermark = req.query.wm === '1' || req.query.wm === 'true';
      const liveSvg = req.query.live_svg === '1' || req.query.live_svg === 'true';
      const targetWidth = req.query.w ? parseInt(String(req.query.w), 10) : undefined;
      const targetHeight = req.query.h ? parseInt(String(req.query.h), 10) : undefined;

      const result = await ImageFrameService.serveEdgeImage(cleanFrameCode, {
        token,
        country: strictCountry,
        userAgent: signals.userAgent,
        ip: signals.ipAddress,
        forensicWatermark,
        liveSvg,
        targetWidth: targetWidth && Number.isFinite(targetWidth) ? targetWidth : undefined,
        targetHeight: targetHeight && Number.isFinite(targetHeight) ? targetHeight : undefined,
      });

      const etag = `"${result.sha256}"`;
      if (!result.isBlocked && req.headers['if-none-match'] === etag) {
        return res.status(304).end();
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, must-revalidate');
      res.setHeader('ETag', etag);
      res.setHeader('X-Frame-Version', String(result.version));
      res.setHeader('X-Image-SHA256', result.sha256);
      if (result.isBlocked) res.setHeader('X-Frame-Status', 'blocked');
      if (result.watermarkTag) res.setHeader('X-Forensic-Watermark', result.watermarkTag);
      if (result.isCrawlerFallback) res.setHeader('X-Edge-Safe-Fallback', 'true');
      return res.send(result.png);
    } catch (err) {
      return handleError(res, err);
    }
  }

  static async publicValidateSvg(req: Request, res: Response) {
    try {
      const svgText = String(req.body?.svg || '');
      const parsed = parseAndValidateFrameSvg(svgText);
      return res.json({
        success: true,
        data: {
          frameId: parsed.frameId,
          version: parsed.version,
          viewerOrigin: parsed.viewerOrigin,
          tokenPreview: parsed.accessToken.slice(-6),
        },
      });
    } catch (err) {
      return handleError(res, err);
    }
  }
}
