import crypto from 'crypto';
import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import {
  buildAutoSanitizerConfig,
  DEFAULT_SANITIZER_CONFIG,
  inspectMediaMetadata,
  MetadataInspectionReport,
  SanitizerConfig,
  stripMp4MetadataAtoms,
} from '../../../frontend/lib/creative-sanitizer-core';

const execFileAsync = promisify(execFile);

export interface VideoSanitizeResult {
  buffer: Buffer;
  filename: string;
  beforeBytes: number;
  afterBytes: number;
  beforeSha256: string;
  afterSha256: string;
  beforeMetadata: MetadataInspectionReport;
  afterMetadata: MetadataInspectionReport;
  appliedConfig: SanitizerConfig;
  processingMs: number;
}

const MAX_CONCURRENT_FFMPEG = 2;
let activeFfmpegJobs = 0;

function isValidVideoMagic(buf: Uint8Array): boolean {
  if (!buf || buf.length < 12) return false;
  const ascii4 = String.fromCharCode(buf[4], buf[5], buf[6], buf[7]);
  if (ascii4 === 'ftyp') return true; // MP4 / MOV / M4V / 3GP
  // Matroska / WebM EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  // AVI: RIFF....AVI
  if (
    String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'RIFF' &&
    String.fromCharCode(buf[8], buf[9], buf[10]) === 'AVI'
  ) {
    return true;
  }
  return false;
}

function sanitizeHexForFfmpeg(hex?: string): string {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `0x${clean}` : '0xffffff';
}

export class CreativeSanitizerService {
  private static cachedFfmpegVersion: string | null = null;

  static inspectBuffer(inputBuffer: Buffer) {
    if (!inputBuffer || inputBuffer.length < 12) {
      throw new Error('Empty or invalid media buffer');
    }
    const sha256 = crypto.createHash('sha256').update(inputBuffer).digest('hex');
    const report = inspectMediaMetadata(inputBuffer);
    return {
      sha256,
      totalBytes: inputBuffer.length,
      metadata: report,
    };
  }

  static async getCapabilities(): Promise<{
    ffmpegAvailable: boolean;
    ffmpegVersion: string | null;
    maxUploadMb: number;
    maxConcurrentJobs: number;
    activeJobs: number;
  }> {
    if (this.cachedFfmpegVersion === null) {
      try {
        const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 3000 });
        const firstLine = String(stdout || '').split('\n')[0]?.trim() || 'ffmpeg';
        this.cachedFfmpegVersion = firstLine;
      } catch {
        this.cachedFfmpegVersion = '';
      }
    }

    return {
      ffmpegAvailable: Boolean(this.cachedFfmpegVersion),
      ffmpegVersion: this.cachedFfmpegVersion || null,
      maxUploadMb: 50,
      maxConcurrentJobs: MAX_CONCURRENT_FFMPEG,
      activeJobs: activeFfmpegJobs,
    };
  }

  static async sanitizeVideoBuffer(
    inputBuffer: Buffer,
    originalFilename: string,
    rawConfig: Partial<SanitizerConfig> = {}
  ): Promise<VideoSanitizeResult> {
    const started = Date.now();
    if (!inputBuffer || inputBuffer.length < 32) {
      throw new Error('Empty or invalid video payload');
    }
    if (!isValidVideoMagic(inputBuffer)) {
      throw new Error('Unsupported file signature. Upload a valid MP4, MOV, or WebM video.');
    }
    if (activeFfmpegJobs >= MAX_CONCURRENT_FFMPEG) {
      throw new Error('Video sanitizer workers are currently busy. Retry in a few seconds or switch to Browser Local mode.');
    }

    const caps = await this.getCapabilities();
    if (!caps.ffmpegAvailable) {
      throw new Error('FFmpeg binary is not installed on this server');
    }

    const cfg: SanitizerConfig =
      rawConfig.mode === 'auto'
        ? buildAutoSanitizerConfig(Date.now() ^ inputBuffer.length, rawConfig.preset || 'ad_unique_auto', rawConfig)
        : { ...DEFAULT_SANITIZER_CONFIG, ...rawConfig, mode: 'manual' };

    const beforeSha256 = crypto.createHash('sha256').update(inputBuffer).digest('hex');
    const beforeMetadata = inspectMediaMetadata(inputBuffer);

    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'td-sanitizer-'));
    const inputPath = path.join(workDir, 'input.bin');
    const outputPath = path.join(workDir, 'sanitized.mp4');
    const watermarkPath = path.join(workDir, 'wm.txt');

    activeFfmpegJobs++;
    try {
      await fs.writeFile(inputPath, inputBuffer);

      const vfFilters: string[] = [];
      if (cfg.flip === 'horizontal' || cfg.flip === 'both') vfFilters.push('hflip');
      if (cfg.flip === 'vertical' || cfg.flip === 'both') vfFilters.push('vflip');

      if (Math.abs(cfg.rotateDeg) > 0.01) {
        const rad = ((cfg.rotateDeg * Math.PI) / 180).toFixed(5);
        vfFilters.push(`rotate=${rad}:bilinear=1`);
        vfFilters.push('crop=iw*0.97:ih*0.97');
      }

      const sx = Math.min(16, Math.max(0, Math.round(cfg.pixelShiftX || 0)));
      const sy = Math.min(16, Math.max(0, Math.round(cfg.pixelShiftY || 0)));
      const scalePct = Math.max(85, Math.min(100, Number(cfg.scalePercent || 100)));
      if (sx > 0 || sy > 0 || scalePct < 100) {
        const factor = (scalePct / 100).toFixed(3);
        vfFilters.push(`crop=max(2\\,iw-${sx * 2}):max(2\\,ih-${sy * 2}):${sx}:${sy}`);
        vfFilters.push(`scale=trunc(iw*${factor}/2)*2:trunc(ih*${factor}/2)*2`);
      }

      if (cfg.noiseReduction > 0) {
        const s = Math.min(8, cfg.noiseReduction * 0.7).toFixed(1);
        vfFilters.push(`hqdn3d=${s}:${s}:4:4`);
      }

      if (cfg.blur > 0) {
        const r = Math.min(5, Math.max(1, Math.round(cfg.blur * 0.5)));
        vfFilters.push(`boxblur=${r}:1`);
      }

      if (cfg.sharpness > 0) {
        const amt = Math.min(2.0, cfg.sharpness * 0.18).toFixed(2);
        vfFilters.push(`unsharp=5:5:${amt}:5:5:0.0`);
      }

      if (cfg.brightness !== 0 || cfg.contrast !== 0 || cfg.saturation !== 0) {
        const br = Math.max(-0.25, Math.min(0.25, (cfg.brightness || 0) / 100)).toFixed(3);
        const co = Math.max(0.75, Math.min(1.25, 1 + (cfg.contrast || 0) / 100)).toFixed(3);
        const sa = Math.max(0, Math.min(1.6, 1 + (cfg.saturation || 0) / 100)).toFixed(3);
        vfFilters.push(`eq=brightness=${br}:contrast=${co}:saturation=${sa}`);
      }

      if (cfg.grayscale) {
        vfFilters.push('hue=s=0');
      }

      const grainAmt = Math.max(cfg.videoGrain || 0, cfg.noiseType !== 'none' ? cfg.noiseIntensity || 0 : 0);
      if (grainAmt > 0) {
        const g = Math.min(25, Math.round(grainAmt));
        const flags = cfg.monochromeNoise ? 't' : 't+u';
        vfFilters.push(`noise=alls=${g}:allf=${flags}`);
      }

      if (cfg.vignette > 0) {
        const angle = (Math.PI / (6.5 - Math.min(4.5, cfg.vignette * 0.12))).toFixed(3);
        vfFilters.push(`vignette=${angle}`);
      }

      if (cfg.borderWidth > 0) {
        const bw = Math.min(40, Math.round(cfg.borderWidth / 2) * 2);
        if (bw > 0) {
          const col = sanitizeHexForFfmpeg(cfg.borderColor);
          vfFilters.push(`pad=iw+${bw * 2}:ih+${bw * 2}:${bw}:${bw}:color=${col}`);
        }
      }

      const wmText = String(cfg.watermarkText || '').trim().slice(0, 64);
      if (wmText) {
        const fontCandidates = [
          'C:/Windows/Fonts/arial.ttf',
          'C:/Windows/Fonts/segoeui.ttf',
          '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
          '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
          '/System/Library/Fonts/Helvetica.ttc',
        ];
        let resolvedFont: string | null = null;
        for (const cand of fontCandidates) {
          try {
            await fs.access(cand);
            resolvedFont = cand;
            break;
          } catch {}
        }

        if (resolvedFont) {
          await fs.writeFile(watermarkPath, wmText, 'utf8');
          const safeTextPath = watermarkPath.replace(/\\/g, '/').replace(/:/g, '\\:');
          const safeFontPath = resolvedFont.replace(/\\/g, '/').replace(/:/g, '\\:');
          const fontSize = Math.max(12, Math.min(64, Math.round(cfg.watermarkSize || 20)));
          const alpha = Math.max(0.05, Math.min(0.85, (cfg.watermarkOpacity || 25) / 100)).toFixed(2);
          let xExpr = 'w-tw-20';
          let yExpr = 'h-th-20';
          if (cfg.watermarkPosition === 'bottom-left') {
            xExpr = '20';
            yExpr = 'h-th-20';
          } else if (cfg.watermarkPosition === 'top-right') {
            xExpr = 'w-tw-20';
            yExpr = '20';
          } else if (cfg.watermarkPosition === 'top-left') {
            xExpr = '20';
            yExpr = '20';
          } else if (cfg.watermarkPosition === 'center' || cfg.watermarkPosition === 'diagonal-tile') {
            xExpr = '(w-tw)/2';
            yExpr = '(h-th)/2';
          }
          vfFilters.push(
            `drawtext=fontfile='${safeFontPath}':textfile='${safeTextPath}':fontsize=${fontSize}:fontcolor=white@${alpha}:x=${xExpr}:y=${yExpr}`
          );
        }
      }

      const tempo = Math.max(0.95, Math.min(1.05, Number(cfg.videoTempo || 1)));
      if (Math.abs(tempo - 1) > 0.005) {
        vfFilters.push(`setpts=${(1 / tempo).toFixed(4)}*PTS`);
      }

      // Ensure H.264-compatible even dimensions and yuv420p pixel format
      vfFilters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');

      const args: string[] = ['-y'];
      if (cfg.trimStartMs > 0) {
        args.push('-ss', (Math.min(2000, cfg.trimStartMs) / 1000).toFixed(3));
      }
      args.push(
        '-i',
        inputPath,
        '-map',
        '0:v:0',
        '-map_metadata',
        '-1',
        '-map_metadata:s',
        '-1',
        '-map_chapters',
        '-1',
        '-fflags',
        '+bitexact',
        '-flags:v',
        '+bitexact',
        '-vf',
        vfFilters.join(','),
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p'
      );

      if (cfg.videoFps === 24 || cfg.videoFps === 30 || cfg.videoFps === 60) {
        args.push('-r', String(cfg.videoFps));
      }

      if (cfg.videoBitrateMbps === 4 || cfg.videoBitrateMbps === 8 || cfg.videoBitrateMbps === 12) {
        args.push('-b:v', `${cfg.videoBitrateMbps}M`, '-maxrate', `${cfg.videoBitrateMbps}M`, '-bufsize', `${cfg.videoBitrateMbps * 2}M`);
      } else {
        const crf = Math.max(16, Math.min(28, Math.round(28 - ((cfg.quality || 90) - 50) * 0.24)));
        args.push('-crf', String(crf));
      }

      if (cfg.audioPolicy === 'mute_strip') {
        args.push('-an');
      } else {
        args.push('-map', '0:a?', '-flags:a', '+bitexact', '-c:a', 'aac', '-b:a', '128k');
        const afParts: string[] = [];
        if (Math.abs(tempo - 1) > 0.005) afParts.push(`atempo=${tempo.toFixed(3)}`);
        if (cfg.audioPolicy === 'micro_normalize') afParts.push('volume=0.98');
        if (afParts.length > 0) {
          args.push('-af', afParts.join(','));
        }
      }

      args.push('-movflags', '+faststart', outputPath);

      await execFileAsync('ffmpeg', args, { timeout: 90_000, maxBuffer: 10 * 1024 * 1024 });

      const rawOutBuffer = await fs.readFile(outputPath);
      const strippedBytes = stripMp4MetadataAtoms(rawOutBuffer);
      const outBuffer = Buffer.from(strippedBytes);
      const afterSha256 = crypto.createHash('sha256').update(outBuffer).digest('hex');
      const afterMetadata = inspectMediaMetadata(outBuffer);

      const safeStem = cfg.randomizeFilename
        ? `creative_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`
        : path.basename(originalFilename || 'video', path.extname(originalFilename || 'video')).replace(/[^a-zA-Z0-9-_]+/g, '_');

      return {
        buffer: outBuffer,
        filename: `${safeStem}.mp4`,
        beforeBytes: inputBuffer.length,
        afterBytes: outBuffer.length,
        beforeSha256,
        afterSha256,
        beforeMetadata,
        afterMetadata,
        appliedConfig: cfg,
        processingMs: Date.now() - started,
      };
    } finally {
      activeFfmpegJobs = Math.max(0, activeFfmpegJobs - 1);
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
