"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { 
  BarChart3, Activity, ShieldCheck, ShieldAlert, Globe, Smartphone, Monitor, Tablet, 
  Bot, Cpu, Flame, Clock, RefreshCw, Download, Calendar, Filter, ArrowUpRight, 
  ArrowDownRight, Layers, ExternalLink, Check, Copy, ChevronDown, Sparkles, X, Search, 
  Zap, Eye, Compass, MousePointerClick, Shield, HelpCircle
} from 'lucide-react';
import { 
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from 'recharts';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { LogoLoader, UniversalDateTimePicker, FeatureLock } from '@workspace/ui';
import { Drawer } from '@/components/ui/Drawer';
import CustomSelect from '@/components/ui/CustomSelect';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { useSubscription } from '@/lib/useSubscription';
import { ensureExternalUrl } from '@/lib/url';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';
import { fraudBadgeClass } from './analytics/AnalyticsForensicPanels';

const AnalyticsForensicPanels = dynamic(() => import('./analytics/AnalyticsForensicPanels'), {
  ssr: false,
  loading: () => <AdaptiveSkeleton variant="card-grid" cards={3} />,
});

const ForensicLogDrawer = dynamic(() => import('./analytics/ForensicLogDrawer'), {
  ssr: false,
  loading: () => <AdaptiveSkeleton variant="drawer" rows={6} />,
});

const StatisticsDimensionPanel = dynamic(() => import('./analytics/StatisticsDimensionPanel'), {
  ssr: false,
  loading: () => <AdaptiveSkeleton variant="card-grid" cards={3} />,
});

function getCountryFlag(code?: string | null): string {
  if (!code || typeof code !== 'string' || code.length !== 2) return '';
  const upper = code.toUpperCase();
  if (upper === 'XX' || upper === 'UN') return '';
  return upper;
}

interface LinkAnalyticsTabProps {
  linkId: string;
  linkData: any;
}

export default function LinkAnalyticsTab({ linkId, linkData }: LinkAnalyticsTabProps) {
  const { hasAdvancedAnalytics } = useSubscription();
  // State for Filters (Default to 'all' or 'today')
  const [timeRange, setTimeRange] = useState<'all' | 'today' | 'yesterday' | '24h' | '7d' | '30d' | 'this_month' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [routingAction, setRoutingAction] = useState<'all' | 'target_offer' | 'safe_page' | 'bot' | 'datacenter'>('all');
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [selectedAsn, setSelectedAsn] = useState<string>('');
  const [selectedGateway, setSelectedGateway] = useState<string>('');
  const [uniqueOnly, setUniqueOnly] = useState<boolean>(false);
  const [logSearch, setLogSearch] = useState<string>('');
  const [logsLimit, setLogsLimit] = useState<number>(50);
  const [extraBlockedAsns, setExtraBlockedAsns] = useState<string[]>([]);
  
  // Data state
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [logsTotal, setLogsTotal] = useState<number>(0);
  const [logsEndCursor, setLogsEndCursor] = useState<string | null>(null);
  const [hasMoreLogs, setHasMoreLogs] = useState<boolean>(false);
  const [loadingMoreLogs, setLoadingMoreLogs] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedLog, setSelectedLog] = useState<any>(null);

  // SWR Cache & scroll-loader refs
  const cacheRef = useRef<Map<string, { data: any; ts: number }>>(new Map());
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const logsSentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef<boolean>(false);

  const cacheKey = `${linkId}:${timeRange}:${customStartDate}:${customEndDate}:${selectedCountry}:${routingAction}:${selectedChannel}:${selectedAsn}:${selectedGateway}:${uniqueOnly}:${logSearch}:${logsLimit}`;

  const buildLogFilterParams = (extra: Record<string, any> = {}) => ({
    linkId,
    timeRange,
    startDate: timeRange === 'custom' ? customStartDate : undefined,
    endDate: timeRange === 'custom' ? customEndDate : undefined,
    country: selectedCountry || undefined,
    action: routingAction !== 'all' ? routingAction : undefined,
    trafficChannel: selectedChannel || undefined,
    asn: selectedAsn || undefined,
    integrationMethod: selectedGateway || undefined,
    uniqueOnly: uniqueOnly ? 'true' : undefined,
    search: logSearch.trim() || undefined,
    limit: logsLimit,
    useCursor: 'true',
    ...extra,
  });

  const fetchAnalytics = async (isBackground = false) => {
    if (!isBackground && !cacheRef.current.has(cacheKey)) {
      setLoading(true);
    }

    try {
      const params: any = { timeRange };
      if (timeRange === 'custom') {
        if (customStartDate) params.startDate = customStartDate;
        if (customEndDate) params.endDate = customEndDate;
      }
      if (selectedCountry) params.country = selectedCountry;
      if (routingAction !== 'all') params.routingAction = routingAction;
      if (selectedChannel) params.trafficChannel = selectedChannel;
      if (selectedAsn) params.asn = selectedAsn;
      if (selectedGateway) params.integrationMethod = selectedGateway;
      if (uniqueOnly) params.uniqueOnly = 'true';

      const [analyticsResult, logsResult] = await Promise.allSettled([
        api.get(`/api/v1/traffic-director/links/${linkId}/analytics`, { params }),
        api.get(`/api/v1/traffic-director/logs`, {
          params: buildLogFilterParams({ includeTotalCount: 'true' })
        })
      ]);

      const aData = analyticsResult.status === 'fulfilled' ? analyticsResult.value.data?.data : null;
      const logsPayload = logsResult.status === 'fulfilled' ? logsResult.value.data?.data : null;
      const lData: any[] = Array.isArray(logsPayload?.logs) ? logsPayload.logs : [];
      const lPageInfo = logsPayload?.pageInfo || null;
      const lTotal = Number(lPageInfo?.totalCount ?? logsPayload?.total ?? logsPayload?.pagination?.total ?? lData.length);

      if (aData) {
        setAnalyticsData(aData);
        if (logsPayload) {
          setLogsTotal(lTotal);
          if (isBackground) {
            setLogs((prev) => {
              if (prev.length === 0) return lData;
              const headMap = new Map(lData.map((r) => [r.id, r]));
              const prevIds = new Set(prev.map((r) => r.id));
              const newHead = lData.filter((r) => !prevIds.has(r.id));
              const updatedTail = prev.map((r) => headMap.get(r.id) || r);
              return [...newHead, ...updatedTail];
            });
            setLogsEndCursor((prevCursor) => prevCursor || lPageInfo?.endCursor || null);
          } else {
            setLogs(lData);
            setLogsEndCursor(lPageInfo?.endCursor || null);
            setHasMoreLogs(Boolean(lPageInfo?.hasNextPage));
          }
        }
        cacheRef.current.set(cacheKey, {
          data: {
            analytics: aData,
            logs: lData,
            total: lTotal,
            endCursor: lPageInfo?.endCursor || null,
            hasNextPage: Boolean(lPageInfo?.hasNextPage),
          },
          ts: Date.now()
        });
      } else if (analyticsResult.status === 'rejected') {
        throw analyticsResult.reason;
      }
    } catch (error: any) {
      console.error('Failed to fetch link analytics:', error);
      if (!isBackground) {
        toast.error('Failed to load analytics');
      }
    } finally {
      setLoading(false);
      setLogsLoading(false);
    }
  };

  const loadMoreLogs = async () => {
    if (loadingMoreRef.current || !hasMoreLogs || !logsEndCursor) return;
    loadingMoreRef.current = true;
    setLoadingMoreLogs(true);
    try {
      const res = await api.get(`/api/v1/traffic-director/logs`, {
        params: buildLogFilterParams({
          cursor: logsEndCursor,
          direction: 'forward',
          includeTotalCount: 'false',
        })
      });
      const payload = res.data?.data;
      const nextRows: any[] = Array.isArray(payload?.logs) ? payload.logs : [];
      const pageInfo = payload?.pageInfo || null;
      setLogs((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const uniqueNext = nextRows.filter((r) => !seen.has(r.id));
        return [...prev, ...uniqueNext];
      });
      setLogsEndCursor(pageInfo?.endCursor || null);
      setHasMoreLogs(Boolean(pageInfo?.hasNextPage && pageInfo?.endCursor));
    } catch (err) {
      console.error('Failed to lazy-load more logs:', err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMoreLogs(false);
    }
  };

  useEffect(() => {
    const sentinel = logsSentinelRef.current;
    if (!sentinel || !hasMoreLogs) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreLogs();
        }
      },
      {
        root: tableContainerRef.current,
        rootMargin: '250px',
        threshold: 0.01,
      }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreLogs, logsEndCursor, cacheKey]);

  useEffect(() => {
    // Reset pagination cursor whenever filters change & check SWR cache
    setLogsEndCursor(null);
    setHasMoreLogs(false);
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setAnalyticsData(cached.data.analytics);
      setLogs(cached.data.logs);
      setLogsTotal(cached.data.total ?? cached.data.logs?.length ?? 0);
      setLogsEndCursor(cached.data.endCursor ?? null);
      setHasMoreLogs(Boolean(cached.data.hasNextPage));
      setLoading(false);
      fetchAnalytics(true); // background revalidate
    } else {
      fetchAnalytics(false);
    }
  }, [cacheKey]);

  // Live Auto-Refresh (every 5 seconds)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchAnalytics(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, cacheKey]);

  // CSV Export
  const handleExportCSV = () => {
    if (!logs || logs.length === 0) {
      toast.error('No traffic log records to export');
      return;
    }

    const headers = [
      'Timestamp', 'Channel', 'Ad Network', 'Referrer Domain', 'Click ID Type', 'Click ID',
      'UTM Source', 'UTM Medium', 'UTM Campaign', 'UTM Content', 'UTM Term',
      'Unique', 'Fraud Score', 'IP Address',
      'Country', 'Region', 'City', 'Postal Code', 'ISP', 'ASN', 'Network Type',
      'Device', 'Device Model', 'OS', 'Browser', 'Screen', 'Network Speed', 'Landing Path',
      'Gateway Method', 'Decision Status',
      'Matched Rule / Trigger', 'Destination URL', 'Latency (ms)'
    ];
    const rows = logs.map(l => {
      const isTarget = l.decision === 'target' || (!l.actionType && l.destinationUrl && l.destinationUrl !== linkData?.fallbackUrl && !l.isBot);
      const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      return [
        esc(new Date(l.timestamp).toISOString()),
        esc(l.trafficChannel || 'Direct'),
        esc(l.adNetwork || ''),
        esc(l.referrerDomain || 'Direct'),
        esc(l.clickIdType || ''),
        esc(l.clickId || ''),
        esc(l.utmSource || ''),
        esc(l.utmMedium || ''),
        esc(l.utmCampaign || ''),
        esc(l.utmContent || ''),
        esc(l.utmTerm || ''),
        esc(l.isUnique !== false ? 'YES' : 'REPEAT'),
        l.fraudScore ?? 0,
        esc(l.ipAddress || ''),
        esc(l.country || 'XX'),
        esc(l.region || ''),
        esc(l.city || 'Unknown'),
        esc(l.postalCode || ''),
        esc(l.isp || l.asnOrg || ''),
        esc(l.asn || ''),
        esc(l.networkType || 'unknown'),
        esc(l.deviceType || 'Unknown'),
        esc(l.deviceModel || ''),
        esc(l.os ? `${l.os}${l.osVersion ? ' ' + l.osVersion : ''}` : 'Unknown OS'),
        esc(l.browser ? `${l.browser}${l.browserVersion ? ' ' + l.browserVersion : ''}` : 'Unknown Browser'),
        esc(l.screenWidth && l.screenHeight ? `${l.screenWidth}x${l.screenHeight}` : ''),
        esc(l.connectionEffectiveType || ''),
        esc(l.requestPath || '/'),
        esc(l.integrationMethod || 'direct_route'),
        esc(isTarget ? 'TARGET_OFFER' : 'SAFE_PAGE'),
        esc(l.matchedRuleName || l.botName || (isTarget ? 'Rule Matched' : 'Fallback')),
        esc(l.destinationUrl || ''),
        l.latencyMs || 0
      ].join(',');
    });

    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `traffic_analytics_${linkData?.slug || 'link'}_${timeRange}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Analytics CSV report downloaded!');
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      link: { id: linkId, slug: linkData?.slug, name: linkData?.name },
      timeRange,
      kpis: analyticsData?.kpis || {},
      logs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `traffic_forensics_${linkData?.slug || 'link'}_${timeRange}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Forensic JSON audit downloaded!');
  };

  const kpis = analyticsData?.kpis || {
    totalViews: 0,
    targetViews: 0,
    safeViews: 0,
    targetRate: 0,
    botViews: 0,
    botRate: 0,
    datacenterViews: 0,
    datacenterRate: 0,
    avgLatencyMs: 0
  };

  const timeseries = analyticsData?.timeseries || [];
  const cloakingReasons = analyticsData?.cloakingReasons || [];
  const countryDistribution = analyticsData?.countryDistribution || [];
  const deviceBreakdown = analyticsData?.deviceBreakdown || [];
  const osBreakdown = analyticsData?.osBreakdown || [];
  const browserBreakdown = analyticsData?.browserBreakdown || [];
  const referrerBreakdown = analyticsData?.referrerBreakdown || [];
  const sourceAttribution = analyticsData?.sourceAttribution || [];
  const ispBreakdown = analyticsData?.ispBreakdown || [];
  const ruleDeliveryBreakdown = analyticsData?.ruleDeliveryBreakdown || [];
  const hourlyHeatmap = analyticsData?.hourlyHeatmap || [];
  const geoCityBreakdown = analyticsData?.geoCityBreakdown || [];
  const postalBreakdown = analyticsData?.postalBreakdown || [];
  const utmBreakdown = analyticsData?.utmBreakdown || [];
  const adHierarchyBreakdown = analyticsData?.adHierarchyBreakdown || [];
  const techTelemetry = analyticsData?.techTelemetry;

  const existingBlockedAsns: string[] = [
    ...((Array.isArray(linkData?.customThreatList) ? linkData.customThreatList : [])
      .filter((e: any) => e.type === 'asn' && e.action === 'block')
      .map((e: any) => String(e.value || '').replace(/^AS/i, ''))),
    ...extraBlockedAsns,
  ];

  const handleBlockAsn = async (asn: string, isp: string) => {
    const cleanAsn = asn.replace(/^AS/i, '').trim();
    if (!cleanAsn) return;
    try {
      const linkRes = await api.get(`/api/v1/traffic-director/links/${linkId}`);
      const currentList: any[] = Array.isArray(linkRes.data?.data?.customThreatList)
        ? linkRes.data.data.customThreatList
        : [];
      const alreadyExists = currentList.some(
        (e: any) => e.type === 'asn' && e.action === 'block' && String(e.value || '').replace(/^AS/i, '') === cleanAsn
      );
      if (!alreadyExists) {
        const nextList = [
          ...currentList,
          {
            id: `asn_${cleanAsn}_${Date.now()}`,
            type: 'asn',
            value: `AS${cleanAsn}`,
            action: 'block',
            note: `Blocked via ISP Forensics (${isp})`,
            createdAt: new Date().toISOString(),
          },
        ];
        await api.put(`/api/v1/traffic-director/links/${linkId}`, { customThreatList: nextList });
      }
      setExtraBlockedAsns((prev) => (prev.includes(cleanAsn) ? prev : [...prev, cleanAsn]));
      toast.success(`AS${cleanAsn} (${isp}) added to Threat Shield blocklist!`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to block ASN');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ─── Filter Toolbar & Control Header ─────────────────────────────── */}
      <div className="relative z-30 p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3.5">
        {/* Row 1: Time Range Strip + Quick Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Time Range Quick Buttons */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800/70 rounded-xl">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: '24h', label: 'Last 24h' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'this_month', label: 'This Month' },
              { id: 'custom', label: 'Custom' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setTimeRange(tab.id as any);
                  if (tab.id === 'custom') {
                    setIsCustomModalOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  timeRange === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Quick Actions (Unique Toggle, Live Feed, CSV Export) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setUniqueOnly(!uniqueOnly)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                uniqueOnly
                  ? 'border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300'
                  : 'border-gray-200 dark:border-zinc-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800'
              }`}
            >
              {uniqueOnly ? 'Unique Only ✓' : 'Unique Only'}
            </button>

            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                autoRefresh
                  ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400'
                  : 'border-gray-200 dark:border-zinc-800 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
              title={autoRefresh ? 'Streaming live traffic (5s poll)' : 'Live stream paused'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-spin' : ''}`} />
              <span>{autoRefresh ? 'Live Feed' : 'Paused'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-800 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
              title="Download filtered decision analytics as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-800 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
              title="Download full JSON forensic log audit"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Row 2: Dimension Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-gray-100 dark:border-white/5">
          {/* Routing Action Filter */}
          <CustomSelect
            size="sm"
            searchable={false}
            className="w-48"
            value={routingAction}
            onChange={(e: any) => setRoutingAction((e?.target?.value ?? e) as any)}
            options={[
              { value: 'all', label: 'All Routing Decisions' },
              { value: 'target_offer', label: 'Target Offer Only' },
              { value: 'safe_page', label: 'Safe Page Origin' },
              { value: 'bot', label: 'Automated Bots Drop' },
              { value: 'datacenter', label: 'Datacenter ASN Filter' },
            ]}
          />

          {/* Country Quick Filter */}
          {countryDistribution.length > 0 && (
            <CustomSelect
              size="sm"
              className="w-48"
              value={selectedCountry}
              onChange={(e: any) => setSelectedCountry(String(e?.target?.value ?? e ?? ''))}
              options={[
                { value: '', label: `All Countries (${countryDistribution.length})` },
                ...countryDistribution.map((c: any) => ({
                  value: c.code,
                  label: `${c.flag} ${c.name} (${c.total})`,
                })),
              ]}
            />
          )}

          {/* Channel Filter */}
          <CustomSelect
            size="sm"
            searchable={false}
            className="w-44"
            value={selectedChannel}
            onChange={(e: any) => setSelectedChannel(String(e?.target?.value ?? e ?? ''))}
            options={[
              { value: '', label: 'All Traffic Channels' },
              { value: 'Meta Ads', label: 'Meta Ads' },
              { value: 'Instagram', label: 'Instagram' },
              { value: 'Google Ads', label: 'Google Ads' },
              { value: 'TikTok Ads', label: 'TikTok Ads' },
              { value: 'LinkedIn Ads', label: 'LinkedIn Ads' },
              { value: 'Snapchat Ads', label: 'Snapchat Ads' },
              { value: 'Pinterest Ads', label: 'Pinterest Ads' },
              { value: 'Reddit Ads', label: 'Reddit Ads' },
              { value: 'Microsoft Ads', label: 'Microsoft Ads' },
              { value: 'Organic Search', label: 'Organic Search' },
              { value: 'Direct', label: 'Direct' },
              { value: 'Direct / Dark Social', label: 'Direct / Dark Social' },
              { value: 'Referral', label: 'Referral' },
              { value: 'Bot / Automated Probe', label: 'Bot / Automated Probe' },
            ]}
          />

          {/* Gateway Method Filter */}
          <CustomSelect
            size="sm"
            searchable={false}
            className="w-44"
            value={selectedGateway}
            onChange={(e: any) => setSelectedGateway(String(e?.target?.value ?? e ?? ''))}
            options={[
              { value: '', label: 'All Gateways' },
              { value: 'subdomain', label: 'Subdomain Edge' },
              { value: 'wordpress_plugin', label: 'Plugin (.zip)' },
              { value: 'wordpress_hook', label: 'WP PHP Hook' },
              { value: 'php_gateway', label: 'index.php' },
              { value: 'edge_middleware', label: 'Edge Middleware' },
              { value: 'cloudflare_edge_evaluate', label: 'Cloudflare Edge Eval' },
              { value: 'cloudflare_edge_redirect', label: 'Cloudflare Edge Redirect' },
              { value: 'js_tag', label: 'JS Tag' },
              { value: 'universal_pixel', label: 'Universal Pixel Tag' },
              { value: 'direct_route', label: 'Direct /r/ Link' },
            ]}
          />
        </div>

        {/* Custom Date Range Active Badge */}
        {timeRange === 'custom' && (
          <div className="flex items-center justify-between p-2.5 px-3 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-900/50 text-xs text-violet-700 dark:text-violet-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-600 shrink-0" />
              <span>
                Custom Window: <strong>{customStartDate ? new Date(customStartDate).toLocaleString() : 'Start'}</strong> &rarr; <strong>{customEndDate ? new Date(customEndDate).toLocaleString() : 'Now'}</strong>
              </span>
            </div>
            <button
              onClick={() => setIsCustomModalOpen(true)}
              className="text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
            >
              Modify Dates
            </button>
          </div>
        )}

        {/* Historical Traffic Context Banner */}
        {timeRange === 'today' && (kpis.totalViews || 0) === 0 && (linkData?.totalClicks || 0) > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 px-4 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-900/50 text-xs text-violet-700 dark:text-violet-300 shadow-xs">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
              <span>
                Active filter is <strong>Today</strong> (0 hits so far today). You have <strong>{(linkData?.totalClicks || 0).toLocaleString()} lifetime hits</strong> recorded on this link.
              </span>
            </div>
            <button
              onClick={() => setTimeRange('all')}
              className="px-3 py-1 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer shrink-0 transition self-start sm:self-auto"
            >
              Switch to All Time ({(linkData?.totalClicks || 0).toLocaleString()} hits) &rarr;
            </button>
          </div>
        )}
      </div>

      {/* ─── Custom Date Modal Popover ───────────────────────────────────── */}
      {isCustomModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-violet-500" />
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Custom Analytics Time Window</h3>
              </div>
              <button onClick={() => setIsCustomModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 block">Start Date & Time</label>
                <UniversalDateTimePicker
                  value={customStartDate}
                  onChange={(val) => setCustomStartDate(val || '')}
                  mode="datetime"
                  placeholder="Select start datetime..."
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 block">End Date & Time</label>
                <UniversalDateTimePicker
                  value={customEndDate}
                  onChange={(val) => setCustomEndDate(val || '')}
                  mode="datetime"
                  placeholder="Select end datetime..."
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setIsCustomModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsCustomModalOpen(false);
                  fetchAnalytics();
                }}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs"
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Top KPI Scorecards Grid ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
        {/* 1. Total Volume */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Volume</span>
            <div className="p-1 rounded-lg bg-violet-500/10 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-gray-900 dark:text-white">
              {(kpis.totalViews || 0).toLocaleString()}
            </span>
            {kpis.viewsDeltaPct !== null && kpis.viewsDeltaPct !== undefined && (
              <span className={`text-[10px] font-bold flex items-center ${
                kpis.viewsDeltaPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {kpis.viewsDeltaPct >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {Math.abs(kpis.viewsDeltaPct)}%
              </span>
            )}
          </div>
          <p className="text-[10px] text-gray-400 truncate">
            {kpis.uniqueViews !== undefined ? `${kpis.uniqueViews.toLocaleString()} unique · ${kpis.repeatViews || 0} repeat` : 'Total inbound edge requests'}
          </p>
        </div>

        {/* 2. Target Offer Views */}
        <div className="p-4 rounded-2xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-100/70 dark:border-emerald-900/40 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Target Offers</span>
            <div className="p-1 rounded-lg bg-emerald-100/70 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300">
              <MousePointerClick className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
              {(kpis.targetViews || 0).toLocaleString()}
            </span>
            <span className="text-xs font-extrabold text-emerald-600 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">
              {kpis.targetRate}%
            </span>
          </div>
          <p className="text-[10px] text-emerald-600/70 dark:text-emerald-400/60 truncate">
            {kpis.attributedClickIdRate ? `${kpis.attributedClickIdRate}% w/ Ad ClickID` : 'Qualified human traffic'}
          </p>
        </div>

        {/* 3. Compliant Safe Page Views */}
        <div className="p-4 rounded-2xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100/70 dark:border-purple-900/40 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-purple-700 dark:text-purple-400">
            <span className="text-[10px] font-bold uppercase tracking-wider">Safe Page Views</span>
            <div className="p-1 rounded-lg bg-purple-100/70 dark:bg-purple-900/50 text-purple-600 dark:text-purple-300">
              <Shield className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-purple-700 dark:text-purple-300">
              {(kpis.safeViews || 0).toLocaleString()}
            </span>
            <span className="text-xs font-extrabold text-purple-600 bg-purple-100 dark:bg-purple-900/60 px-1.5 py-0.5 rounded">
              {kpis.totalViews > 0 ? Math.round((kpis.safeViews / kpis.totalViews) * 100) : 0}%
            </span>
          </div>
          <p className="text-[10px] text-purple-600/70 dark:text-purple-400/60 truncate">Cloaked, warmup & fallbacks</p>
        </div>

        {/* 4. Automated Bot & Threat Shield */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Threat Shield</span>
            <div className="p-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Bot className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
              {(kpis.botViews || 0).toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-gray-400">
              {kpis.botRate}%
            </span>
          </div>
          <p className="text-[10px] text-gray-400 truncate">
            {kpis.datacenterViews || 0} Cloud · {kpis.vpnTorViews || 0} VPN/Tor · {kpis.spyViews || 0} Spy
          </p>
        </div>

        {/* 5. Edge Latency & Risk Score */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Edge Health</span>
            <div className="p-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <Zap className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-gray-900 dark:text-white">
              {kpis.avgLatencyMs || 1} <span className="text-xs font-normal text-gray-400">ms</span>
            </span>
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded">
              P95 {kpis.p95LatencyMs || kpis.avgLatencyMs || 1} · P99 {kpis.p99LatencyMs || kpis.p95LatencyMs || 1}ms
            </span>
          </div>
          <p className="text-[10px] text-gray-400 truncate">
            Risk {kpis.avgFraudScore ?? 0}/100{typeof kpis.adBlockerRate === 'number' && kpis.adBlockerRate > 0 ? ` · ${kpis.adBlockerRate}% AdBlock` : ''}
          </p>
        </div>

        {/* 6. Attributed Conversions & Engagement */}
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Conversions</span>
            <div className="p-1 rounded-lg bg-violet-500/10 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-gray-900 dark:text-white">
              {(kpis.totalConversions || 0).toLocaleString()}
            </span>
            <span className="text-[10px] font-bold text-violet-600 bg-violet-50 dark:bg-violet-950/50 px-1.5 py-0.5 rounded">
              {kpis.capiConversions || 0} CAPI
            </span>
          </div>
          <p className="text-[10px] text-gray-400 truncate">
            {(kpis.avgActiveDwellMs || 0) > 0 || (kpis.avgScrollDepthPct || 0) > 0
              ? `${Math.round((kpis.avgActiveDwellMs || 0) / 1000)}s dwell · ${kpis.avgScrollDepthPct || 0}% scroll`
              : 'Pixel + Server-Side Events'}
          </p>
        </div>
      </div>

      {/* ─── Main Timeseries Chart & Cloaking Decision Donut ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Timeseries Chart */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Traffic & Differential Routing Progression
                </h3>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Hourly / daily chronological breakdown of total hits vs target offers vs cloaked safe pages
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-violet-600 dark:text-violet-500">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-600" /> Total Hits
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Target Offer
              </span>
              <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> Safe Page
              </span>
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {timeseries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeseries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorTarget" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorSafe" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.15} />
                  <XAxis 
                    dataKey="label" 
                    stroke="#9ca3af" 
                    fontSize={11} 
                    tickLine={false} 
                  />
                  <YAxis 
                    stroke="#9ca3af" 
                    fontSize={11} 
                    tickLine={false} 
                    allowDecimals={false} 
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        const targetPct = data.total > 0 ? Math.round((data.target / data.total) * 100) : 0;
                        return (
                          <div className="bg-gray-900/95 text-white p-3 rounded-xl shadow-xl border border-gray-700 text-xs space-y-1.5 backdrop-blur-md">
                            <p className="font-bold text-gray-300 border-b border-gray-700 pb-1">{data.label} (Total: {data.total})</p>
                            <div className="flex items-center justify-between gap-4 text-emerald-400">
                              <span>🎯 Target Offer:</span>
                              <span className="font-mono font-bold">{data.target} ({targetPct}%)</span>
                            </div>
                            <div className="flex items-center justify-between gap-4 text-purple-400">
                              <span>🛡️ Safe Page Origin:</span>
                              <span className="font-mono font-bold">{data.safe} ({100 - targetPct}%)</span>
                            </div>
                            {data.bot > 0 && (
                              <div className="flex items-center justify-between gap-4 text-rose-400">
                                <span>🤖 Bot / Scrapers:</span>
                                <span className="font-mono font-bold">{data.bot}</span>
                              </div>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorTotal)" />
                  <Area type="monotone" dataKey="target" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTarget)" />
                  <Area type="monotone" dataKey="safe" stroke="#a855f7" strokeWidth={2} fillOpacity={1} fill="url(#colorSafe)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                No timeseries traffic recorded for this window.
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Cloaking & Routing Reasons */}
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-purple-500" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Cloaking Decision Matrix
              </h3>
            </div>
            <InfoTooltip content="Exact decision triggers explaining why visitors were routed to the Target Offer vs Compliant Safe Page." />
          </div>

          {cloakingReasons.length > 0 ? (
            <div className="space-y-3 pt-1">
              {cloakingReasons.map((reason: any) => (
                <div key={reason.reasonKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5 truncate max-w-[180px]">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: reason.color }} />
                      <span className="truncate">{reason.label}</span>
                    </span>
                    <span className="font-mono font-bold text-gray-600 dark:text-gray-400 shrink-0">
                      {reason.count.toLocaleString()} ({reason.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(reason.percentage, 2)}%`,
                        backgroundColor: reason.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center text-xs text-gray-400">
              No cloaking triggers recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* ─── Geographies & Referrers Grid ────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Geographic Country Leaderboard */}
        {hasAdvancedAnalytics ? (
          <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Geographic Traffic Split
                </h3>
              </div>
              <span className="text-xs text-gray-400 font-medium">
                {countryDistribution.length} active countries
              </span>
            </div>

            {countryDistribution.length > 0 ? (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {countryDistribution.map((c: any, idx: number) => (
                  <div key={c.code} className="p-2.5 rounded-xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-base leading-none">{c.flag}</span>
                        <span className="font-bold text-gray-900 dark:text-white">{c.name}</span>
                        <span className="font-mono text-[10px] text-gray-400">({c.code})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-gray-500 dark:text-gray-400 font-medium">
                          {c.total.toLocaleString()} visits ({c.percentage}%)
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold">
                          {c.targetRatePct}% offer
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 w-full bg-gray-200 dark:bg-gray-700 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full transition-all"
                        style={{ width: `${c.targetRatePct}%` }}
                        title={`Target Offer: ${c.target}`}
                      />
                      <div
                        className="bg-purple-500 h-full transition-all"
                        style={{ width: `${100 - c.targetRatePct}%` }}
                        title={`Safe Page: ${c.safe}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-xs text-gray-400">
                No country telemetry data recorded.
              </div>
            )}
          </div>
        ) : (
          <FeatureLock
            title="Geographic Traffic Split Locked"
            description="Country-level traffic distributions and geo-spoofing telemetry require Pro Armor ($35/mo), Enterprise Sovereign, or Lifetime Sovereign."
            actionText="Upgrade to Pro Armor"
            actionHref="/traffic-director/subscription"
            className="min-h-[300px]"
          />
        )}

        {/* Referrers & Acquisition Sources */}
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-purple-500" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Traffic Acquisition Channels & Referrers
              </h3>
            </div>
            <span className="text-xs text-gray-400 font-medium">
              Top Sources
            </span>
          </div>

          {referrerBreakdown.length > 0 ? (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {referrerBreakdown.map((r: any, idx: number) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-gray-900 dark:text-white font-semibold flex items-center gap-2">
                      <span className="w-4 text-gray-400 font-mono text-[11px]">#{idx + 1}</span>
                      {r.name}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400 font-mono">
                      {r.count.toLocaleString()} visits ({r.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-500 h-full rounded-full transition-all"
                      style={{ width: `${Math.max(r.percentage, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-gray-400">
              No referrer source data recorded.
            </div>
          )}
        </div>
      </div>

      {/* ─── Device, OS & Browser Split ──────────────────────────────────── */}
      {hasAdvancedAnalytics ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Device Types */}
          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-violet-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Device Form Factor
              </h4>
            </div>
            <div className="space-y-2.5 pt-1">
              {deviceBreakdown.map((d: any) => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 dark:text-gray-300 font-medium flex items-center gap-1.5">
                    {d.name.toLowerCase().includes('mobile') ? <Smartphone className="w-3.5 h-3.5 text-violet-500" /> : <Monitor className="w-3.5 h-3.5 text-violet-500" />}
                    {d.name}
                  </span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">{d.count} ({d.percentage}%)</span>
                </div>
              ))}
            </div>
          </div>

          {/* Operating Systems */}
          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Monitor className="w-4 h-4 text-purple-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Operating Systems
              </h4>
            </div>
            <div className="space-y-2.5 pt-1">
              {osBreakdown.slice(0, 5).map((o: any) => (
                <div key={o.name} className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 dark:text-gray-300 font-medium truncate max-w-[150px]">{o.name}</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">{o.count} ({o.percentage}%)</span>
                </div>
              ))}
            </div>
          </div>

          {/* In-App & Standard Browsers */}
          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Browsers & In-App WebViews
              </h4>
            </div>
            <div className="space-y-2.5 pt-1">
              {browserBreakdown.slice(0, 5).map((b: any) => (
                <div key={b.name} className="flex items-center justify-between text-xs">
                  <span className="text-gray-700 dark:text-gray-300 font-medium truncate max-w-[150px]">{b.name}</span>
                  <span className="font-mono font-bold text-gray-900 dark:text-white">{b.count} ({b.percentage}%)</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <FeatureLock
          title="Client Device Telemetry Locked"
          description="Detailed hardware architecture breakdown, OS platforms, and in-app WebView detection require Pro Armor ($35/mo), Enterprise Sovereign, or Lifetime Sovereign."
          actionText="Upgrade to Pro Armor"
          actionHref="/traffic-director/subscription"
          className="min-h-[220px]"
        />
      )}

      {/* ─── Deep Forensic Attribution, ISP, Rule & Heatmap Panels ────────── */}
      {hasAdvancedAnalytics && (
        <AnalyticsForensicPanels
          sourceAttribution={sourceAttribution}
          ispBreakdown={ispBreakdown}
          ruleDeliveryBreakdown={ruleDeliveryBreakdown}
          hourlyHeatmap={hourlyHeatmap}
          geoCityBreakdown={geoCityBreakdown}
          postalBreakdown={postalBreakdown}
          utmBreakdown={utmBreakdown}
          adHierarchyBreakdown={adHierarchyBreakdown}
          techTelemetry={techTelemetry}
          selectedChannel={selectedChannel}
          onSelectChannel={setSelectedChannel}
          selectedAsn={selectedAsn}
          onSelectAsn={setSelectedAsn}
          blockedAsns={existingBlockedAsns}
          onBlockAsn={handleBlockAsn}
        />
      )}

      {/* ─── 16-Dimension Statistics Breakdown Matrix ──────────────────── */}
      {hasAdvancedAnalytics && (
        <StatisticsDimensionPanel
          linkId={linkId}
          timeRange={timeRange}
          customStartDate={customStartDate}
          customEndDate={customEndDate}
        />
      )}

      {/* ─── Real-Time Live Decision Log Feed ─────────────────────────────── */}
      {hasAdvancedAnalytics ? (
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-ping' : 'bg-gray-400'}`} />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Live Decision Stream & Telemetry Inspector
                </h3>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Click any event row to inspect 30+ forensic signals, UTMs, Click IDs, ISP/ASN, and hardware probes
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Search IP, ClickID, UTM, ISP..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500 w-52"
                />
              </div>
              <CustomSelect
                size="sm"
                searchable={false}
                className="w-32"
                value={String(logsLimit)}
                onChange={(e: any) => setLogsLimit(Number(e?.target?.value ?? e ?? 50))}
                options={[25, 50, 100].map((n) => ({
                  value: String(n),
                  label: `${n} / batch`,
                }))}
              />
              <span className="text-xs text-gray-400 whitespace-nowrap font-mono">
                {logs.length.toLocaleString()} / {Math.max(logsTotal, logs.length).toLocaleString()} loaded
              </span>
            </div>
          </div>

          {logs.length > 0 ? (
            <div
              ref={tableContainerRef}
              className="overflow-x-auto max-h-[640px] overflow-y-auto rounded-xl border border-gray-200/80 dark:border-white/10"
            >
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-800 text-gray-400 uppercase tracking-wider border-b border-gray-200/80 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-3.5">Time</th>
                    <th className="py-3 px-3.5">Flow &amp; Channel</th>
                    <th className="py-3 px-3.5">Visitor &amp; Geo / TZ</th>
                    <th className="py-3 px-3.5">ISP / Connection</th>
                    <th className="py-3 px-3.5">Request Type &amp; Filter</th>
                    <th className="py-3 px-3.5">Page &amp; Rule</th>
                    <th className="py-3 px-3.5 text-right">Risk</th>
                    <th className="py-3 px-3.5 text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {logs.map((log) => {
                    const isTarget = log.decision === 'target' || (!log.actionType && log.destinationUrl && log.destinationUrl !== linkData?.fallbackUrl && !log.isBot);
                    const risk = log.fraudScore ?? 0;
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className="hover:bg-violet-500/10 dark:hover:bg-violet-500/20 cursor-pointer transition"
                      >
                        <td className="py-3 px-3.5 text-gray-500 font-mono whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-bold text-gray-900 dark:text-white whitespace-nowrap">
                            {linkData?.flowLabel || linkData?.name || 'Smart Link'} · {log.trafficChannel || 'Direct / Dark Social'}
                          </div>
                          <div className="text-[10.5px] text-gray-400 font-mono flex items-center gap-1">
                            {log.clickIdType && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold">
                                {log.clickIdType}{log.clickId ? `:${String(log.clickId).slice(0, 10)}` : ''}
                              </span>
                            )}
                            {log.utmCampaign && <span className="truncate max-w-[110px]">{log.utmCampaign}</span>}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-gray-800 dark:text-gray-200">
                          <div className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                            <span>{getCountryFlag(log.country)}</span>
                            <span className="font-semibold">{log.city && log.city !== 'Unknown' ? `${log.city}, ` : ''}{log.country || 'XX'}</span>
                            <span className={`text-[9.5px] font-bold px-1.5 py-0.2 rounded ${log.isUnique !== false ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-500'}`}>
                              {log.isUnique !== false ? 'NEW' : 'RPT'}
                            </span>
                          </div>
                          <div className="text-gray-400 font-mono text-[10.5px] whitespace-nowrap">
                            {log.ipAddress || '—'}{log.language ? ` · ${log.language}` : ''}{log.timezone ? ` · ${log.timezone}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-gray-600 dark:text-gray-300">
                          <div className="font-medium truncate max-w-[140px]">
                            {log.isp || log.asnOrg || 'Unknown ISP'}
                          </div>
                          <div className="text-[10.5px] font-mono text-gray-400">
                            {log.connectionType || log.networkType || 'unknown'}{log.asn ? ` · AS${log.asn}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            {log.requestType || log.integrationMethod || 'Direct Edge'}
                          </div>
                          <div className="text-[10.5px] font-mono text-gray-500 dark:text-zinc-400 truncate max-w-[150px]">
                            {log.filterSummary || (isTarget ? 'All Filters Passed' : 'Filtered')}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-1.5">
                            {isTarget ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 font-bold text-[10.5px] border border-emerald-200 dark:border-emerald-800">
                                OFFER
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 font-bold text-[10.5px] border border-purple-200 dark:border-purple-800">
                                SAFE
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-gray-600 dark:text-gray-400 truncate max-w-[140px]">
                              {log.matchedRuleName || log.botName || (isTarget ? 'Rule Matched' : 'Fallback')}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <span className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold ${fraudBadgeClass(risk)}`}>
                            {risk}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {log.latencyMs || 1}ms
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {/* Infinite-scroll sentinel & load-more status bar */}
              <div
                ref={logsSentinelRef}
                className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-zinc-900/60 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400"
              >
                <span className="font-mono">
                  Showing {logs.length.toLocaleString()} of {Math.max(logsTotal, logs.length).toLocaleString()} logs
                </span>
                {hasMoreLogs ? (
                  <button
                    type="button"
                    onClick={loadMoreLogs}
                    disabled={loadingMoreLogs}
                    className="px-3 py-1 rounded-lg bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {loadingMoreLogs ? 'Loading more logs...' : 'Scroll or click to load more'}
                  </button>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    All matching logs loaded
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-gray-400">
              No live traffic records matching the active filters.
            </div>
          )}
        </div>
      ) : (
        <FeatureLock
          title="Real-Time Decision Stream Locked"
          description="Live millisecond request inspections, raw User-Agent telemetry, and hardware probe details require Pro Armor ($35/mo), Enterprise Sovereign, or Lifetime Sovereign."
          actionText="Unlock Live Edge Feed"
          actionHref="/traffic-director/subscription"
          className="min-h-[280px]"
        />
      )}

      {/* ─── Deep Inspection Drawer for Individual Request ──────────────── */}
      <ForensicLogDrawer
        linkId={linkId}
        selectedLog={selectedLog}
        onClose={() => setSelectedLog(null)}
        fallbackUrl={linkData?.fallbackUrl}
        getCountryFlag={getCountryFlag}
      />
    </div>
  );
}
