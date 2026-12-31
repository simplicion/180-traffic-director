"use client";

import React, { useEffect, useState } from 'react';
import {
  ExternalLink, ShieldAlert, ShieldCheck, Globe, Cpu, Share2,
  MousePointerClick, ScrollText, Clock, FileText, History, Activity,
  CheckCircle2, Loader2, Sparkles, Database
} from 'lucide-react';
import api from '@/lib/api';
import { Drawer } from '@/components/ui/Drawer';
import { ensureExternalUrl } from '@/lib/url';
import { fraudBadgeClass } from './AnalyticsForensicPanels';

interface ForensicLogDrawerProps {
  linkId?: string;
  selectedLog: any | null;
  onClose: () => void;
  fallbackUrl?: string;
  getCountryFlag: (code?: string | null) => string;
}

export default function ForensicLogDrawer({
  linkId,
  selectedLog,
  onClose,
  fallbackUrl,
  getCountryFlag,
}: ForensicLogDrawerProps) {
  const [profile, setProfile] = useState<any | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const effectiveLinkId = linkId || selectedLog?.linkId;

  useEffect(() => {
    if (!selectedLog?.id || !effectiveLinkId) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    setProfile(null);
    setProfileLoading(true);

    api
      .get(`/api/v1/traffic-director/links/${effectiveLinkId}/logs/${selectedLog.id}/profile`)
      .then((res) => {
        if (!cancelled) {
          setProfile(res.data?.data || null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLog?.id, effectiveLinkId]);

  const activeLog = profile?.selectedLog || selectedLog;

  const isTarget = activeLog
    ? activeLog.decision === 'target' ||
      (!activeLog.actionType &&
        activeLog.destinationUrl !== fallbackUrl &&
        !activeLog.isBot)
    : false;

  const fraudScore = activeLog?.fraudScore ?? 0;

  return (
    <Drawer
      isOpen={Boolean(selectedLog)}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title="Forensic Request & Visitor Lifetime Dossier"
      description={activeLog ? `Log ID: ${activeLog.id}` : undefined}
    >
      {activeLog && (
        <div className="space-y-5 text-xs">
          {/* Decision Banner */}
          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isTarget ? (
                <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-violet-500 shrink-0" />
              )}
              <div>
                <span className="text-[10px] uppercase font-bold text-gray-400">Routing Outcome</span>
                <h4 className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                  {isTarget ? 'TARGET OFFER ROUTED' : 'SAFE PAGE ORIGIN (CLOAKED)'}
                </h4>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`px-2.5 py-1 rounded-lg border font-mono font-bold ${fraudBadgeClass(fraudScore)}`}>
                Risk {fraudScore}/100
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                {activeLog.latencyMs || 1}ms
              </span>
            </div>
          </div>

          {/* Destination & Entry Context */}
          <div className="space-y-2">
            <span className="font-bold text-gray-400 uppercase text-[10px]">Delivered Destination URL</span>
            <div className="p-3 rounded-xl bg-gray-100 dark:bg-gray-800 font-mono text-violet-600 dark:text-violet-400 break-all flex items-center justify-between gap-2">
              <span>{activeLog.destinationUrl}</span>
              <a
                href={ensureExternalUrl(activeLog.destinationUrl)}
                target="_blank"
                rel="noreferrer"
                className="text-gray-400 hover:text-violet-600 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {activeLog.timestamp && (
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 font-mono text-gray-700 dark:text-gray-300">
                  {new Date(activeLog.timestamp).toLocaleString()}
                </span>
              )}
              {activeLog.entryDomain && (
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 font-mono text-gray-700 dark:text-gray-300">
                  Host: {activeLog.entryDomain}{activeLog.requestPath || ''}
                </span>
              )}
              {activeLog.integrationMethod && (
                <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-semibold">
                  Gateway: {activeLog.integrationMethod}
                </span>
              )}
              {activeLog.actionType && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                  Action: {activeLog.actionType} · HTTP {activeLog.responseStatus || 302}
                </span>
              )}
              {activeLog.visitSessionId && (
                <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-300 font-mono">
                  Session: {activeLog.visitSessionId}
                </span>
              )}
            </div>
          </div>

          {/* Attribution & Campaign Section */}
          <div className="p-3.5 rounded-xl bg-violet-50/40 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-800/40 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-violet-600 dark:text-violet-400">
              <Share2 className="w-3.5 h-3.5" />
              Acquisition &amp; Ad Attribution
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <span className="text-[10px] text-gray-400 block">Channel</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {activeLog.trafficChannel || 'Direct / Dark Social'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Referrer Host</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 break-all">
                  {activeLog.referrerDomain || activeLog.referrer || 'Direct'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Click ID Token</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 break-all">
                  {activeLog.clickIdType ? `${activeLog.clickIdType}: ${activeLog.clickId || 'present'}` : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Visitor Identity</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 break-all">
                  {activeLog.visitorHash || '—'}{' '}
                  <span className={activeLog.isUnique !== false ? 'text-emerald-600 font-bold' : 'text-amber-500'}>
                    ({activeLog.isUnique !== false ? 'Unique' : 'Repeat'})
                  </span>
                </span>
              </div>
              {(activeLog.utmSource || activeLog.utmMedium || activeLog.utmCampaign || activeLog.utmContent || activeLog.utmTerm) && (
                <div className="col-span-2">
                  <span className="text-[10px] text-gray-400 block">UTMs</span>
                  <span className="font-mono text-[11px] text-gray-800 dark:text-gray-200 break-all">
                    src={activeLog.utmSource || '—'} · med={activeLog.utmMedium || '—'} · cmp={activeLog.utmCampaign || '—'}
                    {activeLog.utmContent ? ` · cnt=${activeLog.utmContent}` : ''}
                    {activeLog.utmTerm ? ` · trm=${activeLog.utmTerm}` : ''}
                  </span>
                </div>
              )}
              {(activeLog.campaignId || activeLog.adsetId || activeLog.adId) && (
                <div className="col-span-2">
                  <span className="text-[10px] text-gray-400 block">Ad IDs</span>
                  <span className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                    camp={activeLog.campaignId || '—'} · adset={activeLog.adsetId || '—'} · ad={activeLog.adId || '—'}
                  </span>
                </div>
              )}
              {activeLog.queryParamsJson && typeof activeLog.queryParamsJson === 'object' && Object.keys(activeLog.queryParamsJson).length > 0 && (
                <div className="col-span-2 pt-1 border-t border-violet-200/40 dark:border-violet-800/30">
                  <span className="text-[10px] text-gray-400 block mb-1">Raw Query Parameters Stored</span>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(activeLog.queryParamsJson).map(([qk, qv]) => (
                      <span
                        key={qk}
                        className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-zinc-900/80 border border-violet-200/50 dark:border-violet-800/40 font-mono text-[10px] text-gray-700 dark:text-gray-300 break-all"
                      >
                        {qk}={String(qv)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Geo, Network & Hardware Telemetry Matrix */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                <Globe className="w-3 h-3" /> IP &amp; Geo
              </span>
              <p className="font-mono font-bold text-gray-900 dark:text-white break-all">{activeLog.ipAddress || '—'}</p>
              <p className="text-[11px] text-gray-600 dark:text-gray-300">
                {getCountryFlag(activeLog.country)} {activeLog.city && activeLog.city !== 'Unknown' ? `${activeLog.city}, ` : ''}
                {activeLog.region ? `${activeLog.region}, ` : ''}{activeLog.country || 'XX'}
                {activeLog.postalCode ? ` (${activeLog.postalCode})` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                <Cpu className="w-3 h-3" /> ISP / ASN / Connection
              </span>
              <p className="font-bold text-gray-900 dark:text-white">
                {activeLog.isp || activeLog.asnOrg || 'Unknown ISP'}
              </p>
              <p className="font-mono text-[11px] text-gray-500">
                {activeLog.asn ? `AS${activeLog.asn} · ` : ''}{activeLog.connectionType || activeLog.networkType || 'unknown'}
                {activeLog.connectionEffectiveType ? ` (${activeLog.connectionEffectiveType.toUpperCase()})` : ''}
                {activeLog.isVpn ? ' · VPN' : ''}{activeLog.isTor ? ' · TOR' : ''}{activeLog.isSpyService ? ` · Spy(${activeLog.spyServiceName || 'yes'})` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Device, Brand, OS &amp; Browser</span>
              <p className="font-bold text-gray-900 dark:text-white">
                {activeLog.deviceBrand ? `${activeLog.deviceBrand}` : ''}
                {activeLog.deviceModel ? ` (${activeLog.deviceModel})` : ''}
                {(activeLog.deviceBrand || activeLog.deviceModel) ? ' · ' : ''}
                {activeLog.deviceType || 'Unknown'} · {activeLog.os || 'Unknown OS'}{activeLog.osVersion ? ` ${activeLog.osVersion}` : ''}
              </p>
              <p className="text-[11px] text-gray-500">
                {activeLog.browser || 'Unknown Browser'}{activeLog.browserVersion ? ` ${activeLog.browserVersion}` : ''}
                {activeLog.language ? ` · ${activeLog.language}` : ''}
                {activeLog.requestType ? ` · ${activeLog.requestType}` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Rule &amp; Filter Gate Summary</span>
              <p className="font-bold text-violet-600 dark:text-violet-400">
                {activeLog.matchedRuleName || activeLog.botName || (isTarget ? 'Rule Matched' : 'Default Fallback')}
              </p>
              {activeLog.filterSummary && (
                <p className="font-mono text-[11px] text-gray-600 dark:text-gray-300">
                  Filters: {activeLog.filterSummary}
                </p>
              )}
              {(activeLog.threatReason || activeLog.threatFeedMatched) && (
                <p className="text-[11px] text-rose-500">
                  {activeLog.threatReason || activeLog.threatFeedMatched}
                </p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Timezone Integrity</span>
              <p className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                IP: {activeLog.timezone || '—'} · Client: {activeLog.clientTimezone || '—'}
              </p>
              {activeLog.hasTimezoneDelta && (
                <span className="text-[10px] font-bold text-amber-500">Timezone Mismatch Flagged</span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Hardware &amp; Fetch Probes</span>
              <p className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                Touch: {activeLog.touchPoints ?? '—'} · Webdriver: {activeLog.isWebdriver ? 'YES' : 'No'}
                {activeLog.screenWidth ? ` · ${activeLog.screenWidth}x${activeLog.screenHeight}` : ''}
                {activeLog.batteryLevel !== null && activeLog.batteryLevel !== undefined ? ` · Bat: ${Math.round(Number(activeLog.batteryLevel) * 100)}%` : ''}
              </p>
              {(activeLog.gpuRenderer || activeLog.secFetchSite || activeLog.isEmulated) && (
                <p className="font-mono text-[10px] text-gray-500 truncate">
                  {activeLog.secFetchSite ? `sec-fetch-site=${activeLog.secFetchSite} · ` : ''}
                  {activeLog.isEmulated ? 'Emulated · ' : ''}
                  {activeLog.gpuRenderer || ''}
                </p>
              )}
            </div>
          </div>

          {/* Per-Rule Filter Evaluations Breakdown */}
          {Array.isArray(activeLog.filterEvaluations) && activeLog.filterEvaluations.length > 0 && (
            <div className="space-y-1.5">
              <span className="font-bold text-gray-400 uppercase text-[10px]">
                Firewall Gate Breakdown ({activeLog.filterSummary || `${activeLog.filterPassedCount ?? 0}/${activeLog.filterTotalCount ?? activeLog.filterEvaluations.length}`})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeLog.filterEvaluations.map((chk: any, i: number) => (
                  <span
                    key={i}
                    className={`px-2 py-1 rounded-lg border font-mono text-[10.5px] font-semibold ${
                      chk.status === 'fail'
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                    }`}
                    title={chk.detail || chk.status}
                  >
                    {chk.name}: {chk.status.toUpperCase()}{chk.detail ? ` (${chk.detail})` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* User-Agent String */}
          {activeLog.userAgent && (
            <div className="space-y-1">
              <span className="font-bold text-gray-400 uppercase text-[10px]">Raw User-Agent</span>
              <p className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 font-mono text-[11px] text-gray-600 dark:text-gray-300 break-all">
                {activeLog.userAgent}
              </p>
            </div>
          )}

          {/* Full Lifetime Visitor Identity, Activity, Conversions & Behavioral Journey */}
          {(() => {
            const j = activeLog.sessionJourneyJson || {};
            const life = profile?.lifetime || null;
            const visits: any[] = Array.isArray(profile?.visits) ? profile.visits : [];
            const pixelEvents: any[] = Array.isArray(profile?.pixelEvents) ? profile.pixelEvents : [];

            const stops = life?.scrollStops?.length ? life.scrollStops : (Array.isArray(j.scrollStops) ? j.scrollStops : []);
            const forms = life?.formInteractions?.length ? life.formInteractions : (Array.isArray(j.formInteractions) ? j.formInteractions : []);
            const ctaClicks = life?.ctaClicks?.length ? life.ctaClicks : (Array.isArray(j.ctaClicks) ? j.ctaClicks : []);
            const outboundClicks = life?.outboundClicks?.length ? life.outboundClicks : (Array.isArray(j.outboundClicks) ? j.outboundClicks : []);
            const timeline = life?.timeline?.length ? life.timeline : (Array.isArray(j.timeline) ? j.timeline : []);

            const maxDepth = life ? life.maxScrollDepthPct : (j.maxScrollDepthPct ?? 0);
            const scrollUp = life ? life.totalScrollUp : (j.scrollUpCount ?? 0);
            const scrollDown = life ? life.totalScrollDown : (j.scrollDownCount ?? 0);
            const dwellMs = life ? life.totalActiveDwellMs : (j.activeDwellMs ?? 0);
            const pageMs = life ? life.totalPageMs : (j.totalPageMs ?? 0);
            const copyCount = life ? life.totalCopies : (j.copyCount ?? 0);

            const hasAnyBehavioralData =
              Boolean(activeLog.sessionJourneyJson) ||
              stops.length > 0 ||
              forms.length > 0 ||
              ctaClicks.length > 0 ||
              outboundClicks.length > 0 ||
              dwellMs > 0 ||
              maxDepth > 0;

            return (
              <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-gray-900 dark:text-white uppercase text-[10.5px] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-violet-500" />
                    Visitor Lifetime Profile &amp; Behavioral Journey
                  </span>
                  <div className="flex items-center gap-1.5">
                    {profileLoading && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-violet-500 font-semibold">
                        <Loader2 className="w-3 h-3 animate-spin" /> Syncing lifetime DB...
                      </span>
                    )}
                    {(activeLog.externalId || (life?.externalIdsSeen && life.externalIdsSeen.length > 0)) && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-600 dark:text-violet-300">
                        1st-Party ID: {activeLog.externalId || life.externalIdsSeen[0]}
                      </span>
                    )}
                  </div>
                </div>

                {/* Lifetime Identity Summary */}
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <span className="text-[10px] text-gray-400 block">First Seen</span>
                    <span className="font-mono font-semibold text-gray-900 dark:text-white">
                      {life?.firstSeenAt ? new Date(life.firstSeenAt).toLocaleString() : new Date(activeLog.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block">Last Seen</span>
                    <span className="font-mono font-semibold text-gray-900 dark:text-white">
                      {life?.lastSeenAt ? new Date(life.lastSeenAt).toLocaleString() : new Date(activeLog.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block">Lifetime Visits</span>
                    <span className="font-bold text-gray-900 dark:text-white">
                      {life?.totalVisits ?? 1} total ({life ? `${life.offerVisits} offer · ${life.safeVisits} safe` : (isTarget ? '1 offer' : '1 safe')})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block">Pixel / CAPI Events</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {life ? `${life.conversionsCount} events (${life.capiDispatchedCount} CAPI)` : `${pixelEvents.length} events`}
                    </span>
                  </div>
                </div>

                {/* Behavioral Engagement Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Max Scroll Depth</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {maxDepth}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Scroll Up / Down</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      ↑{scrollUp} · ↓{scrollDown}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Active Dwell / Page</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {(dwellMs / 1000).toFixed(1)}s{pageMs > 0 ? ` / ${(pageMs / 1000).toFixed(0)}s` : ''}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Clicks / Copies</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {ctaClicks.length + outboundClicks.length} / {copyCount}
                    </span>
                  </div>
                </div>

                {!profileLoading && !hasAnyBehavioralData && (
                  <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">No on-page scroll or form telemetry stored for this click yet</p>
                      <p className="text-[10.5px] opacity-85 mt-0.5">
                        Redirect clicks record server routing &amp; network forensics immediately. Scroll stops, dwell time, CTA clicks, and form payloads arrive once the visitor loads a page running your Async Universal Pixel tag.
                      </p>
                    </div>
                  </div>
                )}

                {/* Where Visitor Stopped Reading */}
                {stops.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Where Visitor Stopped Reading ({stops.length})
                    </span>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {stops.map((st: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200/70 dark:border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 dark:text-white truncate">
                              {st.depthPct}% · {st.sectionLabel || 'Section'}
                            </p>
                            {st.textSnippet && (
                              <p className="text-[10.5px] text-gray-500 truncate">{st.textSnippet}</p>
                            )}
                          </div>
                          <span className="shrink-0 font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                            Paused {((st.dwellMs || 0) / 1000).toFixed(1)}s
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CTA & Outbound Clicks */}
                {(ctaClicks.length > 0 || outboundClicks.length > 0) && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <MousePointerClick className="w-3 h-3" /> CTA &amp; Outbound Link Clicks ({ctaClicks.length + outboundClicks.length})
                    </span>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {[...ctaClicks.map((c: any) => ({ ...c, kind: 'CTA' })), ...outboundClicks.map((c: any) => ({ ...c, kind: 'Outbound' }))].map((c: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-gray-50 dark:bg-gray-800/40 border border-gray-200/70 dark:border-white/10">
                          <div className="min-w-0">
                            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-300 mr-1.5">
                              {c.kind}
                            </span>
                            <span className="font-semibold text-gray-800 dark:text-gray-200">{c.text || c.tag || 'Click'}</span>
                            {c.href && <p className="text-[10px] font-mono text-gray-400 truncate mt-0.5">{c.href}</p>}
                          </div>
                          <span className="text-[10px] font-mono text-gray-400 shrink-0">
                            {c.ts ? new Date(c.ts).toLocaleTimeString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Captured Form Submissions & Interactions (Safely Redacted) */}
                {forms.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Captured Form Payloads ({forms.length})
                    </span>
                    <div className="space-y-2">
                      {forms.map((fm: any, fIdx: number) => (
                        <div
                          key={fIdx}
                          className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-gray-900 dark:text-white">
                              {fm.formId || 'form'} ({fm.eventType === 'submit' ? 'Submitted' : 'Field Edit'})
                            </span>
                            {Array.isArray(fm.redactedKeys) && fm.redactedKeys.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-300">
                                Sensitive fields masked
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 gap-1 font-mono text-[10.5px]">
                            {Object.entries(fm.fields || {}).map(([k, v]) => (
                              <div key={k} className="flex items-start justify-between gap-2 border-t border-gray-200/50 dark:border-white/5 pt-1">
                                <span className="text-gray-500 shrink-0">{k}:</span>
                                <span className={v === '[REDACTED_SECRET]' ? 'text-amber-500 font-semibold' : 'text-gray-800 dark:text-gray-200 break-all text-right'}>
                                  {String(v)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Matched Pixel & CAPI Conversion Events */}
                {pixelEvents.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Matched Pixel &amp; Conversions API Events ({pixelEvents.length})
                    </span>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {pixelEvents.map((px: any) => (
                        <div
                          key={px.id}
                          className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 dark:text-white">
                              {px.eventName} <span className="text-[10px] font-mono text-gray-400">({px.platform})</span>
                            </p>
                            <p className="text-[10px] font-mono text-gray-500 truncate">
                              Pixel {px.pixelId} · Browser: {px.browserFired ? 'Yes' : 'No'} · CAPI: {px.capiFired ? (px.capiStatus || 'Sent') : 'No'}
                              {px.capiLatencyMs ? ` (${px.capiLatencyMs}ms)` : ''}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono text-gray-400 shrink-0">
                            {new Date(px.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* All Lifetime Visits History */}
                {visits.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <Database className="w-3 h-3" /> Lifetime Visit Log History ({visits.length}{life && life.totalVisits > visits.length ? ` of ${life.totalVisits}` : ''})
                    </span>
                    <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                      {visits.map((v: any) => (
                        <div
                          key={v.id}
                          className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                            v.id === activeLog.id
                              ? 'bg-violet-500/10 border-violet-500/30'
                              : 'bg-gray-50 dark:bg-gray-800/40 border-gray-200/70 dark:border-white/5'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 dark:text-white truncate">
                              {v.decision === 'target' ? 'OFFER' : 'SAFE'} · {v.integrationMethod || 'direct_route'} · {v.trafficChannel || 'Direct'}
                              {v.hasJourney ? ` · Scroll ${v.maxScrollDepthPct}% · ${(v.activeDwellMs / 1000).toFixed(1)}s` : ''}
                              {v.formsCount > 0 ? ` · ${v.formsCount} form(s)` : ''}
                            </p>
                            <p className="text-[10px] font-mono text-gray-500 truncate">
                              {v.ipAddress} · {v.city ? `${v.city}, ` : ''}{v.country || 'XX'} → {v.destinationUrl}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono text-gray-400 shrink-0">
                            {new Date(v.timestamp).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Complete Chronological Activity Timeline */}
                {timeline.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <Activity className="w-3 h-3 text-violet-500" /> Complete Chronological Activity Timeline ({timeline.length})
                    </span>
                    <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                      {timeline.map((ev: any, tIdx: number) => (
                        <div
                          key={tIdx}
                          className="flex items-start justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/60 dark:border-white/5"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-800 dark:text-gray-200 truncate">{ev.label}</p>
                            {ev.detail && <p className="text-[10px] text-gray-500 break-all">{ev.detail}</p>}
                          </div>
                          <span className="text-[10px] font-mono text-gray-400 shrink-0">
                            {ev.ts ? new Date(ev.ts).toLocaleTimeString() : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </Drawer>
  );
}
