'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Layers,
  Plus,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Trash2,
  Ban,
  RotateCcw,
  Sliders,
  FileCode2,
  Radio,
  Cpu,
  Lock,
  Eye,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import {
  fetchAuthedRaw,
  fileToPngDataUrl,
  generateSyntheticSamplePng,
  getImageApiBase,
} from '@/lib/image-manipulation';

interface FrameItem {
  id: string;
  frameCode: string;
  name: string;
  description?: string | null;
  status: string;
  currentVersion: number;
  accessMode: string;
  hasPending: boolean;
  activeViewers: number;
  latestVersionMeta?: {
    version: number;
    width: number;
    height: number;
    sha256: string;
    byteSize: number;
  } | null;
  counts?: {
    versions: number;
    tokens: number;
    auditLogs: number;
  };
  createdAt: string;
}

export default function ImageManipulationHubPage() {
  const router = useRouter();
  const [frames, setFrames] = useState<FrameItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [accessMode, setAccessMode] = useState<'token' | 'public' | 'geo_fenced'>('token');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');

  const fetchFrames = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/v1/image-manipulation/frames');
      setFrames(res.data?.data || []);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to load image frames', { id: 'hub-frames-error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFrames();
  }, []);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const pngUrl = await fileToPngDataUrl(file);
      setPreviewDataUrl(pngUrl);
      if (!newName) {
        setNewName(file.name.replace(/\.[^.]+$/, ''));
      }
      toast.success('Image normalized to PNG cleanly');
    } catch (err: any) {
      toast.error(err.message || 'Could not decode image');
    }
  };

  const handleCreateSample = (kind: 'bear' | 'badge' | 'panda') => {
    const dataUrl = generateSyntheticSamplePng(kind, 320, 240);
    setPreviewDataUrl(dataUrl);
    if (!newName) {
      setNewName(kind === 'bear' ? 'Bear Living Frame' : kind === 'panda' ? 'Panda Frame' : '180 Dynamic Badge');
    }
    toast.success(`Loaded synthetic ${kind} PNG sample`);
  };

  const handleCreateFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      toast.error('Please upload an image or pick a synthetic sample first');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post('/api/v1/image-manipulation/frames', {
        name: newName.trim() || 'Remote Frame',
        imageBase64: previewDataUrl,
        accessMode,
        viewerOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
      });
      const created = res.data?.data;
      toast.success(`Created ${created?.frame?.frameCode || 'frame'}!`);
      setNewName('');
      setPreviewDataUrl('');
      await fetchFrames();
      if (created?.frame?.id) {
        router.push(`/image-manipulation/studio?id=${encodeURIComponent(created.frame.id)}`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create frame');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadSvg = async (frame: FrameItem) => {
    try {
      const res = await fetchAuthedRaw(`/api/v1/image-manipulation/frames/${frame.id}/svg`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${frame.frameCode}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${frame.frameCode}.svg`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to download SVG');
    }
  };

  const handleToggleRevoke = async (frame: FrameItem) => {
    try {
      if (frame.status === 'active') {
        await api.post(`/api/v1/image-manipulation/frames/${frame.id}/revoke`);
        toast.success(`Revoked ${frame.frameCode} and disconnected live viewers`);
      } else {
        await api.post(`/api/v1/image-manipulation/frames/${frame.id}/restore`);
        toast.success(`Restored ${frame.frameCode}`);
      }
      fetchFrames();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update frame status');
    }
  };

  const handleDelete = async (frame: FrameItem) => {
    try {
      await api.delete(`/api/v1/image-manipulation/frames/${frame.id}`);
      toast.success(`Deleted ${frame.frameCode}`);
      fetchFrames();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Multi-Page Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20 text-[11px] font-bold uppercase tracking-wider mb-2">
            <Layers className="w-3.5 h-3.5" />
            180 Image Manipulation • MirrorFrame + BitMorph
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            Remote Dynamic Image Control
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Persistent passive SVG frames, non-destructive remote recipes, BitMorph pixel/bit-plane transforms, forensic LSB watermarking, and edge delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/image-manipulation"
            className="px-3.5 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold shadow-sm"
          >
            Frames Hub
          </Link>
          <Link
            href="/image-manipulation/studio"
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:border-violet-400 transition"
          >
            Studio &amp; BitMorph Lab
          </Link>
          <Link
            href="/image-manipulation/plan"
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:border-violet-400 transition"
          >
            Architecture &amp; Live Sim
          </Link>
          <Link
            href="/viewer"
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Eye className="w-3.5 h-3.5" />
            Zero-Trust Viewer
          </Link>
        </div>
      </div>

      {/* 4 Core Technology Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-950 dark:text-white">
            <Lock className="w-4 h-4 text-violet-500" />
            Post-Share Privacy &amp; LSB
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
            Remotely blur/pixelate regions, revoke scoped recipient tokens, and embed invisible LSB forensic watermarks to trace leaks.
          </p>
        </div>
        <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-950 dark:text-white">
            <Sliders className="w-4 h-4 text-emerald-500" />
            Non-Destructive Recipes
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
            Stage lightweight JSON transform recipes (crop, color, redactions, watermarks), preview pending PNG, and approve immutably.
          </p>
        </div>
        <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-950 dark:text-white">
            <Cpu className="w-4 h-4 text-blue-500" />
            BitMorph Pixel Engine
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
            Run 1-to-1 brightness permutation, bit-plane merging, and foreground masking with live PSNR (dB) and MSE telemetry.
          </p>
        </div>
        <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-900/70 backdrop-blur-md space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-950 dark:text-white">
            <Radio className="w-4 h-4 text-amber-500" />
            Live WS Push &amp; Edge CDN
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
            Real-time WebSocket + SSE updates with SHA-256 verification, IndexedDB offline cache, and crawler-safe `/i/:frameCode` delivery.
          </p>
        </div>
      </div>

      {/* Create Frame Form */}
      <form
        onSubmit={handleCreateFrame}
        className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 backdrop-blur-xl shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-950 dark:text-white">
              Create Persistent MIRRORFRAME &amp; Generate Passive SVG
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Your image is decoded, stripped of hidden metadata, hashed with SHA-256, and packaged inside a script-free SVG identity file.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleCreateSample('bear')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
            >
              Sample: Bear
            </button>
            <button
              type="button"
              onClick={() => handleCreateSample('panda')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
            >
              Sample: Panda
            </button>
            <button
              type="button"
              onClick={() => handleCreateSample('badge')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 transition cursor-pointer"
            >
              Sample: 180 Badge
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Frame Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Summer Promo Banner"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Access Mode
            </label>
            <select
              value={accessMode}
              onChange={(e) => setAccessMode(e.target.value as any)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="token">Scoped Token (Zero-Trust)</option>
              <option value="geo_fenced">Geo-Fenced Token</option>
              <option value="public">Public Edge Delivery</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Initial Image (PNG/JPG/WebP)
            </label>
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-500 bg-zinc-50/60 dark:bg-zinc-800/50 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer transition">
              <Upload className="w-3.5 h-3.5 text-violet-500" />
              <span>{previewDataUrl ? 'Change Image' : 'Choose Image'}</span>
              <input type="file" accept="image/*" onChange={handleFilePick} className="hidden" />
            </label>
          </div>

          <div className="md:col-span-2 flex items-end justify-end pt-4 md:pt-0">
            <button
              type="submit"
              disabled={creating || !previewDataUrl}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white text-xs font-bold transition shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {creating ? 'Creating...' : 'Create Frame'}
            </button>
          </div>
        </div>

        {previewDataUrl && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-white/10">
            <img src={previewDataUrl} alt="Preview" className="w-16 h-12 object-cover rounded-lg border border-zinc-200 dark:border-zinc-800" />
            <div className="text-xs">
              <div className="font-semibold text-zinc-900 dark:text-white">Normalized PNG Ready</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Ready to mint <code className="font-mono">v1</code> and generate a passive <code className="font-mono">MF-xxxxxx.svg</code>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Frames Directory */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-950 dark:text-white">
            Your Living Image Frames ({frames.length})
          </h2>
          <span className="text-[11px] text-zinc-500 font-mono">
            Edge Base: {getImageApiBase()}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/50 animate-pulse" />
            ))}
          </div>
        ) : frames.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 text-center space-y-2">
            <Sparkles className="w-7 h-7 text-violet-500 mx-auto" />
            <div className="text-sm font-bold text-slate-950 dark:text-white">No Image Frames Yet</div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
              Click a sample above or upload any image to create your first persistent MirrorFrame SVG, then test live updates, BitMorph, and forensic watermarking.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {frames.map((frame) => (
              <div
                key={frame.id}
                className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 backdrop-blur-md space-y-3 shadow-xs hover:border-violet-400/60 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-violet-600 dark:text-violet-400">
                        {frame.frameCode}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          frame.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {frame.status}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        v{frame.currentVersion}
                      </span>
                      {frame.hasPending && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold">
                          pending
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white mt-1 truncate">
                      {frame.name}
                    </h3>
                  </div>

                  <div className="text-right text-[10px] font-mono text-zinc-500">
                    <div>{frame.activeViewers} live</div>
                    <div>{frame.counts?.tokens || 1} tokens</div>
                  </div>
                </div>

                {frame.latestVersionMeta && (
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 px-2.5 py-1.5 rounded-lg border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between">
                    <span>
                      {frame.latestVersionMeta.width}×{frame.latestVersionMeta.height}
                    </span>
                    <span className="truncate max-w-[140px]" title={frame.latestVersionMeta.sha256}>
                      sha256:{frame.latestVersionMeta.sha256.slice(0, 12)}…
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Link
                    href={`/image-manipulation/studio?id=${encodeURIComponent(frame.id)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Open Studio
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDownloadSvg(frame)}
                    title="Download passive SVG"
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleRevoke(frame)}
                    title={frame.status === 'active' ? 'Revoke Frame' : 'Restore Frame'}
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-500/20 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {frame.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(frame)}
                    title="Delete Frame"
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-rose-500/20 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
