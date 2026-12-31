"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Layers,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Search,
  X,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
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

const ENTERPRISE_TEMPLATES: Array<{
  label: string;
  name: string;
  action: string;
  conds: ConditionItem[];
}> = [
  {
    label: 'Meta & IG Paid',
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
    label: 'TikTok Mobile',
    name: 'TikTok Mobile Ad Clicks',
    action: 'proxy_target_offer',
    conds: [
      { type: 'traffic_channel', operator: 'equals', value: 'TikTok Ads' },
      { type: 'device_type', operator: 'equals', value: 'mobile' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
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
    label: 'India Daytime (IST)',
    name: 'India Daytime Ad Traffic',
    action: 'proxy_target_offer',
    conds: [
      { type: 'geo_country', operator: 'equals', value: 'IN' },
      { type: 'time_range', operator: 'equals', value: 'Mon-Sun 09:00-22:00 Asia/Kolkata' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
    ],
  },
  {
    label: 'US / UK Tier-1',
    name: 'US & UK Tier-1 Humans',
    action: 'redirect_302',
    conds: [
      { type: 'geo_country', operator: 'in', value: 'US,GB,CA,AU' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
      { type: 'vpn_status', operator: 'equals', value: 'clean' },
    ],
  },
  {
    label: 'Mobile iOS Buyers',
    name: 'Apple iOS Mobile Shoppers',
    action: 'proxy_target_offer',
    conds: [
      { type: 'os', operator: 'equals', value: 'iOS' },
      { type: 'device_type', operator: 'equals', value: 'mobile' },
      { type: 'bot_status', operator: 'equals', value: 'human' },
    ],
  },
  {
    label: 'Mobile Android Buyers',
    name: 'Android Mobile Shoppers',
    action: 'proxy_target_offer',
    conds: [
      { type: 'os', operator: 'equals', value: 'Android' },
      { type: 'device_type', operator: 'equals', value: 'mobile' },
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
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  // Creating a new Rule Set starts on Step 1 ('setup'); editing opens straight to 'board'
  const [step, setStep] = useState<'setup' | 'board'>(showTemplates ? 'setup' : 'board');
  const [settingsSideOpen, setSettingsSideOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setStep(showTemplates ? 'setup' : 'board');
    setSettingsSideOpen(false);
    setSelectedTemplate(null);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsSideOpen) {
          setSettingsSideOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || 'unset';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, showTemplates]);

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

  // Prepend newly added rules to index 0 (top of the list)
  const handleAddSignalType = (type: string) => {
    setConditions((prev) => [
      { type, operator: 'equals', value: getDefaultValueForType(type) },
      ...prev,
    ]);
  };

  const handleApplyTemplate = (tpl: (typeof ENTERPRISE_TEMPLATES)[number]) => {
    setSelectedTemplate(tpl.label);
    setName(tpl.name);
    setActionType(tpl.action);
    setConditions(tpl.conds.map((c) => ({ ...c })));
  };

  const actionOptions = [
    {
      value: 'proxy_target_offer',
      label:
        integrationMode === 'script_tag'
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
  ];

  const isTargetConfigured =
    targetSourceMode === 'url'
      ? Boolean(destinationUrl.trim())
      : targetSourceMode === 'local_file'
      ? Boolean(targetLocalPath.trim())
      : Boolean(targetHtml.trim());

  const handleFormSubmit = (e: React.FormEvent) => {
    if (!name.trim() || !isTargetConfigured) {
      e.preventDefault();
      if (step === 'board') {
        setSettingsSideOpen(true);
      }
      return;
    }
    onSubmit(e);
  };

  const renderTemplateStrip = () => (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
        <Sparkles className="w-3 h-3 shrink-0" />
        <span>1-Click Pre-Built Templates</span>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {ENTERPRISE_TEMPLATES.map((tpl) => {
          const active = selectedTemplate === tpl.label;
          return (
            <button
              key={tpl.label}
              type="button"
              onClick={() => handleApplyTemplate(tpl)}
              className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                  : 'bg-white dark:bg-zinc-900 border-violet-200 dark:border-violet-800/60 text-violet-700 dark:text-violet-300 hover:bg-violet-600 hover:text-white'
              }`}
            >
              {tpl.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSettingsFields = () => (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
          Rule Set Name <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          required
          placeholder="e.g. Meta & IG US Buyers"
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
          options={actionOptions}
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
          integrationMode ? Boolean(INTEGRATION_MODE_SPECS[integrationMode]?.supportsLocalFiles) : true
        }
      />
    </div>
  );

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

          {/* Step 1 Setup Pop-Up (opens FIRST when creating a new Rule Set) */}
          {step === 'setup' ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-[94vw] max-w-2xl max-h-[88vh] bg-white/95 dark:bg-[#0b0b0e]/95 backdrop-blur-2xl rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-gray-200/80 dark:border-white/10 flex items-center justify-between bg-white/60 dark:bg-zinc-900/60 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
                      {title}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      Step 1: Name this Rule Set, pick a template, and choose the Target destination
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

              <form onSubmit={handleFormSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  <div className="p-3 rounded-xl bg-violet-50/60 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-800/40">
                    {renderTemplateStrip()}
                  </div>
                  {renderSettingsFields()}
                </div>

                <div className="px-6 py-4 border-t border-gray-200/80 dark:border-white/10 bg-gray-50/80 dark:bg-zinc-950/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setStep('board')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/50 border border-purple-200 dark:border-purple-800/60 rounded-xl transition cursor-pointer"
                    >
                      <span>Open Rule Board ({conditions.length})</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !name.trim() || !isTargetConfigured}
                      className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.98] rounded-xl shadow-md shadow-purple-500/20 disabled:opacity-50 transition cursor-pointer"
                    >
                      {loading ? <LogoLoader className="w-4 h-4 animate-spin text-white" /> : <Check className="w-4 h-4" />}
                      <span>{submitLabel}</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          ) : (
            /* Step 2 (or Edit): 2-Side Rule Creation Board + Slide-Over Side Menu for Rule Set Name & Target */
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-[94vw] lg:w-[82vw] max-w-[1440px] h-[86vh] max-h-[920px] bg-white/95 dark:bg-[#0b0b0e]/95 backdrop-blur-2xl rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="px-6 py-3.5 border-b border-gray-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-white/60 dark:bg-zinc-900/60 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
                        {name.trim() ? `Rule Set: ${name}` : title}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                        {conditions.length} {conditions.length === 1 ? 'Rule' : 'Rules'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {targetSourceMode === 'local_file'
                        ? `Target: ${targetLocalPath || 'offer.html'} (${actionType})`
                        : targetSourceMode === 'hosted_html'
                        ? `Target: Hosted HTML (${actionType})`
                        : destinationUrl.trim()
                        ? `Target: ${destinationUrl} (${actionType})`
                        : description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {showTemplates && (
                    <button
                      type="button"
                      onClick={() => setStep('setup')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-purple-400 text-xs font-semibold text-gray-700 dark:text-gray-200 transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Setup</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSettingsSideOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-300/70 dark:border-purple-700/70 bg-purple-50/70 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-xs font-semibold text-purple-700 dark:text-purple-300 transition cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Rule Set &amp; Target Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Single-Row Pre-Built Templates Strip */}
              <div className="px-5 py-2.5 border-b border-gray-200/70 dark:border-white/10 bg-violet-50/50 dark:bg-violet-950/15 shrink-0">
                {renderTemplateStrip()}
              </div>

              {/* Split 2-Side Body: LEFT = Rules List (#1, #2, #3...) | RIGHT = Rule Creation Board */}
              <form onSubmit={handleFormSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-gray-200/80 dark:divide-white/10 overflow-hidden">
                  {/* LEFT SIDE (7/12): Rules Added to This Rule Set */}
                  <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0b0b0e]">
                    <div className="px-5 py-3 border-b border-gray-200/70 dark:border-white/10 bg-gray-50/60 dark:bg-zinc-900/40 flex items-center justify-between gap-2 shrink-0">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                          Rules in This Set ({conditions.length}) · Top = Newest
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Every visitor must satisfy all listed rules (AND logic)
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-20 space-y-3 custom-scrollbar">
                      {conditions.length === 0 ? (
                        <div className="p-8 rounded-2xl border border-dashed border-gray-300 dark:border-zinc-800 text-center space-y-2">
                          <p className="text-xs font-bold text-gray-700 dark:text-zinc-200">
                            No rules added yet
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                            Click any rule criterion on the Rule Creation Board on the right to add it to the top of this list.
                          </p>
                        </div>
                      ) : (
                        conditions.map((cond, idx) => (
                          <div key={`${idx}-${cond.type}`} className="space-y-1.5">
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
                        ))
                      )}
                    </div>
                  </div>

                  {/* RIGHT SIDE (5/12): Rule Creation Board */}
                  <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden bg-gray-50/50 dark:bg-zinc-900/30">
                    <div className="px-5 py-3 border-b border-gray-200/70 dark:border-white/10 space-y-2.5 shrink-0">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                          Rule Creation Board
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Click any signal below to add a new rule to the top of the list
                        </p>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={signalSearch}
                          onChange={(e) => setSignalSearch(e.target.value)}
                          placeholder="Search rules: Country, City, Meta, Bot, UTM, Click ID, VPN..."
                          className="w-full pl-8 pr-8 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2 content-start custom-scrollbar">
                      {filteredSignals.map((sig) => {
                        const alreadyCount = conditions.filter((c) => c.type === sig.value).length;
                        return (
                          <button
                            key={sig.value}
                            type="button"
                            onClick={() => handleAddSignalType(sig.value)}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-gray-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-purple-400 hover:bg-purple-50/70 dark:hover:bg-purple-950/40 text-left transition cursor-pointer shadow-2xs"
                          >
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                                {sig.label}
                              </p>
                              <p className="text-[9.5px] font-mono text-gray-400">{sig.group}</p>
                            </div>
                            {alreadyCount > 0 ? (
                              <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                <Check className="w-2.5 h-2.5" /> {alreadyCount}
                              </span>
                            ) : (
                              <Plus className="w-4 h-4 text-purple-500 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                      {filteredSignals.length === 0 && (
                        <p className="col-span-full text-center py-6 text-xs text-gray-400">
                          No signal criterion matching &ldquo;{signalSearch}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact Slide-Over Side Menu for Rule Set Name & Target Delivery Page */}
                <AnimatePresence>
                  {settingsSideOpen && (
                    <div className="absolute inset-0 z-30 flex justify-end">
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/40 backdrop-blur-xs"
                        onClick={() => setSettingsSideOpen(false)}
                      />
                      <motion.aside
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                        onClick={(e) => e.stopPropagation()}
                        className="relative z-10 w-full max-w-md h-full bg-white dark:bg-zinc-950 border-l border-gray-200 dark:border-white/10 shadow-2xl flex flex-col"
                      >
                        <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
                          <div>
                            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                              Rule Set &amp; Target Settings
                            </h3>
                            <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                              Configure this Rule Set name, HTTP action, and target page
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSettingsSideOpen(false)}
                            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-zinc-900 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-5">
                          {renderSettingsFields()}
                        </div>
                        <div className="px-5 py-3.5 border-t border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-zinc-900/50 flex justify-end shrink-0">
                          <button
                            type="button"
                            onClick={() => setSettingsSideOpen(false)}
                            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </motion.aside>
                    </div>
                  )}
                </AnimatePresence>

                {/* Footer */}
                <div className="px-6 py-3.5 border-t border-gray-200/80 dark:border-white/10 bg-gray-50/80 dark:bg-zinc-950/80 flex items-center justify-between gap-3 shrink-0">
                  <span className="text-xs font-mono text-gray-500 dark:text-gray-400 hidden sm:inline">
                    AND Logic · {conditions.length} {conditions.length === 1 ? 'Rule' : 'Rules'} · Weight {weight}%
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
          )}
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
