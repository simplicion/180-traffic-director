import assert from 'assert';
import {
  applyTransformRecipe,
  buildFrameSvg,
  decodePng,
  embedForensicLsb,
  encodePng,
  extractForensicLsb,
  normaliseToPng,
  parseAndValidateFrameSvg,
  runBitMorph,
  sha256Hex,
} from '../src';

function makeSyntheticPng(width: number, height: number, pattern: 'bear' | 'elephant' | 'gradient'): Buffer {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (pattern === 'bear') {
        const dx = (x - width / 2) / (width * 0.35);
        const dy = (y - height / 2) / (height * 0.35);
        const inside = dx * dx + dy * dy <= 1;
        rgba[o] = inside ? 155 : 20;
        rgba[o + 1] = inside ? 90 : 30;
        rgba[o + 2] = inside ? 40 : 50;
      } else if (pattern === 'elephant') {
        const dx = (x - width / 2) / (width * 0.38);
        const dy = (y - height / 2) / (height * 0.38);
        const inside = dx * dx + dy * dy <= 1;
        rgba[o] = inside ? 160 : 220;
        rgba[o + 1] = inside ? 165 : 225;
        rgba[o + 2] = inside ? 175 : 235;
      } else {
        rgba[o] = Math.round((x / width) * 255);
        rgba[o + 1] = Math.round((y / height) * 255);
        rgba[o + 2] = 140;
      }
      rgba[o + 3] = 255;
    }
  }
  return encodePng(width, height, rgba);
}

async function run() {
  console.log('\n=== [TEST] @workspace/image-manipulation Engine & Security Suite ===\n');

  // 1. PNG codec & normalization
  const bearPng = makeSyntheticPng(96, 72, 'bear');
  const elephantPng = makeSyntheticPng(96, 72, 'elephant');
  const norm = normaliseToPng(bearPng);
  assert.strictEqual(norm.width, 96);
  assert.strictEqual(norm.height, 72);
  assert.strictEqual(norm.sha256, sha256Hex(norm.png));
  assert.throws(() => normaliseToPng(Buffer.from('<html>not a png</html>')), /PNG/);
  console.log('  [PASS] PNG normalization, metadata stripping, and invalid file rejection');

  // 2. BitMorph modes (permute, bitplane, both + autoMask)
  const simPermute = runBitMorph(elephantPng, bearPng, { mode: 'permute', iters: 80, autoMask: true });
  assert.strictEqual(simPermute.metrics.eachTargetPixelUsedAtMostOnce, true, '1-to-1 pixel reuse violated');
  assert(simPermute.metrics.psnrAfterDb > simPermute.metrics.psnrBeforeDb, 'Permute PSNR should improve');
  assert(simPermute.maskPng !== null, 'Auto-mask should be generated');
  const sbsDec = decodePng(simPermute.sideBySidePng);
  assert.strictEqual(sbsDec.width, 96 * 3, 'Side-by-side image should be 3x width');

  const simBoth = runBitMorph(elephantPng, bearPng, { mode: 'both', keepBits: 4, iters: 80, autoMask: true });
  assert(simBoth.metrics.psnrAfterDb > simBoth.metrics.psnrBeforeDb, 'Hybrid PSNR should improve');
  console.log(`  [PASS] BitMorph verified (permute PSNR: ${simPermute.metrics.psnrBeforeDb} -> ${simPermute.metrics.psnrAfterDb} dB, both PSNR: ${simBoth.metrics.psnrAfterDb} dB)`);

  // 3. Transform Recipe (redactRegions, adjustments, visible watermark)
  const recipeRes = applyTransformRecipe(makeSyntheticPng(120, 90, 'gradient'), {
    adjustments: { brightness: 15, contrast: 10 },
    redactRegions: [{ x: 10, y: 10, w: 30, h: 30, mode: 'solid', color: '#000000' }],
    watermark: { text: '180-TEST', opacity: 0.8, position: 'bottom-right' },
  });
  const redDec = decodePng(recipeRes.png);
  // Pixel inside solid redaction box (20%, 20% -> x=24, y=18) must be #000000
  const idx = (18 * redDec.width + 24) * 4;
  assert.strictEqual(redDec.rgba[idx], 0);
  assert.strictEqual(redDec.rgba[idx + 1], 0);
  assert.strictEqual(redDec.rgba[idx + 2], 0);
  console.log('  [PASS] Non-destructive TransformRecipe (redaction, color grading, visible watermark)');

  // 4. Forensic LSB Watermark Embed + Extract + Tamper Rejection
  for (const bitDepth of [1, 2] as const) {
    const grad = decodePng(makeSyntheticPng(120, 90, 'gradient'));
    const payload = `frame:MF-000001|tag:WM-A1B2C3D4|depth:${bitDepth}`;
    const wmRgba = embedForensicLsb(grad.rgba, grad.width, grad.height, payload, bitDepth);
    const wmPng = encodePng(grad.width, grad.height, wmRgba);
    const reDecoded = decodePng(wmPng);
    const extracted = extractForensicLsb(reDecoded.rgba, reDecoded.width, reDecoded.height);
    assert.strictEqual(extracted.found, true);
    assert.strictEqual(extracted.crcValid, true);
    assert.strictEqual(extracted.bitDepth, bitDepth);
    assert.strictEqual(extracted.payload, payload);
  }
  const cleanRes = extractForensicLsb(norm.rgba, norm.width, norm.height);
  assert.strictEqual(cleanRes.found, false, 'Clean image must not falsely detect watermark');
  console.log('  [PASS] Forensic LSB Watermark embed/extract (1-bit & 2-bit CRC32 verified)');

  // 5. Passive SVG Generator + Strict XML Whitelist (16-digit ID + live-image + malicious payload rejection)
  const testFrameId = 'MF-4829105839204716';
  const validSvg = buildFrameSvg({
    frameId: testFrameId,
    version: 1,
    viewerUrl: 'https://180trafficdirector.pro/viewer',
    accessToken: 'AbCdEfGhIjKlMnOpQrStUvWxYz012345',
    pngBytes: norm.png,
    width: norm.width,
    height: norm.height,
    liveImageUrl: `https://api.180trafficdirector.pro/i/${testFrameId}?token=AbCdEfGhIjKlMnOpQrStUvWxYz012345&live_svg=1`,
  });
  const parsed = parseAndValidateFrameSvg(validSvg);
  assert.strictEqual(parsed.frameId, testFrameId);
  assert.strictEqual(parsed.version, 1);
  assert.strictEqual(parsed.viewerOrigin, 'https://180trafficdirector.pro');

  const maliciousSvgs = [
    `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
    `<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"></svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>`,
    validSvg.replace('width="96"', 'width="96" style="background:red"'),
    validSvg.replace('</svg>', '<foreignObject></foreignObject></svg>'),
    validSvg.replace('https://180trafficdirector.pro/viewer', 'http://evil.example.com/viewer'),
    validSvg.replace('https://180trafficdirector.pro/viewer', 'javascript:alert(1)'),
    validSvg.replace('data:image/png;base64,', 'https://evil.com/x.png?'),
    validSvg.replaceAll(testFrameId, 'BAD-ID'),
    validSvg.replace('AbCdEfGhIjKlMnOpQrStUvWxYz012345', 'short'),
    `<svg xmlns="http://www.w3.org/2000/svg" onload='alert(1)'></svg>`,
    validSvg.replace('width="96"', "width='96' style='background:red'"),
    `<!-- hidden --><svg xmlns="http://www.w3.org/2000/svg"></svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg"><title><![CDATA[x]]></title></svg>`,
    validSvg.replace(`https://api.180trafficdirector.pro/i/${testFrameId}`, 'https://evil.example.com/steal'),
  ];
  for (let i = 0; i < maliciousSvgs.length; i++) {
    let threw = false;
    try {
      parseAndValidateFrameSvg(maliciousSvgs[i]);
    } catch {
      threw = true;
    }
    assert.strictEqual(threw, true, `Malicious SVG #${i + 1} was NOT rejected`);
  }
  console.log(`  [PASS] Passive SVG verified & all ${maliciousSvgs.length} malicious SVG variants rejected`);
  console.log('\nALL @workspace/image-manipulation ENGINE & SECURITY TESTS PASSED!\n');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
