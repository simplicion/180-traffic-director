import { Router, Request, Response } from 'express';
import multer from 'multer';
import { CreativeSanitizerService } from '../services/creative-sanitizer.service';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max video upload
    files: 1,
  },
});

router.get('/capabilities', async (_req: Request, res: Response) => {
  try {
    const caps = await CreativeSanitizerService.getCapabilities();
    return res.json({ success: true, data: caps });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to inspect capabilities' });
  }
});

router.post('/inspect', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const uploaded = (req as any).file as Express.Multer.File | undefined;
    if (!uploaded || !uploaded.buffer) {
      return res.status(400).json({ success: false, error: 'Missing media file field (`file`)' });
    }
    const result = CreativeSanitizerService.inspectBuffer(uploaded.buffer);
    return res.json({ success: true, data: result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || 'Failed to inspect media metadata' });
  }
});

router.post('/sanitize-video', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const uploaded = (req as any).file as Express.Multer.File | undefined;
    if (!uploaded || !uploaded.buffer) {
      return res.status(400).json({ success: false, error: 'Missing video file field (`file`)' });
    }

    let parsedConfig: Record<string, any> = {};
    if (typeof req.body?.config === 'string' && req.body.config.trim()) {
      try {
        parsedConfig = JSON.parse(req.body.config);
      } catch {
        return res.status(400).json({ success: false, error: 'Invalid config JSON payload' });
      }
    }

    const result = await CreativeSanitizerService.sanitizeVideoBuffer(
      uploaded.buffer,
      uploaded.originalname || 'creative.mp4',
      parsedConfig
    );

    const exposeHeaders = [
      'X-TD-Sanitized-Filename',
      'X-TD-Before-Sha256',
      'X-TD-After-Sha256',
      'X-TD-Before-Tags',
      'X-TD-After-Tags',
      'X-TD-Removed-Bytes',
      'X-TD-After-Clean',
      'X-TD-Processing-Ms',
    ].join(', ');

    res.setHeader('Access-Control-Expose-Headers', exposeHeaders);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-TD-Sanitized-Filename', result.filename);
    res.setHeader('X-TD-Before-Sha256', result.beforeSha256);
    res.setHeader('X-TD-After-Sha256', result.afterSha256);
    res.setHeader('X-TD-Before-Tags', String(result.beforeMetadata.entries.length));
    res.setHeader('X-TD-After-Tags', String(result.afterMetadata.entries.length));
    res.setHeader('X-TD-Removed-Bytes', String(result.beforeMetadata.metadataBytes));
    res.setHeader('X-TD-After-Clean', String(result.afterMetadata.isClean));
    res.setHeader('X-TD-Processing-Ms', String(result.processingMs));

    return res.status(200).send(result.buffer);
  } catch (err: any) {
    const msg = String(err?.message || 'Video sanitization failed');
    const status = msg.includes('busy')
      ? 429
      : msg.includes('Unsupported') || msg.includes('Empty') || msg.includes('Invalid')
        ? 400
        : 500;
    return res.status(status).json({ success: false, error: msg });
  }
});

export default router;
