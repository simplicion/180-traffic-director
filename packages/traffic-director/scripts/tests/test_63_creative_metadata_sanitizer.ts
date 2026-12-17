import assert from 'assert';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  applyPixelDspToRgba,
  buildAutoSanitizerConfig,
  buildZipArchive,
  computeDHashFromRgba,
  DEFAULT_SANITIZER_CONFIG,
  hammingDistanceHex,
  inspectMediaMetadata,
} from '../../../../apps/frontend/lib/creative-sanitizer-core';
import { CreativeSanitizerService } from '../../../../apps/backend/src/services/creative-sanitizer.service';

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function makeJpegSegment(markerByte: number, payloadAscii: string): Uint8Array {
  const body = new TextEncoder().encode(payloadAscii);
  const seg = new Uint8Array(4 + body.length);
  seg[0] = 0xff;
  seg[1] = markerByte;
  const len = 2 + body.length;
  seg[2] = (len >> 8) & 0xff;
  seg[3] = len & 0xff;
  seg.set(body, 4);
  return seg;
}

function makePngChunk(type: string, bodyAscii: string): Uint8Array {
  const body = new TextEncoder().encode(bodyAscii);
  const chunk = new Uint8Array(12 + body.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, body.length, false);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(body, 8);
  return chunk;
}

function makeBox(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, out.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  return out;
}

async function run() {
  console.log('--- Running Test 63: Creative Metadata Remover, Binary Inspector, Pixel DSP & FFmpeg 9.1 ---');

  // 1. Binary JPEG Inspector (EXIF + GPS + XMP + C2PA JUMBF + IPTC + ICC + COM)
  const dirtyJpg = concatBytes(
    Uint8Array.from([0xff, 0xd8]),
    makeJpegSegment(0xe1, 'Exif\0\0Canon EOS R5 GPSLatitude 28.6139'),
    makeJpegSegment(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmpMM:DocumentID="uuid:123"/>'),
    makeJpegSegment(0xe2, 'ICC_PROFILE\0sRGB'),
    makeJpegSegment(0xeb, 'JP\0\0jumb\0c2pa ContentCredentials'),
    makeJpegSegment(0xed, 'Photoshop 3.0\0IPTC Author'),
    makeJpegSegment(0xfe, 'Created by AdStudio'),
    Uint8Array.from([0xff, 0xda, 0x00, 0x02, 0xff, 0xd9])
  );
  const jpgReport = inspectMediaMetadata(dirtyJpg);
  assert.strictEqual(jpgReport.format, 'jpeg');
  assert.strictEqual(jpgReport.hasExif, true);
  assert.strictEqual(jpgReport.hasGpsHint, true);
  assert.strictEqual(jpgReport.hasXmp, true);
  assert.strictEqual(jpgReport.hasC2pa, true);
  assert.strictEqual(jpgReport.hasIptc, true);
  assert.strictEqual(jpgReport.isClean, false);

  const cleanJpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);
  assert.strictEqual(inspectMediaMetadata(cleanJpg).isClean, true);

  // 2. Binary PNG Inspector (eXIf + tEXt prompt + iTXt XMP + caBX C2PA + iCCP + tIME)
  const dirtyPng = concatBytes(
    Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makePngChunk('IHDR', '0123456789abc'),
    makePngChunk('eXIf', 'Exif Camera Make'),
    makePngChunk('tEXt', 'parameters\0Steps: 30, Sampler: DPM++'),
    makePngChunk('iTXt', 'XML:com.adobe.xmp\0<xmpmeta/>'),
    makePngChunk('caBX', 'jumb c2pa manifest'),
    makePngChunk('iCCP', 'Display P3'),
    makePngChunk('tIME', '2026'),
    makePngChunk('IEND', '')
  );
  const pngReport = inspectMediaMetadata(dirtyPng);
  assert.strictEqual(pngReport.format, 'png');
  assert.strictEqual(pngReport.hasExif, true);
  assert.strictEqual(pngReport.hasXmp, true);
  assert.strictEqual(pngReport.hasC2pa, true);
  assert.ok(pngReport.entries.some((e) => e.category === 'PNG_TEXT'));
  assert.ok(pngReport.entries.some((e) => e.category === 'TIMESTAMP'));

  // 2b. Binary WebP RIFF Inspector (EXIF + XMP + ICCP)
  const makeRiffChunk = (id: string, bodyAscii: string) => {
    const body = new TextEncoder().encode(bodyAscii);
    const pad = body.length % 2;
    const out = new Uint8Array(8 + body.length + pad);
    const dv = new DataView(out.buffer);
    for (let i = 0; i < 4; i++) out[i] = id.charCodeAt(i);
    dv.setUint32(4, body.length, true);
    out.set(body, 8);
    return out;
  };
  const webpBody = concatBytes(
    new TextEncoder().encode('WEBP'),
    makeRiffChunk('VP8 ', '12345678'),
    makeRiffChunk('EXIF', 'Canon EOS R5'),
    makeRiffChunk('XMP ', '<x:xmpmeta/>'),
    makeRiffChunk('ICCP', 'sRGB')
  );
  const riffHead = new Uint8Array(8);
  riffHead.set(new TextEncoder().encode('RIFF'), 0);
  new DataView(riffHead.buffer).setUint32(4, webpBody.length, true);
  const dirtyWebp = concatBytes(riffHead, webpBody);
  const webpReport = inspectMediaMetadata(dirtyWebp);
  assert.strictEqual(webpReport.format, 'webp');
  assert.strictEqual(webpReport.hasExif, true);
  assert.strictEqual(webpReport.hasXmp, true);
  assert.strictEqual(webpReport.isClean, false);

  // 3. Binary MP4 ISO-BMFF Atom Inspector (mvhd creation_time + udta/meta/uuid C2PA)
  const mvhdPayload = new Uint8Array(24);
  new DataView(mvhdPayload.buffer).setUint32(4, 3812345678, false); // non-zero creation_time
  const dirtyMp4 = concatBytes(
    makeBox('ftyp', new TextEncoder().encode('isom\0\0\x02\0isom')),
    makeBox(
      'moov',
      concatBytes(
        makeBox('mvhd', mvhdPayload),
        makeBox('udta', makeBox('©too', new TextEncoder().encode('Lavf60.3.100'))),
        makeBox('uuid', new TextEncoder().encode('c2pa_jumb_manifest_signature'))
      )
    )
  );
  const mp4Report = inspectMediaMetadata(dirtyMp4);
  assert.strictEqual(mp4Report.format, 'mp4');
  assert.strictEqual(mp4Report.hasC2pa, true);
  assert.strictEqual(mp4Report.hasEncoderTags, true);
  assert.strictEqual(mp4Report.isClean, false);

  // 4. Perceptual dHash + Pixel DSP Transforms (Auto Mode & Manual Mode)
  const w = 48;
  const h = 48;
  const srcRgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      srcRgba[i] = Math.round((x / w) * 220 + 20);
      srcRgba[i + 1] = Math.round((y / h) * 200 + 20);
      srcRgba[i + 2] = (x + y) % 2 === 0 ? 180 : 90;
      srcRgba[i + 3] = 255;
    }
  }
  const origDHash = computeDHashFromRgba(srcRgba, w, h);

  const flipped = applyPixelDspToRgba(srcRgba, w, h, { ...DEFAULT_SANITIZER_CONFIG, mode: 'manual', flip: 'horizontal' }, 1);
  const flippedDHash = computeDHashFromRgba(flipped, w, h);
  assert.ok(hammingDistanceHex(origDHash, flippedDHash).bits > 10, 'Horizontal flip must change dHash structure');

  const gray = applyPixelDspToRgba(srcRgba, w, h, { ...DEFAULT_SANITIZER_CONFIG, mode: 'manual', grayscale: true }, 2);
  for (let i = 0; i < gray.length; i += 4) {
    assert.strictEqual(gray[i], gray[i + 1]);
    assert.strictEqual(gray[i + 1], gray[i + 2]);
  }

  const bordered = applyPixelDspToRgba(
    srcRgba,
    w,
    h,
    { ...DEFAULT_SANITIZER_CONFIG, mode: 'manual', borderWidth: 3, borderColor: '#ff0055' },
    3
  );
  assert.strictEqual(bordered[0], 255);
  assert.strictEqual(bordered[1], 0);
  assert.strictEqual(bordered[2], 85);

  const noisyAndSharp = applyPixelDspToRgba(
    srcRgba,
    w,
    h,
    {
      ...DEFAULT_SANITIZER_CONFIG,
      mode: 'manual',
      rotateDeg: 1.5,
      pixelShiftX: 2,
      pixelShiftY: 1,
      noiseReduction: 3,
      blur: 1,
      sharpness: 3,
      noiseType: 'film_grain',
      noiseIntensity: 6,
      brightness: 4,
      contrast: 5,
      saturation: -10,
      vignette: 12,
    },
    42
  );
  assert.strictEqual(noisyAndSharp.length, srcRgba.length);

  // Verify gaussian, uniform, and salt_pepper noise types each mutate pixels cleanly
  for (const nt of ['gaussian', 'uniform', 'salt_pepper'] as const) {
    const outNt = applyPixelDspToRgba(
      srcRgba,
      w,
      h,
      { ...DEFAULT_SANITIZER_CONFIG, mode: 'manual', noiseType: nt, noiseIntensity: 8, monochromeNoise: false },
      99
    );
    assert.strictEqual(outNt.length, srcRgba.length);
    let diffs = 0;
    for (let i = 0; i < outNt.length; i += 4) {
      if (outNt[i] !== srcRgba[i]) diffs++;
    }
    assert.ok(diffs > 0, `Noise type ${nt} must modify pixels`);
  }

  // Auto mode variants produce unique buffers
  const auto1 = buildAutoSanitizerConfig(101, 'ad_unique_auto');
  const auto2 = buildAutoSanitizerConfig(202, 'ad_unique_auto');
  const outAuto1 = applyPixelDspToRgba(srcRgba, w, h, auto1, 101);
  const outAuto2 = applyPixelDspToRgba(srcRgba, w, h, auto2, 202);
  const hash1 = crypto.createHash('sha256').update(outAuto1).digest('hex');
  const hash2 = crypto.createHash('sha256').update(outAuto2).digest('hex');
  assert.notStrictEqual(hash1, hash2, 'Auto mode variants must produce distinct SHA-256 outputs');

  // 5. Pure-TS PKZIP Batch Archive Verification
  const zipBytes = buildZipArchive([
    { name: 'variant_1.jpg', data: cleanJpg },
    { name: 'variant_2.png', data: Uint8Array.from([1, 2, 3, 4]) },
  ]);
  assert.strictEqual(new DataView(zipBytes.buffer).getUint32(0, true), 0x04034b50, 'Valid PKZIP header');

  // 6. Real FFmpeg 9.1 End-to-End Video Metadata Removal Test
  const caps = await CreativeSanitizerService.getCapabilities();
  assert.strictEqual(caps.ffmpegAvailable, true, 'Local FFmpeg 9.1 binary must be detected');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-test63-'));
  try {
    const dirtyVideoPath = path.join(tmpDir, 'dirty.mp4');
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=128x128:d=0.6',
        '-metadata',
        'title=Dirty Ad Creative',
        '-metadata',
        'comment=GPS 28.6139,77.2090 Made With Canva',
        '-metadata:s:v',
        'handler_name=SecretEncoderHandler',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        dirtyVideoPath,
      ],
      { stdio: 'pipe' }
    );

    const dirtyMp4Bytes = fs.readFileSync(dirtyVideoPath);
    const sanitized = await CreativeSanitizerService.sanitizeVideoBuffer(dirtyMp4Bytes, 'ad_creative.mp4', {
      mode: 'manual',
      flip: 'horizontal',
      videoGrain: 4,
      borderWidth: 2,
      borderColor: '#112233',
      watermarkText: '180BrandSafe',
      watermarkPosition: 'bottom-right',
      watermarkOpacity: 35,
      watermarkSize: 16,
      videoTempo: 1.01,
      audioPolicy: 'micro_normalize',
    });

    assert.notStrictEqual(sanitized.beforeSha256, sanitized.afterSha256);
    assert.strictEqual(sanitized.afterMetadata.format, 'mp4');
    assert.strictEqual(sanitized.afterMetadata.entries.length, 0, 'Sanitized MP4 must have 0 remaining metadata blocks');

    // Verify ffprobe sees zero title/comment/encoder tags
    const cleanPath = path.join(tmpDir, 'clean.mp4');
    fs.writeFileSync(cleanPath, sanitized.buffer);
    const probeJson = JSON.parse(
      execFileSync(
        'ffprobe',
        ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', cleanPath],
        { encoding: 'utf8' }
      )
    );
    const fmtTags = probeJson?.format?.tags || {};
    assert.strictEqual(fmtTags.title, undefined, 'Title tag must be stripped');
    assert.strictEqual(fmtTags.comment, undefined, 'Comment tag must be stripped');
    assert.strictEqual(fmtTags.encoder, undefined, 'Encoder signature must be suppressed with +bitexact');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('ALL TEST 63 CREATIVE METADATA SANITIZER CHECKS PASSED!');
}

run().catch((err) => {
  console.error('❌ Test 63 failed:', err);
  process.exit(1);
});
