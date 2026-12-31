'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code,
  ExternalLink,
  Key,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DocsTopicId } from '@/lib/docs-catalog';
import { BLOG_POSTS } from '@/lib/blog-catalog';
import { DocsDiagram } from './DocsDiagrams2D';
import { DocsCodeBlock } from './DocsCodeBlock';

function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'success';
  title: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-primary-500/25 bg-primary-50/60 dark:bg-primary-950/20 text-zinc-800 dark:text-zinc-200',
    warning: 'border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200',
    success: 'border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200',
  }[tone];

  return (
    <div className={`my-5 rounded-xl border p-4 text-xs sm:text-sm leading-relaxed space-y-1 ${styles}`}>
      <div className="font-bold flex items-center gap-1.5">
        {tone === 'warning' ? (
          <AlertTriangle className="w-4 h-4 shrink-0" />
        ) : tone === 'success' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        ) : (
          <Sparkles className="w-4 h-4 shrink-0" />
        )}
        <span>{title}</span>
      </div>
      <div className="text-xs leading-relaxed opacity-95">{children}</div>
    </div>
  );
}

function OverviewTopic() {
  return (
    <div className="space-y-8">
      <section id="architecture-map" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Ecosystem Map
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          180 Traffic Director unifies sub-5ms traffic cloaking, bot/IPv4 Threat Shielding, target-gated Pixel &amp; Meta CAPI attribution, 180 Forms lead capture, and Creative Cloaking + Metadata Sanitization inside one workspace.
        </p>
        <DocsDiagram id="ecosystem" />
      </section>

      <section id="quick-start" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          5-Minute Quick Start
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            ['1. Pick Your Deployment Mode', 'Choose how traffic enters when creating your project: Redirect Link, Plugin (.zip), PHP index.php, HTML Script Tag, or Pixel-Only.'],
            ['2. Attach a Starter Ad Rule', 'Activate a 1-click preset (TikTok Mobile, Meta/IG, Google Ads, or All Human Buyers) or add granular Geo/OS/Click-ID rules.'],
            ['3. Configure Threat Shield & Pixels', 'Whitelist test IPv4s inside the project Threat Shield and turn on Auto-Inject Pixel + Meta CAPI inside Pixel Manager.'],
            ['4. Connect Ads, Forms & Creatives', 'Sanitize ad assets in Creative Cloaking, connect 180 Forms for verified Lead/Purchase CAPI, and monitor live clicks in Analytics.'],
          ].map(([title, desc]) => (
            <li key={title} className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 space-y-1.5">
              <div className="text-sm font-bold text-zinc-950 dark:text-white">{title}</div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{desc}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="core-modules" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Core Documentation Chapters
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            { href: '/docs/deployment-modes', title: '5 Deployment Modes', desc: 'Pick the exact integration architecture for your stack.' },
            { href: '/docs/wordpress-and-php', title: 'WordPress & PHP Gateway', desc: 'Plugin .zip v1.4, index.php, offer.html & Cloudflare Cache Bypass.' },
            { href: '/docs/meta-ads', title: 'Meta Ads, Pixel & CAPI', desc: 'Target-only Auto-Pixel, SHA-256 PII, event_id deduplication & 180Pay.' },
            { href: '/docs/180-forms', title: '180 Forms & Webhooks', desc: 'Hosted lead capture, CAPI Lead push & signed Purchase verification.' },
            { href: '/docs/creative-cloaking', title: 'Creative Cloaking & Metadata Remover', desc: 'EXIF/C2PA scrubbing, dHash refresh & remote BitMorph frames.' },
            { href: '/docs/playbooks', title: 'Attribution & Compliance Playbooks', desc: 'Bot defense, UTM macros & wellness compliance guides.' },
          ].map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 hover:border-primary-500/50 transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-bold text-zinc-950 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400">
                  {card.title}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{card.desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-primary-600 shrink-0" />
            </Link>
          ))}
        </div>
      </section>

      <section id="security-model" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Security, Tenant Isolation &amp; Encryption
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          All Smart Links, routing rules, per-project Threat Shield lists, Pixel CAPI tokens, 180 Forms submissions, and Creative Cloaking frames are strictly isolated per authenticated <code className="font-mono text-xs px-1 py-0.5 rounded bg-zinc-200/70 dark:bg-white/10">userId</code>. Meta CAPI access tokens and payment signing secrets are encrypted at rest using AES-256-GCM and masked in API responses.
        </p>
      </section>
    </div>
  );
}

function DeploymentModesTopic() {
  const matrix = [
    ['Cloaked Redirect Link', 'Edge 302 / 200 Proxy', 'Zero code on offer site', 'S2S Postback (/r/postback/:slug) or Proxy Auto-Pixel'],
    ['Plugin (.zip)', 'WP template_redirect (-9999)', '1-click .zip upload', 'Auto-Injected via wp_head on Target only'],
    ['PHP / cPanel Gateway', 'public_html/index.php', 'Single PHP drop-in', 'Auto-Injected into offer.html / inde.php / Proxy'],
    ['HTML / Script Injection', '<head> preload curtain', 'No server access needed', 'Dynamic Target-only load after /evaluate'],
    ['Analytics & Pixel Only', 'Direct async <script>', 'No cloaking blocks', 'Full Browser Pixel + Server CAPI + EMQ'],
  ];

  return (
    <div className="space-y-8">
      <section id="modes-visual" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          5 Modes Visual Map
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Choosing one deployment mode at project creation keeps your workspace uncluttered—showing only the deploy artifact, rule target types (such as local folder files for PHP), and Pixel options that apply to your setup.
        </p>
        <DocsDiagram id="modes" />
      </section>

      <section id="mode-breakdown" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          When to Use Each Mode
        </h2>
        <div className="space-y-3">
          {[
            ['Cloaked Redirect Link', 'Use when sending paid clicks directly to an external URL or affiliate checkout via /r/<slug> or a bound Custom Domain (CNAME). Supports 302 redirect and in-place HTTP 200 reverse proxy.'],
            ['Plugin (.zip)', 'Use when your domain runs WordPress, WooCommerce, Elementor, Divi, WP.com Business, or ClassicPress. Keeps your live pages as the Safe Page for bots without renaming any core files.'],
            ['PHP / cPanel Gateway (index.php)', 'Use on shared hosting, cPanel, Apache, Nginx, or LiteSpeed when serving static HTML/PHP landers (safe.html + offer.html or renamed inde.php).'],
            ['HTML / Script Injection', 'Use on hosted builders like Shopify, Webflow, Wix, ClickFunnels, or GoHighLevel—or switch to the Next.js/Node snippets inside Connect & Deploy.'],
            ['Analytics & Pixel / CAPI Only', 'Use when you do not want Safe/Target cloaking at all and purely want bot-filtered analytics, Meta CAPI deduplication, and 180 Attribution.'],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-4 space-y-1">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{title}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="comparison-table" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Feature &amp; Pixel Matrix
        </h2>
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] text-zinc-500 uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">Mode</th>
                <th className="py-3 px-4 font-semibold">Execution Layer</th>
                <th className="py-3 px-4 font-semibold">Setup Effort</th>
                <th className="py-3 px-4 font-semibold">Pixel &amp; CAPI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
              {matrix.map(([m, e, s, p]) => (
                <tr key={m}>
                  <td className="py-3 px-4 font-bold text-zinc-950 dark:text-white whitespace-nowrap">{m}</td>
                  <td className="py-3 px-4 font-mono text-primary-600 dark:text-primary-400 whitespace-nowrap">{e}</td>
                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300">{s}</td>
                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{p}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function CloakingRulesTopic() {
  return (
    <div className="space-y-8">
      <section id="decision-flow" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Decision Pipeline
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Every click passes through Threat Shield first, then evaluates your active Routing Rules in top-to-bottom priority order. Analytics logging runs asynchronously so redirects never stall waiting on PostgreSQL.
        </p>
        <DocsDiagram id="cloaking_flow" />
      </section>

      <section id="threat-shield" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Per-Project Threat Shield &amp; IPv4 Enforcement
        </h2>
        <ul className="space-y-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed list-disc pl-5">
          <li><strong>Project-Scoped Isolation:</strong> Whitelisted and blacklisted IPs live inside each Smart Link&apos;s Threat Shield tab so client campaigns never leak lists into each other.</li>
          <li><strong>Clean IPv4 Whitelisting:</strong> Fetching your current IP resolves clean IPv4 (stripping <code className="font-mono">::ffff:</code> prefixes and avoiding IPv6 mismatch surprises). Keep in mind cellular/CGNAT connections (such as mobile Jio) rotate IPv4s every few minutes—whitelist fixed office/broadband IPv4s or use a query test token when testing from mobile.</li>
          <li><strong>Datacenter &amp; Bot Screening:</strong> Screens known cloud ASNs (AWS, GCP, Azure, Hetzner, DigitalOcean), Tor exits, headless WebDrivers, and ad-review crawler ranges automatically.</li>
        </ul>
      </section>

      <section id="priority-matrix" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Priority Rules &amp; A/B Split Weights
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          A newly created Smart Link sends 100% of clicks to the Safe Page until at least one active Rule matches. Use the 1-Click Starter Rule in Create Link (or add custom rules by Country, OS/Device, Click IDs like <code className="font-mono text-xs">fbclid</code>/<code className="font-mono text-xs">ttclid</code>/<code className="font-mono text-xs">gclid</code>, Referrer, or Time Window). Assign split weights to rules sharing a Split Group to A/B test two offer destinations cleanly.
        </p>
      </section>

      <section id="proxy-vs-redirect" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          HTTP 200 Reverse Proxy vs. 302 Redirect
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          A 302 Redirect forwards the browser address bar to another URL. An HTTP 200 Reverse Proxy fetches and streams your destination HTML directly under your bound domain (<code className="font-mono text-xs">go.yourdomain.com</code>) while preserving first-party cookies and click IDs.
        </p>
        <Callout tone="info" title="Free Cloudflare Proxy Recommendation">
          Bind Custom Domains via Cloudflare CNAME (Orange Cloud) pointing to our backend target—never attach custom cloaking domains to Cloudflare Pages Workers—so ad traffic enjoys unlimited SSL routing with zero Worker quota errors (Error 1027).
        </Callout>
      </section>
    </div>
  );
}

function WordPressPhpTopic() {
  return (
    <div className="space-y-8">
      <section id="stealth-loop" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Stealth HTTP 200 Loop
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Server-side PHP and WordPress plugins make the routing decision on your origin server before a single HTML byte leaves—meaning ad bots inspecting source code see zero cloaking scripts or external redirects.
        </p>
        <DocsDiagram id="wp_php_stealth" />
      </section>

      <section id="wordpress-setup" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          180 Plugin (.zip v1.4) &amp; Platform Compatibility
        </h2>
        <ol className="space-y-2.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 list-decimal pl-5">
          <li>Create your project in <strong>Plugin</strong> mode and add at least 1 active Rule.</li>
          <li>Open <strong>Connect &amp; Deploy</strong> and click <strong>Download Plugin .zip</strong> (<code className="font-mono text-xs">180-td-&lt;slug&gt;-wp-plugin.zip</code>).</li>
          <li>In your site Admin → <strong>Plugins → Add New → Upload Plugin</strong>, upload and click <strong>Activate</strong>. Do <em>not</em> rename core <code className="font-mono text-xs">index.php</code>.</li>
          <li>The plugin hooks <code className="font-mono text-xs">template_redirect (-9999)</code>, sends <code className="font-mono text-xs">DONOTCACHEPAGE</code> + anti-CDN headers, lets bots render your normal pages cleanly, and injects <code className="font-mono text-xs">/pixel/&lt;slug&gt;.js</code> in <code className="font-mono text-xs">wp_head</code> exclusively for verified Target buyers.</li>
        </ol>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs pt-1">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-1.5">
            <div className="font-bold text-emerald-700 dark:text-emerald-300">Where the .zip Plugin Works Directly</div>
            <ul className="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300">
              <li>WordPress 5.x / 6.x (self-hosted cPanel, Hostinger, VPS, WP Engine, Kinsta)</li>
              <li>WooCommerce stores &amp; FunnelKit / CartFlows checkouts</li>
              <li>Elementor, Divi, Bricks, WPBakery, Brizy &amp; GeneratePress sites</li>
              <li>WordPress.com Business / Commerce plans &amp; Multisite</li>
              <li>ClassicPress (WordPress hook-compatible PHP fork)</li>
            </ul>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-1.5">
            <div className="font-bold text-amber-700 dark:text-amber-300">Non-WP Plugin Platforms (Use Built-In Alternative)</div>
            <ul className="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300">
              <li><strong>Shopify, Wix, Webflow, Squarespace, Ghost:</strong> Different app engines (WP .zip will fail upload) → use <strong>HTML / Script Injection</strong>.</li>
              <li><strong>cPanel HTML, Laravel, Custom PHP, OpenCart, Magento, Joomla:</strong> → use <strong>PHP / cPanel Gateway (index.php)</strong>.</li>
              <li><strong>Next.js / Vercel / Express:</strong> → use <strong>Edge / Node Middleware</strong>.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="php-cpanel-setup" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          PHP / cPanel Gateway (index.php)
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          If hosting static HTML or custom PHP on cPanel/Hostinger/Apache/Nginx, download <code className="font-mono text-xs">index.php</code> from <strong>Connect &amp; Deploy</strong> into <code className="font-mono text-xs">public_html/</code>:
        </p>
        <ul className="space-y-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 list-disc pl-5">
          <li><strong>External Offer URL:</strong> Keep your Safe Page as <code className="font-mono text-xs">safe.html</code> (or use Live URL / Hosted Safe HTML) and let <code className="font-mono text-xs">index.php</code> route humans to your Target URL.</li>
          <li><strong>Same-Domain Target Offer:</strong> Rename your original offer file <code className="font-mono text-xs">index.php → inde.php</code> (or <code className="font-mono text-xs">index.html → offer.html</code>), place our cloaking <code className="font-mono text-xs">index.php</code> alongside it, and set Rule Target Source = <strong>Local Folder File</strong> (<code className="font-mono text-xs">offer.html</code> / <code className="font-mono text-xs">inde.php</code>).</li>
        </ul>
        <DocsCodeBlock label=".htaccess (Ensure PHP executes first)" code="DirectoryIndex index.php index.html" />
      </section>

      <section id="cloudflare-cache" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          One-Time Cloudflare / CDN Cache Bypass
        </h2>
        <Callout tone="warning" title="Important When Client Domain Uses Cloudflare">
          Our Plugin and <code className="font-mono">index.php</code> emit <code className="font-mono">Cloudflare-CDN-Cache-Control: no-store</code>, <code className="font-mono">CDN-Cache-Control: no-store</code>, and <code className="font-mono">Vary: User-Agent, CF-Connecting-IP</code>. However, if a client previously enabled &quot;Cache Everything&quot; in Cloudflare, Cloudflare may serve stale cached Safe HTML without calling PHP at all.
        </Callout>
        <ol className="space-y-1.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 list-decimal pl-5">
          <li>Open Cloudflare Dashboard for the domain → <strong>Caching → Cache Rules</strong>.</li>
          <li>Create a rule matching the cloaked hostname (e.g. <code className="font-mono text-xs">op.yourdomain.com</code>) → Set Cache Eligibility = <strong>Bypass cache</strong>.</li>
          <li>Go to <strong>Caching → Configuration → Purge Everything</strong> once to evict stale cached HTML.</li>
        </ol>
      </section>

      <section id="troubleshooting-wp-php" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Common Troubleshooting
        </h2>
        <div className="space-y-3 text-xs sm:text-sm">
          <div className="p-4 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]">
            <div className="font-bold text-zinc-950 dark:text-white">Scanner says &quot;Tag Not Found&quot; on WordPress / PHP</div>
            <p className="text-zinc-600 dark:text-zinc-400 mt-1">Normal behavior! Server-side PHP hooks emit zero <code className="font-mono">&lt;script&gt;</code> tags to scanners so Safe Pages remain 100% stealthy. Verify using a real click parameter like <code className="font-mono">?ttclid=test</code> or check Traffic Analytics logs.</p>
          </div>
          <div className="p-4 rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117]">
            <div className="font-bold text-zinc-950 dark:text-white">Static index.html overrides index.php</div>
            <p className="text-zinc-600 dark:text-zinc-400 mt-1">Apache/LiteSpeed serves <code className="font-mono">index.html</code> first by default if left in the same directory. Rename it to <code className="font-mono">safe.html</code> or <code className="font-mono">offer.html</code> and add <code className="font-mono">DirectoryIndex index.php</code>.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function ScriptEdgeTopic() {
  return (
    <div className="space-y-8">
      <section id="html-builders" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Shopify, Webflow, Wix &amp; Static HTML
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          On hosted SaaS builders where server files cannot be edited, choose <strong>HTML / Script Injection</strong> when creating your link. Paste the generated synchronous tag at the very top of <code className="font-mono text-xs">&lt;head&gt;</code> (in Shopify <code className="font-mono text-xs">layout/theme.liquid</code> or Webflow Custom Head Code). It locks display behind a zero-flash curtain until <code className="font-mono text-xs">/evaluate/:slug</code> resolves, and dynamically injects <code className="font-mono text-xs">/pixel/:slug.js</code> only on Target verdicts.
        </p>
        <DocsCodeBlock
          label="Shopify / Webflow / Static HTML (<head> without async/defer)"
          code='<script src="https://api.180trafficdirector.pro/tag/YOUR_SLUG.js"></script>'
        />
      </section>

      <section id="nextjs-vercel" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Vercel &amp; Next.js Edge Middleware
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          For dynamic Next.js deployments on Vercel, open <strong>Connect &amp; Deploy → Developer Options → Vercel / Next.js Edge</strong> and copy the middleware snippet into <code className="font-mono text-xs">middleware.ts</code>. Exclude static assets so image and bundle requests never burn evaluations:
        </p>
        <DocsCodeBlock
          label="middleware.ts matcher"
          code={`export const config = {\n  matcher: ['/((?!assets|_next|favicon.ico|.*\\\\..*).*)'],\n};`}
        />
      </section>

      <section id="node-express" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Node.js &amp; Express Middleware
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Enable <code className="font-mono text-xs">app.set(&apos;trust proxy&apos;, 1)</code> behind Cloudflare/Render load balancers and mount the generated middleware <strong>above</strong> <code className="font-mono text-xs">express.static(...)</code> and your SSR routes.
        </p>
      </section>
    </div>
  );
}

function MetaAdsTopic() {
  const [snippetTab, setSnippetTab] = useState<'curl' | 'javascript' | 'html'>('curl');

  const snippets: Record<'curl' | 'javascript' | 'html', string> = {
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
  window.fbq('track', json.data.pixelEventName || 'Lead', {
    currency: 'INR',
    value: 2499,
    order_id: 'ORD-42001',
  }, { eventID: json.data.eventId || eventId });
}`,
    html: `<!-- Pre-payment lead form connected to 180 Server CAPI -->
<form action="https://api.180trafficdirector.pro/api/public/capture/YOUR_FORM_ID" method="POST">
  <input type="text" name="_gotcha" style="display:none !important" tabindex="-1" autocomplete="off" />
  <input type="hidden" name="_next" value="https://yourdomain.com/checkout" />
  <input type="text" name="first_name" placeholder="First Name" required />
  <input type="text" name="last_name" placeholder="Last Name" required />
  <input type="email" name="email" placeholder="Email Address" required />
  <input type="tel" name="phone" placeholder="Mobile Number" required />
  <input type="text" name="city" placeholder="City" />
  <input type="text" name="postal_code" placeholder="PIN / ZIP Code" />
  <input type="number" name="amount" value="2499" />
  <input type="hidden" name="currency" value="INR" />
  <button type="submit">Continue to checkout</button>
</form>`,
  };

  const setupSteps = [
    {
      step: '01',
      title: 'Generate Pixel ID & CAPI Token in Meta Events Manager',
      summary: 'Our servers actively POST hashed purchase and lead events to Meta Graph API v22.0 in real time.',
      bullets: [
        'Open Meta Events Manager → Data Sources → select your Dataset and copy the numeric Pixel ID.',
        'Open Settings → Conversions API → click Generate access token under Direct Integration.',
        'Copy your TEST... code from Test Events to validate before going live.',
      ],
    },
    {
      step: '02',
      title: 'Enable Server Push in 180 Forms or Smart Links',
      summary: 'Access tokens are encrypted with AES-256-GCM at rest and masked on every dashboard read.',
      bullets: [
        'In 180 Forms: Form Studio → Settings & Integrations → Meta Conversions API (Server Push). Reserve Purchase for verified payment webhooks.',
        'In Smart Links: Pixel Manager → configure primary Dataset + Token, plus optional secondary Datasets with independent event rules.',
      ],
    },
    {
      step: '03',
      title: 'Capture Customer & Attribution Signals',
      summary: 'Automatically normalizes PII and synthesizes _fbc click IDs.',
      bullets: [
        'SHA-256 Hashed automatically: em, ph, fn, ln, ct, st, zp, country, external_id, ge, db.',
        'Passed unhashed per Meta spec: subscription_id, client_ip_address, client_user_agent, _fbp, _fbc.',
        'Automatic _fbc Synthesis: when _fbc cookies are blocked, our backend synthesizes fb.1.<ms>.<fbclid>.',
      ],
    },
    {
      step: '04',
      title: 'Synchronize Browser Pixel + Server CAPI Deduplication',
      summary: 'Every event shares one identical event_id across browser fbq() and backend CAPI POST.',
      bullets: [
        'Meta deduplicates matching browser/server events per dataset within 48 hours when event_name and event_id match.',
        'Redirect Flush Protection: hosted forms pause 150ms for analytics beacons before navigating.',
      ],
    },
  ];

  const emqMatrix = [
    { key: 'em', label: 'Customer Email', handling: 'SHA-256 Hashed', format: 'Trimmed, lowercase UTF-8 (user@example.com)' },
    { key: 'ph', label: 'Mobile / Phone', handling: 'SHA-256 Hashed', format: 'Digits only with calling prefix (e.g. 919820011223)' },
    { key: 'fn / ln', label: 'First & Last Name', handling: 'SHA-256 Hashed', format: 'Split from full name if omitted; lowercase alpha' },
    { key: 'ct / st / zp / country', label: 'Location', handling: 'SHA-256 Hashed', format: 'Normalized city, state code, ZIP/PIN, ISO alpha-2 country' },
    { key: 'ge / db', label: 'Gender & DOB', handling: 'SHA-256 Hashed', format: 'Gender f/m; date of birth YYYYMMDD' },
    { key: 'subscription_id / external_id', label: 'Account / Order Ref', handling: 'Unhashed / SHA-256', format: 'external_id hashed; subscription_id unhashed per Meta spec' },
    { key: 'fbc / fbp', label: 'Meta Browser & Click IDs', handling: 'Sent Unhashed', format: '_fbp cookie + _fbc cookie or synthesized fb.1.<ms>.<fbclid>' },
    { key: 'client_ip_address / ua', label: 'Network Context', handling: 'Sent Unhashed', format: 'Extracted from CF-Connecting-IP / X-Forwarded-For + User-Agent' },
  ];

  return (
    <div className="space-y-8">
      <section id="capi-visual" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Deduplication Pipeline (EMQ 9.0+)
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Combine Target-only browser Pixels with non-blocking Server-Side Conversions API (Graph v22.0) sharing a single <code className="font-mono text-xs">event_id</code> so Meta merges both signals cleanly with zero double counting.
        </p>
        <DocsDiagram id="meta_capi_dedup" />
      </section>

      <section id="setup-steps" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          End-to-End Setup Checklist
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {setupSteps.map((item) => (
            <div key={item.step} className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-5 space-y-2.5">
              <span className="font-mono text-[11px] font-bold text-primary-600 dark:text-primary-400 uppercase">Step {item.step}</span>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">{item.title}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">{item.summary}</p>
              <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300 list-disc pl-4">
                {item.bullets.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="universal-tag" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Universal Async Tag &amp; Auto-Inject on Target
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          When <strong>Auto-Inject on Target</strong> is enabled inside Pixel Manager (default ON), our Plugin, <code className="font-mono text-xs">index.php</code> Gateway, HTTP 200 Proxy, and Script Tag automatically inject <code className="font-mono text-xs">/pixel/&lt;slug&gt;.js</code> when serving your Target HTML directly—so bots on Safe Pages never see your Pixel ID. If your Rule redirects buyers (<code className="font-mono text-xs">302</code>) to a separate Target Website or Thank-You page, paste the 1-line Async Pixel Script below into <code className="font-mono text-xs">&lt;head&gt;</code> of your Target Website &amp; Thank-You page (never on your Safe Page). All click IDs (<code className="font-mono text-xs">fbclid</code>, <code className="font-mono text-xs">ttclid</code>, <code className="font-mono text-xs">gclid</code>) and UTMs carry forward across redirects, and cloaked project clicks are never double-counted in Analytics.
        </p>
        <DocsCodeBlock label="Universal Async Pixel Tag" code='<script src="https://api.180trafficdirector.pro/pixel/YOUR_SLUG.js" async></script>' />
      </section>

      <section id="signed-webhooks" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Signed Payment &amp; 180Pay Purchase Webhooks
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Never trust thank-you page refreshes alone for revenue reporting. Confirm payment server-side using HMAC-SHA256 (<code className="font-mono text-xs">X-TD-Payment-Timestamp</code> + <code className="font-mono text-xs">X-TD-Payment-Signature</code> rejecting timestamps older than 5 minutes, or <code className="font-mono text-xs">X-180-Signature</code> on <code className="font-mono text-xs">/api/v1/traffic-director/pixel/180pay/webhook</code>).
        </p>
        <DocsCodeBlock
          label="Canonical Signed Payment Payload (payment.succeeded / payment.captured)"
          code={`{
  "event": "payment.succeeded",
  "data": {
    "id": "provider-event-id",
    "provider": "your-gateway",
    "amount": 49.99,
    "currency": "USD",
    "customer": { "email": "buyer@example.com", "phone": "+15551234567" },
    "metadata": {
      "trafficDirectorSlug": "your-smart-link",
      "trafficDirectorSubmissionId": "submission-id-from-form-response",
      "orderId": "verified-provider-order-id",
      "eventSourceUrl": "https://shop.example/thank-you"
    }
  }
}`}
        />
      </section>

      <section id="dataset-quality" className="scroll-mt-24 space-y-2">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Meta Dataset Quality API Health Metrics
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Inspect real per-event Event Match Quality, Event Coverage, and event-ID deduplication directly inside the Pixel Manager tab (backed by Meta Dataset Quality API <code className="font-mono text-xs">v27.0</code>, using server-side <code className="font-mono text-xs">META_APP_ID</code> / <code className="font-mono text-xs">META_APP_SECRET</code>).
        </p>
        <a
          href="https://developers.facebook.com/documentation/ads-commerce/conversions-api/dataset-quality-api"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
        >
          <span>Official Meta Dataset Quality Docs</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </section>

      <section id="emq-matrix" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          EMQ Customer Signal Normalization Matrix
        </h2>
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] text-zinc-500 uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">CAPI Key</th>
                <th className="py-3 px-4 font-semibold">Signal</th>
                <th className="py-3 px-4 font-semibold">Wire Format</th>
                <th className="py-3 px-4 font-semibold">Normalization Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
              {emqMatrix.map((row) => (
                <tr key={row.key}>
                  <td className="py-3 px-4 font-mono font-bold text-primary-600 dark:text-primary-400 whitespace-nowrap">{row.key}</td>
                  <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-white whitespace-nowrap">{row.label}</td>
                  <td className="py-3 px-4 font-mono text-[11px]">{row.handling}</td>
                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{row.format}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="headless-snippets" className="scroll-mt-24 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white flex items-center gap-2">
            <Code className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            <span>Custom Checkout Capture API</span>
          </h2>
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
            {(['curl', 'javascript', 'html'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setSnippetTab(lang)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg uppercase cursor-pointer ${
                  snippetTab === lang
                    ? 'bg-white dark:bg-zinc-950 text-primary-600 dark:text-primary-400 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>
        <DocsCodeBlock label={`Headless Capture (${snippetTab})`} code={snippets[snippetTab]} />
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <Key className="w-4 h-4 text-primary-600 shrink-0" />
          <span>Also test your setup live in our free <Link href="/capi-checker" className="text-primary-600 hover:underline font-semibold">CAPI Readiness Checker</Link>.</span>
        </div>
      </section>
    </div>
  );
}

function S2SPostbacksTopic() {
  return (
    <div className="space-y-8">
      <section id="s2s-diagram" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D S2S Conversion Postback Flow
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          When running Cloaked Redirect Links to external affiliate offers or 3rd-party checkouts where browser pixels cannot run, fire S2S postbacks directly back to 180 Traffic Director to credit conversions and trigger Meta CAPI Purchase events.
        </p>
        <DocsDiagram id="s2s_postback" />
      </section>

      <section id="postback-endpoint" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Postback URL Endpoint
        </h2>
        <DocsCodeBlock
          label="GET / POST S2S Conversion Webhook"
          code="https://api.180trafficdirector.pro/r/postback/<slug>?click_id={click_id}&event=Purchase&value=49.99&currency=USD"
        />
      </section>

      <section id="ad-network-macros" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Meta, Google Ads &amp; TikTok Dynamic Macros
        </h2>
        <DocsCodeBlock
          label="Recommended Ad URL Tracking Templates"
          code={`# Meta Ads\nutm_source=meta&utm_medium=paid-social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}\n\n# Google Ads\nutm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword}\n\n# TikTok Ads\nutm_source=tiktok&utm_medium=paid-social&utm_campaign=__CAMPAIGN_NAME__&utm_content=__CID__`}
        />
        <p className="text-xs text-zinc-500">
          Need to assemble or inspect macro-safe strings? Try our free <Link href="/utm-builder" className="text-primary-600 font-semibold hover:underline">UTM Builder</Link>.
        </p>
      </section>
    </div>
  );
}

function FormsGuideTopic() {
  return (
    <div className="space-y-8">
      <section id="forms-diagram" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Lead Capture &amp; Verified Purchase Pipeline
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          180 Forms combines zero-code hosted lead forms (<code className="font-mono text-xs">/f/:slug</code>), custom HTML embeds, <code className="font-mono text-xs">_gotcha</code> spam shielding, instant Lead CAPI syncing, and signed gateway Purchase verification.
        </p>
        <DocsDiagram id="forms_pipeline" />
      </section>

      <section id="form-studio" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Creating, Hosting &amp; Embedding 180 Forms
        </h2>
        <ul className="space-y-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 list-disc pl-5">
          <li>Create a form inside <strong>180 Forms</strong>, configure fields (Name, Email, Phone, City, Postal Code, Amount), and bind a Smart Link or hosted domain.</li>
          <li>Share the hosted <code className="font-mono text-xs">/f/&lt;slug&gt;</code> URL directly in ads, embed via iframe, or point your own HTML <code className="font-mono text-xs">&lt;form action=&quot;.../api/public/capture/YOUR_FORM_ID&quot;&gt;</code> straight at our capture API.</li>
          <li>Include <code className="font-mono text-xs">&lt;input name=&quot;_gotcha&quot; style=&quot;display:none&quot; /&gt;</code> in custom HTML embeds to drop automated form spam before writing database records or firing Meta CAPI.</li>
        </ul>
      </section>

      <section id="lead-to-purchase" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Lead Submission vs. Signed Purchase Confirmation
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Configure form submissions to fire <code className="font-mono text-xs">Lead</code> or <code className="font-mono text-xs">CompleteRegistration</code> immediately, then trigger <code className="font-mono text-xs">Purchase</code> via your backend HMAC-signed payment callback using the returned <code className="font-mono text-xs">submissionId</code> so every rupee/dollar recorded in Ads Manager matches real settled orders.
        </p>
      </section>
    </div>
  );
}

function CreativeCloakingTopic() {
  return (
    <div className="space-y-8">
      <section id="creative-diagram" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          2D Sanitizer &amp; Remote Cloaked Frame Pipeline
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Inside <strong>Creative Cloaking</strong> (<code className="font-mono text-xs">/image-manipulation</code>), both the <strong>Metadata Remover &amp; Variant Studio</strong> and <strong>Live Cloaked Image Frames</strong> live together in one workflow.
        </p>
        <DocsDiagram id="creative_cloaking" />
      </section>

      <section id="metadata-sanitizer" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Auto Presets vs. Manual Creative Variant Studio
        </h2>
        <ul className="space-y-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 list-disc pl-5">
          <li><strong>Images Sanitize Locally in Browser:</strong> Zero server uploads—strips EXIF camera logs, GPS tags, Adobe XMP DocumentID edit trees, PNG text prompts, and C2PA manifests cleanly.</li>
          <li><strong>Videos Clean via FFmpeg 9.1 Bitexact MP4:</strong> Removes MP4/MOV/WebM container metadata, normalizes audio/tempo, adds subtle organic film grain, and re-encodes streams.</li>
          <li><strong>Cryptographic &amp; Perceptual Audit:</strong> Inspect exact removed metadata blocks alongside before/after SHA-256 digests and 64-bit dHash visual difference scores, or export multi-variant ZIP archives in one click.</li>
        </ul>
      </section>

      <section id="cloaked-frames" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Live Cloaked Frames &amp; Scoped Token Delivery
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Click <strong>Save as Cloaked Frame</strong> directly on any sanitized image output to publish it into Remote Frame Studio with scoped tokens, geo-fenced delivery, live hot-swap versions, and SVG/PNG/WebP/JPEG exports.
        </p>
      </section>
    </div>
  );
}

function PlaybooksTopic() {
  return (
    <div className="space-y-8">
      <section id="playbook-index" className="scroll-mt-24 space-y-3">
        <h2 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
          Attribution, Compliance &amp; Engineering Playbooks
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          All technical playbooks formerly hosted under Blog are consolidated below inside Docs for unified reading alongside setup guides.
        </p>
      </section>

      <section id="playbook-deep-dives" className="scroll-mt-24 space-y-5">
        {BLOG_POSTS.map((post) => (
          <article key={post.slug} className="rounded-2xl border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#101117] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                {post.category}
              </span>
              <span className="text-zinc-400">{post.readTime} · {post.publishedDate}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">{post.h1}</h3>
            <p className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/10 p-3.5 leading-relaxed">
              {post.directAnswer}
            </p>
            <div className="space-y-3">
              {post.sections.map((sec) => (
                <div key={sec.heading} className="space-y-1.5">
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{sec.heading}</h4>
                  {sec.paragraphs?.map((p, idx) => (
                    <p key={idx} className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{p}</p>
                  ))}
                  {sec.bullets && (
                    <ul className="list-disc pl-4 space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {sec.bullets.map((b, idx) => <li key={idx}>{b}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-zinc-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {post.internalLinks.map((lnk) => (
                  <Link key={lnk.href} href={lnk.href} className="text-primary-600 dark:text-primary-400 hover:underline font-medium">
                    {lnk.label}
                  </Link>
                ))}
              </div>
              <Link href={post.cta.href} className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline">
                <span>{post.cta.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

export function DocsTopicContent({ topicId }: { topicId: DocsTopicId }) {
  switch (topicId) {
    case 'overview':
      return <OverviewTopic />;
    case 'deployment-modes':
      return <DeploymentModesTopic />;
    case 'cloaking-rules':
      return <CloakingRulesTopic />;
    case 'wordpress-and-php':
      return <WordPressPhpTopic />;
    case 'script-and-edge':
      return <ScriptEdgeTopic />;
    case 'meta-ads':
      return <MetaAdsTopic />;
    case 's2s-postbacks':
      return <S2SPostbacksTopic />;
    case '180-forms':
      return <FormsGuideTopic />;
    case 'creative-cloaking':
      return <CreativeCloakingTopic />;
    case 'playbooks':
      return <PlaybooksTopic />;
    default:
      return <OverviewTopic />;
  }
}
