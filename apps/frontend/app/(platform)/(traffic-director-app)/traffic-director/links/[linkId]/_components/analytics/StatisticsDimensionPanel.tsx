"use client";

import React, { useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import api from '@/lib/api';

const DIMENSION_TABS: Array<{ id: string; label: string }> = [
  { id: 'date', label: 'Date' },
  { id: 'time', label: 'Time' },
  { id: 'days', label: 'Days' },
  { id: 'flows', label: 'Flows' },
  { id: 'countries', label: 'Countries' },
  { id: 'cities', label: 'Cities' },
  { id: 'devices', label: 'Devices' },
  { id: 'os', label: 'Operating Systems' },
  { id: 'browsers', label: 'Browsers' },
  { id: 'brands', label: 'Brands' },
  { id: 'languages', label: 'Languages' },
  { id: 'timezones', label: 'Time Zone' },
  { id: 'connection_type', label: 'Connection Type' },
  { id: 'connection_speed', label: 'Network Speed' },
  { id: 'request_type', label: 'Request Type' },
  { id: 'filters', label: 'Filters' },
  { id: 'domains', label: 'Domains' },
  { id: 'utm_source', label: 'UTM Source' },
  { id: 'utm_medium', label: 'UTM Medium' },
  { id: 'utm_campaign', label: 'UTM Campaign' },
  { id: 'ad_network', label: 'Ad Network' },
  { id: 'resolutions', label: 'Resolutions' },
  { id: 'landing_pages', label: 'Landing Paths' },
  { id: 'browser_version', label: 'Browser Versions' },
  { id: 'os_version', label: 'OS Versions' },
  { id: 'device_model', label: 'Device Models' },
];

interface StatisticsDimensionPanelProps {
  linkId: string;
  timeRange: string;
  customStartDate?: string;
  customEndDate?: string;
}

export default function StatisticsDimensionPanel({
  linkId,
  timeRange,
  customStartDate,
  customEndDate,
}: StatisticsDimensionPanelProps) {
  const [activeDim, setActiveDim] = useState<string>('date');
  const [rows, setRows] = useState<Array<{ key: string; hosts: number; hits: number; filtered: number; passed: number; ratio: number }>>([]);
  const [loading, setLoading] = useState(false);

  const fetchDimension = async (dim: string) => {
    try {
      setLoading(true);
      const res = await api.get(`/api/v1/traffic-director/links/${linkId}/analytics/dimension`, {
        params: {
          dim,
          timeRange,
          ...(timeRange === 'custom' && customStartDate ? { startDate: customStartDate } : {}),
          ...(timeRange === 'custom' && customEndDate ? { endDate: customEndDate } : {}),
          limit: 100,
        },
      });
      setRows(res.data?.data?.rows || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (linkId) {
      fetchDimension(activeDim);
    }
  }, [linkId, activeDim, timeRange, customStartDate, customEndDate]);

  return (
    <div className="p-6 rounded-2xl bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-gray-200/80 dark:border-white/10 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
            16-Dimension Statistics Matrix
          </h3>
        </div>
        <button
          type="button"
          onClick={() => fetchDimension(activeDim)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Update</span>
        </button>
      </div>

      {/* 16 Dimension Pill Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {DIMENSION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveDim(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              activeDim === tab.id
                ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                : 'bg-gray-50 dark:bg-zinc-800/70 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-zinc-700 hover:border-violet-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-200/80 dark:border-white/10">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50 dark:bg-zinc-950/60 border-b border-gray-200/80 dark:border-white/10 text-gray-500 dark:text-zinc-400 uppercase text-[10px]">
            <tr>
              <th className="py-2.5 px-4">{DIMENSION_TABS.find((t) => t.id === activeDim)?.label || 'Dimension'}</th>
              <th className="py-2.5 px-4 text-right">Hosts (Unique)</th>
              <th className="py-2.5 px-4 text-right">Hits (Total)</th>
              <th className="py-2.5 px-4 text-right">Filtered (Safe)</th>
              <th className="py-2.5 px-4 text-right">Passed (Offer)</th>
              <th className="py-2.5 px-4 text-right">Filter Ratio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-400">
                  {loading ? 'Loading dimension metrics...' : 'No traffic data recorded for this dimension yet.'}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.key} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40">
                  <td className="py-2.5 px-4 font-semibold text-gray-900 dark:text-white font-mono">{r.key}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-gray-700 dark:text-gray-300">{r.hosts}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-gray-900 dark:text-white">{r.hits}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-purple-600 dark:text-purple-400">{r.filtered}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400">{r.passed}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-gray-700 dark:text-gray-300">{r.ratio}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
