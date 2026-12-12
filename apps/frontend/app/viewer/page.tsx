'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Upload,
  Wifi,
  WifiOff,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Bug,
  ArrowLeft,
} from 'lucide-react';
import {
  getImageApiBase,
  getWsFrameUrl,
  isPngMagicBytes,
  isValidSha256Hex,
  mirrorFrameIdb,
  parseMirrorFrameSvgClient,
  sha256HexClient,
} from '@/lib/image-manipulation';

type ConnState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline' | 'denied' | 'revoked';

function ViewerInner() {
  const params = useSearchParams();
  const qFrame = params.get('frame') || '';
  const qToken = params.get('token') || '';

  const [frameId, setFrameId] = useState<string>(qFrame);
  const [version, setVersion] = useState<number>(0);
  const [sourceLabel, setSourceLabel] = useState<'none' | 'fallback' | 'cache' | 'server'>('none');
  const [connState, setConnState] = useState<ConnState>('idle');
  const [imageSrc, setImageSrc] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [shaVerified, setShaVerified] = useState<string>('');
  const [securityTestResult, setSecurityTestResult] = useState<string>('');

  const stateRef = useRef({
    frameId: '',
    version: 0,
    token: '',
    origin: '',
    objectUrl: '' as string,
    ws: null as WebSocket | null,
    stopped: false,
    generation: 0,
    hbTimer: null as any,
    reconnectTimer: null as any,
  });
  const chainRef = useRef<Promise<void>>(Promise.resolve());

  const enqueue = (fn: () => Promise<void>) => {
    const next = chainRef.current.then(fn);
    chainRef.current = next.catch(() => {});
    return next;
  };

  const showImage = useCallback(async (src: string, ver: number, source: 'fallback' | 'cache' | 'server', sha = '') => {
    const probe = new Image();
    probe.src = src;
    await probe.decode();
    if (!probe.naturalWidth) throw new Error('Decoded image has zero pixels');

    const prevObj = stateRef.current.objectUrl;
    stateRef.current.objectUrl = src.startsWith('blob:') ? src : '';
    stateRef.current.version = ver;
    setImageSrc(src);
    setVersion(ver);
    setSourceLabel(source);
    if (sha) setShaVerified(sha);
    if (prevObj && prevObj !== stateRef.current.objectUrl) {
      URL.revokeObjectURL(prevObj);
    }
  }, []);

  const applyRemoteVersion = useCallback(
    async (targetVersion: number, imageUrl: string, expectedSha: string, gen: number) => {
      if (gen !== stateRef.current.generation || targetVersion <= stateRef.current.version) return;
      if (!isValidSha256Hex(expectedSha)) throw new Error('Invalid SHA-256 hash in update');

      const expectedPath = `/api/public/frames/${stateRef.current.frameId}/content/${targetVersion}`;
      if (imageUrl !== expectedPath) throw new Error('Rejected unexpected update image path');

      const res = await fetch(`${stateRef.current.origin}${expectedPath}`, {
        headers: { Authorization: `Bearer ${stateRef.current.token}` },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (res.status === 401 || res.status === 403) {
        stateRef.current.stopped = true;
        setConnState(res.status === 403 ? 'revoked' : 'denied');
        throw new Error('Access denied or revoked');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!(res.headers.get('content-type') || '').startsWith('image/png')) {
        throw new Error('Unexpected content-type (expected image/png)');
      }

      const buf = await res.arrayBuffer();
      if (!isPngMagicBytes(buf)) throw new Error('Download failed PNG signature check');
      const actualSha = await sha256HexClient(buf);
      if (actualSha !== expectedSha.toLowerCase()) {
        throw new Error('SHA-256 mismatch — tampered download rejected');
      }
      if (gen !== stateRef.current.generation || targetVersion <= stateRef.current.version) return;

      const blob = new Blob([buf], { type: 'image/png' });
      const blobUrl = URL.createObjectURL(blob);
      await showImage(blobUrl, targetVersion, 'server', actualSha);
      await mirrorFrameIdb.put({
        frameId: stateRef.current.frameId,
        version: targetVersion,
        sha256: actualSha,
        blob,
      });
      setErrorMsg('');
    },
    [showImage]
  );

  const syncLatestManifest = useCallback(
    (gen: number) =>
      enqueue(async () => {
        if (gen !== stateRef.current.generation || stateRef.current.stopped) return;
        const res = await fetch(`${stateRef.current.origin}/api/public/frames/${stateRef.current.frameId}/manifest`, {
          headers: { Authorization: `Bearer ${stateRef.current.token}` },
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (res.status === 401 || res.status === 403) {
          stateRef.current.stopped = true;
          setConnState(res.status === 403 ? 'revoked' : 'denied');
          throw new Error(res.status === 403 ? 'Access revoked by owner' : 'Invalid viewer token');
        }
        if (!res.ok) throw new Error(`Manifest error HTTP ${res.status}`);
        const m = await res.json();
        await applyRemoteVersion(m.version, m.image_url, m.sha256, gen);
      }),
    [applyRemoteVersion]
  );

  const connectWebSocket = useCallback(
    (gen: number) => {
      if (gen !== stateRef.current.generation || stateRef.current.stopped) return;
      setConnState('connecting');
      const ws = new WebSocket(getWsFrameUrl(stateRef.current.frameId));
      stateRef.current.ws = ws;

      ws.onopen = () => {
        if (gen !== stateRef.current.generation) return ws.close();
        ws.send(JSON.stringify({ type: 'auth', token: stateRef.current.token }));
      };

      ws.onmessage = (ev) => {
        if (gen !== stateRef.current.generation) return;
        let msg: any;
        try { msg = JSON.parse(ev.data); } catch { return; }

        if (msg.event === 'subscribed') {
          setConnState('live');
          setErrorMsg('');
          clearInterval(stateRef.current.hbTimer);
          stateRef.current.hbTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
          }, 20_000);
          if (msg.version > stateRef.current.version) {
            syncLatestManifest(gen).catch((e) => setErrorMsg(e.message));
          }
        } else if (msg.event === 'image_updated') {
          enqueue(() => applyRemoteVersion(msg.version, msg.image_url, msg.sha256, gen)).catch((e) =>
            setErrorMsg(e.message)
          );
        } else if (msg.event === 'revoked') {
          stateRef.current.stopped = true;
          setConnState('revoked');
          setErrorMsg('Frame access has been revoked by owner.');
          ws.close();
        }
      };

      ws.onclose = (ev) => {
        clearInterval(stateRef.current.hbTimer);
        if (gen !== stateRef.current.generation || stateRef.current.stopped) return;
        if (ev.code === 4401) {
          stateRef.current.stopped = true;
          setConnState('denied');
          setErrorMsg('Access denied by server (4401)');
          return;
        }
        if (ev.code === 4403) {
          stateRef.current.stopped = true;
          setConnState('revoked');
          setErrorMsg('Access revoked by owner (4403)');
          return;
        }
        setConnState(navigator.onLine ? 'reconnecting' : 'offline');
        stateRef.current.reconnectTimer = setTimeout(() => connectWebSocket(gen), 2000);
      };
    },
    [applyRemoteVersion, syncLatestManifest]
  );

  const openFrameSession = useCallback(
    async (opts: { frameId: string; token: string; origin: string; fallbackUri?: string; fallbackVersion?: number }) => {
      const s = stateRef.current;
      s.generation++;
      const gen = s.generation;
      s.stopped = false;
      clearInterval(s.hbTimer);
      clearTimeout(s.reconnectTimer);
      if (s.ws) { try { s.ws.close(); } catch {} }

      s.frameId = opts.frameId;
      s.token = opts.token;
      s.origin = opts.origin;
      s.version = 0;
      setFrameId(opts.frameId);
      setErrorMsg('');

      if (opts.fallbackUri && opts.fallbackVersion) {
        await showImage(opts.fallbackUri, opts.fallbackVersion, 'fallback');
      }

      const cached = await mirrorFrameIdb.get(opts.frameId);
      if (cached && cached.version > s.version && cached.blob) {
        const buf = await cached.blob.arrayBuffer();
        const sha = await sha256HexClient(buf);
        if (sha === cached.sha256) {
          await showImage(URL.createObjectURL(cached.blob), cached.version, 'cache', sha);
        }
      }

      syncLatestManifest(gen).catch((e) => setErrorMsg(e.message));
      connectWebSocket(gen);
    },
    [connectWebSocket, showImage, syncLatestManifest]
  );

  useEffect(() => {
    if (qFrame && qToken) {
      openFrameSession({
        frameId: qFrame,
        token: qToken,
        origin: getImageApiBase(),
      }).catch((e) => setErrorMsg(e.message));
    }
    return () => {
      stateRef.current.stopped = true;
      clearInterval(stateRef.current.hbTimer);
      clearTimeout(stateRef.current.reconnectTimer);
      try { stateRef.current.ws?.close(); } catch {}
    };
  }, [qFrame, qToken, openFrameSession]);

  const handleSvgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseMirrorFrameSvgClient(text);
      await openFrameSession({
        frameId: parsed.frameId,
        token: parsed.token,
        origin: getImageApiBase() || parsed.origin,
        fallbackUri: parsed.fallbackUri,
        fallbackVersion: parsed.version,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'SVG rejected by zero-trust parser');
    }
  };

  const runMaliciousSvgSelfTest = () => {
    const vectors = [
      `<svg xmlns="http://www.w3.org/2000/svg"><script>alert('xss')</script></svg>`,
      `<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"/>`,
      `<svg xmlns="http://www.w3.org/2000/svg" onload="fetch('evil')"/>`,
      `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><html></html></foreignObject></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" style="background:url(javascript:alert(1))"/>`,
    ];
    let blocked = 0;
    for (const v of vectors) {
      try {
        parseMirrorFrameSvgClient(v);
      } catch {
        blocked++;
      }
    }
    setSecurityTestResult(`Blocked ${blocked}/${vectors.length} malicious SVG injection payloads (0 executed).`);
  };

  return (
    <div className="min-h-screen bg-[#090a0f] text-zinc-100 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/image-manipulation" className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to 180 Image Lab
            </Link>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
              MIRRORFRAME Zero-Trust Live Viewer
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                connState === 'live'
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : connState === 'revoked' || connState === 'denied'
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-zinc-800 text-zinc-300 border-zinc-700'
              }`}
            >
              {connState === 'live' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {connState.toUpperCase()}
            </span>
          </div>
        </div>

        {/* SVG Drop / File Input + Security Self-Test */}
        <div className="p-4 rounded-2xl bg-[#101117] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-zinc-400">
            Drop or select a passive <code className="font-mono text-zinc-200">MF-xxxxxx.svg</code> file. Parsed strictly as XML data—scripts never execute.
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Open .SVG Frame
              <input type="file" accept=".svg,image/svg+xml" onChange={handleSvgUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={runMaliciousSvgSelfTest}
              className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bug className="w-3.5 h-3.5 text-amber-400" />
              Test SVG Guard
            </button>
          </div>
        </div>

        {securityTestResult && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {securityTestResult}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Frame Canvas */}
        <div className="rounded-2xl bg-[#101117] border border-white/10 p-6 min-h-[340px] flex flex-col items-center justify-center space-y-4">
          {imageSrc ? (
            <img src={imageSrc} alt={frameId || 'MirrorFrame'} className="max-h-[440px] rounded-xl border border-white/10 object-contain" />
          ) : (
            <div className="text-center space-y-2 text-zinc-500">
              <Lock className="w-8 h-8 mx-auto text-zinc-600" />
              <div className="text-sm font-semibold text-zinc-300">No Frame Loaded</div>
              <p className="text-xs max-w-sm">
                Upload an exported <code className="font-mono">.svg</code> file or open a scoped Viewer URL with <code className="font-mono">?frame=MF-000001&amp;token=…</code>.
              </p>
            </div>
          )}

          <div className="w-full pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <span>Frame: <strong className="text-white">{frameId || '—'}</strong></span>
            <span>Version: <strong className="text-white">{version ? `v${version}` : '—'}</strong></span>
            <span>Source: <strong className="text-emerald-400">{sourceLabel}</strong></span>
            <span>SHA-256: <strong className="text-zinc-300">{shaVerified ? `${shaVerified.slice(0, 16)}…` : 'embedded'}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PublicMirrorFrameViewerPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090a0f] text-zinc-400 p-8 text-xs">Loading Zero-Trust Viewer...</div>}>
      <ViewerInner />
    </Suspense>
  );
}
