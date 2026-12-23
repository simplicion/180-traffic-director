"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Copy,
  Check,
  Plus,
  Trash2,
  Link2,
  Sparkles,
  Search,
  RotateCcw,
  ArrowRight,
  ExternalLink,
  History,
  ShieldCheck,
  QrCode,
  Download,
} from 'lucide-react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { ToolUpsellBanner } from '@/components/marketing/ToolUpsellBanner';
import { useMarketingAuth } from '@/lib/useMarketingAuth';
import { buildUtmUrl, inspectQueryUrl, CustomQueryParam } from '@/lib/utm';
import { FRONTEND_AD_NETWORKS } from '@/app/(platform)/(traffic-director-app)/_components/AdNetworkCatalog';
import CustomSelect from '@/components/ui/CustomSelect';

const PLATFORM_PRESETS: Array<{
  id: string;
  label: string;
  category: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmId: string;
  utmContent: string;
  utmTerm: string;
}> = FRONTEND_AD_NETWORKS.filter((n) => n.id !== 'other').map((n) => ({
  id: n.id,
  label: n.label,
  category: n.category,
  utmSource: n.utmSource,
  utmMedium: n.utmMedium,
  utmCampaign: n.utmCampaign || 'campaign_name',
  utmId: n.utmId || '',
  utmContent: n.utmContent || '',
  utmTerm: n.utmTerm || '',
}));

const FEATURED_PRESET_IDS = ['meta_ads', 'google_ads', 'tiktok_ads', 'taboola', 'microsoft_ads'];

export default function UtmBuilderClient() {
  const { isAuthenticated, isDark, toggleTheme, handleLogin, isOpeningIdentity } = useMarketingAuth({
    redirectIfAuthenticated: false,
  });

  const [websiteUrl, setWebsiteUrl] = useState('https://example.com/landing-page');
  const [utmId, setUtmId] = useState('');
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [utmTerm, setUtmTerm] = useState('');
  const [utmContent, setUtmContent] = useState('');
  const [customParams, setCustomParams] = useState<CustomQueryParam[]>([]);
  const [lowercaseValues, setLowercaseValues] = useState(true);
  const [replaceSpacesWith, setReplaceSpacesWith] = useState<'_' | '-' | ''>('_');
  const [copied, setCopied] = useState(false);

  const [explorerInput, setExplorerInput] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('meta_ads');
  const [history, setHistory] = useState<string[]>([]);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [showQr, setShowQr] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('td_utm_history');
      if (saved) setHistory(JSON.parse(saved));
    } catch {}
  }, []);

  const built = useMemo(
    () =>
      buildUtmUrl({
        websiteUrl,
        utmId,
        utmSource,
        utmMedium,
        utmCampaign,
        utmTerm,
        utmContent,
        customParams,
        lowercaseValues,
        replaceSpacesWith,
      }),
    [websiteUrl, utmId, utmSource, utmMedium, utmCampaign, utmTerm, utmContent, customParams, lowercaseValues, replaceSpacesWith]
  );

  const inspected = useMemo(() => inspectQueryUrl(explorerInput), [explorerInput]);

  useEffect(() => {
    let active = true;
    if (!showQr || !built.valid || !built.finalUrl) {
      setQrSvg('');
      return;
    }
    QRCode.toString(built.finalUrl, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: { dark: '#111827', light: '#ffffff' },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => { active = false; };
  }, [showQr, built.valid, built.finalUrl]);

  const handleDownloadQr = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'utm-tracking-qr.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('QR Code (.svg) downloaded');
  };

  const handleCopy = () => {
    if (!built.valid || !built.finalUrl) {
      toast.error(built.error || 'Enter a valid URL first');
      return;
    }
    navigator.clipboard.writeText(built.finalUrl);
    setCopied(true);
    toast.success('UTM Tracking URL copied!');
    setTimeout(() => setCopied(false), 2000);

    try {
      const next = [built.finalUrl, ...history.filter((h) => h !== built.finalUrl)].slice(0, 6);
      setHistory(next);
      localStorage.setItem('td_utm_history', JSON.stringify(next));
    } catch {}
  };

  const applyPreset = (p: (typeof PLATFORM_PRESETS)[number]) => {
    setSelectedPresetId(p.id);
    setUtmSource(p.utmSource);
    setUtmMedium(p.utmMedium);
    setUtmCampaign(p.utmCampaign);
    setUtmId(p.utmId);
    setUtmContent(p.utmContent);
    setUtmTerm(p.utmTerm);
    toast.success(`Applied ${p.label} dynamic tracking template`);
  };

  const loadExplorerIntoBuilder = () => {
    if (!inspected.valid) return;
    setWebsiteUrl(`${inspected.origin}${inspected.pathname}${inspected.hash}`);
    const extra: CustomQueryParam[] = [];
    let idVal = '';
    let srcVal = '';
    let medVal = '';
    let cmpVal = '';
    let trmVal = '';
    let cntVal = '';

    for (const item of inspected.params) {
      const k = item.key.toLowerCase();
      if (k === 'utm_id') idVal = item.value;
      else if (k === 'utm_source') srcVal = item.value;
      else if (k === 'utm_medium') medVal = item.value;
      else if (k === 'utm_campaign') cmpVal = item.value;
      else if (k === 'utm_term') trmVal = item.value;
      else if (k === 'utm_content') cntVal = item.value;
      else extra.push({ key: item.key, value: item.value });
    }
    setUtmId(idVal);
    setUtmSource(srcVal);
    setUtmMedium(medVal);
    setUtmCampaign(cmpVal);
    setUtmTerm(trmVal);
    setUtmContent(cntVal);
    setCustomParams(extra);
    toast.success('Parsed URL parameters into UTM Builder');
  };

  const resetAll = () => {
    setUtmId('');
    setUtmSource('');
    setUtmMedium('');
    setUtmCampaign('');
    setUtmTerm('');
    setUtmContent('');
    setCustomParams([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100">
      <MarketingNavbar
        isAuthenticated={isAuthenticated}
        isDark={isDark}
        toggleTheme={toggleTheme}
        handleLogin={handleLogin}
        isOpeningIdentity={isOpeningIdentity}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Hero Header */}
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Free Campaign URL Tool
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Campaign UTM Builder &amp; Query Explorer
          </h1>
          <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400">
            Generate clean, error-free UTM tracking URLs with dynamic ad macros for Google Ads, Meta Ads, TikTok, and Email—or inspect and decode any existing tracking link.
          </p>
        </section>

        {/* Main Interactive Builder + Live Output */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form (7 cols) */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-white/10 shadow-sm space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Ad Platform Presets ({PLATFORM_PRESETS.length} Networks)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PLATFORM_PRESETS.filter((p) => FEATURED_PRESET_IDS.includes(p.id)).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        selectedPresetId === p.id
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-violet-600 hover:text-white text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {p.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <CustomSelect
                searchable
                value={selectedPresetId}
                onChange={(val: any) => {
                  const id = String(val?.target?.value ?? val ?? '');
                  const found = PLATFORM_PRESETS.find((p) => p.id === id);
                  if (found) applyPreset(found);
                }}
                options={PLATFORM_PRESETS.map((p) => ({
                  value: p.id,
                  label: `${p.label} · ${p.category}`,
                  displayLabel: p.label,
                }))}
                placeholder="Search any ad network (Meta, Google, Taboola, Bing, PropellerAds...)"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                Website URL *
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com/offer"
                className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm font-mono text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign ID (<code className="font-mono text-violet-600 dark:text-violet-400">utm_id</code>)
                </label>
                <input
                  type="text"
                  value={utmId}
                  onChange={(e) => setUtmId(e.target.value)}
                  placeholder="e.g. cmp_94821 or {{campaign.id}}"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign Source (<code className="font-mono text-violet-600 dark:text-violet-400">utm_source</code>)
                </label>
                <input
                  type="text"
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  placeholder="e.g. google, facebook, newsletter"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign Medium (<code className="font-mono text-violet-600 dark:text-violet-400">utm_medium</code>)
                </label>
                <input
                  type="text"
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  placeholder="e.g. cpc, paid_social, email"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign Name (<code className="font-mono text-violet-600 dark:text-violet-400">utm_campaign</code>)
                </label>
                <input
                  type="text"
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  placeholder="e.g. summer_sale_2026"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign Term (<code className="font-mono text-violet-600 dark:text-violet-400">utm_term</code>)
                </label>
                <input
                  type="text"
                  value={utmTerm}
                  onChange={(e) => setUtmTerm(e.target.value)}
                  placeholder="e.g. traffic_software or {keyword}"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Campaign Content (<code className="font-mono text-violet-600 dark:text-violet-400">utm_content</code>)
                </label>
                <input
                  type="text"
                  value={utmContent}
                  onChange={(e) => setUtmContent(e.target.value)}
                  placeholder="e.g. video_v2 or hero_cta"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm"
                />
              </div>
            </div>

            {/* Custom Query Parameters */}
            <div className="space-y-2.5 pt-2 border-t border-zinc-200/80 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Custom Query Parameters (Sub-IDs / Custom UTMs)
                </span>
                <button
                  type="button"
                  onClick={() => setCustomParams((p) => [...p, { key: '', value: '' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Custom Parameter
                </button>
              </div>
              {customParams.map((cp, idx) => (
                <div key={idx} className="grid grid-cols-11 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Key (e.g. sub1)"
                    value={cp.key}
                    onChange={(e) =>
                      setCustomParams((prev) => prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)))
                    }
                    className="col-span-5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={cp.value}
                    onChange={(e) =>
                      setCustomParams((prev) => prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)))
                    }
                    className="col-span-5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setCustomParams((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer flex justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Formatting Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-200/80 dark:border-white/10 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowercaseValues}
                  onChange={(e) => setLowercaseValues(e.target.checked)}
                  className="rounded accent-violet-600"
                />
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Auto-lowercase values</span>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-zinc-500">Spaces →</span>
                {([
                  { id: '_', label: 'Underscore (_)' },
                  { id: '-', label: 'Hyphen (-)' },
                  { id: '', label: 'Encode (%20)' },
                ] as const).map((sp) => (
                  <button
                    key={sp.id || 'enc'}
                    type="button"
                    onClick={() => setReplaceSpacesWith(sp.id)}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      replaceSpacesWith === sp.id
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Output & Conversion Funnel (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  Generated Campaign URL
                </h2>
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 font-mono text-xs break-all min-h-[96px] text-violet-700 dark:text-violet-300">
                {built.valid ? built.finalUrl : <span className="text-rose-500">{built.error}</span>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied URL' : 'Copy Campaign URL'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQr((v) => !v)}
                  disabled={!built.valid}
                  className="px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  title="Generate / Download QR Code"
                >
                  <QrCode className="w-4 h-4" />
                  <span>QR</span>
                </button>
                {built.valid && (
                  <a
                    href={built.finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    title="Test URL in new tab"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>

              {showQr && qrSvg && (
                <div className="p-4 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-3">
                  <div
                    className="p-2 bg-white rounded-xl border border-zinc-200"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download QR (.svg)</span>
                  </button>
                </div>
              )}

              {/* Parsed Query Breakdown */}
              {built.valid && built.queryEntries.length > 0 && (
                <div className="pt-3 border-t border-zinc-200/80 dark:border-white/10 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Decoded Parameters ({built.queryEntries.length})
                  </span>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {built.queryEntries.map((q) => (
                      <div key={q.key} className="flex items-center justify-between gap-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg">
                        <span className="font-bold text-violet-600 dark:text-violet-400">{q.key}</span>
                        <span className="text-zinc-700 dark:text-zinc-300 truncate">{q.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Smart Link Protection CTA */}
            <div className="p-5 rounded-3xl bg-gradient-to-br from-violet-600/15 via-purple-600/5 to-transparent border border-violet-500/25 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                Protect Your Ad Spend on Every UTM Click
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Pair your UTM links with 180 Traffic Director to filter datacenter bots, inspect per-IP velocity bursts, split-test traffic 50/50, and fire deduplicated CAPI conversions.
              </p>
              <Link
                href="/traffic-director/links"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline"
              >
                <span>Open Traffic Director Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Query Explorer Section */}
        <section className="p-6 rounded-3xl bg-white dark:bg-zinc-900/90 border border-zinc-200 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                URL Query Explorer &amp; Parameter Debugger
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Paste any live ad URL (including Meta fbclid, Google gclid, or nested UTMs) to inspect parameters or edit in the builder above.
              </p>
            </div>
            {inspected.valid && (
              <button
                type="button"
                onClick={loadExplorerIntoBuilder}
                className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold cursor-pointer shrink-0"
              >
                Load into UTM Builder
              </button>
            )}
          </div>

          <input
            type="text"
            value={explorerInput}
            onChange={(e) => setExplorerInput(e.target.value)}
            placeholder="Paste URL to inspect (e.g. https://example.com/promo?utm_source=meta&utm_campaign=q4&fbclid=IwAR0...)"
            className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-white"
          />

          {inspected.valid && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {inspected.params.map((item, idx) => (
                <div key={`${item.key}-${idx}`} className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-xs font-mono">
                  <span className="text-[10px] uppercase font-bold text-violet-600 dark:text-violet-400 block">{item.key}</span>
                  <span className="text-zinc-800 dark:text-zinc-200 break-all">{item.value || '(empty)'}</span>
                </div>
              ))}
            </div>
          )}

          {history.length > 0 && (
            <div className="pt-3 border-t border-zinc-200/80 dark:border-white/10 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Recent Generated Links (Local Browser Only)
              </span>
              <div className="space-y-1.5">
                {history.map((u) => (
                  <div key={u} className="flex items-center justify-between gap-2 text-xs font-mono p-2 rounded-lg bg-zinc-50 dark:bg-zinc-950">
                    <span className="truncate text-zinc-600 dark:text-zinc-300">{u}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(u);
                        toast.success('Copied');
                      }}
                      className="text-violet-600 dark:text-violet-400 font-bold shrink-0 cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Crawl-Friendly SEO Parameter Reference & FAQ */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Standard UTM Parameter Reference</h2>
            <ul className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <li><strong className="text-zinc-900 dark:text-white font-mono">utm_source</strong> — Identifies the advertiser or platform sending traffic (e.g., <code className="font-mono">google</code>, <code className="font-mono">facebook</code>, <code className="font-mono">tiktok</code>).</li>
              <li><strong className="text-zinc-900 dark:text-white font-mono">utm_medium</strong> — Tracks the marketing channel or bid type (e.g., <code className="font-mono">cpc</code>, <code className="font-mono">paid_social</code>, <code className="font-mono">email</code>).</li>
              <li><strong className="text-zinc-900 dark:text-white font-mono">utm_campaign</strong> — Names the promotion, offer, or product launch.</li>
              <li><strong className="text-zinc-900 dark:text-white font-mono">utm_id</strong> — Maps your Google Analytics 4 / ad platform numeric Campaign ID cleanly.</li>
              <li><strong className="text-zinc-900 dark:text-white font-mono">utm_term &amp; utm_content</strong> — Differentiate search keywords, adsets, and creative A/B variations.</li>
            </ul>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900/80 border border-zinc-200 dark:border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Frequently Asked Questions</h2>
            <div className="space-y-3 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <div>
                <h3 className="font-bold text-zinc-900 dark:text-white">Does this UTM Builder preserve dynamic platform macros?</h3>
                <p>Yes. Tokens such as <code className="font-mono">{'{{campaign.id}}'}</code>, <code className="font-mono">{'{keyword}'}</code>, and <code className="font-mono">__CAMPAIGN_ID__</code> remain unmangled so Meta, Google Ads, and TikTok substitute live values cleanly.</p>
              </div>
              <div>
                <h3 className="font-bold text-zinc-900 dark:text-white">Should UTM values use lowercase and underscores?</h3>
                <p>Yes. Analytics tools are case-sensitive (`Facebook` vs `facebook` split reporting rows). Keeping auto-lowercase and underscore spacing ensures clean attribution aggregation.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <ToolUpsellBanner
        toolSlug="utm-builder"
        headline="Turn Every Tagged Click Into Verified Server-Side Conversions"
        body="Preserve fbclid, gclid, and dynamic UTM macros across HTTP 200 reverse proxies, screen out datacenter bots in under 5ms, and dispatch deduplicated Meta CAPI events automatically."
        primaryLabel="Start From $24/mo"
        primaryHref="/pricing"
      />

      <MarketingFooter />
    </div>
  );
}
