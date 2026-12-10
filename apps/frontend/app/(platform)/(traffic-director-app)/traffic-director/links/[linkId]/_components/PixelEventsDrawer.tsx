"use client";

import React, { useState } from 'react';
import {
  Check, ChevronDown, ChevronUp, Info, ShieldCheck, Sparkles, Zap, RotateCcw
} from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import CustomSelect from '@/components/ui/CustomSelect';

export interface PixelEventRule {
  id?: string;
  eventName: string;
  triggerType: string;
  selector?: string;
  urlPattern?: string;
  eventValueKey?: string;
  currency?: string;
  isEnabled?: boolean;
}

export interface MetaStandardEventSpec {
  name: string;
  category: 'commerce' | 'lead' | 'discovery';
  description: string;
  defaultTrigger: 'auto_intent' | 'url_match' | 'form_submit' | 'click';
  defaultPattern?: string;
  defaultValueKey?: string;
  defaultCurrency?: string;
}

export const META_STANDARD_EVENTS: MetaStandardEventSpec[] = [
  // Core Commerce & Transactions
  {
    name: 'Purchase',
    category: 'commerce',
    description: 'Fires on order/thank-you confirmation pages and captures order value & txnid.',
    defaultTrigger: 'auto_intent',
    defaultPattern: 'thankyou',
    defaultValueKey: 'amount',
    defaultCurrency: 'INR',
  },
  {
    name: 'Donate',
    category: 'commerce',
    description: 'Tracks completed donations with amount & donor details for NGO campaigns.',
    defaultTrigger: 'auto_intent',
    defaultPattern: 'thankyou',
    defaultValueKey: 'amount',
    defaultCurrency: 'INR',
  },
  {
    name: 'InitiateCheckout',
    category: 'commerce',
    description: 'Detects Pay / Checkout / Donate button clicks or /checkout route visits.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'AddPaymentInfo',
    category: 'commerce',
    description: 'Tracks when visitor reaches billing/payment details step.',
    defaultTrigger: 'auto_intent',
    defaultPattern: 'payment',
  },
  {
    name: 'AddToCart',
    category: 'commerce',
    description: 'Captures Add to Cart / Bag button clicks on product pages.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'AddToWishlist',
    category: 'commerce',
    description: 'Captures Wishlist / Save button interactions via CSS selector or auto intent.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'ViewContent',
    category: 'commerce',
    description: 'Fires once user engages (3s dwell or 35% scroll) to filter instant bounces.',
    defaultTrigger: 'auto_intent',
  },

  // Lead Gen & Lifecycle
  {
    name: 'Lead',
    category: 'lead',
    description: 'Auto-captures form submissions with hashed email/phone/name for EMQ 9.0+.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'CompleteRegistration',
    category: 'lead',
    description: 'Tracks completed signups, KYC forms, or welcome/confirmation redirects.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'Contact',
    category: 'lead',
    description: 'Auto-tracks WhatsApp (wa.me), phone (tel:), email (mailto:), or contact forms.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'SubmitApplication',
    category: 'lead',
    description: 'Fires on application form submits or application confirmation pages.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'Schedule',
    category: 'lead',
    description: 'Tracks demo/appointment booking forms and confirmation redirects.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'StartTrial',
    category: 'lead',
    description: 'Tracks free-trial activation forms and confirmation URLs.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'Subscribe',
    category: 'lead',
    description: 'Captures paid subscription or newsletter signups.',
    defaultTrigger: 'auto_intent',
  },

  // Search & Discovery
  {
    name: 'Search',
    category: 'discovery',
    description: 'Detects site search submissions and ?q= / ?search= query parameters.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'CustomizeProduct',
    category: 'discovery',
    description: 'Tracks product configurator selections via URL or CSS click selector.',
    defaultTrigger: 'auto_intent',
  },
  {
    name: 'FindLocation',
    category: 'discovery',
    description: 'Tracks store/center locator lookups via URL or CSS click selector.',
    defaultTrigger: 'auto_intent',
  },
];

export const DEFAULT_EXPERT_EVENTS: PixelEventRule[] = [
  { eventName: 'ViewContent', triggerType: 'auto_intent', isEnabled: true },
  { eventName: 'InitiateCheckout', triggerType: 'auto_intent', isEnabled: true },
  { eventName: 'Lead', triggerType: 'auto_intent', isEnabled: true },
  { eventName: 'Purchase', triggerType: 'auto_intent', currency: 'INR', eventValueKey: 'amount', isEnabled: true },
];

const FUNNEL_PRESETS: Array<{ id: string; label: string; eventNames: string[]; currency?: string }> = [
  {
    id: 'ecommerce',
    label: 'E-Commerce & Retail',
    eventNames: ['ViewContent', 'AddToCart', 'AddToWishlist', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase'],
    currency: 'INR',
  },
  {
    id: 'other',
    label: 'Other Business Category',
    eventNames: ['ViewContent', 'Lead', 'Contact', 'CompleteRegistration', 'Purchase'],
  },
  {
    id: 'entertainment',
    label: 'Entertainment & Media',
    eventNames: ['ViewContent', 'Subscribe', 'StartTrial', 'Search', 'Purchase'],
  },
  {
    id: 'education',
    label: 'Education',
    eventNames: ['ViewContent', 'Lead', 'CompleteRegistration', 'Schedule', 'Purchase'],
  },
  {
    id: 'property',
    label: 'Property',
    eventNames: ['ViewContent', 'Lead', 'Contact', 'Schedule', 'SubmitApplication'],
  },
  {
    id: 'technology',
    label: 'Technology',
    eventNames: ['ViewContent', 'Lead', 'CompleteRegistration', 'StartTrial', 'Subscribe', 'Purchase'],
  },
  {
    id: 'financial',
    label: 'Financial Services',
    eventNames: ['ViewContent', 'Lead', 'SubmitApplication', 'CompleteRegistration', 'Schedule'],
  },
  {
    id: 'professional',
    label: 'Professional Services',
    eventNames: ['ViewContent', 'Lead', 'Contact', 'Schedule', 'CompleteRegistration'],
  },
  {
    id: 'automotive',
    label: 'Automotive',
    eventNames: ['ViewContent', 'Lead', 'Contact', 'Schedule', 'SubmitApplication'],
  },
  {
    id: 'travel',
    label: 'Travel',
    eventNames: ['ViewContent', 'Search', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'Schedule'],
  },
  {
    id: 'donation',
    label: 'NGO / Donation',
    eventNames: ['ViewContent', 'InitiateCheckout', 'Donate', 'Contact'],
    currency: 'INR',
  },
];

interface PixelEventsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  events: PixelEventRule[];
  setEvents: React.Dispatch<React.SetStateAction<PixelEventRule[]>>;
  trackPageViews: boolean;
  setTrackPageViews: (val: boolean) => void;
}

function buildRuleFromSpec(spec: MetaStandardEventSpec, defaultCurrency = 'INR'): PixelEventRule {
  return {
    id: `std_${spec.name}_${Date.now()}`,
    eventName: spec.name,
    triggerType: spec.defaultTrigger,
    urlPattern: spec.defaultPattern,
    eventValueKey: spec.defaultValueKey,
    currency: spec.defaultCurrency || defaultCurrency,
    isEnabled: true,
  };
}

export default function PixelEventsDrawer({
  isOpen,
  onClose,
  events,
  setEvents,
  trackPageViews,
  setTrackPageViews,
}: PixelEventsDrawerProps) {
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const isChecked = (name: string) =>
    events.some((e) => e.eventName === name && e.isEnabled !== false);

  const findRule = (name: string) => events.find((e) => e.eventName === name);

  const toggleStandardEvent = (spec: MetaStandardEventSpec) => {
    const existingIdx = events.findIndex((e) => e.eventName === spec.name);
    if (existingIdx >= 0) {
      const existing = events[existingIdx];
      if (existing.isEnabled !== false) {
        // Uncheck -> remove from rules cleanly
        setEvents(events.filter((_, i) => i !== existingIdx));
      } else {
        setEvents(events.map((ev, i) => (i === existingIdx ? { ...ev, isEnabled: true } : ev)));
      }
    } else {
      setEvents([...events, buildRuleFromSpec(spec)]);
    }
  };

  const updateRuleField = (eventName: string, patch: Partial<PixelEventRule>) => {
    setEvents((prev) =>
      prev.map((ev) => (ev.eventName === eventName ? { ...ev, ...patch } : ev))
    );
  };

  const applyPreset = (presetNames: string[], currency = 'INR') => {
    const customRules = events.filter(
      (ev) => !META_STANDARD_EVENTS.some((spec) => spec.name === ev.eventName)
    );
    const nextStd = META_STANDARD_EVENTS.filter((s) => presetNames.includes(s.name)).map((s) => {
      const existing = findRule(s.name);
      return existing ? { ...existing, isEnabled: true } : buildRuleFromSpec(s, currency);
    });
    setTrackPageViews(true);
    setEvents([...nextStd, ...customRules]);
  };

  const selectAllIntentGated = () => {
    const customRules = events.filter(
      (ev) => !META_STANDARD_EVENTS.some((spec) => spec.name === ev.eventName)
    );
    const allStd = META_STANDARD_EVENTS.map((s) => {
      const existing = findRule(s.name);
      return existing ? { ...existing, isEnabled: true } : buildRuleFromSpec(s);
    });
    setTrackPageViews(true);
    setEvents([...allStd, ...customRules]);
  };

  const clearStandardEvents = () => {
    setEvents((prev) =>
      prev.filter((ev) => !META_STANDARD_EVENTS.some((spec) => spec.name === ev.eventName))
    );
  };

  const categories: Array<{ id: 'commerce' | 'lead' | 'discovery'; title: string }> = [
    { id: 'commerce', title: 'E-Commerce, Checkout & Revenue' },
    { id: 'lead', title: 'Lead Gen, Signup & Contact' },
    { id: 'discovery', title: 'Search & Product Discovery' },
  ];

  const activeStdCount = META_STANDARD_EVENTS.filter((s) => isChecked(s.name)).length + (trackPageViews ? 1 : 0);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-xl"
      icon={<Zap className="w-4 h-4 text-violet-500" />}
      title="Standard Meta & Google Events"
      description={`${activeStdCount} of 18 Meta standard events active across your universal pixel script`}
      footer={
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            Changes auto-save and push live to <code className="font-mono">/pixel/{'{slug}'}.js</code>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition cursor-pointer"
          >
            Done
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Senior Engineering Ad Optimization Guidance */}
        <div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800/50 text-[11.5px] text-gray-700 dark:text-gray-300 flex gap-2.5">
          <Info className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-semibold text-gray-900 dark:text-white">
              Smart Intent Gating Protects Your Meta Ad Optimization
            </p>
            <p>
              Only check the funnel stages you want Meta & Google optimizing for. Checked events use intent detection (scroll/dwell, checkout buttons, form submits, or thank-you URLs) so they never fire falsely on landing arrival.
            </p>
          </div>
        </div>

        {/* 1-Click Funnel Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-violet-500" />
              1-Click Funnel Presets
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllIntentGated}
                className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
              >
                Enable All 18
              </button>
              <span className="text-gray-300 dark:text-zinc-700">|</span>
              <button
                type="button"
                onClick={clearStandardEvents}
                className="text-[11px] font-medium text-gray-500 hover:text-rose-500 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {FUNNEL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.eventNames, preset.currency)}
                className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-zinc-800 hover:bg-violet-50 dark:hover:bg-violet-950/50 hover:text-violet-600 dark:hover:text-violet-300 border border-gray-200 dark:border-zinc-700 text-xs font-semibold text-gray-700 dark:text-gray-200 transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Always-First PageView Card */}
        <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/50 flex items-center justify-between gap-3">
          <label className="flex items-start gap-3 cursor-pointer flex-1">
            <input
              type="checkbox"
              checked={trackPageViews}
              onChange={(e) => setTrackPageViews(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-900 dark:text-white">PageView</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  Recommended Default
                </span>
              </div>
              <p className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5">
                Fires on page load & SPA navigation with external_id, IP Geo & _fbp/_fbc matching.
              </p>
            </div>
          </label>
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        </div>

        {/* Categorized Standard Event Checkboxes */}
        <div className="space-y-5">
          {categories.map((cat) => {
            const catSpecs = META_STANDARD_EVENTS.filter((s) => s.category === cat.id);
            return (
              <div key={cat.id} className="space-y-2">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-white/5 pb-1.5">
                  {cat.title}
                </h5>

                <div className="space-y-2">
                  {catSpecs.map((spec) => {
                    const checked = isChecked(spec.name);
                    const rule = findRule(spec.name);
                    const isExpanded = expandedEvent === spec.name;

                    return (
                      <div
                        key={spec.name}
                        className={`rounded-xl border transition ${
                          checked
                            ? 'bg-white dark:bg-zinc-900 border-violet-300/80 dark:border-violet-700/60 shadow-2xs'
                            : 'bg-gray-50/70 dark:bg-zinc-900/40 border-gray-200/80 dark:border-zinc-800'
                        }`}
                      >
                        <div className="p-3 flex items-start justify-between gap-2">
                          <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleStandardEvent(spec)}
                              className="mt-0.5 w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-gray-900 dark:text-white">
                                  {spec.name}
                                </span>
                                {checked && rule && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400">
                                    <Check className="w-2.5 h-2.5" />
                                    {rule.triggerType === 'auto_intent'
                                      ? 'Auto Intent'
                                      : rule.triggerType === 'url_match'
                                        ? `URL: ${rule.urlPattern || '*'}`
                                        : rule.triggerType === 'form_submit'
                                          ? 'Form Submit'
                                          : rule.triggerType === 'page_load'
                                            ? 'Page Load'
                                            : `Click: ${rule.selector || '*'}`}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                {spec.description}
                              </p>
                            </div>
                          </label>

                          {checked && (
                            <button
                              type="button"
                              onClick={() => setExpandedEvent(isExpanded ? null : spec.name)}
                              className="px-2 py-1 rounded-lg text-[10.5px] font-semibold text-gray-500 hover:text-violet-600 hover:bg-gray-100 dark:hover:bg-zinc-800 transition flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              Tune
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>

                        {checked && isExpanded && rule && (
                          <div className="px-3 pb-3 pt-2 border-t border-gray-100 dark:border-zinc-800 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                                  Trigger Mode
                                </label>
                                <CustomSelect
                                  size="sm"
                                  searchable={false}
                                  value={rule.triggerType || 'auto_intent'}
                                  onChange={(e: any) =>
                                    updateRuleField(spec.name, { triggerType: String(e?.target?.value ?? e) })
                                  }
                                  options={[
                                    { value: 'auto_intent', label: 'Smart Auto Intent (Recommended)' },
                                    { value: 'url_match', label: 'URL Pattern Match' },
                                    { value: 'form_submit', label: 'Form Submission' },
                                    { value: 'click', label: 'CSS Button Click' },
                                    { value: 'page_load', label: 'Every Page Load' },
                                  ]}
                                />
                              </div>

                              {(rule.triggerType === 'url_match' || rule.triggerType === 'auto_intent') && (
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                                    Confirmation URL Pattern {rule.triggerType === 'auto_intent' ? '(Optional)' : ''}
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.urlPattern || ''}
                                    onChange={(e) =>
                                      updateRuleField(spec.name, { urlPattern: e.target.value })
                                    }
                                    placeholder="e.g. thankyou.html, /success"
                                    className="w-full px-2.5 py-1.5 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                                  />
                                </div>
                              )}

                              {(rule.triggerType === 'click' || rule.triggerType === 'form_submit') && (
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                                    CSS Selector {rule.triggerType === 'form_submit' ? '(Optional)' : ''}
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.selector || ''}
                                    onChange={(e) =>
                                      updateRuleField(spec.name, { selector: e.target.value })
                                    }
                                    placeholder={rule.triggerType === 'click' ? '#buy-btn, .checkout' : '#lead-form'}
                                    className="w-full px-2.5 py-1.5 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                                  />
                                </div>
                              )}
                            </div>

                            {spec.category === 'commerce' && (
                              <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                                    Value Query Key
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.eventValueKey || ''}
                                    onChange={(e) =>
                                      updateRuleField(spec.name, { eventValueKey: e.target.value })
                                    }
                                    placeholder="amount, value, price"
                                    className="w-full px-2.5 py-1.5 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                                    Currency
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.currency || 'INR'}
                                    onChange={(e) =>
                                      updateRuleField(spec.name, { currency: e.target.value.toUpperCase() })
                                    }
                                    placeholder="INR, USD"
                                    className="w-full px-2.5 py-1.5 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Drawer>
  );
}
