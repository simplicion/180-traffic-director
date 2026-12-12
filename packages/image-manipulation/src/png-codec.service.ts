import crypto from 'crypto';
import zlib from 'zlib';
import { ParsedMirrorFrameSvg } from './types';

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const MAX_IMAGE_SIDE = 4096;
export const MF_NAMESPACE = 'https://mirrorframe.example/schema';
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

export class ImageRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageRejectedError';
  }
}

export interface DecodedRgbaImage {
  width: number;
  height: number;
  rgba: Uint8Array; // length = width * height * 4
}

export function sha256Hex(data: Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterScanlines(
  rawData: Buffer,
  width: number,
  height: number,
  bitsPerPixel: number
): Uint8Array {
  const bytesPerPixel = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const scanlineBytes = Math.ceil((width * bitsPerPixel) / 8);
  const expectedLen = height * (1 + scanlineBytes);
  if (rawData.length < expectedLen) {
    throw new ImageRejectedError('Truncated or corrupt PNG image data');
  }

  const out = new Uint8Array(height * scanlineBytes);
  for (let y = 0; y < height; y++) {
    const rowIn = y * (1 + scanlineBytes);
    const filterType = rawData[rowIn];
    const rowOut = y * scanlineBytes;
    const prevOut = (y - 1) * scanlineBytes;

    for (let x = 0; x < scanlineBytes; x++) {
      const filt = rawData[rowIn + 1 + x];
      const a = x >= bytesPerPixel ? out[rowOut + x - bytesPerPixel] : 0;
      const b = y > 0 ? out[prevOut + x] : 0;
      const c = y > 0 && x >= bytesPerPixel ? out[prevOut + x - bytesPerPixel] : 0;

      let recon = filt;
      if (filterType === 1) recon = (filt + a) & 0xff;
      else if (filterType === 2) recon = (filt + b) & 0xff;
      else if (filterType === 3) recon = (filt + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) recon = (filt + paethPredictor(a, b, c)) & 0xff;
      else if (filterType !== 0) {
        throw new ImageRejectedError(`Unsupported PNG filter type ${filterType}`);
      }
      out[rowOut + x] = recon;
    }
  }
  return out;
}

export function decodePng(raw: Buffer): DecodedRgbaImage {
  if (!Buffer.isBuffer(raw) || raw.length < 24) {
    throw new ImageRejectedError('Empty or invalid PNG buffer');
  }
  if (raw.length > MAX_UPLOAD_BYTES) {
    throw new ImageRejectedError(`File too large (limit ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))} MB)`);
  }
  if (!raw.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new ImageRejectedError('Unsupported image format: expected a valid PNG file');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idatChunks: Buffer[] = [];
  let sawIhdr = false;
  let sawIend = false;

  while (offset + 12 <= raw.length) {
    const length = raw.readUInt32BE(offset);
    const type = raw.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > raw.length) {
      throw new ImageRejectedError('Corrupt PNG chunk bounds');
    }

    const chunkData = raw.subarray(dataStart, dataEnd);
    const expectedCrc = raw.readUInt32BE(dataEnd);
    const actualCrc = crc32(raw.subarray(offset + 4, dataEnd));
    if (expectedCrc !== actualCrc) {
      throw new ImageRejectedError(`Corrupt PNG chunk CRC (${type})`);
    }

    if (type === 'IHDR') {
      if (length !== 13) throw new ImageRejectedError('Invalid PNG IHDR length');
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
      const compression = chunkData[10];
      const filter = chunkData[11];
      interlace = chunkData[12];
      if (width <= 0 || height <= 0) throw new ImageRejectedError('Invalid PNG dimensions');
      if (width * height > MAX_IMAGE_PIXELS) {
        throw new ImageRejectedError('Image exceeds maximum pixel limit');
      }
      if (compression !== 0 || filter !== 0) {
        throw new ImageRejectedError('Unsupported PNG compression/filter method');
      }
      if (interlace !== 0) {
        throw new ImageRejectedError('Interlaced PNGs are not supported; please re-save non-interlaced');
      }
      sawIhdr = true;
    } else if (type === 'PLTE') {
      palette = Buffer.from(chunkData);
    } else if (type === 'tRNS') {
      trns = Buffer.from(chunkData);
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData);
    } else if (type === 'IEND') {
      sawIend = true;
      break;
    }

    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend || idatChunks.length === 0) {
    throw new ImageRejectedError('Incomplete PNG structure');
  }

  let channels = 0;
  if (colorType === 0) channels = 1;
  else if (colorType === 2) channels = 3;
  else if (colorType === 3) channels = 1;
  else if (colorType === 4) channels = 2;
  else if (colorType === 6) channels = 4;
  else throw new ImageRejectedError(`Unsupported PNG color type ${colorType}`);

  if (![1, 2, 4, 8, 16].includes(bitDepth)) {
    throw new ImageRejectedError(`Unsupported PNG bit depth ${bitDepth}`);
  }

  const bitsPerPixel = channels * bitDepth;
  const compressed = Buffer.concat(idatChunks);
  let inflated: Buffer;
  try {
    inflated = zlib.inflateSync(compressed, { maxOutputLength: MAX_IMAGE_PIXELS * 8 + height + 1024 });
  } catch {
    throw new ImageRejectedError('Failed to decompress PNG image data');
  }

  const scanlineBytes = Math.ceil((width * bitsPerPixel) / 8);
  const unfiltered = unfilterScanlines(inflated, width, height, bitsPerPixel);
  const rgba = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const rowOff = y * scanlineBytes;
    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      if (colorType === 6) {
        if (bitDepth === 8) {
          const s = rowOff + x * 4;
          rgba[dst] = unfiltered[s];
          rgba[dst + 1] = unfiltered[s + 1];
          rgba[dst + 2] = unfiltered[s + 2];
          rgba[dst + 3] = unfiltered[s + 3];
        } else {
          const s = rowOff + x * 8;
          rgba[dst] = unfiltered[s];
          rgba[dst + 1] = unfiltered[s + 2];
          rgba[dst + 2] = unfiltered[s + 4];
          rgba[dst + 3] = unfiltered[s + 6];
        }
      } else if (colorType === 2) {
        if (bitDepth === 8) {
          const s = rowOff + x * 3;
          rgba[dst] = unfiltered[s];
          rgba[dst + 1] = unfiltered[s + 1];
          rgba[dst + 2] = unfiltered[s + 2];
          rgba[dst + 3] = 255;
        } else {
          const s = rowOff + x * 6;
          rgba[dst] = unfiltered[s];
          rgba[dst + 1] = unfiltered[s + 2];
          rgba[dst + 2] = unfiltered[s + 4];
          rgba[dst + 3] = 255;
        }
      } else if (colorType === 0) {
        let g = 0;
        if (bitDepth === 8) g = unfiltered[rowOff + x];
        else if (bitDepth === 16) g = unfiltered[rowOff + x * 2];
        else {
          const ppb = 8 / bitDepth;
          const byteVal = unfiltered[rowOff + Math.floor(x / ppb)];
          const shift = 8 - bitDepth * ((x % ppb) + 1);
          const maxVal = (1 << bitDepth) - 1;
          g = Math.round((((byteVal >> shift) & maxVal) / maxVal) * 255);
        }
        rgba[dst] = g;
        rgba[dst + 1] = g;
        rgba[dst + 2] = g;
        rgba[dst + 3] = 255;
      } else if (colorType === 4) {
        const step = bitDepth === 16 ? 2 : 1;
        const s = rowOff + x * 2 * step;
        const g = unfiltered[s];
        const a = unfiltered[s + step];
        rgba[dst] = g;
        rgba[dst + 1] = g;
        rgba[dst + 2] = g;
        rgba[dst + 3] = a;
      } else if (colorType === 3) {
        if (!palette) throw new ImageRejectedError('Indexed PNG missing PLTE chunk');
        let idx = 0;
        if (bitDepth === 8) idx = unfiltered[rowOff + x];
        else {
          const ppb = 8 / bitDepth;
          const byteVal = unfiltered[rowOff + Math.floor(x / ppb)];
          const shift = 8 - bitDepth * ((x % ppb) + 1);
          idx = (byteVal >> shift) & ((1 << bitDepth) - 1);
        }
        const pOff = idx * 3;
        if (pOff + 2 >= palette.length) throw new ImageRejectedError('PNG palette index out of bounds');
        rgba[dst] = palette[pOff];
        rgba[dst + 1] = palette[pOff + 1];
        rgba[dst + 2] = palette[pOff + 2];
        rgba[dst + 3] = trns && idx < trns.length ? trns[idx] : 255;
      }
    }
  }

  return { width, height, rgba };
}

function makeChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  const crcVal = crc32(out.subarray(4, 8 + data.length));
  out.writeUInt32BE(crcVal, 8 + data.length);
  return out;
}

/**
 * Encodes clean 8-bit RGBA PNG (stripping all metadata / ancillary payloads).
 */
export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  if (width <= 0 || height <= 0 || rgba.length !== width * height * 4) {
    throw new ImageRejectedError('Invalid RGBA buffer dimensions for PNG encoding');
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // non-interlaced

  const stride = width * 4;
  const rawScanlines = Buffer.allocUnsafe(height * (1 + stride));
  for (let y = 0; y < height; y++) {
    const outRow = y * (1 + stride);
    rawScanlines[outRow] = 1; // Sub filter for compact PNGs
    const srcRow = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? rgba[srcRow + x - 4] : 0;
      rawScanlines[outRow + 1 + x] = (rgba[srcRow + x] - left) & 0xff;
    }
  }

  const compressed = zlib.deflateSync(rawScanlines, { level: 3 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function resizeRgba(img: DecodedRgbaImage, targetW: number, targetH: number): DecodedRgbaImage {
  const w = Math.max(1, Math.round(targetW));
  const h = Math.max(1, Math.round(targetH));
  if (w === img.width && h === img.height) return img;
  const out = new Uint8Array(w * h * 4);
  const scaleX = img.width / w;
  const scaleY = img.height / h;

  for (let y = 0; y < h; y++) {
    const sy = Math.min(img.height - 1, (y + 0.5) * scaleY - 0.5);
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(img.height - 1, y0 + 1);
    const fy = Math.max(0, sy - y0);

    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.width - 1, (x + 0.5) * scaleX - 0.5);
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(img.width - 1, x0 + 1);
      const fx = Math.max(0, sx - x0);

      const i00 = (y0 * img.width + x0) * 4;
      const i10 = (y0 * img.width + x1) * 4;
      const i01 = (y1 * img.width + x0) * 4;
      const i11 = (y1 * img.width + x1) * 4;
      const dst = (y * w + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = img.rgba[i00 + c] * (1 - fx) + img.rgba[i10 + c] * fx;
        const bot = img.rgba[i01 + c] * (1 - fx) + img.rgba[i11 + c] * fx;
        out[dst + c] = Math.max(0, Math.min(255, Math.round(top * (1 - fy) + bot * fy)));
      }
    }
  }
  return { width: w, height: h, rgba: out };
}

/**
 * Decodes, validates, caps dimensions, and re-encodes to a clean metadata-free PNG.
 */
export function normaliseToPng(raw: Buffer): { png: Buffer; width: number; height: number; sha256: string; rgba: Uint8Array } {
  let decoded = decodePng(raw);
  if (Math.max(decoded.width, decoded.height) > MAX_IMAGE_SIDE) {
    const ratio = MAX_IMAGE_SIDE / Math.max(decoded.width, decoded.height);
    decoded = resizeRgba(decoded, Math.round(decoded.width * ratio), Math.round(decoded.height * ratio));
  }
  const png = encodePng(decoded.width, decoded.height, decoded.rgba);
  return {
    png,
    width: decoded.width,
    height: decoded.height,
    sha256: sha256Hex(png),
    rgba: decoded.rgba,
  };
}

function escapeXmlAttr(val: string): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Fits an image inside targetW x targetH (contain mode) centered on #090a0f so aspect changes never reveal layers underneath.
 */
export function fitContainPng(pngBytes: Buffer, targetW: number, targetH: number): Buffer {
  const tw = Math.max(16, Math.min(2048, Math.round(targetW)));
  const th = Math.max(16, Math.min(2048, Math.round(targetH)));
  const dec = decodePng(pngBytes);
  if (dec.width === tw && dec.height === th) return pngBytes;

  const scale = Math.min(tw / dec.width, th / dec.height);
  const fw = Math.max(1, Math.round(dec.width * scale));
  const fh = Math.max(1, Math.round(dec.height * scale));
  const fitted = resizeRgba(dec, fw, fh);

  const canvas = new Uint8Array(tw * th * 4);
  for (let i = 0; i < tw * th; i++) {
    const o = i * 4;
    canvas[o] = 9;
    canvas[o + 1] = 10;
    canvas[o + 2] = 15;
    canvas[o + 3] = 255;
  }

  const offX = Math.floor((tw - fw) / 2);
  const offY = Math.floor((th - fh) / 2);
  for (let y = 0; y < fh; y++) {
    const dy = y + offY;
    if (dy < 0 || dy >= th) continue;
    for (let x = 0; x < fw; x++) {
      const dx = x + offX;
      if (dx < 0 || dx >= tw) continue;
      const src = (y * fw + x) * 4;
      const dst = (dy * tw + dx) * 4;
      const a = fitted.rgba[src + 3] / 255;
      const inv = 1 - a;
      canvas[dst] = Math.round(fitted.rgba[src] * a + canvas[dst] * inv);
      canvas[dst + 1] = Math.round(fitted.rgba[src + 1] * a + canvas[dst + 1] * inv);
      canvas[dst + 2] = Math.round(fitted.rgba[src + 2] * a + canvas[dst + 2] * inv);
      canvas[dst + 3] = 255;
    }
  }
  return encodePng(tw, th, canvas);
}

/**
 * Generates an opaque dark-slate lock status PNG when a live SVG image is revoked, expired, or blocked.
 */
export function renderBlockedStatusPng(width = 480, height = 320): Buffer {
  const w = Math.max(64, Math.min(1280, Math.round(width)));
  const h = Math.max(64, Math.min(1280, Math.round(height)));
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const border = x < 4 || x >= w - 4 || y < 4 || y >= h - 4;
      rgba[o] = border ? 225 : 15;
      rgba[o + 1] = border ? 29 : 17;
      rgba[o + 2] = border ? 72 : 24;
      rgba[o + 3] = 255;
    }
  }

  // Draw crisp centered lock icon + crimson slash badge
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const bw = Math.max(24, Math.floor(Math.min(w, h) * 0.18));
  const bh = Math.max(20, Math.floor(bw * 0.8));
  const x0 = cx - Math.floor(bw / 2);
  const y0 = cy - Math.floor(bh / 3);
  for (let y = y0; y < y0 + bh; y++) {
    if (y < 0 || y >= h) continue;
    for (let x = x0; x < x0 + bw; x++) {
      if (x < 0 || x >= w) continue;
      const o = (y * w + x) * 4;
      rgba[o] = 225;
      rgba[o + 1] = 29;
      rgba[o + 2] = 72;
    }
  }
  const sr = Math.max(8, Math.floor(bw * 0.34));
  const sy0 = y0 - sr - 2;
  for (let y = sy0; y < y0; y++) {
    if (y < 0 || y >= h) continue;
    for (let x = cx - sr - 3; x <= cx + sr + 3; x++) {
      if (x < 0 || x >= w) continue;
      const d = Math.hypot(x - cx, y - y0);
      if (d >= sr - 3 && d <= sr + 2) {
        const o = (y * w + x) * 4;
        rgba[o] = 244;
        rgba[o + 1] = 63;
        rgba[o + 2] = 94;
      }
    }
  }
  return encodePng(w, h, rgba);
}

/**
 * Builds the MIRRORFRAME SVG document (fallback PNG + HTTPS live image layer + optional zero-refresh live-sync script).
 */
export function buildFrameSvg(params: {
  frameId: string;
  version: number;
  viewerUrl: string;
  accessToken: string;
  pngBytes: Buffer;
  width: number;
  height: number;
  liveImageUrl?: string;
  liveSyncApiOrigin?: string;
}): string {
  const b64 = params.pngBytes.toString('base64');
  const dataUri = `data:image/png;base64,${b64}`;
  const w = Math.round(params.width);
  const h = Math.round(params.height);
  const ver = Math.round(params.version);
  const lines = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<svg xmlns="${SVG_NAMESPACE}" xmlns:mf="${MF_NAMESPACE}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet">`,
    `  <title>MIRRORFRAME ${escapeXmlAttr(params.frameId)}</title>`,
    `  <metadata>`,
    `    <mf:frame id="${escapeXmlAttr(params.frameId)}" version="${ver}" viewer="${escapeXmlAttr(params.viewerUrl)}" access="${escapeXmlAttr(params.accessToken)}" />`,
    `  </metadata>`,
    `  <image id="fallback-image" x="0" y="0" width="${w}" height="${h}" href="${dataUri}" />`,
  ];
  if (params.liveSyncApiOrigin) {
    const safeFrame = JSON.stringify(params.frameId).replace(/]]>/g, '');
    const safeToken = JSON.stringify(params.accessToken).replace(/]]>/g, '');
    const safeApi = JSON.stringify(params.liveSyncApiOrigin.replace(/\/+$/, '')).replace(/]]>/g, '');
    lines.push(
      `  <image id="live-image" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" visibility="hidden" />`,
      `  <script id="mf-live-sync" type="application/ecmascript"><![CDATA[`,
      `(function(){var f=${safeFrame},t=${safeToken},api=${safeApi},w=${w},h=${h},ver=${ver},img=document.getElementById('live-image');if(!img)return;var locked=false;function loadImg(url){fetch(url,{cache:'no-store',credentials:'omit'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.blob();}).then(function(b){var fr=new FileReader();fr.onload=function(){if(typeof fr.result==='string'){img.setAttribute('href',fr.result);img.setAttribute('visibility','visible');}};fr.readAsDataURL(b);}).catch(function(){});}function swap(nextVer){ver=nextVer;loadImg(api+'/i/'+encodeURIComponent(f)+'?token='+encodeURIComponent(t)+'&live_svg=1&w='+w+'&h='+h+'&v='+encodeURIComponent(String(nextVer))+'&_='+Date.now());}function checkManifest(){if(locked)return;fetch(api+'/api/public/frames/'+encodeURIComponent(f)+'/manifest?token='+encodeURIComponent(t)+'&_='+Date.now(),{cache:'no-store',credentials:'omit'}).then(function(r){if(r.status===401||r.status===403||r.status===404){locked=true;swap('revoked');return null;}return r.ok?r.json():null;}).then(function(d){var nv=d&&typeof d.version==='number'?d.version:(d&&typeof d.current_version==='number'?d.current_version:null);if(nv!==null&&nv!==ver){swap(nv);}}).catch(function(){});}function connectWs(){if(locked)return;try{var ws=new WebSocket(api.replace(/^http/i,'ws')+'/ws/frames/'+encodeURIComponent(f));ws.onopen=function(){try{ws.send(JSON.stringify({type:'auth',token:t}));}catch(e){}};ws.onmessage=function(ev){try{var m=JSON.parse(ev.data);if((m.event==='image_updated'||m.event==='subscribed')&&typeof m.version==='number'&&m.version!==ver){swap(m.version);}else if(m.event==='revoked'){locked=true;swap('revoked');}}catch(e){}};ws.onclose=function(ev){if(ev&&ev.code===4403){locked=true;swap('revoked');return;}setTimeout(connectWs,3000);};}catch(e){}}checkManifest();connectWs();setInterval(checkManifest,3500);})();`,
      `]]></script>`
    );
  } else if (params.liveImageUrl) {
    lines.push(
      `  <image id="live-image" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="${escapeXmlAttr(params.liveImageUrl)}" />`
    );
  }
  lines.push(`</svg>`);
  return lines.join('\n');
}

/**
 * Strict XML whitelist validator for MIRRORFRAME SVGs (rejects scripts, DOCTYPE, ENTITY, on*, style, javascript:, external hrefs).
 */
export function parseAndValidateFrameSvg(svgText: string): ParsedMirrorFrameSvg {
  if (typeof svgText !== 'string' || svgText.length === 0 || svgText.length > 30 * 1024 * 1024) {
    throw new ImageRejectedError('SVG file is empty or exceeds size limit');
  }
  if (/<!DOCTYPE|<!ENTITY|<!\[CDATA\[|<!--/i.test(svgText)) {
    throw new ImageRejectedError('DOCTYPE, ENTITY, CDATA, and XML comment blocks are not allowed');
  }
  if (/<\s*(script|foreignObject|iframe|object|embed|animate|animateTransform|animateMotion|set|handler|listener|use)\b/i.test(svgText)) {
    throw new ImageRejectedError('Active or executable SVG elements are forbidden');
  }

  // Strip XML declaration
  const stripped = svgText.replace(/<\?xml[\s\S]*?\?>/gi, '').trim();
  const tagRegex = /<\/?([a-zA-Z0-9_:-]+)([^>]*)>/g;
  const allowedTags = new Set(['svg', 'title', 'metadata', 'mf:frame', 'image']);

  let match: RegExpExecArray | null;
  let frameAttrText = '';
  const imageAttrsList: string[] = [];
  let frameCount = 0;
  let sawSvgRoot = false;

  while ((match = tagRegex.exec(stripped)) !== null) {
    const fullTag = match[0];
    const tagName = match[1];
    const attrs = match[2] || '';
    if (fullTag.startsWith('</')) {
      if (!allowedTags.has(tagName)) {
        throw new ImageRejectedError(`Unexpected closing element </${tagName}>`);
      }
      continue;
    }

    if (!allowedTags.has(tagName)) {
      throw new ImageRejectedError(`Unexpected <${tagName}> element — only passive MIRRORFRAME content is allowed`);
    }
    if (tagName === 'svg') sawSvgRoot = true;

    // Validate every attribute strictly (both double-quoted and single-quoted)
    const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let aMatch: RegExpExecArray | null;
    while ((aMatch = attrRegex.exec(attrs)) !== null) {
      const aName = aMatch[1].toLowerCase();
      const aVal = aMatch[2] ?? aMatch[3] ?? '';
      if (aName.startsWith('on')) {
        throw new ImageRejectedError('Event-handler attributes are not allowed');
      }
      if (aName === 'style') {
        throw new ImageRejectedError('Style attributes are not allowed');
      }
      if (/javascript:|vbscript:|data:text\/html/i.test(aVal)) {
        throw new ImageRejectedError('Script URLs are not allowed');
      }
      if ((aName === 'href' || aName === 'xlink:href') && tagName !== 'image') {
        throw new ImageRejectedError('Unexpected link attribute outside <image>');
      }
    }

    if (tagName === 'mf:frame') {
      frameCount++;
      frameAttrText = attrs;
    } else if (tagName === 'image') {
      imageAttrsList.push(attrs);
    }
  }

  if (!sawSvgRoot) throw new ImageRejectedError('Not an SVG document');
  if (frameCount !== 1) throw new ImageRejectedError('Expected exactly one <mf:frame> metadata element');
  if (imageAttrsList.length < 1 || imageAttrsList.length > 2) {
    throw new ImageRejectedError('Expected 1 embedded <image id="fallback-image"> (plus optional live-image layer)');
  }

  const getAttr = (src: string, key: string) => {
    const m = new RegExp(`(?:^|\\s)${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(src);
    return m ? (m[1] ?? m[2] ?? '') : '';
  };

  const frameId = getAttr(frameAttrText, 'id');
  const accessToken = getAttr(frameAttrText, 'access');
  const versionStr = getAttr(frameAttrText, 'version');
  const viewerUrl = getAttr(frameAttrText, 'viewer');

  if (!/^MF-\d{6,20}$/.test(frameId)) throw new ImageRejectedError('Invalid Frame ID');
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(accessToken)) throw new ImageRejectedError('Invalid access token');
  const version = Number.parseInt(versionStr, 10);
  if (!Number.isInteger(version) || version < 1) throw new ImageRejectedError('Invalid version');

  let viewerOrigin = '';
  try {
    const parsedUrl = new URL(viewerUrl);
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname);
    if (!(parsedUrl.protocol === 'https:' || (parsedUrl.protocol === 'http:' && isLoopback))) {
      throw new Error('Insecure protocol');
    }
    if (parsedUrl.username || parsedUrl.password) throw new Error('Credentials disallowed');
    viewerOrigin = parsedUrl.origin;
  } catch {
    throw new ImageRejectedError('Invalid viewer server URL in SVG');
  }

  let fallbackAttrText = '';
  for (const attrTxt of imageAttrsList) {
    const imgId = getAttr(attrTxt, 'id');
    if (imgId === 'fallback-image') {
      if (fallbackAttrText) throw new ImageRejectedError('Duplicate fallback-image elements are disallowed');
      fallbackAttrText = attrTxt;
    } else if (imgId === 'live-image') {
      const liveHref = getAttr(attrTxt, 'href') || getAttr(attrTxt, 'xlink:href');
      if (liveHref) {
        try {
          const u = new URL(liveHref);
          const isLoop = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
          if (!(u.protocol === 'https:' || (u.protocol === 'http:' && isLoop))) {
            throw new Error('Insecure protocol');
          }
          if (u.username || u.password || u.pathname !== `/i/${frameId}`) {
            throw new Error('Invalid live-image target');
          }
        } catch {
          throw new ImageRejectedError('Invalid live-image URL inside SVG');
        }
      }
    } else {
      throw new ImageRejectedError('Fallback <image> must have id="fallback-image"');
    }
  }

  if (!fallbackAttrText) {
    throw new ImageRejectedError('Fallback <image> must have id="fallback-image"');
  }
  const href = getAttr(fallbackAttrText, 'href') || getAttr(fallbackAttrText, 'xlink:href');
  const prefix = 'data:image/png;base64,';
  if (!href.startsWith(prefix)) {
    throw new ImageRejectedError('Fallback image must be an embedded PNG');
  }
  const b64 = href.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    throw new ImageRejectedError('Corrupt fallback base64 data');
  }
  const fallbackPngBytes = Buffer.from(b64, 'base64');
  if (fallbackPngBytes.length < 24 || !fallbackPngBytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new ImageRejectedError('Fallback image payload is not a valid PNG');
  }

  return {
    frameId,
    version,
    viewerOrigin,
    accessToken,
    fallbackDataUri: href,
    fallbackPngBytes,
  };
}
