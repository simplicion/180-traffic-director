// Pure TypeScript Creative Metadata Inspector, Perceptual Hashing, Pixel DSP & PKZIP Exporter
// Zero DOM dependencies — runs identically in Next.js browser clients and Node.js test runners.

export type SanitizerMode = 'auto' | 'manual';
export type SanitizerPreset = 'clean_scrub' | 'ad_unique_auto' | 'clarity_film' | 'aggressive_grid';
export type FlipMode = 'none' | 'horizontal' | 'vertical' | 'both';
export type NoiseType = 'none' | 'gaussian' | 'uniform' | 'film_grain' | 'salt_pepper';
export type WatermarkPosition =
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-left'
  | 'center'
  | 'diagonal-tile';
export type AudioPolicy = 'clean_keep' | 'micro_normalize' | 'mute_strip';
export type VideoEngineMode = 'ffmpeg_server' | 'browser_local';
export type OutputImageFormat = 'auto_clean' | 'image/jpeg' | 'image/png' | 'image/webp';

export interface SanitizerConfig {
  mode: SanitizerMode;
  preset: SanitizerPreset;
  // Geometry & Grid
  flip: FlipMode;
  rotateDeg: number;
  pixelShiftX: number;
  pixelShiftY: number;
  scalePercent: number;
  // Optics & Output
  outputFormat: OutputImageFormat;
  quality: number;
  blur: number;
  noiseReduction: number;
  sharpness: number;
  // Texture & Tone
  noiseType: NoiseType;
  noiseIntensity: number;
  monochromeNoise: boolean;
  grayscale: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  vignette: number;
  // Framing & Watermark
  borderWidth: number;
  borderColor: string;
  borderRadius: number;
  watermarkText: string;
  watermarkPosition: WatermarkPosition;
  watermarkOpacity: number;
  watermarkSize: number;
  // Video & Audio
  videoEngine: VideoEngineMode;
  videoGrain: number;
  videoFps: 0 | 24 | 30 | 60;
  videoBitrateMbps: 0 | 4 | 8 | 12;
  videoTempo: number;
  audioPolicy: AudioPolicy;
  trimStartMs: number;
  // Batch
  variantCount: number;
  randomizeFilename: boolean;
}

export const DEFAULT_SANITIZER_CONFIG: SanitizerConfig = {
  mode: 'auto',
  preset: 'ad_unique_auto',
  flip: 'none',
  rotateDeg: 0,
  pixelShiftX: 0,
  pixelShiftY: 0,
  scalePercent: 100,
  outputFormat: 'auto_clean',
  quality: 92,
  blur: 0,
  noiseReduction: 0,
  sharpness: 0,
  noiseType: 'none',
  noiseIntensity: 0,
  monochromeNoise: true,
  grayscale: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  vignette: 0,
  borderWidth: 0,
  borderColor: '#ffffff',
  borderRadius: 0,
  watermarkText: '',
  watermarkPosition: 'bottom-right',
  watermarkOpacity: 25,
  watermarkSize: 20,
  videoEngine: 'ffmpeg_server',
  videoGrain: 2,
  videoFps: 0,
  videoBitrateMbps: 0,
  videoTempo: 1,
  audioPolicy: 'clean_keep',
  trimStartMs: 0,
  variantCount: 1,
  randomizeFilename: true,
};

export interface MetadataFinding {
  category:
    | 'EXIF'
    | 'XMP'
    | 'IPTC'
    | 'C2PA_JUMBF'
    | 'ICC_PROFILE'
    | 'PNG_TEXT'
    | 'CONTAINER_META'
    | 'GPS'
    | 'ENCODER_TAG'
    | 'TIMESTAMP';
  marker: string;
  byteLength: number;
  detail: string;
}

export interface MetadataInspectionReport {
  format: 'jpeg' | 'png' | 'webp' | 'mp4' | 'unknown';
  totalBytes: number;
  metadataBytes: number;
  isClean: boolean;
  hasExif: boolean;
  hasXmp: boolean;
  hasIptc: boolean;
  hasC2pa: boolean;
  hasGpsHint: boolean;
  hasEncoderTags: boolean;
  entries: MetadataFinding[];
}

function readU32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3]) >>>
    0
  );
}

function readU32LE(buf: Uint8Array, offset: number): number {
  return (
    (buf[offset] | (buf[offset + 1] << 8) | (buf[offset + 2] << 16) | (buf[offset + 3] << 24)) >>>
    0
  );
}

function readAscii(buf: Uint8Array, start: number, len: number): string {
  const end = Math.min(buf.length, start + len);
  let out = '';
  for (let i = start; i < end; i++) {
    const c = buf[i];
    out += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
  }
  return out;
}

function scanAsciiSnippet(buf: Uint8Array, start: number, maxScan = 512): string {
  const raw = readAscii(buf, start, maxScan);
  const tokens = raw.match(/[A-Za-z0-9_.:/-]{4,}/g) || [];
  return tokens.slice(0, 6).join(' ');
}

function finalizeReport(
  format: MetadataInspectionReport['format'],
  totalBytes: number,
  entries: MetadataFinding[]
): MetadataInspectionReport {
  const cats = new Set(entries.map((e) => e.category));
  const metadataBytes = entries.reduce((sum, e) => sum + e.byteLength, 0);
  return {
    format,
    totalBytes,
    metadataBytes,
    isClean: entries.length === 0,
    hasExif: cats.has('EXIF'),
    hasXmp: cats.has('XMP'),
    hasIptc: cats.has('IPTC'),
    hasC2pa: cats.has('C2PA_JUMBF'),
    hasGpsHint: cats.has('GPS'),
    hasEncoderTags: cats.has('ENCODER_TAG'),
    entries,
  };
}

/**
 * Pure-TS binary metadata scanner across JPEG, PNG, WebP, and ISO-BMFF (MP4/MOV).
 * Inspects headers, JUMBF/C2PA boxes, XMP packets, EXIF/IPTC chunks, and QuickTime atoms.
 */
export function inspectMediaMetadata(bytes: Uint8Array): MetadataInspectionReport {
  const entries: MetadataFinding[] = [];
  if (!bytes || bytes.length < 12) {
    return finalizeReport('unknown', bytes?.length || 0, entries);
  }

  // 1. JPEG (FF D8)
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2;
    while (pos + 4 <= bytes.length) {
      if (bytes[pos] !== 0xff) break;
      while (pos < bytes.length && bytes[pos] === 0xff) pos++;
      if (pos >= bytes.length) break;
      const marker = bytes[pos++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (pos + 2 > bytes.length) break;
      const segLen = (bytes[pos] << 8) | bytes[pos + 1];
      if (segLen < 2 || pos + segLen > bytes.length) break;
      const dataStart = pos + 2;
      const dataLen = segLen - 2;
      const head = readAscii(bytes, dataStart, Math.min(48, dataLen));

      if (marker === 0xe1) {
        if (head.startsWith('Exif')) {
          entries.push({
            category: 'EXIF',
            marker: 'APP1 (Exif)',
            byteLength: segLen,
            detail: scanAsciiSnippet(bytes, dataStart, Math.min(dataLen, 256)) || 'Camera/Device EXIF IFD',
          });
          const bodyAscii = readAscii(bytes, dataStart, Math.min(dataLen, 4096));
          if (/GPS|Latitude|Longitude/i.test(bodyAscii)) {
            entries.push({
              category: 'GPS',
              marker: 'EXIF GPS IFD',
              byteLength: 0,
              detail: 'GPS geolocation indicator present in EXIF',
            });
          }
        } else if (head.includes('adobe.com/xap') || head.includes('<x:xmpmeta')) {
          entries.push({
            category: 'XMP',
            marker: 'APP1 (XMP)',
            byteLength: segLen,
            detail: scanAsciiSnippet(bytes, dataStart, Math.min(dataLen, 320)) || 'Adobe XMP provenance XML',
          });
        } else {
          entries.push({
            category: 'CONTAINER_META',
            marker: 'APP1',
            byteLength: segLen,
            detail: head.trim() || 'Auxiliary APP1 segment',
          });
        }
      } else if (marker === 0xe2 && head.includes('ICC_PROFILE')) {
        entries.push({
          category: 'ICC_PROFILE',
          marker: 'APP2 (ICC)',
          byteLength: segLen,
          detail: 'Embedded ICC color profile',
        });
      } else if (marker === 0xeb || head.includes('jumb') || head.includes('c2pa')) {
        entries.push({
          category: 'C2PA_JUMBF',
          marker: 'APP11 (JUMBF/C2PA)',
          byteLength: segLen,
          detail: 'C2PA Content Credentials / JUMBF provenance box',
        });
      } else if (marker === 0xed || head.includes('Photoshop')) {
        entries.push({
          category: 'IPTC',
          marker: 'APP13 (IPTC-IIM)',
          byteLength: segLen,
          detail: scanAsciiSnippet(bytes, dataStart, Math.min(dataLen, 256)) || 'Photoshop / IPTC records',
        });
      } else if (marker === 0xfe) {
        entries.push({
          category: 'CONTAINER_META',
          marker: 'COM',
          byteLength: segLen,
          detail: readAscii(bytes, dataStart, Math.min(120, dataLen)).trim(),
        });
      } else if (marker >= 0xe3 && marker <= 0xef) {
        entries.push({
          category: 'CONTAINER_META',
          marker: `APP${marker - 0xe0}`,
          byteLength: segLen,
          detail: scanAsciiSnippet(bytes, dataStart, 128) || 'Vendor application segment',
        });
      }

      pos += segLen;
    }
    return finalizeReport('jpeg', bytes.length, entries);
  }

  // 2. PNG (89 50 4E 47 0D 0A 1A 0A)
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    let pos = 8;
    while (pos + 12 <= bytes.length) {
      const chunkLen = readU32BE(bytes, pos);
      const chunkType = readAscii(bytes, pos + 4, 4);
      const dataStart = pos + 8;
      if (dataStart + chunkLen + 4 > bytes.length) break;

      if (chunkType === 'eXIf') {
        entries.push({
          category: 'EXIF',
          marker: 'PNG eXIf',
          byteLength: chunkLen + 12,
          detail: scanAsciiSnippet(bytes, dataStart, Math.min(chunkLen, 256)) || 'Embedded PNG EXIF block',
        });
      } else if (chunkType === 'caBX') {
        entries.push({
          category: 'C2PA_JUMBF',
          marker: 'PNG caBX',
          byteLength: chunkLen + 12,
          detail: 'C2PA Content Credentials chunk',
        });
      } else if (chunkType === 'iTXt' || chunkType === 'tEXt' || chunkType === 'zTXt') {
        const preview = readAscii(bytes, dataStart, Math.min(chunkLen, 160));
        if (preview.includes('com.adobe.xmp') || preview.includes('xmpmeta')) {
          entries.push({
            category: 'XMP',
            marker: `PNG ${chunkType} (XMP)`,
            byteLength: chunkLen + 12,
            detail: scanAsciiSnippet(bytes, dataStart, 240) || 'Embedded XMP metadata packet',
          });
        } else {
          entries.push({
            category: 'PNG_TEXT',
            marker: `PNG ${chunkType}`,
            byteLength: chunkLen + 12,
            detail: preview.trim().slice(0, 100) || 'Textual metadata / prompt chunk',
          });
        }
      } else if (chunkType === 'iCCP') {
        entries.push({
          category: 'ICC_PROFILE',
          marker: 'PNG iCCP',
          byteLength: chunkLen + 12,
          detail: 'ICC color profile chunk',
        });
      } else if (chunkType === 'tIME') {
        entries.push({
          category: 'TIMESTAMP',
          marker: 'PNG tIME',
          byteLength: chunkLen + 12,
          detail: 'Last-modified timestamp chunk',
        });
      }

      if (chunkType === 'IEND') break;
      pos = dataStart + chunkLen + 4;
    }
    return finalizeReport('png', bytes.length, entries);
  }

  // 3. WebP (RIFF .... WEBP)
  if (readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP') {
    let pos = 12;
    while (pos + 8 <= bytes.length) {
      const chunkId = readAscii(bytes, pos, 4);
      const chunkSize = readU32LE(bytes, pos + 4);
      const dataStart = pos + 8;
      if (chunkId === 'EXIF') {
        entries.push({
          category: 'EXIF',
          marker: 'WebP EXIF',
          byteLength: chunkSize + 8,
          detail: scanAsciiSnippet(bytes, dataStart, Math.min(chunkSize, 256)) || 'WebP EXIF chunk',
        });
      } else if (chunkId === 'XMP ') {
        entries.push({
          category: 'XMP',
          marker: 'WebP XMP',
          byteLength: chunkSize + 8,
          detail: scanAsciiSnippet(bytes, dataStart, Math.min(chunkSize, 256)) || 'WebP XMP packet',
        });
      } else if (chunkId === 'ICCP') {
        entries.push({
          category: 'ICC_PROFILE',
          marker: 'WebP ICCP',
          byteLength: chunkSize + 8,
          detail: 'WebP ICC color profile',
        });
      }
      pos = dataStart + chunkSize + (chunkSize % 2);
      if (pos <= dataStart) break;
    }
    return finalizeReport('webp', bytes.length, entries);
  }

  // 4. MP4 / MOV ISO-BMFF (ftyp at offset 4)
  if (readAscii(bytes, 4, 4) === 'ftyp') {
    const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'udta', 'meta', 'ilst']);
    const walkAtoms = (start: number, end: number, depth: number) => {
      if (depth > 6) return;
      let pos = start;
      while (pos + 8 <= end) {
        let size = readU32BE(bytes, pos);
        const type = readAscii(bytes, pos + 4, 4);
        let headerSize = 8;
        if (size === 1 && pos + 16 <= end) {
          size = readU32BE(bytes, pos + 12);
          headerSize = 16;
        } else if (size === 0) {
          size = end - pos;
        }
        if (size < headerSize || pos + size > end) break;
        const bodyStart = pos + headerSize;
        const bodyEnd = pos + size;

        if (type === 'udta' || type === 'meta' || type === 'ilst' || type === 'chpl') {
          entries.push({
            category: 'CONTAINER_META',
            marker: `MP4 ${type}`,
            byteLength: size,
            detail: scanAsciiSnippet(bytes, bodyStart, Math.min(bodyEnd - bodyStart, 256)) || `Container ${type} metadata atom`,
          });
        } else if (type === 'uuid' || type === 'jumb' || type === 'c2pa') {
          const snippet = readAscii(bytes, bodyStart, Math.min(bodyEnd - bodyStart, 320));
          if (/c2pa|jumb|contentcredentials/i.test(snippet)) {
            entries.push({
              category: 'C2PA_JUMBF',
              marker: `MP4 ${type} (C2PA)`,
              byteLength: size,
              detail: 'C2PA / JUMBF provenance manifest box',
            });
          } else if (/adobe|xmp/i.test(snippet)) {
            entries.push({
              category: 'XMP',
              marker: `MP4 ${type} (XMP)`,
              byteLength: size,
              detail: scanAsciiSnippet(bytes, bodyStart, 200) || 'Embedded XMP UUID packet',
            });
          } else {
            entries.push({
              category: 'CONTAINER_META',
              marker: `MP4 ${type}`,
              byteLength: size,
              detail: scanAsciiSnippet(bytes, bodyStart, 180) || 'Custom UUID metadata box',
            });
          }
        } else if (type === 'XMP_') {
          entries.push({
            category: 'XMP',
            marker: 'MP4 XMP_',
            byteLength: size,
            detail: scanAsciiSnippet(bytes, bodyStart, 256) || 'MP4 XMP XML atom',
          });
        } else if (type.endsWith('xyz') || type === '©xyz') {
          entries.push({
            category: 'GPS',
            marker: 'QuickTime GPS',
            byteLength: size,
            detail: readAscii(bytes, bodyStart, Math.min(bodyEnd - bodyStart, 64)).trim() || 'GPS location atom',
          });
        } else if (type.endsWith('too') || type === '©too') {
          entries.push({
            category: 'ENCODER_TAG',
            marker: 'Encoder Signature',
            byteLength: size,
            detail: scanAsciiSnippet(bytes, bodyStart, 128) || 'Software encoder identifier',
          });
        } else if (type === 'mvhd' && bodyEnd - bodyStart >= 16) {
          const version = bytes[bodyStart];
          const creationTime = version === 1 ? readU32BE(bytes, bodyStart + 8) : readU32BE(bytes, bodyStart + 4);
          if (creationTime > 0) {
            entries.push({
              category: 'TIMESTAMP',
              marker: 'MP4 mvhd creation_time',
              byteLength: 8,
              detail: `Non-zero container timestamp (${creationTime})`,
            });
          }
        }

        if (CONTAINER_BOXES.has(type) && type !== 'mdat') {
          const childStart = type === 'meta' ? Math.min(bodyEnd, bodyStart + 4) : bodyStart;
          walkAtoms(childStart, bodyEnd, depth + 1);
        }

        pos = bodyEnd;
      }
    };

    walkAtoms(0, bytes.length, 0);
    return finalizeReport('mp4', bytes.length, entries);
  }

  return finalizeReport('unknown', bytes.length, entries);
}

/**
 * Computes a 64-bit Difference Hash (dHash, 16 hex chars) directly from RGBA pixels.
 */
export function computeDHashFromRgba(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): string {
  if (!rgba || width <= 0 || height <= 0) return '0000000000000000';
  const gridW = 9;
  const gridH = 8;
  const luma = new Float64Array(gridW * gridH);

  for (let gy = 0; gy < gridH; gy++) {
    const sy = Math.min(height - 1, Math.floor(((gy + 0.5) * height) / gridH));
    for (let gx = 0; gx < gridW; gx++) {
      const sx = Math.min(width - 1, Math.floor(((gx + 0.5) * width) / gridW));
      const idx = (sy * width + sx) * 4;
      luma[gy * gridW + gx] = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    }
  }

  let hi = 0;
  let lo = 0;
  let bitIdx = 0;
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < 8; x++) {
      const bit = luma[y * gridW + x] > luma[y * gridW + x + 1] ? 1 : 0;
      if (bitIdx < 32) {
        hi = ((hi << 1) | bit) >>> 0;
      } else {
        lo = ((lo << 1) | bit) >>> 0;
      }
      bitIdx++;
    }
  }
  return hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
}

export function hammingDistanceHex(hexA: string, hexB: string): { bits: number; similarityPct: number } {
  if (!hexA || !hexB || hexA.length !== hexB.length) {
    return { bits: 0, similarityPct: 100 };
  }
  let diff = 0;
  for (let i = 0; i < hexA.length; i++) {
    const x = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    if (!Number.isNaN(x)) {
      diff += ((x >> 3) & 1) + ((x >> 2) & 1) + ((x >> 1) & 1) + (x & 1);
    }
  }
  const totalBits = hexA.length * 4;
  return {
    bits: diff,
    similarityPct: Math.round(((totalBits - diff) / totalBits) * 1000) / 10,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an Auto-Mode creative sanitization configuration given a preset and deterministic/random seed.
 */
export function buildAutoSanitizerConfig(
  seed: number,
  preset: SanitizerPreset = 'ad_unique_auto',
  baseOverrides: Partial<SanitizerConfig> = {}
): SanitizerConfig {
  const rand = mulberry32(seed);
  if (preset === 'clean_scrub') {
    return {
      ...DEFAULT_SANITIZER_CONFIG,
      ...baseOverrides,
      mode: 'auto',
      preset,
      quality: 94,
    };
  }
  if (preset === 'clarity_film') {
    return {
      ...DEFAULT_SANITIZER_CONFIG,
      ...baseOverrides,
      mode: 'auto',
      preset,
      quality: Math.round(90 + rand() * 5),
      pixelShiftX: Math.round(1 + rand() * 2),
      pixelShiftY: Math.round(1 + rand() * 2),
      sharpness: 2,
      noiseType: 'film_grain',
      noiseIntensity: Math.round(2 + rand() * 2),
      videoGrain: Math.round(3 + rand() * 3),
      contrast: 2,
      saturation: 2,
      vignette: 4,
    };
  }
  if (preset === 'aggressive_grid') {
    return {
      ...DEFAULT_SANITIZER_CONFIG,
      ...baseOverrides,
      mode: 'auto',
      preset,
      rotateDeg: Number(((rand() > 0.5 ? 1 : -1) * (0.3 + rand() * 0.6)).toFixed(2)),
      pixelShiftX: Math.round(2 + rand() * 3),
      pixelShiftY: Math.round(2 + rand() * 3),
      scalePercent: Number((98.5 + rand() * 1.2).toFixed(1)),
      quality: Math.round(86 + rand() * 7),
      noiseType: 'film_grain',
      noiseIntensity: Math.round(3 + rand() * 3),
      videoGrain: Math.round(4 + rand() * 4),
      sharpness: 2,
      brightness: Math.round((rand() - 0.5) * 4),
      contrast: Math.round(1 + rand() * 3),
      videoTempo: Number((0.99 + rand() * 0.02).toFixed(2)),
    };
  }
  // ad_unique_auto (Balanced visually lossless creative refresh)
  return {
    ...DEFAULT_SANITIZER_CONFIG,
    ...baseOverrides,
    mode: 'auto',
    preset: 'ad_unique_auto',
    rotateDeg: Number(((rand() - 0.5) * 0.6).toFixed(2)),
    pixelShiftX: Math.round(1 + rand() * 2),
    pixelShiftY: Math.round(1 + rand() * 2),
    quality: Math.round(89 + rand() * 6),
    noiseType: 'film_grain',
    noiseIntensity: Math.round(1 + rand() * 2),
    videoGrain: Math.round(2 + rand() * 2),
    brightness: Math.round((rand() - 0.5) * 3),
    contrast: Math.round((rand() - 0.5) * 3),
    saturation: Math.round((rand() - 0.5) * 3),
  };
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [255, 255, 255];
}

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number
): [number, number, number, number] {
  const cx = Math.max(0, Math.min(w - 1, x));
  const cy = Math.max(0, Math.min(h - 1, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const dx = cx - x0;
  const dy = cy - y0;

  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;

  const w00 = (1 - dx) * (1 - dy);
  const w10 = dx * (1 - dy);
  const w01 = (1 - dx) * dy;
  const w11 = dx * dy;

  return [
    src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11,
    src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11,
    src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11,
    src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11,
  ];
}

function boxBlur3x3(buf: Uint8ClampedArray, w: number, h: number, blend: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(buf.length);
  const alpha = Math.max(0, Math.min(1, blend));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let ky = -1; ky <= 1; ky++) {
        const ny = y + ky;
        if (ny < 0 || ny >= h) continue;
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          if (nx < 0 || nx >= w) continue;
          const o = (ny * w + nx) * 4;
          r += buf[o];
          g += buf[o + 1];
          b += buf[o + 2];
          count++;
        }
      }
      const dst = (y * w + x) * 4;
      out[dst] = clampByte(buf[dst] * (1 - alpha) + (r / count) * alpha);
      out[dst + 1] = clampByte(buf[dst + 1] * (1 - alpha) + (g / count) * alpha);
      out[dst + 2] = clampByte(buf[dst + 2] * (1 - alpha) + (b / count) * alpha);
      out[dst + 3] = buf[dst + 3];
    }
  }
  return out;
}

/**
 * Pure-TS full RGBA creative sanitization DSP pipeline (flip, micro-rotate with zoom-to-fill,
 * pixel shift, spatial denoise, Gaussian blur, unsharp mask sharpen, tone/grayscale/vignette,
 * noise injection, and frame border). Operates deterministically per seed.
 */
export function applyPixelDspToRgba(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  cfg: SanitizerConfig,
  seed = 1337
): Uint8ClampedArray<ArrayBuffer> {
  let buf: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(srcRgba.length);
  buf.set(srcRgba);

  // 1. Geometry: Flip + Micro-Rotate + Pixel Shift + Micro-Scale with automatic corner crop-to-fill
  const hasGeo =
    cfg.flip !== 'none' ||
    Math.abs(cfg.rotateDeg) > 0.001 ||
    cfg.pixelShiftX !== 0 ||
    cfg.pixelShiftY !== 0 ||
    Math.abs(cfg.scalePercent - 100) > 0.05;

  if (hasGeo) {
    const out = new Uint8ClampedArray(buf.length);
    const rad = (-cfg.rotateDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const absCos = Math.abs(cos);
    const absSin = Math.abs(sin);
    const autoCoverZoom = Math.max(
      1,
      absCos + absSin * Math.max(width / Math.max(1, height), height / Math.max(1, width))
    );
    const userZoom = 100 / Math.max(50, Math.min(100, cfg.scalePercent || 100));
    const zoom = autoCoverZoom * userZoom;
    const cx = (width - 1) / 2;
    const cy = (height - 1) / 2;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sx = x;
        let sy = y;
        if (cfg.flip === 'horizontal' || cfg.flip === 'both') sx = width - 1 - sx;
        if (cfg.flip === 'vertical' || cfg.flip === 'both') sy = height - 1 - sy;

        const dx = (sx - cx) / zoom;
        const dy = (sy - cy) / zoom;
        const rx = dx * cos - dy * sin + cx + (cfg.pixelShiftX || 0);
        const ry = dx * sin + dy * cos + cy + (cfg.pixelShiftY || 0);
        const [r, g, b, a] = sampleBilinear(buf, width, height, rx, ry);
        const o = (y * width + x) * 4;
        out[o] = clampByte(r);
        out[o + 1] = clampByte(g);
        out[o + 2] = clampByte(b);
        out[o + 3] = clampByte(a);
      }
    }
    buf = out;
  }

  // 2. Noise Reduction (spatial edge-preserving smooth)
  if (cfg.noiseReduction > 0) {
    const strength = Math.min(1, cfg.noiseReduction / 10);
    const smoothed = boxBlur3x3(buf, width, height, 0.85);
    for (let i = 0; i < buf.length; i += 4) {
      const diff =
        (Math.abs(buf[i] - smoothed[i]) +
          Math.abs(buf[i + 1] - smoothed[i + 1]) +
          Math.abs(buf[i + 2] - smoothed[i + 2])) /
        3;
      const preserve = Math.max(0, 1 - diff / 42) * strength;
      buf[i] = clampByte(buf[i] * (1 - preserve) + smoothed[i] * preserve);
      buf[i + 1] = clampByte(buf[i + 1] * (1 - preserve) + smoothed[i + 1] * preserve);
      buf[i + 2] = clampByte(buf[i + 2] * (1 - preserve) + smoothed[i + 2] * preserve);
    }
  }

  // 3. Gaussian-like Multi-Pass Blur
  if (cfg.blur > 0) {
    const passes = Math.max(1, Math.min(6, Math.round(cfg.blur)));
    const alpha = Math.min(1, 0.45 + cfg.blur * 0.08);
    for (let p = 0; p < passes; p++) {
      buf = boxBlur3x3(buf, width, height, alpha);
    }
  }

  // 4. Unsharp Mask Sharpness
  if (cfg.sharpness > 0) {
    const blurred = boxBlur3x3(buf, width, height, 1);
    const amount = cfg.sharpness * 0.28;
    for (let i = 0; i < buf.length; i += 4) {
      buf[i] = clampByte(buf[i] + amount * (buf[i] - blurred[i]));
      buf[i + 1] = clampByte(buf[i + 1] + amount * (buf[i + 1] - blurred[i + 1]));
      buf[i + 2] = clampByte(buf[i + 2] + amount * (buf[i + 2] - blurred[i + 2]));
    }
  }

  // 5. Tone Adjustments (Brightness, Contrast, Saturation, Grayscale, Vignette)
  const hasTone =
    cfg.grayscale ||
    cfg.brightness !== 0 ||
    cfg.contrast !== 0 ||
    cfg.saturation !== 0 ||
    cfg.vignette > 0;
  if (hasTone) {
    const brightDelta = cfg.brightness * 2.2;
    const cFactor = (100 + cfg.contrast * 1.4) / 100;
    const sFactor = (100 + cfg.saturation * 2) / 100;
    const vStrength = Math.max(0, Math.min(0.65, (cfg.vignette || 0) / 100));
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy) || 1;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        let r = (buf[i] - 128) * cFactor + 128 + brightDelta;
        let g = (buf[i + 1] - 128) * cFactor + 128 + brightDelta;
        let b = (buf[i + 2] - 128) * cFactor + 128 + brightDelta;

        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (cfg.grayscale) {
          r = g = b = luma;
        } else if (cfg.saturation !== 0) {
          r = luma + (r - luma) * sFactor;
          g = luma + (g - luma) * sFactor;
          b = luma + (b - luma) * sFactor;
        }

        if (vStrength > 0) {
          const distNorm = Math.hypot(x - cx, y - cy) / maxR;
          const darkFactor = 1 - vStrength * distNorm * distNorm;
          r *= darkFactor;
          g *= darkFactor;
          b *= darkFactor;
        }

        buf[i] = clampByte(r);
        buf[i + 1] = clampByte(g);
        buf[i + 2] = clampByte(b);
      }
    }
  }

  // 6. Noise Injection (Gaussian / Uniform / Organic Film Grain / Salt & Pepper)
  if (cfg.noiseType !== 'none' && cfg.noiseIntensity > 0) {
    const rand = mulberry32(seed ^ 0x9e3779b9);
    const amp = cfg.noiseIntensity * 2.1;

    for (let i = 0; i < buf.length; i += 4) {
      if (cfg.noiseType === 'salt_pepper') {
        const p = rand();
        const threshold = Math.min(0.18, cfg.noiseIntensity * 0.005);
        if (p < threshold * 0.5) {
          buf[i] = buf[i + 1] = buf[i + 2] = 0;
        } else if (p < threshold) {
          buf[i] = buf[i + 1] = buf[i + 2] = 255;
        }
        continue;
      }

      const sampleDelta = () => {
        if (cfg.noiseType === 'uniform') {
          return (rand() * 2 - 1) * amp;
        }
        // Approximate Gaussian via Irwin-Hall 3-sample mean (fast & zero NaN)
        const gApprox = (rand() + rand() + rand() - 1.5) * 1.4;
        if (cfg.noiseType === 'film_grain') {
          const luma = (buf[i] + buf[i + 1] + buf[i + 2]) / 765;
          const midtoneWeight = 0.65 + 0.7 * (1 - Math.abs(luma - 0.5) * 2);
          return gApprox * amp * midtoneWeight;
        }
        return gApprox * amp;
      };

      if (cfg.monochromeNoise || cfg.noiseType === 'film_grain') {
        const d = sampleDelta();
        buf[i] = clampByte(buf[i] + d);
        buf[i + 1] = clampByte(buf[i + 1] + d);
        buf[i + 2] = clampByte(buf[i + 2] + d);
      } else {
        buf[i] = clampByte(buf[i] + sampleDelta());
        buf[i + 1] = clampByte(buf[i + 1] + sampleDelta());
        buf[i + 2] = clampByte(buf[i + 2] + sampleDelta());
      }
    }
  }

  // 7. Frame / Border
  if (cfg.borderWidth > 0) {
    const bw = Math.min(Math.floor(Math.min(width, height) / 4), Math.round(cfg.borderWidth));
    const [br, bg, bb] = parseHexColor(cfg.borderColor);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (x < bw || x >= width - bw || y < bw || y >= height - bw) {
          const o = (y * width + x) * 4;
          buf[o] = br;
          buf[o + 1] = bg;
          buf[o + 2] = bb;
          buf[o + 3] = 255;
        }
      }
    }
  }

  return buf;
}

/**
 * Removes metadata atoms (`udta`, `meta`, `ilst`, `XMP_`, `chpl`, `uuid`, `jumb`, `c2pa`) from
 * MP4/MOV (`moov` and top-level) containers and adjusts `stco` / `co64` chunk offsets cleanly.
 */
export function stripMp4MetadataAtoms(bytes: Uint8Array): Uint8Array {
  if (!bytes || bytes.length < 16 || readAscii(bytes, 4, 4) !== 'ftyp') {
    return bytes;
  }

  const STRIP_BOXES = new Set(['udta', 'meta', 'ilst', 'XMP_', 'chpl', 'uuid', 'jumb', 'c2pa', 'free', 'skip']);

  const readTopLevel = (): Array<{ type: string; start: number; end: number }> => {
    const boxes: Array<{ type: string; start: number; end: number }> = [];
    let pos = 0;
    while (pos + 8 <= bytes.length) {
      let size = readU32BE(bytes, pos);
      const type = readAscii(bytes, pos + 4, 4);
      if (size === 1 && pos + 16 <= bytes.length) {
        size = readU32BE(bytes, pos + 12);
      } else if (size === 0) {
        size = bytes.length - pos;
      }
      if (size < 8 || pos + size > bytes.length) return [];
      boxes.push({ type, start: pos, end: pos + size });
      pos += size;
    }
    return boxes;
  };

  const topBoxes = readTopLevel();
  if (topBoxes.length === 0) return bytes;

  const shiftOffsetsInContainer = (buf: Uint8Array, start: number, end: number, thresholdOffset: number, delta: number) => {
    let pos = start;
    while (pos + 8 <= end) {
      const size = readU32BE(buf, pos);
      const type = readAscii(buf, pos + 4, 4);
      if (size < 8 || pos + size > end) break;
      const bodyStart = pos + 8;
      const bodyEnd = pos + size;
      if (type === 'stco' && bodyEnd - bodyStart >= 8) {
        const count = readU32BE(buf, bodyStart + 4);
        const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
        for (let i = 0; i < count && bodyStart + 8 + i * 4 + 4 <= bodyEnd; i++) {
          const off = view.getUint32(bodyStart + 8 + i * 4, false);
          if (off >= thresholdOffset) {
            view.setUint32(bodyStart + 8 + i * 4, Math.max(0, off - delta), false);
          }
        }
      } else if (type === 'co64' && bodyEnd - bodyStart >= 8) {
        const count = readU32BE(buf, bodyStart + 4);
        const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
        for (let i = 0; i < count && bodyStart + 8 + i * 8 + 8 <= bodyEnd; i++) {
          const off = view.getBigUint64(bodyStart + 8 + i * 8, false);
          if (off >= BigInt(thresholdOffset)) {
            view.setBigUint64(bodyStart + 8 + i * 8, off - BigInt(delta), false);
          }
        }
      } else if (type === 'trak' || type === 'mdia' || type === 'minf' || type === 'stbl') {
        shiftOffsetsInContainer(buf, bodyStart, bodyEnd, thresholdOffset, delta);
      }
      pos = bodyEnd;
    }
  };

  let totalRemovedBeforeMdat = 0;
  let mdatOriginalStart = Number.MAX_SAFE_INTEGER;
  for (const b of topBoxes) {
    if (b.type === 'mdat' && b.start < mdatOriginalStart) {
      mdatOriginalStart = b.start;
    }
  }

  const outChunks: Uint8Array[] = [];
  const moovPatchRecords: Array<{ chunkIndex: number; removedBytes: number; origMoovStart: number }> = [];

  for (const b of topBoxes) {
    if (STRIP_BOXES.has(b.type)) {
      if (b.start < mdatOriginalStart) totalRemovedBeforeMdat += b.end - b.start;
      continue;
    }

    if (b.type === 'moov') {
      const moovHeaderSize = 8;
      const keptChildren: Uint8Array[] = [];
      let childPos = b.start + moovHeaderSize;
      let removedInMoov = 0;
      while (childPos + 8 <= b.end) {
        const cSize = readU32BE(bytes, childPos);
        const cType = readAscii(bytes, childPos + 4, 4);
        if (cSize < 8 || childPos + cSize > b.end) {
          keptChildren.length = 0;
          break;
        }
        if (STRIP_BOXES.has(cType)) {
          removedInMoov += cSize;
        } else {
          keptChildren.push(bytes.slice(childPos, childPos + cSize));
        }
        childPos += cSize;
      }

      if (keptChildren.length === 0) {
        outChunks.push(bytes.slice(b.start, b.end));
      } else {
        const newMoovSize = moovHeaderSize + keptChildren.reduce((s, c) => s + c.length, 0);
        const newMoov = new Uint8Array(newMoovSize);
        const view = new DataView(newMoov.buffer);
        view.setUint32(0, newMoovSize, false);
        newMoov.set([0x6d, 0x6f, 0x6f, 0x76], 4); // 'moov'
        let cur = moovHeaderSize;
        for (const c of keptChildren) {
          newMoov.set(c, cur);
          cur += c.length;
        }
        if (b.start < mdatOriginalStart) totalRemovedBeforeMdat += removedInMoov;
        moovPatchRecords.push({ chunkIndex: outChunks.length, removedBytes: removedInMoov, origMoovStart: b.start });
        outChunks.push(newMoov);
      }
      continue;
    }

    outChunks.push(bytes.slice(b.start, b.end));
  }

  for (const rec of moovPatchRecords) {
    if (totalRemovedBeforeMdat > 0 && rec.origMoovStart < mdatOriginalStart) {
      const chunk = outChunks[rec.chunkIndex];
      shiftOffsetsInContainer(chunk, 8, chunk.length, mdatOriginalStart, totalRemovedBeforeMdat);
    }
  }

  const finalLen = outChunks.reduce((s, c) => s + c.length, 0);
  const finalBuf = new Uint8Array(finalLen);
  let pos = 0;
  for (const c of outChunks) {
    finalBuf.set(c, pos);
    pos += c.length;
  }
  return finalBuf;
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Pure-TS PKZIP STORE archive builder for multi-variant creative batch downloads.
 */
export function buildZipArchive(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  const encoder = new TextEncoder();

  for (const file of files) {
    const cleanName = file.name.replace(/^\/+/, '').replace(/\.\./g, '_');
    const nameBytes = encoder.encode(cleanName);
    const data = file.data;
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename
    lv.setUint16(8, 0, true); // STORE
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const totalSize = offset + centralSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;
  for (const p of localParts) {
    archive.set(p, cursor);
    cursor += p.length;
  }
  for (const p of centralParts) {
    archive.set(p, cursor);
    cursor += p.length;
  }
  archive.set(eocd, cursor);
  return archive;
}
