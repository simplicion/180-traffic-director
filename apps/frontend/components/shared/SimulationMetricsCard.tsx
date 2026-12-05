'use client';

import React, { useState } from 'react';
import { Bot, Users, ShieldAlert, CheckCircle2, ArrowRight, Zap, Terminal } from 'lucide-react';

export function SimulationMetricsCard() {
  const [activeTab, setActiveTab] = useState<'crawler' | 'shopper' | 'proxy'>('crawler');

  const simulationData = {
    crawler: {
      type: 'Ad Review Crawler Detected',
      action: 'Served Safe Page (Compliant Origin)',
      status: 'BLOCKED / CLOAKED',
      latency: '2.1 ms',
      badgeColor: 'text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-white/10',
      ip: '66.249.66.1 (Googlebot / Meta Inspector)',
      asn: 'AS32934 Facebook, Inc. (Datacenter ASN)',
      browser: 'HeadlessChrome 128.0 (TouchPoints: 0 • WebGL Spoofed)',
      destination: 'https://brand-domain.com/clean-compliance-editorial.html',
      reason: 'Automated crawler signature matched ad review inspector pool. Cloaked with HTTP 200 OK.',
      icon: <Bot className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
    },
    shopper: {
      type: 'Verified Real Shopper',
      action: 'Routed to Target Offer (Highest Conversion)',
      status: 'VERIFIED & ROUTED',
      latency: '3.4 ms',
      badgeColor: 'text-violet-700 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800',
      ip: '73.189.44.12 (Residential Comcast, California US)',
      asn: 'AS7922 Comcast Cable (Residential ISP)',
      browser: 'Mobile Safari 17.5 • iPhone 15 Pro Max (TouchPoints: 5)',
      destination: 'https://offer.special-checkout.com/?fbclid=IwAR2...&sub1=vip',
      reason: 'Touch points active, WebGL hardware verified, residential US mobile IP. Routed instantaneously.',
      icon: <Users className="w-4 h-4 text-violet-600 dark:text-violet-400" />
    },
    proxy: {
      type: 'Datacenter VPN / Proxy Node',
      action: 'Firewall Dropped (Safe Fallback)',
      status: 'PROXY MITIGATED',
      latency: '1.8 ms',
      badgeColor: 'text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-white/10',
      ip: '162.55.101.44 (Hetzner Cloud, Germany)',
      asn: 'AS24940 Hetzner Online GmbH (Hosting Subnet)',
      browser: 'Python-Requests / Scraper Automation',
      destination: 'https://brand-domain.com/safe-placeholder',
      reason: 'Known commercial datacenter ASN blacklisted by edge firewall. Sub-2ms drop.',
      icon: <ShieldAlert className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
    }
  };

  const sim = simulationData[activeTab];

  return (
    <div className="w-full max-w-4xl mx-auto rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white/95 dark:bg-[#101117]/95 backdrop-blur-2xl shadow-2xl p-6 sm:p-8">
      
      {/* Top Switcher Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-600 animate-pulse" />
            <h3 className="text-base font-black tracking-tight text-zinc-950 dark:text-white">
              Edge Telemetry Inspection Matrix
            </h3>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Real-time sub-5ms edge evaluation engine handling 25+ visitor signals
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="pill-switcher-container">
          <button
            type="button"
            onClick={() => setActiveTab('crawler')}
            className={`pill-switcher-btn ${activeTab === 'crawler' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
          >
            Ad Review Crawler
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shopper')}
            className={`pill-switcher-btn ${activeTab === 'shopper' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
          >
            Real US Shopper
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('proxy')}
            className={`pill-switcher-btn ${activeTab === 'proxy' ? 'pill-switcher-btn-active' : 'pill-switcher-btn-inactive'}`}
          >
            Datacenter Proxy
          </button>
        </div>
      </div>

      {/* Main Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-white/5 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Detected Persona
          </div>
          <div className="flex items-center gap-2 font-bold text-sm text-zinc-900 dark:text-zinc-100">
            {sim.icon}
            <span className="truncate">{sim.type}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-white/5 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Edge Latency
          </div>
          <div className="flex items-center gap-2 font-mono font-bold text-sm text-violet-600 dark:text-violet-400">
            <Zap className="w-3.5 h-3.5" />
            <span>{sim.latency}</span>
            <span className="text-[10px] text-zinc-400 font-sans font-normal">(Edge Memory)</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-white/5 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Enforced Verdict
          </div>
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${sim.badgeColor}`}>
            {sim.status}
          </span>
        </div>
      </div>

      {/* Terminal Details Box */}
      <div className="p-4 sm:p-5 rounded-2xl bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-300 space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-zinc-800 text-zinc-500 text-[11px]">
          <span className="flex items-center gap-1.5 font-bold text-zinc-400">
            <Terminal className="w-3.5 h-3.5 text-violet-400" />
            180_edge_telemetry.log
          </span>
          <span className="text-violet-400">HTTP 200 IN-PLACE</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div>
            <span className="text-zinc-500">IP & Host: </span>
            <span className="text-zinc-200">{sim.ip}</span>
          </div>
          <div>
            <span className="text-zinc-500">ASN Network: </span>
            <span className="text-zinc-200">{sim.asn}</span>
          </div>
        </div>

        <div className="text-[11px]">
          <span className="text-zinc-500">Device Fingerprint: </span>
          <span className="text-zinc-200">{sim.browser}</span>
        </div>

        <div className="text-[11px] truncate">
          <span className="text-zinc-500">Delivered Endpoint: </span>
          <span className="text-violet-400">{sim.destination}</span>
        </div>

        <div className="pt-2 border-t border-zinc-900 text-[11px] text-zinc-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          <span>{sim.reason}</span>
        </div>
      </div>

    </div>
  );
}
