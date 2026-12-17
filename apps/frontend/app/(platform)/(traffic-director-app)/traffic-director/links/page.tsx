"use client";

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  GitFork, Link as LinkIcon, Plus, Search, CheckCircle2, XCircle,
  Trash2, Power, ArrowRight, Lock, Layers,
  Users, Bot, Globe, ShieldCheck, RefreshCw, TrendingUp, TrendingDown
} from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { LogoLoader, ConfirmModal, BulkActionBar } from '@workspace/ui';
import { AdaptiveSkeleton } from '@/components/shared/AdaptiveSkeleton';
import clsx from 'clsx';
import { useSubscription } from '@/lib/useSubscription';
import CreateLinkModal from '../../_components/CreateLinkModal';
import EditLinkModal from '../../_components/EditLinkModal';
import { getDefaultEdgeDomain, buildCustomDomainUrl } from '@/lib/domains';
import { AliveProgressBar, AlivePillTabs, AliveListCard } from '@/components/ui/MotionPrimitives';
import { FRONTEND_AD_NETWORKS } from '../../_components/AdNetworkCatalog';

export default function SmartLinksDirectoryPage() {
  const router = useRouter();
  const { 
    canCreateMoreLinks, 
    cloakingEnabled, 
    isSubscriptionActive, 
    isPaidPlan,
    isTrialing,
    trialDaysLeft,
    isTrialExpired,
    maxLinks, 
    isUnlimited, 
    planName,
    planTier,
    refresh: refreshSub 
  } = useSubscription();

  const [links, setLinks] = useState<any[]>([]);
  const [overviewStats, setOverviewStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<any>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; link: any; loading: boolean }>({
    isOpen: false,
    link: null,
    loading: false
  });

  // Multi-selection state
  const [selectedLinkIds, setSelectedLinkIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Fast In-Memory SWR Cache for instant navigation
  const swrCacheRef = useRef<Map<string, { data: any; timestamp: number }>>(new Map());

  const fetchLinksAndStats = async (isBackground = false) => {
    const cacheKey = `traffic:links:${search || 'all'}`;
    const cached = swrCacheRef.current.get(cacheKey);

    if (cached && !isBackground) {
      setLinks(cached.data || []);
      setLoading(false);
    } else if (!isBackground) {
      setLoading(true);
    }

    try {
      const [linksRes, statsRes] = await Promise.allSettled([
        api.get('/api/v1/traffic-director/links', {
          params: { search: search || undefined }
        }),
        api.get('/api/v1/traffic-director/overview')
      ]);

      if (linksRes.status === 'fulfilled') {
        const fetched = linksRes.value.data?.data?.links || [];
        setLinks(fetched);
        swrCacheRef.current.set(cacheKey, {
          data: fetched,
          timestamp: Date.now()
        });
      }

      if (statsRes.status === 'fulfilled') {
        setOverviewStats(statsRes.value.data?.data || null);
      }
    } catch (error: any) {
      if (!cached) setLinks([]);
      if (error?.status === 401 || error?.message?.includes('401')) {
        toast.error('Session expired or authentication required. Please sign in.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinksAndStats();
  }, [search]);

  // Derived link stats
  const totalLinksCount = links.length;
  const activeLinksCount = useMemo(() => links.filter(l => l.isActive).length, [links]);
  const pausedLinksCount = useMemo(() => links.filter(l => !l.isActive).length, [links]);
  const totalClicks = useMemo(() => 
    links.reduce((acc, l) => acc + (l.totalClicks || l._count?.logs || 0), 0)
  , [links]);
  const totalRules = useMemo(() => 
    links.reduce((acc, l) => acc + (l.rules?.length || 0), 0)
  , [links]);
  const topLink = useMemo(() => {
    if (links.length === 0) return null;
    return [...links].sort((a, b) => (b.totalClicks || 0) - (a.totalClicks || 0))[0];
  }, [links]);

  // Filtered links according to status tab
  const filteredLinks = useMemo(() => {
    return links.filter((link) => {
      if (statusFilter === 'active') return link.isActive;
      if (statusFilter === 'paused') return !link.isActive;
      return true;
    });
  }, [links, statusFilter]);

  const defaultEdgeDomain = getDefaultEdgeDomain();

  const handleCopy = (slug: string, id: string, customDomain?: string | null) => {
    const url = customDomain
      ? buildCustomDomainUrl(customDomain)
      : (defaultEdgeDomain ? `https://${defaultEdgeDomain}/r/${slug}` : `${window.location.origin}/r/${slug}`);
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success('Routing URL copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleActive = async (link: any) => {
    if (!link.isActive && !cloakingEnabled) {
      toast.error('Subscription required: Activate a plan or free trial to enable cloaking routing.');
      router.push('/traffic-director/subscription');
      return;
    }
    try {
      const updated = !link.isActive;
      await api.put(`/api/v1/traffic-director/links/${link.id}`, { isActive: updated });
      setLinks(prev => prev.map(l => l.id === link.id ? { ...l, isActive: updated } : l));
      toast.success(`Link is now ${updated ? 'Active' : 'Paused'}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to update status');
    }
  };

  const confirmDeleteLink = async () => {
    if (!deleteConfirm.link) return;
    try {
      setDeleteConfirm(prev => ({ ...prev, loading: true }));
      await api.delete(`/api/v1/traffic-director/links/${deleteConfirm.link.id}`);
      setLinks(prev => prev.filter(l => l.id !== deleteConfirm.link.id));
      setSelectedLinkIds(prev => prev.filter(id => id !== deleteConfirm.link.id));
      toast.success('Smart Link deleted successfully');
      setDeleteConfirm({ isOpen: false, link: null, loading: false });
    } catch (error: any) {
      toast.error('Failed to delete link');
      setDeleteConfirm(prev => ({ ...prev, loading: false }));
    }
  };

  // Selection Handlers
  const handleToggleSelectLink = (id: string) => {
    setSelectedLinkIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedLinkIds(filteredLinks.map(l => l.id));
  };

  const handleDeselectAll = () => {
    setSelectedLinkIds([]);
  };

  const handleSelectAmount = (amount: number) => {
    const targetAmount = Math.min(amount, filteredLinks.length);
    const selectedSlice = filteredLinks.slice(0, targetAmount).map(l => l.id);
    setSelectedLinkIds(selectedSlice);
    toast.success(`Selected first ${selectedSlice.length} smart links`);
  };

  const handleBulkDeleteSelected = async () => {
    if (selectedLinkIds.length === 0) return;
    setIsBulkDeleting(true);
    try {
      await api.post('/api/v1/traffic-director/links/bulk-delete', { linkIds: selectedLinkIds });
      toast.success(`Successfully deleted ${selectedLinkIds.length} links`);
      setLinks(prev => prev.filter(l => !selectedLinkIds.includes(l.id)));
      swrCacheRef.current.clear();
      setSelectedLinkIds([]);
    } catch (error: any) {
      try {
        await Promise.all(selectedLinkIds.map(id => api.delete(`/api/v1/traffic-director/links/${id}`)));
        toast.success(`Deleted ${selectedLinkIds.length} links`);
        setLinks(prev => prev.filter(l => !selectedLinkIds.includes(l.id)));
        swrCacheRef.current.clear();
        setSelectedLinkIds([]);
      } catch (fallbackError: any) {
        toast.error(error.response?.data?.error || 'Failed to delete selected links');
      }
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Quota calculation based on active tier allocation
  const quotaLimit = isUnlimited ? 999999 : (maxLinks ?? 1);
  const isLimitReached = !isUnlimited && links.length >= quotaLimit;
  const canCreateLink = !isTrialExpired && !isLimitReached && canCreateMoreLinks;
  const capacityUsedPercent = isUnlimited 
    ? 0 
    : Math.min(100, Math.round((activeLinksCount / (quotaLimit || 1)) * 100));
  const createdUsedPercent = Math.min(100, Math.round((totalLinksCount / (quotaLimit || 1)) * 100));

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <CreateLinkModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          fetchLinksAndStats(true);
          refreshSub();
        }}
      />

      <EditLinkModal
        isOpen={Boolean(editingLink)}
        onClose={() => setEditingLink(null)}
        link={editingLink}
        onSuccess={() => fetchLinksAndStats(true)}
      />

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Delete Smart Link"
        message={`Are you sure you want to delete "${deleteConfirm.link?.name || 'this Smart Link'}" and all its associated routing rules? This action cannot be undone.`}
        confirmText="Delete Link"
        cancelText="Cancel"
        onConfirm={confirmDeleteLink}
        onCancel={() => setDeleteConfirm({ isOpen: false, link: null, loading: false })}
        loading={deleteConfirm.loading}
        variant="danger"
      />

      {/* Anomaly Alert Banner (if surge detected) */}
      {overviewStats?.anomalyDetected && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900 dark:text-rose-200">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 text-xs min-w-0">
              <span className="font-bold text-sm block">Ad Traffic Anomaly Alert</span>
              <p className="text-rose-700 dark:text-rose-300 leading-relaxed">
                {overviewStats.anomalyMessage || 'Unusual surge in automated crawler and cloud datacenter ASN traffic detected.'}
              </p>
            </div>
          </div>
          <Link
            href="/traffic-director/threats"
            className="text-xs font-bold underline hover:opacity-80 shrink-0 self-start sm:self-center whitespace-nowrap"
          >
            Review Threats →
          </Link>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────────────────────
          SMART LINKS DIRECTORY & INTEGRATED CAPACITY CONTROLLER
          ────────────────────────────────────────────────────────────────────────── */}
      <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Smart Links Directory</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Dynamic redirect links with multi-dimensional conditional routing rules, device filtering, and bot cloaking
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => {
                if (isTrialExpired) {
                  toast.error('Your 7-day free trial has expired. Upgrade your subscription to create new links.');
                  router.push('/traffic-director/subscription');
                  return;
                }
                if (isLimitReached) {
                  toast.error(`Link quota limit reached (${links.length}/${isUnlimited ? '∞' : quotaLimit}). Upgrade your subscription to create more links.`);
                  router.push('/traffic-director/subscription');
                  return;
                }
                setIsCreateModalOpen(true);
              }}
              className={clsx(
                "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer",
                canCreateLink
                  ? "bg-violet-600 hover:bg-violet-700 text-white shadow-violet-500/20 active:scale-95"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-gray-200 dark:border-zinc-700 hover:border-amber-400"
              )}
              title={canCreateLink ? 'Create a new Smart Link' : 'Upgrade subscription to create more links'}
            >
              {canCreateLink ? <Plus className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5 text-amber-500" />}
              <span>Create Smart Link</span>
              {!canCreateLink && (
                <span className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded font-mono font-bold">
                  Upgrade
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active Links Capacity Readout */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-zinc-950/60 border border-gray-200/60 dark:border-white/5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Active Links Capacity:
              </span>
              <span className="text-2xl font-black text-gray-900 dark:text-white font-mono">
                {activeLinksCount}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">
                / {isUnlimited ? '∞ Unlimited' : `${quotaLimit} Allocated Space`}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-gray-500 dark:text-gray-400 flex-wrap">
              <span>Total Created: <strong className="text-gray-900 dark:text-white font-mono">{totalLinksCount}</strong></span>
              <span>Active: <strong className="text-emerald-500 font-mono">{activeLinksCount}</strong></span>
              <span>Paused: <strong className="text-gray-400 font-mono">{pausedLinksCount}</strong></span>
              {!isUnlimited && (
                <span>
                  Available Space: <strong className="text-violet-500 font-mono">{Math.max(0, quotaLimit - activeLinksCount)}</strong>
                </span>
              )}
            </div>
          </div>

          {!isUnlimited && (
            <>
              <AliveProgressBar percent={capacityUsedPercent} />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 pt-0.5">
                <span>{Math.max(0, quotaLimit - activeLinksCount)} active link slots available</span>
                <Link
                  href="/traffic-director/subscription"
                  className="text-primary-600 dark:text-primary-400 hover:underline font-semibold inline-flex items-center gap-1 group whitespace-nowrap self-start sm:self-auto"
                >
                  <span>Manage Plan &amp; Quotas</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────────────────────
          SECTION 4: STATUS TABS, SEARCH, AND BULK SELECT CONTROLS
          ────────────────────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Status Filter Chips with Organic Gliding Pill */}
        <AlivePillTabs
          layoutId="links-status-pill"
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as any)}
          options={[
            {
              id: 'all',
              label: <>All Links ({links.length})</>,
            },
            {
              id: 'active',
              activeTextClass: 'text-emerald-600 dark:text-emerald-400',
              label: (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active ({activeLinksCount})
                </>
              ),
            },
            {
              id: 'paused',
              label: (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Paused ({pausedLinksCount})
                </>
              ),
            },
          ]}
        />

        {/* Search & Bulk Select Actions */}
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by link name or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/90 text-xs text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:ring-2 focus:ring-violet-500 focus:outline-none transition shadow-sm"
            />
          </div>

          <button
            onClick={() => fetchLinksAndStats(false)}
            className="p-2.5 bg-white/80 dark:bg-zinc-900/90 border border-gray-200 dark:border-zinc-800 rounded-xl text-gray-500 hover:text-gray-900 dark:hover:text-white transition cursor-pointer shadow-sm"
            title="Refresh links"
          >
            <RefreshCw className={clsx("w-3.5 h-3.5", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────────────────────
          SECTION 5: SMART LINKS LIST DIRECTORY
          ────────────────────────────────────────────────────────────────────────── */}
      {loading ? (
        <AdaptiveSkeleton variant="card-grid" cards={4} rows={4} />
      ) : filteredLinks.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredLinks.map((link, idx) => {
            const summary = link.campaignSummary || {};
            const rulesCount = summary.rulesCount ?? (link.rules?.length || 0);
            const metaPixelAdded = Boolean(
              summary.metaPixelAdded ?? (link.pixelConfig?.masterPixelId && link.pixelConfig?.activePlatform !== 'google')
            );
            const capiAdded = Boolean(
              summary.capiAdded ?? (link.pixelConfig?.enableCapi && link.pixelConfig?.hasCapiToken)
            );
            const todayVisitors = Number(summary.todayVisitors ?? 0);
            const realUsersCount = Number(summary.realUsersCount ?? 0);
            const botUsersCount = Number(summary.botUsersCount ?? 0);
            const realUserRatePct = Number(summary.realUserRatePct ?? 100);
            const topCountry = summary.topCountry || '—';
            const networkMeta = link.trafficSourcePreset && link.trafficSourcePreset !== 'other'
              ? FRONTEND_AD_NETWORKS.find((n) => n.id === link.trafficSourcePreset)
              : null;
            const liveActive = Boolean(link.isActive && cloakingEnabled);

            return (
              <AliveListCard
                key={link.id}
                index={idx}
                onClick={() => router.push(`/traffic-director/links/${link.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    router.push(`/traffic-director/links/${link.id}`);
                  }
                }}
                className={clsx(
                  "group p-5 rounded-2xl bg-white/85 dark:bg-zinc-900/85 backdrop-blur-md border border-gray-200/80 dark:border-white/10 hover:shadow-xl hover:shadow-violet-500/5 hover:border-violet-400 dark:hover:border-violet-500/60 transition-all flex flex-col justify-between gap-4 cursor-pointer select-none",
                  !liveActive && "opacity-75"
                )}
              >
                {/* Header: Status + Name + Domain */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            liveActive ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                          }`}
                        />
                        <h3
                          className="text-base font-bold text-gray-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors truncate"
                          title={link.name}
                        >
                          {link.name}
                        </h3>
                      </div>
                      <span
                        className={clsx(
                          "text-[10px] font-bold uppercase tracking-wider shrink-0",
                          liveActive ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400"
                        )}
                      >
                        {liveActive ? 'Live' : 'Paused'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="font-mono truncate">
                        {link.customDomain ? link.customDomain : `/r/${link.slug}`}
                      </span>
                      {networkMeta && (
                        <span className="text-[10px] font-semibold text-violet-600 dark:text-violet-400 shrink-0">
                          {networkMeta.channelName}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Clean Flat Rows (Zero nested boxes) */}
                  <div className="divide-y divide-gray-100 dark:divide-zinc-800/80 border-t border-gray-100 dark:border-zinc-800/80 text-xs">
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Rules Configured</span>
                      <span className="font-bold text-gray-900 dark:text-white font-mono">{rulesCount}</span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Meta Pixel</span>
                      <span className={clsx("font-semibold flex items-center gap-1", metaPixelAdded ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400")}>
                        {metaPixelAdded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {metaPixelAdded ? 'Added' : 'Not Set'}
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Server CAPI</span>
                      <span className={clsx("font-semibold flex items-center gap-1", capiAdded ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400")}>
                        {capiAdded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {capiAdded ? 'Active' : 'Not Set'}
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Today Visitors</span>
                      <span className="font-bold font-mono text-gray-900 dark:text-white">
                        {todayVisitors.toLocaleString()}
                        <span className="ml-1 text-[10px] font-normal text-gray-400">
                          / {(link.totalClicks || 0).toLocaleString()}
                        </span>
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Real vs Bot</span>
                      <span className="font-bold font-mono text-gray-900 dark:text-white">
                        <span className="text-emerald-600 dark:text-emerald-400">{realUsersCount}</span>
                        <span className="text-gray-400 mx-1">/</span>
                        <span className="text-amber-500">{botUsersCount}</span>
                        <span className="ml-1 text-[10px] font-normal text-gray-400">({realUserRatePct}%)</span>
                      </span>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Top Country</span>
                      <span className="font-bold font-mono text-gray-900 dark:text-white">{topCountry}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions: Only Active/Inactive Toggle & Delete Button */}
                <div
                  className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-zinc-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleActive(link);
                    }}
                    className={clsx(
                      "px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer relative inline-flex items-center gap-1.5",
                      liveActive
                        ? 'border-emerald-200 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                        : 'border-gray-200 dark:border-zinc-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-zinc-800'
                    )}
                    title={
                      !cloakingEnabled
                        ? 'Cloaking Locked: Subscription required to activate edge routing'
                        : (link.isActive ? 'Set Inactive' : 'Set Active')
                    }
                    aria-label={link.isActive ? `Pause ${link.name}` : `Activate ${link.name}`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{liveActive ? 'Active' : 'Inactive'}</span>
                    {!cloakingEnabled && (
                      <span className="ml-0.5 w-3.5 h-3.5 bg-amber-500 rounded-full inline-flex items-center justify-center text-white">
                        <Lock className="w-2 h-2" />
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirm({ isOpen: true, link, loading: false });
                    }}
                    className="p-2 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-400 hover:text-rose-500 hover:border-rose-200 dark:hover:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                    title="Delete Link"
                    aria-label={`Delete ${link.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </AliveListCard>
            );
          })}
        </div>
      ) : (
        <div className="py-20 text-center rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-zinc-800/80 border border-violet-100 dark:border-white/10 flex items-center justify-center mx-auto text-violet-600 dark:text-violet-400">
            <GitFork className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              {statusFilter !== 'all' ? `No ${statusFilter} links found` : "No Smart Links Found"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1">
              {statusFilter !== 'all' 
                ? `There are no smart links currently in ${statusFilter} state.`
                : "Create your first dynamic link to start routing users based on device, geography, headers, and crawlers."}
            </p>
          </div>
          {statusFilter === 'all' && (
            <button
              onClick={() => {
                if (isTrialExpired) {
                  toast.error('Your 7-day free trial has expired. Upgrade your subscription to create new links.');
                  router.push('/traffic-director/subscription');
                  return;
                }
                if (isLimitReached) {
                  toast.error(`Link quota limit reached (${links.length}/${isUnlimited ? '∞' : quotaLimit}). Upgrade your subscription to create more links.`);
                  router.push('/traffic-director/subscription');
                  return;
                }
                setIsCreateModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm shadow-violet-500/20 active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Smart Link
            </button>
          )}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        selectedCount={selectedLinkIds.length}
        totalCount={filteredLinks.length}
        itemLabel="smart links"
        presetAmounts={[5, 10, 25, 50]}
        onSelectAll={handleSelectAll}
        onDeselectAll={handleDeselectAll}
        onSelectAmount={handleSelectAmount}
        onDeleteSelected={handleBulkDeleteSelected}
        isDeleting={isBulkDeleting}
        deleteModalTitle={`Delete ${selectedLinkIds.length} Selected Smart Links`}
        deleteModalMessage={`Are you sure you want to permanently delete these ${selectedLinkIds.length} Smart Links and all their routing rules? This action cannot be undone.`}
      />
    </div>
  );
}
