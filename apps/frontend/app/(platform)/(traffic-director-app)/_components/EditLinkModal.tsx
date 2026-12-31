"use client";

import { useState, useEffect } from 'react';
import { Settings, Sparkles, ArrowRightLeft, Eye, CheckCircle2, XCircle, Loader2, Upload, FileCode2, Globe, FolderOpen } from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Drawer } from '@/components/ui/Drawer';
import { LogoLoader } from '@workspace/ui';
import { ensureExternalUrl } from '@/lib/url';
import { getDefaultEdgeDomain } from '@/lib/domains';
import CustomSelect from '@/components/ui/CustomSelect';
import { AD_NETWORK_SELECT_OPTIONS } from './AdNetworkCatalog';
import {
  INTEGRATION_MODE_LIST,
  INTEGRATION_MODE_SPECS,
  TrafficIntegrationMode,
  resolveLinkIntegrationMode,
} from '@/lib/integration-modes';

interface EditLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  link: any;
  onSuccess: () => void;
}

export function EditLinkModal({ isOpen, onClose, link, onSuccess }: EditLinkModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable' | 'invalid'>('idle');
  const [slugMessage, setSlugMessage] = useState('');
  const [fallbackUrl, setFallbackUrl] = useState('');
  const [safePageSourceMode, setSafePageSourceMode] = useState<'url' | 'local_file' | 'hosted_html'>('url');
  const [safePageLocalPath, setSafePageLocalPath] = useState('safe.html');
  const [safePageHtml, setSafePageHtml] = useState('');
  const [safePageProxyMode, setSafePageProxyMode] = useState(false);
  const [trafficSourcePreset, setTrafficSourcePreset] = useState('other');
  const [integrationMode, setIntegrationMode] = useState<TrafficIntegrationMode>('smart_link');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (link) {
      setName(link.name || '');
      setSlug(link.slug || '');
      setFallbackUrl(link.fallbackUrl === 'https://safe-page.internal' ? '' : (link.fallbackUrl || ''));
      const inferredMode = link.safePageSourceMode || (link.safePageHtml ? 'hosted_html' : 'url');
      setSafePageSourceMode(inferredMode as 'url' | 'local_file' | 'hosted_html');
      setSafePageLocalPath(link.safePageLocalPath || 'safe.html');
      setSafePageHtml(link.safePageHtml || '');
      setSafePageProxyMode(Boolean(link.safePageProxyMode));
      setTrafficSourcePreset(link.trafficSourcePreset || 'other');
      setIntegrationMode(resolveLinkIntegrationMode(link).mode);
      setSlugStatus('available');
      setSlugMessage('');
    }
  }, [link]);

  const activeModeSpec = INTEGRATION_MODE_SPECS[integrationMode];

  // Real-time debounced slug check on edit
  useEffect(() => {
    if (!link) return;
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    if (!cleanSlug) {
      setSlugStatus('idle');
      setSlugMessage('');
      return;
    }

    if (cleanSlug === link.slug) {
      setSlugStatus('available');
      setSlugMessage('');
      return;
    }

    if (cleanSlug.length < 2) {
      setSlugStatus('invalid');
      setSlugMessage('Slug must be at least 2 characters.');
      return;
    }

    setSlugStatus('checking');
    setSlugMessage('Checking availability...');

    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/api/v1/traffic-director/check-slug', {
          params: { slug: cleanSlug, excludeLinkId: link.id }
        });

        if (res.data?.data?.available) {
          setSlugStatus('available');
          setSlugMessage('Slug is available!');
        } else {
          setSlugStatus('unavailable');
          setSlugMessage(res.data?.data?.reason || 'This slug is already in use.');
        }
      } catch (err: any) {
        setSlugStatus('unavailable');
        setSlugMessage(err.response?.data?.error || 'Could not verify slug availability.');
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [slug, link]);

  const hasSafePageTarget =
    integrationMode === 'wordpress_plugin'
      ? true
      : safePageSourceMode === 'url'
      ? Boolean(fallbackUrl.trim())
      : safePageSourceMode === 'local_file'
      ? Boolean(safePageLocalPath.trim())
      : Boolean(safePageHtml.trim());

  const isFormValid = Boolean(
    name.trim() &&
    hasSafePageTarget &&
    slug.trim() &&
    slugStatus === 'available'
  );

  const handleSafeHtmlUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSafePageHtml(reader.result);
        setSafePageSourceMode('hosted_html');
        toast.success(`Loaded Safe Page HTML (${file.name})`);
      }
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading || !isFormValid) return;

    if (!name.trim() || !slug.trim() || !hasSafePageTarget) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (slugStatus !== 'available') {
      toast.error('Please choose an available routing slug');
      return;
    }

    try {
      setLoading(true);
      await api.put(`/api/v1/traffic-director/links/${link.id}`, {
        name: name.trim(),
        slug: slug.toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
        fallbackUrl: fallbackUrl.trim() ? ensureExternalUrl(fallbackUrl) : 'https://safe-page.internal',
        safePageSourceMode,
        safePageLocalPath: safePageSourceMode === 'local_file' ? (safePageLocalPath.trim() || 'safe.html') : (safePageLocalPath.trim() || null),
        safePageHtml: safePageSourceMode === 'hosted_html' && safePageHtml.trim() ? safePageHtml : null,
        safePageProxyMode,
        trafficSourcePreset,
        integrationMode,
        shieldMode: integrationMode === 'script_tag' ? 'client_shield' : 'server',
      });

      toast.success('Smart Link details updated!');
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Failed to update link:', error);
      toast.error(error.response?.data?.error || error.message || 'Failed to update link');
    } finally {
      setLoading(false);
    }
  };

  const defaultEdgeDomain = getDefaultEdgeDomain();
  const edgeRedirectBase = defaultEdgeDomain 
    ? `https://${defaultEdgeDomain}` 
    : (typeof window !== 'undefined' ? window.location.origin : '');

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Smart Link"
      description="Update campaign metadata and safe page destination"
      icon={
        <div className="w-10 h-10 rounded-2xl bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
          <Settings className="w-5 h-5" />
        </div>
      }
      maxWidth="max-w-xl"
      position="right"
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={!isFormValid || loading || slugStatus === 'checking'}
            className={`flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white rounded-xl shadow-md transition cursor-pointer ${
              isFormValid && !loading
                ? 'bg-violet-600 hover:bg-violet-700 active:scale-[0.98] shadow-violet-500/20'
                : 'bg-gray-300 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed shadow-none'
            }`}
          >
            {loading ? (
              <LogoLoader className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Save Changes
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-1">
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                How Will You Deploy?
              </label>
              <CustomSelect
                size="md"
                searchable={false}
                value={integrationMode}
                onChange={(val: any) => {
                  const nextMode = String(val?.target?.value ?? val ?? 'smart_link') as TrafficIntegrationMode;
                  setIntegrationMode(nextMode);
                  if (!INTEGRATION_MODE_SPECS[nextMode].supportsLocalFiles && safePageSourceMode === 'local_file') {
                    setSafePageSourceMode('url');
                  }
                }}
                options={INTEGRATION_MODE_LIST.map((m) => ({
                  value: m.id,
                  label: `${m.label} (${m.badge}) — ${m.tagline}`,
                  displayLabel: m.label,
                }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Link Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Summer Campaign 2026"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 min-h-[40px] rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition"
              />
            </div>
          </div>
          <p className="text-[11px] text-gray-400">{activeModeSpec.description}</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Routing Slug <span className="text-rose-500">*</span>
            </label>
            {slugStatus === 'checking' && (
              <span className="text-[11px] text-gray-400 flex items-center gap-1 font-medium">
                <Loader2 className="w-3 h-3 animate-spin" /> Checking...
              </span>
            )}
            {slugStatus === 'available' && slug !== link?.slug && (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Available
              </span>
            )}
            {slugStatus === 'unavailable' && (
              <span className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1 font-semibold">
                <XCircle className="w-3.5 h-3.5" /> Already Taken
              </span>
            )}
            {slugStatus === 'invalid' && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                Too short
              </span>
            )}
          </div>

          <div className={`flex items-center rounded-xl border transition bg-gray-50 dark:bg-gray-800/50 overflow-hidden focus-within:ring-2 ${
            slugStatus === 'available'
              ? 'border-emerald-400 dark:border-emerald-600 focus-within:ring-emerald-500'
              : slugStatus === 'unavailable'
              ? 'border-rose-400 dark:border-rose-600 focus-within:ring-rose-500'
              : 'border-gray-200 dark:border-zinc-800 focus-within:ring-violet-500'
          }`}>
            <span className="px-3 text-xs text-gray-400 font-mono">/r/</span>
            <input
              type="text"
              required
              placeholder="summer-promo"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-'))}
              className="w-full py-2.5 pr-2 bg-transparent text-gray-900 dark:text-white text-sm font-mono focus:outline-none"
            />
            <div className="pr-3 flex items-center">
              {slugStatus === 'checking' && <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />}
              {slugStatus === 'available' && slug !== link?.slug && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
              {slugStatus === 'unavailable' && <XCircle className="w-4 h-4 text-rose-500" />}
            </div>
          </div>

          {slugMessage && (
            <p className={`text-[11px] mt-1 font-medium ${
              slugStatus === 'available'
                ? 'text-emerald-600 dark:text-emerald-400'
                : slugStatus === 'unavailable'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-gray-400'
            }`}>
              {slugMessage}
            </p>
          )}

          <p className="text-[11px] text-gray-400 mt-1">
            Branded subdomain URL: <code className="text-violet-500 font-mono">https://{slug || '...'}.{defaultEdgeDomain || '180trafficdirector.pro'}</code>
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
            Safe Page Source <span className="text-rose-500">*</span>
          </label>
        {activeModeSpec.supportsLocalFiles ? (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSafePageSourceMode('url')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                safePageSourceMode === 'url'
                  ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Globe className="w-3.5 h-3.5 text-violet-500" />
                <span>Live Safe URL</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">Reverse proxy external link</p>
            </button>

            <button
              type="button"
              onClick={() => setSafePageSourceMode('local_file')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                safePageSourceMode === 'local_file'
                  ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <FolderOpen className="w-3.5 h-3.5 text-amber-500" />
                <span>Local Folder File</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">safe.html next to index.php</p>
            </button>

            <button
              type="button"
              onClick={() => setSafePageSourceMode('hosted_html')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                safePageSourceMode === 'hosted_html'
                  ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Hosted HTML</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">Upload or paste HTML</p>
            </button>
          </div>
          ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSafePageSourceMode('url')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                safePageSourceMode === 'url'
                  ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Globe className="w-3.5 h-3.5 text-violet-500" />
                <span>Live Safe URL</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">Reverse proxy external link</p>
            </button>

            <button
              type="button"
              onClick={() => setSafePageSourceMode('hosted_html')}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                safePageSourceMode === 'hosted_html'
                  ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Hosted HTML</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">Upload or paste HTML</p>
            </button>
          </div>
          )}

          {safePageSourceMode === 'url' && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Default Fallback Destination URL <span className="text-rose-500">*</span>
              </label>
              <input
                type="url"
                required
                placeholder="https://example.com/main-landing"
                value={fallbackUrl}
                onChange={(e) => setFallbackUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition"
              />
              <p className="text-[11px] text-gray-400 mt-1">Served via reverse proxy or 302 when bots arrive or rules do not match.</p>
            </div>
          )}

          {safePageSourceMode === 'local_file' && (
            <div className="p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-1.5">
                  Safe Page File / Folder Path <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="safe.html  or  /pages/clean.html  or  white_page.php"
                  value={safePageLocalPath}
                  onChange={(e) => setSafePageLocalPath(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white text-xs font-mono focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                  Place this file alongside <code className="text-violet-600 dark:text-violet-400 font-semibold">index.php</code> in your domain root folder. <code className="font-semibold">index.php</code> runs it directly at HTTP 200 OK when safe mode triggers.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Backup Live Fallback URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/safe-backup (used if Smart Link /r/ URL is opened directly)"
                  value={fallbackUrl}
                  onChange={(e) => setFallbackUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {safePageSourceMode === 'hosted_html' && (
            <div className="p-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-900/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">Built-In Static Safe Page HTML</span>
                </div>
                <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-[11px] font-semibold text-gray-700 dark:text-gray-200 hover:border-violet-400 cursor-pointer transition">
                  <Upload className="w-3 h-3" />
                  <span>Upload .html</span>
                  <input type="file" accept=".html,.htm,text/html" onChange={handleSafeHtmlUpload} className="hidden" />
                </label>
              </div>
              {safePageHtml.trim() && (
                <div className="flex items-center justify-between text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>Hosted Safe Page active ({safePageHtml.length.toLocaleString()} chars — served 200 OK to bots)</span>
                  <button type="button" onClick={() => setSafePageHtml('')} className="text-rose-500 hover:underline cursor-pointer">
                    Clear
                  </button>
                </div>
              )}
              <textarea
                rows={4}
                placeholder="<!DOCTYPE html><html>...</html>"
                value={safePageHtml}
                onChange={(e) => setSafePageHtml(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-900 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-violet-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {safePageSourceMode === 'url' && link?.shieldMode !== 'client_shield' && (
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Fallback Delivery Action
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSafePageProxyMode(false)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                  !safePageProxyMode
                    ? 'border-violet-600 bg-violet-50/50 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                    : 'border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  <span>302 Browser Redirect</span>
                </div>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                  Standard redirect. Browser address bar changes to destination URL.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSafePageProxyMode(true)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                  safePageProxyMode
                    ? 'border-violet-600 bg-violet-50/50 dark:bg-violet-950/40 text-violet-950 dark:text-violet-200 ring-2 ring-violet-500/20'
                    : 'border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>In-Place Reverse Proxy</span>
                </div>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                  Mirrors safe page with HTTP 200 OK. URL stays on your link.
                </p>
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
            Primary Traffic Source ({AD_NETWORK_SELECT_OPTIONS.length} Networks)
          </label>
          <CustomSelect
            size="sm"
            searchable
            value={trafficSourcePreset}
            onChange={(val: any) => setTrafficSourcePreset(String(val?.target?.value ?? val ?? 'other'))}
            options={AD_NETWORK_SELECT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: `${opt.label} · ${opt.hint}`,
              displayLabel: opt.label,
            }))}
            placeholder="Search Meta, Google, Taboola, Bing..."
          />
        </div>
      </form>
    </Drawer>
  );
}

export default EditLinkModal;
export { EditLinkModal as EditLinkDrawer };

