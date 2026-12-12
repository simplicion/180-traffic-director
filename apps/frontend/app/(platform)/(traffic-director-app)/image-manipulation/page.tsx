'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Download,
  Sparkles,
  Trash2,
  Ban,
  RotateCcw,
  Sliders,
  Eye,
  Upload,
  Share2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import {
  convertPngBlobToFormat,
  fetchAuthedRaw,
  fileToPngDataUrl,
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
  const [drawerOpen, setDrawerOpen] = useState(false);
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

  const handleCopyShareLink = async (frame: FrameItem) => {
    try {
      const sesRes = await api.post(`/api/v1/image-manipulation/frames/${frame.id}/viewer-session`);
      const d = sesRes.data?.data;
      const tokQuery = d?.token ? `?token=${encodeURIComponent(d.token)}` : '';
      const shareUrl = `${getImageApiBase()}/api/public/frames/${encodeURIComponent(frame.frameCode)}/share${tokQuery}`;
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Live share link copied for WhatsApp & chat!');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Could not create share link');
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
    <>
      <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            180 Image Lab
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
            Create and manage your dynamic image frames.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Frame
        </button>
      </div>

      {/* Frames Directory */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-950 dark:text-white">
            Your Image Frames ({frames.length})
          </h2>
        </div>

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
            <div>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Frame
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {frames.map((frame) => (
              <div
                key={frame.id}
                className="p-4 rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/80 backdrop-blur-md space-y-3 shadow-xs hover:border-violet-400/60 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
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

                  <div className="text-right text-[10px] font-mono text-zinc-500 shrink-0">
                    <div>{frame.activeViewers} live</div>
                    <div>{frame.counts?.tokens || 1} links</div>
                  </div>
                </div>

                {frame.latestVersionMeta && (
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950/60 px-2.5 py-1.5 rounded-lg border border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between">
                    <span>
                      {frame.latestVersionMeta.width} × {frame.latestVersionMeta.height} px
                    </span>
                    <span className="capitalize">{frame.accessMode.replace('_', ' ')}</span>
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
                    onClick={() => handleOpenFrameViewer(frame)}
                    title="Open in Live Viewer"
                    className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(frame)}
                    title="Copy Live WhatsApp / Chat Share Link"
                    className="p-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <select
                    aria-label="Export format"
                    value=""
                    onChange={(e) => {
                      const fmt = e.target.value as 'svg' | 'png' | 'jpeg' | 'webp' | '';
                      if (fmt) handleDownloadFormat(frame, fmt);
                    }}
                    className="px-2 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                  >
                    <option value="">Export…</option>
                    <option value="png">PNG (WhatsApp)</option>
                    <option value="jpeg">JPEG (WhatsApp)</option>
                    <option value="webp">WebP</option>
                    <option value="svg">SVG (Browser Live)</option>
                  </select>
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
                <select
                  value={accessMode}
                  onChange={(e) => setAccessMode(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="token">Scoped Token</option>
                  <option value="geo_fenced">Geo-Fenced Token</option>
                  <option value="public">Public Edge Delivery</option>
                </select>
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
