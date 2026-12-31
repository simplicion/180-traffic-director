"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Link as LinkIcon, Sparkles, Globe, Shield, CheckCircle2, 
  XCircle, Loader2, ArrowRightLeft, Eye, Lock, ArrowRight, Upload, FileCode2, FolderOpen,
  FileTerminal, Code2, Activity
} from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Drawer } from '@/components/ui/Drawer';
import { LogoLoader } from '@workspace/ui';
import { useSubscription } from '@/lib/useSubscription';
import { ensureExternalUrl } from '@/lib/url';
import { getDefaultEdgeDomain } from '@/lib/domains';
import CustomSelect from '@/components/ui/CustomSelect';
import { AD_NETWORK_SELECT_OPTIONS } from './AdNetworkCatalog';
import {
  INTEGRATION_MODE_LIST,
  INTEGRATION_MODE_SPECS,
  STARTER_RULE_PRESET_OPTIONS,
  TrafficIntegrationMode,
  StarterRulePresetKey,
} from '@/lib/integration-modes';

interface CreateLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newLink: any) => void;
}

export function CreateLinkModal({ isOpen, onClose, onSuccess }: CreateLinkModalProps) {
  const router = useRouter();
  const { 
    canCreateMoreLinks, 
    isTrialExpired, 
    maxLinks, 
    isUnlimited,
    currentLinksCount, 
    planName 
  } = useSubscription();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable' | 'invalid'>('idle');
  const [slugMessage, setSlugMessage] = useState('');
  const [fallbackUrl, setFallbackUrl] = useState('');
  const [safePageSourceMode, setSafePageSourceMode] = useState<'url' | 'local_file' | 'hosted_html'>('url');
  const [safePageLocalPath, setSafePageLocalPath] = useState('safe.html');
  const [safePageHtml, setSafePageHtml] = useState('');
  const [safePageProxyMode, setSafePageProxyMode] = useState(true);
  const [trafficSourcePreset, setTrafficSourcePreset] = useState('other');
  const [integrationMode, setIntegrationMode] = useState<TrafficIntegrationMode>('smart_link');
  const [shieldMode, setShieldMode] = useState<'server' | 'client_shield'>('server');
  const [starterRulePreset, setStarterRulePreset] = useState<StarterRulePresetKey>('tiktok_mobile');
  const [targetUrl, setTargetUrl] = useState('');
  const [targetSourceMode, setTargetSourceMode] = useState<'url' | 'local_file'>('url');
  const [targetLocalPath, setTargetLocalPath] = useState('offer.html');
  const [targetActionType, setTargetActionType] = useState<'redirect_302' | 'proxy_target_offer'>('redirect_302');
  const [loading, setLoading] = useState(false);

  const activeModeSpec = INTEGRATION_MODE_SPECS[integrationMode];

  const handleSelectIntegrationMode = (nextMode: TrafficIntegrationMode) => {
    setIntegrationMode(nextMode);
    if (nextMode === 'script_tag') {
      setShieldMode('client_shield');
      setSafePageSourceMode('url');
      setTargetSourceMode('url');
      setTargetActionType('redirect_302');
    } else {
      setShieldMode('server');
      if (nextMode === 'smart_link') {
        setSafePageSourceMode('url');
        setTargetSourceMode('url');
        setTargetActionType('redirect_302');
      } else if (nextMode === 'php_gateway') {
        setSafePageSourceMode('local_file');
        setTargetSourceMode('local_file');
        setTargetActionType('proxy_target_offer');
      } else if (nextMode === 'wordpress_plugin') {
        setSafePageSourceMode('url');
        setTargetSourceMode('url');
        setTargetActionType('proxy_target_offer');
      } else if (nextMode === 'pixel_only') {
        setSafePageSourceMode('url');
        setStarterRulePreset('none');
      }
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slug || slug === name.toLowerCase().replace(/[^a-z0-9-_]/g, '-')) {
      setSlug(val.toLowerCase().replace(/[^a-z0-9-_]/g, '-'));
    }
  };

  // Live real-time slug availability check (debounced 300ms)
  useEffect(() => {
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    if (!cleanSlug) {
      setSlugStatus('idle');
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
          params: { slug: cleanSlug }
        });

        if (res.data?.data?.available) {
          setSlugStatus('available');
          setSlugMessage('Slug is available!');
        } else {
          setSlugStatus('unavailable');
          setSlugMessage(res.data?.data?.reason || 'This slug is already in use. Please pick another.');
        }
      } catch (err: any) {
        setSlugStatus('unavailable');
        setSlugMessage(err.response?.data?.error || 'Could not verify slug availability.');
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [slug]);

  const hasSafePageTarget =
    integrationMode === 'wordpress_plugin'
      ? true
      : integrationMode === 'pixel_only'
      ? Boolean(fallbackUrl.trim())
      : safePageSourceMode === 'url'
      ? Boolean(fallbackUrl.trim())
      : safePageSourceMode === 'local_file'
      ? Boolean(safePageLocalPath.trim())
      : Boolean(safePageHtml.trim());

  const isFormValid = Boolean(
    canCreateMoreLinks &&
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
    if (loading) return;

    const isLimitReached = !isUnlimited && currentLinksCount >= maxLinks;
    if (isTrialExpired) {
      toast.error('An active subscription is required to create new links.');
      onClose();
      router.push('/traffic-director/subscription');
      return;
    }
    if (isLimitReached) {
      toast.error(`Link quota limit reached (${currentLinksCount}/${maxLinks}). Upgrade your subscription to create more links.`);
      onClose();
      router.push('/traffic-director/subscription');
      return;
    }

    if (!isFormValid) return;

    if (!name.trim() || !slug.trim() || !hasSafePageTarget) {
      toast.error('Please complete the link name, slug, and Safe Page configuration');
      return;
    }

    if (slugStatus !== 'available') {
      toast.error('Please choose an available routing slug');
      return;
    }

    try {
      setLoading(true);
      const isPixelOnly = integrationMode === 'pixel_only';
      const hasStarterTarget =
        !isPixelOnly &&
        starterRulePreset !== 'none' &&
        (targetSourceMode === 'local_file' ? Boolean(targetLocalPath.trim()) : Boolean(targetUrl.trim()));

      const res = await api.post('/api/v1/traffic-director/links', {
        name: name.trim(),
        slug: slug.toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
        fallbackUrl: fallbackUrl.trim() ? ensureExternalUrl(fallbackUrl) : 'https://safe-page.internal',
        safePageSourceMode: isPixelOnly ? 'url' : safePageSourceMode,
        safePageLocalPath: (!isPixelOnly && safePageSourceMode === 'local_file') ? (safePageLocalPath.trim() || 'safe.html') : undefined,
        safePageHtml: (!isPixelOnly && safePageSourceMode === 'hosted_html' && safePageHtml.trim()) ? safePageHtml : undefined,
        trafficSourcePreset,
        datacenterBlocked: isPixelOnly ? false : true,
        tags: isPixelOnly ? ['pixel_only'] : ['block_spy', 'block_vpn'],
        shieldMode,
        integrationMode,
        safePageProxyMode: isPixelOnly ? false : safePageProxyMode,
        defaultAction: isPixelOnly ? 'route_target' : 'route_safe',
        rampUpEnabled: false,
        rampUpDurationHours: 12,
        ...(hasStarterTarget
          ? {
              starterRulePreset,
              targetSourceMode,
              targetLocalPath: targetSourceMode === 'local_file' ? (targetLocalPath.trim() || 'offer.html') : undefined,
              targetUrl: targetSourceMode === 'url' ? ensureExternalUrl(targetUrl) : undefined,
              targetActionType,
            }
          : {}),
      });

      toast.success('Project created successfully!');
      onSuccess(res.data.data.link);
      onClose();
      // Reset form
      setName('');
      setSlug('');
      setSlugStatus('idle');
      setSlugMessage('');
      setFallbackUrl('');
      setSafePageSourceMode('url');
      setSafePageLocalPath('safe.html');
      setSafePageHtml('');
      setSafePageProxyMode(true);
      setTrafficSourcePreset('other');
      setIntegrationMode('smart_link');
      setShieldMode('server');
      setStarterRulePreset('tiktok_mobile');
      setTargetUrl('');
      setTargetSourceMode('url');
      setTargetLocalPath('offer.html');
      setTargetActionType('redirect_302');
    } catch (error: any) {
      console.error('Failed to create link:', error);
      toast.error(error.response?.data?.error || error.message || 'Failed to create Smart Link');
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
      title="Create Smart Link"
      description="Define dynamic routing rules and multi-variant landing targets"
      icon={
        <div className="w-10 h-10 rounded-2xl bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
          <LinkIcon className="w-5 h-5" />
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
            Create Link
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-1">
        {(isTrialExpired || (!isUnlimited && currentLinksCount >= maxLinks)) && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
            <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-2 flex-1">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                {isTrialExpired
                  ? 'Active Subscription Required'
                  : 'Smart Link Quota Limit Reached'}
              </p>
              <p className="text-amber-700 dark:text-amber-300">
                {isTrialExpired
                  ? 'An active paid subscription is required to create new Smart Links and activate live edge cloaking.'
                  : `Your ${planName} allows a maximum of ${maxLinks} links (${currentLinksCount}/${maxLinks} used). Upgrade your plan to create more links.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push('/traffic-director/subscription');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] shadow-xs cursor-pointer"
              >
                <span>Upgrade Subscription</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Guided Deployment Mode Dropdown & Link Name (Side by Side) */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider truncate">
                  How Will You Deploy?
                </label>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-700 dark:text-violet-300 shrink-0">
                  {activeModeSpec.badge}
                </span>
              </div>
              <CustomSelect
                size="md"
                searchable={false}
                value={integrationMode}
                icon={
                  integrationMode === 'smart_link' ? (
                    <LinkIcon className="w-4 h-4 text-violet-500" />
                  ) : integrationMode === 'wordpress_plugin' ? (
                    <Globe className="w-4 h-4 text-violet-500" />
                  ) : integrationMode === 'php_gateway' ? (
                    <FileTerminal className="w-4 h-4 text-violet-500" />
                  ) : integrationMode === 'script_tag' ? (
                    <Code2 className="w-4 h-4 text-violet-500" />
                  ) : (
                    <Activity className="w-4 h-4 text-violet-500" />
                  )
                }
                onChange={(val: any) =>
                  handleSelectIntegrationMode(String(val?.target?.value ?? val ?? 'smart_link') as TrafficIntegrationMode)
                }
                options={INTEGRATION_MODE_LIST.map((spec) => {
                  const ModeIcon =
                    spec.id === 'smart_link'
                      ? LinkIcon
                      : spec.id === 'wordpress_plugin'
                      ? Globe
                      : spec.id === 'php_gateway'
                      ? FileTerminal
                      : spec.id === 'script_tag'
                      ? Code2
                      : Activity;
                  return {
                    value: spec.id,
                    label: `${spec.label} (${spec.badge}) — ${spec.tagline}`,
                    displayLabel: spec.label,
                    icon: <ModeIcon className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />,
                  };
                })}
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
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full px-3.5 py-2 min-h-[40px] rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition"
              />
            </div>
          </div>

          <div className="px-3 py-2 rounded-xl bg-gray-50/90 dark:bg-zinc-900/60 border border-gray-200/70 dark:border-zinc-800 flex items-start justify-between gap-2">
            <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
              <strong className="text-gray-900 dark:text-white">{activeModeSpec.label}:</strong>{' '}
              {activeModeSpec.description}
            </p>
            <span className="text-[10px] text-violet-600 dark:text-violet-400 font-semibold whitespace-nowrap shrink-0 mt-0.5">
              Tailors dashboard
            </span>
          </div>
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
            {slugStatus === 'available' && (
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
              {slugStatus === 'available' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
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
            Auto-created branded subdomain: <code className="text-violet-500 font-mono">https://{slug || '...'}.{defaultEdgeDomain || '180trafficdirector.pro'}</code>
          </p>
        </div>

        {integrationMode === 'pixel_only' ? (
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Website URL (Where You Will Install Pixel) <span className="text-rose-500">*</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://yourstore.com"
              value={fallbackUrl}
              onChange={(e) => setFallbackUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition"
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Visitors stay directly on your website while Analytics and Meta/Google CAPI fire with bot protection.
            </p>
          </div>
        ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              {integrationMode === 'wordpress_plugin' ? 'Safe Page (Optional Backup)' : 'Safe Page Source'}{' '}
              {integrationMode !== 'wordpress_plugin' && <span className="text-rose-500">*</span>}
            </label>
            {integrationMode === 'wordpress_plugin' && (
              <span className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
                Uses your WordPress page by default
              </span>
            )}
          </div>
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
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                {integrationMode === 'wordpress_plugin' ? 'Native WP or external URL' : 'Reverse proxy external link'}
              </p>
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
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
                {integrationMode === 'script_tag' ? 'Your white-page URL hosting the script' : 'Safe URL shown to bots & reviewers'}
              </p>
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
                {integrationMode === 'wordpress_plugin' ? 'Optional External Safe URL (Leave empty to use WP page)' : 'Default Safe Page URL'}{' '}
                {integrationMode !== 'wordpress_plugin' && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="url"
                required={integrationMode !== 'wordpress_plugin'}
                placeholder="https://example.com/main-landing"
                value={fallbackUrl}
                onChange={(e) => setFallbackUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                {integrationMode === 'wordpress_plugin'
                  ? 'Bots stay on your normal WordPress page automatically unless an external Safe URL is provided.'
                  : 'Served via reverse proxy or 302 when bots arrive or rules do not match.'}
              </p>
            </div>
          )}

          {safePageSourceMode === 'local_file' && activeModeSpec.supportsLocalFiles && (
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
                  Upload <code className="text-violet-600 dark:text-violet-400 font-semibold">index.php</code> next to this file inside your domain folder. It serves this file at <code className="font-semibold">200 OK</code> to bots.
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Backup Live Fallback URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/safe-backup"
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
                  <span>Hosted Safe Page ready ({safePageHtml.length.toLocaleString()} chars — served 200 OK to bots)</span>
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
        )}

        {/* Quick Starter Target Rule (eliminates 0-rule Safe-Page confusion on creation) */}
        {integrationMode !== 'pixel_only' && (
          <div className="p-3.5 rounded-xl border border-violet-200/80 dark:border-violet-800/40 bg-violet-50/40 dark:bg-violet-950/20 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-violet-950 dark:text-violet-200 uppercase tracking-wider">
                Quick First Target Rule (Recommended)
              </label>
              <span className="text-[10px] text-violet-600 dark:text-violet-400 font-medium">Optional</span>
            </div>

            <CustomSelect
              size="sm"
              searchable={false}
              value={starterRulePreset}
              onChange={(val: any) => setStarterRulePreset(String(val?.target?.value ?? val ?? 'tiktok_mobile') as StarterRulePresetKey)}
              options={STARTER_RULE_PRESET_OPTIONS.map((p) => ({
                value: p.id,
                label: `${p.label} — ${p.hint}`,
                displayLabel: p.label,
              }))}
            />

            {starterRulePreset !== 'none' && (
              <div className="space-y-2.5">
                {activeModeSpec.supportsLocalFiles && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTargetSourceMode('url')}
                      className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                        targetSourceMode === 'url'
                          ? 'border-violet-600 bg-white dark:bg-zinc-900 text-violet-700 dark:text-violet-300'
                          : 'border-gray-200 dark:border-zinc-800 text-gray-500'
                      }`}
                    >
                      Target URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetSourceMode('local_file')}
                      className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                        targetSourceMode === 'local_file'
                          ? 'border-violet-600 bg-white dark:bg-zinc-900 text-violet-700 dark:text-violet-300'
                          : 'border-gray-200 dark:border-zinc-800 text-gray-500'
                      }`}
                    >
                      Local Offer File (offer.html)
                    </button>
                  </div>
                )}

                {targetSourceMode === 'url' ? (
                  <input
                    type="url"
                    placeholder="https://your-offer-page.com/checkout (optional — leave blank to add later)"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    placeholder="offer.html"
                    value={targetLocalPath}
                    onChange={(e) => setTargetLocalPath(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                )}
              </div>
            )}
          </div>
        )}

        {safePageSourceMode === 'url' && shieldMode === 'server' && integrationMode === 'smart_link' && (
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

export default CreateLinkModal;
export { CreateLinkModal as CreateLinkDrawer };

