import {
  applyPixelDspToRgba,
  buildAutoSanitizerConfig,
  computeDHashFromRgba,
  hammingDistanceHex,
  inspectMediaMetadata,
  MetadataInspectionReport,
  SanitizerConfig,
} from './creative-sanitizer-core';

export * from './creative-sanitizer-core';

export interface SanitizedAssetResult {
  id: string;
  originalName: string;
  sanitizedName: string;
  kind: 'image' | 'video';
  mimeType: string;
  beforeBytes: number;
  afterBytes: number;
  beforeSha256: string;
  afterSha256: string;
  beforeDHash: string;
  afterDHash: string;
  dHashDiffBits: number;
  visualSimilarityPct: number;
  beforeMetadata: MetadataInspectionReport;
  afterMetadata: MetadataInspectionReport;
  blob: Blob;
  previewUrl: string;
  appliedConfig: SanitizerConfig;
  engineUsed: 'browser_canvas' | 'browser_video' | 'ffmpeg_server';
  processingMs: number;
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function makeOutputName(originalName: string, ext: string, variantIdx: number, randomize: boolean): string {
  const cleanExt = ext.replace(/^\./, '');
  if (randomize) {
    const rand = Math.random().toString(36).slice(2, 10);
    const stamp = Date.now().toString(36).slice(-5);
    return `creative_${stamp}_${rand}_v${variantIdx + 1}.${cleanExt}`;
  }
  const stem = originalName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '_');
  return `${stem}_clean_v${variantIdx + 1}.${cleanExt}`;
}

function drawWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: SanitizerConfig
) {
  const text = (cfg.watermarkText || '').trim();
  if (!text) return;
  ctx.save();
  const fontSize = Math.max(11, Math.min(72, Number(cfg.watermarkSize || 20)));
  ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.globalAlpha = Math.max(0.05, Math.min(0.85, (cfg.watermarkOpacity || 25) / 100));
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 4;

  const pad = Math.max(14, Math.round(Math.min(width, height) * 0.03));
  if (cfg.watermarkPosition === 'diagonal-tile') {
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-24 * Math.PI) / 180);
    const stepX = Math.max(160, ctx.measureText(text).width + 90);
    const stepY = Math.max(90, fontSize * 4);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = -height; y <= height; y += stepY) {
      for (let x = -width; x <= width; x += stepX) {
        ctx.fillText(text, x, y);
      }
    }
    ctx.restore();
    return;
  }

  ctx.textBaseline = 'middle';
  let tx = width - pad;
  let ty = height - pad;
  if (cfg.watermarkPosition === 'bottom-right') {
    ctx.textAlign = 'right';
    tx = width - pad;
    ty = height - pad - fontSize / 2;
  } else if (cfg.watermarkPosition === 'bottom-left') {
    ctx.textAlign = 'left';
    tx = pad;
    ty = height - pad - fontSize / 2;
  } else if (cfg.watermarkPosition === 'top-right') {
    ctx.textAlign = 'right';
    tx = width - pad;
    ty = pad + fontSize / 2;
  } else if (cfg.watermarkPosition === 'top-left') {
    ctx.textAlign = 'left';
    tx = pad;
    ty = pad + fontSize / 2;
  } else {
    ctx.textAlign = 'center';
    tx = width / 2;
    ty = height / 2;
  }
  ctx.fillText(text, tx, ty);
  ctx.restore();
}

function applyRoundedCornerMask(
  canvas: HTMLCanvasElement,
  radius: number,
  fillBg: string,
  hasAlphaOut: boolean
): HTMLCanvasElement {
  if (radius <= 0) return canvas;
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d');
  if (!ctx) return canvas;
  if (!hasAlphaOut) {
    ctx.fillStyle = fillBg || '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
  }
  const r = Math.min(radius, Math.floor(Math.min(out.width, out.height) / 3));
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(out.width, 0, out.width, out.height, r);
  ctx.arcTo(out.width, out.height, 0, out.height, r);
  ctx.arcTo(0, out.height, 0, 0, r);
  ctx.arcTo(0, 0, out.width, 0, r);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(canvas, 0, 0);
  return out;
}

function loadImageBitmap(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to decode image file in browser Canvas'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Canvas encoding returned empty output'));
        else resolve(blob);
      },
      mimeType,
      Math.max(0.1, Math.min(1, quality / 100))
    );
  });
}

export async function sanitizeImageFileInBrowser(
  file: File,
  baseConfig: SanitizerConfig,
  variantIndex = 0
): Promise<SanitizedAssetResult> {
  const started = performance.now();
  const rawBuffer = new Uint8Array(await file.arrayBuffer());
  const beforeMetadata = inspectMediaMetadata(rawBuffer);
  const beforeSha256 = await computeSha256Hex(rawBuffer);

  const cfg: SanitizerConfig =
    baseConfig.mode === 'auto'
      ? buildAutoSanitizerConfig(Date.now() + variantIndex * 9973 + rawBuffer.length, baseConfig.preset, baseConfig)
      : { ...baseConfig };

  const img = await loadImageBitmap(file);
  const width = Math.max(1, img.naturalWidth || img.width);
  const height = Math.max(1, img.naturalHeight || img.height);

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Canvas 2D context unavailable');
  srcCtx.drawImage(img, 0, 0, width, height);

  const srcData = srcCtx.getImageData(0, 0, width, height);
  const beforeDHash = computeDHashFromRgba(srcData.data, width, height);

  const transformedRgba = applyPixelDspToRgba(
    srcData.data,
    width,
    height,
    cfg,
    Date.now() + variantIndex * 4099
  );

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx) throw new Error('Canvas output context unavailable');

  const outImageData = outCtx.createImageData(width, height);
  outImageData.data.set(transformedRgba);
  outCtx.putImageData(outImageData, 0, 0);

  drawWatermarkOnCanvas(outCtx, width, height, cfg);

  const resolvedMime =
    cfg.outputFormat === 'auto_clean'
      ? file.type === 'image/png' || file.type === 'image/webp'
        ? file.type
        : 'image/jpeg'
      : cfg.outputFormat;

  const finalCanvas = applyRoundedCornerMask(
    outCanvas,
    cfg.borderRadius || 0,
    cfg.borderColor || '#ffffff',
    resolvedMime === 'image/png' || resolvedMime === 'image/webp'
  );

  const finalCtx = finalCanvas.getContext('2d', { willReadFrequently: true });
  const afterData = finalCtx ? finalCtx.getImageData(0, 0, width, height).data : transformedRgba;
  const afterDHash = computeDHashFromRgba(afterData, width, height);
  const dist = hammingDistanceHex(beforeDHash, afterDHash);

  const outBlob = await canvasToBlob(finalCanvas, resolvedMime, cfg.quality || 92);
  const outBytes = new Uint8Array(await outBlob.arrayBuffer());
  const afterMetadata = inspectMediaMetadata(outBytes);
  const afterSha256 = await computeSha256Hex(outBytes);

  const ext = resolvedMime === 'image/png' ? 'png' : resolvedMime === 'image/webp' ? 'webp' : 'jpg';
  return {
    id: `${Date.now()}_${variantIndex}_${Math.random().toString(36).slice(2, 7)}`,
    originalName: file.name,
    sanitizedName: makeOutputName(file.name, ext, variantIndex, cfg.randomizeFilename),
    kind: 'image',
    mimeType: resolvedMime,
    beforeBytes: rawBuffer.length,
    afterBytes: outBytes.length,
    beforeSha256,
    afterSha256,
    beforeDHash,
    afterDHash,
    dHashDiffBits: dist.bits,
    visualSimilarityPct: dist.similarityPct,
    beforeMetadata,
    afterMetadata,
    blob: outBlob,
    previewUrl: URL.createObjectURL(outBlob),
    appliedConfig: cfg,
    engineUsed: 'browser_canvas',
    processingMs: Math.round(performance.now() - started),
  };
}

/**
 * Browser zero-upload video sanitizer via Canvas + MediaRecorder.
 * Strips all container metadata atoms (udta/meta/uuid/C2PA) by re-rendering into a fresh stream.
 */
export async function sanitizeVideoFileInBrowser(
  file: File,
  baseConfig: SanitizerConfig,
  variantIndex = 0
): Promise<SanitizedAssetResult> {
  const started = performance.now();
  const rawBuffer = new Uint8Array(await file.arrayBuffer());
  const beforeMetadata = inspectMediaMetadata(rawBuffer);
  const beforeSha256 = await computeSha256Hex(rawBuffer);

  const cfg: SanitizerConfig =
    baseConfig.mode === 'auto'
      ? buildAutoSanitizerConfig(Date.now() + variantIndex * 7919, baseConfig.preset, baseConfig)
      : { ...baseConfig };

  const objUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = objUrl;
  video.playsInline = true;
  video.preload = 'auto';
  if (cfg.audioPolicy === 'mute_strip') {
    video.muted = true;
  }

  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error('Browser cannot decode this video format locally; switch to FFmpeg MP4 Engine.'));
  });

  const width = Math.max(2, video.videoWidth || 1280);
  const height = Math.max(2, video.videoHeight || 720);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    URL.revokeObjectURL(objUrl);
    throw new Error('Canvas 2D unavailable for video sanitization');
  }

  const fps = cfg.videoFps || 30;
  const stream = canvas.captureStream(fps);
  const vAny = video as any;
  if (cfg.audioPolicy !== 'mute_strip' && typeof vAny.captureStream === 'function') {
    const audioTracks = vAny.captureStream().getAudioTracks?.() || [];
    for (const track of audioTracks) {
      stream.addTrack(track);
    }
  }

  const preferredMime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
    MediaRecorder.isTypeSupported(m)
  );
  const bitrateBps = (cfg.videoBitrateMbps || 6) * 1_000_000;
  const recorder = new MediaRecorder(stream, {
    ...(preferredMime ? { mimeType: preferredMime } : {}),
    videoBitsPerSecond: bitrateBps,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  let beforeDHash = '0000000000000000';
  let afterDHash = '0000000000000000';
  let capturedFirstFrame = false;

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: preferredMime || 'video/webm' }));
    };
  });

  if (cfg.trimStartMs > 0 && video.duration > cfg.trimStartMs / 1000 + 0.5) {
    video.currentTime = cfg.trimStartMs / 1000;
  }
  video.playbackRate = Math.max(0.95, Math.min(1.05, cfg.videoTempo || 1));

  const filterParts: string[] = [];
  if (cfg.brightness !== 0) filterParts.push(`brightness(${100 + cfg.brightness}%)`);
  if (cfg.contrast !== 0) filterParts.push(`contrast(${100 + cfg.contrast}%)`);
  if (cfg.saturation !== 0) filterParts.push(`saturate(${100 + cfg.saturation}%)`);
  if (cfg.grayscale) filterParts.push('grayscale(100%)');
  if (cfg.blur > 0) filterParts.push(`blur(${Math.min(6, cfg.blur * 0.6).toFixed(1)}px)`);
  const cssFilter = filterParts.length > 0 ? filterParts.join(' ') : 'none';

  let animId = 0;
  const renderFrame = () => {
    ctx.save();
    ctx.filter = cssFilter;
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);
    if (cfg.flip === 'horizontal' || cfg.flip === 'both') ctx.scale(-1, 1);
    if (cfg.flip === 'vertical' || cfg.flip === 'both') ctx.scale(1, -1);
    if (Math.abs(cfg.rotateDeg) > 0.01) {
      ctx.rotate((cfg.rotateDeg * Math.PI) / 180);
      const z = 1.06;
      ctx.scale(z, z);
    }
    const shiftX = cfg.pixelShiftX || 0;
    const shiftY = cfg.pixelShiftY || 0;
    ctx.drawImage(video, -width / 2 - shiftX, -height / 2 - shiftY, width + Math.abs(shiftX) * 2, height + Math.abs(shiftY) * 2);
    ctx.restore();

    if (!capturedFirstFrame) {
      capturedFirstFrame = true;
      try {
        const snap = ctx.getImageData(0, 0, width, height).data;
        beforeDHash = computeDHashFromRgba(snap, width, height);
        afterDHash = beforeDHash;
      } catch {}
    }

    if (cfg.videoGrain > 0 || (cfg.noiseType !== 'none' && cfg.noiseIntensity > 0)) {
      const alpha = Math.min(0.08, ((cfg.videoGrain || cfg.noiseIntensity) / 25) * 0.05);
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (cfg.borderWidth > 0) {
      ctx.strokeStyle = cfg.borderColor || '#ffffff';
      ctx.lineWidth = cfg.borderWidth * 2;
      ctx.strokeRect(0, 0, width, height);
    }
    drawWatermarkOnCanvas(ctx, width, height, cfg);

    if (!video.paused && !video.ended) {
      animId = requestAnimationFrame(renderFrame);
    }
  };

  recorder.start(250);
  await video.play();
  renderFrame();

  await new Promise<void>((resolve) => {
    video.onended = () => resolve();
  });
  cancelAnimationFrame(animId);
  recorder.stop();
  const outBlob = await stopPromise;
  URL.revokeObjectURL(objUrl);

  const outBytes = new Uint8Array(await outBlob.arrayBuffer());
  const afterMetadata = inspectMediaMetadata(outBytes);
  const afterSha256 = await computeSha256Hex(outBytes);
  const dist = hammingDistanceHex(beforeDHash, afterDHash);

  return {
    id: `${Date.now()}_v_${variantIndex}_${Math.random().toString(36).slice(2, 7)}`,
    originalName: file.name,
    sanitizedName: makeOutputName(file.name, 'webm', variantIndex, cfg.randomizeFilename),
    kind: 'video',
    mimeType: 'video/webm',
    beforeBytes: rawBuffer.length,
    afterBytes: outBytes.length,
    beforeSha256,
    afterSha256,
    beforeDHash,
    afterDHash,
    dHashDiffBits: dist.bits,
    visualSimilarityPct: dist.similarityPct,
    beforeMetadata,
    afterMetadata,
    blob: outBlob,
    previewUrl: URL.createObjectURL(outBlob),
    appliedConfig: cfg,
    engineUsed: 'browser_video',
    processingMs: Math.round(performance.now() - started),
  };
}
