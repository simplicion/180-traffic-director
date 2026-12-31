'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Sparkles,
  Trash2,
  Sliders,
  Eye,
  Upload,
  X,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import {
  convertPngBlobToFormat,
  fetchAuthedRaw,
  fileToPngDataUrl,
  getImageApiBase,
} from '@/lib/image-manipulation';
import { CREATIVE_CLOAKING_COMING_SOON, CLOAKED_FRAMES_COMING_SOON } from '@/lib/feature-flags';
import WebsiteBuilderComingSoon from '@/components/shared/WebsiteBuilderComingSoon';
import CreativeSanitizerWorkbench from '@/components/creative-sanitizer/CreativeSanitizerWorkbench';
import type { SanitizedAssetResult } from '@/lib/creative-sanitizer';
import CustomSelect from '@/components/ui/CustomSelect';
import { useSubscription } from '@/lib/useSubscription';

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
  if (CREATIVE_CLOAKING_COMING_SOON) {
    return <WebsiteBuilderComingSoon title="Creative Cloaking" icon="layers" />;
  }
  return <ImageManipulationHubContent />;
}

function ImageManipulationHubContent() {
  const router = useRouter();
  const {
    maxImageFrames,
    isUnlimited,
    isTrialExpired,
    canCreateMoreImageFrames,
    refresh: refreshSub,
  } = useSubscription();
  const [frames, setFrames] = useState<FrameItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [accessMode, setAccessMode] = useState<'token' | 'public' | 'geo_fenced'>('token');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'frames' | 'metadata'>(
    CLOAKED_FRAMES_COMING_SOON ? 'metadata' : 'frames'
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param === 'metadata' || param === 'frames') {
      setActiveTab(param);
    }
  }, []);

  const fetchFrames = async () => {
    if (CLOAKED_FRAMES_COMING_SOON) {
      setLoading(false);
      return;
    }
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

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const loadPickedFile = async (file: File) => {
    try {
      const pngUrl = await fileToPngDataUrl(file);
      setPreviewDataUrl(pngUrl);
      if (!newName) {
        setNewName(file.name.replace(/\.[^.]+$/, ''));
      }
      toast.success('Image ready');
    } catch (err: any) {
      toast.error(err.message || 'Could not decode image');
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await loadPickedFile(file);
  };

  const handleCreateFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      toast.error('Please upload an image first');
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
      setDrawerOpen(false);
      await fetchFrames();
      refreshSub();
      if (created?.frame?.id) {
        router.push(`/image-manipulation/studio?id=${encodeURIComponent(created.frame.id)}`);
      }
    } catch (err: any) {
      if (err.response?.data?.code === 'SUBSCRIPTION_REQUIRED') {
        toast.error(err.response?.data?.error || 'Upgrade your subscription to create more Creative Cloaking frames.');
        setDrawerOpen(false);
        router.push('/traffic-director/subscription');
      } else {
        toast.error(err.response?.data?.error || 'Failed to create frame');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadSvg = async (frame: FrameItem) => {
    try {
      const originParam =
        typeof window !== 'undefined' ? `?viewerOrigin=${encodeURIComponent(window.location.origin)}` : '';
      const res = await fetchAuthedRaw(`/api/v1/image-manipulation/frames/${frame.id}/svg${originParam}`);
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

  const handleDownloadFormat = async (frame: FrameItem, format: 'svg' | 'png' | 'jpeg' | 'webp') => {
    if (format === 'svg') {
      return handleDownloadSvg(frame);
    }
    try {
      const sesRes = await api.post(`/api/v1/image-manipulation/frames/${frame.id}/viewer-session`);
      const d = sesRes.data?.data;
      const tokParam = d?.token ? `token=${encodeURIComponent(d.token)}&` : '';
      const imgRes = await fetch(
        `${getImageApiBase()}/i/${encodeURIComponent(frame.frameCode)}.png?${tokParam}v=${frame.currentVersion}`,
        { cache: 'no-store' }
      );
      if (!imgRes.ok) throw new Error(`Download failed (${imgRes.status})`);
      const pngBlob = await imgRes.blob();
      const outBlob = await convertPngBlobToFormat(pngBlob, format);
      const ext = format === 'jpeg' ? 'jpg' : format;
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${frame.frameCode}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${frame.frameCode}.${ext}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.message || `Failed to export ${format.toUpperCase()}`);
    }
  };

  const handleOpenFrameViewer = async (frame: FrameItem) => {
    try {
      const res = await api.post(`/api/v1/image-manipulation/frames/${frame.id}/viewer-session`);
      const d = res.data?.data;
      const url = d?.token
        ? `/viewer?frame=${encodeURIComponent(d.frameCode)}&token=${encodeURIComponent(d.token)}`
        : `/viewer?frame=${encodeURIComponent(d?.frameCode || frame.frameCode)}`;
      router.push(url);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to open live viewer');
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

  const quotaLimit = isUnlimited ? 999999 : (maxImageFrames ?? 1);
  const canCreateFrame = !isTrialExpired && (isUnlimited || frames.length < quotaLimit) && canCreateMoreImageFrames;

  const openCreateDrawerWithGuard = () => {
    if (isTrialExpired) {
      toast.error('An active subscription is required to create new frames.');
      router.push('/traffic-director/subscription');
      return false;
    }
    if (!canCreateFrame) {
      toast.error(`Creative Cloaking quota reached (${frames.length}/${isUnlimited ? '∞' : quotaLimit}). Upgrade your plan to add more.`);
      router.push('/traffic-director/subscription');
      return false;
    }
    return true;
  };

  const handlePromoteSanitizedToFrame = async (result: SanitizedAssetResult) => {
    if (result.kind !== 'image') {
      toast.error('Only sanitized images can be saved as Cloaked Frames.');
      return;
    }
    if (!openCreateDrawerWithGuard()) return;
    try {
      const cleanFile = new File([result.blob], result.sanitizedName, { type: result.mimeType });
      const pngUrl = await fileToPngDataUrl(cleanFile);
      setPreviewDataUrl(pngUrl);
      setNewName(result.sanitizedName.replace(/\.[^.]+$/, ''));
      setDrawerOpen(true);
      toast.success('Clean creative loaded into Create Frame');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to prepare clean creative for frame');
    }
  };

  return (
    <>
      <div className="space-y-6">
      {/* Compact Single-Row Header, Tab Switcher & Quota Toolbar */}
      <div className="px-4 py-3 rounded-2xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-md border border-slate-200/80 dark:border-white/10 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
            Creative Cloaking
          </h1>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-white/10">
            <button
              type="button"
              onClick={() => setActiveTab('metadata')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'metadata'
                  ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-300 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Metadata Remover</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('frames')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'frames'
                  ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-300 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {CLOAKED_FRAMES_COMING_SOON ? 'Cloaked Frames' : `Cloaked Frames (${frames.length})`}
              </span>
              {CLOAKED_FRAMES_COMING_SOON && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-md font-mono font-bold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  SOON
                </span>
              )}
            </button>
          </div>

          {!CLOAKED_FRAMES_COMING_SOON && (
            <Link
              href="/traffic-director/subscription"
              title="Manage Plan & Quotas"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100/90 dark:bg-zinc-800/90 border border-slate-200/80 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-zinc-300 hover:border-violet-400 transition"
            >
              {isUnlimited ? (
                <span>Used: <strong className="font-mono text-slate-950 dark:text-white">{frames.length}</strong> / ∞</span>
              ) : (
                <>
                  <span><strong className="font-mono text-slate-950 dark:text-white">{frames.length}/{quotaLimit}</strong> Used</span>
                  <span className="text-slate-300 dark:text-zinc-600">·</span>
                  <span className="font-semibold text-violet-600 dark:text-violet-400 font-mono">{Math.max(0, quotaLimit - frames.length)} Left</span>
                </>
              )}
            </Link>
          )}
        </div>

        {!CLOAKED_FRAMES_COMING_SOON && (
          <button
            type="button"
            onClick={() => {
              if (openCreateDrawerWithGuard()) {
                setDrawerOpen(true);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Frame
          </button>
        )}
      </div>

      {/* Main Content Area: Metadata Remover Workbench OR Cloaked Frames Directory */}
      {activeTab === 'metadata' ? (
        <CreativeSanitizerWorkbench
          embedded
          onPromoteToFrame={CLOAKED_FRAMES_COMING_SOON ? undefined : handlePromoteSanitizedToFrame}
        />
      ) : CLOAKED_FRAMES_COMING_SOON ? (
        <WebsiteBuilderComingSoon title="Cloaked Frames" icon="layers" />
      ) : (
      <div className="space-y-3">

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/50 animate-pulse" />
            ))}
          </div>
        ) : frames.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 text-center space-y-3">
            <Sparkles className="w-7 h-7 text-violet-500 mx-auto" />
            <div className="text-sm font-bold text-slate-950 dark:text-white">No Image Frames Yet</div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
              Create your first image frame to manage live updates, redactions, and BitMorph transforms.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (openCreateDrawerWithGuard()) {
                    setDrawerOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Frame
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('metadata')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-200 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-violet-500" />
                Open Metadata Remover
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {frames.map((frame) => (
              <div
                key={frame.id}
                className="p-5 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-zinc-900/85 backdrop-blur-md shadow-xs hover:shadow-md hover:border-violet-400/50 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span className="font-mono text-xs font-bold text-violet-600 dark:text-violet-400 truncate">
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
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        v{frame.currentVersion}
                      </span>
                      {frame.hasPending && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold">
                          pending
                        </span>
                      )}
                    </div>

                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shrink-0">
                      {frame.activeViewers} live
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-950 dark:text-white truncate">
                    {frame.name}
                  </h3>
                </div>

                {frame.latestVersionMeta && (
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 px-3 py-2 rounded-xl border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <span>
                      {frame.latestVersionMeta.width} × {frame.latestVersionMeta.height} px
                    </span>
                    <span className="capitalize truncate">
                      {frame.accessMode.replace('_', ' ')} • {frame.counts?.tokens || 1} link{(frame.counts?.tokens || 1) === 1 ? '' : 's'}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <Link
                    href={`/image-manipulation/studio?id=${encodeURIComponent(frame.id)}`}
                    className="flex-1 h-9 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition"
                  >
                    <Sliders className="w-3.5 h-3.5 shrink-0" />
                    <span>Open Studio</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleOpenFrameViewer(frame)}
                    title="Open in Live Viewer"
                    className="h-9 w-9 shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center transition cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <CustomSelect
                    size="sm"
                    searchable={false}
                    className="w-24 shrink-0"
                    placeholder="Export"
                    value=""
                    onChange={(e: any) => {
                      const fmt = (e?.target?.value ?? e ?? '') as 'svg' | 'png' | 'jpeg' | 'webp' | '';
                      if (fmt) handleDownloadFormat(frame, fmt);
                    }}
                    options={[
                      { value: 'png', label: 'PNG' },
                      { value: 'jpeg', label: 'JPEG' },
                      { value: 'webp', label: 'WebP' },
                      { value: 'svg', label: 'SVG' },
                    ]}
                  />
                  <button
                    type="button"
                    onClick={() => handleDelete(frame)}
                    title="Delete Frame"
                    className="h-9 w-9 shrink-0 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/80 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/30 text-rose-500 inline-flex items-center justify-center transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      </div>

      {/* Animated Slide-Over Side Menu: Create Frame (outside space-y-6 so top:0 sits flush) */}
      <div
        aria-hidden={!drawerOpen}
        className={`fixed inset-0 z-[100] flex justify-end transition-opacity duration-300 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ${
            drawerOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`relative z-10 w-full max-w-md h-full bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-white/10 shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
            drawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <form onSubmit={handleCreateFrame} className="flex flex-col h-full">
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-200 dark:border-white/10 shrink-0">
              <div>
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  Create Frame
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Upload an image to create a new frame.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Frame Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Summer Promo Banner"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Access Mode
                </label>
                <CustomSelect
                  size="sm"
                  searchable={false}
                  value={accessMode}
                  onChange={(e: any) => setAccessMode((e?.target?.value ?? e ?? 'token') as any)}
                  options={[
                    { value: 'token', label: 'Scoped Token' },
                    { value: 'geo_fenced', label: 'Geo-Fenced Token' },
                    { value: 'public', label: 'Public Edge Delivery' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Initial Image (PNG/JPG/WebP/SVG)
                </label>
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async (e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) await loadPickedFile(file);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 px-4 py-6 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-500 bg-zinc-50/60 dark:bg-zinc-900/50 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer transition text-center"
                >
                  <Upload className="w-4 h-4 text-violet-500" />
                  <span>{previewDataUrl ? 'Change or Drop New Image' : 'Choose or Drop Image'}</span>
                  <span className="text-[11px] font-normal text-zinc-400">PNG, JPEG, WebP, SVG</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
                    onChange={handleFilePick}
                    className="hidden"
                  />
                </label>
              </div>

              {previewDataUrl && (
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/10 space-y-2">
                  <img
                    src={previewDataUrl}
                    alt="Preview"
                    className="w-full max-h-52 object-contain rounded-lg border border-zinc-200 dark:border-zinc-800"
                  />
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">Image ready</span>
                    <button
                      type="button"
                      onClick={() => setPreviewDataUrl('')}
                      className="text-zinc-500 hover:text-rose-500 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-zinc-200 dark:border-white/10 bg-zinc-50/60 dark:bg-zinc-900/40 flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !previewDataUrl}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {creating ? 'Creating...' : 'Create Frame'}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </>
  );
}
