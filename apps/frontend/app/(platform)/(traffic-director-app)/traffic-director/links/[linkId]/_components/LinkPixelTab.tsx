"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Activity,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getDirectApiHost, buildPixelScriptUrl } from '@/lib/domains';
import { INTEGRATION_MODE_SPECS, resolveLinkIntegrationMode } from '@/lib/integration-modes';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';
import CustomSelect from '@/components/ui/CustomSelect';
import PixelEventsDrawer, {
  type CapiDestinationState,
  DEFAULT_EXPERT_EVENTS,
  type DrawerSection,
  META_STANDARD_EVENTS,
} from './PixelEventsDrawer';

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

interface PixelEventBreakdownItem {
  eventName: string;
  totalCount: number;
  metaCount: number;
  googleCount: number;
  browserCount: number;
  capiCount: number;
  botSuppressedCount: number;
  matchSignalPct: number;
  dedupRatePct: number;
  lastSeenAt: string | null;
  metaReportedCount: number | null;
  metaEmqScore: number | null;
  metaCoveragePct: number | null;
  metaDedupPct: number | null;
  metaFreshness: string | null;
}

interface PixelHealthMetrics {
  eventMatchSignalCoveragePct: number;
  deduplicationRatePct: number;
  dataFreshnessMs: number | null;
  eventCoveragePct: number;
  eventsReceived: number;
  platformSummary?: {
    meta: {
      pixelId: string | null;
      totalEvents: number;
      browserEvents: number;
      capiEvents: number;
      metaDirectTotalEvents: number;
    };
    google: {
      conversionId: string | null;
      totalEvents: number;
      gtagDispatchedEvents: number;
    };
  };
  eventBreakdown?: PixelEventBreakdownItem[];
  connectedForms?: Array<{
    id: string;
    title: string;
    slug: string;
    formCode: string | null;
    isActive: boolean;
    eventName: string;
    submissionsCount: number;
    viewsCount: number;
  }>;
  formConversionsSummary?: {
    totalConnectedForms: number;
    totalFormSubmissions: number;
    formPixelEventsCount: number;
    formCapiSentCount: number;
    lastFormConversionAt: string | null;
  };
  metaDatasetQuality?: {
    status: 'available' | 'unavailable';
    apiVersion: string;
    events: MetaDatasetQualityEvent[];
    metaStatsStatus?: 'available' | 'unavailable';
    metaStatsEvents?: Array<{ eventName: string; count: number }>;
    metaTotalEvents?: number;
    error?: string;
  };
  metaDatasetQualityDestinations?: Array<{
    pixelId: string;
    status: 'available' | 'unavailable';
    apiVersion: string;
    events: MetaDatasetQualityEvent[];
    metaStatsStatus?: 'available' | 'unavailable';
    metaStatsEvents?: Array<{ eventName: string; count: number }>;
    metaTotalEvents?: number;
    error?: string;
  }>;
}

export default function LinkPixelTab({ linkId, linkData, onUpdated }: LinkPixelTabProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);

  // Auto-Save Lifecycle & Indicator State
  type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const isInitialLoad = useRef(true);
  const suppressNextAutoSaveRef = useRef(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef(false);

  // Platform Execution Mode ('meta' | 'google' | 'both')
  const [activePlatform, setActivePlatform] = useState<'meta' | 'google' | 'both'>('both');

  // ─── Meta Ads Form State ──────────────────────────────────────────────────
  const [masterPixelId, setMasterPixelId] = useState('');
  const [backupPixelIds, setBackupPixelIds] = useState<string[]>([]);
  const [newBackupId, setNewBackupId] = useState('');
  const [capiToken, setCapiToken] = useState('');
  const [hasCapiToken, setHasCapiToken] = useState(false);
  const [masterCapiEventNames, setMasterCapiEventNames] = useState<string[]>(['*']);
  const [capiSendAllEvents, setCapiSendAllEvents] = useState(true);
  const [capiUserDataFields, setCapiUserDataFields] = useState<string[]>(['*']);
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
  const [autoInjectPixel, setAutoInjectPixel] = useState(true);
  const [copiedPixelScript, setCopiedPixelScript] = useState(false);
  const [copiedTopS2S, setCopiedTopS2S] = useState(false);
  const [showCheckoutPixel, setShowCheckoutPixel] = useState(false);
  const [events, setEvents] = useState<any[]>([]);

  // Side Menu Drawer State
  const [isEventsDrawerOpen, setIsEventsDrawerOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState<DrawerSection>('pixels_capi');

  // Logs & Diagnostics
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [healthMetrics, setHealthMetrics] = useState<PixelHealthMetrics | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [selectedTestEvent, setSelectedTestEvent] = useState('Lead');
  const [testIncludeSampleMatch, setTestIncludeSampleMatch] = useState(true);
  const [testValue, setTestValue] = useState('49.99');
  const [testCurrency, setTestCurrency] = useState('USD');
  const [lastTestResult, setLastTestResult] = useState<any | null>(null);
  const [copiedS2S, setCopiedS2S] = useState(false);

  // New Event Modal / Input State (inside Side Menu)
  const [newEventName, setNewEventName] = useState('Purchase');
  const [newTriggerType, setNewTriggerType] = useState('auto_intent');
  const [newSelector, setNewSelector] = useState('');
  const [newUrlPattern, setNewUrlPattern] = useState('thankyou.html');
  const [newEventValueKey, setNewEventValueKey] = useState('amount');
  const [newCurrency, setNewCurrency] = useState('INR');
  const [newCustomEventName, setNewCustomEventName] = useState('');
  const [isAddingEvent, setIsAddingEvent] = useState(false);

  const openSideMenu = (section: DrawerSection = 'pixels_capi', openCustomBuilder = false) => {
    setDrawerSection(section);
    if (openCustomBuilder) {
      setIsAddingEvent(true);
    }
    setIsEventsDrawerOpen(true);
  };

  const fetchPixelConfig = async () => {
    try {
      setLoading(true);
      isInitialLoad.current = true;
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel`);
      const cfg = res.data?.data;
      if (cfg) {
        setActivePlatform(cfg.activePlatform || 'both');
        // Meta
        setMasterPixelId(cfg.masterPixelId || '');
        setBackupPixelIds(cfg.backupPixelIds || []);
        const savedCapiDestinations = cfg.capiDestinations || [];
        setCapiDestinations(
          (cfg.backupPixelIds || []).map((pixelId: string) => {
            const destination = savedCapiDestinations.find((item: any) => item.pixelId === pixelId);
            return {
              pixelId,
              accessToken: '',
              hasAccessToken: Boolean(destination?.hasAccessToken),
              accessTokenMasked: destination?.accessTokenMasked || '',
              testEventCode: destination?.testEventCode || '',
              hasTestEventCode: Boolean(destination?.hasTestEventCode),
              eventNames: destination?.eventNames?.length ? destination.eventNames : ['*'],
              enabled: Boolean(destination?.enabled),
            };
          })
        );
        setMasterCapiEventNames(cfg.masterCapiEventNames?.length ? cfg.masterCapiEventNames : ['*']);
        setCapiSendAllEvents(cfg.capiSendAllEvents !== false);
        setCapiUserDataFields(Array.isArray(cfg.capiUserDataFields) && cfg.capiUserDataFields.length > 0 ? cfg.capiUserDataFields : ['*']);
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
        setAutoInjectPixel(cfg.autoInjectPixel !== false);
        setEvents(cfg.events || []);
      } else {
        setEnableCapi(true);
        setFireOnBots(false);
        setTrackPageViews(true);
        setTrackOutbound(true);
        setAutoInjectPixel(true);
        setEnableGoogleEnhancedConversions(true);
        setEnableGoogleConsentMode(true);
        setEvents(DEFAULT_EXPERT_EVENTS);
      }
    } catch {
      setEvents((prev) => (prev.length > 0 ? prev : DEFAULT_EXPERT_EVENTS));
    } finally {
      suppressNextAutoSaveRef.current = true;
      setLoading(false);
      setSaveStatus('saved');
    }
  };

  const fetchLogs = async () => {
    try {
      setLoadingLogs(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel/logs?limit=30`);
      setLogs(res.data?.data || []);
    } catch {
    } finally {
      setLoadingLogs(false);
    }
  };

  const fetchHealthMetrics = async () => {
    try {
      setLoadingHealth(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/pixel/health`);
      setHealthMetrics(res.data?.data || null);
    } catch {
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
        enabled: false,
      },
    ]);
    setNewBackupId('');
  };

  const handleRemoveBackupPixel = (idToRemove: string) => {
    setBackupPixelIds(backupPixelIds.filter((id) => id !== idToRemove));
    setCapiDestinations(capiDestinations.filter((destination) => destination.pixelId !== idToRemove));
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
      isEnabled: true,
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
      if (!hasMeta && !hasGoogle) return false;
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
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
        masterPixelId: masterPixelId.trim() || undefined,
        backupPixelIds,
        capiToken: capiToken.trim() || undefined,
        masterCapiEventNames,
        capiSendAllEvents,
        capiUserDataFields,
        capiDestinations: capiDestinations.map(({ pixelId, accessToken, testEventCode, eventNames, enabled }) => ({
          pixelId,
          accessToken: accessToken.trim() || undefined,
          testEventCode: testEventCode.trim() || undefined,
          eventNames,
          enabled,
        })),
        testEventCode: testEventCode.trim() || null,
        enableCapi,
        enableLdu,
        googleConversionId: googleConversionId.trim() || undefined,
        googleConversionLabels,
        enableGoogleEnhancedConversions,
        enableGoogleConsentMode,
        googleDefaultConsent,
        fireOnBots,
        trackPageViews,
        trackOutbound,
        autoInjectPixel,
        events,
      });

      setSaveStatus('saved');
      const hadNewToken = Boolean(capiToken) || capiDestinations.some((destination) => Boolean(destination.accessToken));
      if (capiToken) {
        suppressNextAutoSaveRef.current = true;
        setHasCapiToken(true);
        setCapiToken('');
      }
      if (capiDestinations.some((destination) => destination.accessToken)) {
        suppressNextAutoSaveRef.current = true;
        setCapiDestinations((current) =>
          current.map((destination) => ({
            ...destination,
            hasAccessToken: destination.hasAccessToken || Boolean(destination.accessToken),
            accessTokenMasked: destination.accessToken
              ? `••••${destination.accessToken.slice(-4)}`
              : destination.accessTokenMasked,
            hasTestEventCode: destination.hasTestEventCode || Boolean(destination.testEventCode),
            accessToken: '',
          }))
        );
      } else if (capiDestinations.some((destination) => !destination.hasTestEventCode && Boolean(destination.testEventCode))) {
        suppressNextAutoSaveRef.current = true;
        setCapiDestinations((current) =>
          current.map((destination) => ({
            ...destination,
            hasTestEventCode: destination.hasTestEventCode || Boolean(destination.testEventCode),
          }))
        );
      }
      if (hadNewToken || isManual) {
        fetchHealthMetrics();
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
    if (loading) return;
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      suppressNextAutoSaveRef.current = false;
      return;
    }
    if (suppressNextAutoSaveRef.current) {
      suppressNextAutoSaveRef.current = false;
      return;
    }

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
    capiSendAllEvents,
    capiUserDataFields,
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
    autoInjectPixel,
    events,
  ]);

  const handleSendTestEvent = async () => {
    const hasTestableDestination =
      (hasCapiToken && Boolean(testEventCode.trim())) ||
      capiDestinations.some(
        (destination) =>
          destination.enabled &&
          (destination.hasAccessToken || Boolean(destination.accessToken.trim())) &&
          (destination.hasTestEventCode || Boolean(destination.testEventCode.trim()))
      );
    if (!masterPixelId || activePlatform === 'google' || !enableCapi || !hasTestableDestination) {
      toast.error('Enable CAPI, save an Access Token, and enter your Meta Test Event Code first');
      return;
    }

    try {
      setSimulating(true);
      setLastTestResult(null);
      const parsedVal = Number(testValue);
      const res = await api.post(`/api/v1/traffic-director/links/${linkId}/pixel/test`, {
        eventName: selectedTestEvent,
        testEventCode: testEventCode.trim() || undefined,
        saveTestEventCode: Boolean(testEventCode.trim()),
        includeSampleMatchData: testIncludeSampleMatch,
        value: Number.isFinite(parsedVal) && parsedVal >= 0 ? parsedVal : 0,
        currency: testCurrency.trim().toUpperCase() || 'USD',
      });

      setLastTestResult(res.data || null);
      if (res.data?.success) {
        if (res.data?.capiFired) {
          const targets = res.data?.destinationResults?.filter((item: any) => item.success && !item.skipped).length;
          toast.success(
            `Test event dispatched to ${targets || 1} CAPI destination${targets === 1 ? '' : 's'}. Check each dataset in Meta Events Manager.`
          );
        } else {
          toast.error('No configured CAPI destination received this event. Check event routing and Test Event Codes.');
        }
        fetchLogs();
        fetchHealthMetrics();
      } else {
        toast.error(res.data?.error || 'Test event failed');
      }
    } catch (err: any) {
      setLastTestResult(err.response?.data || { success: false, error: err.message });
      toast.error(err.response?.data?.error || 'Failed to dispatch test event');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return <AdaptiveSkeleton variant="form" rows={6} />;
  }

  const enabledEvents = events.filter((e) => e.isEnabled !== false);
  const enabledEventsCount = enabledEvents.length + (trackPageViews ? 1 : 0);
  const totalMetaPixels = (masterPixelId.trim() ? 1 : 0) + backupPixelIds.length;

  const testEventOptions = Array.from(
    new Set([...META_STANDARD_EVENTS.map((event) => event.name), ...events.map((event) => event.eventName).filter(Boolean)])
  ).map((eventName) => ({ value: eventName, label: eventName }));

  const freshnessLabel =
    healthMetrics?.dataFreshnessMs == null
      ? 'No events'
      : healthMetrics.dataFreshnessMs < 1000
        ? 'Just now'
        : healthMetrics.dataFreshnessMs < 60000
          ? `${Math.floor(healthMetrics.dataFreshnessMs / 1000)}s`
          : healthMetrics.dataFreshnessMs < 3600000
            ? `${Math.floor(healthMetrics.dataFreshnessMs / 60000)}m`
            : `${Math.floor(healthMetrics.dataFreshnessMs / 3600000)}h`;

  const resolvedMode = resolveLinkIntegrationMode(linkData).mode;
  const modeSpec = INTEGRATION_MODE_SPECS[resolvedMode];
  const apiOrigin = `https://${getDirectApiHost()}`;
  const pixelScriptUrl = buildPixelScriptUrl(linkData?.slug || linkId, getDirectApiHost());
  const pixelScriptTag = `<script src="${pixelScriptUrl}" async></script>`;
  const s2sPostbackUrl = `${apiOrigin}/r/postback/${encodeURIComponent(linkData?.slug || linkId)}?event=Purchase&value=49.99&currency=USD&click_id={click_id}`;

  const copyPixelScriptTag = () => {
    navigator.clipboard.writeText(pixelScriptTag);
    setCopiedPixelScript(true);
    toast.success('Universal Async Pixel Script copied!');
    setTimeout(() => setCopiedPixelScript(false), 2000);
  };

  const copyTopS2SUrl = () => {
    navigator.clipboard.writeText(s2sPostbackUrl);
    setCopiedTopS2S(true);
    toast.success('S2S Conversion Postback URL copied!');
    setTimeout(() => setCopiedTopS2S(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Mode-Aware Pixel & CAPI Guidance Strip */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-500/10 via-white to-emerald-500/10 dark:from-violet-950/40 dark:via-zinc-900 dark:to-emerald-950/20 border border-violet-200/80 dark:border-violet-800/40 space-y-3 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-600/10 text-violet-700 dark:text-violet-300 border border-violet-500/20">
                {modeSpec.label}
              </span>
              <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                {modeSpec.pixelGuidanceTitle}
              </h4>
            </div>
            <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed max-w-3xl">
              {modeSpec.pixelGuidanceBody}
            </p>
          </div>

          {modeSpec.usesBrowserPixelAutoInject && (
            <button
              type="button"
              onClick={() => setAutoInjectPixel((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 shrink-0 transition cursor-pointer ${
                autoInjectPixel
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-gray-100 dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${autoInjectPixel ? 'bg-emerald-500' : 'bg-gray-400'}`} />
              <span>Auto-Inject on Target: {autoInjectPixel ? 'ON' : 'OFF'}</span>
            </button>
          )}
        </div>

        {/* Target Website & Thank-You Page Browser Pixel Script (Always shown for every mode) */}
        {(modeSpec.isPixelOnly || modeSpec.usesBrowserPixelAutoInject) && (
          <div className="space-y-1.5 pt-1">
            {!modeSpec.isPixelOnly && (
              <div className="text-[11px] font-semibold text-gray-800 dark:text-zinc-200">
                Target Website &amp; Thank-You Page Script{' '}
                <span className="font-normal text-gray-500 dark:text-zinc-400">
                  (Paste in &lt;head&gt; of your external Target website or Thank-You page — never on Safe Page)
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-zinc-950 text-emerald-300 border border-white/10 font-mono text-[11px] overflow-x-auto whitespace-nowrap select-all">
                {pixelScriptTag}
              </code>
              <button
                type="button"
                onClick={copyPixelScriptTag}
                className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer"
              >
                {copiedPixelScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPixelScript ? 'Copied' : 'Copy Pixel Script'}</span>
              </button>
            </div>
          </div>
        )}

        {/* smart_link: lead with S2S Postback URL + browser Pixel option for owned Target / Checkout / Thank-You pages */}
        {resolvedMode === 'smart_link' && (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-zinc-950 text-sky-300 border border-white/10 font-mono text-[11px] overflow-x-auto whitespace-nowrap select-all">
                {s2sPostbackUrl}
              </code>
              <button
                type="button"
                onClick={copyTopS2SUrl}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer"
              >
                {copiedTopS2S ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTopS2S ? 'Copied Postback' : 'Copy S2S Postback'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-gray-800 dark:text-zinc-200">
                Own Target / Checkout / Thank-You Page?{' '}
                <span className="font-normal text-gray-500 dark:text-zinc-400">
                  (Paste in &lt;head&gt; of your Target website to fire Meta Pixel, CAPI &amp; Google events)
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-lg bg-zinc-950 text-emerald-300 border border-white/10 font-mono text-[11px] overflow-x-auto whitespace-nowrap select-all">
                  {pixelScriptTag}
                </code>
                <button
                  type="button"
                  onClick={copyPixelScriptTag}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer"
                >
                  {copiedPixelScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPixelScript ? 'Copied' : 'Copy Pixel Script'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Column 1 & 2: Live Updates, Pixel Status, Applied Rules & Events Overview ─── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Configured Pixels & Conversions API Status */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-violet-500" />
                  Connected Pixels &amp; Conversions API Status
                </h4>
                <p className="text-[11px] text-gray-500">
                  Live summary of added Meta Pixels, CAPI token destinations, and Google Tag setup
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openSideMenu('pixels_capi')}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Configure Pixels &amp; Events
                </button>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3">
                <p className="text-[10px] text-gray-500">Meta Pixels Added</p>
                <p className="mt-1 text-sm font-bold text-gray-900 dark:text-white">
                  {totalMetaPixels} {totalMetaPixels === 1 ? 'Pixel' : 'Pixels'}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3">
                <p className="text-[10px] text-gray-500">Server-Side CAPI</p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    enableCapi && hasCapiToken
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {!enableCapi ? 'Disabled' : hasCapiToken ? 'Active' : 'Token Missing'}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3">
                <p className="text-[10px] text-gray-500">Google Tag (gtag)</p>
                <p className="mt-1 text-sm font-bold text-gray-900 dark:text-white truncate">
                  {googleConversionId.trim() ? googleConversionId.trim() : 'Not Added'}
                </p>
              </div>
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3">
                <p className="text-[10px] text-gray-500">Test Event Code</p>
                <p className="mt-1 text-sm font-bold font-mono text-gray-900 dark:text-white truncate">
                  {testEventCode.trim() ? testEventCode.trim() : 'None'}
                </p>
              </div>
            </div>

            {/* Detailed Pixel List */}
            <div className="space-y-2">
              {masterPixelId.trim() ? (
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-gray-900 dark:text-white">
                          {masterPixelId.trim()}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400">
                          Master Pixel
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-200/70 dark:bg-zinc-700 text-gray-700 dark:text-gray-300">
                          CAPI Events: {capiSendAllEvents ? 'All (*)' : (masterCapiEventNames.join(', ') || '*')}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                          {capiUserDataFields.includes('*') ? 'Max-EMQ (All 16)' : `${capiUserDataFields.length} Signals`}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {hasCapiToken ? 'AES-256 Vault Token Active' : 'Browser fbevents.js only (no CAPI token)'}
                        {enableLdu ? ' · LDU/CCPA Enabled' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSideMenu('pixels_capi')}
                    className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    Configure
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-gray-300 dark:border-zinc-700 text-center space-y-2">
                  <p className="text-xs text-gray-500">No Master Meta Pixel ID added yet.</p>
                  <button
                    type="button"
                    onClick={() => openSideMenu('pixels_capi')}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add Meta Pixel in Side Menu
                  </button>
                </div>
              )}

              {capiDestinations.map((dest) => (
                <div
                  key={dest.pixelId}
                  className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        dest.enabled && dest.hasAccessToken ? 'bg-emerald-500' : 'bg-violet-400'
                      }`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-gray-900 dark:text-white">{dest.pixelId}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-200/70 dark:bg-zinc-700 text-gray-700 dark:text-gray-300">
                          Backup Pixel
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            dest.enabled && (dest.hasAccessToken || dest.accessToken)
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-gray-500/10 text-gray-500'
                          }`}
                        >
                          {dest.enabled && (dest.hasAccessToken || dest.accessToken) ? 'CAPI Active' : 'Browser Only'}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Events: {dest.eventNames.join(', ') || '*'}
                        {dest.testEventCode ? ` · Test Code: ${dest.testEventCode}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSideMenu('pixels_capi')}
                    className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    Edit CAPI
                  </button>
                </div>
              ))}

              {googleConversionId.trim() && (
                <div className="p-3 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-gray-900 dark:text-white">
                          {googleConversionId.trim()}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                          Google gtag.js
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Enhanced Conversions: {enableGoogleEnhancedConversions ? 'ON' : 'OFF'} · Consent Mode v2:{' '}
                        {enableGoogleConsentMode ? `ON (${googleDefaultConsent})` : 'OFF'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openSideMenu('google')}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Configure
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Connected 180 Forms & Live Form Conversions */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  Connected Forms &amp; Lead Conversions ({healthMetrics?.formConversionsSummary?.totalConnectedForms ?? 0})
                </h4>
                <p className="text-[11px] text-gray-500">
                  Every submission on a connected 180 Form automatically fires &amp; counts here in Pixel Manager
                </p>
              </div>
              <Link
                href="/forms"
                className="px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Connect Form
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-2.5">
                <span className="block text-[10px] text-gray-500">Forms Connected</span>
                <strong className="text-sm text-gray-900 dark:text-white">
                  {healthMetrics?.formConversionsSummary?.totalConnectedForms ?? 0}
                </strong>
              </div>
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-2.5">
                <span className="block text-[10px] text-gray-500">Form Submissions</span>
                <strong className="text-sm text-gray-900 dark:text-white">
                  {healthMetrics?.formConversionsSummary?.totalFormSubmissions ?? 0}
                </strong>
              </div>
              <div className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-2.5">
                <span className="block text-[10px] text-gray-500">CAPI Dispatched</span>
                <strong className="text-sm text-emerald-600 dark:text-emerald-400">
                  {healthMetrics?.formConversionsSummary?.formCapiSentCount ?? 0} / {healthMetrics?.formConversionsSummary?.formPixelEventsCount ?? 0}
                </strong>
              </div>
            </div>

            {healthMetrics?.connectedForms && healthMetrics.connectedForms.length > 0 ? (
              <div className="space-y-2">
                {healthMetrics.connectedForms.map((cf) => (
                  <div
                    key={cf.id}
                    className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-gray-900 dark:text-white truncate">{cf.title}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-zinc-700 text-gray-700 dark:text-gray-300">
                          #{cf.formCode || cf.slug}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400">
                          Event: {cf.eventName}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {cf.submissionsCount} submission{cf.submissionsCount === 1 ? '' : 's'} · {cf.viewsCount} views ·{' '}
                        {cf.isActive ? 'Live' : 'Draft'}
                      </p>
                    </div>
                    <Link
                      href={`/forms/${cf.id}`}
                      className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 shrink-0"
                    >
                      <span>Open Form</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-zinc-800 text-center text-xs text-gray-500">
                No forms connected to this project yet. Open or create a form in 180 Forms and select this project link to count form fills here automatically.
              </div>
            )}
          </div>

          {/* Active Conversion Events & Triggers */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  Current Armed Events &amp; Triggers ({enabledEventsCount})
                </h4>
                <p className="text-[11px] text-gray-500">
                  Active conversion events currently dispatched to Meta &amp; Google Ads
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openSideMenu('protection_events')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition flex items-center gap-1 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Standard Events Menu
                </button>
                <button
                  type="button"
                  onClick={() => openSideMenu('protection_events', true)}
                  className="px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/60 transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Trigger
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {trackPageViews && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40 text-xs">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">PageView</span>
                      <span className="ml-2 text-[10.5px] text-emerald-700 dark:text-emerald-300 font-mono">
                        Trigger: auto (page load &amp; SPA route change)
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Active
                  </span>
                </div>
              )}

              {events.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-400 space-y-2">
                  <p>No conversion event rules configured yet.</p>
                  <button
                    type="button"
                    onClick={() => openSideMenu('protection_events')}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Select Events in Side Menu
                  </button>
                </div>
              ) : (
                events.map((evt, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-gray-900 dark:text-white">{evt.eventName}</span>
                        <span className="ml-2 text-[10.5px] text-gray-400 font-mono">
                          Trigger: {evt.triggerType}
                          {evt.urlPattern
                            ? ` (Pattern: ${evt.urlPattern}${evt.eventValueKey ? `, Key: ?${evt.eventValueKey}=...` : ''}${evt.currency ? ` [${evt.currency}]` : ''})`
                            : evt.selector
                              ? ` (${evt.selector})`
                              : evt.currency
                                ? ` [${evt.currency}]`
                                : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveEvent(idx)}
                      className="text-gray-400 hover:text-rose-500 transition cursor-pointer shrink-0"
                      aria-label={`Remove ${evt.eventName} event`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Events Breakdown & Meta/Google Telemetry Table */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-violet-500" />
                  Events Breakdown &amp; Platform Telemetry (30d)
                </h4>
                <p className="text-[11px] text-gray-500">
                  Browser Pixel, Server CAPI, Meta Graph API, and Google gtag event metrics
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {healthMetrics?.platformSummary?.meta && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300">
                    Meta: {healthMetrics.platformSummary.meta.browserEvents} browser · {healthMetrics.platformSummary.meta.capiEvents} CAPI
                  </span>
                )}
                {healthMetrics?.platformSummary?.google && (healthMetrics.platformSummary.google.totalEvents > 0 || googleConversionId.trim()) && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    Google: {healthMetrics.platformSummary.google.gtagDispatchedEvents} gtag
                  </span>
                )}
                <button
                  type="button"
                  onClick={fetchHealthMetrics}
                  disabled={loadingHealth}
                  className="text-[11px] text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingHealth ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {(!healthMetrics?.eventBreakdown || healthMetrics.eventBreakdown.length === 0) ? (
              <div className="py-6 text-center text-xs text-gray-400">
                No event telemetry recorded yet. Events fire automatically once visitors land on pages with your async pixel script.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                      <th className="py-2.5 px-3">Event</th>
                      <th className="py-2.5 px-3">Browser</th>
                      <th className="py-2.5 px-3">Server CAPI</th>
                      <th className="py-2.5 px-3">Google gtag</th>
                      <th className="py-2.5 px-3">Meta API</th>
                      <th className="py-2.5 px-3">Match / EMQ</th>
                      <th className="py-2.5 px-3">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {healthMetrics.eventBreakdown.map((row) => (
                      <tr key={row.eventName} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40">
                        <td className="py-2.5 px-3 font-bold text-gray-900 dark:text-white">
                          <div className="flex items-center gap-1.5">
                            <span>{row.eventName}</span>
                            {row.botSuppressedCount > 0 && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                {row.botSuppressedCount} bot filtered
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-gray-700 dark:text-gray-300">{row.browserCount}</td>
                        <td className="py-2.5 px-3 font-mono text-emerald-600 dark:text-emerald-400">{row.capiCount}</td>
                        <td className="py-2.5 px-3 font-mono text-gray-700 dark:text-gray-300">{row.googleCount}</td>
                        <td className="py-2.5 px-3 font-mono text-violet-600 dark:text-violet-400">
                          {row.metaReportedCount != null ? row.metaReportedCount : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-gray-600 dark:text-gray-300">
                          {row.metaEmqScore != null
                            ? `${row.metaEmqScore}/10 EMQ`
                            : `${row.matchSignalPct}% signal`}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-gray-500 whitespace-nowrap">
                          {row.lastSeenAt ? new Date(row.lastSeenAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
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
                { label: 'Local configured-event coverage', value: `${healthMetrics?.eventCoveragePct ?? 0}%` },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800 p-3"
                >
                  <p className="text-[10px] text-gray-500">{metric.label}</p>
                  <p className="mt-1 text-sm font-bold text-gray-900 dark:text-white">{metric.value}</p>
                </div>
              ))}
            </div>
            <p className="text-[10px] leading-relaxed text-gray-500">
              Local estimates from the last 30 days ({healthMetrics?.eventsReceived || 0} events); these are not Meta’s official quality scores.
            </p>
            <div className="border-t border-gray-100 dark:border-white/5 pt-3 space-y-2">
              <p className="text-[11px] font-semibold text-gray-800 dark:text-gray-200">
                Meta-reported metrics by dataset and event
              </p>
              {(healthMetrics?.metaDatasetQualityDestinations || []).map((dataset) => (
                <div key={dataset.pixelId} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-gray-600 dark:text-gray-400">{dataset.pixelId}</span>
                    <div className="flex items-center gap-2">
                      {dataset.metaStatsStatus === 'available' && (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {dataset.metaTotalEvents ?? 0} Meta API events
                        </span>
                      )}
                      <span className="text-[10px] text-gray-500">{dataset.apiVersion}</span>
                    </div>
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
                        <div
                          key={`${dataset.pixelId}:${event.eventName}`}
                          className="grid grid-cols-5 gap-2 border-t border-gray-100 dark:border-white/5 px-2 py-1.5 text-[10px] text-gray-700 dark:text-gray-300"
                        >
                          <span className="truncate" title={event.eventName}>
                            {event.eventName}
                          </span>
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
              {(!healthMetrics?.metaDatasetQualityDestinations ||
                healthMetrics.metaDatasetQualityDestinations.length === 0) && (
                <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
                  {healthMetrics?.metaDatasetQuality?.error || 'Configure CAPI destinations to load Meta Dataset Quality metrics.'}
                </p>
              )}
            </div>
          </div>

          {/* Card: Live Server Event Verification (Test Event Code Console) */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Play className="w-4 h-4 text-emerald-500" />
                  Test Server Events (CAPI)
                </h4>
                <p className="text-[10.5px] text-gray-500">
                  Verify Server CAPI directly via Meta Test Event Code
                </p>
              </div>
              <button
                type="button"
                onClick={handleSendTestEvent}
                disabled={simulating}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                {simulating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3 h-3" />}
                {simulating ? 'Sending...' : 'Send Test'}
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[10.5px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  Meta Test Event Code
                </label>
                <input
                  type="text"
                  value={testEventCode}
                  onChange={(e) => setTestEventCode(e.target.value)}
                  placeholder="e.g. TEST12345 (from Events Manager -> Test Events)"
                  className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <CustomSelect
                size="sm"
                searchable
                value={selectedTestEvent}
                onChange={(value: any) => setSelectedTestEvent(String(value?.target?.value ?? value))}
                options={testEventOptions}
                placeholder="Select event to test"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={testValue}
                  onChange={(e) => setTestValue(e.target.value)}
                  placeholder="Value (49.99)"
                  className="px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white"
                />
                <input
                  type="text"
                  value={testCurrency}
                  onChange={(e) => setTestCurrency(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="Currency (USD)"
                  className="px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-[11px] text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testIncludeSampleMatch}
                  onChange={(e) => setTestIncludeSampleMatch(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-emerald-600"
                />
                <span>Include sample Max-EMQ match signals (em, ph, external_id, geo, ip)</span>
              </label>
            </div>

            {lastTestResult && (
              <div
                className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                  lastTestResult.capiFired
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{lastTestResult.capiFired ? 'Meta Graph API Accepted' : 'Dispatch Error'}</span>
                  {lastTestResult.latencyMs != null && <span className="font-mono">{lastTestResult.latencyMs}ms</span>}
                </div>
                {lastTestResult.eventId && (
                  <p className="font-mono text-[10px] truncate">Event ID: {lastTestResult.eventId}</p>
                )}
                {Array.isArray(lastTestResult.userDataKeysSent) && lastTestResult.userDataKeysSent.length > 0 && (
                  <p className="font-mono text-[10px] break-all">
                    Match keys sent: {lastTestResult.userDataKeysSent.join(', ')}
                  </p>
                )}
                {Array.isArray(lastTestResult.destinationResults) &&
                  lastTestResult.destinationResults.map((d: any, idx: number) => (
                    <div key={idx} className="font-mono text-[10px]">
                      Pixel {d.pixelId}: {d.capiFired ? `OK (${d.eventsReceived || 1} received)` : d.error || 'Skipped'}
                    </div>
                  ))}
                {lastTestResult.error && !lastTestResult.destinationResults?.length && (
                  <p className="text-[10.5px]">{lastTestResult.error}</p>
                )}
              </div>
            )}

            <p className="text-[10.5px] text-gray-500 leading-relaxed">
              No manual checkboxes in Meta Events Manager setup are required. Open{' '}
              <strong>Meta Events Manager &gt; Test Events</strong> to inspect incoming server events live.
            </p>

            {/* Server-Only S2S Checkout Webhook Snippet */}
            {linkData?.slug && (
              <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-gray-800 dark:text-gray-200">
                    Server-Only Checkout / CRM Webhook (/postback/:slug)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://api.your-domain.com';
                      const snippet = `POST ${origin}/postback/${linkData.slug}\nContent-Type: application/json\n\n{\n  "click_id": "{click_id}",\n  "order_id": "{order_id}",\n  "event": "Purchase",\n  "payout": 99.00,\n  "currency": "INR",\n  "email": "{customer_email}",\n  "phone": "{customer_phone}"\n}`;
                      navigator.clipboard?.writeText(snippet);
                      setCopiedS2S(true);
                      toast.success('S2S Postback webhook snippet copied!');
                      setTimeout(() => setCopiedS2S(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                  >
                    {copiedS2S ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedS2S ? 'Copied' : 'Copy S2S Payload'}
                  </button>
                </div>
                <pre className="p-2.5 rounded-xl bg-gray-950 text-emerald-300 font-mono text-[10px] overflow-x-auto leading-relaxed">
{`POST /postback/${linkData.slug}
{ "click_id": "{click_id}", "order_id": "{order_id}", "event": "Purchase", "payout": 99, "currency": "INR", "email": "{email}", "phone": "{phone}" }`}
                </pre>
              </div>
            )}
          </div>

          {/* Card: Real-time Conversion Log Inspector */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-violet-500" />
                <h4 className="text-xs font-bold text-gray-900 dark:text-white">Recent Conversion Logs</h4>
              </div>
              <button
                type="button"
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
                        {String(log.deliverySource || '').startsWith('form_') && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 font-bold">
                            {log.deliverySource === 'form_hybrid' ? 'Form Hybrid' : 'Form → CAPI'}
                          </span>
                        )}
                        {log.isBotFiltered && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            Bot Suppressed
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                          log.capiFired ? 'bg-emerald-500/10 text-emerald-500' : 'bg-gray-500/10 text-gray-400'
                        }`}
                      >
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

      {/* Unified Side Menu Drawer (Pixels, CAPI, Bot Protection, Standard & Custom Events, Google Ads) */}
      <PixelEventsDrawer
        isOpen={isEventsDrawerOpen}
        onClose={() => setIsEventsDrawerOpen(false)}
        activeSection={drawerSection}
        setActiveSection={setDrawerSection}
        masterPixelId={masterPixelId}
        setMasterPixelId={setMasterPixelId}
        backupPixelIds={backupPixelIds}
        newBackupId={newBackupId}
        setNewBackupId={setNewBackupId}
        onAddBackupPixel={handleAddBackupPixel}
        onRemoveBackupPixel={handleRemoveBackupPixel}
        capiToken={capiToken}
        setCapiToken={setCapiToken}
        hasCapiToken={hasCapiToken}
        showToken={showToken}
        setShowToken={setShowToken}
        masterCapiEventNames={masterCapiEventNames}
        setMasterCapiEventNames={setMasterCapiEventNames}
        capiSendAllEvents={capiSendAllEvents}
        setCapiSendAllEvents={setCapiSendAllEvents}
        capiUserDataFields={capiUserDataFields}
        setCapiUserDataFields={setCapiUserDataFields}
        capiDestinations={capiDestinations}
        setCapiDestinations={setCapiDestinations}
        testEventCode={testEventCode}
        setTestEventCode={setTestEventCode}
        enableCapi={enableCapi}
        setEnableCapi={setEnableCapi}
        enableLdu={enableLdu}
        setEnableLdu={setEnableLdu}
        googleConversionId={googleConversionId}
        setGoogleConversionId={setGoogleConversionId}
        leadLabel={leadLabel}
        setLeadLabel={setLeadLabel}
        purchaseLabel={purchaseLabel}
        setPurchaseLabel={setPurchaseLabel}
        enableGoogleEnhancedConversions={enableGoogleEnhancedConversions}
        setEnableGoogleEnhancedConversions={setEnableGoogleEnhancedConversions}
        enableGoogleConsentMode={enableGoogleConsentMode}
        setEnableGoogleConsentMode={setEnableGoogleConsentMode}
        googleDefaultConsent={googleDefaultConsent}
        setGoogleDefaultConsent={setGoogleDefaultConsent}
        fireOnBots={fireOnBots}
        setFireOnBots={setFireOnBots}
        trackPageViews={trackPageViews}
        setTrackPageViews={setTrackPageViews}
        trackOutbound={trackOutbound}
        setTrackOutbound={setTrackOutbound}
        events={events}
        setEvents={setEvents}
        onRemoveEvent={handleRemoveEvent}
        isAddingEvent={isAddingEvent}
        setIsAddingEvent={setIsAddingEvent}
        newEventName={newEventName}
        setNewEventName={setNewEventName}
        newTriggerType={newTriggerType}
        setNewTriggerType={setNewTriggerType}
        newSelector={newSelector}
        setNewSelector={setNewSelector}
        newUrlPattern={newUrlPattern}
        setNewUrlPattern={setNewUrlPattern}
        newEventValueKey={newEventValueKey}
        setNewEventValueKey={setNewEventValueKey}
        newCurrency={newCurrency}
        setNewCurrency={setNewCurrency}
        newCustomEventName={newCustomEventName}
        setNewCustomEventName={setNewCustomEventName}
        onAddEvent={handleAddEvent}
        saveStatus={saveStatus}
      />
    </div>
  );
}
