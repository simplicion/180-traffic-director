'use client';

import React from 'react';

export type DocsDiagramId =
  | 'ecosystem'
  | 'modes'
  | 'cloaking_flow'
  | 'wp_php_stealth'
  | 'meta_capi_dedup'
  | 's2s_postback'
  | 'forms_pipeline'
  | 'creative_cloaking';

function DiagramFrame({
  title,
  caption,
  children,
}: {
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="my-6 rounded-2xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[#0d1017] p-4 sm:p-5 shadow-xs overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-zinc-200/70 dark:border-white/10">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
          2D Architecture Visual · {title}
        </span>
        <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 hidden sm:inline">
          180 Traffic Director
        </span>
      </div>
      <div className="w-full overflow-x-auto">{children}</div>
      <figcaption className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-white/5 text-[11px] text-zinc-500 dark:text-zinc-400">
        {caption}
      </figcaption>
    </figure>
  );
}

function DiagramEcosystemOverview() {
  return (
    <DiagramFrame
      title="Full 180 Platform Architecture"
      caption="Paid traffic enters through your chosen cloaking mode, gets screened in under 5ms, routes verified humans with Target-only Auto-Pixel, and syncs leads & conversions to 180 Forms + Meta/Google CAPI."
    >
      <svg viewBox="0 0 860 270" className="w-full min-w-[660px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="180 Traffic Director full platform architecture diagram">
        <defs>
          <marker id="arr-eco" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
          </marker>
          <marker id="arr-em" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker id="arr-amb" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
          </marker>
        </defs>

        {/* Step 1: Ad Creative & Click */}
        <rect x="16" y="75" width="165" height="115" rx="14" fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="98" y="102" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[11px] font-bold font-mono">1. AD &amp; CREATIVE</text>
        <text x="98" y="124" textAnchor="middle" className="fill-current text-[12px] font-bold">Meta / TikTok / Google</text>
        <text x="98" y="144" textAnchor="middle" className="fill-zinc-500 text-[10px]">Creative Cloaking + Clean EXIF</text>
        <text x="98" y="162" textAnchor="middle" className="fill-zinc-500 text-[10px]">UTM + fbclid / ttclid / gclid</text>

        <line x1="181" y1="132" x2="225" y2="132" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-eco)" />

        {/* Step 2: 180 Edge Decision */}
        <rect x="230" y="55" width="195" height="155" rx="14" fill="rgba(16,185,129,0.08)" stroke="#10b981" strokeWidth="1.75" />
        <text x="327" y="82" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[11px] font-bold font-mono">2. EDGE GATE (&lt;5ms)</text>
        <text x="327" y="104" textAnchor="middle" className="fill-current text-[13px] font-extrabold">5 Deployment Modes</text>
        <rect x="246" y="116" width="163" height="22" rx="6" fill="rgba(255,255,255,0.7)" stroke="rgba(16,185,129,0.3)" />
        <text x="327" y="131" textAnchor="middle" className="fill-zinc-800 text-[10px] font-semibold">Threat Shield (IPv4 / ASN / Bots)</text>
        <rect x="246" y="145" width="163" height="22" rx="6" fill="rgba(255,255,255,0.7)" stroke="rgba(16,185,129,0.3)" />
        <text x="327" y="160" textAnchor="middle" className="fill-zinc-800 text-[10px] font-semibold">Priority Geo / Device / Click-ID</text>
        <text x="327" y="190" textAnchor="middle" className="fill-zinc-500 text-[10px]">WP .zip · PHP · Link · JS · Pixel</text>

        {/* Branch Top: Bot -> Safe Page */}
        <path d="M 425 96 L 478 55" stroke="#f59e0b" strokeWidth="2" fill="none" markerEnd="url(#arr-amb)" />
        <rect x="484" y="18" width="170" height="74" rx="12" fill="rgba(245,158,11,0.09)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="569" y="42" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-bold font-mono">BOT / REVIEWER</text>
        <text x="569" y="60" textAnchor="middle" className="fill-current text-[12px] font-bold">Safe Fallback (200 OK)</text>
        <text x="569" y="77" textAnchor="middle" className="fill-zinc-500 text-[10px]">Zero Pixel · Zero Redirect Clue</text>

        {/* Branch Bottom: Human -> Target Offer + Forms */}
        <path d="M 425 168 L 478 205" stroke="#10b981" strokeWidth="2" fill="none" markerEnd="url(#arr-em)" />
        <rect x="484" y="162" width="170" height="86" rx="12" fill="rgba(16,185,129,0.1)" stroke="#10b981" strokeWidth="1.5" />
        <text x="569" y="186" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold font-mono">VERIFIED BUYER</text>
        <text x="569" y="204" textAnchor="middle" className="fill-current text-[12px] font-bold">Target Offer / 180 Form</text>
        <text x="569" y="221" textAnchor="middle" className="fill-zinc-500 text-[10px]">Auto-Injected Pixel /pixel/:slug.js</text>
        <text x="569" y="236" textAnchor="middle" className="fill-zinc-500 text-[10px]">Direct Offer, Proxy, or offer.html</text>

        {/* Step 4: Server Attribution */}
        <line x1="654" y1="205" x2="688" y2="160" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-eco)" />
        <rect x="692" y="78" width="152" height="122" rx="14" fill="rgba(99,102,241,0.09)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="768" y="103" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-bold font-mono">4. ATTRIBUTION</text>
        <text x="768" y="123" textAnchor="middle" className="fill-current text-[12px] font-bold">Meta CAPI &amp; Analytics</text>
        <text x="768" y="143" textAnchor="middle" className="fill-zinc-500 text-[10px]">SHA-256 PII + event_id</text>
        <text x="768" y="160" textAnchor="middle" className="fill-zinc-500 text-[10px]">S2S Postback / Webhook</text>
        <text x="768" y="177" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold">EMQ 9.0+ Match Signal</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramDeploymentModes() {
  const rows = [
    { name: 'Cloaked Redirect Link', host: 'Custom Domain / /r/:slug', stealth: 'Edge 302 / 200 Proxy', pixel: 'S2S Postback / Proxy', y: 20, color: '#6366f1' },
    { name: 'WordPress Plugin (.zip)', host: 'WP Admin (template_redirect)', stealth: '100% Server-Side', pixel: 'Auto-Injected wp_head', y: 74, color: '#10b981' },
    { name: 'PHP / cPanel Gateway', host: 'public_html/index.php', stealth: '100% Server-Side', pixel: 'Auto-Injected on Target', y: 128, color: '#10b981' },
    { name: 'HTML / Script Injection', host: 'Shopify / Webflow / Next.js', stealth: 'Zero-Flash Preload Veil', pixel: 'Auto-Loaded on Target', y: 182, color: '#f59e0b' },
    { name: 'Analytics & Pixel Only', host: 'Direct Website (<head>)', stealth: 'No Cloaking (Open)', pixel: 'Full Browser + CAPI', y: 236, color: '#8b5cf6' },
  ];

  return (
    <DiagramFrame
      title="5 Project Modes Compared"
      caption="Select one mode when creating your project. The dashboard hides irrelevant PHP/WordPress/Script options and pre-configures your Pixel & Rule flow."
    >
      <svg viewBox="0 0 840 300" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="5 Deployment modes visual comparison">
        {rows.map((r) => (
          <g key={r.name} transform={`translate(14, ${r.y})`}>
            <rect x="0" y="0" width="215" height="42" rx="10" fill={`${r.color}18`} stroke={r.color} strokeWidth="1.5" />
            <text x="14" y="25" className="fill-current text-[12px] font-bold">{r.name}</text>

            <line x1="215" y1="21" x2="255" y2="21" stroke={r.color} strokeWidth="1.75" strokeDasharray="4 3" />

            <rect x="255" y="0" width="210" height="42" rx="10" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.35)" />
            <text x="360" y="18" textAnchor="middle" className="fill-zinc-500 text-[9px] font-mono uppercase">WHERE IT RUNS</text>
            <text x="360" y="33" textAnchor="middle" className="fill-current text-[11px] font-semibold">{r.host}</text>

            <line x1="465" y1="21" x2="495" y2="21" stroke={r.color} strokeWidth="1.75" />

            <rect x="495" y="0" width="155" height="42" rx="10" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.35)" />
            <text x="572" y="18" textAnchor="middle" className="fill-zinc-500 text-[9px] font-mono uppercase">EXECUTION</text>
            <text x="572" y="33" textAnchor="middle" className="fill-current text-[11px] font-semibold">{r.stealth}</text>

            <line x1="650" y1="21" x2="675" y2="21" stroke={r.color} strokeWidth="1.75" />

            <rect x="675" y="0" width="138" height="42" rx="10" fill={`${r.color}12`} stroke={r.color} strokeWidth="1.25" />
            <text x="744" y="18" textAnchor="middle" className="fill-zinc-500 text-[9px] font-mono uppercase">PIXEL / CAPI</text>
            <text x="744" y="33" textAnchor="middle" className="fill-current text-[11px] font-bold">{r.pixel}</text>
          </g>
        ))}
      </svg>
    </DiagramFrame>
  );
}

function DiagramCloakingFlow() {
  return (
    <DiagramFrame
      title="Priority Matrix & Threat Shield Evaluation"
      caption="Every visitor passes Threat Shield first (IPv4 allow/block + datacenter/Tor/bot heuristics), then top-to-bottom Routing Rules."
    >
      <svg viewBox="0 0 840 250" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="Cloaking evaluation order diagram">
        <defs>
          <marker id="arr-cf" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
          </marker>
        </defs>

        <rect x="16" y="85" width="135" height="72" rx="12" fill="rgba(99,102,241,0.1)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="83" y="112" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">INCOMING HIT</text>
        <text x="83" y="131" textAnchor="middle" className="fill-current text-[12px] font-bold">IPv4 · UA · Click ID</text>

        <line x1="151" y1="121" x2="188" y2="121" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-cf)" />

        <rect x="193" y="68" width="175" height="106" rx="12" fill="rgba(244,63,94,0.08)" stroke="#f43f5e" strokeWidth="1.5" />
        <text x="280" y="92" textAnchor="middle" className="fill-rose-600 dark:fill-rose-400 text-[10px] font-mono font-bold">1. THREAT SHIELD</text>
        <text x="280" y="112" textAnchor="middle" className="fill-current text-[11px] font-bold">Whitelisted IP → Bypass</text>
        <text x="280" y="130" textAnchor="middle" className="fill-zinc-500 text-[10px]">Blacklisted / Tor / AWS /</text>
        <text x="280" y="146" textAnchor="middle" className="fill-zinc-500 text-[10px]">Ad Reviewer → Safe Page</text>

        <line x1="368" y1="121" x2="405" y2="121" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-cf)" />

        <rect x="410" y="68" width="185" height="106" rx="12" fill="rgba(16,185,129,0.08)" stroke="#10b981" strokeWidth="1.5" />
        <text x="502" y="92" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">2. PRIORITY RULES</text>
        <text x="502" y="112" textAnchor="middle" className="fill-current text-[11px] font-bold">Rule #1 → Rule #2 → ...</text>
        <text x="502" y="130" textAnchor="middle" className="fill-zinc-500 text-[10px]">Country · OS · Click ID · UTM</text>
        <text x="502" y="146" textAnchor="middle" className="fill-zinc-500 text-[10px]">Split Group A/B Weights</text>

        <path d="M 595 96 L 642 62" stroke="#10b981" strokeWidth="2" fill="none" markerEnd="url(#arr-cf)" />
        <rect x="647" y="24" width="175" height="72" rx="12" fill="rgba(16,185,129,0.12)" stroke="#10b981" strokeWidth="1.5" />
        <text x="734" y="48" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">MATCHED RULE</text>
        <text x="734" y="66" textAnchor="middle" className="fill-current text-[12px] font-bold">Serve Target + Auto-Pixel</text>
        <text x="734" y="82" textAnchor="middle" className="fill-zinc-500 text-[10px]">302 / 200 Proxy / offer.html</text>

        <path d="M 595 148 L 642 182" stroke="#f59e0b" strokeWidth="2" fill="none" markerEnd="url(#arr-cf)" />
        <rect x="647" y="148" width="175" height="72" rx="12" fill="rgba(245,158,11,0.1)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="734" y="172" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">NO RULE MATCHED</text>
        <text x="734" y="190" textAnchor="middle" className="fill-current text-[12px] font-bold">Safe Fallback Page</text>
        <text x="734" y="206" textAnchor="middle" className="fill-zinc-500 text-[10px]">Clean Page · No Offer</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramWordPressPhpStealth() {
  return (
    <DiagramFrame
      title="WordPress & PHP Gateway Stealth Loop (HTTP 200 OK)"
      caption="Your visitor stays on your exact domain URL. PHP sends Cloudflare anti-cache headers, queries api.180trafficdirector.pro, and renders safe.html or offer.html locally."
    >
      <svg viewBox="0 0 840 240" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="WordPress and PHP Gateway HTTP 200 architecture">
        <defs>
          <marker id="arr-wp" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
        </defs>

        <rect x="16" y="75" width="145" height="82" rx="12" fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="88" y="101" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">BROWSER</text>
        <text x="88" y="121" textAnchor="middle" className="fill-current text-[11px] font-bold">GET yourdomain.com</text>
        <text x="88" y="139" textAnchor="middle" className="fill-zinc-500 text-[10px]">?ttclid=... / ?fbclid=...</text>

        <line x1="161" y1="116" x2="196" y2="116" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-wp)" />

        <rect x="201" y="65" width="165" height="102" rx="12" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="283" y="90" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">CLOUDFLARE CDN</text>
        <text x="283" y="110" textAnchor="middle" className="fill-current text-[11px] font-bold">Cache Rule: Bypass</text>
        <text x="283" y="129" textAnchor="middle" className="fill-zinc-500 text-[10px]">Stops stale cached HTML</text>
        <text x="283" y="146" textAnchor="middle" className="fill-zinc-500 text-[10px]">Passes CF-Connecting-IP</text>

        <line x1="366" y1="116" x2="401" y2="116" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-wp)" />

        <rect x="406" y="40" width="205" height="154" rx="12" fill="rgba(16,185,129,0.09)" stroke="#10b981" strokeWidth="1.5" />
        <text x="508" y="64" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">YOUR SERVER (PHP / WP)</text>
        <text x="508" y="84" textAnchor="middle" className="fill-current text-[11px] font-bold">index.php / WP Plugin v1.4</text>
        <rect x="422" y="97" width="173" height="36" rx="8" fill="rgba(255,255,255,0.65)" stroke="rgba(16,185,129,0.3)" />
        <text x="508" y="113" textAnchor="middle" className="fill-zinc-800 text-[10px] font-semibold">Sends DONOTCACHEPAGE</text>
        <text x="508" y="126" textAnchor="middle" className="fill-zinc-600 text-[9px]">&amp; no-store headers</text>
        <text x="508" y="154" textAnchor="middle" className="fill-zinc-500 text-[10px]">POST /evaluate/:slug</text>
        <text x="508" y="172" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold">Injects Pixel ONLY on Target</text>

        <line x1="611" y1="116" x2="646" y2="116" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-wp)" />

        <rect x="651" y="45" width="170" height="62" rx="10" fill="rgba(245,158,11,0.09)" stroke="#f59e0b" />
        <text x="736" y="70" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">ROUTE: SAFE</text>
        <text x="736" y="89" textAnchor="middle" className="fill-current text-[11px] font-bold">WP Site / safe.html</text>

        <rect x="651" y="125" width="170" height="68" rx="10" fill="rgba(16,185,129,0.12)" stroke="#10b981" />
        <text x="736" y="149" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">ROUTE: TARGET</text>
        <text x="736" y="168" textAnchor="middle" className="fill-current text-[11px] font-bold">offer.html / inde.php</text>
        <text x="736" y="182" textAnchor="middle" className="fill-zinc-500 text-[9px]">+ /pixel/:slug.js injected</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramMetaCapiDeduplication() {
  return (
    <DiagramFrame
      title="Dual Browser Pixel + Server CAPI Deduplication (EMQ 9.0+)"
      caption="Both Browser fbq() and Backend CAPI share the exact same event_id so Meta merges them into 1 verified conversion with complete SHA-256 PII + _fbc click attribution."
    >
      <svg viewBox="0 0 840 245" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="Meta Pixel and Server CAPI deduplication diagram">
        <defs>
          <marker id="arr-mc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
          </marker>
        </defs>

        <rect x="16" y="78" width="170" height="86" rx="12" fill="rgba(99,102,241,0.1)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="101" y="103" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">VERIFIED CONVERSION</text>
        <text x="101" y="123" textAnchor="middle" className="fill-current text-[12px] font-bold">Shared event_id: evt_92k</text>
        <text x="101" y="142" textAnchor="middle" className="fill-zinc-500 text-[10px]">Email, Phone, City, _fbp, fbclid</text>

        <path d="M 186 105 L 245 64" stroke="#6366f1" strokeWidth="2" fill="none" markerEnd="url(#arr-mc)" />
        <path d="M 186 138 L 245 178" stroke="#10b981" strokeWidth="2" fill="none" markerEnd="url(#arr-mc)" />

        {/* Browser Lane */}
        <rect x="250" y="20" width="280" height="82" rx="12" fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="390" y="44" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">LANE 1: BROWSER PIXEL (/pixel/:slug.js)</text>
        <text x="390" y="64" textAnchor="middle" className="fill-current text-[11px] font-bold">fbq(&apos;track&apos;, &apos;Lead&apos;, data, {'{ eventID: "evt_92k" }'})</text>
        <text x="390" y="82" textAnchor="middle" className="fill-zinc-500 text-[10px]">Only auto-injected for verified human Targets</text>

        {/* Server Lane */}
        <rect x="250" y="138" width="280" height="88" rx="12" fill="rgba(16,185,129,0.1)" stroke="#10b981" strokeWidth="1.5" />
        <text x="390" y="162" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">LANE 2: 180 SERVER CAPI (GRAPH v22.0)</text>
        <text x="390" y="182" textAnchor="middle" className="fill-current text-[11px] font-bold">POST event_id: &quot;evt_92k&quot; + SHA-256 em/ph</text>
        <text x="390" y="200" textAnchor="middle" className="fill-zinc-500 text-[10px]">Synthesizes _fbc even if 3rd-party cookies blocked</text>

        <path d="M 530 61 L 598 106" stroke="#6366f1" strokeWidth="2" fill="none" markerEnd="url(#arr-mc)" />
        <path d="M 530 182 L 598 136" stroke="#10b981" strokeWidth="2" fill="none" markerEnd="url(#arr-mc)" />

        <rect x="603" y="64" width="218" height="114" rx="14" fill="rgba(16,185,129,0.12)" stroke="#10b981" strokeWidth="1.75" />
        <text x="712" y="92" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">META EVENTS MANAGER</text>
        <text x="712" y="114" textAnchor="middle" className="fill-current text-[13px] font-extrabold">1 Deduplicated Event</text>
        <text x="712" y="135" textAnchor="middle" className="fill-zinc-500 text-[10px]">Zero Double Counting</text>
        <text x="712" y="153" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold">High EMQ + Green PII Checks</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramS2SPostback() {
  return (
    <DiagramFrame
      title="S2S Postback Flow for External & Affiliate Offers"
      caption="When users check out on a third-party domain you do not control, fire our server-to-server postback URL with click_id to attribute revenue and trigger Meta CAPI."
    >
      <svg viewBox="0 0 840 190" className="w-full min-w-[620px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="S2S Postback attribution diagram">
        <defs>
          <marker id="arr-s2s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
          </marker>
        </defs>
        <rect x="16" y="45" width="180" height="92" rx="12" fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="106" y="70" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">1. SMART LINK REDIRECT</text>
        <text x="106" y="91" textAnchor="middle" className="fill-current text-[11px] font-bold">Appends click_id=td_9a...</text>
        <text x="106" y="110" textAnchor="middle" className="fill-zinc-500 text-[10px]">Stores fbclid &amp; IP context</text>

        <line x1="196" y1="91" x2="240" y2="91" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-s2s)" />

        <rect x="245" y="45" width="185" height="92" rx="12" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="337" y="70" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">2. PARTNER / CHECKOUT</text>
        <text x="337" y="91" textAnchor="middle" className="fill-current text-[11px] font-bold">Buyer Completes Order</text>
        <text x="337" y="110" textAnchor="middle" className="fill-zinc-500 text-[10px]">Fires webhook / postback</text>

        <line x1="430" y1="91" x2="474" y2="91" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-s2s)" />

        <rect x="479" y="38" width="175" height="106" rx="12" fill="rgba(16,185,129,0.09)" stroke="#10b981" strokeWidth="1.5" />
        <text x="566" y="63" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">3. 180 POSTBACK API</text>
        <text x="566" y="83" textAnchor="middle" className="fill-current text-[11px] font-bold">/r/postback/:slug</text>
        <text x="566" y="102" textAnchor="middle" className="fill-zinc-500 text-[10px]">Matches click_id → fbclid</text>
        <text x="566" y="119" textAnchor="middle" className="fill-zinc-500 text-[10px]">Logs Purchase + Value</text>

        <line x1="654" y1="91" x2="692" y2="91" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arr-s2s)" />

        <rect x="697" y="45" width="128" height="92" rx="12" fill="rgba(99,102,241,0.12)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="761" y="74" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">4. AD NETWORK</text>
        <text x="761" y="96" textAnchor="middle" className="fill-current text-[11px] font-bold">Meta CAPI Purchase</text>
        <text x="761" y="115" textAnchor="middle" className="fill-zinc-500 text-[10px]">ROAS Attributed</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramFormsPipeline() {
  return (
    <DiagramFrame
      title="180 Forms End-to-End Capture & Verified Purchase Loop"
      caption="Leads are validated and stored first before dispatching Lead CAPI; Purchases only fire after signed server payment confirmation — never unguarded thank-you refreshes."
    >
      <svg viewBox="0 0 840 220" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="180 Forms capture and verified purchase pipeline">
        <defs>
          <marker id="arr-fm" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
        </defs>

        <rect x="14" y="60" width="155" height="96" rx="12" fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="91" y="84" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">1. HOSTED / EMBED</text>
        <text x="91" y="104" textAnchor="middle" className="fill-current text-[11px] font-bold">/f/:slug or HTML Form</text>
        <text x="91" y="122" textAnchor="middle" className="fill-zinc-500 text-[10px]">_gotcha honeypot trap</text>
        <text x="91" y="138" textAnchor="middle" className="fill-zinc-500 text-[10px]">Captures _fbp &amp; _fbc</text>

        <line x1="169" y1="108" x2="205" y2="108" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-fm)" />

        <rect x="210" y="54" width="175" height="108" rx="12" fill="rgba(16,185,129,0.09)" stroke="#10b981" strokeWidth="1.5" />
        <text x="297" y="79" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">2. LEAD CAPTURE API</text>
        <text x="297" y="99" textAnchor="middle" className="fill-current text-[11px] font-bold">/api/public/capture/:id</text>
        <text x="297" y="118" textAnchor="middle" className="fill-zinc-500 text-[10px]">Writes DB Record + UUID</text>
        <text x="297" y="135" textAnchor="middle" className="fill-zinc-500 text-[10px]">Dispatches CAPI Lead</text>
        <text x="297" y="150" textAnchor="middle" className="fill-zinc-500 text-[10px]">150ms redirect beacon flush</text>

        <line x1="385" y1="108" x2="421" y2="108" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-fm)" />

        <rect x="426" y="60" width="180" height="96" rx="12" fill="rgba(245,158,11,0.08)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="516" y="84" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">3. SIGNED PAYMENT</text>
        <text x="516" y="104" textAnchor="middle" className="fill-current text-[11px] font-bold">HMAC-SHA256 Webhook</text>
        <text x="516" y="122" textAnchor="middle" className="fill-zinc-500 text-[10px]">payment.succeeded / captured</text>
        <text x="516" y="138" textAnchor="middle" className="fill-zinc-500 text-[10px]">Rejects stale &gt;5m timestamps</text>

        <line x1="606" y1="108" x2="642" y2="108" stroke="#10b981" strokeWidth="2" markerEnd="url(#arr-fm)" />

        <rect x="647" y="54" width="178" height="108" rx="12" fill="rgba(99,102,241,0.12)" stroke="#6366f1" strokeWidth="1.75" />
        <text x="736" y="79" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">4. AUTHORITATIVE SALE</text>
        <text x="736" y="99" textAnchor="middle" className="fill-current text-[12px] font-bold">Marks Lead Paid +</text>
        <text x="736" y="117" textAnchor="middle" className="fill-current text-[12px] font-bold">Sends CAPI Purchase</text>
        <text x="736" y="139" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold">Zero Fake Thank-You Hits</text>
      </svg>
    </DiagramFrame>
  );
}

function DiagramCreativeCloaking() {
  return (
    <DiagramFrame
      title="Creative Cloaking & Metadata Sanitizer Pipeline"
      caption="Strip hidden EXIF GPS, XMP, and C2PA blocks locally or via FFmpeg 9.1 bitexact MP4, inspect dHash + SHA-256 delta, and promote clean images directly into Live Cloaked Frames."
    >
      <svg viewBox="0 0 840 225" className="w-full min-w-[640px] h-auto text-zinc-900 dark:text-zinc-100" role="img" aria-label="Creative Cloaking and Metadata Remover workflow">
        <defs>
          <marker id="arr-cc" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#8b5cf6" />
          </marker>
        </defs>

        <rect x="14" y="60" width="165" height="100" rx="12" fill="rgba(245,158,11,0.09)" stroke="#f59e0b" strokeWidth="1.5" />
        <text x="96" y="84" textAnchor="middle" className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono font-bold">1. RAW CREATIVE</text>
        <text x="96" y="104" textAnchor="middle" className="fill-current text-[11px] font-bold">JPG / PNG / WebP / MP4</text>
        <text x="96" y="123" textAnchor="middle" className="fill-zinc-500 text-[10px]">EXIF GPS · XMP Edit Tree</text>
        <text x="96" y="140" textAnchor="middle" className="fill-zinc-500 text-[10px]">C2PA Manifest · AI Prompts</text>

        <line x1="179" y1="110" x2="215" y2="110" stroke="#8b5cf6" strokeWidth="2" markerEnd="url(#arr-cc)" />

        <rect x="220" y="45" width="215" height="130" rx="12" fill="rgba(139,92,246,0.1)" stroke="#8b5cf6" strokeWidth="1.5" />
        <text x="327" y="70" textAnchor="middle" className="fill-violet-600 dark:fill-violet-400 text-[10px] font-mono font-bold">2. METADATA REMOVER</text>
        <text x="327" y="90" textAnchor="middle" className="fill-current text-[11px] font-bold">Auto Presets or Manual Tuning</text>
        <text x="327" y="110" textAnchor="middle" className="fill-zinc-500 text-[10px]">Images: Zero-Upload Browser Canvas</text>
        <text x="327" y="127" textAnchor="middle" className="fill-zinc-500 text-[10px]">Videos: FFmpeg 9.1 Bitexact MP4</text>
        <text x="327" y="146" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-bold">New SHA-256 + Micro Grain + dHash</text>

        <line x1="435" y1="110" x2="472" y2="110" stroke="#8b5cf6" strokeWidth="2" markerEnd="url(#arr-cc)" />

        <rect x="477" y="55" width="160" height="110" rx="12" fill="rgba(16,185,129,0.09)" stroke="#10b981" strokeWidth="1.5" />
        <text x="557" y="80" textAnchor="middle" className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono font-bold">3. VERIFIED AUDIT</text>
        <text x="557" y="101" textAnchor="middle" className="fill-current text-[11px] font-bold">0 Remaining Headers</text>
        <text x="557" y="120" textAnchor="middle" className="fill-zinc-500 text-[10px]">Side-by-Side Split Check</text>
        <text x="557" y="138" textAnchor="middle" className="fill-zinc-500 text-[10px]">Download Clean or ZIP</text>

        <line x1="637" y1="110" x2="668" y2="110" stroke="#8b5cf6" strokeWidth="2" markerEnd="url(#arr-cc)" />

        <rect x="673" y="55" width="152" height="110" rx="12" fill="rgba(99,102,241,0.12)" stroke="#6366f1" strokeWidth="1.5" />
        <text x="749" y="80" textAnchor="middle" className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold">4. CLOAKED FRAME</text>
        <text x="749" y="101" textAnchor="middle" className="fill-current text-[11px] font-bold">Save as Live Frame</text>
        <text x="749" y="120" textAnchor="middle" className="fill-zinc-500 text-[10px]">Scoped Token / Geo-Fence</text>
        <text x="749" y="138" textAnchor="middle" className="fill-zinc-500 text-[10px]">BitMorph SVG / PNG / WebP</text>
      </svg>
    </DiagramFrame>
  );
}

export function DocsDiagram({ id }: { id: DocsDiagramId }) {
  switch (id) {
    case 'ecosystem':
      return <DiagramEcosystemOverview />;
    case 'modes':
      return <DiagramDeploymentModes />;
    case 'cloaking_flow':
      return <DiagramCloakingFlow />;
    case 'wp_php_stealth':
      return <DiagramWordPressPhpStealth />;
    case 'meta_capi_dedup':
      return <DiagramMetaCapiDeduplication />;
    case 's2s_postback':
      return <DiagramS2SPostback />;
    case 'forms_pipeline':
      return <DiagramFormsPipeline />;
    case 'creative_cloaking':
      return <DiagramCreativeCloaking />;
    default:
      return null;
  }
}
