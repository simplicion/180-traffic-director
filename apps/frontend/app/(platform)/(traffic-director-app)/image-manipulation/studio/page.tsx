'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Sliders,
  Cpu,
  KeyRound,
  History,
  CheckCircle2,
  XCircle,
  Upload,
  Download,
  Copy,
  Check,
  ShieldAlert,
  Sparkles,
  Eye,
  Plus,
  Trash2,
  Ban,
  RotateCcw,
  Fingerprint,
  Layers,
  Globe,
  ArrowLeft,
  Share2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import CustomSelect from '@/components/ui/CustomSelect';
import api from '@/lib/api';
import {
  convertPngBlobToFormat,
  fetchAuthedRaw,
  fileToPngDataUrl,
  getImageApiBase,
} from '@/lib/image-manipulation';
import { CREATIVE_CLOAKING_COMING_SOON, CLOAKED_FRAMES_COMING_SOON } from '@/lib/feature-flags';
import WebsiteBuilderComingSoon from '@/components/shared/WebsiteBuilderComingSoon';

type StudioTab = 'recipe' | 'bitmorph' | 'tokens' | 'versions';

function StudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryId = searchParams.get('id') || '';

  const [frames, setFrames] = useState<any[]>([]);
  const [framesLoaded, setFramesLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StudioTab>('recipe');

  const [pendingBlobUrl, setPendingBlobUrl] = useState<string>('');
  const [livePreviewUrl, setLivePreviewUrl] = useState<string>('');

  // Recipe Editor state
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(0);
  const [grayscale, setGrayscale] = useState(false);
  const [invert, setInvert] = useState(false);
  const [watermarkText, setWatermarkText] = useState('');
  const [watermarkPos, setWatermarkPos] = useState<'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center'>('bottom-right');
  const [forensicEnabled, setForensicEnabled] = useState(false);
  const [forensicPayload, setForensicPayload] = useState('');
  const [forensicBitDepth, setForensicBitDepth] = useState<1 | 2>(1);
  const [redactRegions, setRedactRegions] = useState<Array<{ x: number; y: number; w: number; h: number; mode: 'blur' | 'pixelate' | 'solid'; intensity: number }>>([]);
  const [staging, setStaging] = useState(false);
  const [approving, setApproving] = useState(false);

  // BitMorph Lab state
  const [bmRefUrl, setBmRefUrl] = useState<string>('');
  const [bmTgtUrl, setBmTgtUrl] = useState<string>('');
  const [bmMode, setBmMode] = useState<'permute' | 'bitplane' | 'both'>('permute');
  const [bmKeepBits, setBmKeepBits] = useState(3);
  const [bmBlend, setBmBlend] = useState(0);
  const [bmIters, setBmIters] = useState(125);
  const [bmMaxSide, setBmMaxSide] = useState(320);
  const [bmAutoMask, setBmAutoMask] = useState(false);
  const [bmRunning, setBmRunning] = useState(false);
  const [bmCreatingFrame, setBmCreatingFrame] = useState(false);
  const [bmResult, setBmResult] = useState<any>(null);

  // Tokens & Forensic Decoder state
  const [tokLabel, setTokLabel] = useState('Reviewer Link');
  const [tokCountries, setTokCountries] = useState('');
  const [tokHours, setTokHours] = useState('24');
  const [issuedToken, setIssuedToken] = useState<{ rawToken: string; watermarkTag: string; label: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [decodeResult, setDecodeResult] = useState<any>(null);
  const [decoding, setDecoding] = useState(false);

  const loadFrames = useCallback(async () => {
    try {
      const res = await api.get('/api/v1/image-manipulation/frames');
      const list: any[] = res.data?.data || [];
      setFrames(list);
      setFramesLoaded(true);

      if (list.length === 0) {
        setSelectedId('');
        setDetail(null);
        setLoading(false);
        if (queryId) {
          router.replace('/image-manipulation/studio');
        }
        return;
      }

      if (queryId && list.some((f) => f.id === queryId)) {
        setSelectedId(queryId);
      } else {
        setSelectedId((prev) => {
          const validPrev = prev && list.some((f) => f.id === prev) ? prev : list[0].id;
          if (queryId && queryId !== validPrev) {
            router.replace(`/image-manipulation/studio?id=${validPrev}`);
          }
          return validPrev;
        });
      }
    } catch (err: any) {
      setFramesLoaded(true);
      setLoading(false);
      toast.error(err.response?.data?.error || 'Failed to load frames', { id: 'studio-frames-error' });
    }
  }, [queryId, router]);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(`/api/v1/image-manipulation/frames/${id}`);
      const d = res.data?.data;
      setDetail(d);
      if (d?.frame?.hasPending) {
        try {
          const pRes = await fetchAuthedRaw(`/api/v1/image-manipulation/frames/${id}/pending`);
          const blob = await pRes.blob();
          setPendingBlobUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        } catch {
          setPendingBlobUrl('');
        }
      } else {
        setPendingBlobUrl('');
      }
      if (d?.frame?.frameCode && (d?.viewerToken || d?.frame?.accessMode === 'public')) {
        const tokParam = d?.viewerToken ? `token=${encodeURIComponent(d.viewerToken)}&` : '';
        setLivePreviewUrl(`${getImageApiBase()}/i/${d.frame.frameCode}?${tokParam}v=${d.frame.currentVersion}`);
      } else {
        setLivePreviewUrl('');
      }
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setDetail(null);
        setSelectedId('');
        toast.error('Selected frame no longer exists. Pick or create a frame.', { id: 'studio-detail-error' });
        router.replace('/image-manipulation/studio');
      } else {
        toast.error(err.response?.data?.error || 'Failed to load frame detail', { id: 'studio-detail-error' });
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadFrames();
  }, [loadFrames]);

  useEffect(() => {
    if (!framesLoaded) return;
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setDetail(null);
      setPendingBlobUrl('');
      setLivePreviewUrl('');
      setLoading(false);
    }
  }, [framesLoaded, selectedId, loadDetail]);

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleStageRecipe = async () => {
    if (!selectedId) return toast.error('Create or select a frame first');
    setStaging(true);
    try {
      const recipe = {
        adjustments: { brightness, contrast, saturation, grayscale, invert },
        redactRegions,
        watermark: watermarkText.trim()
          ? { text: watermarkText.trim(), opacity: 0.72, position: watermarkPos }
          : undefined,
        forensicLsb: forensicEnabled
          ? { enabled: true, payload: forensicPayload.trim() || `frame:${detail?.frame?.frameCode}`, bitDepth: forensicBitDepth }
          : undefined,
      };
      await api.post(`/api/v1/image-manipulation/frames/${selectedId}/stage-recipe`, { recipe });
      toast.success('Recipe rendered & staged as pending!');
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to stage recipe');
    } finally {
      setStaging(false);
    }
  };

  const handleStageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    setStaging(true);
    try {
      const pngUrl = await fileToPngDataUrl(file);
      await api.post(`/api/v1/image-manipulation/frames/${selectedId}/stage-upload`, {
        imageBase64: pngUrl,
      });
      toast.success('Replacement staged for preview!');
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to stage upload');
    } finally {
      setStaging(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedId) return;
    setApproving(true);
    try {
      const res = await api.post(`/api/v1/image-manipulation/frames/${selectedId}/approve`);
      const data = res.data?.data;
      toast.success(`Approved v${data.version}! Pushed to ${data.deliveredToViewers} live viewer(s).`);
      await loadDetail(selectedId);
      await loadFrames();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Approval failed');
    } finally {
      setApproving(false);
    }
  };

  const handleDiscardPending = async () => {
    if (!selectedId) return;
    await api.delete(`/api/v1/image-manipulation/frames/${selectedId}/pending`);
    toast.success('Pending image discarded');
    await loadDetail(selectedId);
  };

  const handleRunBitMorph = async () => {
    if (!bmRefUrl || !bmTgtUrl) return toast.error('Provide both Reference and Target images', { id: 'bitmorph-missing' });
    setBmRunning(true);
    try {
      const res = await api.post('/api/v1/image-manipulation/bitmorph/simulate', {
        referenceBase64: bmRefUrl,
        targetBase64: bmTgtUrl,
        mode: bmMode,
        keepBits: bmKeepBits,
        blendWeight: bmBlend,
        iters: bmIters,
        maxSide: bmMaxSide,
        autoMask: bmAutoMask,
      });
      setBmResult(res.data?.data);
      toast.success(`BitMorph complete (PSNR ${res.data?.data?.metrics?.psnrAfterDb} dB)`, { id: 'bitmorph-done' });
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'BitMorph transform failed', { id: 'bitmorph-err' });
    } finally {
      setBmRunning(false);
    }
  };

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadDataUrlAsFormat = async (
    pngDataUrl: string,
    format: 'png' | 'jpeg' | 'webp',
    baseName: string
  ) => {
    try {
      const blob = await convertPngBlobToFormat(pngDataUrl, format);
      const ext = format === 'jpeg' ? 'jpg' : format;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err?.message || `Failed to export ${format.toUpperCase()}`);
    }
  };

  const handleCreateFrameFromBitMorph = async () => {
    if (!bmResult?.morphedBase64) return toast.error('Run BitMorph transform first', { id: 'bitmorph-no-out' });
    setBmCreatingFrame(true);
    try {
      const res = await api.post('/api/v1/image-manipulation/frames', {
        name: `BitMorph (${bmMode})`,
        imageBase64: bmResult.morphedBase64,
        accessMode: 'token',
        viewerOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      const created = res.data?.data?.frame;
      await loadFrames();
      if (created?.id) {
        setSelectedId(created.id);
        router.replace(`/image-manipulation/studio?id=${created.id}`);
        toast.success(`Created living frame ${created.frameCode} from BitMorph output!`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not create frame from BitMorph output');
    } finally {
      setBmCreatingFrame(false);
    }
  };

  const handleStageBitMorphOutput = async () => {
    if (!selectedId || !bmResult?.morphedBase64) return toast.error('Select a frame and run BitMorph first');
    setStaging(true);
    try {
      await api.post(`/api/v1/image-manipulation/frames/${selectedId}/stage-upload`, {
        imageBase64: bmResult.morphedBase64,
      });
      toast.success('BitMorph output staged as pending!');
      setTab('recipe');
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not stage BitMorph result');
    } finally {
      setStaging(false);
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      const countries = tokCountries
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter((c) => c.length === 2);
      const res = await api.post(`/api/v1/image-manipulation/frames/${selectedId}/tokens`, {
        label: tokLabel,
        allowedCountries: countries,
        expiresInHours: tokHours ? Number(tokHours) : undefined,
      });
      const d = res.data?.data;
      setIssuedToken({
        rawToken: d.rawToken,
        watermarkTag: d.tokenRecord.watermarkTag,
        label: d.tokenRecord.label,
      });
      toast.success(`Issued recipient token (${d.tokenRecord.watermarkTag})`);
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create token');
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    if (!selectedId) return;
    try {
      const res = await api.post(`/api/v1/image-manipulation/frames/${selectedId}/tokens/${tokenId}/revoke`);
      toast.success(`Token revoked (closed ${res.data?.data?.closedViewers || 0} live socket(s))`);
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to revoke token');
    }
  };

  const handleDecodeWatermarkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    setDecoding(true);
    try {
      const pngUrl = await fileToPngDataUrl(file, 4096, true);
      const res = await api.post(`/api/v1/image-manipulation/frames/${selectedId}/decode-watermark`, {
        imageBase64: pngUrl,
      });
      setDecodeResult(res.data?.data);
      toast.success(res.data?.data?.found ? 'Forensic LSB watermark extracted!' : 'No valid MFWM watermark found');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Watermark decode failed');
    } finally {
      setDecoding(false);
    }
  };

  const frame = detail?.frame;

  const viewerHref = frame?.frameCode
    ? detail?.viewerToken
      ? `/viewer?frame=${encodeURIComponent(frame.frameCode)}&token=${encodeURIComponent(detail.viewerToken)}`
      : `/viewer?frame=${encodeURIComponent(frame.frameCode)}`
    : '/viewer';

  const handleOpenViewer = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!frame?.id || !frame?.frameCode) return;
    if (detail?.viewerToken || frame.accessMode === 'public') {
      return; // direct <a href={viewerHref} target="_blank"> opens automatically
    }
    e.preventDefault();
    try {
      const res = await api.post(`/api/v1/image-manipulation/frames/${frame.id}/viewer-session`);
      const tok = res.data?.data?.token;
      const url = tok
        ? `/viewer?frame=${encodeURIComponent(frame.frameCode)}&token=${encodeURIComponent(tok)}`
        : `/viewer?frame=${encodeURIComponent(frame.frameCode)}`;
      await loadDetail(frame.id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not open live viewer');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link
            href="/image-manipulation"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 mb-2 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Image Lab
          </Link>
          <div className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400 font-bold mb-1">
            <Layers className="w-4 h-4" />
            <span>180 Image Studio</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">
            {frame ? `${frame.name} (${frame.frameCode})` : 'Image & BitMorph Studio'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            size="sm"
            searchable={frames.length > 5}
            className="w-64"
            placeholder="No Frames Yet"
            value={selectedId}
            onChange={(e: any) => {
              const next = String(e?.target?.value ?? e ?? '');
              setSelectedId(next);
              router.replace(next ? `/image-manipulation/studio?id=${next}` : '/image-manipulation/studio');
            }}
            options={frames.map((f) => ({
              value: f.id,
              label: `${f.frameCode} — ${f.name} (v${f.currentVersion})`,
            }))}
          />

          <a
            href={viewerHref}
            target={frame ? '_blank' : undefined}
            rel={frame ? 'noopener noreferrer' : undefined}
            onClick={handleOpenViewer}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            Viewer
          </a>
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-white/10 pb-3">
        {[
          { id: 'recipe', label: 'Remote Recipe & Redact', icon: Sliders },
          { id: 'bitmorph', label: 'BitMorph Pixel & Bit-Plane Lab', icon: Cpu },
          { id: 'tokens', label: 'Tokens, Edge & Forensic Decoder', icon: KeyRound },
          { id: 'versions', label: 'Versions, Audit & Kill Switch', icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as StudioTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10 hover:border-violet-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Empty frames callout for frame-dependent tabs */}
      {framesLoaded && frames.length === 0 && tab !== 'bitmorph' && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-200">
            <span className="font-bold text-white">No living frames created yet.</span> Create a frame in Frames Hub first to stage recipes, mint recipient tokens, or manage kill switches (BitMorph Lab works standalone without a frame).
          </div>
          <Link
            href="/image-manipulation"
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Frame in Hub
          </Link>
        </div>
      )}

      {/* TAB 1: Remote Recipe & Redact */}
      {tab === 'recipe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Non-Destructive Transform Recipe
              </h2>
              <label className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-violet-500" />
                Stage Raw Upload
                <input type="file" accept="image/*" onChange={handleStageUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500">Brightness ({brightness})</label>
                <input type="range" min={-80} max={80} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500">Contrast ({contrast})</label>
                <input type="range" min={-80} max={80} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full" />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500">Saturation ({saturation})</label>
                <input type="range" min={-100} max={100} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full" />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                <span>Grayscale</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
                <span>Invert Colors</span>
              </label>
            </div>

            {/* Region Redaction */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-900 dark:text-white">
                  Privacy Redaction Regions (% coordinates)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRedactRegions((prev) => [
                      ...prev,
                      { x: 25, y: 25, w: 50, h: 30, mode: 'pixelate', intensity: 14 },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Region
                </button>
              </div>
              {redactRegions.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  No redaction boxes added. Click &ldquo;Add Region&rdquo; to remotely blur, pixelate, or blackout sensitive areas post-share.
                </p>
              ) : (
                <div className="space-y-2">
                  {redactRegions.map((reg, idx) => (
                    <div key={idx} className="grid grid-cols-6 gap-1.5 items-center text-[11px]">
                      <input type="number" value={reg.x} min={0} max={95} onChange={(e) => { const n = [...redactRegions]; n[idx].x = Number(e.target.value); setRedactRegions(n); }} className="px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" placeholder="X%" />
                      <input type="number" value={reg.y} min={0} max={95} onChange={(e) => { const n = [...redactRegions]; n[idx].y = Number(e.target.value); setRedactRegions(n); }} className="px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" placeholder="Y%" />
                      <input type="number" value={reg.w} min={5} max={100} onChange={(e) => { const n = [...redactRegions]; n[idx].w = Number(e.target.value); setRedactRegions(n); }} className="px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" placeholder="W%" />
                      <input type="number" value={reg.h} min={5} max={100} onChange={(e) => { const n = [...redactRegions]; n[idx].h = Number(e.target.value); setRedactRegions(n); }} className="px-2 py-1 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700" placeholder="H%" />
                      <CustomSelect
                        size="sm"
                        searchable={false}
                        value={reg.mode}
                        onChange={(e: any) => {
                          const n = [...redactRegions];
                          n[idx].mode = (e?.target?.value ?? e ?? 'pixelate') as any;
                          setRedactRegions(n);
                        }}
                        options={[
                          { value: 'pixelate', label: 'Pixelate' },
                          { value: 'blur', label: 'Blur' },
                          { value: 'solid', label: 'Blackout' },
                        ]}
                      />
                      <button type="button" onClick={() => setRedactRegions((p) => p.filter((_, i) => i !== idx))} className="p-1 text-rose-500 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Watermarks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-500">Visible Overlay Badge</label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="e.g. CONFIDENTIAL"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-500">Badge Position</label>
                <div className="mt-1">
                  <CustomSelect
                    size="sm"
                    searchable={false}
                    value={watermarkPos}
                    onChange={(e: any) => setWatermarkPos((e?.target?.value ?? e ?? 'bottom-right') as any)}
                    options={[
                      { value: 'bottom-right', label: 'Bottom Right' },
                      { value: 'bottom-left', label: 'Bottom Left' },
                      { value: 'top-right', label: 'Top Right' },
                      { value: 'top-left', label: 'Top Left' },
                      { value: 'center', label: 'Center' },
                    ]}
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                <input type="checkbox" checked={forensicEnabled} onChange={(e) => setForensicEnabled(e.target.checked)} />
                <Fingerprint className="w-4 h-4" />
                Embed Invisible Forensic LSB Watermark
              </label>
              {forensicEnabled && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={forensicPayload}
                    onChange={(e) => setForensicPayload(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-mono"
                    placeholder="e.g. frame:MF-000001|recipient:client-a"
                  />
                  <CustomSelect
                    size="sm"
                    searchable={false}
                    value={String(forensicBitDepth)}
                    onChange={(e: any) => setForensicBitDepth(Number(e?.target?.value ?? e ?? 1) as 1 | 2)}
                    options={[
                      { value: '1', label: '1-bit LSB' },
                      { value: '2', label: '2-bit LSB' },
                    ]}
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={staging || !selectedId}
              onClick={handleStageRecipe}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white text-xs font-bold transition cursor-pointer"
            >
              {staging ? 'Rendering Recipe...' : 'Render & Stage Pending Replacement'}
            </button>
          </div>

          {/* Pending Preview & Approval Panel */}
          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Staged Approval &amp; Live Push
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Pending changes are isolated from recipients until you approve—then pushed instantaneously via WebSocket &amp; SSE.
                </p>
              </div>
              {frame && (
                <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800">
                  Live: v{frame.currentVersion} • {frame.activeViewers} viewer(s)
                </span>
              )}
            </div>

            {loading ? (
              <div className="h-56 rounded-xl bg-zinc-200/50 dark:bg-zinc-800/40 animate-pulse" />
            ) : pendingBlobUrl ? (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden border border-amber-500/40 bg-zinc-950 p-2">
                  <div className="text-[10px] font-mono text-amber-400 mb-1">
                    PENDING PREVIEW • sha256: {frame?.pendingSha256?.slice(0, 18)}…
                  </div>
                  <img src={pendingBlobUrl} alt="Pending preview" className="max-h-64 mx-auto rounded-lg object-contain" />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={approving}
                    onClick={handleApprove}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {approving ? 'Broadcasting...' : 'Approve & Push Live'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardPending}
                    className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-rose-500/20 text-rose-500 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Discard
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-56 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Sparkles className="w-6 h-6 text-violet-500" />
                <div className="text-xs font-bold text-zinc-900 dark:text-white">No Pending Update Staged</div>
                <p className="text-[11px] text-zinc-500 max-w-xs">
                  Configure a privacy/manipulation recipe on the left or upload a replacement PNG to preview before pushing live.
                </p>
                {livePreviewUrl && (
                  <img src={livePreviewUrl} alt="Current live" className="max-h-28 rounded border border-zinc-700 mt-2" />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BitMorph Pixel & Bit-Plane Lab */}
      {tab === 'bitmorph' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Panel: Single-Row Image Upload Boxes + Settings */}
          <div className="lg:col-span-5 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                BitMorph Controls
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Click either box to upload an image, then configure options below.
              </p>
            </div>

            {/* Both Upload Boxes in a Single Row (Entire Box Clickable + Drag/Drop) */}
            <div className="grid grid-cols-2 gap-3">
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) setBmRefUrl(await fileToPngDataUrl(f, 480));
                }}
                className="group p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-500 transition cursor-pointer flex flex-col gap-2"
              >
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBmRefUrl(await fileToPngDataUrl(f, 480));
                  }}
                />
                <div className="flex items-center justify-between text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                  <span className="truncate">Reference Layout</span>
                  <Upload className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                </div>
                {bmRefUrl ? (
                  <div className="relative h-28 w-full rounded-lg overflow-hidden bg-zinc-900/5 dark:bg-black/40 flex items-center justify-center">
                    <img src={bmRefUrl} alt="Reference" className="max-h-28 w-full object-contain rounded" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] opacity-0 group-hover:opacity-100 transition">
                      Replace
                    </span>
                  </div>
                ) : (
                  <div className="h-28 rounded-lg flex flex-col items-center justify-center text-center px-2 text-[11px] text-zinc-500">
                    <Upload className="w-4 h-4 text-zinc-400 mb-1 group-hover:text-violet-500 transition" />
                    <span>Click to upload</span>
                  </div>
                )}
              </label>

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) setBmTgtUrl(await fileToPngDataUrl(f, 480));
                }}
                className="group p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-500 transition cursor-pointer flex flex-col gap-2"
              >
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBmTgtUrl(await fileToPngDataUrl(f, 480));
                  }}
                />
                <div className="flex items-center justify-between text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                  <span className="truncate">Target Source</span>
                  <Upload className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                </div>
                {bmTgtUrl ? (
                  <div className="relative h-28 w-full rounded-lg overflow-hidden bg-zinc-900/5 dark:bg-black/40 flex items-center justify-center">
                    <img src={bmTgtUrl} alt="Target" className="max-h-28 w-full object-contain rounded" />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] opacity-0 group-hover:opacity-100 transition">
                      Replace
                    </span>
                  </div>
                ) : (
                  <div className="h-28 rounded-lg flex flex-col items-center justify-center text-center px-2 text-[11px] text-zinc-500">
                    <Upload className="w-4 h-4 text-zinc-400 mb-1 group-hover:text-violet-500 transition" />
                    <span>Click to upload</span>
                  </div>
                )}
              </label>
            </div>

            {/* Settings Below Upload Boxes */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500">Mode</label>
                  <div className="mt-1">
                    <CustomSelect
                      size="sm"
                      searchable={false}
                      value={bmMode}
                      onChange={(e: any) => setBmMode((e?.target?.value ?? e ?? 'permute') as any)}
                      options={[
                        { value: 'permute', label: 'permute (1-to-1 pixels)' },
                        { value: 'bitplane', label: 'bitplane (MSB/LSB)' },
                        { value: 'both', label: 'both (permute + bitplane)' },
                      ]}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500">Canvas Size</label>
                  <div className="mt-1">
                    <CustomSelect
                      size="sm"
                      searchable={false}
                      value={String(bmMaxSide)}
                      onChange={(e: any) => setBmMaxSide(Number(e?.target?.value ?? e ?? 320))}
                      options={[
                        { value: '240', label: '240px (Fast)' },
                        { value: '320', label: '320px (Balanced)' },
                        { value: '480', label: '480px (HD)' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500">Keep Bits K ({bmKeepBits})</label>
                  <input type="range" min={0} max={8} value={bmKeepBits} onChange={(e) => setBmKeepBits(Number(e.target.value))} className="w-full" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500">Blend ({bmBlend})</label>
                  <input type="range" min={0} max={1} step={0.05} value={bmBlend} onChange={(e) => setBmBlend(Number(e.target.value))} className="w-full" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-zinc-500">Swap Rounds ({bmIters})</label>
                  <input type="range" min={0} max={400} step={25} value={bmIters} onChange={(e) => setBmIters(Number(e.target.value))} className="w-full" />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={bmAutoMask} onChange={(e) => setBmAutoMask(e.target.checked)} />
                Auto-Mask Subject
              </label>

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                <code>permute</code> rearranges Target&apos;s exact pixels into Reference; <code>bitplane</code> / <code>both</code> lock top <code>K</code> MSBs to Reference.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={bmRunning || !bmRefUrl || !bmTgtUrl}
                onClick={handleRunBitMorph}
                className="w-full px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                {bmRunning ? 'Morphing Pixels...' : 'Run BitMorph Transform'}
              </button>
              {bmResult?.morphedBase64 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={bmCreatingFrame}
                    onClick={handleCreateFrameFromBitMorph}
                    className="flex-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {bmCreatingFrame ? 'Creating...' : 'Create Frame'}
                  </button>
                  {selectedId && (
                    <button
                      type="button"
                      onClick={handleStageBitMorphOutput}
                      className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Stage to Frame
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Broader Area: Output Preview, Telemetry & Exports */}
          <div className="lg:col-span-7 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            {bmRunning ? (
              <div className="min-h-[420px] rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <Cpu className="w-8 h-8 text-violet-500 animate-pulse" />
                <div className="text-sm font-bold text-slate-950 dark:text-white">Morphing Pixels…</div>
                <p className="text-xs text-zinc-500">Computing pixel layout and generating output preview.</p>
              </div>
            ) : !bmResult ? (
              <div className="min-h-[420px] rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex flex-col items-center justify-center text-center p-6 space-y-2">
                <Sparkles className="w-7 h-7 text-violet-500" />
                <div className="text-sm font-bold text-slate-950 dark:text-white">BitMorph Output Area</div>
                <p className="text-xs text-zinc-500 max-w-sm">
                  Upload a Reference Layout and Target Source on the left, then click Run BitMorph Transform to inspect the generated output and metrics here.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-950 dark:text-white">
                    Generated Output ({bmResult.metrics.width} × {bmResult.metrics.height} px • {bmResult.metrics.mode})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(bmResult.morphedBase64, `bitmorph-${bmResult.metrics.mode}.png`)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-violet-500" />
                      PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDataUrlAsFormat(bmResult.morphedBase64, 'jpeg', `bitmorph-${bmResult.metrics.mode}`)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-500" />
                      JPEG
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDataUrlAsFormat(bmResult.morphedBase64, 'webp', `bitmorph-${bmResult.metrics.mode}`)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-500" />
                      WebP
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(bmResult.sideBySideBase64, `bitmorph-comparison-${bmResult.metrics.mode}.png`)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-500" />
                      Side-by-Side
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 uppercase">PSNR</div>
                    <div className="text-xs font-mono font-bold text-emerald-500">
                      {bmResult.metrics.psnrBeforeDb} → {bmResult.metrics.psnrAfterDb} dB
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 uppercase">MSE</div>
                    <div className="text-xs font-mono font-bold text-zinc-900 dark:text-white">
                      {bmResult.metrics.mseBefore} → {bmResult.metrics.mseAfter}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 uppercase">Bits Changed</div>
                    <div className="text-xs font-mono font-bold text-violet-500">
                      {bmResult.metrics.bitsChangedPct}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 uppercase">1-to-1 Reuse</div>
                    <div className="text-xs font-mono font-bold text-emerald-500">
                      {String(bmResult.metrics.eachTargetPixelUsedAtMostOnce)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                    <div className="text-[10px] text-zinc-500 uppercase">Time</div>
                    <div className="text-xs font-mono font-bold text-zinc-900 dark:text-white">
                      {bmResult.metrics.durationMs} ms
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  <div className="md:col-span-5 p-2 rounded-xl bg-zinc-950 border border-violet-500/40">
                    <div className="text-[10px] font-mono text-violet-400 mb-1">Morphed Output</div>
                    <img src={bmResult.morphedBase64} alt="Morphed output" className="w-full max-h-64 object-contain rounded mx-auto" />
                  </div>
                  <div className="md:col-span-7 space-y-3">
                    <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                      <div className="text-[10px] font-mono text-zinc-400 mb-1">Side-by-Side (Target | Output | Reference)</div>
                      <img src={bmResult.sideBySideBase64} alt="Side by side" className="w-full rounded" />
                    </div>
                    {bmResult.maskBase64 && (
                      <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                        <div className="text-[10px] font-mono text-zinc-400 mb-1">Auto-Segmented Subject Mask</div>
                        <img src={bmResult.maskBase64} alt="Mask" className="w-full max-h-36 object-contain rounded mx-auto" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] font-mono text-left">
                    <thead>
                      <tr className="text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                        <th className="py-1.5 pr-3">Coord</th>
                        <th className="py-1.5 pr-3">Region</th>
                        <th className="py-1.5 pr-3">Target</th>
                        <th className="py-1.5 pr-3">Output</th>
                        <th className="py-1.5 pr-3">Reference</th>
                        <th className="py-1.5 pr-3">Err Before → After</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(bmResult.samples || []).slice(0, 8).map((s: any, i: number) => (
                        <tr key={i} className="border-b border-zinc-100 dark:border-zinc-800/60">
                          <td className="py-1 pr-3">({s.x},{s.y})</td>
                          <td className="py-1 pr-3">{s.region}</td>
                          <td className="py-1 pr-3">{s.targetHex}</td>
                          <td className="py-1 pr-3 text-violet-500">{s.outputHex}</td>
                          <td className="py-1 pr-3">{s.referenceHex}</td>
                          <td className="py-1 pr-3">{s.absErrorBefore} → {s.absErrorAfter}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Scoped Tokens, Edge Delivery & Forensic Watermark Decoder */}
      {tab === 'tokens' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Multi-Recipient Scoped Viewer Tokens
            </h2>
            <form onSubmit={handleCreateToken} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={tokLabel}
                onChange={(e) => setTokLabel(e.target.value)}
                placeholder="Label (e.g. Kiosk 1)"
                className="px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs"
              />
              <input
                type="text"
                value={tokCountries}
                onChange={(e) => setTokCountries(e.target.value)}
                placeholder="Geo (e.g. US,IN)"
                className="px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-mono"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={tokHours}
                  onChange={(e) => setTokHours(e.target.value)}
                  placeholder="TTL hrs"
                  className="w-20 px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-mono"
                />
                <button type="submit" className="flex-1 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer">
                  Issue Token
                </button>
              </div>
            </form>

            {issuedToken && frame && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2 text-xs">
                <div className="font-bold text-emerald-700 dark:text-emerald-300">
                  New Token Issued for &ldquo;{issuedToken.label}&rdquo; • Forensic Tag: <code className="font-mono">{issuedToken.watermarkTag}</code>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/viewer?frame=${frame.frameCode}&token=${issuedToken.rawToken}`}
                    className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `${typeof window !== 'undefined' ? window.location.origin : ''}/viewer?frame=${frame.frameCode}&token=${issuedToken.rawToken}`,
                        'viewerUrl'
                      )
                    }
                    className="px-3 py-1.5 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === 'viewerUrl' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={`${getImageApiBase()}/i/${frame.frameCode}.png?token=${issuedToken.rawToken}&wm=1`}
                    className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyText(`${getImageApiBase()}/i/${frame.frameCode}.png?token=${issuedToken.rawToken}&wm=1`, 'edgeUrl')
                    }
                    className="px-3 py-1.5 rounded bg-violet-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === 'edgeUrl' ? <Check className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={`${getImageApiBase()}/api/public/frames/${frame.frameCode}/share?token=${issuedToken.rawToken}`}
                    className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `${getImageApiBase()}/api/public/frames/${frame.frameCode}/share?token=${issuedToken.rawToken}`,
                        'shareUrl'
                      )
                    }
                    title="Copy WhatsApp / Social Share Card Link"
                    className="px-3 py-1.5 rounded bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === 'shareUrl' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {(detail?.tokens || []).map((t: any) => (
                <div key={t.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                      <span>{t.label}</span>
                      <code className="text-[10px] font-mono text-violet-500">{t.watermarkTag}</code>
                      {t.isRevoked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500">revoked</span>}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      …{t.tokenPreview} • views: {t.viewCount} • geo: {t.allowedCountries?.length ? t.allowedCountries.join(',') : 'ALL'}
                    </div>
                  </div>
                  {!t.isRevoked && (
                    <button
                      type="button"
                      onClick={() => handleRevokeToken(t.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[11px] font-semibold cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Forensic LSB Watermark Decoder */}
          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <div className="flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Forensic LSB Watermark Leak Tracer
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              Upload any PNG served through <code className="font-mono">/i/:frameCode?wm=1</code> (or staged with LSB watermarking) to extract the invisible CRC32-verified recipient payload and identify who leaked it.
            </p>

            <div className="flex flex-wrap gap-2">
              <label className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {decoding ? 'Scanning LSB Planes...' : 'Upload PNG to Trace'}
                <input type="file" accept="image/png" onChange={handleDecodeWatermarkFile} className="hidden" />
              </label>
            </div>

            {decodeResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  decodeResult.found
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-500/10 border-amber-500/25 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="font-bold">
                  {decodeResult.found ? 'Forensic Payload Verified (CRC32 OK)' : 'No Forensic Watermark Detected'}
                </div>
                {decodeResult.found && (
                  <>
                    <div className="font-mono text-[11px] break-all">Payload: {decodeResult.payload}</div>
                    <div className="font-mono text-[11px]">Bit Depth: {decodeResult.bitDepth}-bit LSB</div>
                    {decodeResult.matchedToken && (
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-zinc-900/80 border border-emerald-500/20">
                        Matched Recipient: <strong>{decodeResult.matchedToken.label}</strong> ({decodeResult.matchedToken.watermarkTag})
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Versions, Audit Logs & Kill Switch */}
      {tab === 'versions' && frame && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                Immutable Version History
              </h2>
              <button
                type="button"
                onClick={async () => {
                  if (frame.status === 'active') {
                    await api.post(`/api/v1/image-manipulation/frames/${frame.id}/revoke`);
                    toast.success('Frame revoked globally (4403)');
                  } else {
                    await api.post(`/api/v1/image-manipulation/frames/${frame.id}/restore`);
                    toast.success('Frame restored');
                  }
                  loadDetail(frame.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  frame.status === 'active'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {frame.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                {frame.status === 'active' ? 'Kill Switch (Revoke All)' : 'Restore Frame'}
              </button>
            </div>

            <div className="space-y-2">
              {(detail?.versions || []).map((v: any) => (
                <div key={v.id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                      <span className="font-mono">v{v.version}</span>
                      {v.version === frame.currentVersion && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-semibold">LIVE</span>
                      )}
                      {v.psnrDb && <span className="text-[10px] font-mono text-violet-500">PSNR {v.psnrDb} dB</span>}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {v.width}×{v.height} • {(v.byteSize / 1024).toFixed(1)} KB • sha256:{v.sha256.slice(0, 14)}…
                    </div>
                  </div>
                  {v.version !== frame.currentVersion && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.post(`/api/v1/image-manipulation/frames/${frame.id}/rollback/${v.version}`);
                        toast.success(`Rolled back from v${v.version} as new live version!`);
                        loadDetail(frame.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-xs font-semibold cursor-pointer"
                    >
                      Rollback
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 space-y-3">
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Forensic Audit Telemetry
            </h2>
            <div className="max-h-96 overflow-y-auto space-y-1.5">
              {(detail?.auditLogs || []).map((a: any) => (
                <div key={a.id} className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800 text-[11px] font-mono flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-violet-500">{a.eventType}</span>
                    {a.versionServed ? ` • v${a.versionServed}` : ''}
                    {a.watermarkTag ? ` • ${a.watermarkTag}` : ''}
                    {a.country ? ` • ${a.country}` : ''}
                  </div>
                  <span className="text-zinc-500">{new Date(a.createdAt).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImageManipulationStudioPage() {
  if (CREATIVE_CLOAKING_COMING_SOON || CLOAKED_FRAMES_COMING_SOON) {
    return <WebsiteBuilderComingSoon title="Cloaked Frames" icon="layers" />;
  }
  return (
    <Suspense fallback={<div className="p-8 text-xs text-zinc-500">Loading Image Studio...</div>}>
      <StudioInner />
    </Suspense>
  );
}
