"use client";

import React from 'react';
import { 
  Layers, ArrowUp, ArrowDown, 
  Power, Trash2, ExternalLink, Plus 
} from 'lucide-react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { ensureExternalUrl } from '@/lib/url';
import { resolveLinkIntegrationMode } from '@/lib/integration-modes';

export interface LinkRoutingRulesTabProps {
  linkId: string;
  linkData: any;
  shieldMode?: 'server' | 'client_shield';
  setShieldMode?: (mode: 'server' | 'client_shield') => void;
  datacenterBlocked?: boolean;
  setDatacenterBlocked?: (val: boolean) => void;
  blockSpyServices?: boolean;
  setBlockSpyServices?: (val: boolean) => void;
  blockVpn?: boolean;
  setBlockVpn?: (val: boolean) => void;
  warmupUntil?: string;
  setWarmupUntil?: (val: string) => void;
  rampUpEnabled?: boolean;
  setRampUpEnabled?: (val: boolean) => void;
  rampUpDurationHours?: number;
  setRampUpDurationHours?: (val: number) => void;
  savingShield?: boolean;
  handleUpdateShieldSettings?: () => Promise<void>;
  fallbackUrl?: string;
  setFallbackUrl?: (val: string) => void;
  safePageProxyMode?: boolean;
  setSafePageProxyMode?: (val: boolean) => void;
  savingFallback?: boolean;
  handleUpdateFallback?: () => Promise<void>;
  handleMoveRule: (index: number, direction: 'up' | 'down') => Promise<void>;
  handleToggleRuleActive: (rule: any) => Promise<void>;
  setEditingRule: (rule: any) => void;
  setDeleteRuleConfirm: (val: { isOpen: boolean; rule: any; loading: boolean }) => void;
  setIsRuleModalOpen: (open: boolean) => void;
  setIsEmbedModalOpen?: (open: boolean) => void;
  onRefreshRules?: () => void;
}

export default function LinkRoutingRulesTab({
  linkId,
  linkData,
  handleMoveRule,
  handleToggleRuleActive,
  setEditingRule,
  setDeleteRuleConfirm,
  setIsRuleModalOpen,
  setIsEmbedModalOpen,
  onRefreshRules,
}: LinkRoutingRulesTabProps) {
  const [balancingGroup, setBalancingGroup] = React.useState<string | null>(null);

  const handleAutoBalanceGroup = async (groupName: string) => {
    const groupRules = (linkData?.rules || []).filter(
      (r: any) => r?.isActive && String(r?.splitGroup || '').trim() === groupName
    );
    if (groupRules.length === 0) return;

    const baseWeight = Math.floor(100 / groupRules.length);
    const remainder = 100 - baseWeight * groupRules.length;

    try {
      setBalancingGroup(groupName);
      await Promise.all(
        groupRules.map((r: any, idx: number) =>
          api.put(`/api/v1/traffic-director/rules/${r.id}`, {
            weight: baseWeight + (idx === groupRules.length - 1 ? remainder : 0),
          })
        )
      );
      toast.success(`Split Group "${groupName}" auto-balanced to 100%`);
      if (onRefreshRules) onRefreshRules();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to auto-balance split weights');
    } finally {
      setBalancingGroup(null);
    }
  };
  return (
    <div className="space-y-6">
      {resolveLinkIntegrationMode(linkData).mode === 'pixel_only' && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Analytics &amp; Pixel / CAPI Only Mode Active (Cloaking Disabled)
            </div>
            <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
              Visitors pass directly to your website without cloaking blocks. Routing Rules are optional — manage your tracking &amp; CAPI in Pixel Manager or click Edit Details to enable cloaking anytime.
            </p>
          </div>
        </div>
      )}

      {/* Rules Decision Sequence Banner */}
      <div className="p-3 px-4 rounded-xl bg-violet-500/10 dark:bg-violet-500/15 border border-violet-500/20 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-violet-500/20 text-violet-600 dark:text-violet-400 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-violet-700 dark:text-violet-300">Priority Matrix Evaluation (Top-to-Bottom)</span>
            <InfoTooltip content="Requests are evaluated against each rule in sequence. Rules sharing a Split Group allocate traffic cumulatively up to 100%." />
          </div>
        </div>
        {(() => {
          const groups = new Map<string, number>();
          for (const r of linkData?.rules || []) {
            if (r?.isActive && r?.splitGroup) {
              groups.set(r.splitGroup, (groups.get(r.splitGroup) || 0) + Number(r.weight ?? 0));
            }
          }
          if (groups.size === 0) return null;
          return (
            <div className="flex flex-wrap items-center gap-2">
              {Array.from(groups.entries()).map(([gName, sum]) => (
                <div key={gName} className="inline-flex items-center gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                      sum === 100
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        : sum > 100
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                    }`}
                  >
                    Split "{gName}": {sum}% {sum === 100 ? '(Balanced)' : sum > 100 ? '(Exceeds 100%!)' : `(${100 - sum}% unallocated)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAutoBalanceGroup(gName)}
                    disabled={balancingGroup === gName}
                    className="px-2 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[10px] font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {balancingGroup === gName ? 'Balancing...' : 'Auto-Balance Equal %'}
                  </button>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Rule Canvas List */}
      <div className="space-y-4">
        {linkData.rules && linkData.rules.length > 0 ? (
          linkData.rules.map((rule: any, index: number) => {
            let conditions = [];
            try {
              conditions = typeof rule.conditions === 'string' ? JSON.parse(rule.conditions) : rule.conditions;
            } catch (e) {
              conditions = [];
            }

            return (
              <div
                key={rule.id}
                className={`p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border transition shadow-sm ${
                  rule.isActive ? 'border-gray-200 dark:border-white/10' : 'border-gray-200/80 dark:border-white/10/40 opacity-60'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-mono text-[11px] font-bold">
                        #{index + 1} Priority
                      </span>
                      <h3 className="text-base font-bold text-gray-900 dark:text-white">{rule.name}</h3>
                      {(() => {
                        const act = (rule.actionType || '').toLowerCase();
                        if (act === 'proxy_target_offer' || act === 'proxy_safe_page' || act.includes('proxy')) {
                          return (
                            <span className="px-2 py-0.5 rounded bg-primary-500/10 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 border border-primary-500/25 text-[10px] font-semibold flex items-center gap-1">
                              In-Place Reverse Proxy (200 OK)
                            </span>
                          );
                        }
                        if (act === 'js_replace') {
                          return (
                            <span className="px-2 py-0.5 rounded bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 text-[10px] font-semibold">
                              JS Replace
                            </span>
                          );
                        }
                        if (act === 'redirect_301') {
                          return (
                            <span className="px-2 py-0.5 rounded bg-primary-500/10 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 border border-primary-500/25 text-[10px] font-semibold">
                              301 Permanent
                            </span>
                          );
                        }
                        if (act === 'redirect_307') {
                          return (
                            <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-[10px] font-semibold">
                              307 Temporary
                            </span>
                          );
                        }
                        return (
                          <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10 text-[10px] font-semibold">
                            302 Redirect
                          </span>
                        );
                      })()}
                      {(rule.weight < 100 || rule.splitGroup) && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 text-[10px] font-semibold">
                          {rule.splitGroup ? `Split (${rule.splitGroup}): ${rule.weight}%` : `Split: ${rule.weight}%`}
                        </span>
                      )}
                      {rule.targetSourceMode === 'local_file' && (
                        <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 text-[10px] font-semibold font-mono">
                          Local File: {rule.targetLocalPath || 'offer.html'}
                        </span>
                      )}
                      {rule.targetSourceMode === 'hosted_html' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 text-[10px] font-semibold">
                          Hosted HTML (200 OK)
                        </span>
                      )}
                    </div>

                    {/* Conditions Pill Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">IF:</span>
                      {conditions.length > 0 ? (
                        conditions.map((c: any, cIdx: number) => {
                          const configMap: Record<string, { label: string }> = {
                            os: { label: 'OS' },
                            device_type: { label: 'Device' },
                            bot_status: { label: 'Bot Status' },
                            sec_ch_ua: { label: 'Client Hints' },
                            sec_fetch_site: { label: 'Sec-Fetch-Site' },
                            gpu_renderer: { label: 'GPU' },
                            network_type: { label: 'Network' },
                            asn_provider: { label: 'Cloud ASN' },
                            isp_provider: { label: 'ISP / Carrier' },
                            spy_service: { label: 'Spy Shield' },
                            vpn_status: { label: 'VPN / Proxy' },
                            threat_list: { label: 'Threat Feed' },
                            timezone_delta: { label: 'TZ Integrity' },
                            fraud_score: { label: 'Risk Score' },
                            ip_address: { label: 'IP / CIDR' },
                            geo_country: { label: 'Country' },
                            geo_region: { label: 'Region' },
                            geo_city: { label: 'City' },
                            geo_postal_code: { label: 'Postal' },
                            geo_timezone: { label: 'Timezone' },
                            touch_support: { label: 'Touch Screen' },
                            battery_valid: { label: 'Battery' },
                            traffic_channel: { label: 'Channel' },
                            click_id: { label: 'Click ID' },
                            referrer_domain: { label: 'Referrer Domain' },
                            referrer: { label: 'Referrer' },
                            utm_source: { label: 'UTM Source' },
                            utm_campaign: { label: 'UTM Campaign' },
                            language: { label: 'Language' },
                            query_param: { label: 'Query' },
                            header: { label: 'Header' },
                            time_range: { label: 'Schedule' },
                          };

                          const opMap: Record<string, { symbol: string; isNegation: boolean }> = {
                            equals: { symbol: '=', isNegation: false },
                            not_equals: { symbol: '≠', isNegation: true },
                            in: { symbol: 'in', isNegation: false },
                            not_in: { symbol: 'not in', isNegation: true },
                            less_than: { symbol: '<=', isNegation: false },
                            greater_than: { symbol: '>=', isNegation: false },
                            between: { symbol: 'between', isNegation: false },
                            starts_with: { symbol: 'starts with', isNegation: false },
                            contains: { symbol: 'contains', isNegation: false },
                            not_contains: { symbol: 'excludes', isNegation: true },
                            exists: { symbol: 'exists', isNegation: false },
                            not_exists: { symbol: 'missing', isNegation: true },
                            regex: { symbol: 'regex', isNegation: false },
                          };

                          const config = configMap[c.type] || { label: c.type };
                          const opConfig = opMap[c.operator] || { symbol: c.operator, isNegation: false };
                          const rawValues = String(c.value || '').split(',').map((s: string) => s.trim()).filter(Boolean);

                          return (
                            <div
                              key={cIdx}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border shadow-2xs transition ${
                                opConfig.isNegation
                                  ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
                                  : 'bg-violet-50/80 dark:bg-violet-950/40 border-violet-200 dark:border-violet-900/50 text-violet-900 dark:text-violet-200'
                              }`}
                            >
                              <span className="font-semibold text-gray-700 dark:text-gray-300">
                                {c.key ? `${config.label}(${c.key})` : config.label}
                              </span>
                              <span className={`font-mono text-[11px] font-bold ${opConfig.isNegation ? 'text-rose-600 dark:text-rose-400' : 'text-violet-600 dark:text-violet-400'}`}>
                                {opConfig.symbol}
                              </span>

                              {/* Value badges */}
                              {rawValues.length <= 2 ? (
                                <div className="flex items-center gap-1">
                                  {rawValues.map((v: string, vIdx: number) => (
                                    <span
                                      key={vIdx}
                                      className={`px-1.5 py-0.5 rounded font-mono font-bold text-[11px] ${
                                        opConfig.isNegation
                                          ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200'
                                          : 'bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200'
                                      }`}
                                    >
                                      {v}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1" title={rawValues.join(', ')}>
                                  <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-[11px] ${
                                    opConfig.isNegation
                                      ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200'
                                      : 'bg-violet-100 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200'
                                  }`}>
                                    {rawValues.slice(0, 2).join(', ')}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-gray-200/70 dark:bg-gray-700/70 text-[10px] font-bold text-gray-700 dark:text-gray-300">
                                    +{rawValues.length - 2} more
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <span className="text-xs text-gray-400 italic">No conditions (Matches all traffic)</span>
                      )}
                    </div>

                    {/* Destination URL */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-xs min-w-0">
                      <span className="font-semibold text-gray-400 uppercase shrink-0">THEN ROUTE TO:</span>
                      <a
                        href={ensureExternalUrl(rule.destinationUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1 break-all sm:truncate sm:max-w-md min-w-0"
                      >
                        <span>{rule.destinationUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  </div>

                  {/* Actions & Priority Shift */}
                  <div className="flex items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-200/80 dark:border-white/10">
                    <div className="flex items-center rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-gray-800 p-1">
                      <button
                        onClick={() => handleMoveRule(index, 'up')}
                        disabled={index === 0}
                        className="p-1.5 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 rounded-lg hover:bg-white dark:hover:bg-gray-700 transition"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveRule(index, 'down')}
                        disabled={index === linkData.rules.length - 1}
                        className="p-1.5 text-gray-500 hover:text-gray-900 dark:hover:text-white disabled:opacity-30 rounded-lg hover:bg-white dark:hover:bg-gray-700 transition"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      onClick={() => handleToggleRuleActive(rule)}
                      className={`p-2.5 rounded-xl border transition ${
                        rule.isActive
                          ? 'border-emerald-200 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                          : 'border-gray-200 dark:border-zinc-800 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                      }`}
                      title={rule.isActive ? 'Disable Rule' : 'Enable Rule'}
                    >
                      <Power className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setEditingRule(rule)}
                      className="p-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition"
                      title="Edit Rule Conditions & Target"
                    >
                      <Layers className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setDeleteRuleConfirm({ isOpen: true, rule, loading: false })}
                      className="p-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 text-gray-400 hover:text-rose-500 hover:border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                      title="Delete Rule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-12 text-center rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 space-y-3">
            <Layers className="w-8 h-8 mx-auto text-gray-300 dark:text-gray-600" />
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">No conditional rules added yet</p>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              Add your first routing rule to redirect visitors matching specific countries, devices, or parameters.
            </p>
            <button
              onClick={() => setIsRuleModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add First Rule
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

