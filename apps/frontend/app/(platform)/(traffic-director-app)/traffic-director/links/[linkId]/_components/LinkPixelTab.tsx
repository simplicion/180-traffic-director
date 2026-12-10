"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { 
  Sparkles, Shield, ShieldCheck, CheckCircle2, AlertCircle, Check, Copy,
  Plus, Trash2, Eye, EyeOff, Terminal, Zap, ArrowRight, Play, RefreshCw,
  Globe, Code2, Layers, Key, CheckCheck, HelpCircle, Activity, Sliders,
  Share2, Database, ShieldAlert, Info
} from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { LogoLoader } from '@workspace/ui';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';
import CustomSelect from '@/components/ui/CustomSelect';
import { buildPixelScriptUrl } from '@/lib/domains';
import PixelEventsDrawer, { DEFAULT_EXPERT_EVENTS, META_STANDARD_EVENTS } from './PixelEventsDrawer';

interface LinkPixelTabProps {
  linkId: string;
  linkData: any;
  onUpdated?: () => void;
}

interface MetaDatasetQualityEvent {
  eventName: string;
  eventMatchQualityScore: number | null;
  eventCoveragePct: number | null;
  eventIdDedupCoveragePct: number | null;
  dataFreshness: string | null;
}

interface PixelHealthMetrics {
  eventMatchSignalCoveragePct: number;
  deduplicationRatePct: number;
  dataFreshnessMs: number | null;
  eventCoveragePct: number;
  eventsReceived: number;
  metaDatasetQuality?: {
    status: 'available' | 'unavailable';
    apiVersion: string;
    events: MetaDatasetQualityEvent[];
    error?: string;
  };
  metaDatasetQualityDestinations?: Array<{
    pixelId: string;
    status: 'available' | 'unavailable';
    apiVersion: string;
    events: MetaDatasetQualityEvent[];
    error?: string;
  }>;
}

interface CapiDestinationState {
  pixelId: string;
  accessToken: string;
  hasAccessToken: boolean;
  accessTokenMasked: string;
  testEventCode: string;
  hasTestEventCode: boolean;
  eventNames: string[];
  enabled: boolean;
}

export default function LinkPixelTab({ linkId, linkData, onUpdated }: LinkPixelTabProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);

  // Auto-Save Lifecycle & Indicator State
  type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const isInitialLoad = useRef(true);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef(false);

  // Active UI Navigation Tab ('meta' | 'google' | 'rules')
  const [activeTab, setActiveTab] = useState<'meta' | 'google' | 'rules'>('meta');

  // Platform Execution Mode ('meta' | 'google' | 'both')
  const [activePlatform, setActivePlatform] = useState<'meta' | 'google' | 'both'>('both');

  // ─── Meta Ads Form State ──────────────────────────────────────────────────
  const [masterPixelId, setMasterPixelId] = useState('');
  const [backupPixelIds, setBackupPixelIds] = useState<string[]>([]);
  const [newBackupId, setNewBackupId] = useState('');
  const [capiToken, setCapiToken] = useState('');
  const [hasCapiToken, setHasCapiToken] = useState(false);
  const [masterCapiEventNames, setMasterCapiEventNames] = useState<string[]>(['*']);
  const [capiDestinations, setCapiDestinations] = useState<CapiDestinationState[]>([]);
  const [testEventCode, setTestEventCode] = useState('');
  const [enableCapi, setEnableCapi] = useState(true);
  const [enableLdu, setEnableLdu] = useState(false);

  // ─── Google Ads Form State ────────────────────────────────────────────────
  const [googleConversionId, setGoogleConversionId] = useState('');
  const [pageViewLabel, setPageViewLabel] = useState('');
  const [leadLabel, setLeadLabel] = useState('');
  const [purchaseLabel, setPurchaseLabel] = useState('');
  const [enableGoogleEnhancedConversions, setEnableGoogleEnhancedConversions] = useState(true);
  const [enableGoogleConsentMode, setEnableGoogleConsentMode] = useState(true);
  const [googleDefaultConsent, setGoogleDefaultConsent] = useState<'granted' | 'denied'>('granted');

  // ─── Shared Controls & Events ─────────────────────────────────────────────
  const [fireOnBots, setFireOnBots] = useState(false);
  const [trackPageViews, setTrackPageViews] = useState(true);
  const [trackOutbound, setTrackOutbound] = useState(true);
  const [events, setEvents] = useState<any[]>([]);

  // Drawer & Copy State
  const [isEventsDrawerOpen, setIsEventsDrawerOpen] = useState(false);
  const [copiedPixelScript, setCopiedPixelScript] = useState(false);

  // Logs & Diagnostics
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [healthMetrics, setHealthMetrics] = useState<PixelHealthMetrics | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [selectedTestEvent, setSelectedTestEvent] = useState('Lead');

  // New Event Modal / Input State
  const [newEventName, setNewEventName] = useState('Purchase');
  const [newTriggerType, setNewTriggerType] = useState('auto_intent');
  const [newSelector, setNewSelector] = useState('');
  const [newUrlPattern, setNewUrlPattern] = useState('thankyou.html');
  const [newEventValueKey, setNewEventValueKey] = useState('amount');
  const [newCurrency, setNewCurrency] = useState('INR');
  const [newCustomEventName, setNewCustomEventName] = useState('');
  const [isAddingEvent, setIsAddingEvent] = useState(false);

  const fetchPixelConfig = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel`);
      const cfg = res.data?.data;
      if (cfg) {
        setActivePlatform(cfg.activePlatform || 'both');
        // Meta
        setMasterPixelId(cfg.masterPixelId || '');
        setBackupPixelIds(cfg.backupPixelIds || []);
        const savedCapiDestinations = cfg.capiDestinations || [];
        setCapiDestinations((cfg.backupPixelIds || []).map((pixelId: string) => {
          const destination = savedCapiDestinations.find((item: any) => item.pixelId === pixelId);
          return {
          pixelId,
          accessToken: '',
          hasAccessToken: Boolean(destination?.hasAccessToken),
          accessTokenMasked: destination?.accessTokenMasked || '',
          testEventCode: destination?.testEventCode || '',
          hasTestEventCode: Boolean(destination?.hasTestEventCode),
          eventNames: destination?.eventNames?.length ? destination.eventNames : ['*'],
          enabled: Boolean(destination?.enabled)
          };
        }));
        setMasterCapiEventNames(cfg.masterCapiEventNames?.length ? cfg.masterCapiEventNames : ['*']);
        setHasCapiToken(Boolean(cfg.hasCapiToken));
        setTestEventCode(cfg.testEventCode || '');
        setEnableCapi(cfg.enableCapi !== false);
        setEnableLdu(Boolean(cfg.enableLdu));
        // Google Ads
        setGoogleConversionId(cfg.googleConversionId || '');
        const gLabels = cfg.googleConversionLabels || {};
        setPageViewLabel(gLabels.PageView || '');
        setLeadLabel(gLabels.Lead || '');
        setPurchaseLabel(gLabels.Purchase || '');
        setEnableGoogleEnhancedConversions(cfg.enableGoogleEnhancedConversions !== false);
        setEnableGoogleConsentMode(cfg.enableGoogleConsentMode !== false);
        setGoogleDefaultConsent(cfg.googleDefaultConsent === 'denied' ? 'denied' : 'granted');
        // Shared
        setFireOnBots(Boolean(cfg.fireOnBots));
        setTrackPageViews(cfg.trackPageViews !== false);
        setTrackOutbound(cfg.trackOutbound !== false);
        setEvents(cfg.events || []);
      } else {
        // First-time Expert Defaults for Meta & Google Conversion Funnels
        setEnableCapi(true);
        setFireOnBots(false);
        setTrackPageViews(true);
        setTrackOutbound(true);
        setEnableGoogleEnhancedConversions(true);
        setEnableGoogleConsentMode(true);
        setEvents(DEFAULT_EXPERT_EVENTS);
      }
    } catch (err) {
      setEvents((prev) => (prev.length > 0 ? prev : DEFAULT_EXPERT_EVENTS));
    } finally {
      setLoading(false);
      setTimeout(() => {
        isInitialLoad.current = false;
        setSaveStatus('saved');
      }, 400);
    }
  };

  const fetchLogs = async () => {
    try {
      setLoadingLogs(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel/logs?limit=30`);
      setLogs(res.data?.data || []);
    } catch (err) {
    } finally {
      setLoadingLogs(false);
    }
  };

  const fetchHealthMetrics = async () => {
    try {
      setLoadingHealth(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel/health`);
      setHealthMetrics(res.data?.data || null);
    } catch (err) {
      toast.error('Failed to load CAPI health metrics');
    } finally {
      setLoadingHealth(false);
    }
  };

  useEffect(() => {
    if (linkId) {
      fetchPixelConfig();
      fetchLogs();
      fetchHealthMetrics();
    }
  }, [linkId]);

  const handleAddBackupPixel = () => {
    const clean = newBackupId.trim();
    if (!clean) return;
    if (!/^\d{12,18}$/.test(clean)) {
      toast.error('Pixel ID must be a 12-18 digit numeric ID');
      return;
    }
    if (clean === masterPixelId || backupPixelIds.includes(clean)) {
      toast.error('Pixel ID already added');
      return;
    }
    setBackupPixelIds([...backupPixelIds, clean]);
    setCapiDestinations([
      ...capiDestinations,
      {
        pixelId: clean,
        accessToken: '',
        hasAccessToken: false,
        accessTokenMasked: '',
        testEventCode: '',
        hasTestEventCode: false,
        eventNames: ['*'],
        enabled: false
      }
    ]);
    setNewBackupId('');
  };

  const handleRemoveBackupPixel = (idToRemove: string) => {
    setBackupPixelIds(backupPixelIds.filter(id => id !== idToRemove));
    setCapiDestinations(capiDestinations.filter(destination => destination.pixelId !== idToRemove));
  };

  const handleAddEvent = () => {
    const finalEventName = newEventName === 'Custom' ? newCustomEventName.trim() : newEventName;
    if (!finalEventName) {
      toast.error('Event name is required');
      return;
    }
    const newEvt: any = {
      id: 'temp_' + Date.now(),
      eventName: finalEventName,
      triggerType: newTriggerType,
      isEnabled: true
    };
    if (newTriggerType === 'url_match') {
      if (!newUrlPattern.trim()) {
        toast.error('URL path pattern is required (e.g. thankyou.html)');
        return;
      }
      newEvt.urlPattern = newUrlPattern.trim();
      if (newEventValueKey.trim()) newEvt.eventValueKey = newEventValueKey.trim();
      if (newCurrency.trim()) newEvt.currency = newCurrency.trim();
    } else if (newTriggerType === 'auto_intent') {
      if (newUrlPattern.trim()) newEvt.urlPattern = newUrlPattern.trim();
      if (newEventValueKey.trim()) newEvt.eventValueKey = newEventValueKey.trim();
      if (newCurrency.trim()) newEvt.currency = newCurrency.trim();
    } else {
      if (newSelector.trim()) newEvt.selector = newSelector.trim();
    }
    setEvents([...events, newEvt]);
    setNewSelector('');
    setNewUrlPattern('thankyou.html');
    setNewEventValueKey('amount');
    setNewCustomEventName('');
    setIsAddingEvent(false);
    toast.success(`Added ${finalEventName} trigger`);
  };

  const handleRemoveEvent = (idx: number) => {
    setEvents(events.filter((_, i) => i !== idx));
  };

  const saveConfiguration = async (isManual = false) => {
    const hasMeta = Boolean(masterPixelId.trim());
    const hasGoogle = Boolean(googleConversionId.trim());

    if (isManual) {
      if (!hasMeta && !hasGoogle) {
        toast.error('Please configure at least one Meta Pixel ID or Google Conversion ID');
        return false;
      }
    } else {
      // Auto-save guard: only save if configured properly to avoid dirty state on partial typing
      if (!hasMeta && !hasGoogle) return false;
    }

    try {
      setSaving(true);
      setSaveStatus('saving');
      isSavingRef.current = true;

      const googleConversionLabels: Record<string, string> = {};
      if (pageViewLabel.trim()) googleConversionLabels.PageView = pageViewLabel.trim();
      if (leadLabel.trim()) googleConversionLabels.Lead = leadLabel.trim();
      if (purchaseLabel.trim()) googleConversionLabels.Purchase = purchaseLabel.trim();

      await api.post(`/api/v1/traffic-director/links/${linkId}/pixel`, {
        activePlatform,
        // Meta
        masterPixelId: masterPixelId.trim() || undefined,
        backupPixelIds,
        capiToken: capiToken.trim() || undefined,
        masterCapiEventNames,
        capiDestinations: capiDestinations.map(({ pixelId, accessToken, testEventCode, eventNames, enabled }) => ({
          pixelId,
          accessToken: accessToken.trim() || undefined,
          testEventCode: testEventCode.trim() || undefined,
          eventNames,
          enabled
        })),
        testEventCode: testEventCode.trim() || null,
        enableCapi,
        enableLdu,
        // Google Ads
        googleConversionId: googleConversionId.trim() || undefined,
        googleConversionLabels,
        enableGoogleEnhancedConversions,
        enableGoogleConsentMode,
        googleDefaultConsent,
        // Shared
        fireOnBots,
        trackPageViews,
        trackOutbound,
        events
      });

      setSaveStatus('saved');
      if (capiToken) {
        setHasCapiToken(true);
        setCapiToken('');
      }
      if (capiDestinations.some((destination) => destination.accessToken)) {
        setCapiDestinations((current) => current.map((destination) => ({
          ...destination,
          hasAccessToken: destination.hasAccessToken || Boolean(destination.accessToken),
          accessTokenMasked: destination.accessToken
            ? `••••${destination.accessToken.slice(-4)}`
            : destination.accessTokenMasked,
          hasTestEventCode: destination.hasTestEventCode || Boolean(destination.testEventCode),
          accessToken: ''
        })));
      } else if (capiDestinations.some((destination) => destination.testEventCode)) {
        setCapiDestinations((current) => current.map((destination) => ({
          ...destination,
          hasTestEventCode: destination.hasTestEventCode || Boolean(destination.testEventCode)
        })));
      }
      if (isManual) {
        toast.success('Universal Advertising Pixel configuration saved!');
      }
      if (onUpdated) onUpdated();
      return true;
    } catch (err: any) {
      setSaveStatus('error');
      if (isManual) {
        toast.error(err.response?.data?.error || 'Failed to save configuration');
      }
      return false;
    } finally {
      setSaving(false);
      isSavingRef.current = false;
    }
  };

  // 800ms Debounced Auto-Save
  useEffect(() => {
    if (isInitialLoad.current) return;

    setSaveStatus('unsaved');

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveConfiguration(false);
    }, 800);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [
    activePlatform,
    masterPixelId,
    backupPixelIds,
    capiToken,
    masterCapiEventNames,
    capiDestinations,
    testEventCode,
    enableCapi,
    enableLdu,
    googleConversionId,
    pageViewLabel,
    leadLabel,
    purchaseLabel,
    enableGoogleEnhancedConversions,
    enableGoogleConsentMode,
    googleDefaultConsent,
    fireOnBots,
    trackPageViews,
    trackOutbound,
    events
  ]);

  const handleSendTestEvent = async () => {
    const hasTestableDestination =
      (hasCapiToken && Boolean(testEventCode.trim())) ||
      capiDestinations.some((destination) =>
        destination.enabled &&
        (destination.hasAccessToken || Boolean(destination.accessToken.trim())) &&
        (destination.hasTestEventCode || Boolean(destination.testEventCode.trim()))
      );
    if (
      !masterPixelId ||
      activePlatform === 'google' ||
      !enableCapi ||
      !hasTestableDestination
    ) {
      toast.error('Enable CAPI and configure a destination token plus its Meta Test Event Code first');
      return;
    }

    try {
      setSimulating(true);
      const res = await api.post(`/api/v1/traffic-director/links/${linkId}/pixel/test`, {
        eventName: selectedTestEvent
      });

      if (res.data?.success) {
        if (res.data?.capiFired) {
          const targets = res.data?.destinationResults?.filter((item: any) => item.success && !item.skipped).length;
          toast.success(`Test event dispatched to ${targets || 1} CAPI destination${targets === 1 ? '' : 's'}. Check each dataset in Meta Events Manager.`);
        } else {
          toast.error('No configured CAPI destination received this event. Check event routing and Test Event Codes.');
        }
        fetchLogs();
        fetchHealthMetrics();
      } else {
        toast.error(res.data?.error || 'Test event failed');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to dispatch test event');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return <AdaptiveSkeleton variant="form" rows={6} />;
  }

  const pixelScriptSrc = buildPixelScriptUrl(linkData?.slug || '');
  const pixelScriptSnippet = `<script src="${pixelScriptSrc}" async></script>`;
  const enabledEventsCount = events.filter((e) => e.isEnabled !== false).length + (trackPageViews ? 1 : 0);
  const testEventOptions = Array.from(new Set([
    ...META_STANDARD_EVENTS.map((event) => event.name),
    ...events.map((event) => event.eventName).filter(Boolean)
  ])).map((eventName) => ({ value: eventName, label: eventName }));
  const freshnessLabel = healthMetrics?.dataFreshnessMs == null
    ? 'No events'
    : healthMetrics.dataFreshnessMs < 1000
      ? 'Just now'
      : healthMetrics.dataFreshnessMs < 60000
        ? `${Math.floor(healthMetrics.dataFreshnessMs / 1000)}s`
        : healthMetrics.dataFreshnessMs < 3600000
          ? `${Math.floor(healthMetrics.dataFreshnessMs / 60000)}m`
          : `${Math.floor(healthMetrics.dataFreshnessMs / 3600000)}h`;

  const handleCopyPixelScript = async () => {
    try {
      await navigator.clipboard.writeText(pixelScriptSnippet);
      setCopiedPixelScript(true);
      toast.success('Async Pixel Script copied! Paste in <head> of target pages.');
      setTimeout(() => setCopiedPixelScript(false), 2000);
    } catch {
      toast.error('Failed to copy script');
    }
  };

  return (
    <div className="space-y-6">
      {/* ─── Prominent Top Async Universal Pixel Script Card ─── */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-violet-50/90 via-white to-emerald-50/70 dark:from-violet-950/30 dark:via-zinc-900 dark:to-emerald-950/20 border border-violet-200/80 dark:border-violet-800/40 shadow-xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-gray-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                Universal Async Conversion Pixel Script
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                {enabledEventsCount} Events Armed
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25">
                {enableCapi ? 'CAPI + EMQ Deduplication ON' : 'Browser Pixel Mode'}
              </span>
              {!fireOnBots && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-900/5 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                  Bot Shield ON
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-gray-600 dark:text-gray-400 leading-relaxed">
              Install this async tag once in the shared <code className="font-mono text-violet-600 dark:text-violet-400">&lt;head&gt;</code> for every controlled page you want to track. Browser events go to configured Pixel IDs; server CAPI events go only to enabled destinations whose event rules match.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsEventsDrawerOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-800 hover:bg-violet-50 dark:hover:bg-violet-950/50 border border-violet-200 dark:border-violet-700/60 text-xs font-bold text-violet-700 dark:text-violet-300 transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Select Events ({enabledEventsCount})
            </button>
            <button
              type="button"
              onClick={handleCopyPixelScript}
              className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              {copiedPixelScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPixelScript ? 'Copied' : 'Copy Script'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-950 text-emerald-300 border border-white/10 font-mono text-[11.5px] overflow-x-auto">
          <span className="whitespace-nowrap select-all">{pixelScriptSnippet}</span>
        </div>
      </div>

      {/* ─── Platform Selector & Tab Switcher Bar ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 shadow-xs">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab('meta')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'meta'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Code2 className="w-4 h-4" />
            Meta Ads (Pixel & CAPI)
          </button>

          <button
            onClick={() => setActiveTab('google')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'google'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Globe className="w-4 h-4" />
            Google Ads (gtag & Enhanced)
          </button>

          <button
            onClick={() => setActiveTab('rules')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'rules'
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Zap className="w-4 h-4" />
            Triggers & Bot Shield
          </button>
        </div>

        {/* Auto-Save Status Indicator & Manual Save Button */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 text-xs">
              {saveStatus === 'saving' && (
                <span className="flex items-center gap-1 text-amber-500 font-medium">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCheck className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
              {saveStatus === 'unsaved' && (
                <span className="flex items-center gap-1 text-amber-500 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Unsaved
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="flex items-center gap-1 text-rose-500 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Save error
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => saveConfiguration(true)}
              disabled={saving}
              className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Changes
            </button>
          </div>
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Column 1 & 2: Dynamic Form Panels ─── */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* ══════════ TAB 1: META ADS CONFIGURATION ══════════ */}
          {activeTab === 'meta' && (
            <div className="space-y-6">
              {/* Card 1: Multi-Pixel Setup */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-violet-500" />
                      Meta Pixel ID Configuration
                    </h4>
                    <p className="text-[11px] text-gray-500">Browser events can reach each configured Pixel ID; CAPI targets are configured separately below.</p>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20">
                    fbevents.js v2.0
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Master Meta Pixel ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={masterPixelId}
                      onChange={(e) => setMasterPixelId(e.target.value)}
                      placeholder="e.g. 1772842000633783 (Numeric 12-18 digits)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>

                  {/* Backup Pixels */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Secondary & Agency Backup Pixels
                    </label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={newBackupId}
                        onChange={(e) => setNewBackupId(e.target.value)}
                        placeholder="Enter backup pixel ID"
                        className="flex-1 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <button
                        onClick={handleAddBackupPixel}
                        className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-semibold text-gray-800 dark:text-gray-200 transition shrink-0 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>

                    {backupPixelIds.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {backupPixelIds.map((id) => (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-[11px] font-mono text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700"
                          >
                            {id}
                            <button
                              onClick={() => handleRemoveBackupPixel(id)}
                              className="hover:text-rose-500 transition"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Meta Conversions API (CAPI) */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                      <span>Meta Conversions API (Server-Side CAPI v22.0+)</span>
                      <Link
                        href="/docs/meta-ads"
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open Full Meta Ads & CAPI Integration Guide"
                        aria-label="Open Full Meta Ads & CAPI Integration Guide"
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                      >
                        <Info className="w-3 h-3" />
                      </Link>
                    </h4>
                    <p className="text-[11px] text-gray-500">AES-256 encrypted token vault for deduplicated server-to-server tracking</p>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                    AES-256-GCM Vault
                  </span>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        CAPI System User Access Token
                      </label>
                      {hasCapiToken && (
                        <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1">
                          <CheckCheck className="w-3 h-3" />
                          Active Vaulted Token
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showToken ? 'text' : 'password'}
                        value={capiToken}
                        onChange={(e) => setCapiToken(e.target.value)}
                        placeholder={hasCapiToken ? '●●●●●●●●●●●●●●●●●●●● (Paste new token to update)' : 'EAAB... (Paste Meta CAPI System User Token)'}
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken(!showToken)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200"
                      >
                        {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Primary Pixel CAPI events
                    </label>
                    <input
                      type="text"
                      value={masterCapiEventNames.join(', ')}
                      onChange={(e) => {
                        const value = e.target.value.trim();
                        setMasterCapiEventNames(value === '*'
                          ? ['*']
                          : value.split(',').map((name) => name.trim()).filter(Boolean));
                      }}
                      placeholder="* for all events, or e.g. Lead, Purchase"
                      aria-label="Primary Pixel CAPI event routing"
                      className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="space-y-3 rounded-xl border border-gray-200 dark:border-zinc-800 p-3">
                    <div>
                      <h5 className="text-xs font-semibold text-gray-800 dark:text-gray-200">Additional CAPI destinations</h5>
                      <p className="text-[11px] text-gray-500">Each destination uses its own encrypted access token and can receive selected events.</p>
                    </div>
                    {capiDestinations.length === 0 ? (
                      <p className="text-[11px] text-gray-500">Add a secondary Pixel ID above to configure another CAPI destination.</p>
                    ) : capiDestinations.map((destination) => (
                      <div key={destination.pixelId} className="space-y-2 rounded-lg bg-gray-50 dark:bg-zinc-800/60 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-mono font-semibold text-gray-800 dark:text-gray-200">{destination.pixelId}</span>
                          <label className="flex items-center gap-2 text-[11px] font-medium text-gray-700 dark:text-gray-300">
                            <input
                              type="checkbox"
                              checked={destination.enabled}
                              onChange={(e) => setCapiDestinations((current) => current.map((item) =>
                                item.pixelId === destination.pixelId ? { ...item, enabled: e.target.checked } : item
                              ))}
                              className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                            />
                            Send CAPI
                          </label>
                        </div>
                        <input
                          type="password"
                          value={destination.accessToken}
                          onChange={(e) => setCapiDestinations((current) => current.map((item) =>
                            item.pixelId === destination.pixelId ? { ...item, accessToken: e.target.value } : item
                          ))}
                          placeholder={destination.hasAccessToken ? `Stored ${destination.accessTokenMasked} · paste to replace` : 'Meta CAPI access token'}
                          autoComplete="new-password"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <input
                          type="text"
                          value={destination.testEventCode}
                          onChange={(e) => setCapiDestinations((current) => current.map((item) =>
                            item.pixelId === destination.pixelId ? { ...item, testEventCode: e.target.value.trim() } : item
                          ))}
                          placeholder={destination.hasTestEventCode ? 'Saved Meta Test Event Code' : 'Meta Test Event Code for this dataset'}
                          aria-label={`Meta Test Event Code for pixel ${destination.pixelId}`}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <input
                          type="text"
                          value={destination.eventNames.join(', ')}
                          onChange={(e) => {
                            const value = e.target.value.trim();
                            const eventNames = value === '*'
                              ? ['*']
                              : value.split(',').map((name) => name.trim()).filter(Boolean);
                            setCapiDestinations((current) => current.map((item) =>
                              item.pixelId === destination.pixelId ? { ...item, eventNames } : item
                            ));
                          }}
                          placeholder="* for all events, or e.g. Lead, Purchase"
                          aria-label={`CAPI event routing for pixel ${destination.pixelId}`}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Meta Test Event Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={testEventCode}
                      onChange={(e) => setTestEventCode(e.target.value)}
                      placeholder="e.g. TEST12345 (From Meta Events Manager -> Test Events)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  {/* Toggles */}
                  <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-2.5">
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <div>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">Enable Server-Side CAPI</span>
                        <p className="text-[11px] text-gray-500">Dispatch events server-to-server for ad blocker and iOS 14.5 recovery</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableCapi}
                        onChange={(e) => setEnableCapi(e.target.checked)}
                        className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <div>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">Limited Data Use (LDU / CCPA)</span>
                        <p className="text-[11px] text-gray-500">Enable Meta California Consumer Privacy Act (CPRA/CCPA) compliance flag</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableLdu}
                        onChange={(e) => setEnableLdu(e.target.checked)}
                        className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════ TAB 2: GOOGLE ADS CONFIGURATION ══════════ */}
          {activeTab === 'google' && (
            <div className="space-y-6">
              {/* Card 1: Google Tag & Enhanced Conversions */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-emerald-500" />
                      Google Tag (gtag.js) & Conversion Tracking
                    </h4>
                    <p className="text-[11px] text-gray-500">Set up Google Ads conversion tracking and Smart Bidding signals</p>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Google Ads API v18
                  </span>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Google Conversion ID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={googleConversionId}
                      onChange={(e) => setGoogleConversionId(e.target.value)}
                      placeholder="e.g. AW-123456789 or 123456789"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <p className="text-[10.5px] text-gray-500 mt-1">Found in Google Ads under Tools & Settings &gt; Conversions &gt; Tag Setup</p>
                  </div>

                  {/* Conversion Action Labels Mapping */}
                  <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-3">
                    <label className="block text-xs font-semibold text-gray-800 dark:text-gray-200">
                      Conversion Action Labels (send_to Mapping)
                    </label>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400 block mb-1">
                          Lead Conversion Label:
                        </span>
                        <input
                          type="text"
                          value={leadLabel}
                          onChange={(e) => setLeadLabel(e.target.value)}
                          placeholder="AW-XXXXX/AbC_123"
                          className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>

                      <div>
                        <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400 block mb-1">
                          Purchase Conversion Label:
                        </span>
                        <input
                          type="text"
                          value={purchaseLabel}
                          onChange={(e) => setPurchaseLabel(e.target.value)}
                          placeholder="AW-XXXXX/XyZ_456"
                          className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Conversions Toggle */}
                  <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-3">
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <div>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">Enable Google Enhanced Conversions</span>
                        <p className="text-[11px] text-gray-500">Automatically hash and pass first-party lead data (email, phone, address) to recover Safari conversions</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableGoogleEnhancedConversions}
                        onChange={(e) => setEnableGoogleEnhancedConversions(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <div>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">Enforce Google Consent Mode v2</span>
                        <p className="text-[11px] text-gray-500">Sets ad_storage, ad_user_data, and ad_personalization signals before tag evaluation</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableGoogleConsentMode}
                        onChange={(e) => setEnableGoogleConsentMode(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </label>

                    {enableGoogleConsentMode && (
                      <div className="flex items-center justify-between pl-4 text-xs">
                        <span className="text-gray-600 dark:text-gray-400">Default Baseline Consent State:</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setGoogleDefaultConsent('granted')}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition ${
                              googleDefaultConsent === 'granted'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                            }`}
                          >
                            Granted (Global)
                          </button>
                          <button
                            type="button"
                            onClick={() => setGoogleDefaultConsent('denied')}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition ${
                              googleDefaultConsent === 'denied'
                                ? 'bg-amber-600 text-white'
                                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                            }`}
                          >
                            Denied (Strict EEA)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════ TAB 3: CONVERSION TRIGGERS & BOT SHIELD ══════════ */}
          {activeTab === 'rules' && (
            <div className="space-y-6">
              {/* Bot Shielding & Machine Learning Protection */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-amber-500" />
                      Advertising Algorithm & Bot Protection
                    </h4>
                    <p className="text-[11px] text-gray-500">Prevent Google & Meta machine learning models from getting poisoned by bot traffic</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">Bot Shield Conversion Gating</span>
                      <p className="text-[11px] text-gray-500">Checks WebGL hardware rasterizer, touch points, and webdriver flags to suppress conversion firing on crawlers</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={!fireOnBots}
                      onChange={(e) => setFireOnBots(!e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">Automatic PageView Firing</span>
                      <p className="text-[11px] text-gray-500">Automatically fires PageView on initial landing and client-side SPA history pushes</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={trackPageViews}
                      onChange={(e) => setTrackPageViews(e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">Track Outbound Link Clicks</span>
                      <p className="text-[11px] text-gray-500">Listens for external button clicks and routes them through configured ad triggers</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={trackOutbound}
                      onChange={(e) => setTrackOutbound(e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Conversion Trigger Rules Table */}
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-500" />
                      Universal Conversion Event Triggers
                    </h4>
                    <p className="text-[11px] text-gray-500">Automatically captures and fires conversions across both Meta and Google Ads</p>
                  </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEventsDrawerOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        Standard Events Checklist
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAddingEvent(true)}
                        className="px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/60 transition flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Custom Trigger
                      </button>
                    </div>
                  </div>

                  {isAddingEvent && (
                    <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-zinc-700 space-y-3 animate-in fade-in">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Event Name (Meta & Google Standard)
                          </label>
                          <CustomSelect
                            size="sm"
                            value={newEventName}
                            onChange={(e: any) => {
                              const val = String(e?.target?.value ?? e);
                              setNewEventName(val);
                              if (val === 'Purchase' || val === 'Donate') {
                                setNewTriggerType('auto_intent');
                                setNewUrlPattern('thankyou.html');
                              }
                            }}
                            options={[
                              ...META_STANDARD_EVENTS.map((ev) => ({
                                value: ev.name,
                                label: `${ev.name} — ${ev.category === 'commerce' ? 'Commerce' : ev.category === 'lead' ? 'Lead' : 'Discovery'}`,
                              })),
                              { value: 'Custom', label: 'Custom Event Name...' },
                            ]}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Trigger Mechanism
                          </label>
                          <CustomSelect
                            size="sm"
                            searchable={false}
                            value={newTriggerType}
                            onChange={(e: any) => setNewTriggerType(String(e?.target?.value ?? e))}
                            options={[
                              { value: 'auto_intent', label: 'Smart Auto Intent (Recommended)' },
                              { value: 'url_match', label: 'URL Match / Page Visit (e.g. thankyou.html)' },
                              { value: 'form_submit', label: 'Form Submit (Captures Inputs + User Data)' },
                              { value: 'click', label: 'Element / Button Click (CSS Selector)' },
                              { value: 'page_load', label: 'Every Page Load' },
                            ]}
                          />
                        </div>
                      </div>

                    {newEventName === 'Custom' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Custom Event Name (e.g. DonationStep2, DownloadPDF)
                        </label>
                        <input
                          type="text"
                          value={newCustomEventName}
                          onChange={(e) => setNewCustomEventName(e.target.value)}
                          placeholder="Enter alphanumeric event name"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>
                    )}

                    {newTriggerType === 'url_match' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            URL Pattern / Path <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={newUrlPattern}
                            onChange={(e) => setNewUrlPattern(e.target.value)}
                            placeholder="e.g. thankyou.html, /success, *order*"
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Value Query Key (Optional)
                          </label>
                          <input
                            type="text"
                            value={newEventValueKey}
                            onChange={(e) => setNewEventValueKey(e.target.value)}
                            placeholder="e.g. amount, value, price"
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                            Currency
                          </label>
                          <input
                            type="text"
                            value={newCurrency}
                            onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
                            placeholder="e.g. INR, USD, EUR"
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                          />
                        </div>
                      </div>
                    )}

                    {newTriggerType === 'form_submit' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Form CSS Selector (Optional, leave blank to match all forms)
                        </label>
                        <input
                          type="text"
                          value={newSelector}
                          onChange={(e) => setNewSelector(e.target.value)}
                          placeholder="e.g. #donation-form, form.lead-capture"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>
                    )}

                    {newTriggerType === 'click' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Button / Element CSS Selector <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newSelector}
                          onChange={(e) => setNewSelector(e.target.value)}
                          placeholder="e.g. #donate-now-btn, .checkout-btn, button[type='submit']"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => setIsAddingEvent(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleAddEvent}
                        className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                      >
                        Save Rule
                      </button>
                    </div>
                  </div>
                )}

                {events.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400">
                    No custom event rules configured. PageViews and auto-detected form leads will fire by default.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {events.map((evt, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          <div>
                            <span className="font-bold text-gray-900 dark:text-white">{evt.eventName}</span>
                            <span className="ml-2 text-[10.5px] text-gray-400 font-mono">
                              Trigger: {evt.triggerType}
                              {evt.triggerType === 'url_match' && evt.urlPattern
                                ? ` (Pattern: ${evt.urlPattern}${evt.eventValueKey ? `, Key: ?${evt.eventValueKey}=...` : ''}${evt.currency ? ` [${evt.currency}]` : ''})`
                                : evt.selector ? ` (${evt.selector})` : ''}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveEvent(idx)}
                          className="text-gray-400 hover:text-rose-500 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ─── Column 3: Live Verification & Conversion Telemetry Logs ─── */}
        <div className="space-y-6">
          {/* Card: CAPI Health & Dataset Quality Estimates */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                <h4 className="text-xs font-bold text-gray-900 dark:text-white">CAPI Health &amp; Dataset Quality</h4>
              </div>
              <button
                type="button"
                onClick={fetchHealthMetrics}
                disabled={loadingHealth}
                className="text-[11px] text-primary-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingHealth ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Local match-signal presence', value: `${healthMetrics?.eventMatchSignalCoveragePct ?? 0}%` },
                { label: 'Local browser/server pairing', value: `${healthMetrics?.deduplicationRatePct ?? 0}%` },
                { label: 'Local latest-event age', value: freshnessLabel },
                { label: 'Local configured-event coverage', value: `${healthMetrics?.eventCoveragePct ?? 0}%` }
              ].map((metric) => (
                <div key={metric.label} className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3">
                  <p className="text-[10px] text-gray-500">{metric.label}</p>
                  <p className="mt-1 text-sm font-bold text-gray-900 dark:text-white">{metric.value}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] leading-relaxed text-gray-500">
              Local estimates from the last 30 days ({healthMetrics?.eventsReceived || 0} events); these are not Meta’s official quality scores.
            </p>
            <div className="border-t border-gray-100 dark:border-white/5 pt-3 space-y-2">
              <p className="text-[11px] font-semibold text-gray-800 dark:text-gray-200">Meta-reported metrics by dataset and event</p>
              {(healthMetrics?.metaDatasetQualityDestinations || []).map((dataset) => (
                <div key={dataset.pixelId} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-gray-600 dark:text-gray-400">{dataset.pixelId}</span>
                    <span className="text-[10px] text-gray-500">{dataset.apiVersion}</span>
                  </div>
                  {dataset.status === 'available' && dataset.events.length ? (
                    <div className="max-h-56 overflow-auto rounded-lg border border-gray-200 dark:border-white/10">
                      <div className="grid grid-cols-5 gap-2 bg-gray-50 dark:bg-gray-800/60 px-2 py-1.5 text-[9px] font-semibold text-gray-500">
                        <span>Event</span>
                        <span>EMQ / 10</span>
                        <span>Coverage</span>
                        <span>Event ID dedup</span>
                        <span>Freshness</span>
                      </div>
                      {dataset.events.map((event) => (
                        <div key={`${dataset.pixelId}:${event.eventName}`} className="grid grid-cols-5 gap-2 border-t border-gray-100 dark:border-white/5 px-2 py-1.5 text-[10px] text-gray-700 dark:text-gray-300">
                          <span className="truncate" title={event.eventName}>{event.eventName}</span>
                          <span>{event.eventMatchQualityScore == null ? '—' : event.eventMatchQualityScore}</span>
                          <span>{event.eventCoveragePct == null ? '—' : `${event.eventCoveragePct}%`}</span>
                          <span>{event.eventIdDedupCoveragePct == null ? '—' : `${event.eventIdDedupCoveragePct}%`}</span>
                          <span>{event.dataFreshness || '—'}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                      {dataset.error || 'Meta has not returned per-event quality data for this dataset yet.'}
                    </p>
                  )}
                </div>
              ))}
              {(!healthMetrics?.metaDatasetQualityDestinations || healthMetrics.metaDatasetQualityDestinations.length === 0) && (
                <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                  {healthMetrics?.metaDatasetQuality?.error || 'Configure CAPI destinations to load Meta Dataset Quality metrics.'}
                </p>
              )}
            </div>
          </div>

          {/* Card: Live Test Event Verification */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
              <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <Play className="w-4 h-4 text-emerald-500" />
                Live Event Verification
              </h4>
              <button
                onClick={handleSendTestEvent}
                disabled={simulating}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                {simulating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3 h-3" />}
                {simulating ? 'Sending...' : 'Test Event'}
              </button>
            </div>

            <CustomSelect
              size="sm"
              searchable
              value={selectedTestEvent}
              onChange={(value: any) => setSelectedTestEvent(String(value?.target?.value ?? value))}
              options={testEventOptions}
              placeholder="Select event to test"
            />
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Sends a synthetic event using the configured Meta Test Event Code, without customer data. Open <strong>Meta Events Manager &gt; Test Events</strong> to verify delivery.
            </p>
          </div>

          {/* Card: Real-time Conversion Log Inspector */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-violet-500" />
                <h4 className="text-xs font-bold text-gray-900 dark:text-white">Recent Conversion Logs</h4>
              </div>
              <button
                onClick={fetchLogs}
                disabled={loadingLogs}
                className="text-[11px] text-violet-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingLogs ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="space-y-2 max-h-[440px] overflow-y-auto">
              {logs.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">
                  No conversion logs recorded yet. Events will appear here as visitors interact with your pages.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-gray-900 dark:text-white flex items-center gap-1.5">
                        {log.eventName}
                        {log.platform && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-violet-500/10 text-violet-600 border border-violet-500/20 font-bold uppercase">
                            {log.platform}
                          </span>
                        )}
                        {log.isBotFiltered && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            Bot Suppressed
                          </span>
                        )}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                        log.capiFired ? 'bg-emerald-500/10 text-emerald-500' : 'bg-gray-500/10 text-gray-400'
                      }`}>
                        {log.capiFired ? 'CAPI Sent' : log.capiStatus || 'Local Hit'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10.5px] text-gray-400 font-mono">
                      <span className="truncate max-w-[150px]">ID: {log.eventId}</span>
                      <span>{log.capiLatencyMs ? `${log.capiLatencyMs}ms` : ''}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Side Drawer for Checkbox Selection of All 18 Standard Events */}
      <PixelEventsDrawer
        isOpen={isEventsDrawerOpen}
        onClose={() => setIsEventsDrawerOpen(false)}
        events={events}
        setEvents={setEvents}
        trackPageViews={trackPageViews}
        setTrackPageViews={setTrackPageViews}
      />
    </div>
  );
}
