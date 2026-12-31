"use client";

import React, { useState } from 'react';
import {
  Share2, Server, Shield, Clock, MapPin, Filter, Sparkles, ArrowUpRight,
  Cpu, Globe, CheckCircle2, AlertTriangle
} from 'lucide-react';

interface AnalyticsForensicPanelsProps {
  sourceAttribution: any[];
  ispBreakdown: any[];
  ruleDeliveryBreakdown: any[];
  hourlyHeatmap: any[];
  geoCityBreakdown: any[];
  postalBreakdown?: any[];
  utmBreakdown?: any[];
  adHierarchyBreakdown?: any[];
  techTelemetry?: {
    resolutions?: Array<{ name: string; count: number; percentage: number }>;
    connectionSpeeds?: Array<{ name: string; count: number; percentage: number }>;
    landingPages?: Array<{ path: string; title: string; total: number; target: number }>;
    adNetworks?: Array<{ name: string; count: number; percentage: number }>;
  };
  selectedChannel: string;
  onSelectChannel: (channel: string) => void;
  selectedAsn: string;
  onSelectAsn: (asn: string) => void;
  blockedAsns?: string[];
  onBlockAsn?: (asn: string, isp: string) => Promise<void> | void;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function formatActionLabel(action: string): string {
  const map: Record<string, string> = {
    proxy_target_offer: '200 Proxy (Offer)',
    proxy_safe_page: '200 Proxy (Safe)',
    redirect_302: '302 Redirect',
    redirect_301: '301 Redirect',
    redirect_307: '307 Redirect',
    rewrite: '200 Rewrite',
    js_replace: 'JS Replace',
  };
  return map[action] || action || '302 Redirect';
}

function formatGatewayLabel(gw: string): string {
  const map: Record<string, string> = {
    subdomain: 'Subdomain Edge',
    php_gateway: 'index.php Gateway',
    wordpress_plugin: 'Plugin (.zip)',
    wordpress_hook: 'WordPress PHP Hook',
    edge_middleware: 'Edge Middleware',
    cloudflare_edge_evaluate: 'Cloudflare Edge Eval',
    cloudflare_edge_redirect: 'Cloudflare Edge Redirect',
    universal_pixel: 'Universal Pixel Tag',
    js_tag: 'JS Tag',
    direct_route: 'Direct /r/ Link',
  };
  return map[gw] || gw || 'Direct';
}

export function fraudBadgeClass(score: number): string {
  if (score >= 70) return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25';
  if (score >= 35) return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25';
  return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25';
}

function getHeatCellClass(value: number, max: number, mode: 'total' | 'target' | 'bots'): string {
  if (value <= 0 || max <= 0) return 'bg-gray-100 dark:bg-zinc-800/60 text-transparent';
  const ratio = value / max;
  if (mode === 'target') {
    if (ratio > 0.75) return 'bg-emerald-600 text-white';
    if (ratio > 0.5) return 'bg-emerald-500/75 text-white';
    if (ratio > 0.25) return 'bg-emerald-500/45 text-emerald-950 dark:text-emerald-100';
    return 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300';
  }
  if (mode === 'bots') {
    if (ratio > 0.75) return 'bg-rose-600 text-white';
    if (ratio > 0.5) return 'bg-rose-500/75 text-white';
    if (ratio > 0.25) return 'bg-rose-500/45 text-rose-950 dark:text-rose-100';
    return 'bg-rose-500/20 text-rose-700 dark:text-rose-300';
  }
  if (ratio > 0.75) return 'bg-violet-600 text-white';
  if (ratio > 0.5) return 'bg-violet-500/75 text-white';
  if (ratio > 0.25) return 'bg-violet-500/45 text-violet-950 dark:text-violet-100';
  return 'bg-violet-500/20 text-violet-700 dark:text-violet-300';
}

export default function AnalyticsForensicPanels({
  sourceAttribution,
  ispBreakdown,
  ruleDeliveryBreakdown,
  hourlyHeatmap,
  geoCityBreakdown,
  postalBreakdown = [],
  utmBreakdown = [],
  adHierarchyBreakdown = [],
  techTelemetry,
  selectedChannel,
  onSelectChannel,
  selectedAsn,
  onSelectAsn,
  blockedAsns = [],
  onBlockAsn,
}: AnalyticsForensicPanelsProps) {
  const [heatMode, setHeatMode] = useState<'total' | 'target' | 'bots'>('total');
  const [geoTab, setGeoTab] = useState<'cities' | 'postal'>('cities');
  const [blockingAsn, setBlockingAsn] = useState<string | null>(null);

  const heatMapLookup = new Map<string, any>();
  let maxHeatVal = 0;
  for (const cell of hourlyHeatmap) {
    heatMapLookup.set(`${cell.dow}-${cell.hour}`, cell);
    const val = heatMode === 'target' ? cell.target : heatMode === 'bots' ? cell.bots : cell.total;
    if (val > maxHeatVal) maxHeatVal = val;
  }

  return (
    <div className="space-y-6">
      {/* ─── 1. Acquisition Source & Campaign Attribution Matrix ───────────── */}
      <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-violet-500" />
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Acquisition Channel &amp; Campaign Attribution
              </h3>
              <p className="text-xs text-gray-400">
                Normalized traffic sources, UTM campaigns, click IDs (fbclid/gclid/ttclid), uniqueness &amp; risk
              </p>
            </div>
          </div>
          {selectedChannel && (
            <button
              type="button"
              onClick={() => onSelectChannel('')}
              className="px-2.5 py-1 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 text-xs font-semibold hover:bg-violet-500/20 transition cursor-pointer self-start sm:self-auto"
            >
              Clear Channel Filter ({selectedChannel}) &times;
            </button>
          )}
        </div>

        {sourceAttribution.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-gray-200/80 dark:border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-400 uppercase tracking-wider border-b border-gray-200/80 dark:border-white/10">
                <tr>
                  <th className="py-2.5 px-3.5">Channel</th>
                  <th className="py-2.5 px-3.5">Referrer Host</th>
                  <th className="py-2.5 px-3.5">UTM Source / Campaign</th>
                  <th className="py-2.5 px-3.5">Click ID</th>
                  <th className="py-2.5 px-3.5 text-right">Hits (Unique)</th>
                  <th className="py-2.5 px-3.5 text-right">Target %</th>
                  <th className="py-2.5 px-3.5 text-right">Bots</th>
                  <th className="py-2.5 px-3.5 text-right">Conv</th>
                  <th className="py-2.5 px-3.5 text-right">Avg Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {sourceAttribution.map((row, idx) => {
                  const isActive = selectedChannel === row.channel;
                  return (
                    <tr
                      key={`${row.channel}-${row.referrerDomain}-${row.utmCampaign}-${idx}`}
                      onClick={() => onSelectChannel(isActive ? '' : row.channel)}
                      className={`cursor-pointer transition ${
                        isActive
                          ? 'bg-violet-500/15'
                          : 'hover:bg-violet-500/5 dark:hover:bg-violet-500/10'
                      }`}
                    >
                      <td className="py-2.5 px-3.5 font-bold text-gray-900 dark:text-white whitespace-nowrap">
                        {row.channel}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-gray-600 dark:text-gray-300">
                        {row.referrerDomain}
                      </td>
                      <td className="py-2.5 px-3.5 text-gray-600 dark:text-gray-300">
                        {row.utmSource || row.utmCampaign ? (
                          <span className="font-mono text-[11px]">
                            {row.utmSource || '—'} / {row.utmCampaign || '—'}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5">
                        {row.clickIdType ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-mono text-[10px] font-bold">
                            {row.clickIdType}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-[11px]">None</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-gray-900 dark:text-white">
                        {row.total}{' '}
                        <span className="text-gray-400 font-normal">({row.uniqueHits})</span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {row.targetRatePct}%
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                        {row.bots}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-violet-600 dark:text-violet-400">
                        {row.conversions || 0}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <span className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold ${fraudBadgeClass(row.avgFraudScore)}`}>
                          {row.avgFraudScore}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-400">
            No acquisition attribution data in this window.
          </div>
        )}
      </div>

      {/* ─── 2. ISP/Carrier Forensics & Rule/Gateway Delivery Performance ──── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Carriers & ASNs */}
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-500" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  ISP / Carrier &amp; ASN Forensics
                </h3>
                <p className="text-xs text-gray-400">Click an ASN to filter logs by carrier or datacenter</p>
              </div>
            </div>
            {selectedAsn && (
              <button
                type="button"
                onClick={() => onSelectAsn('')}
                className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
              >
                Clear AS{selectedAsn}
              </button>
            )}
          </div>

          {ispBreakdown.length > 0 ? (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {ispBreakdown.map((item, idx) => {
                const isCloud = item.networkType === 'datacenter' || item.networkType === 'vpn';
                const isActive = selectedAsn === item.asn;
                return (
                  <div
                    key={`${item.asn}-${idx}`}
                    onClick={() => item.asn !== 'Unknown' && onSelectAsn(isActive ? '' : item.asn)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 text-xs ${
                      isActive
                        ? 'bg-violet-500/15 border-violet-500/40'
                        : 'bg-gray-50/70 dark:bg-zinc-800/40 border-gray-200/70 dark:border-zinc-800 hover:border-violet-400/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 dark:text-white truncate">
                          {item.isp || item.asnOrg}
                        </span>
                        {item.asn !== 'Unknown' && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-zinc-700 text-gray-700 dark:text-gray-300">
                            AS{item.asn}
                          </span>
                        )}
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          isCloud
                            ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {item.networkType}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-gray-400 truncate mt-0.5">{item.asnOrg}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono">
                        <div className="font-bold text-gray-900 dark:text-white">{item.total} hits</div>
                        <div className="text-[10.5px] text-emerald-600 dark:text-emerald-400">{item.targetRatePct}% target</div>
                      </div>
                      {onBlockAsn && item.asn && item.asn !== 'Unknown' && (() => {
                        const cleanAsn = String(item.asn).replace(/^AS/i, '');
                        const isBlocked = blockedAsns.some(b => b.replace(/^AS/i, '') === cleanAsn);
                        return (
                          <button
                            type="button"
                            disabled={isBlocked || blockingAsn === cleanAsn}
                            onClick={async (e) => {
                              e.stopPropagation();
                              setBlockingAsn(cleanAsn);
                              try {
                                await onBlockAsn(cleanAsn, item.isp || item.asnOrg);
                              } finally {
                                setBlockingAsn(null);
                              }
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              isBlocked
                                ? 'bg-rose-500/10 text-rose-500 border-rose-500/20 cursor-default'
                                : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-zinc-700 hover:bg-rose-600 hover:text-white hover:border-rose-600'
                            }`}
                          >
                            {isBlocked ? 'Blocked ✓' : (blockingAsn === cleanAsn ? '...' : 'Block ASN')}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-gray-400">No ASN/ISP telemetry recorded yet.</div>
          )}
        </div>

        {/* Rule & Delivery Method Performance */}
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-500" />
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Rule &amp; Gateway Delivery Matrix
              </h3>
              <p className="text-xs text-gray-400">Matched routing rules, HTTP delivery mode, and entry gateway</p>
            </div>
          </div>

          {ruleDeliveryBreakdown.length > 0 ? (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {ruleDeliveryBreakdown.map((item, idx) => (
                <div
                  key={`${item.ruleName}-${item.actionType}-${idx}`}
                  className="p-3 rounded-xl bg-gray-50/70 dark:bg-zinc-800/40 border border-gray-200/70 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-gray-900 dark:text-white truncate">{item.ruleName}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400">
                        {formatActionLabel(item.actionType)}
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-gray-200/70 dark:bg-zinc-700 text-gray-700 dark:text-gray-300">
                        {formatGatewayLabel(item.integrationMethod)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="font-bold text-gray-900 dark:text-white">{item.total}</div>
                    <div className="text-[10.5px] text-emerald-600 dark:text-emerald-400">{item.targetRatePct}% target</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-gray-400">No rule delivery records yet.</div>
          )}
        </div>
      </div>

      {/* ─── 3. 24x7 Temporal Heatmap & City Geo Drilldown ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 24x7 Heatmap */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-500" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  24 &times; 7 Hourly Activity Heatmap (UTC)
                </h3>
                <p className="text-xs text-gray-400">Spot peak human conversion windows vs. ad-reviewer bot bursts</p>
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-zinc-800">
              {[
                { id: 'total', label: 'All' },
                { id: 'target', label: 'Humans' },
                { id: 'bots', label: 'Bots' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setHeatMode(m.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    heatMode === m.id
                      ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-2xs'
                      : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[600px] space-y-1">
              <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[9px] font-mono text-gray-400 pb-1">
                <span />
                {HOURS.map((h) => (
                  <span key={h} className="text-center">
                    {String(h).padStart(2, '0')}
                  </span>
                ))}
              </div>
              {DAYS.map((dayLabel, dow) => (
                <div key={dayLabel} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                  <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">{dayLabel}</span>
                  {HOURS.map((h) => {
                    const cell = heatMapLookup.get(`${dow}-${h}`);
                    const val = cell
                      ? heatMode === 'target'
                        ? cell.target
                        : heatMode === 'bots'
                          ? cell.bots
                          : cell.total
                      : 0;
                    return (
                      <div
                        key={h}
                        title={`${dayLabel} ${String(h).padStart(2, '0')}:00 UTC — Total: ${cell?.total || 0}, Target: ${cell?.target || 0}, Bots: ${cell?.bots || 0}`}
                        className={`h-5 rounded-sm flex items-center justify-center text-[9px] font-mono font-bold transition ${getHeatCellClass(val, maxHeatVal, heatMode)}`}
                      >
                        {val > 0 ? val : ''}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* City / Region & Postal Code Geo Drilldown */}
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-500" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Geo &amp; PIN Drilldown
                </h3>
                <p className="text-xs text-gray-400">Cities, regions &amp; postal codes</p>
              </div>
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-zinc-800 text-[10.5px] font-semibold">
              <button
                type="button"
                onClick={() => setGeoTab('cities')}
                className={`px-2 py-1 rounded-md cursor-pointer transition ${
                  geoTab === 'cities' ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-2xs' : 'text-gray-500'
                }`}
              >
                Cities
              </button>
              <button
                type="button"
                onClick={() => setGeoTab('postal')}
                className={`px-2 py-1 rounded-md cursor-pointer transition ${
                  geoTab === 'postal' ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-2xs' : 'text-gray-500'
                }`}
              >
                PIN / ZIP ({postalBreakdown.length})
              </button>
            </div>
          </div>

          {geoTab === 'cities' ? (
            geoCityBreakdown.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {geoCityBreakdown.map((g, idx) => (
                  <div
                    key={`${g.country}-${g.region}-${g.city}-${idx}`}
                    className="p-2.5 rounded-xl bg-gray-50/70 dark:bg-zinc-800/40 border border-gray-200/70 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base">{g.flag}</span>
                      <div className="min-w-0">
                        <div className="font-semibold text-gray-900 dark:text-white truncate">
                          {g.city !== 'Unknown' ? g.city : g.country}
                        </div>
                        <div className="text-[10px] text-gray-400 truncate">
                          {g.region !== 'Unknown Region' ? `${g.region}, ` : ''}{g.country}
                          {g.spoofedTz > 0 && (
                            <span className="ml-1.5 text-amber-500 font-semibold">
                              · {g.spoofedTz} TZ spoof
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-bold text-gray-900 dark:text-white">{g.total}</div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400">{g.targetRatePct}%</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">No city/region telemetry yet.</div>
            )
          ) : postalBreakdown.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {postalBreakdown.map((p, idx) => (
                <div
                  key={`${p.postalCode}-${p.country}-${idx}`}
                  className="p-2.5 rounded-xl bg-gray-50/70 dark:bg-zinc-800/40 border border-gray-200/70 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{p.flag}</span>
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-gray-900 dark:text-white">{p.postalCode}</div>
                      <div className="text-[10px] text-gray-400 truncate">
                        {p.city !== 'Unknown' ? `${p.city}, ` : ''}{p.country}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="font-bold text-gray-900 dark:text-white">{p.total}</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400">{p.targetRatePct}%</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-gray-400">No postal/PIN telemetry recorded yet.</div>
          )}
        </div>
      </div>

      {/* ─── 4. Full UTM Matrix & Paid Ad Hierarchy (Campaign -> Adset -> Ad) ─ */}
      {(utmBreakdown.length > 0 || adHierarchyBreakdown.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-violet-500" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Full UTM Matrix (Source / Medium / Content / Term)
                </h3>
                <p className="text-xs text-gray-400">Granular campaign tag breakdown across paid and organic links</p>
              </div>
            </div>
            {utmBreakdown.length > 0 ? (
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-gray-200/80 dark:border-white/10 text-gray-400 uppercase text-[10px]">
                    <tr>
                      <th className="py-2 pr-2">Source / Medium</th>
                      <th className="py-2 px-2">Campaign</th>
                      <th className="py-2 px-2">Content / Term</th>
                      <th className="py-2 px-2 text-right">Clicks</th>
                      <th className="py-2 pl-2 text-right">Offer %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {utmBreakdown.map((u, i) => (
                      <tr key={i} className="hover:bg-gray-50/60 dark:hover:bg-white/5">
                        <td className="py-2 pr-2 font-mono text-[11px] font-semibold text-gray-900 dark:text-white">
                          {u.utmSource} / <span className="text-gray-500">{u.utmMedium}</span>
                        </td>
                        <td className="py-2 px-2 text-gray-700 dark:text-gray-300 truncate max-w-[130px]">{u.utmCampaign}</td>
                        <td className="py-2 px-2 font-mono text-[10px] text-gray-500 truncate max-w-[130px]">
                          {u.utmContent} · {u.utmTerm}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-gray-900 dark:text-white">{u.total}</td>
                        <td className="py-2 pl-2 text-right font-mono text-emerald-600 dark:text-emerald-400 font-bold">{u.targetRatePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">No UTM tag traffic recorded yet.</div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Ad Account Hierarchy (Campaign / Adset / Ad IDs)
                </h3>
                <p className="text-xs text-gray-400">Auto-captured Meta, TikTok, and Google Ads dynamic macro IDs</p>
              </div>
            </div>
            {adHierarchyBreakdown.length > 0 ? (
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-gray-200/80 dark:border-white/10 text-gray-400 uppercase text-[10px]">
                    <tr>
                      <th className="py-2 pr-2">Campaign ID</th>
                      <th className="py-2 px-2">Adset ID</th>
                      <th className="py-2 px-2">Ad ID</th>
                      <th className="py-2 px-2 text-right">Clicks</th>
                      <th className="py-2 pl-2 text-right">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-mono text-[11px]">
                    {adHierarchyBreakdown.map((h, i) => (
                      <tr key={i} className="hover:bg-gray-50/60 dark:hover:bg-white/5">
                        <td className="py-2 pr-2 text-gray-900 dark:text-white truncate max-w-[110px]">{h.campaignId}</td>
                        <td className="py-2 px-2 text-gray-600 dark:text-gray-300 truncate max-w-[110px]">{h.adsetId}</td>
                        <td className="py-2 px-2 text-gray-600 dark:text-gray-300 truncate max-w-[110px]">{h.adId}</td>
                        <td className="py-2 px-2 text-right font-bold text-gray-900 dark:text-white">{h.total}</td>
                        <td className="py-2 pl-2 text-right font-bold text-emerald-600 dark:text-emerald-400">{h.target}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">No ad macro IDs recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* ─── 5. Hardware Resolutions, Network Speeds & Top Landing Paths ────── */}
      {techTelemetry && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-violet-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Screen Resolutions</h4>
            </div>
            {(techTelemetry.resolutions || []).length > 0 ? (
              <div className="space-y-2">
                {techTelemetry.resolutions!.slice(0, 6).map((r) => (
                  <div key={r.name} className="flex items-center justify-between text-xs">
                    <span className="font-mono text-gray-700 dark:text-gray-300">{r.name}</span>
                    <span className="font-mono font-bold text-gray-900 dark:text-white">{r.count} ({r.percentage}%)</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-4 text-xs text-gray-400">Captured on JS Tag &amp; Pixel loads</div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Client Network Speed &amp; Ad Networks</h4>
            </div>
            {(techTelemetry.connectionSpeeds || []).length > 0 ? (
              <div className="space-y-2">
                {techTelemetry.connectionSpeeds!.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-gray-700 dark:text-gray-300">{c.name}</span>
                    <span className="font-mono font-bold text-gray-900 dark:text-white">{c.count} ({c.percentage}%)</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {(techTelemetry.adNetworks || []).slice(0, 5).map((n) => (
                  <div key={n.name} className="flex items-center justify-between text-xs">
                    <span className="text-gray-700 dark:text-gray-300 truncate max-w-[160px]">{n.name}</span>
                    <span className="font-mono font-bold text-gray-900 dark:text-white">{n.count} ({n.percentage}%)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <ArrowUpRight className="w-4 h-4 text-emerald-500" />
              <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Top Landing Paths</h4>
            </div>
            {(techTelemetry.landingPages || []).length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {techTelemetry.landingPages!.slice(0, 6).map((lp, idx) => (
                  <div key={`${lp.path}-${idx}`} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono text-gray-800 dark:text-gray-200 truncate">{lp.path}</div>
                      {lp.title && lp.title !== 'Untitled / Redirect' && (
                        <div className="text-[10px] text-gray-400 truncate">{lp.title}</div>
                      )}
                    </div>
                    <span className="font-mono font-bold text-gray-900 dark:text-white shrink-0">{lp.total}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-4 text-xs text-gray-400">No path telemetry recorded yet</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
