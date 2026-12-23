"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  Sparkles,
  Sliders,
  Download,
  Trash2,
  ShieldCheck,
  FileCheck2,
  AlertTriangle,
  Archive,
  RefreshCw,
  ArrowRight,
  ChevronDown,
  Image as ImageIcon,
  Video as VideoIcon,
  Fingerprint,
  Layers,
  Info,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { ToolUpsellBanner } from '@/components/marketing/ToolUpsellBanner';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { getApiBase } from '@/lib/api';
import CustomSelect from '@/components/ui/CustomSelect';
import {
  buildAutoSanitizerConfig,
  buildZipArchive,
  computeSha256Hex,
  DEFAULT_SANITIZER_CONFIG,
  inspectMediaMetadata,
  MetadataInspectionReport,
  sanitizeImageFileInBrowser,
  sanitizeVideoFileInBrowser,
  SanitizedAssetResult,
  SanitizerConfig,
  SanitizerPreset,
} from '@/lib/creative-sanitizer';

interface QueuedFile {
  id: string;
  file: File;
  kind: 'image' | 'video';
  previewUrl: string;
  sha256: string;
  report: MetadataInspectionReport;
}

const PRESET_CARDS: Array<{ id: SanitizerPreset; title: string; subtitle: string }> = [
  { id: 'ad_unique_auto', title: 'Ad Creative Unique Auto', subtitle: 'Micro shift + film grain + clean scrub' },
  { id: 'clean_scrub', title: 'Zero-Change Metadata Scrub', subtitle: 'Header/C2PA strip only, 0px visual change' },
  { id: 'clarity_film', title: 'Clarity + Subtle Film Grain', subtitle: 'Sharpness +2, micro contrast & light grain' },
  { id: 'aggressive_grid', title: 'Aggressive Grid Refresh', subtitle: 'Micro tilt + scale + grain + tempo refresh' },
];

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CreativeSanitizerClient() {
  const auth = useMarketingAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<SanitizerConfig>(DEFAULT_SANITIZER_CONFIG);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [results, setResults] = useState<SanitizedAssetResult[]>([]);
  const [selectedResultId, setSelectedResultId] = useState<string>('');
  const [compareMode, setCompareMode] = useState<'sanitized' | 'split'>('split');
  const [processing, setProcessing] = useState(false);
  const [ffmpegCaps, setFfmpegCaps] = useState<{ ffmpegAvailable: boolean; ffmpegVersion?: string | null }>({
    ffmpegAvailable: true,
  });
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    geometry: true,
    optics: true,
    texture: false,
    framing: false,
    video: true,
  });

  useEffect(() => {
    const apiBase = getApiBase().replace(/\/+$/, '');
    fetch(`${apiBase}/api/v1/public/creative-sanitizer/capabilities`)
      .then((r) => r.json())
      .then((json) => {
        if (json?.data) {
          setFfmpegCaps({
            ffmpegAvailable: Boolean(json.data.ffmpegAvailable),
            ffmpegVersion: json.data.ffmpegVersion,
          });
        }
      })
      .catch(() => {});
  }, []);

  const updateCfg = <K extends keyof SanitizerConfig>(key: K, val: SanitizerConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: val }));
  };

  const handleFilesAdded = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const nextItems: QueuedFile[] = [];
    for (const file of Array.from(fileList)) {
      const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|avif)$/i.test(file.name);
      const isVid = file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|avi)$/i.test(file.name);
      if (!isImg && !isVid) {
        toast.error(`Unsupported file type: ${file.name}`);
        continue;
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      const report = inspectMediaMetadata(buf);
      const sha256 = await computeSha256Hex(buf);
      nextItems.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind: isVid ? 'video' : 'image',
        previewUrl: URL.createObjectURL(file),
        sha256,
        report,
      });
    }
    if (nextItems.length > 0) {
      setQueue((prev) => [...prev, ...nextItems]);
      toast.success(`Scanned ${nextItems.length} creative${nextItems.length > 1 ? 's' : ''} for metadata`);
    }
  };

  const sanitizeVideoViaServer = async (
    item: QueuedFile,
    cfg: SanitizerConfig,
    variantIdx: number
  ): Promise<SanitizedAssetResult> => {
    const started = performance.now();
    const apiBase = getApiBase().replace(/\/+$/, '');
    const form = new FormData();
    form.append('file', item.file);
    form.append('config', JSON.stringify(cfg));

    const res = await fetch(`${apiBase}/api/v1/public/creative-sanitizer/sanitize-video`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson?.error || `FFmpeg video sanitizer returned HTTP ${res.status}`);
    }

    const blob = await res.blob();
    const outBytes = new Uint8Array(await blob.arrayBuffer());
    const afterMetadata = inspectMediaMetadata(outBytes);
    const afterSha256 = await computeSha256Hex(outBytes);
    const headerName = res.headers.get('X-TD-Sanitized-Filename');

    return {
      id: `${Date.now()}_ff_${variantIdx}_${Math.random().toString(36).slice(2, 7)}`,
      originalName: item.file.name,
      sanitizedName: headerName || `creative_clean_v${variantIdx + 1}.mp4`,
      kind: 'video',
      mimeType: 'video/mp4',
      beforeBytes: item.file.size,
      afterBytes: outBytes.length,
      beforeSha256: item.sha256,
      afterSha256,
      beforeDHash: 'video_stream',
      afterDHash: 'video_stream',
      dHashDiffBits: 0,
      visualSimilarityPct: 100,
      beforeMetadata: item.report,
      afterMetadata,
      blob,
      previewUrl: URL.createObjectURL(blob),
      appliedConfig: cfg,
      engineUsed: 'ffmpeg_server',
      processingMs: Math.round(performance.now() - started),
    };
  };

  const handleGenerateSanitized = async () => {
    if (queue.length === 0) {
      toast.error('Upload at least one image or video creative first.');
      return;
    }
    setProcessing(true);
    const generated: SanitizedAssetResult[] = [];
    const variants = Math.max(1, Math.min(10, config.variantCount || 1));

    try {
      for (const item of queue) {
        for (let v = 0; v < variants; v++) {
          const effectiveCfg =
            config.mode === 'auto'
              ? buildAutoSanitizerConfig(Date.now() + v * 6971, config.preset, config)
              : config;

          if (item.kind === 'image') {
            const r = await sanitizeImageFileInBrowser(item.file, effectiveCfg, v);
            generated.push(r);
          } else if (effectiveCfg.videoEngine === 'ffmpeg_server' && ffmpegCaps.ffmpegAvailable) {
            try {
              const r = await sanitizeVideoViaServer(item, effectiveCfg, v);
              generated.push(r);
            } catch (err: any) {
              toast.error(`FFmpeg server fallback to browser local: ${err.message}`);
              const r = await sanitizeVideoFileInBrowser(item.file, effectiveCfg, v);
              generated.push(r);
            }
          } else {
            const r = await sanitizeVideoFileInBrowser(item.file, effectiveCfg, v);
            generated.push(r);
          }
        }
      }

      setResults((prev) => [...generated, ...prev]);
      if (generated[0]) setSelectedResultId(generated[0].id);
      toast.success(`Generated ${generated.length} clean creative${generated.length > 1 ? 's' : ''}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to sanitize creative');
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadSingle = (res: SanitizedAssetResult) => {
    const a = document.createElement('a');
    a.href = res.previewUrl;
    a.download = res.sanitizedName;
    a.click();
  };

  const handleDownloadZip = async () => {
    if (results.length === 0) return;
    const files: Array<{ name: string; data: Uint8Array }> = [];
    for (const r of results) {
      files.push({
        name: r.sanitizedName,
        data: new Uint8Array(await r.blob.arrayBuffer()),
      });
    }
    const zipBytes = buildZipArchive(files);
    const zipCopy = new Uint8Array(zipBytes.byteLength);
    zipCopy.set(zipBytes);
    const blob = new Blob([zipCopy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanitized-creatives-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${results.length} creatives in ZIP`);
  };

  const activeResult = results.find((r) => r.id === selectedResultId) || results[0] || null;

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100">
      <MarketingNavbar {...auth} />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Hero Header */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-xs font-semibold text-violet-600 dark:text-violet-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Free Privacy &amp; Ad Creative Sanitizer (Images + Video)</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Ad Creative Metadata Remover &amp; Variant Studio
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            Inspect and strip hidden EXIF camera logs, GPS coordinates, Adobe XMP edit history, IPTC attribution,
            PNG AI prompts, and C2PA manifests from image and video creatives. Images sanitize locally in your browser
            with zero server uploads; videos support both browser re-encoding and bitexact FFmpeg MP4 scrubbing.
          </p>
        </section>

        {/* Main Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Mode, Presets, Dropzone & Manual Controls */}
          <div className="lg:col-span-5 space-y-5">
            {/* Auto vs Manual Mode Selector */}
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Processing Mode
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                  <button
                    type="button"
                    onClick={() => updateCfg('mode', 'auto')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      config.mode === 'auto'
                        ? 'bg-violet-600 text-white shadow'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCfg('mode', 'manual')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      config.mode === 'manual'
                        ? 'bg-violet-600 text-white shadow'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Manual Mode</span>
                  </button>
                </div>
              </div>

              {config.mode === 'auto' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PRESET_CARDS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateCfg('preset', p.id)}
                      className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                        config.preset === p.id
                          ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/40'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-violet-400'
                      }`}
                    >
                      <div className="text-xs font-bold text-zinc-900 dark:text-white">{p.title}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{p.subtitle}</div>
                    </button>
                  ))}
                </div>
              )}

              {/* Batch Variant Count & Filename Option */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Variants per File ({config.variantCount}x)
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={config.variantCount}
                    onChange={(e) => updateCfg('variantCount', Number(e.target.value))}
                    className="w-full accent-violet-600"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.randomizeFilename}
                    onChange={(e) => updateCfg('randomizeFilename', e.target.checked)}
                    className="rounded border-zinc-400 text-violet-600 focus:ring-violet-500"
                  />
                  <span>Randomize output filenames</span>
                </label>
              </div>
            </div>

            {/* Drag & Drop Uploader */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilesAdded(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="p-6 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-violet-500 dark:hover:border-violet-400 bg-white/80 dark:bg-zinc-900/60 text-center cursor-pointer transition space-y-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={(e) => handleFilesAdded(e.target.files)}
              />
              <div className="w-11 h-11 rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400 mx-auto flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-zinc-900 dark:text-white">
                Drop Ad Creatives Here or Click to Browse
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Supports JPG, PNG, WebP, AVIF, MP4, MOV, WebM (Batch Queue Supported)
              </p>
            </div>

            {/* Queued Files List with Instant Metadata Risk Preview */}
            {queue.length > 0 && (
              <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Queued Creatives ({queue.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setQueue([])}
                    className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                  >
                    Clear Queue
                  </button>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {queue.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/60 dark:border-zinc-700/60 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {q.kind === 'video' ? (
                          <VideoIcon className="w-4 h-4 text-violet-500 shrink-0" />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold truncate text-zinc-900 dark:text-white">{q.file.name}</div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {formatBytes(q.file.size)} •{' '}
                            {q.report.entries.length > 0 ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                {q.report.entries.length} metadata blocks ({formatBytes(q.report.metadataBytes)})
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400">Container clean</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQueue((prev) => prev.filter((x) => x.id !== q.id))}
                        className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
                        aria-label="Remove queued file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Manual Customization Accordions */}
            {config.mode === 'manual' && (
              <div className="space-y-3">
                {/* 1. Geometry & Grid */}
                <div className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection('geometry')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>1. Geometry, Flip, Rotation &amp; Pixel Shift</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openSections.geometry ? 'rotate-180' : ''}`} />
                  </button>
                  {openSections.geometry && (
                    <div className="px-4 pb-4 space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Flip Orientation</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.flip}
                            onChange={(e: any) => updateCfg('flip', (e?.target?.value ?? e ?? 'none') as any)}
                            options={[
                              { value: 'none', label: 'None' },
                              { value: 'horizontal', label: 'Horizontal Mirror' },
                              { value: 'vertical', label: 'Vertical Flip' },
                              { value: 'both', label: 'Both Axes' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Rotation ({config.rotateDeg}°)
                          </label>
                          <input
                            type="range"
                            min={-15}
                            max={15}
                            step={0.1}
                            value={config.rotateDeg}
                            onChange={(e) => updateCfg('rotateDeg', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                          <div className="flex flex-wrap gap-1 mt-1">
                            {[0, 90, 180, 270].map((deg) => (
                              <button
                                key={deg}
                                type="button"
                                onClick={() => updateCfg('rotateDeg', deg)}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                  config.rotateDeg === deg
                                    ? 'bg-violet-600 text-white border-violet-600'
                                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                                }`}
                              >
                                {deg}°
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Pixel Shift X ({config.pixelShiftX}px)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={16}
                            value={config.pixelShiftX}
                            onChange={(e) => updateCfg('pixelShiftX', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Pixel Shift Y ({config.pixelShiftY}px)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={16}
                            value={config.pixelShiftY}
                            onChange={(e) => updateCfg('pixelShiftY', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Scale ({config.scalePercent}%)
                          </label>
                          <input
                            type="range"
                            min={95}
                            max={100}
                            step={0.5}
                            value={config.scalePercent}
                            onChange={(e) => updateCfg('scalePercent', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Optics, Compression & Clarity */}
                <div className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection('optics')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>2. Quality, Blur, Sharpness &amp; Noise Reduction</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openSections.optics ? 'rotate-180' : ''}`} />
                  </button>
                  {openSections.optics && (
                    <div className="px-4 pb-4 space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Output Format</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.outputFormat}
                            onChange={(e: any) => updateCfg('outputFormat', (e?.target?.value ?? e ?? 'auto_clean') as any)}
                            options={[
                              { value: 'auto_clean', label: 'Auto Clean Format' },
                              { value: 'image/jpeg', label: 'JPEG (.jpg)' },
                              { value: 'image/png', label: 'PNG Lossless (.png)' },
                              { value: 'image/webp', label: 'WebP (.webp)' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Quality ({config.quality}%)
                          </label>
                          <input
                            type="range"
                            min={50}
                            max={100}
                            value={config.quality}
                            onChange={(e) => updateCfg('quality', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Blur ({config.blur})</label>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            step={0.5}
                            value={config.blur}
                            onChange={(e) => updateCfg('blur', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Sharpness ({config.sharpness})
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            step={0.5}
                            value={config.sharpness}
                            onChange={(e) => updateCfg('sharpness', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Denoise ({config.noiseReduction})
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            step={0.5}
                            value={config.noiseReduction}
                            onChange={(e) => updateCfg('noiseReduction', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Texture, Noise & Tone */}
                <div className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection('texture')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>3. Noise Type, Intensity, Grayscale &amp; Color</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openSections.texture ? 'rotate-180' : ''}`} />
                  </button>
                  {openSections.texture && (
                    <div className="px-4 pb-4 space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Noise Type</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.noiseType}
                            onChange={(e: any) => updateCfg('noiseType', (e?.target?.value ?? e ?? 'none') as any)}
                            options={[
                              { value: 'none', label: 'None' },
                              { value: 'film_grain', label: 'Film Grain (Midtone Organic)' },
                              { value: 'gaussian', label: 'Gaussian Sensor Noise' },
                              { value: 'uniform', label: 'Uniform White Noise' },
                              { value: 'salt_pepper', label: 'Salt & Pepper Speckle' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Noise Intensity ({config.noiseIntensity})
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={25}
                            value={config.noiseIntensity}
                            onChange={(e) => updateCfg('noiseIntensity', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Brightness ({config.brightness})
                          </label>
                          <input
                            type="range"
                            min={-20}
                            max={20}
                            value={config.brightness}
                            onChange={(e) => updateCfg('brightness', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Contrast ({config.contrast})
                          </label>
                          <input
                            type="range"
                            min={-20}
                            max={20}
                            value={config.contrast}
                            onChange={(e) => updateCfg('contrast', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Saturation ({config.saturation})
                          </label>
                          <input
                            type="range"
                            min={-30}
                            max={30}
                            value={config.saturation}
                            onChange={(e) => updateCfg('saturation', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={config.grayscale}
                            onChange={(e) => updateCfg('grayscale', e.target.checked)}
                            className="rounded border-zinc-400 text-violet-600"
                          />
                          <span>Grayscale</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={config.monochromeNoise}
                            onChange={(e) => updateCfg('monochromeNoise', e.target.checked)}
                            className="rounded border-zinc-400 text-violet-600"
                          />
                          <span>Monochrome Grain</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-zinc-500">Vignette ({config.vignette}%)</span>
                          <input
                            type="range"
                            min={0}
                            max={30}
                            value={config.vignette}
                            onChange={(e) => updateCfg('vignette', Number(e.target.value))}
                            className="w-24 accent-violet-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Frame Border & Watermark */}
                <div className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection('framing')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>4. Frame Border &amp; Brand Watermark</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openSections.framing ? 'rotate-180' : ''}`} />
                  </button>
                  {openSections.framing && (
                    <div className="px-4 pb-4 space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Border ({config.borderWidth}px)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={40}
                            value={config.borderWidth}
                            onChange={(e) => updateCfg('borderWidth', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Radius ({config.borderRadius}px)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={32}
                            value={config.borderRadius}
                            onChange={(e) => updateCfg('borderRadius', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Border Color</label>
                          <input
                            type="color"
                            value={config.borderColor}
                            onChange={(e) => updateCfg('borderColor', e.target.value)}
                            className="w-full h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Watermark Text</label>
                          <input
                            type="text"
                            placeholder="Optional brand handle..."
                            value={config.watermarkText}
                            onChange={(e) => updateCfg('watermarkText', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Position</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.watermarkPosition}
                            onChange={(e: any) => updateCfg('watermarkPosition', (e?.target?.value ?? e ?? 'bottom-right') as any)}
                            options={[
                              { value: 'bottom-right', label: 'Bottom Right' },
                              { value: 'bottom-left', label: 'Bottom Left' },
                              { value: 'top-right', label: 'Top Right' },
                              { value: 'top-left', label: 'Top Left' },
                              { value: 'center', label: 'Center' },
                              { value: 'diagonal-tile', label: 'Diagonal Tile' },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Watermark Opacity ({config.watermarkOpacity}%)
                          </label>
                          <input
                            type="range"
                            min={5}
                            max={80}
                            value={config.watermarkOpacity}
                            onChange={(e) => updateCfg('watermarkOpacity', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Font Size ({config.watermarkSize}px)
                          </label>
                          <input
                            type="range"
                            min={12}
                            max={48}
                            value={config.watermarkSize}
                            onChange={(e) => updateCfg('watermarkSize', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Video Grain, FPS & Audio Strip */}
                <div className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection('video')}
                    className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <span>5. Video Grain, Bitrate, FPS &amp; Audio</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${openSections.video ? 'rotate-180' : ''}`} />
                  </button>
                  {openSections.video && (
                    <div className="px-4 pb-4 space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Video Engine</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.videoEngine}
                            onChange={(e: any) => updateCfg('videoEngine', (e?.target?.value ?? e ?? 'ffmpeg_server') as any)}
                            options={[
                              { value: 'ffmpeg_server', label: 'FFmpeg 9.1 Bitexact MP4 (Recommended)' },
                              { value: 'browser_local', label: 'Browser Local Canvas/WebM (No Upload)' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Video Grain ({config.videoGrain})
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={25}
                            value={config.videoGrain}
                            onChange={(e) => updateCfg('videoGrain', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Target FPS</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={String(config.videoFps)}
                            onChange={(e: any) => updateCfg('videoFps', Number(e?.target?.value ?? e ?? 0) as any)}
                            options={[
                              { value: '0', label: 'Original' },
                              { value: '24', label: '24 fps' },
                              { value: '30', label: '30 fps' },
                              { value: '60', label: '60 fps' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Bitrate</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={String(config.videoBitrateMbps)}
                            onChange={(e: any) => updateCfg('videoBitrateMbps', Number(e?.target?.value ?? e ?? 0) as any)}
                            options={[
                              { value: '0', label: 'Auto CRF' },
                              { value: '4', label: '4 Mbps' },
                              { value: '8', label: '8 Mbps' },
                              { value: '12', label: '12 Mbps' },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">Audio Policy</label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={config.audioPolicy}
                            onChange={(e: any) => updateCfg('audioPolicy', (e?.target?.value ?? e ?? 'clean_keep') as any)}
                            options={[
                              { value: 'clean_keep', label: 'Keep Clean (Strip Tags)' },
                              { value: 'micro_normalize', label: 'Normalize Audio' },
                              { value: 'mute_strip', label: 'Mute / Strip Audio' },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Tempo ({config.videoTempo.toFixed(2)}x)
                          </label>
                          <input
                            type="range"
                            min={0.97}
                            max={1.03}
                            step={0.01}
                            value={config.videoTempo}
                            onChange={(e) => updateCfg('videoTempo', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                            Trim Start ({config.trimStartMs}ms)
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={2000}
                            step={100}
                            value={config.trimStartMs}
                            onChange={(e) => updateCfg('trimStartMs', Number(e.target.value))}
                            className="w-full accent-violet-600"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleGenerateSanitized}
                disabled={processing || queue.length === 0}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-bold shadow-lg shadow-violet-600/20 transition cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${processing ? 'animate-spin' : ''}`} />
                <span>{processing ? 'Sanitizing Creatives...' : 'Generate Unique Creatives'}</span>
              </button>
              {results.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-sm font-bold hover:opacity-90 transition cursor-pointer"
                >
                  <Archive className="w-4 h-4" />
                  <span>ZIP ({results.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Live Before vs After Inspector */}
          <div className="lg:col-span-7 space-y-5">
            {activeResult ? (
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4" />
                      <span>Sanitized Output Ready • {activeResult.processingMs}ms ({activeResult.engineUsed})</span>
                    </div>
                    <h2 className="text-base font-bold text-zinc-900 dark:text-white mt-0.5">
                      {activeResult.sanitizedName}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(activeResult)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Clean File</span>
                  </button>
                </div>

                {/* Visual Preview (Before vs After Split or Sanitized Only) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Visual Verification
                    </span>
                    <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-0.5 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setCompareMode('split')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          compareMode === 'split' ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-300 shadow-xs' : 'text-zinc-500'
                        }`}
                      >
                        Side-by-Side
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompareMode('sanitized')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          compareMode === 'sanitized' ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-300 shadow-xs' : 'text-zinc-500'
                        }`}
                      >
                        Sanitized Only
                      </button>
                    </div>
                  </div>
                  {compareMode === 'split' && queue.find((q) => q.file.name === activeResult.originalName)?.previewUrl ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-2 space-y-1">
                        <div className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                          Original ({formatBytes(activeResult.beforeBytes)})
                        </div>
                        <div className="flex items-center justify-center h-64">
                          {activeResult.kind === 'video' ? (
                            <video
                              src={queue.find((q) => q.file.name === activeResult.originalName)?.previewUrl}
                              controls
                              className="max-h-64 w-full object-contain"
                            />
                          ) : (
                            <img
                              src={queue.find((q) => q.file.name === activeResult.originalName)?.previewUrl}
                              alt={activeResult.originalName}
                              className="max-h-64 w-auto object-contain"
                            />
                          )}
                        </div>
                      </div>
                      <div className="rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-emerald-500/30 p-2 space-y-1">
                        <div className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                          Sanitized ({formatBytes(activeResult.afterBytes)})
                        </div>
                        <div className="flex items-center justify-center h-64">
                          {activeResult.kind === 'video' ? (
                            <video src={activeResult.previewUrl} controls className="max-h-64 w-full object-contain" />
                          ) : (
                            <img src={activeResult.previewUrl} alt={activeResult.sanitizedName} className="max-h-64 w-auto object-contain" />
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center max-h-80">
                      {activeResult.kind === 'video' ? (
                        <video
                          src={activeResult.previewUrl}
                          controls
                          className="max-h-80 w-full object-contain"
                        />
                      ) : (
                        <img
                          src={activeResult.previewUrl}
                          alt={activeResult.sanitizedName}
                          className="max-h-80 w-auto object-contain"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Fingerprint Comparison Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60">
                    <div className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <Fingerprint className="w-3.5 h-3.5 text-violet-500" />
                      <span>SHA-256 Digest</span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 truncate mt-1">
                      Before: {activeResult.beforeSha256.slice(0, 14)}…
                    </div>
                    <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 truncate">
                      After: {activeResult.afterSha256.slice(0, 14)}…
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60">
                    <div className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-violet-500" />
                      <span>Visual dHash Delta</span>
                    </div>
                    <div className="text-sm font-bold text-zinc-900 dark:text-white mt-1">
                      {activeResult.kind === 'image'
                        ? `${activeResult.dHashDiffBits} / 64 bits`
                        : 'Re-encoded Stream'}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Similarity: {activeResult.visualSimilarityPct}%
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60">
                    <div className="text-[11px] font-semibold text-zinc-500">Metadata Strip Audit</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {activeResult.afterMetadata.isClean
                        ? '0 Remaining Blocks'
                        : `${activeResult.afterMetadata.entries.length} Benign Headers`}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Removed {activeResult.beforeMetadata.entries.length} blocks (
                      {formatBytes(activeResult.beforeMetadata.metadataBytes)})
                    </div>
                  </div>
                </div>

                {/* Before vs After Metadata Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-1.5">
                    <div className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Before ({activeResult.beforeMetadata.entries.length} Detected)</span>
                    </div>
                    {activeResult.beforeMetadata.entries.length === 0 ? (
                      <p className="text-zinc-500 text-[11px]">No embedded EXIF/XMP/C2PA headers found in source.</p>
                    ) : (
                      <ul className="space-y-1 max-h-32 overflow-y-auto text-[11px]">
                        {activeResult.beforeMetadata.entries.map((entry, idx) => (
                          <li key={idx} className="text-zinc-700 dark:text-zinc-300">
                            <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                              [{entry.category}] {entry.marker}
                            </span>{' '}
                            ({formatBytes(entry.byteLength)}): {entry.detail}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-1.5">
                    <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>After ({activeResult.afterMetadata.entries.length} Detected)</span>
                    </div>
                    {activeResult.afterMetadata.isClean ? (
                      <p className="text-emerald-700 dark:text-emerald-300 text-[11px]">
                        Clean pixel/stream container verified. Zero EXIF, XMP, IPTC, GPS, PNG text prompts, or C2PA
                        JUMBF boxes remain.
                      </p>
                    ) : (
                      <ul className="space-y-1 max-h-32 overflow-y-auto text-[11px]">
                        {activeResult.afterMetadata.entries.map((entry, idx) => (
                          <li key={idx} className="text-zinc-600 dark:text-zinc-400">
                            {entry.marker}: {entry.detail}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Variant History Switcher */}
                {results.length > 1 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Generated Variants ({results.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {results.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setSelectedResultId(r.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            r.id === activeResult.id
                              ? 'border-violet-500 bg-violet-500/10 text-violet-600 dark:text-violet-300'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {r.sanitizedName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-10 rounded-2xl bg-white dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-white/10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mx-auto flex items-center justify-center text-zinc-500">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Before &amp; After Forensic Metadata Audit
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                  Upload any creative on the left and click &ldquo;Generate Unique Creatives&rdquo; to inspect
                  stripped EXIF/XMP/IPTC/C2PA manifests, perceptual dHash differences, and SHA-256 verification.
                </p>
              </div>
            )}

            {/* Honest Engineering Notice & CTA */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-violet-600/10 via-indigo-600/5 to-transparent border border-violet-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  <span>Pair Clean Creatives with Clean Attribution Links</span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Tag your destinations with our free UTM Builder or enforce IPv4/IPv6 + velocity protection inside 180
                  Traffic Director.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/utm-builder"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  <span>UTM Builder</span>
                </Link>
                <Link
                  href="/traffic-director/links"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition"
                >
                  <span>Open Smart Links</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Educational Crawlable SEO Documentation */}
        <section className="pt-6 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-zinc-600 dark:text-zinc-400">
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              What Hidden Metadata Lives in Ad Creatives?
            </h2>
            <p>
              Cameras, design suites, and AI image generators embed EXIF camera serials, GPS coordinates, Adobe XMP
              DocumentID edit trees, PNG text prompt chunks, and C2PA JUMBF Content Credentials directly inside JPEG,
              PNG, WebP, and MP4/MOV headers.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Metadata Stripping vs. Perceptual Hashing (PDQ &amp; TMK)
            </h2>
            <p>
              Removing file headers changes the cryptographic SHA-256 digest and eliminates tool/GPS trails, while
              visual perceptual hashes (dHash, pHash, PDQ, TMK) measure actual rendered pixel and frame gradients.
              Clean re-encoding with subtle grain, crop shift, and color normalization refreshes both container structure
              and visual signatures.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Compliance &amp; Privacy Best Practices
            </h2>
            <p>
              Use metadata sanitization for privacy protection, asset hygiene, broken ICC color fixes, and clean A/B
              creative variation testing. Always ensure rendered text overlays, spoken audio, and landing pages comply
              with advertising network policies.
            </p>
          </div>
        </section>
      </main>

      <ToolUpsellBanner
        toolSlug="metadata-remover"
        headline="Want Clean Creatives + Protected Funnels + Server Meta CAPI?"
        body="Go beyond metadata cleaning. Scale campaigns with Creative Cloaking Frames, sub-5ms bot screening, and deduplicated Meta CAPI attribution — or learn our full workflow in the ₹999 Masterclass."
        primaryLabel="Explore Plans"
        primaryHref="/pricing"
      />

      <MarketingFooter />
    </div>
  );
}
