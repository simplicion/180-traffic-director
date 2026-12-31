import { Router, Request, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const router = Router();
const uploadDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const BLOCKED_EXTENSIONS = new Set([
  '.html', '.htm', '.xhtml', '.svg', '.js', '.mjs', '.cjs', '.jsx', '.tsx',
  '.php', '.phtml', '.asp', '.aspx', '.jsp', '.sh', '.bat', '.cmd', '.ps1', '.exe',
]);

function getScopedUserId(req: Request): string {
  const raw = String((req as any).userId || (req as any).user?.id || '').trim();
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function resolveUserUploadDir(req: Request): string | null {
  const uid = getScopedUserId(req);
  if (!uid) return null;
  const dir = path.join(uploadDir, uid);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const userDir = resolveUserUploadDir(req);
    if (!userDir) return cb(new Error('Unauthorized upload'), '');
    return cb(null, userDir);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 12);
    const ext = rawExt && !BLOCKED_EXTENSIONS.has(rawExt) ? rawExt : '.bin';
    const id = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${id}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext) || /html|javascript|svg\+xml/.test(mime)) {
      return cb(new Error('Active HTML/SVG/script uploads are not permitted for security reasons.'));
    }
    cb(null, true);
  }
});

function buildPublicUrl(req: Request, userId: string, filename: string): string {
  const configured = (process.env.PUBLIC_EDGE_URL || process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  const relPath = userId ? `/uploads/${userId}/${filename}` : `/uploads/${filename}`;
  if (configured) return `${configured}${relPath}`;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:4005';
  return `${proto}://${host}${relPath}`;
}

router.get('/', (req: Request, res: Response) => {
  try {
    const uid = getScopedUserId(req);
    const userDir = resolveUserUploadDir(req);
    if (!userDir || !uid) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }
    const files = fs.readdirSync(userDir)
      .filter((name) => {
        const target = path.join(userDir, name);
        return fs.statSync(target).isFile();
      })
      .map((name) => {
        const stat = fs.statSync(path.join(userDir, name));
        return {
          id: name,
          docId: name,
          name,
          url: buildPublicUrl(req, uid, name),
          size: stat.size,
          createdAt: stat.birthtime.toISOString()
        };
      });
    res.json({ success: true, data: files, files });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/upload', (req: Request, res: Response) => {
  const uid = getScopedUserId(req);
  if (!uid) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  upload.single('file')(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({ success: false, error: err?.message || 'File rejected.' });
    }
    const file = (req as any).file;
    if (!file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }
    const url = buildPublicUrl(req, uid, file.filename);
    return res.status(201).json({
      success: true,
      url,
      fileUrl: url,
      fileName: file.originalname,
      data: {
        id: file.filename,
        docId: file.filename,
        url,
        fileUrl: url,
        name: file.originalname,
        mimeType: file.mimetype,
        size: file.size
      }
    });
  });
});

router.delete('/:id', (req: Request, res: Response) => {
  const uid = getScopedUserId(req);
  const userDir = resolveUserUploadDir(req);
  if (!userDir || !uid) {
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  const safeName = path.basename(String(req.params.id || ''));
  if (!safeName) {
    return res.status(400).json({ success: false, error: 'Invalid file ID.' });
  }
  const target = path.join(userDir, safeName);
  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    fs.unlinkSync(target);
  }
  return res.json({ success: true });
});

export { uploadDir };
export default router;
