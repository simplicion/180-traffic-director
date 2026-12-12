import {
  BitMorphMetrics,
  BitMorphMode,
  BitMorphPixelSample,
  DecodedWatermarkResult,
  RedactRegion,
  TransformRecipe,
} from './types';
import {
  DecodedRgbaImage,
  crc32,
  decodePng,
  encodePng,
  resizeRgba,
} from './png-codec.service';

const WM_MAGIC = [0x4d, 0x46, 0x57, 0x4d]; // "MFWM"

function flattenAlphaToWhite(rgba: Uint8Array): Uint8Array {
  let hasAlpha = false;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] < 255) {
      hasAlpha = true;
      break;
    }
  }
  if (!hasAlpha) return rgba;
  const out = new Uint8Array(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255;
    const inv = 1 - a;
    out[i] = Math.round(rgba[i] * a + 255 * inv);
    out[i + 1] = Math.round(rgba[i + 1] * a + 255 * inv);
    out[i + 2] = Math.round(rgba[i + 2] * a + 255 * inv);
    out[i + 3] = 255;
  }
  return out;
}

function popcountByte(b: number): number {
  let x = b & 0xff;
  let c = 0;
  while (x) {
    c += x & 1;
    x >>>= 1;
  }
  return c;
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    r.toString(16).padStart(2, '0').toUpperCase() +
    g.toString(16).padStart(2, '0').toUpperCase() +
    b.toString(16).padStart(2, '0').toUpperCase()
  );
}

/**
 * Computes PSNR and MSE over RGB channels of two equal-sized RGBA buffers.
 */
export function computeMetrics(aRgba: Uint8Array, bRgba: Uint8Array, pixelCount: number): { mse: number; psnrDb: number } {
  let sumSq = 0;
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    const dr = aRgba[o] - bRgba[o];
    const dg = aRgba[o + 1] - bRgba[o + 1];
    const db = aRgba[o + 2] - bRgba[o + 2];
    sumSq += dr * dr + dg * dg + db * db;
  }
  const mse = sumSq / (pixelCount * 3);
  const psnrDb = mse === 0 ? 99.999 : 10 * Math.log10((255 * 255) / mse);
  return { mse, psnrDb };
}

/**
 * Merges the top `keepBits` MSB bit-planes of `refRgba` with the low `(8 - keepBits)` LSB bit-planes of `tgtRgba`.
 */
export function bitplaneMerge(refRgba: Uint8Array, tgtRgba: Uint8Array, keepBits: number): Uint8Array {
  const k = Math.max(0, Math.min(8, Math.round(keepBits)));
  const hiMask = (0xff << (8 - k)) & 0xff;
  const loMask = ~hiMask & 0xff;
  const out = new Uint8Array(refRgba.length);
  for (let i = 0; i < refRgba.length; i += 4) {
    out[i] = (refRgba[i] & hiMask) | (tgtRgba[i] & loMask);
    out[i + 1] = (refRgba[i + 1] & hiMask) | (tgtRgba[i + 1] & loMask);
    out[i + 2] = (refRgba[i + 2] & hiMask) | (tgtRgba[i + 2] & loMask);
    out[i + 3] = 255;
  }
  return out;
}

/**
 * Pure-TS foreground segmentation combining border-palette clustering,
 * edge-connected flood fill, center-weighted saliency fallback, and 3x3 morphological cleanup.
 */
export function autoSegmentSubject(refRgba: Uint8Array, width: number, height: number): Uint8Array {
  const n = width * height;
  const mask = new Uint8Array(n);

  // Sample border perimeter colors (2px or ~2% edge strip)
  const bx = Math.max(1, Math.floor(width * 0.02));
  const by = Math.max(1, Math.floor(height * 0.02));
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let bCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < bx || x >= width - bx || y < by || y >= height - by) {
        const o = (y * width + x) * 4;
        sumR += refRgba[o];
        sumG += refRgba[o + 1];
        sumB += refRgba[o + 2];
        bCount++;
      }
    }
  }
  const bgR = sumR / Math.max(1, bCount);
  const bgG = sumG / Math.max(1, bCount);
  const bgB = sumB / Math.max(1, bCount);

  // Measure perimeter variance to tell solid/studio backgrounds apart from full-bleed photos
  let varSum = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < bx || x >= width - bx || y < by || y >= height - by) {
        const o = (y * width + x) * 4;
        const dr = refRgba[o] - bgR;
        const dg = refRgba[o + 1] - bgG;
        const db = refRgba[o + 2] - bgB;
        varSum += Math.sqrt(dr * dr + dg * dg + db * db);
      }
    }
  }
  const borderStd = varSum / Math.max(1, bCount);

  if (borderStd < 38) {
    // Clean studio/solid background: BFS flood-fill inward from the 4 outer edges
    const visitedBg = new Uint8Array(n);
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;
    const tol = 42;

    const trySeed = (idx: number) => {
      if (visitedBg[idx]) return;
      const o = idx * 4;
      const d = Math.hypot(refRgba[o] - bgR, refRgba[o + 1] - bgG, refRgba[o + 2] - bgB);
      if (d <= tol) {
        visitedBg[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < width; x++) {
      trySeed(x);
      trySeed((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeed(y * width);
      trySeed(y * width + (width - 1));
    }

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % width;
      const cy = (cur - cx) / width;
      const co = cur * 4;
      const cr = refRgba[co];
      const cg = refRgba[co + 1];
      const cb = refRgba[co + 2];

      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < width - 1 ? cur + 1 : -1,
        cy > 0 ? cur - width : -1,
        cy < height - 1 ? cur + width : -1,
      ];
      for (let k = 0; k < 4; k++) {
        const nb = neighbors[k];
        if (nb < 0 || visitedBg[nb]) continue;
        const no = nb * 4;
        const dBg = Math.hypot(refRgba[no] - bgR, refRgba[no + 1] - bgG, refRgba[no + 2] - bgB);
        const dLocal = Math.hypot(refRgba[no] - cr, refRgba[no + 1] - cg, refRgba[no + 2] - cb);
        if (dBg <= tol || dLocal <= 18) {
          visitedBg[nb] = 1;
          queue[tail++] = nb;
        }
      }
    }

    for (let i = 0; i < n; i++) {
      mask[i] = visitedBg[i] ? 0 : 1;
    }
  } else {
    // Full-bleed busy image: soft center-weighted color saliency vs border mean
    const cx = width * 0.5;
    const cy = height * 0.5;
    const invRx = 1 / Math.max(1, width * 0.44);
    const invRy = 1 / Math.max(1, height * 0.44);
    for (let y = 0; y < height; y++) {
      const dy = (y - cy) * invRy;
      for (let x = 0; x < width; x++) {
        const dx = (x - cx) * invRx;
        const r2 = dx * dx + dy * dy;
        const idx = y * width + x;
        const o = idx * 4;
        const dist = Math.hypot(refRgba[o] - bgR, refRgba[o + 1] - bgG, refRgba[o + 2] - bgB);
        const saliency = dist * (1 - Math.min(0.85, r2 * 0.52));
        mask[idx] = r2 <= 0.65 || (r2 <= 1.25 && saliency > 30) ? 1 : 0;
      }
    }
  }

  // Verify reasonable foreground coverage; fallback to clean center ellipse if degenerate
  let fgCount = 0;
  for (let i = 0; i < n; i++) fgCount += mask[i];
  if (fgCount < n * 0.04 || fgCount > n * 0.94) {
    const cx = width / 2;
    const cy = height / 2;
    const rx = Math.max(1, width * 0.38);
    const ry = Math.max(1, height * 0.38);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        mask[y * width + x] = nx * nx + ny * ny <= 1 ? 1 : 0;
      }
    }
    return mask;
  }

  // 3x3 majority filter to remove isolated speckles without carving a fake border frame
  const smoothed = new Uint8Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let ones = 0;
      let total = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const yy = y + oy;
        if (yy < 0 || yy >= height) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const xx = x + ox;
          if (xx < 0 || xx >= width) continue;
          ones += mask[yy * width + xx];
          total++;
        }
      }
      smoothed[y * width + x] = ones * 2 >= total ? 1 : 0;
    }
  }
  return smoothed;
}

/**
 * Rearranges target pixels onto reference layout using brightness rank-matching + fast swap refinement.
 * Every target pixel is used at most once.
 */
export function permutePixels(
  refRgba: Uint8Array,
  tgtRgba: Uint8Array,
  width: number,
  height: number,
  iters = 200,
  seed = 0,
  mask?: Uint8Array | null
): { rgba: Uint8Array; srcMap: Int32Array } {
  const n = width * height;
  const destIndices: number[] = [];
  if (mask) {
    for (let i = 0; i < n; i++) {
      if (mask[i]) destIndices.push(i);
    }
  } else {
    for (let i = 0; i < n; i++) destIndices.push(i);
  }

  const m = destIndices.length;
  if (m < 2) {
    throw new Error('Mask is too small for pixel permutation');
  }

  // Flat RGB arrays for cache-friendly integer inner loops
  const tR = new Uint8Array(n);
  const tG = new Uint8Array(n);
  const tB = new Uint8Array(n);
  const tLuma = new Int32Array(n);
  const tRank = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = tgtRgba[o];
    const g = tgtRgba[o + 1];
    const b = tgtRgba[o + 2];
    tR[i] = r;
    tG[i] = g;
    tB[i] = b;
    tLuma[i] = r * 299 + g * 587 + b * 114;
    tRank[i] = i;
  }
  tRank.sort((a, b) => tLuma[a] - tLuma[b]);

  const pick = new Int32Array(m);
  if (m === n) {
    pick.set(tRank);
  } else {
    for (let i = 0; i < m; i++) {
      const idx = Math.round((i * (n - 1)) / Math.max(1, m - 1));
      pick[i] = tRank[idx];
    }
  }

  const rR = new Uint8Array(m);
  const rG = new Uint8Array(m);
  const rB = new Uint8Array(m);
  const refLuma = new Int32Array(m);
  const refOrder = new Int32Array(m);
  for (let i = 0; i < m; i++) {
    const o = destIndices[i] * 4;
    const r = refRgba[o];
    const g = refRgba[o + 1];
    const b = refRgba[o + 2];
    rR[i] = r;
    rG[i] = g;
    rB[i] = b;
    refLuma[i] = r * 299 + g * 587 + b * 114;
    refOrder[i] = i;
  }
  refOrder.sort((a, b) => refLuma[a] - refLuma[b]);

  const srcLocal = new Int32Array(m);
  for (let i = 0; i < m; i++) {
    srcLocal[refOrder[i]] = pick[i];
  }

  // Fast swap refinement using exact algebraic dot-product delta:
  // new_err < cur_err  <=>  (ra - rb) * (tb - ta) > 0  (summed over R, G, B)
  let rngState = (seed ^ 0x9e3779b9) >>> 0 || 1;
  const maxRounds = Math.min(400, Math.max(0, Math.round(iters)));
  for (let round = 0; round < maxRounds; round++) {
    for (let a = 0; a < m; a++) {
      rngState ^= rngState << 13;
      rngState ^= rngState >>> 17;
      rngState ^= rngState << 5;
      const b = (rngState >>> 0) % m;
      const sa = srcLocal[a];
      const sb = srcLocal[b];
      if (sa === sb) continue;

      const gain =
        (rR[a] - rR[b]) * (tR[sb] - tR[sa]) +
        (rG[a] - rG[b]) * (tG[sb] - tG[sa]) +
        (rB[a] - rB[b]) * (tB[sb] - tB[sa]);

      if (gain > 0) {
        srcLocal[a] = sb;
        srcLocal[b] = sa;
      }
    }
  }

  const out = new Uint8Array(refRgba);
  const srcMap = new Int32Array(n).fill(-1);
  for (let i = 0; i < m; i++) {
    const dIdx = destIndices[i];
    const sIdx = srcLocal[i];
    const doff = dIdx * 4;
    out[doff] = tR[sIdx];
    out[doff + 1] = tG[sIdx];
    out[doff + 2] = tB[sIdx];
    out[doff + 3] = 255;
    srcMap[dIdx] = sIdx;
  }

  return { rgba: out, srcMap };
}

export function blendRgba(a: Uint8Array, b: Uint8Array, weightB: number): Uint8Array {
  const w = Math.max(0, Math.min(1, weightB));
  if (w === 0) return new Uint8Array(a);
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i += 4) {
    out[i] = Math.round((1 - w) * a[i] + w * b[i]);
    out[i + 1] = Math.round((1 - w) * a[i + 1] + w * b[i + 1]);
    out[i + 2] = Math.round((1 - w) * a[i + 2] + w * b[i + 2]);
    out[i + 3] = 255;
  }
  return out;
}

export function runBitMorph(
  refPng: Buffer,
  tgtPng: Buffer,
  options: {
    mode?: BitMorphMode;
    keepBits?: number;
    iters?: number;
    seed?: number;
    autoMask?: boolean;
    blendWeight?: number;
    maxSide?: number;
  } = {}
): {
  morphedPng: Buffer;
  sideBySidePng: Buffer;
  maskPng: Buffer | null;
  metrics: BitMorphMetrics;
  samples: BitMorphPixelSample[];
} {
  const started = Date.now();
  const mode: BitMorphMode = options.mode || 'permute';
  const keepBits = options.keepBits ?? 4;
  const iters = options.iters ?? 200;
  const seed = options.seed ?? 0;
  const blendWeight = options.blendWeight ?? 0;
  const maxSide = options.maxSide ?? 360;

  let refDec = decodePng(refPng);
  refDec = { ...refDec, rgba: flattenAlphaToWhite(refDec.rgba) };
  if (Math.max(refDec.width, refDec.height) > maxSide) {
    const ratio = maxSide / Math.max(refDec.width, refDec.height);
    refDec = resizeRgba(refDec, Math.max(1, Math.round(refDec.width * ratio)), Math.max(1, Math.round(refDec.height * ratio)));
  }
  const rawTgtDec = decodePng(tgtPng);
  const tgtDec = resizeRgba(
    { ...rawTgtDec, rgba: flattenAlphaToWhite(rawTgtDec.rgba) },
    refDec.width,
    refDec.height
  );
  const { width, height } = refDec;
  const n = width * height;

  const mask = options.autoMask ? autoSegmentSubject(refDec.rgba, width, height) : null;
  let maskPng: Buffer | null = null;
  if (mask) {
    const maskRgba = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const v = mask[i] ? 255 : 0;
      const o = i * 4;
      maskRgba[o] = v;
      maskRgba[o + 1] = v;
      maskRgba[o + 2] = v;
      maskRgba[o + 3] = 255;
    }
    maskPng = encodePng(width, height, maskRgba);
  }

  let outRgba: Uint8Array;
  let srcMap: Int32Array | null = null;

  if (mode === 'bitplane') {
    outRgba = bitplaneMerge(refDec.rgba, tgtDec.rgba, keepBits);
    if (mask) {
      for (let i = 0; i < n; i++) {
        if (!mask[i]) {
          const o = i * 4;
          outRgba[o] = refDec.rgba[o];
          outRgba[o + 1] = refDec.rgba[o + 1];
          outRgba[o + 2] = refDec.rgba[o + 2];
          outRgba[o + 3] = 255;
        }
      }
    }
  } else {
    const permRes = permutePixels(refDec.rgba, tgtDec.rgba, width, height, iters, seed, mask);
    srcMap = permRes.srcMap;
    outRgba = blendWeight > 0 ? blendRgba(permRes.rgba, refDec.rgba, blendWeight) : permRes.rgba;
    if (mode === 'both') {
      outRgba = bitplaneMerge(refDec.rgba, outRgba, keepBits);
    }
  }

  // Telemetry & pixel verification
  let bitsChanged = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    bitsChanged +=
      popcountByte(tgtDec.rgba[o] ^ outRgba[o]) +
      popcountByte(tgtDec.rgba[o + 1] ^ outRgba[o + 1]) +
      popcountByte(tgtDec.rgba[o + 2] ^ outRgba[o + 2]);
  }

  let eachUnique = true;
  if (srcMap) {
    const seen = new Uint8Array(n);
    for (let i = 0; i < srcMap.length; i++) {
      const s = srcMap[i];
      if (s >= 0) {
        if (seen[s]) {
          eachUnique = false;
          break;
        }
        seen[s] = 1;
      }
    }
  }

  const beforeStats = computeMetrics(tgtDec.rgba, refDec.rgba, n);
  const afterStats = computeMetrics(outRgba, refDec.rgba, n);

  const samples: BitMorphPixelSample[] = [];
  const step = Math.max(1, Math.floor(n / 40));
  for (let i = 0; i < n && samples.length < 40; i += step) {
    const o = i * 4;
    const x = i % width;
    const y = Math.floor(i / width);
    const bc =
      popcountByte(tgtDec.rgba[o] ^ outRgba[o]) +
      popcountByte(tgtDec.rgba[o + 1] ^ outRgba[o + 1]) +
      popcountByte(tgtDec.rgba[o + 2] ^ outRgba[o + 2]);
    samples.push({
      x,
      y,
      region: mask ? (mask[i] ? 'subject' : 'background') : 'whole image',
      targetHex: toHex(tgtDec.rgba[o], tgtDec.rgba[o + 1], tgtDec.rgba[o + 2]),
      referenceHex: toHex(refDec.rgba[o], refDec.rgba[o + 1], refDec.rgba[o + 2]),
      outputHex: toHex(outRgba[o], outRgba[o + 1], outRgba[o + 2]),
      bitsChanged: bc,
      absErrorBefore:
        Math.abs(tgtDec.rgba[o] - refDec.rgba[o]) +
        Math.abs(tgtDec.rgba[o + 1] - refDec.rgba[o + 1]) +
        Math.abs(tgtDec.rgba[o + 2] - refDec.rgba[o + 2]),
      absErrorAfter:
        Math.abs(outRgba[o] - refDec.rgba[o]) +
        Math.abs(outRgba[o + 1] - refDec.rgba[o + 1]) +
        Math.abs(outRgba[o + 2] - refDec.rgba[o + 2]),
    });
  }

  // Side-by-side strip: target | output | reference
  const sbsWidth = width * 3;
  const sbsRgba = new Uint8Array(sbsWidth * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4;
      const d1 = (y * sbsWidth + x) * 4;
      const d2 = (y * sbsWidth + width + x) * 4;
      const d3 = (y * sbsWidth + width * 2 + x) * 4;
      for (let c = 0; c < 4; c++) {
        sbsRgba[d1 + c] = tgtDec.rgba[s + c];
        sbsRgba[d2 + c] = outRgba[s + c];
        sbsRgba[d3 + c] = refDec.rgba[s + c];
      }
    }
  }

  const maskPixels = mask ? mask.reduce((acc, v) => acc + v, 0) : n;
  const metrics: BitMorphMetrics = {
    mode,
    keepBits: mode === 'permute' ? null : keepBits,
    blendWeight,
    width,
    height,
    totalPixels: n,
    maskPixels,
    totalBits: n * 24,
    bitsChanged,
    bitsChangedPct: Number(((100 * bitsChanged) / (n * 24)).toFixed(3)),
    mseBefore: Number(beforeStats.mse.toFixed(3)),
    mseAfter: Number(afterStats.mse.toFixed(3)),
    psnrBeforeDb: Number(beforeStats.psnrDb.toFixed(3)),
    psnrAfterDb: Number(afterStats.psnrDb.toFixed(3)),
    eachTargetPixelUsedAtMostOnce: eachUnique,
    durationMs: Date.now() - started,
  };

  return {
    morphedPng: encodePng(width, height, outRgba),
    sideBySidePng: encodePng(sbsWidth, height, sbsRgba),
    maskPng,
    metrics,
    samples,
  };
}

/**
 * Embeds an invisible forensic LSB payload into RGB low `bitDepth` (1 or 2) bit-planes.
 */
export function embedForensicLsb(rgba: Uint8Array, width: number, height: number, payload: string, bitDepth: 1 | 2 = 1): Uint8Array {
  const depth: 1 | 2 = bitDepth === 2 ? 2 : 1;
  const payloadBytes = Buffer.from(payload, 'utf8');
  if (payloadBytes.length > 4096) {
    throw new Error('Forensic watermark payload exceeds 4096 bytes');
  }

  const header = Buffer.alloc(11);
  header[0] = WM_MAGIC[0];
  header[1] = WM_MAGIC[1];
  header[2] = WM_MAGIC[2];
  header[3] = WM_MAGIC[3];
  header[4] = depth;
  header.writeUInt16BE(payloadBytes.length, 5);
  header.writeUInt32BE(crc32(payloadBytes), 7);

  const packet = Buffer.concat([header, payloadBytes]);
  const totalBitsNeeded = packet.length * 8;
  const capacityChannels = width * height * 3;
  if (totalBitsNeeded > capacityChannels * depth) {
    throw new Error('Image resolution too small to embed forensic LSB watermark');
  }

  const out = new Uint8Array(rgba);
  const maskClear = depth === 1 ? 0xfe : 0xfc;

  // Read bits sequentially across packet
  const getPacketBit = (bitIdx: number): number => {
    const byteIdx = Math.floor(bitIdx / 8);
    const shift = 7 - (bitIdx % 8);
    return (packet[byteIdx] >> shift) & 1;
  };

  let bitCursor = 0;
  for (let p = 0; p < width * height && bitCursor < totalBitsNeeded; p++) {
    const o = p * 4;
    for (let ch = 0; ch < 3 && bitCursor < totalBitsNeeded; ch++) {
      let val = 0;
      for (let b = 0; b < depth; b++) {
        const bit = bitCursor < totalBitsNeeded ? getPacketBit(bitCursor++) : 0;
        val = (val << 1) | bit;
      }
      out[o + ch] = (out[o + ch] & maskClear) | val;
    }
  }
  return out;
}

/**
 * Extracts and CRC-verifies an embedded forensic LSB watermark from an RGBA image.
 */
export function extractForensicLsb(rgba: Uint8Array, width: number, height: number): DecodedWatermarkResult {
  const maxChannels = width * height * 3;

  for (const depth of [1, 2] as const) {
    const readBits = (startBit: number, bitCount: number): Buffer => {
      const outBytes = Buffer.alloc(Math.ceil(bitCount / 8));
      const endBit = startBit + bitCount;
      let curBit = 0;
      let outBit = 0;

      for (let p = 0; p < width * height && curBit < endBit; p++) {
        const o = p * 4;
        for (let ch = 0; ch < 3 && curBit < endBit; ch++) {
          const val = rgba[o + ch];
          for (let b = depth - 1; b >= 0 && curBit < endBit; b--) {
            const bit = (val >> b) & 1;
            if (curBit >= startBit) {
              const byteIdx = Math.floor(outBit / 8);
              const bitPos = 7 - (outBit % 8);
              if (bit) outBytes[byteIdx] |= 1 << bitPos;
              outBit++;
            }
            curBit++;
          }
        }
      }
      return outBytes;
    };

    if (maxChannels * depth < 11 * 8) continue;
    const hdr = readBits(0, 11 * 8);
    if (
      hdr[0] === WM_MAGIC[0] &&
      hdr[1] === WM_MAGIC[1] &&
      hdr[2] === WM_MAGIC[2] &&
      hdr[3] === WM_MAGIC[3] &&
      hdr[4] === depth
    ) {
      const len = hdr.readUInt16BE(5);
      const expectedCrc = hdr.readUInt32BE(7);
      if (len > 0 && len <= 4096 && (11 + len) * 8 <= maxChannels * depth) {
        const payloadBuf = readBits(11 * 8, len * 8);
        const actualCrc = crc32(payloadBuf);
        const crcValid = actualCrc === expectedCrc;
        if (crcValid) {
          return {
            found: true,
            payload: payloadBuf.toString('utf8'),
            bitDepth: depth,
            crcValid: true,
          };
        }
      }
    }
  }

  return {
    found: false,
    payload: null,
    bitDepth: null,
    crcValid: false,
  };
}

function applyRedactRegions(rgba: Uint8Array, width: number, height: number, regions: RedactRegion[]) {
  for (const reg of regions) {
    const isPercent = (reg.unit || 'percent') === 'percent';
    const x0 = Math.max(0, Math.floor(isPercent ? (reg.x / 100) * width : reg.x));
    const y0 = Math.max(0, Math.floor(isPercent ? (reg.y / 100) * height : reg.y));
    const rw = Math.max(1, Math.floor(isPercent ? (reg.w / 100) * width : reg.w));
    const rh = Math.max(1, Math.floor(isPercent ? (reg.h / 100) * height : reg.h));
    const x1 = Math.min(width, x0 + rw);
    const y1 = Math.min(height, y0 + rh);
    if (x0 >= x1 || y0 >= y1) continue;

    if (reg.mode === 'solid') {
      const hex = (reg.color || '#090a0f').replace('#', '');
      const parseChan = (s: string, fallback: number) => {
        const v = parseInt(s, 16);
        return Number.isFinite(v) ? v : fallback;
      };
      const cr = parseChan(hex.slice(0, 2), 9);
      const cg = parseChan(hex.slice(2, 4), 10);
      const cb = parseChan(hex.slice(4, 6), 15);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const o = (y * width + x) * 4;
          rgba[o] = cr;
          rgba[o + 1] = cg;
          rgba[o + 2] = cb;
        }
      }
    } else if (reg.mode === 'pixelate') {
      const block = Math.max(4, Math.min(64, Math.round(reg.intensity || 14)));
      for (let by = y0; by < y1; by += block) {
        for (let bx = x0; bx < x1; bx += block) {
          const ex = Math.min(x1, bx + block);
          const ey = Math.min(y1, by + block);
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          for (let y = by; y < ey; y++) {
            for (let x = bx; x < ex; x++) {
              const o = (y * width + x) * 4;
              sr += rgba[o];
              sg += rgba[o + 1];
              sb += rgba[o + 2];
              cnt++;
            }
          }
          const mr = Math.round(sr / cnt);
          const mg = Math.round(sg / cnt);
          const mb = Math.round(sb / cnt);
          for (let y = by; y < ey; y++) {
            for (let x = bx; x < ex; x++) {
              const o = (y * width + x) * 4;
              rgba[o] = mr;
              rgba[o + 1] = mg;
              rgba[o + 2] = mb;
            }
          }
        }
      }
    } else {
      // Box blur pass (2 iterations)
      const radius = Math.max(2, Math.min(24, Math.round(reg.intensity || 10)));
      const copy = new Uint8Array(rgba);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          const kx0 = Math.max(x0, x - radius);
          const kx1 = Math.min(x1 - 1, x + radius);
          const ky0 = Math.max(y0, y - radius);
          const ky1 = Math.min(y1 - 1, y + radius);
          const step = Math.max(1, Math.floor(radius / 4));
          for (let ky = ky0; ky <= ky1; ky += step) {
            for (let kx = kx0; kx <= kx1; kx += step) {
              const o = (ky * width + kx) * 4;
              sr += copy[o];
              sg += copy[o + 1];
              sb += copy[o + 2];
              cnt++;
            }
          }
          const dst = (y * width + x) * 4;
          rgba[dst] = Math.round(sr / cnt);
          rgba[dst + 1] = Math.round(sg / cnt);
          rgba[dst + 2] = Math.round(sb / cnt);
        }
      }
    }
  }
}

// 5x7 crisp bitmap font for visible overlay badges
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function applyVisibleWatermark(
  rgba: Uint8Array,
  width: number,
  height: number,
  text: string,
  opacity = 0.65,
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center' = 'bottom-right'
) {
  const clean = text.toUpperCase().slice(0, 32);
  if (!clean) return;
  const scale = Math.max(1, Math.min(3, Math.floor(Math.min(width, height) / 140)));
  const charW = 6 * scale;
  const textW = clean.length * charW;
  const textH = 7 * scale;
  const pad = 8 * scale;

  let ox = width - textW - pad;
  let oy = height - textH - pad;
  if (position === 'bottom-left') { ox = pad; oy = height - textH - pad; }
  else if (position === 'top-right') { ox = width - textW - pad; oy = pad; }
  else if (position === 'top-left') { ox = pad; oy = pad; }
  else if (position === 'center') { ox = Math.floor((width - textW) / 2); oy = Math.floor((height - textH) / 2); }

  const alpha = Math.max(0.05, Math.min(1, opacity));
  // Dark pill backdrop
  const bx0 = Math.max(0, ox - 4 * scale);
  const by0 = Math.max(0, oy - 3 * scale);
  const bx1 = Math.min(width, ox + textW + 4 * scale);
  const by1 = Math.min(height, oy + textH + 3 * scale);
  for (let y = by0; y < by1; y++) {
    for (let x = bx0; x < bx1; x++) {
      const o = (y * width + x) * 4;
      rgba[o] = Math.round(rgba[o] * (1 - alpha * 0.55) + 10 * alpha * 0.55);
      rgba[o + 1] = Math.round(rgba[o + 1] * (1 - alpha * 0.55) + 14 * alpha * 0.55);
      rgba[o + 2] = Math.round(rgba[o + 2] * (1 - alpha * 0.55) + 24 * alpha * 0.55);
    }
  }

  for (let idx = 0; idx < clean.length; idx++) {
    const glyph = FONT_5X7[clean[idx]] || FONT_5X7[' '];
    const gx = ox + idx * charW;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const px = gx + col * scale + sx;
            const py = oy + row * scale + sy;
            if (px < 0 || px >= width || py < 0 || py >= height) continue;
            const o = (py * width + px) * 4;
            rgba[o] = Math.round(rgba[o] * (1 - alpha) + 255 * alpha);
            rgba[o + 1] = Math.round(rgba[o + 1] * (1 - alpha) + 255 * alpha);
            rgba[o + 2] = Math.round(rgba[o + 2] * (1 - alpha) + 255 * alpha);
          }
        }
      }
    }
  }
}

/**
 * Applies a non-destructive JSON TransformRecipe to a source PNG (optionally combining with a reference PNG for BitMorph).
 */
export function applyTransformRecipe(
  sourcePng: Buffer,
  recipe: TransformRecipe,
  referencePng?: Buffer | null
): { png: Buffer; width: number; height: number; metrics?: BitMorphMetrics | null } {
  let img: DecodedRgbaImage = decodePng(sourcePng);
  let bitMorphMetrics: BitMorphMetrics | null = null;

  // 1. Optional BitMorph pass first if reference provided
  if (recipe.bitmorph && referencePng) {
    const bm = runBitMorph(referencePng, sourcePng, {
      mode: recipe.bitmorph.mode,
      keepBits: recipe.bitmorph.keepBits,
      blendWeight: recipe.bitmorph.blendWeight,
      iters: recipe.bitmorph.iters,
      autoMask: recipe.bitmorph.autoMask,
      seed: recipe.bitmorph.seed,
    });
    img = decodePng(bm.morphedPng);
    bitMorphMetrics = bm.metrics;
  }

  // 2. Crop
  if (recipe.crop) {
    const isPercent = (recipe.crop.unit || 'percent') === 'percent';
    const cx = Math.max(0, Math.floor(isPercent ? (recipe.crop.x / 100) * img.width : recipe.crop.x));
    const cy = Math.max(0, Math.floor(isPercent ? (recipe.crop.y / 100) * img.height : recipe.crop.y));
    const cw = Math.max(8, Math.min(img.width - cx, Math.floor(isPercent ? (recipe.crop.w / 100) * img.width : recipe.crop.w)));
    const ch = Math.max(8, Math.min(img.height - cy, Math.floor(isPercent ? (recipe.crop.h / 100) * img.height : recipe.crop.h)));
    const cropped = new Uint8Array(cw * ch * 4);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const s = ((cy + y) * img.width + (cx + x)) * 4;
        const d = (y * cw + x) * 4;
        cropped[d] = img.rgba[s];
        cropped[d + 1] = img.rgba[s + 1];
        cropped[d + 2] = img.rgba[s + 2];
        cropped[d + 3] = img.rgba[s + 3];
      }
    }
    img = { width: cw, height: ch, rgba: cropped };
  }

  // 3. Resize
  if (recipe.resize && recipe.resize.width > 0 && recipe.resize.height > 0) {
    img = resizeRgba(img, Math.min(2048, recipe.resize.width), Math.min(2048, recipe.resize.height));
  }

  const rgba = new Uint8Array(img.rgba);

  // 4. Color adjustments
  if (recipe.adjustments) {
    const bright = ((recipe.adjustments.brightness || 0) / 100) * 255;
    const contrastRaw = recipe.adjustments.contrast || 0;
    const contrastFactor = (259 * (contrastRaw + 255)) / (255 * (259 - contrastRaw));
    const satFactor = 1 + (recipe.adjustments.saturation || 0) / 100;

    for (let i = 0; i < rgba.length; i += 4) {
      let r = rgba[i];
      let g = rgba[i + 1];
      let b = rgba[i + 2];

      if (bright !== 0) {
        r += bright;
        g += bright;
        b += bright;
      }
      if (contrastRaw !== 0) {
        r = contrastFactor * (r - 128) + 128;
        g = contrastFactor * (g - 128) + 128;
        b = contrastFactor * (b - 128) + 128;
      }
      if (recipe.adjustments.grayscale) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = l;
      } else if (recipe.adjustments.saturation) {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = l + (r - l) * satFactor;
        g = l + (g - l) * satFactor;
        b = l + (b - l) * satFactor;
      }
      if (recipe.adjustments.invert) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      rgba[i] = Math.max(0, Math.min(255, Math.round(r)));
      rgba[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      rgba[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  // 5. Region redaction (blur / pixelate / solid)
  if (recipe.redactRegions && recipe.redactRegions.length > 0) {
    applyRedactRegions(rgba, img.width, img.height, recipe.redactRegions);
  }

  // 6. Visible watermark
  if (recipe.watermark && recipe.watermark.text) {
    applyVisibleWatermark(
      rgba,
      img.width,
      img.height,
      recipe.watermark.text,
      recipe.watermark.opacity ?? 0.65,
      recipe.watermark.position || 'bottom-right'
    );
  }

  // 7. Invisible forensic LSB watermark (always last so pixels remain intact)
  let finalRgba: Uint8Array = rgba;
  if (recipe.forensicLsb?.enabled && recipe.forensicLsb.payload) {
    finalRgba = embedForensicLsb(
      rgba,
      img.width,
      img.height,
      recipe.forensicLsb.payload,
      recipe.forensicLsb.bitDepth === 2 ? 2 : 1
    );
  }

  return {
    png: encodePng(img.width, img.height, finalRgba),
    width: img.width,
    height: img.height,
    metrics: bitMorphMetrics,
  };
}
