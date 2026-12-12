'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Play,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Cpu,
  Layers,
  Radio,
  Lock,
  Globe,
  Eye,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import {
  arrayBufferToBase64,
  fetchAuthedRaw,
  generateSyntheticSamplePng,
  getImageApiBase,
  getWsFrameUrl,
  isPngMagicBytes,
  parseMirrorFrameSvgClient,
  sha256HexClient,
} from '@/lib/image-manipulation';

interface SimStepLog {
  name: string;
  status: 'passed' | 'failed';
  detail: string;
  ms: number;
}

export default function ImageManipulationPlanPage() {
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<SimStepLog[]>([]);

  const pushLog = (entry: SimStepLog) => {
    setLogs((prev) => [...prev, entry]);
  };

  const runLiveSimulation = async () => {
    setRunning(true);
    setLogs([]);
    const apiBase = getImageApiBase();
    let createdFrameId = '';
    let createdFrameCode = '';
    const sockets: WebSocket[] = [];

    const step = async (name: string, fn: () => Promise<string>) => {
      const t0 = performance.now();
      try {
        const detail = await fn();
        pushLog({ name, status: 'passed', detail, ms: Math.round(performance.now() - t0) });
      } catch (err: any) {
        pushLog({
          name,
          status: 'failed',
          detail: err?.response?.data?.error || err?.message || 'Failed',
          ms: Math.round(performance.now() - t0),
        });
        throw err;
      }
    };

    try {
      // 1. Create persistent MirrorFrame + passive SVG
      let defaultToken = '';
      await step('1. Frame Creation & Passive SVG Generation', async () => {
        const bear = generateSyntheticSamplePng('bear', 180, 135);
        const res = await api.post('/api/v1/image-manipulation/frames', {
          name: `SimFrame-${Date.now()}`,
          imageBase64: bear,
          viewerOrigin: window.location.origin,
        });
        createdFrameId = res.data.data.frame.id;
        createdFrameCode = res.data.data.frame.frameCode;
        defaultToken = res.data.data.defaultViewerToken;

        const svgRes = await fetchAuthedRaw(`/api/v1/image-manipulation/frames/${createdFrameId}/svg`);
        const svgText = await svgRes.text();
        const parsed = parseMirrorFrameSvgClient(svgText);
        if (parsed.frameId !== createdFrameCode) throw new Error('SVG frameId mismatch');
        return `Minted ${createdFrameCode} v1 + validated zero-script SVG (${svgText.length} bytes)`;
      });

      // 2. Security: Malicious SVG rejection
      await step('2. Zero-Trust SVG Malicious Payload Rejection', async () => {
        const badSvgs = [
          `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
          `<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"></svg>`,
          `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>`,
        ];
        let rejected = 0;
        for (const s of badSvgs) {
          try {
            parseMirrorFrameSvgClient(s);
          } catch {
            rejected++;
          }
        }
        if (rejected !== badSvgs.length) throw new Error('Malicious SVG bypassed whitelist');
        return `Rejected ${rejected}/${badSvgs.length} malicious SVG vectors cleanly`;
      });

      // 3. Connect 2 Concurrent Live WebSocket Viewers (Token A & Token B)
      let tokenA = '';
      let tokenB = '';
      let tagA = '';
      const wsEventsA: any[] = [];
      const wsEventsB: any[] = [];

      await step('3. Multi-Viewer Scoped Tokens & Live WebSocket Auth', async () => {
        const rA = await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/tokens`, {
          label: 'Sim Viewer A',
        });
        const rB = await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/tokens`, {
          label: 'Sim Viewer B',
        });
        tokenA = rA.data.data.rawToken;
        tagA = rA.data.data.tokenRecord.watermarkTag;
        tokenB = rB.data.data.rawToken;

        const connectWs = (tok: string, sink: any[]) =>
          new Promise<WebSocket>((resolve, reject) => {
            const ws = new WebSocket(getWsFrameUrl(createdFrameCode));
            sockets.push(ws);
            const timer = setTimeout(() => reject(new Error('WS auth timeout')), 5000);
            ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token: tok }));
            ws.onmessage = (ev) => {
              const msg = JSON.parse(ev.data);
              sink.push(msg);
              if (msg.event === 'subscribed') {
                clearTimeout(timer);
                resolve(ws);
              }
            };
            ws.onerror = () => reject(new Error('WS connection error'));
          });

        await Promise.all([connectWs(tokenA, wsEventsA), connectWs(tokenB, wsEventsB)]);
        return `2 concurrent WebSocket viewers authenticated & subscribed on ${createdFrameCode}`;
      });

      // 4. Stage Recipe (Privacy Redaction + Visible Badge) + Isolation Check + Approve + Live Push
      await step('4. Non-Destructive Recipe Stage -> Approve -> Live WS Swap + SHA-256', async () => {
        await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/stage-recipe`, {
          recipe: {
            redactRegions: [{ x: 20, y: 20, w: 60, h: 40, mode: 'pixelate', intensity: 12 }],
            watermark: { text: 'SIM-LIVE', opacity: 0.7, position: 'bottom-right' },
          },
        });

        // Verify public content does NOT expose v2 before approval
        const v2Before = await fetch(`${apiBase}/api/public/frames/${createdFrameCode}/content/2`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        if (v2Before.status !== 404) throw new Error(`Expected 404 before approval, got ${v2Before.status}`);

        // Approve & broadcast
        const appRes = await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/approve`);
        const expectedSha = appRes.data.data.sha256;

        // Wait up to 3s for both WS clients to receive image_updated
        const waitUpdate = (sink: any[]) =>
          new Promise<any>((resolve, reject) => {
            const start = Date.now();
            const iv = setInterval(() => {
              const hit = sink.find((m) => m.event === 'image_updated' && m.version === 2);
              if (hit) {
                clearInterval(iv);
                resolve(hit);
              } else if (Date.now() - start > 3500) {
                clearInterval(iv);
                reject(new Error('Timed out waiting for WS image_updated'));
              }
            }, 40);
          });

        const [evA, evB] = await Promise.all([waitUpdate(wsEventsA), waitUpdate(wsEventsB)]);
        if (evA.sha256 !== expectedSha || evB.sha256 !== expectedSha) {
          throw new Error('Broadcast SHA-256 mismatch');
        }

        const pngRes = await fetch(`${apiBase}${evA.image_url}`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        const buf = await pngRes.arrayBuffer();
        if (!isPngMagicBytes(buf)) throw new Error('Invalid PNG magic bytes');
        const actualSha = await sha256HexClient(buf);
        if (actualSha !== expectedSha) throw new Error('Client SHA-256 verification failed');

        return `Both viewers swapped v1 -> v2 via WS push & verified SHA-256 (${actualSha.slice(0, 12)}…)`;
      });

      // 5. Edge Image Delivery + Forensic LSB Watermark Embed & Leak Trace
      await step('5. Edge Delivery (/i/:code?wm=1) & Forensic LSB Watermark Trace', async () => {
        const edgeRes = await fetch(`${apiBase}/i/${createdFrameCode}?token=${encodeURIComponent(tokenA)}&wm=1`);
        if (!edgeRes.ok) throw new Error(`Edge endpoint returned ${edgeRes.status}`);
        const buf = await edgeRes.arrayBuffer();
        const b64 = arrayBufferToBase64(buf);

        const decRes = await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/decode-watermark`, {
          imageBase64: `data:image/png;base64,${b64}`,
        });
        const dec = decRes.data.data;
        if (!dec.found || dec.matchedToken?.watermarkTag !== tagA) {
          throw new Error('Failed to trace recipient watermark tag');
        }
        return `Forensic LSB decoder traced leaked PNG back to Sim Viewer A (${tagA})`;
      });

      // 6. BitMorph Simulation (Bear -> Panda)
      await step('6. BitMorph Pixel Permutation + Bit-Plane Simulation', async () => {
        const ref = generateSyntheticSamplePng('panda', 140, 105);
        const tgt = generateSyntheticSamplePng('bear', 140, 105);
        const simRes = await api.post('/api/v1/image-manipulation/bitmorph/simulate', {
          referenceBase64: ref,
          targetBase64: tgt,
          mode: 'both',
          keepBits: 4,
          iters: 100,
          autoMask: true,
        });
        const m = simRes.data.data.metrics;
        if (m.psnrAfterDb <= m.psnrBeforeDb) throw new Error('PSNR did not improve');
        return `PSNR improved ${m.psnrBeforeDb} dB -> ${m.psnrAfterDb} dB (1-to-1 pixel reuse: ${m.eachTargetPixelUsedAtMostOnce})`;
      });

      // 7. Scoped Token Revocation (4403) while Viewer B remains active
      await step('7. Per-Recipient Revocation (4403) & Cleanup', async () => {
        const detailRes = await api.get(`/api/v1/image-manipulation/frames/${createdFrameId}`);
        const tokARec = detailRes.data.data.tokens.find((t: any) => t.watermarkTag === tagA);
        await api.post(`/api/v1/image-manipulation/frames/${createdFrameId}/tokens/${tokARec.id}/revoke`);

        const checkDenied = await fetch(`${apiBase}/api/public/frames/${createdFrameCode}/manifest`, {
          headers: { Authorization: `Bearer ${tokenA}` },
        });
        if (checkDenied.status !== 403) throw new Error(`Expected 403 for revoked token, got ${checkDenied.status}`);

        const checkActive = await fetch(`${apiBase}/api/public/frames/${createdFrameCode}/manifest`, {
          headers: { Authorization: `Bearer ${tokenB}` },
        });
        if (checkActive.status !== 200) throw new Error(`Expected 200 for active Viewer B, got ${checkActive.status}`);

        await api.delete(`/api/v1/image-manipulation/frames/${createdFrameId}`);
        return `Token A revoked (403), Viewer B stayed live (200), simulation frame cleaned up`;
      });

      toast.success('All 7 real-time E2E simulations passed!');
    } catch {
      toast.error('Simulation hit a failure — see telemetry log');
    } finally {
      sockets.forEach((s) => {
        try { s.close(); } catch {}
      });
      if (createdFrameId) {
        api.delete(`/api/v1/image-manipulation/frames/${createdFrameId}`).catch(() => {});
      }
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold uppercase tracking-wider mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Architecture Blueprint &amp; Live Verification
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            180 Image Manipulation Implementation Plan
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Dedicated domain package (<code className="font-mono">@workspace/image-manipulation</code>), database isolation, real-time WebSocket/SSE fan-out, and interactive verification.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/image-manipulation" className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-semibold">
            Frames Hub
          </Link>
          <Link href="/image-manipulation/studio" className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-semibold">
            Studio &amp; BitMorph Lab
          </Link>
          <Link href="/viewer" className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            Zero-Trust Viewer
          </Link>
        </div>
      </div>

      {/* Interactive Live Simulation Runner */}
      <div className="p-5 rounded-2xl border border-violet-500/30 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-500" />
              Real-Time End-to-End Multi-Viewer Simulation
            </h2>
            <p className="text-xs text-zinc-500">
              Executes 7 live checks against your running backend: SVG creation, malicious XML blocking, 2 concurrent WebSockets, staged recipe approval, edge LSB watermarking, BitMorph PSNR benchmark, and scoped revocation.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={runLiveSimulation}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? 'Running Live Sim...' : 'Run Full Live Simulation'}
          </button>
        </div>

        {logs.length > 0 && (
          <div className="space-y-2 pt-2">
            {logs.map((l, i) => (
              <div
                key={i}
                className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  l.status === 'passed'
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/25 text-rose-900 dark:text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {l.status === 'passed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{l.name}</div>
                    <div className="font-mono text-[11px] opacity-90">{l.detail}</div>
                  </div>
                </div>
                <span className="font-mono text-[10px] opacity-75 shrink-0">{l.ms} ms</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Architectural Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Layers className="w-4 h-4 text-violet-500" />
            1. Dedicated Domain Package Architecture
          </div>
          <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4">
            <li><code className="font-mono">packages/image-manipulation</code>: standalone domain package exported alongside <code className="font-mono">@workspace/traffic-director</code> and <code className="font-mono">@workspace/advertising</code>.</li>
            <li>Pure TypeScript PNG codec (<code className="font-mono">png-codec.service.ts</code>) with decompression-bomb guards, metadata stripping, SHA-256 digests, and strict XML SVG whitelist parser.</li>
            <li>Prisma models (<code className="font-mono">ImageFrame</code>, <code className="font-mono">ImageFrameVersion</code>, <code className="font-mono">ImageFrameToken</code>, <code className="font-mono">ImageFrameAuditLog</code>) with strict <code className="font-mono">userId</code> scoping.</li>
          </ul>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Cpu className="w-4 h-4 text-blue-500" />
            2. Unified BitMorph + Recipe Engine
          </div>
          <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4">
            <li><code className="font-mono">permutePixels</code>, <code className="font-mono">bitplaneMerge</code>, and <code className="font-mono">autoSegmentSubject</code> ported to pure TS with PSNR/MSE and 1-to-1 pixel reuse verification.</li>
            <li>Non-destructive <code className="font-mono">TransformRecipe</code> engine supports crop, resize, color grading, region blur/pixelate/blackout redaction, visible badges, and invisible LSB forensic watermarking.</li>
            <li>All edits stage to <code className="font-mono">pending</code> before <code className="font-mono">approvePending</code> promotes an immutable version.</li>
          </ul>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Lock className="w-4 h-4 text-emerald-500" />
            3. Multi-Recipient Zero-Trust Security &amp; LSB Tracing
          </div>
          <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4">
            <li>256-bit random recipient tokens stored SHA-256 hashed, with optional expiry (<code className="font-mono">expiresAt</code>), geo-fencing (<code className="font-mono">allowedCountries</code>), and per-recipient revocation (<code className="font-mono">4403</code>).</li>
            <li>CRC32-protected <code className="font-mono">MFWM</code> steganographic packet embeds recipient <code className="font-mono">watermarkTag</code> into low 1–2 RGB bit-planes for leak attribution.</li>
            <li>RFC 6455 WebSocket upgrade server + SSE fallback with 10s first-message auth handshake and rate limiting (<code className="font-mono">4429</code>).</li>
          </ul>
        </div>

        <div className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <Globe className="w-4 h-4 text-amber-500" />
            4. Edge Delivery &amp; Cloudflare Pages Integration
          </div>
          <ul className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 list-disc pl-4">
            <li><code className="font-mono">GET /i/:frameCode</code> serves context-aware live PNGs with <code className="font-mono">ETag</code>, <code className="font-mono">X-Image-SHA256</code>, crawler safe-fallback (<code className="font-mono">safeFallbackVersion</code>), and on-the-fly <code className="font-mono">?wm=1</code> watermarking.</li>
            <li>Cloudflare Pages <code className="font-mono">_worker.js</code> proxies <code className="font-mono">/api/v1/image-manipulation/*</code>, <code className="font-mono">/i/*</code>, and <code className="font-mono">/ws/frames/*</code> transparently to the Render backend.</li>
            <li>Public <code className="font-mono">/viewer</code> works with zero owner login, IndexedDB offline caching, and strict SVG XML whitelisting.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
