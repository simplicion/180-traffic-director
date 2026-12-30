'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import CustomSelect from '@/components/ui/CustomSelect';

export interface ProjectLinkOption {
  id: string;
  name: string;
  slug: string;
  customDomain?: string | null;
  isActive?: boolean;
  pixelConfig?: {
    activePlatform?: string;
    masterPixelId?: string | null;
    backupPixelIds?: string[];
    enableCapi?: boolean;
    hasCapiToken?: boolean;
    googleConversionId?: string | null;
    testEventCode?: string | null;
  } | null;
}

export const FORM_PIXEL_EVENT_OPTIONS = [
  { value: 'Lead', label: 'Lead (Default — Inquiries & Signups)' },
  { value: 'CompleteRegistration', label: 'CompleteRegistration (Account / Course Signup)' },
  { value: 'SubmitApplication', label: 'SubmitApplication (Applications & Bookings)' },
  { value: 'Contact', label: 'Contact (Consultation / Call Request)' },
  { value: 'Subscribe', label: 'Subscribe (Newsletter / Membership)' },
  { value: 'InitiateCheckout', label: 'InitiateCheckout (Pre-Payment Step)' },
  { value: 'Schedule', label: 'Schedule (Calendar / Demo Booking)' },
];

interface ProjectPixelConnectorCardProps {
  trafficLinks: ProjectLinkOption[];
  linkedProjectFromForm?: any | null;
  linkedTrafficLinkId?: string | null;
  pixelEventName?: string;
  pixelCurrency?: string;
  pixelDefaultValue?: number;
  pixelValueField?: string;
  pixelOrderIdField?: string;
  formSlugOrCode: string;
  appOrigin: string;
  onChangeLink: (nextLinkId: string | null) => void;
  onChangeSettings: (patch: {
    pixelEventName?: string;
    pixelCurrency?: string;
    pixelDefaultValue?: number | undefined;
    pixelValueField?: string;
    pixelOrderIdField?: string;
  }) => void;
  onCopy: (text: string, label: string) => void;
}

export default function ProjectPixelConnectorCard({
  trafficLinks,
  linkedProjectFromForm,
  linkedTrafficLinkId,
  pixelEventName = 'Lead',
  pixelCurrency = 'INR',
  pixelDefaultValue,
  pixelValueField = '',
  pixelOrderIdField = '',
  formSlugOrCode,
  appOrigin,
  onChangeLink,
  onChangeSettings,
  onCopy,
}: ProjectPixelConnectorCardProps) {
  const selectOptions = useMemo(() => {
    const base = [
      { value: '', label: 'Not Connected (Collect Form Data Only)' },
      ...trafficLinks.map((lk) => {
        const px = lk.pixelConfig;
        const metaTxt = px?.masterPixelId ? `Meta ${px.masterPixelId}` : 'No Meta Pixel';
        const googleTxt = px?.googleConversionId ? ` · ${px.googleConversionId}` : '';
        return {
          value: lk.id,
          label: `${lk.name} (/${lk.slug}) — ${metaTxt}${googleTxt}`,
          displayLabel: `${lk.name} (/${lk.slug})`,
        };
      }),
    ];
    return base;
  }, [trafficLinks]);

  const activeProject = useMemo(() => {
    if (!linkedTrafficLinkId) return null;
    const found = trafficLinks.find((l) => l.id === linkedTrafficLinkId);
    if (found) {
      return {
        id: found.id,
        name: found.name,
        slug: found.slug,
        customDomain: found.customDomain,
        masterPixelId: found.pixelConfig?.masterPixelId || null,
        hasMetaPixel: Boolean(found.pixelConfig?.masterPixelId),
        enableCapi: Boolean(found.pixelConfig?.enableCapi),
        hasCapiToken: Boolean(found.pixelConfig?.hasCapiToken),
        googleConversionId: found.pixelConfig?.googleConversionId || null,
        testEventCode: found.pixelConfig?.testEventCode || null,
      };
    }
    return linkedProjectFromForm || null;
  }, [linkedTrafficLinkId, trafficLinks, linkedProjectFromForm]);

  const combinedWebsiteSnippet = useMemo(() => {
    const origin = (appOrigin || 'https://180trafficdirector.pro').replace(/\/+$/, '');
    const pixelOrigin = (process.env.NEXT_PUBLIC_API_URL || 'https://api.180trafficdirector.pro').trim().replace(/\/+$/, '');
    const fSlug = formSlugOrCode || 'YOUR_FORM_SLUG';
    const pixelLine = activeProject?.slug
      ? `<!-- 1. Universal Pixel & Meta CAPI Tag (Place inside <head> of your website) -->\n<script src="${pixelOrigin}/pixel/${activeProject.slug}.js" async></script>\n\n`
      : '';
    const formLine = `<!-- 2. Auto-Attributed 180 Form Widget (Place where your form appears) -->\n<div id="form-container-${fSlug}"></div>\n<script src="${origin}/form-embed.js" data-form-slug="${fSlug}" data-target="#form-container-${fSlug}" async></script>`;
    return pixelLine + formLine;
  }, [activeProject?.slug, appOrigin, formSlugOrCode]);

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap pb-4 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 rounded-xl border border-primary-500/20">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Project Link &amp; Pixel Manager Connection
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full border ${
                  activeProject
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border-zinc-200 dark:border-zinc-700'
                }`}
              >
                {activeProject ? 'Connected to Pixel Manager' : 'Not Connected'}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed max-w-3xl">
              Connect this form directly to any Traffic Director project link. Every form submission is automatically counted inside your project&apos;s{' '}
              <strong>Pixel Manager</strong> and dispatched to your configured Meta Pixel, Server-Side Meta CAPI, and Google Ads with identical{' '}
              <code className="text-[11px] font-mono text-zinc-700 dark:text-zinc-300">event_id</code> deduplication.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeProject?.id ? (
            <Link
              href={`/traffic-director/links/${activeProject.id}?tab=pixel`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition-all shadow-xs"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Open Pixel Manager</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          ) : (
            <Link
              href="/traffic-director/links"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Manage Projects</span>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Select Project Link (Pixel &amp; CAPI Source)
          </label>
          <CustomSelect
            searchable
            clearable
            value={linkedTrafficLinkId || ''}
            onChange={(val: any) => {
              const next = typeof val === 'string' ? val : val?.target?.value ?? '';
              onChangeLink(next ? String(next) : null);
            }}
            onClear={() => onChangeLink(null)}
            options={selectOptions}
            placeholder="Choose a Traffic Director project link..."
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            All Meta Pixel IDs, Backup Pixels, CAPI Tokens, LDU, and Test Event Codes come automatically from the selected project&apos;s Pixel Manager.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Conversion Event Fired on Submit
          </label>
          <CustomSelect
            searchable
            value={pixelEventName || 'Lead'}
            onChange={(val: any) => {
              const next = typeof val === 'string' ? val : val?.target?.value ?? 'Lead';
              onChangeSettings({ pixelEventName: String(next || 'Lead') });
            }}
            options={FORM_PIXEL_EVENT_OPTIONS}
            placeholder="Select conversion event..."
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            Automatically logged in Pixel Manager and pushed via Browser Pixel + Server CAPI when visitors submit.
          </p>
        </div>
      </div>

      {activeProject && (
        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-white">
              <Link2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
              <span>{activeProject.name}</span>
              <span className="font-mono text-[11px] font-medium text-zinc-500">/{activeProject.slug}</span>
            </div>
            <Link
              href={`/traffic-director/links/${activeProject.id}?tab=pixel`}
              className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1"
            >
              <span>Configure Pixels &amp; Test Events</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
              <CheckCircle2 className={`w-4 h-4 shrink-0 ${activeProject.masterPixelId ? 'text-emerald-500' : 'text-zinc-400'}`} />
              <div className="min-w-0">
                <span className="block text-[10px] text-zinc-500 uppercase font-semibold">Meta Pixel</span>
                <span className="font-mono font-bold text-zinc-900 dark:text-white truncate block">
                  {activeProject.masterPixelId || 'Not set in Project'}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
              <Zap className={`w-4 h-4 shrink-0 ${activeProject.enableCapi && activeProject.hasCapiToken ? 'text-emerald-500' : 'text-amber-500'}`} />
              <div className="min-w-0">
                <span className="block text-[10px] text-zinc-500 uppercase font-semibold">Meta CAPI Server Push</span>
                <span className="font-bold text-zinc-900 dark:text-white truncate block">
                  {activeProject.enableCapi && activeProject.hasCapiToken
                    ? 'Active (Max-EMQ Auto)'
                    : activeProject.enableCapi
                      ? 'Add Token in Pixel Manager'
                      : 'Paused in Project'}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
              <Globe className={`w-4 h-4 shrink-0 ${activeProject.googleConversionId ? 'text-emerald-500' : 'text-zinc-400'}`} />
              <div className="min-w-0">
                <span className="block text-[10px] text-zinc-500 uppercase font-semibold">Google Ads Tag</span>
                <span className="font-mono font-bold text-zinc-900 dark:text-white truncate block">
                  {activeProject.googleConversionId || 'Optional / Not set'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optional Value & Order Attribution Mapping */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Currency (ISO)
          </label>
          <input
            type="text"
            maxLength={3}
            value={pixelCurrency}
            onChange={(e) => onChangeSettings({ pixelCurrency: e.target.value.toUpperCase() })}
            placeholder="INR"
            className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono uppercase text-zinc-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Default Conversion Value
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={pixelDefaultValue ?? ''}
            onChange={(e) =>
              onChangeSettings({
                pixelDefaultValue: e.target.value === '' ? undefined : Number(e.target.value),
              })
            }
            placeholder="e.g. 999"
            className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Value Field Key (Optional)
          </label>
          <input
            type="text"
            value={pixelValueField}
            onChange={(e) => onChangeSettings({ pixelValueField: e.target.value })}
            placeholder="amount / budget"
            className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Order ID Field Key (Optional)
          </label>
          <input
            type="text"
            value={pixelOrderIdField}
            onChange={(e) => onChangeSettings({ pixelOrderIdField: e.target.value })}
            placeholder="order_id"
            className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-mono text-zinc-900 dark:text-white"
          />
        </div>
      </div>

      {/* Unified Website + Pixel + Form Embed Bundle */}
      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
            <span className="text-xs font-bold text-zinc-900 dark:text-white">
              Website + Meta Pixel + CAPI Bundle Snippet
            </span>
          </div>
          <button
            type="button"
            onClick={() => onCopy(combinedWebsiteSnippet, 'Website + Pixel + Form Bundle')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Bundle</span>
          </button>
        </div>
        <p className="text-[11px] text-zinc-500">
          {activeProject?.slug
            ? 'Automatically syncs _fbp, _fbc, and fbclid from your website into the form and fires deduplicated browser Pixel + Server CAPI.'
            : 'Select a Project Link above to include its /pixel/:slug.js script automatically in this website embed bundle.'}
        </p>
        <pre className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
          {combinedWebsiteSnippet}
        </pre>
      </div>
    </div>
  );
}
