"use client";

import React from 'react';
import { ExternalLink, ShieldAlert, ShieldCheck, Globe, Cpu, Share2, MousePointerClick, ScrollText, Clock, FileText } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { ensureExternalUrl } from '@/lib/url';
import { fraudBadgeClass } from './AnalyticsForensicPanels';

interface ForensicLogDrawerProps {
  selectedLog: any | null;
  onClose: () => void;
  fallbackUrl?: string;
  getCountryFlag: (code?: string | null) => string;
}

export default function ForensicLogDrawer({
  selectedLog,
  onClose,
  fallbackUrl,
  getCountryFlag,
}: ForensicLogDrawerProps) {
  const isTarget = selectedLog
    ? selectedLog.decision === 'target' ||
      (!selectedLog.actionType &&
        selectedLog.destinationUrl !== fallbackUrl &&
        !selectedLog.isBot)
    : false;

  const fraudScore = selectedLog?.fraudScore ?? 0;

  return (
    <Drawer
      isOpen={Boolean(selectedLog)}
      onClose={onClose}
      maxWidth="max-w-xl"
      title="Forensic Request & Attribution Inspector"
      description={selectedLog ? `Log ID: ${selectedLog.id}` : undefined}
    >
      {selectedLog && (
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
                {selectedLog.latencyMs || 1}ms
              </span>
            </div>
          </div>

          {/* Destination & Entry Context */}
          <div className="space-y-2">
            <span className="font-bold text-gray-400 uppercase text-[10px]">Delivered Destination URL</span>
            <div className="p-3 rounded-xl bg-gray-100 dark:bg-gray-800 font-mono text-violet-600 dark:text-violet-400 break-all flex items-center justify-between gap-2">
              <span>{selectedLog.destinationUrl}</span>
              <a
                href={ensureExternalUrl(selectedLog.destinationUrl)}
                target="_blank"
                rel="noreferrer"
                className="text-gray-400 hover:text-violet-600 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            {(selectedLog.entryDomain || selectedLog.integrationMethod || selectedLog.actionType) && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                {selectedLog.entryDomain && (
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 font-mono text-gray-700 dark:text-gray-300">
                    Host: {selectedLog.entryDomain}{selectedLog.requestPath || ''}
                  </span>
                )}
                {selectedLog.integrationMethod && (
                  <span className="px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-semibold">
                    Gateway: {selectedLog.integrationMethod}
                  </span>
                )}
                {selectedLog.actionType && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                    Action: {selectedLog.actionType}
                  </span>
                )}
              </div>
            )}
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
                  {selectedLog.trafficChannel || 'Direct / Dark Social'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Referrer Host</span>
                <span className="font-mono text-gray-800 dark:text-gray-200">
                  {selectedLog.referrerDomain || 'Direct'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Click ID Token</span>
                <span className="font-mono text-gray-800 dark:text-gray-200 break-all">
                  {selectedLog.clickIdType ? `${selectedLog.clickIdType}: ${selectedLog.clickId || 'present'}` : 'None'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 block">Visitor Identity</span>
                <span className="font-mono text-gray-800 dark:text-gray-200">
                  {selectedLog.visitorHash || '—'}{' '}
                  <span className={selectedLog.isUnique !== false ? 'text-emerald-600 font-bold' : 'text-amber-500'}>
                    ({selectedLog.isUnique !== false ? 'Unique' : 'Repeat'})
                  </span>
                </span>
              </div>
              {(selectedLog.utmSource || selectedLog.utmCampaign || selectedLog.utmContent) && (
                <div className="col-span-2">
                  <span className="text-[10px] text-gray-400 block">UTMs</span>
                  <span className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                    src={selectedLog.utmSource || '—'} · med={selectedLog.utmMedium || '—'} · cmp={selectedLog.utmCampaign || '—'}
                    {selectedLog.utmContent ? ` · cnt=${selectedLog.utmContent}` : ''}
                  </span>
                </div>
              )}
              {(selectedLog.campaignId || selectedLog.adsetId || selectedLog.adId) && (
                <div className="col-span-2">
                  <span className="text-[10px] text-gray-400 block">Ad IDs</span>
                  <span className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                    camp={selectedLog.campaignId || '—'} · adset={selectedLog.adsetId || '—'} · ad={selectedLog.adId || '—'}
                  </span>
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
              <p className="font-mono font-bold text-gray-900 dark:text-white">{selectedLog.ipAddress || '127.0.0.1'}</p>
              <p className="text-[11px] text-gray-600 dark:text-gray-300">
                {getCountryFlag(selectedLog.country)} {selectedLog.city ? `${selectedLog.city}, ` : ''}
                {selectedLog.region ? `${selectedLog.region}, ` : ''}{selectedLog.country || 'US'}
                {selectedLog.postalCode ? ` (${selectedLog.postalCode})` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                <Cpu className="w-3 h-3" /> ISP / ASN / Connection
              </span>
              <p className="font-bold text-gray-900 dark:text-white">
                {selectedLog.isp || selectedLog.asnOrg || 'Residential'}
              </p>
              <p className="font-mono text-[11px] text-gray-500">
                {selectedLog.asn ? `AS${selectedLog.asn} · ` : ''}{selectedLog.connectionType || selectedLog.networkType || 'residential'}
                {selectedLog.isVpn ? ' · VPN' : ''}{selectedLog.isTor ? ' · TOR' : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Device, Brand, OS &amp; Browser</span>
              <p className="font-bold text-gray-900 dark:text-white">
                {selectedLog.deviceBrand ? `${selectedLog.deviceBrand} · ` : ''}{selectedLog.deviceType || 'Desktop'} · {selectedLog.os || 'OS'}
              </p>
              <p className="text-[11px] text-gray-500">
                {selectedLog.browser || 'Browser'}
                {selectedLog.language ? ` · ${selectedLog.language}` : ''}
                {selectedLog.requestType ? ` · ${selectedLog.requestType}` : ''}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Rule &amp; Filter Gate Summary</span>
              <p className="font-bold text-violet-600 dark:text-violet-400">
                {selectedLog.matchedRuleName || selectedLog.botName || (isTarget ? 'Rule Matched' : 'Default Fallback')}
              </p>
              {selectedLog.filterSummary && (
                <p className="font-mono text-[11px] text-gray-600 dark:text-gray-300">
                  Filters: {selectedLog.filterSummary}
                </p>
              )}
              {selectedLog.threatReason && (
                <p className="text-[11px] text-rose-500">{selectedLog.threatReason}</p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Timezone Integrity</span>
              <p className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                IP: {selectedLog.timezone || '—'} · Client: {selectedLog.clientTimezone || '—'}
              </p>
              {selectedLog.hasTimezoneDelta && (
                <span className="text-[10px] font-bold text-amber-500">Timezone Mismatch Flagged</span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200/80 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Hardware Probes</span>
              <p className="font-mono text-[11px] text-gray-800 dark:text-gray-200">
                Touch: {selectedLog.touchPoints ?? '—'} · Webdriver: {selectedLog.isWebdriver ? 'YES' : 'No'}
                {selectedLog.screenWidth ? ` · ${selectedLog.screenWidth}x${selectedLog.screenHeight}` : ''}
              </p>
              {selectedLog.gpuRenderer && (
                <p className="font-mono text-[10px] text-gray-500 truncate">{selectedLog.gpuRenderer}</p>
              )}
            </div>
          </div>

          {/* Per-Rule Filter Evaluations Breakdown */}
          {Array.isArray(selectedLog.filterEvaluations) && selectedLog.filterEvaluations.length > 0 && (
            <div className="space-y-1.5">
              <span className="font-bold text-gray-400 uppercase text-[10px]">
                Firewall Gate Breakdown ({selectedLog.filterSummary || `${selectedLog.filterPassedCount ?? 0}/${selectedLog.filterTotalCount ?? selectedLog.filterEvaluations.length}`})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {selectedLog.filterEvaluations.map((chk: any, i: number) => (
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
          {selectedLog.userAgent && (
            <div className="space-y-1">
              <span className="font-bold text-gray-400 uppercase text-[10px]">Raw User-Agent</span>
              <p className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 font-mono text-[11px] text-gray-600 dark:text-gray-300 break-all">
                {selectedLog.userAgent}
              </p>
            </div>
          )}

          {/* Deep Visitor Behavioral Journey & Form Payloads */}
          {(selectedLog.sessionJourneyJson || selectedLog.externalId) && (() => {
            const j = selectedLog.sessionJourneyJson || {};
            const stops = Array.isArray(j.scrollStops) ? j.scrollStops : [];
            const forms = Array.isArray(j.formInteractions) ? j.formInteractions : [];
            const clicks = Array.isArray(j.ctaClicks) ? j.ctaClicks : [];
            const outbound = Array.isArray(j.outboundClicks) ? j.outboundClicks : [];
            const timeline = Array.isArray(j.timeline) ? j.timeline : [];

            return (
              <div className="space-y-4 pt-3 border-t border-gray-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-900 dark:text-white uppercase text-[10.5px] flex items-center gap-1.5">
                    <ScrollText className="w-3.5 h-3.5 text-violet-500" />
                    Visitor Activity &amp; Behavior Journey
                  </span>
                  {selectedLog.externalId && (
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-600 dark:text-violet-300">
                      1st-Party ID: {selectedLog.externalId}
                    </span>
                  )}
                </div>

                {/* Behavioral Engagement Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Max Scroll Depth</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {j.maxScrollDepthPct ?? 0}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Scroll Up / Down</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      ↑{j.scrollUpCount ?? 0} · ↓{j.scrollDownCount ?? 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Active Dwell Time</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {((j.activeDwellMs ?? 0) / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-white/10">
                    <span className="text-[10px] text-gray-400 block">Clicks / Copies</span>
                    <span className="font-bold text-sm text-gray-900 dark:text-white">
                      {clicks.length + outbound.length} / {j.copyCount ?? 0}
                    </span>
                  </div>
                </div>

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

                {/* Chronological Activity Timeline */}
                {timeline.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="font-bold text-gray-400 uppercase text-[10px] flex items-center gap-1">
                      <MousePointerClick className="w-3 h-3" /> Chronological Activity Timeline ({timeline.length})
                    </span>
                    <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                      {timeline.map((ev: any, tIdx: number) => (
                        <div
                          key={tIdx}
                          className="flex items-start justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/60 dark:border-white/5"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-800 dark:text-gray-200 truncate">{ev.label}</p>
                            {ev.detail && <p className="text-[10px] text-gray-500 truncate">{ev.detail}</p>}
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
