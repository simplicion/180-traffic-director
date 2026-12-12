export type BitMorphMode = 'permute' | 'bitplane' | 'both';

export interface RedactRegion {
  /** Percentage (0..100) or pixel coordinates depending on unit ('percent' | 'px') */
  x: number;
  y: number;
  w: number;
  h: number;
  unit?: 'percent' | 'px';
  mode: 'blur' | 'pixelate' | 'solid';
  intensity?: number; // block size or blur radius (default 12)
  color?: string;     // hex color for 'solid' mode (default '#090a0f')
}

export interface TransformRecipe {
  baseVersion?: number;
  crop?: {
    x: number;
    y: number;
    w: number;
    h: number;
    unit?: 'percent' | 'px';
  };
  resize?: {
    width: number;
    height: number;
  };
  adjustments?: {
    brightness?: number; // -100..100
    contrast?: number;   // -100..100
    saturation?: number; // -100..100
    grayscale?: boolean;
    invert?: boolean;
  };
  redactRegions?: RedactRegion[];
  watermark?: {
    text: string;
    opacity?: number;    // 0.05..1
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center';
  };
  forensicLsb?: {
    enabled: boolean;
    payload?: string;
    bitDepth?: 1 | 2;
  };
  bitmorph?: {
    mode: BitMorphMode;
    keepBits?: number;     // 0..8
    blendWeight?: number;  // 0..1
    iters?: number;        // swap rounds
    autoMask?: boolean;
    seed?: number;
  };
}

export interface BitMorphMetrics {
  mode: BitMorphMode;
  keepBits: number | null;
  blendWeight: number;
  width: number;
  height: number;
  totalPixels: number;
  maskPixels: number;
  totalBits: number;
  bitsChanged: number;
  bitsChangedPct: number;
  mseBefore: number;
  mseAfter: number;
  psnrBeforeDb: number;
  psnrAfterDb: number;
  eachTargetPixelUsedAtMostOnce: boolean;
  durationMs: number;
}

export interface BitMorphPixelSample {
  x: number;
  y: number;
  region: string;
  targetHex: string;
  referenceHex: string;
  outputHex: string;
  bitsChanged: number;
  absErrorBefore: number;
  absErrorAfter: number;
}

export interface ParsedMirrorFrameSvg {
  frameId: string;
  version: number;
  viewerOrigin: string;
  accessToken: string;
  fallbackDataUri: string;
  fallbackPngBytes: Buffer;
}

export interface FrameUpdatedEvent {
  event: 'image_updated';
  frame_id: string;
  version: number;
  image_url: string;
  sha256: string;
  timestamp: string;
}

export interface FrameRevokedEvent {
  event: 'revoked';
  frame_id: string;
  reason?: string;
}

export interface DecodedWatermarkResult {
  found: boolean;
  payload: string | null;
  bitDepth: number | null;
  crcValid: boolean;
  matchedToken?: {
    id: string;
    label: string;
    watermarkTag: string;
    tokenPreview: string;
    isRevoked: boolean;
  } | null;
}
