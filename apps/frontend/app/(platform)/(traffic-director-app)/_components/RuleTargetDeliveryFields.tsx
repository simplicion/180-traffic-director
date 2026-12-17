"use client";

import React from 'react';
import { Globe, FolderCode, FileCode2, Split } from 'lucide-react';
import InfoTooltip from '@/components/ui/InfoTooltip';

export interface RuleTargetDeliveryFieldsProps {
  targetSourceMode: 'url' | 'local_file' | 'hosted_html';
  setTargetSourceMode: (mode: 'url' | 'local_file' | 'hosted_html') => void;
  destinationUrl: string;
  setDestinationUrl: (val: string) => void;
  targetLocalPath: string;
  setTargetLocalPath: (val: string) => void;
  targetHtml: string;
  setTargetHtml: (val: string) => void;
  splitGroup: string;
  setSplitGroup: (val: string) => void;
  weight: number;
  setWeight: (val: number) => void;
}

export default function RuleTargetDeliveryFields({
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
}: RuleTargetDeliveryFieldsProps) {
  return (
    <div className="space-y-4">
      {/* Multi-Mode Offer Target Selector */}
      <div className="space-y-2.5">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          <span>Target Delivery Source</span>
          <InfoTooltip content="Choose Live URL, Local Folder File (e.g. offer.html inside your Hostinger/PHP folder), or Uploaded HTML served directly at 200 OK from your domain." />
        </label>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'url', label: 'Live URL', icon: Globe },
            { id: 'local_file', label: 'Local Folder File', icon: FolderCode },
            { id: 'hosted_html', label: 'Hosted HTML (200 OK)', icon: FileCode2 },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = targetSourceMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTargetSourceMode(opt.id as any)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 shadow-xs'
                    : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-400 hover:border-purple-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {targetSourceMode === 'url' && (
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Destination Target Landing URL <span className="text-rose-500">*</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://app.example.com/us-mobile-offer"
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none"
            />
          </div>
        )}

        {targetSourceMode === 'local_file' && (
          <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 space-y-2">
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              Local Server File Path (PHP Gateway) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="offer.html (or landing/promo.php)"
              value={targetLocalPath}
              onChange={(e) => setTargetLocalPath(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none"
            />
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Executed in-place at HTTP 200 OK by your standalone <code className="font-mono">index.php</code> gateway with zero redirects.
            </p>
          </div>
        )}

        {targetSourceMode === 'hosted_html' && (
          <div className="p-3 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Hosted Offer HTML (Zero-Redirect 200 OK) <span className="text-rose-500">*</span>
              </label>
              <label className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer">
                Upload .html File
                <input
                  type="file"
                  accept=".html,.htm"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const txt = await file.text();
                    setTargetHtml(txt);
                  }}
                />
              </label>
            </div>
            <textarea
              rows={5}
              placeholder="<!DOCTYPE html><html><body>...</body></html>"
              value={targetHtml}
              onChange={(e) => setTargetHtml(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-purple-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Deterministic Traffic Split Allocation */}
      <div className="p-3.5 rounded-xl bg-gray-50/80 dark:bg-zinc-900/60 border border-gray-200/80 dark:border-zinc-800 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1">
              <Split className="w-3.5 h-3.5 text-purple-500" />
              <span>Split Group (Optional)</span>
              <InfoTooltip content="Rules sharing the same Split Group allocate traffic cumulatively and cannot exceed 100% combined (e.g., 50% Rule A + 50% Rule B = 100%)." />
            </label>
            <input
              type="text"
              placeholder="e.g. offer_ab_test"
              value={splitGroup}
              onChange={(e) => setSplitGroup(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white font-mono focus:ring-2 focus:ring-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Traffic Weight ({weight}%)
              </label>
              <span className="text-[11px] font-mono text-purple-600 dark:text-purple-400">{weight}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="100"
              value={weight}
              onChange={(e) => setWeight(Number(e.target.value))}
              className="w-full h-2 mt-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
