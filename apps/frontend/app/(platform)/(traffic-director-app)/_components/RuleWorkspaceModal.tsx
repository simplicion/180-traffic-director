"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Layers, ArrowRight, Sparkles, Search, X, Check } from 'lucide-react';
import CustomSelect from '@/components/ui/CustomSelect';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { LogoLoader } from '@workspace/ui';
import ConditionRow, { ConditionItem } from './ConditionRow';
import RuleTargetDeliveryFields from './RuleTargetDeliveryFields';
import { INTEGRATION_MODE_SPECS, type TrafficIntegrationMode } from '@/lib/integration-modes';
import { CONDITION_TYPE_OPTIONS, getDefaultValueForType } from './TargetingSignalPresets';

interface RuleWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  submitLabel: string;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  showTemplates?: boolean;
  integrationMode?: TrafficIntegrationMode | null;
  name: string;
  setName: (v: string) => void;
  actionType: string;
  setActionType: (v: string) => void;
  targetSourceMode: 'url' | 'local_file' | 'hosted_html';
  setTargetSourceMode: (v: 'url' | 'local_file' | 'hosted_html') => void;
  destinationUrl: string;
  setDestinationUrl: (v: string) => void;
  targetLocalPath: string;
  setTargetLocalPath: (v: string) => void;
  targetHtml: string;
  setTargetHtml: (v: string) => void;
  splitGroup: string;
  setSplitGroup: (v: string) => void;
  weight: number;
  setWeight: (v: number) => void;
  conditions: ConditionItem[];
  setConditions: React.Dispatch<React.SetStateAction<ConditionItem[]>>;
  onUpdateCondition: (index: number, field: keyof ConditionItem, val: string) => void;
  onRemoveCondition: (index: number) => void;
}

const ENTERPRISE_TEMPLATES = [
  {
    label: 'Meta / IG Paid Clicks',
    name: 'Meta & IG Paid Buyers',
    action: 'proxy_target_offer',
    conds: [
      { type: 'traffic_channel', operator: 'in', value: 'Meta Ads,Instagram' },
      { type: 'click_id', operator: 'equals', value: 'any' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
      { type: 'vpn_status', operator: 'equals', value: 'clean' },
    ],
  },
  {
    label: 'Google Ads Verified',
    name: 'Google Ads Verified Buyers',
    action: 'proxy_target_offer',
    conds: [
      { type: 'traffic_channel', operator: 'equals', value: 'Google Ads' },
      { type: 'click_id', operator: 'equals', value: 'any' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
    ],
  },
  {
    label: 'Zero-Fraud Residential',
    name: 'Clean Residential Humans',
    action: 'proxy_target_offer',
    conds: [
      { type: 'network_type', operator: 'in', value: 'residential,cellular' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
      { type: 'vpn_status', operator: 'equals', value: 'clean' },
      { type: 'fraud_score', operator: 'less_than', value: '25' },
    ],
  },
  {
    label: 'India Ad Hours (IST)',
    name: 'India Daytime Ad Traffic',
    action: 'proxy_target_offer',
    conds: [
      { type: 'geo_country', operator: 'equals', value: 'IN' },
      { type: 'time_range', operator: 'equals', value: 'Mon-Sun 09:00-22:00 Asia/Kolkata' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
    ],
  },
];

export default function RuleWorkspaceModal({
  isOpen,
  onClose,
  title,
  description,
  submitLabel,
  loading,
  onSubmit,
  showTemplates = true,
  integrationMode,
  name,
  setName,
  actionType,
  setActionType,
  targetSourceMode,
  setTargetSourceMode,
  destinationUrl,
  setDestinationUrl,
  targetLocalPath,
  setTargetLocalPath,
  targetHtml,
  setTargetHtml,
  splitGroup,
  setSplitGroup,
  weight,
  setWeight,
  conditions,
  setConditions,
  onUpdateCondition,
  onRemoveCondition,
}: RuleWorkspaceModalProps) {
  const [mounted, setMounted] = useState(false);
  const [signalSearch, setSignalSearch] = useState('');
  const [showSignalPicker, setShowSignalPicker] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || 'unset';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const filteredSignals = useMemo(() => {
    const q = signalSearch.trim().toLowerCase();
    if (!q) return CONDITION_TYPE_OPTIONS;
    return CONDITION_TYPE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        opt.group.toLowerCase().includes(q)
    );
  }, [signalSearch]);

  const handleAddSignalType = (type: string) => {
    setConditions((prev) => [
      ...prev,
      { type, operator: 'equals', value: getDefaultValueForType(type) },
    ]);
    setShowSignalPicker(false);
    setSignalSearch('');
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6">
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />

          {/* Centered 80% Screen Split Workspace Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-[94vw] lg:w-[82vw] max-w-[1440px] h-[86vh] max-h-[920px] bg-white/95 dark:bg-[#0b0b0e]/95 backdrop-blur-2xl rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200/80 dark:border-white/10 flex items-center justify-between bg-white/60 dark:bg-zinc-900/60 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                      {title}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                      {conditions.length} {conditions.length === 1 ? 'Condition' : 'Conditions'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Split 2-Column Body */}
            <form onSubmit={onSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-gray-200/80 dark:divide-white/10 overflow-hidden">
                {/* LEFT COLUMN (7/12): Numbered Condition Matrix List + Search & Add Rule Picker */}
                <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0b0b0e]">
                  {/* Condition Toolbar & Signal Search */}
                  <div className="px-5 py-3.5 border-b border-gray-200/70 dark:border-white/10 bg-gray-50/60 dark:bg-zinc-900/40 space-y-2.5 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                          Rule Condition Matrix (All Must Match · AND Logic)
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Manage numbered rules below or search any signal criterion to add
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSignalPicker((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {showSignalPicker ? 'Hide Signal Catalog' : 'Add Condition'}
                      </button>
                    </div>

                    {/* Inline Search & Quick Add Drawer inside Modal Side */}
                    {(showSignalPicker || signalSearch.trim().length > 0) && (
                      <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-purple-200 dark:border-purple-800/60 shadow-sm space-y-2.5">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            autoFocus
                            value={signalSearch}
                            onChange={(e) => setSignalSearch(e.target.value)}
                            placeholder="Search rules to add: Country, City, Timezone, Meta, Bot, UTM, Click ID, VPN..."
                            className="w-full pl-8 pr-8 py-2 rounded-lg bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                          {signalSearch && (
                            <button
                              type="button"
                              onClick={() => setSignalSearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1 custom-scrollbar">
                          {filteredSignals.map((sig) => {
                            const alreadyCount = conditions.filter((c) => c.type === sig.value).length;
                            return (
                              <button
                                key={sig.value}
                                type="button"
                                onClick={() => handleAddSignalType(sig.value)}
                                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-gray-200/80 dark:border-zinc-800 bg-gray-50/60 dark:bg-zinc-800/50 hover:border-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-left transition cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                                    {sig.label}
                                  </p>
                                  <p className="text-[9.5px] font-mono text-gray-400">{sig.group}</p>
                                </div>
                                {alreadyCount > 0 ? (
                                  <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9.5px] font-bold">
                                    <Check className="w-2.5 h-2.5" /> {alreadyCount}
                                  </span>
                                ) : (
                                  <Plus className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                          {filteredSignals.length === 0 && (
                            <p className="col-span-2 text-center py-3 text-xs text-gray-400">
                              No signal criterion matching &ldquo;{signalSearch}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Scrollable Numbered Rule Conditions List */}
                  <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-24 space-y-3 custom-scrollbar">
                    {conditions.map((cond, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono font-bold text-purple-600 dark:text-purple-400">
                            <span className="px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20">
                              Rule #{idx + 1}
                            </span>
                            <span className="text-gray-400 font-normal">
                              {CONDITION_TYPE_OPTIONS.find((o) => o.value === cond.type)?.group || 'Signal'}
                            </span>
                          </span>
                        </div>
                        <ConditionRow
                          condition={cond}
                          index={idx}
                          totalCount={conditions.length}
                          onUpdate={onUpdateCondition}
                          onRemove={onRemoveCondition}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* RIGHT COLUMN (5/12): Rule Configuration, Action Type & Delivery Target Settings */}
                <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4 bg-gray-50/50 dark:bg-zinc-900/30 custom-scrollbar">
                  {showTemplates && (
                    <div className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-800/40 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                        <Sparkles className="w-3.5 h-3.5" />
                        1-Click Enterprise Rule Templates
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ENTERPRISE_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.label}
                            type="button"
                            onClick={() => {
                              if (!name.trim()) setName(tpl.name);
                              setActionType(tpl.action);
                              setConditions(tpl.conds);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-violet-200 dark:border-violet-800/60 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white transition cursor-pointer"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      Rule Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. US Mobile Visitors"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      <span>HTTP Action Type</span>
                      <InfoTooltip content="302 is recommended for dynamic routing because it avoids client-side browser caching, while 200 OK Proxy preserves your URL." />
                    </label>
                    <CustomSelect
                      searchable={false}
                      value={actionType}
                      onChange={(e: any) => setActionType(String(e?.target?.value ?? e ?? 'redirect_302'))}
                      options={[
                        {
                          value: 'proxy_target_offer',
                          label: integrationMode === 'script_tag'
                            ? 'In-Place Iframe Mask (URL Preserved)'
                            : 'In-Place Reverse Proxy (200 OK - URL Preserved)',
                        },
                        { value: 'redirect_302', label: '302 Temporary Redirect (Standard Browser Redirect)' },
                        { value: 'js_replace', label: 'Client-Side JavaScript Replace (Clean Back Button)' },
                        ...(integrationMode !== 'script_tag' || actionType === 'redirect_307'
                          ? [{ value: 'redirect_307', label: '307 Temporary Redirect (Preserve Method)' }]
                          : []),
                        ...(integrationMode !== 'script_tag' || actionType === 'redirect_301'
                          ? [{ value: 'redirect_301', label: '301 Permanent Redirect (SEO Link Equity)' }]
                          : []),
                      ]}
                    />
                  </div>

                  <RuleTargetDeliveryFields
                    targetSourceMode={targetSourceMode}
                    setTargetSourceMode={setTargetSourceMode}
                    destinationUrl={destinationUrl}
                    setDestinationUrl={setDestinationUrl}
                    targetLocalPath={targetLocalPath}
                    setTargetLocalPath={setTargetLocalPath}
                    targetHtml={targetHtml}
                    setTargetHtml={setTargetHtml}
                    splitGroup={splitGroup}
                    setSplitGroup={setSplitGroup}
                    weight={weight}
                    setWeight={setWeight}
                    supportsLocalFiles={
                      integrationMode
                        ? Boolean(INTEGRATION_MODE_SPECS[integrationMode]?.supportsLocalFiles)
                        : true
                    }
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-gray-200/80 dark:border-white/10 bg-gray-50/80 dark:bg-zinc-950/80 flex items-center justify-between gap-3 shrink-0">
                <span className="text-xs font-mono text-gray-500 dark:text-gray-400 hidden sm:inline">
                  AND Logic · {conditions.length} {conditions.length === 1 ? 'Condition' : 'Conditions'} · Weight {weight}%
                </span>
                <div className="flex items-center justify-end gap-3 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.98] rounded-xl shadow-md shadow-purple-500/20 disabled:opacity-50 transition cursor-pointer"
                  >
                    {loading ? (
                      <LogoLoader className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                    {submitLabel}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
