import { getApiBase, getAuthToken } from './api';

export const MF_NAMESPACE = 'https://mirrorframe.example/schema';
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const FRAME_ID_RE = /^MF-\d{6,12}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;
const SHA_RE = /^[0-9a-f]{64}$/;
const PNG_B64_PREFIX = 'data:image/png;base64,';
const ALLOWED_ELEMENTS = new Set([
  `${SVG_NAMESPACE}|svg`,
  `${SVG_NAMESPACE}|title`,
  `${SVG_NAMESPACE}|metadata`,
  `${SVG_NAMESPACE}|image`,
  `${MF_NAMESPACE}|frame`,
]);

export interface ClientParsedSvg {
  frameId: string;
  version: number;
  origin: string;
  token: string;
  fallbackUri: string;
}

export function getImageApiBase(): string {
  const base = getApiBase();
  if (base) return base.replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

export async function fetchAuthedRaw(endpoint: string): Promise<Response> {
  const token = getAuthToken();
  const res = await fetch(`${getImageApiBase()}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Request failed (HTTP ${res.status})`);
  }
  return res;
}

export function getWsFrameUrl(frameCode: string): string {
  const base = getImageApiBase();
  return base.replace(/^http/i, 'ws') + `/ws/frames/${encodeURIComponent(frameCode)}`;
}

/**
 * Chunked ArrayBuffer -> Base64 encoder (safe for multi-MB HD PNGs without call-stack overflow).
 */
export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunkSize))));
  }
  return btoa(parts.join(''));
}

/**
 * Converts any browser-supported image file (PNG, JPEG, WebP) into a normalized PNG Data URI.
 * If preserveRawPng is true and the file is already a PNG, reads raw bytes directly so 1-bit LSB watermarks stay bit-exact.
 */
export async function fileToPngDataUrl(file: File, maxSide = 1280, preserveRawPng = false): Promise<string> {
  if (preserveRawPng && (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png'))) {
    const buf = await file.arrayBuffer();
    return `data:image/png;base64,${arrayBufferToBase64(buf)}`;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.max(img.naturalWidth, img.naturalHeight) > maxSide
      ? maxSide / Math.max(img.naturalWidth, img.naturalHeight)
      : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates crisp synthetic PNG test subjects in-browser (for instant zero-upload simulations).
 */
export function generateSyntheticSamplePng(kind: 'bear' | 'elephant' | 'panda' | 'badge', w = 240, h = 180): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'bear') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.arc(w * 0.34, h * 0.28, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.66, h * 0.28, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.62, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#090a0f';
    ctx.beginPath(); ctx.arc(w * 0.41, h * 0.45, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.59, h * 0.45, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.58, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'panda') {
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(w * 0.32, h * 0.26, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.68, h * 0.26, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.54, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.ellipse(w * 0.39, h * 0.48, 13, 10, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.61, h * 0.48, 13, 10, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.63, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'elephant') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.ellipse(w * 0.28, h * 0.48, 28, 42, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.72, h * 0.48, 28, 42, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.48, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(w * 0.46, h * 0.55, 16, 46);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(w * 0.41, h * 0.43, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.59, h * 0.43, 4.5, 0, Math.PI * 2); ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0060FD');
    grad.addColorStop(1, '#7c3aed');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(16, 16, w - 32, h - 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('180 LIVE FRAME', 42, h / 2 + 6);
  }
  return canvas.toDataURL('image/png');
}

/**
 * Zero-Trust Client SVG Parser (matches MIRRORFRAME viewer.js whitelist strictly).
 */
export function parseMirrorFrameSvgClient(svgText: string): ClientParsedSvg {
  if (typeof svgText !== 'string' || svgText.length === 0 || svgText.length > 30 * 1024 * 1024) {
    throw new Error('SVG file is too large or empty');
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(svgText)) {
    throw new Error('DOCTYPE / ENTITY declarations are not allowed');
  }
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Invalid XML document');
  }
  const rootEl = doc.documentElement;
  if (rootEl.namespaceURI !== SVG_NAMESPACE || rootEl.localName !== 'svg') {
    throw new Error('Not an SVG document');
  }

  const frames: Element[] = [];
  const images: Element[] = [];
  const all = [rootEl, ...Array.from(rootEl.getElementsByTagName('*'))];
  for (const el of all) {
    const key = `${el.namespaceURI}|${el.localName}`;
    if (!ALLOWED_ELEMENTS.has(key)) {
      throw new Error(`Rejected <${el.localName}> element (only passive MIRRORFRAME elements allowed)`);
    }
    for (const attr of Array.from(el.attributes)) {
      const n = attr.name.toLowerCase();
      if (n.startsWith('on')) throw new Error(`Forbidden event-handler attribute: ${attr.name}`);
      if (n === 'style') throw new Error('Forbidden inline style attribute');
      if (/javascript:|vbscript:|data:text\/html/i.test(attr.value)) {
        throw new Error('Forbidden script URL inside SVG');
      }
      if ((n === 'href' || n === 'xlink:href') && el.localName !== 'image') {
        throw new Error('Unexpected link outside <image>');
      }
    }
    if (key === `${MF_NAMESPACE}|frame`) frames.push(el);
    if (el.localName === 'image') images.push(el);
  }

  if (frames.length !== 1) throw new Error('Expected exactly one <mf:frame> metadata element');
  if (images.length !== 1 || images[0].getAttribute('id') !== 'fallback-image') {
    throw new Error('Expected exactly one embedded <image id="fallback-image">');
  }

  const f = frames[0];
  const frameId = f.getAttribute('id') || '';
  const token = f.getAttribute('access') || '';
  const version = Number.parseInt(f.getAttribute('version') || '', 10);
  if (!FRAME_ID_RE.test(frameId)) throw new Error('Invalid Frame ID');
  if (!TOKEN_RE.test(token)) throw new Error('Invalid access token');
  if (!Number.isInteger(version) || version < 1) throw new Error('Invalid version');

  const rawViewer = f.getAttribute('viewer') || '';
  const u = new URL(rawViewer);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && loopback))) {
    throw new Error('Viewer server must use HTTPS');
  }
  if (u.username || u.password) throw new Error('Credentials in viewer URL disallowed');

  const href = images[0].getAttribute('href') || images[0].getAttribute('xlink:href') || '';
  if (!href.startsWith(PNG_B64_PREFIX)) throw new Error('Fallback image must be an embedded PNG');
  const b64 = href.slice(PNG_B64_PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error('Corrupt fallback base64 data');
  if (!atob(b64.slice(0, 16)).startsWith('\x89PNG')) throw new Error('Fallback image is not a PNG');

  return { frameId, version, origin: u.origin, token, fallbackUri: href };
}

export function isValidSha256Hex(s: string): boolean {
  return SHA_RE.test(String(s || '').toLowerCase());
}

export function isPngMagicBytes(buf: ArrayBuffer): boolean {
  const u = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
  return u.length === 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => u[i] === v);
}

export async function sha256HexClient(buf: ArrayBuffer): Promise<string> {
  if (!(globalThis.crypto && crypto.subtle)) {
    throw new Error('Secure context (HTTPS or localhost) required for SHA-256 verification');
  }
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const mirrorFrameIdb = {
  dbPromise: null as Promise<IDBDatabase> | null,
  open(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('mirrorframe-viewer-v1', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('frames')) {
          req.result.createObjectStore('frames', { keyPath: 'frameId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  },
  async get(frameId: string): Promise<{ frameId: string; version: number; sha256: string; blob: Blob } | null> {
    try {
      const db = await this.open();
      return await new Promise((resolve, reject) => {
        const q = db.transaction('frames').objectStore('frames').get(frameId);
        q.onsuccess = () => resolve(q.result || null);
        q.onerror = () => reject(q.error);
      });
    } catch {
      return null;
    }
  },
  async put(rec: { frameId: string; version: number; sha256: string; blob: Blob }): Promise<void> {
    try {
      const db = await this.open();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('frames', 'readwrite');
        tx.objectStore('frames').put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Best-effort offline cache
    }
  },
};
