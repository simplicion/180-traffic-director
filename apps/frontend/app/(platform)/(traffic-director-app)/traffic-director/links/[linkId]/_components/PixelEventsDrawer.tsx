"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Code2,
  Eye,
  EyeOff,
  Globe,
  Info,
  Key,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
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

export interface CapiDestinationState {
  pixelId: string;
  accessToken: string;
  hasAccessToken: boolean;
  accessTokenMasked: string;
  testEventCode: string;
  hasTestEventCode: boolean;
  eventNames: string[];
  enabled: boolean;
}

export type DrawerSection = 'pixels_capi' | 'protection_events' | 'google';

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
  activeSection: DrawerSection;
  setActiveSection: (section: DrawerSection) => void;
  // Meta Pixel & CAPI
  masterPixelId: string;
  setMasterPixelId: (val: string) => void;
  backupPixelIds: string[];
  newBackupId: string;
  setNewBackupId: (val: string) => void;
  onAddBackupPixel: () => void;
  onRemoveBackupPixel: (id: string) => void;
  capiToken: string;
  setCapiToken: (val: string) => void;
  hasCapiToken: boolean;
  showToken: boolean;
  setShowToken: (val: boolean) => void;
  masterCapiEventNames: string[];
  setMasterCapiEventNames: (val: string[]) => void;
  capiSendAllEvents: boolean;
  setCapiSendAllEvents: (val: boolean) => void;
  capiUserDataFields: string[];
  setCapiUserDataFields: React.Dispatch<React.SetStateAction<string[]>>;
  capiDestinations: CapiDestinationState[];
  setCapiDestinations: React.Dispatch<React.SetStateAction<CapiDestinationState[]>>;
  testEventCode: string;
  setTestEventCode: (val: string) => void;
  enableCapi: boolean;
  setEnableCapi: (val: boolean) => void;
  enableLdu: boolean;
  setEnableLdu: (val: boolean) => void;
  // Google Ads
  googleConversionId: string;
  setGoogleConversionId: (val: string) => void;
  leadLabel: string;
  setLeadLabel: (val: string) => void;
  purchaseLabel: string;
  setPurchaseLabel: (val: string) => void;
  enableGoogleEnhancedConversions: boolean;
  setEnableGoogleEnhancedConversions: (val: boolean) => void;
  enableGoogleConsentMode: boolean;
  setEnableGoogleConsentMode: (val: boolean) => void;
  googleDefaultConsent: 'granted' | 'denied';
  setGoogleDefaultConsent: (val: 'granted' | 'denied') => void;
  // Bot Shield & Shared Controls
  fireOnBots: boolean;
  setFireOnBots: (val: boolean) => void;
  trackPageViews: boolean;
  setTrackPageViews: (val: boolean) => void;
  trackOutbound: boolean;
  setTrackOutbound: (val: boolean) => void;
  // Events & Custom Trigger Builder
  events: PixelEventRule[];
  setEvents: React.Dispatch<React.SetStateAction<PixelEventRule[]>>;
  onRemoveEvent: (idx: number) => void;
  isAddingEvent: boolean;
  setIsAddingEvent: (val: boolean) => void;
  newEventName: string;
  setNewEventName: (val: string) => void;
  newTriggerType: string;
  setNewTriggerType: (val: string) => void;
  newSelector: string;
  setNewSelector: (val: string) => void;
  newUrlPattern: string;
  setNewUrlPattern: (val: string) => void;
  newEventValueKey: string;
  setNewEventValueKey: (val: string) => void;
  newCurrency: string;
  setNewCurrency: (val: string) => void;
  newCustomEventName: string;
  setNewCustomEventName: (val: string) => void;
  onAddEvent: () => void;
  // Save state
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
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
  activeSection,
  setActiveSection,
  masterPixelId,
  setMasterPixelId,
  backupPixelIds,
  newBackupId,
  setNewBackupId,
  onAddBackupPixel,
  onRemoveBackupPixel,
  capiToken,
  setCapiToken,
  hasCapiToken,
  showToken,
  setShowToken,
  masterCapiEventNames,
  setMasterCapiEventNames,
  capiSendAllEvents,
  setCapiSendAllEvents,
  capiUserDataFields,
  setCapiUserDataFields,
  capiDestinations,
  setCapiDestinations,
  testEventCode,
  setTestEventCode,
  enableCapi,
  setEnableCapi,
  enableLdu,
  setEnableLdu,
  googleConversionId,
  setGoogleConversionId,
  leadLabel,
  setLeadLabel,
  purchaseLabel,
  setPurchaseLabel,
  enableGoogleEnhancedConversions,
  setEnableGoogleEnhancedConversions,
  enableGoogleConsentMode,
  setEnableGoogleConsentMode,
  googleDefaultConsent,
  setGoogleDefaultConsent,
  fireOnBots,
  setFireOnBots,
  trackPageViews,
  setTrackPageViews,
  trackOutbound,
  setTrackOutbound,
  events,
  setEvents,
  onRemoveEvent,
  isAddingEvent,
  setIsAddingEvent,
  newEventName,
  setNewEventName,
  newTriggerType,
  setNewTriggerType,
  newSelector,
  setNewSelector,
  newUrlPattern,
  setNewUrlPattern,
  newEventValueKey,
  setNewEventValueKey,
  newCurrency,
  setNewCurrency,
  newCustomEventName,
  setNewCustomEventName,
  onAddEvent,
  saveStatus,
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
  const totalMetaPixels = (masterPixelId.trim() ? 1 : 0) + backupPixelIds.length;
  const customRules = events
    .map((ev, index) => ({ ev, index }))
    .filter(({ ev }) => !META_STANDARD_EVENTS.some((spec) => spec.name === ev.eventName));

  const showPixelsCapi = activeSection === 'pixels_capi';
  const showProtectionEvents = activeSection === 'protection_events';
  const showGoogle = activeSection === 'google';

  const sectionTabs: Array<{ id: DrawerSection; label: string; icon: React.ReactNode }> = [
    { id: 'pixels_capi', label: 'Pixels & CAPI', icon: <Code2 className="w-3.5 h-3.5" /> },
    { id: 'protection_events', label: 'Bot Shield & Events', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'google', label: 'Google Ads', icon: <Globe className="w-3.5 h-3.5" /> },
  ];

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-2xl"
      icon={<Zap className="w-4 h-4 text-violet-500" />}
      title="Standard Meta & Google Events"
      description={`${totalMetaPixels} Meta pixel${totalMetaPixels === 1 ? '' : 's'} · ${activeStdCount} of 18 standard events active across your universal pixel script`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px]">
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-amber-500 font-medium">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCheck className="w-3.5 h-3.5" />
                Saved to <code className="font-mono">/pixel/{'{slug}'}.js</code>
              </span>
            )}
            {saveStatus === 'unsaved' && (
              <span className="flex items-center gap-1 text-amber-500 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                Unsaved changes
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="flex items-center gap-1 text-rose-500 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                Save error
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Sticky Drawer Section Navigation */}
        <div className="pb-3 border-b border-gray-200/80 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {sectionTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  activeSection === tab.id
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-gray-100 dark:bg-zinc-800/80 text-gray-600 dark:text-gray-300 hover:bg-gray-200/80 dark:hover:bg-zinc-800'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ══════════ SECTION 1: META PIXEL ID & CONVERSIONS API ══════════ */}
        {showPixelsCapi && (
          <div className="space-y-4">
            {/* Card 1: Meta Pixel ID Configuration */}
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-violet-500" />
                    Meta Pixel ID Configuration
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Browser events can reach each configured Pixel ID; CAPI targets are configured separately below.
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20 shrink-0">
                  fbevents.js v2.0
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Master Meta Pixel ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={masterPixelId}
                    onChange={(e) => setMasterPixelId(e.target.value)}
                    placeholder="e.g. 1772842000633783 (Numeric 12-18 digits)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Secondary &amp; Agency Backup Pixels
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={newBackupId}
                      onChange={(e) => setNewBackupId(e.target.value)}
                      placeholder="Enter backup pixel ID"
                      className="flex-1 px-3.5 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                    <button
                      type="button"
                      onClick={onAddBackupPixel}
                      className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-semibold text-gray-800 dark:text-gray-200 transition shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  {backupPixelIds.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {backupPixelIds.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-[11px] font-mono text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700"
                        >
                          {id}
                          <button
                            type="button"
                            onClick={() => onRemoveBackupPixel(id)}
                            className="hover:text-rose-500 transition cursor-pointer"
                            aria-label={`Remove backup pixel ${id}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Meta Conversions API (Server-Side CAPI v22.0+) */}
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    <span>Meta Conversions API (Server-Side CAPI v22.0+)</span>
                    <Link
                      href="/docs/meta-ads"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Full Meta Ads & CAPI Integration Guide"
                      aria-label="Open Full Meta Ads & CAPI Integration Guide"
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                    >
                      <Info className="w-3 h-3" />
                    </Link>
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    AES-256 encrypted token vault for deduplicated server-to-server tracking
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                  AES-256-GCM Vault
                </span>
              </div>

              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      CAPI System User Access Token
                    </label>
                    {hasCapiToken && (
                      <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1">
                        <CheckCheck className="w-3 h-3" />
                        Active Vaulted Token
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={capiToken}
                      onChange={(e) => setCapiToken(e.target.value)}
                      placeholder={
                        hasCapiToken
                          ? '●●●●●●●●●●●●●●●●●●●● (Paste new token to update)'
                          : 'EAAB... (Paste Meta CAPI System User Token)'
                      }
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken(!showToken)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 cursor-pointer"
                      aria-label={showToken ? 'Hide CAPI token' : 'Show CAPI token'}
                    >
                      {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-[11px] text-emerald-900 dark:text-emerald-200 space-y-1">
                  <p className="font-bold">2-Step Easy Setup (No Meta Manual Wizard Checkboxes Needed)</p>
                  <p className="text-[10.5px] leading-relaxed text-emerald-800 dark:text-emerald-300">
                    Meta Events Manager&apos;s manual setup checkboxes only generate docs. Save your Pixel ID + Access Token here and keep{' '}
                    <strong>Auto-Dispatch All Detected Events</strong> &amp; <strong>Max-EMQ</strong> on to automatically send every accepted signal.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                      Primary Pixel CAPI events
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCapiSendAllEvents(true);
                        setMasterCapiEventNames(['*']);
                      }}
                      className="text-[10.5px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                    >
                      1-Click Select All Events (*)
                    </button>
                  </div>
                  <input
                    type="text"
                    value={masterCapiEventNames.join(', ')}
                    onChange={(e) => {
                      const value = e.target.value.trim();
                      setMasterCapiEventNames(
                        value === '*'
                          ? ['*']
                          : value
                              .split(',')
                              .map((name) => name.trim())
                              .filter(Boolean)
                      );
                    }}
                    placeholder="* for all events, or e.g. Lead, Purchase"
                    aria-label="Primary Pixel CAPI event routing"
                    className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-gray-200 dark:border-zinc-800 p-3">
                  <div>
                    <h5 className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      Additional CAPI destinations
                    </h5>
                    <p className="text-[11px] text-gray-500">
                      Each destination uses its own encrypted access token and can receive selected events.
                    </p>
                  </div>
                  {capiDestinations.length === 0 ? (
                    <p className="text-[11px] text-gray-500">
                      Add a secondary Pixel ID above to configure another CAPI destination.
                    </p>
                  ) : (
                    capiDestinations.map((destination) => (
                      <div key={destination.pixelId} className="space-y-2 rounded-lg bg-gray-50 dark:bg-zinc-800/60 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-mono font-semibold text-gray-800 dark:text-gray-200">
                            {destination.pixelId}
                          </span>
                          <label className="flex items-center gap-2 text-[11px] font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={destination.enabled}
                              onChange={(e) =>
                                setCapiDestinations((current) =>
                                  current.map((item) =>
                                    item.pixelId === destination.pixelId
                                      ? { ...item, enabled: e.target.checked }
                                      : item
                                  )
                                )
                              }
                              className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                            />
                            Send CAPI
                          </label>
                        </div>
                        <input
                          type="password"
                          value={destination.accessToken}
                          onChange={(e) =>
                            setCapiDestinations((current) =>
                              current.map((item) =>
                                item.pixelId === destination.pixelId
                                  ? { ...item, accessToken: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={
                            destination.hasAccessToken
                              ? `Stored ${destination.accessTokenMasked} · paste to replace`
                              : 'Meta CAPI access token'
                          }
                          autoComplete="new-password"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <input
                          type="text"
                          value={destination.testEventCode}
                          onChange={(e) =>
                            setCapiDestinations((current) =>
                              current.map((item) =>
                                item.pixelId === destination.pixelId
                                  ? { ...item, testEventCode: e.target.value.trim() }
                                  : item
                              )
                            )
                          }
                          placeholder={
                            destination.hasTestEventCode
                              ? 'Saved Meta Test Event Code'
                              : 'Meta Test Event Code for this dataset'
                          }
                          aria-label={`Meta Test Event Code for pixel ${destination.pixelId}`}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <input
                          type="text"
                          value={destination.eventNames.join(', ')}
                          onChange={(e) => {
                            const value = e.target.value.trim();
                            const eventNames =
                              value === '*'
                                ? ['*']
                                : value
                                    .split(',')
                                    .map((name) => name.trim())
                                    .filter(Boolean);
                            setCapiDestinations((current) =>
                              current.map((item) =>
                                item.pixelId === destination.pixelId ? { ...item, eventNames } : item
                              )
                            );
                          }}
                          placeholder="* for all events, or e.g. Lead, Purchase"
                          aria-label={`CAPI event routing for pixel ${destination.pixelId}`}
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                    ))
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Meta Test Event Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={testEventCode}
                    onChange={(e) => setTestEventCode(e.target.value)}
                    placeholder="e.g. TEST12345 (From Meta Events Manager -> Test Events)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-2.5">
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">
                        Enable Server-Side CAPI
                      </span>
                      <p className="text-[11px] text-gray-500">
                        Dispatch events server-to-server for ad blocker and iOS 14.5 recovery
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableCapi}
                      onChange={(e) => setEnableCapi(e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">
                        Limited Data Use (LDU / CCPA)
                      </span>
                      <p className="text-[11px] text-gray-500">
                        Enable Meta California Consumer Privacy Act (CPRA/CCPA) compliance flag
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableLdu}
                      onChange={(e) => setEnableLdu(e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200">
                        Auto-Dispatch All Detected Events to CAPI (Recommended)
                      </span>
                      <p className="text-[11px] text-gray-500">
                        No manual checkboxes inside Meta Events Manager needed — sends every enabled event automatically
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={capiSendAllEvents}
                      onChange={(e) => setCapiSendAllEvents(e.target.checked)}
                      className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Developer Parameter Scope (Max-EMQ Checkboxes) */}
                <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-gray-900 dark:text-white">
                        Meta CAPI Match Parameters (EMQ Signals)
                      </p>
                      <p className="text-[10.5px] text-gray-500">
                        Automatically sends SHA-256 hashed PII, 1st-party persistent ID, IP, UA, and fbp/fbc.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={capiUserDataFields.includes('*')}
                        onChange={(e) =>
                          setCapiUserDataFields(
                            e.target.checked
                              ? ['*']
                              : [
                                  'em', 'ph', 'fn', 'ln', 'ct', 'st', 'zp', 'country',
                                  'ge', 'db', 'external_id', 'subscription_id',
                                  'client_ip_address', 'client_user_agent', 'fbp', 'fbc',
                                ]
                          )
                        }
                        className="w-3.5 h-3.5 rounded text-emerald-600"
                      />
                      Send All (Max-EMQ)
                    </label>
                  </div>

                  {!capiUserDataFields.includes('*') && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-zinc-800">
                      {[
                        { key: 'external_id', label: 'External ID (_td_eid)' },
                        { key: 'client_ip_address', label: 'Client IP' },
                        { key: 'client_user_agent', label: 'User Agent' },
                        { key: 'fbp', label: 'Browser ID (fbp)' },
                        { key: 'fbc', label: 'Click ID (fbc)' },
                        { key: 'em', label: 'Email (em)' },
                        { key: 'ph', label: 'Phone (ph)' },
                        { key: 'fn', label: 'First Name (fn)' },
                        { key: 'ln', label: 'Last Name (ln)' },
                        { key: 'ct', label: 'City (ct)' },
                        { key: 'st', label: 'State (st)' },
                        { key: 'zp', label: 'Postal Code (zp)' },
                        { key: 'country', label: 'Country' },
                        { key: 'ge', label: 'Gender (ge)' },
                        { key: 'db', label: 'Date of Birth (db)' },
                        { key: 'subscription_id', label: 'Subscription ID' },
                      ].map((param) => {
                        const checked = capiUserDataFields.includes(param.key);
                        return (
                          <label
                            key={param.key}
                            className="flex items-center gap-1.5 text-[10.5px] text-gray-700 dark:text-gray-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setCapiUserDataFields((prev) => {
                                  const next = e.target.checked
                                    ? Array.from(new Set([...prev, param.key]))
                                    : prev.filter((item) => item !== param.key);
                                  return next.length > 0 ? next : ['external_id', 'client_ip_address', 'client_user_agent'];
                                });
                              }}
                              className="w-3 h-3 rounded text-violet-600"
                            />
                            <span className="truncate">{param.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════ SECTION 2: ADVERTISING ALGORITHM PROTECTION & EVENTS ══════════ */}
        {showProtectionEvents && (
          <div className="space-y-5">
            {/* Advertising Algorithm & Bot Protection */}
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    Advertising Algorithm &amp; Bot Protection
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Prevent Google &amp; Meta machine learning models from getting poisoned by bot traffic
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div className="pr-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      Bot Shield Conversion Gating
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Checks WebGL hardware rasterizer, touch points, and webdriver flags to suppress conversion firing on crawlers
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={!fireOnBots}
                    onChange={(e) => setFireOnBots(!e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div className="pr-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      Automatic PageView Firing
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Automatically fires PageView on initial landing and client-side SPA history pushes
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={trackPageViews}
                    onChange={(e) => setTrackPageViews(e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div className="pr-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      Track Outbound Link Clicks
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Listens for external button clicks and routes them through configured ad triggers
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={trackOutbound}
                    onChange={(e) => setTrackOutbound(e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </div>

            {/* Senior Engineering Ad Optimization Guidance */}
            <div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800/50 text-[11.5px] text-gray-700 dark:text-gray-300 flex gap-2.5">
              <Info className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
              <div className="space-y-1 leading-relaxed">
                <p className="font-semibold text-gray-900 dark:text-white">
                  Smart Intent Gating Protects Your Meta Ad Optimization
                </p>
                <p>
                  Only check the funnel stages you want Meta &amp; Google optimizing for. Checked events use intent detection (scroll/dwell, checkout buttons, form submits, or thank-you URLs) so they never fire falsely on landing arrival.
                </p>
              </div>
            </div>

            {/* Custom Trigger Builder */}
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h5 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    Custom Event &amp; Selector Triggers
                  </h5>
                  <p className="text-[11px] text-gray-500">
                    Add targeted CSS button clicks, URL pattern matches, or custom event names
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingEvent(!isAddingEvent)}
                  className="px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 text-xs font-semibold hover:bg-violet-100 dark:hover:bg-violet-900/60 transition flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Custom Trigger
                </button>
              </div>

              {isAddingEvent && (
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-zinc-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Event Name (Meta &amp; Google Standard)
                      </label>
                      <CustomSelect
                        size="sm"
                        value={newEventName}
                        onChange={(e: any) => {
                          const val = String(e?.target?.value ?? e);
                          setNewEventName(val);
                          if (val === 'Purchase' || val === 'Donate') {
                            setNewTriggerType('auto_intent');
                            setNewUrlPattern('thankyou.html');
                          }
                        }}
                        options={[
                          ...META_STANDARD_EVENTS.map((ev) => ({
                            value: ev.name,
                            label: `${ev.name} — ${ev.category === 'commerce' ? 'Commerce' : ev.category === 'lead' ? 'Lead' : 'Discovery'}`,
                          })),
                          { value: 'Custom', label: 'Custom Event Name...' },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Trigger Mechanism
                      </label>
                      <CustomSelect
                        size="sm"
                        searchable={false}
                        value={newTriggerType}
                        onChange={(e: any) => setNewTriggerType(String(e?.target?.value ?? e))}
                        options={[
                          { value: 'auto_intent', label: 'Smart Auto Intent (Recommended)' },
                          { value: 'url_match', label: 'URL Match / Page Visit (e.g. thankyou.html)' },
                          { value: 'form_submit', label: 'Form Submit (Captures Inputs + User Data)' },
                          { value: 'click', label: 'Element / Button Click (CSS Selector)' },
                          { value: 'page_load', label: 'Every Page Load' },
                        ]}
                      />
                    </div>
                  </div>

                  {newEventName === 'Custom' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Custom Event Name (e.g. DonationStep2, DownloadPDF)
                      </label>
                      <input
                        type="text"
                        value={newCustomEventName}
                        onChange={(e) => setNewCustomEventName(e.target.value)}
                        placeholder="Enter alphanumeric event name"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  )}

                  {newTriggerType === 'url_match' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          URL Pattern / Path <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={newUrlPattern}
                          onChange={(e) => setNewUrlPattern(e.target.value)}
                          placeholder="e.g. thankyou.html, /success, *order*"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Value Query Key (Optional)
                        </label>
                        <input
                          type="text"
                          value={newEventValueKey}
                          onChange={(e) => setNewEventValueKey(e.target.value)}
                          placeholder="e.g. amount, value, price"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                          Currency
                        </label>
                        <input
                          type="text"
                          value={newCurrency}
                          onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
                          placeholder="e.g. INR, USD, EUR"
                          className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>
                    </div>
                  )}

                  {newTriggerType === 'form_submit' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Form CSS Selector (Optional, leave blank to match all forms)
                      </label>
                      <input
                        type="text"
                        value={newSelector}
                        onChange={(e) => setNewSelector(e.target.value)}
                        placeholder="e.g. #donation-form, form.lead-capture"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  )}

                  {newTriggerType === 'click' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Button / Element CSS Selector <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={newSelector}
                        onChange={(e) => setNewSelector(e.target.value)}
                        placeholder="e.g. #donate-now-btn, .checkout-btn, button[type='submit']"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-zinc-700 text-xs font-mono text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingEvent(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={onAddEvent}
                      className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      Save Rule
                    </button>
                  </div>
                </div>
              )}

              {customRules.length > 0 && (
                <div className="space-y-2 pt-1">
                  {customRules.map(({ ev, index }) => (
                    <div
                      key={`${ev.eventName}_${index}`}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200/80 dark:border-zinc-800 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                        <span className="font-bold text-gray-900 dark:text-white">{ev.eventName}</span>
                        <span className="text-[10.5px] text-gray-400 font-mono">
                          {ev.triggerType}
                          {ev.urlPattern ? ` (${ev.urlPattern})` : ev.selector ? ` (${ev.selector})` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveEvent(index)}
                        className="text-gray-400 hover:text-rose-500 transition cursor-pointer"
                        aria-label={`Remove trigger ${ev.eventName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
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
                    Fires on page load &amp; SPA navigation with external_id, IP Geo &amp; _fbp/_fbc matching.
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
        )}

        {/* ══════════ SECTION 3: GOOGLE ADS (GTAG & ENHANCED) ══════════ */}
        {showGoogle && (
          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-3">
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-emerald-500" />
                  Google Tag (gtag.js) &amp; Conversion Tracking
                </h4>
                <p className="text-[11px] text-gray-500">
                  Set up Google Ads conversion tracking and Smart Bidding signals
                </p>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                Google Ads API v18
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Google Conversion ID <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={googleConversionId}
                  onChange={(e) => setGoogleConversionId(e.target.value)}
                  placeholder="e.g. AW-123456789 or 123456789"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[10.5px] text-gray-500 mt-1">
                  Found in Google Ads under Tools &amp; Settings &gt; Conversions &gt; Tag Setup
                </p>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-3">
                <label className="block text-xs font-semibold text-gray-800 dark:text-gray-200">
                  Conversion Action Labels (send_to Mapping)
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400 block mb-1">
                      Lead Conversion Label:
                    </span>
                    <input
                      type="text"
                      value={leadLabel}
                      onChange={(e) => setLeadLabel(e.target.value)}
                      placeholder="AW-XXXXX/AbC_123"
                      className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400 block mb-1">
                      Purchase Conversion Label:
                    </span>
                    <input
                      type="text"
                      value={purchaseLabel}
                      onChange={(e) => setPurchaseLabel(e.target.value)}
                      placeholder="AW-XXXXX/XyZ_456"
                      className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-zinc-800 text-xs font-mono text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-white/5 space-y-3">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div className="pr-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      Enable Google Enhanced Conversions
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Automatically hash and pass first-party lead data (email, phone, address) to recover Safari conversions
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableGoogleEnhancedConversions}
                    onChange={(e) => setEnableGoogleEnhancedConversions(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div className="pr-3">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      Enforce Google Consent Mode v2
                    </span>
                    <p className="text-[11px] text-gray-500">
                      Sets ad_storage, ad_user_data, and ad_personalization signals before tag evaluation
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableGoogleConsentMode}
                    onChange={(e) => setEnableGoogleConsentMode(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                </label>

                {enableGoogleConsentMode && (
                  <div className="flex items-center justify-between pl-4 text-xs">
                    <span className="text-gray-600 dark:text-gray-400">Default Baseline Consent State:</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGoogleDefaultConsent('granted')}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition cursor-pointer ${
                          googleDefaultConsent === 'granted'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        Granted (Global)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGoogleDefaultConsent('denied')}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition cursor-pointer ${
                          googleDefaultConsent === 'denied'
                            ? 'bg-amber-600 text-white'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        Denied (Strict EEA)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
