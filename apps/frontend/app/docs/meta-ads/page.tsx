'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  Key,
  Layers,
  Code,
  Activity,
  CheckCircle2,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { useMarketingAuth } from '@/lib/useMarketingAuth';

type SnippetLang = 'curl' | 'javascript' | 'html';

export default function MetaAdsDocsPage() {
  const { isAuthenticated, isDark, toggleTheme, handleLogin, isOpeningIdentity } = useMarketingAuth({
    redirectIfAuthenticated: false,
  });
  const [snippetTab, setSnippetTab] = useState<SnippetLang>('curl');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const snippets: Record<SnippetLang, string> = {
    curl: `curl -X POST "https://api.180trafficdirector.pro/api/public/capture/YOUR_FORM_ID" \\
  -H "Content-Type: application/json" \\
  -d '{
    "first_name": "Riya",
    "last_name": "Kapoor",
    "email": "riya@example.in",
    "phone": "+919820011223",
    "city": "Mumbai",
    "state": "Maharashtra",
    "postal_code": "400001",
    "country": "IN",
    "amount": 2499,
    "currency": "INR",
    "order_id": "ORD-42001",
    "fbclid": "IwAR_OPTIONAL_CLICK_ID",
    "_fbp": "fb.1.1765001111111.555444333",
    "_event_id": "dedup_evt_42001"
  }'`,
    javascript: `// Synchronize browser Meta Pixel + 180 Server CAPI with identical eventID
const eventId = crypto.randomUUID();
const fbp = document.cookie.match(/(?:^|; )_fbp=([^;]*)/)?.[1];
const fbc = document.cookie.match(/(?:^|; )_fbc=([^;]*)/)?.[1];
const fbclid = new URLSearchParams(window.location.search).get('fbclid') || undefined;

const res = await fetch('https://api.180trafficdirector.pro/api/public/capture/YOUR_FORM_ID', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({
    first_name: 'Riya',
    last_name: 'Kapoor',
    email: 'riya@example.in',
    phone: '+919820011223',
    city: 'Mumbai',
    postal_code: '400001',
    country: 'IN',
    amount: 2499,
    currency: 'INR',
    order_id: 'ORD-42001',
    _fbp: fbp,
    _fbc: fbc,
    fbclid,
    _event_id: eventId,
  }),
});

const json = await res.json();
if (window.fbq && json?.success) {
  window.fbq('track', json.data.pixelEventName || 'Purchase', {
    currency: 'INR',
    value: 2499,
    order_id: 'ORD-42001',
  }, { eventID: json.data.eventId || eventId });
}`,
    html: `<!-- Hosted HTML Form connected to 180 Server CAPI -->
<form action="https://api.180trafficdirector.pro/api/public/capture/YOUR_FORM_ID" method="POST">
  <input type="text" name="_gotcha" style="display:none !important" tabindex="-1" autocomplete="off" />
  <input type="hidden" name="_next" value="https://yourdomain.com/thank-you" />
  <input type="text" name="first_name" placeholder="First Name" required />
  <input type="text" name="last_name" placeholder="Last Name" required />
  <input type="email" name="email" placeholder="Email Address" required />
  <input type="tel" name="phone" placeholder="Mobile Number" required />
  <input type="text" name="city" placeholder="City" />
  <input type="text" name="postal_code" placeholder="PIN / ZIP Code" />
  <input type="number" name="amount" value="2499" />
  <input type="hidden" name="currency" value="INR" />
  <button type="submit">Complete Purchase</button>
</form>`,
  };

  const setupSteps = [
    {
      step: '01',
      title: 'Generate Pixel ID & CAPI Token in Meta Events Manager',
      summary:
        'Meta Conversions API does not pull data from external GET APIs—our servers actively POST hashed purchase and lead events to Meta Graph API v22.0 in real time.',
      bullets: [
        'Open Meta Events Manager → Data Sources → select your Pixel / Dataset and copy the numeric Dataset ID (Pixel ID).',
        'Open Settings → scroll to Conversions API → click Generate access token under Direct Integration and copy the EAAG... / EAAB... token.',
        'Switch to the Test Events tab → expand Confirm your server events are set up correctly and copy the TEST... code (e.g. TEST12345).',
      ],
    },
    {
      step: '02',
      title: 'Enable Server Push in 180 Forms or Smart Links',
      summary:
        'Connect your credentials once in zero code. Access tokens are encrypted with AES-256-GCM at rest and masked on every dashboard read.',
      bullets: [
        'In 180 Forms: open Form Studio → Settings & Integrations → Meta Conversions API (Server Push) → enable Server Push.',
        'Paste your Meta Pixel ID and CAPI Access Token, select your conversion event (Purchase, Lead, CompleteRegistration), Currency (INR/USD), Default Value, Country (IN), and Calling Code Prefix (91).',
        'In Smart Links: open your link → Pixel Manager → Meta Conversions API (CAPI v22.0+) to link edge conversion events alongside your offer routing.',
      ],
    },
    {
      step: '03',
      title: 'Capture High-EMQ Customer & Attribution Signals (9.0+)',
      summary:
        'To raise Event Match Quality from ~6.1 to 9.0–10.0, capture normalized PII alongside unhashed browser click identifiers.',
      bullets: [
        'Hashed Automatically (SHA-256): Email (em), Phone with country prefix (ph), First Name (fn), Last Name (ln), City (ct), State (st), Postal Code (zp), ISO Country (country), and External Submission ID (external_id).',
        'Forwarded Unhashed per Meta Spec: client_ip_address, client_user_agent, _fbp browser cookie, and _fbc click parameter.',
        'Automatic _fbc Synthesis: If Meta’s _fbc cookie is blocked or missing, our backend automatically synthesizes fb.1.<timestamp_ms>.<fbclid> from URL query parameters.',
      ],
    },
    {
      step: '04',
      title: 'Synchronize Browser Pixel + Server CAPI Deduplication',
      summary:
        'Hosted forms (/f/[slug]) and Websites automatically initialize Meta Pixel and reuse the exact same event_id across client fbq() and server CAPI POST.',
      bullets: [
        'Every submission generates a unique event_id shared between browser Pixel fbq(..., { eventID }) and the backend CAPI payload data[0].event_id.',
        'Meta automatically deduplicates matching event_name + event_id pairs within 48 hours so conversions are never double-counted while preserving server attribution recovery.',
        'Redirect Flush Protection: When a form redirects to a custom Thank-You URL, the client briefly flushes analytics beacons for 150ms before navigating.',
      ],
    },
    {
      step: '05',
      title: 'Launch Ads with Smart Link Cloaking & Shielding',
      summary:
        'Protect ad accounts and warm up campaigns before scaling daily Meta budget.',
      bullets: [
        'Attach your Custom CNAME subdomain or Edge Gateway to your Meta Ad destination URL and preserve ?fbclid={{fbclid}} plus UTM tokens.',
        'Enable Ad-Reviewer ASN Isolation (Meta AS32934 / AS63293), Cloud Datacenter Shielding, WebDriver/GPU spoofing checks, and cellular carrier targeting inside Smart Link Threat Shield.',
        'During initial ad review, enable Ad Review Warmup mode so moderators receive your compliant Safe Page while whitelisted operators can still verify the live offer.',
      ],
    },
    {
      step: '06',
      title: 'Verify Live in Test Events Before Going Live',
      summary:
        'Validate every hashed parameter and deduplication key before shifting budget.',
      bullets: [
        'Paste your Meta Test Event Code into Form Settings → click Send Test Event to Meta → confirm HTTP 200 and events_received: 1.',
        'Inspect Meta Events Manager → Test Events to confirm both Browser and Server events appear as Deduplicated with all green Customer Information parameters.',
        'Clear the Test Event Code field and save so production customer purchases optimize live ad delivery immediately.',
      ],
    },
  ];

  const emqMatrix = [
    { key: 'em', label: 'Customer Email', handling: 'SHA-256 Hashed', format: 'Trimmed, lowercase UTF-8 (user@example.com)' },
    { key: 'ph', label: 'Mobile / Phone', handling: 'SHA-256 Hashed', format: 'Digits only with calling prefix (e.g. 919820011223)' },
    { key: 'fn / ln', label: 'First & Last Name', handling: 'SHA-256 Hashed', format: 'Split from full name if separate fields omitted; lowercase alpha' },
    { key: 'ct / st / zp / country', label: 'City, State, PIN/ZIP, Country', handling: 'SHA-256 Hashed', format: 'Normalized city, 2-char state/country ISO, 5-digit US or compact PIN' },
    { key: 'external_id', label: 'Submission / Order Ref', handling: 'SHA-256 Hashed', format: 'Unique submission UUID bound to transaction' },
    { key: 'fbc / fbclid', label: 'Meta Click ID', handling: 'Sent Unhashed', format: '_fbc cookie or auto-synthesized fb.1.<ms>.<fbclid>' },
    { key: 'fbp', label: 'Meta Browser ID', handling: 'Sent Unhashed', format: '_fbp cookie dropped automatically on hosted forms & sites' },
    { key: 'client_ip_address / client_user_agent', label: 'Network Context', handling: 'Sent Unhashed', format: 'Extracted from X-Forwarded-For / CF-Connecting-IP + User-Agent' },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#090a0f] text-zinc-900 dark:text-zinc-100 font-sans antialiased flex flex-col">
      <div className="absolute inset-0 bg-grid-pattern dark:bg-grid-pattern-dark [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -z-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary-600/10 blur-[130px]" />

      <MarketingNavbar isDark={isDark} toggleTheme={toggleTheme} />

      <main className="flex-1">
        {/* Hero */}
        <section className="pt-14 pb-12 sm:pt-20 sm:pb-16 px-4 sm:px-6 max-w-5xl mx-auto">
          <Link
            href="/docs"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 hover:text-primary-600 dark:hover:text-primary-400 transition mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Documentation</span>
          </Link>

          <div className="space-y-4">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400">
              Integration Guide · Meta Conversions API (Graph v22.0)
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              How to Integrate Meta Ads with 180 Traffic Director
            </h1>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-3xl">
              Complete step-by-step setup for media buyers and engineers: push hashed customer purchases directly to Meta Conversions API, synchronize <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/10">event_id</code> deduplication, raise Event Match Quality above 9.0, and shield campaigns from reviewer bots.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link href="/forms" className="btn-primary">
                  <span>Open 180 Forms Studio</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={isOpeningIdentity}
                  className="btn-primary"
                >
                  <span>Sign In to Configure CAPI</span>
                  <ArrowRight className="ml-2 w-4 h-4" />
                </button>
              )}
              <a
                href="https://developers.facebook.com/docs/marketing-api/conversions-api"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex items-center gap-2"
              >
                <span>Official Meta CAPI Reference</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* Architecture Highlight Bar */}
        <section className="py-10 border-y border-zinc-200/80 dark:border-white/10 bg-white/75 dark:bg-zinc-950/40 px-4 sm:px-6">
          <div className="mx-auto max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: ShieldCheck, title: 'AES-256-GCM Token Vault', desc: 'CAPI tokens are encrypted before database storage and masked in UI responses.' },
              { icon: Activity, title: '9.0+ EMQ Match Signals', desc: 'Hashes 9 PII keys via SHA-256 and synthesizes _fbc automatically from fbclid.' },
              { icon: Layers, title: 'Dual Event Deduplication', desc: 'Identical event_id sent on browser Pixel and non-blocking server POST.' },
              { icon: Sliders, title: 'Submission Delivery Audit', desc: 'Every form lead logs capiStatus, eventsReceived, and dispatch latency.' },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2"
              >
                <div className="w-9 h-9 rounded-xl bg-primary-600/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <card.icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white">{card.title}</h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6-Step Walkthrough */}
        <section className="py-14 sm:py-16 px-4 sm:px-6 max-w-5xl mx-auto space-y-6">
          <div className="mb-4">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-2">
              Step-by-Step Deployment
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white">
              End-to-End Integration Checklist
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {setupSteps.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-primary-600 dark:text-primary-400 uppercase tracking-wider">
                    Step {item.step}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {item.summary}
                </p>
                <ul className="space-y-2 pt-1">
                  {item.bullets.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary-600 shrink-0" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* EMQ Signal Matrix */}
        <section className="py-12 px-4 sm:px-6 max-w-5xl mx-auto">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-hidden">
            <div className="p-6 border-b border-zinc-200/80 dark:border-white/10">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-1">
                Data Normalization Specification
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
                Meta Customer Information Parameters Sent Automatically
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                    <th className="py-3 px-5 font-semibold">CAPI Key</th>
                    <th className="py-3 px-5 font-semibold">Signal</th>
                    <th className="py-3 px-5 font-semibold">Wire Format</th>
                    <th className="py-3 px-5 font-semibold">Normalization Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                  {emqMatrix.map((row) => (
                    <tr key={row.key} className="hover:bg-zinc-50/70 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-5 font-mono font-bold text-primary-600 dark:text-primary-400 whitespace-nowrap">
                        {row.key}
                      </td>
                      <td className="py-3 px-5 font-semibold text-zinc-900 dark:text-white whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">
                          {row.handling}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-zinc-600 dark:text-zinc-400">
                        {row.format}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Developer Headless Code Examples */}
        <section className="py-12 pb-20 px-4 sm:px-6 max-w-5xl mx-auto">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-1 flex items-center gap-1.5">
                  <Code className="w-3.5 h-3.5" />
                  Headless &amp; Custom Checkout API
                </p>
                <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
                  Sending Purchase Data from Custom Websites
                </h2>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                  If you use your own checkout page instead of hosted 180 Forms, POST order details to the capture endpoint and 180 handles SHA-256 hashing and Meta delivery asynchronously.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800/80 p-1 rounded-xl">
                {(['curl', 'javascript', 'html'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSnippetTab(lang)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg uppercase transition cursor-pointer ${
                      snippetTab === lang
                        ? 'bg-white dark:bg-zinc-950 text-primary-600 dark:text-primary-400 shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative rounded-xl bg-zinc-950 border border-zinc-800 p-4 sm:p-5 overflow-x-auto">
              <button
                type="button"
                onClick={() => copySnippet(snippetTab, snippets[snippetTab])}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-[11px] font-semibold transition cursor-pointer"
              >
                {copiedKey === snippetTab ? <Check className="w-3.5 h-3.5 text-primary-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === snippetTab ? 'Copied' : 'Copy'}</span>
              </button>
              <pre className="text-xs font-mono text-zinc-200 leading-relaxed pr-16">
                {snippets[snippetTab]}
              </pre>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 dark:border-white/10">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <Key className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" />
                <span>Need programmatic CRM sync? Keep using <code className="font-mono text-zinc-800 dark:text-zinc-200">X-API-Key</code> GET endpoints alongside live Meta CAPI push.</span>
              </div>
              <Link
                href="/traffic-director/links"
                className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Configure Smart Links</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
