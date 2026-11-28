# 180 Traffic Director - Corporate Design System (Keitaro Enterprise Benchmark)

**Status:** Enforced & Mandatory  
**Applies to:** All frontend applications (`apps/*`) and shared component libraries (`packages/ui`).

---

## 1. Aesthetic Identity & Design Tenets

The visual language of **180 Traffic Director** is modeled after elite, institutional performance ad-tech software (inspired by the benchmark standard **Keitaro.io**). The tone is **serious, authoritative, high-performance, and mathematically precise**. Cartoonish graphics, bubbly icons, and generic blue SaaS templates are strictly prohibited.

### Key Tenets
1. **Architectural Grid & Technical Surfaces**: 
   - Subtle 40px technical coordinate grid (`bg-grid-pattern` / `bg-grid-pattern-dark`) in the background of heroes and sections.
   - Razor-sharp, high-contrast typography and subtle hairline borders (`border-zinc-200/80` in light mode, `border-white/10` in dark mode).
2. **True Neutral Palette (Light & Dark)**:
   - **Light Mode**: Ultra-crisp off-white / light slate canvas (`bg-[#fafafa]` or `bg-[#f8fafc]`), white cards (`bg-white`), dark slate headings (`text-slate-950`).
   - **Dark Mode**: Deep carbon obsidian base (`bg-[#090a0f]` / `bg-black`), elevated dark surfaces (`bg-[#101117]`, `bg-[#151620]`), neutral light zinc text (`text-zinc-100`).
3. **Unique Brand Signature Color (Moving Away from Generic Blue)**:
   - **Primary Action Accent**: **Royal Violet & Imperial Purple** (`#7c3aed` / `#6d28d9` / `#8b5cf6`). Gives the commanding presence of an institutional, high-tier software suite.
   - **Live Telemetry & Security Accent**: **Precision Emerald** (`#10b981` / `#059669`). Used for edge status indicators, verified shopper routes, high-converting signals, and the platform shield badge.
   - **Headline Gradients**: Multi-stop gradient moving from deep Royal Violet (`#7c3aed`) through Electric Amethyst (`#a855f7`) to Precision Emerald (`#10b981`).
4. **Zero Hardcoded CSS Rule**:
   - Absolutely **NO inline `style={{ ... }}`** for colors, fonts, margins, or padding.
   - Every color, surface, and font size must map directly to centralized design tokens defined in `globals.css` and `tailwind.config.js`.

---

## 2. Typography Scale & Hierarchy

| Level | Desktop Size / Leading | Mobile Size | Weight & Tracking | Target Usage |
|---|---|---|---|---|
| **Display H1** | `text-5xl lg:text-7xl` / `leading-[1.08]` | `text-4xl` | `font-black tracking-tight` | Landing page hero main value proposition |
| **Section H2** | `text-3xl lg:text-5xl` / `leading-tight` | `text-2xl` | `font-black tracking-tight` | Major feature sections, capabilities headers |
| **Card H3** | `text-xl lg:text-2xl` / `leading-snug` | `text-lg` | `font-bold tracking-tight` | Grid cards, modal headers, feature titles |
| **Subheading / Lead** | `text-lg lg:text-xl` / `leading-relaxed` | `text-base` | `font-medium text-slate-600 dark:text-zinc-400` | Subtitles directly below H1 / H2 |
| **Body Standard** | `text-sm sm:text-base` / `leading-normal` | `text-sm` | `font-normal text-slate-600 dark:text-zinc-400` | Paragraph descriptions, card details |
| **Telemetry / Code** | `text-xs sm:text-sm` / `font-mono` | `text-xs` | `font-semibold text-emerald-600 dark:text-emerald-400` | IP addresses, latency (`2.1 ms`), HTTP codes (`200 OK`), slugs |

---

## 3. Navigation & Header Specification (Keitaro Standard)

- **Container**: Sticky top header (`sticky top-0 z-50`), `h-16 md:h-18`, with glassmorphic backdrop (`backdrop-blur-xl bg-white/80 dark:bg-[#090a0f]/80 border-b border-zinc-200/80 dark:border-white/10`).
- **Brand (Left)**: Minimalist logo icon + wordmark ("180" in Emerald/Violet + "Traffic Director" in heavy dark/white typography) + version pill badge (`EDGE V2`).
- **Navigation (Center)**: Clean text links with subtle dropdown indicators:
  - *Product* (Edge Cloaking, Reverse Proxy, Dynamic Tag, CAPI Dispatcher)
  - *Solutions* (Affiliate Media Buying, Google & Meta Ads, E-Commerce, Agency Scaling)
  - *Pricing* (Pay-as-you-go, Enterprise)
  - *Resources* (Documentation, Status, API)
- **Auth & Actions (Right)**:
  - Dark/Light mode toggle button.
  - "Log in" minimal text link (`text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:text-violet-600`).
  - High-impact Primary Pill CTA button ("Start Tracking" or "Launch Dashboard") in solid Royal Violet with smooth hover scaling.

---

## 4. Footer Specification (Keitaro Standard)

- **Structure**: Expansive, multi-column corporate footer with clean, uncrowded spacing (`py-20`).
- **6-Column Directory**:
  1. **Product**: Edge Router, Bot Shield, Dynamic Tag, Reverse Proxy, CAPI Ingest, Changelog.
  2. **Solutions**: Media Buyers, Lead Gen, E-Commerce Stores, Native Ad Arbitrage, Performance Networks.
  3. **Resources**: API Reference, Edge Node Latency Map, Bot Intelligence Feed, Integration Guides.
  4. **Help & Support**: Documentation, Knowledge Base, FAQ, Live Chat, System Status.
  5. **Company**: About 180, Security & Trust, Careers, Contact Us.
  6. **Legal**: Privacy Policy, Terms of Service, Acceptable Use, DPA & GDPR Compliance.
- **Brand Watermark**: Extra-large, stylized background brand typography ("180 TRAFFIC DIRECTOR") spanning across the lower footer in 2.5% opacity light slate/zinc.
- **Bottom Bar**: Copyright, operational edge uptime pill (`🟢 300+ Edge Nodes Active • 99.99% Uptime`), and social links (LinkedIn, X/Twitter, Telegram, GitHub).

---

## 5. Component Catalog & Button System

### 5.1 Buttons
- **`btn-primary`**:
  `rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold px-7 h-12 shadow-lg shadow-violet-600/25 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap`
- **`btn-secondary`**:
  `rounded-full border border-zinc-200/80 dark:border-white/10 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-bold px-7 h-12 shadow-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer whitespace-nowrap`
- **`btn-pill-tab`**:
  Segmented pill buttons used in hero switchers (`Track`, `Analyze`, `Optimize`, `Scale`). Active state: `bg-white dark:bg-zinc-800 text-violet-600 dark:text-violet-300 shadow-sm`. Inactive state: `text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200`.

### 5.2 Cards
- **Feature Cards**:
  `rounded-3xl border border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-[#101117]/80 backdrop-blur-xl p-8 shadow-sm hover:shadow-xl hover:border-violet-400/50 dark:hover:border-violet-500/50 transition-all duration-300`
- **Interactive Simulation Display**:
  Card with real-time JSON/metric output showing simulated ad review bot detection (e.g. Meta Inspector, Google AdsBot) vs real shopper pass-through.

### 5.3 Badges
- **Status Badges**:
  - `Verified / Active`: `bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800`
  - `Shield / Bot Blocked`: `bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800`
  - `Warning / Datacenter`: `bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800`

---

## 6. Color Token Mapping (Tailwind & CSS Variables)

```css
:root {
  /* Brand Tokens: Royal Violet Primary + Precision Emerald Telemetry */
  --theme-color: #7c3aed;
  --primary-rgb: 124 58 237;        /* violet-600 */
  --primary-dark-rgb: 109 40 217;   /* violet-700 */

  --secondary: #10b981;             /* emerald-500 */
  --secondary-foreground: #ffffff;

  --accent-violet: #7c3aed;
  --accent-emerald: #10b981;

  --background: #fafafa;
  --foreground: #09090b;
  --card: #ffffff;
  --card-foreground: #09090b;
  --border: #e4e4e7;
  --input: #e4e4e7;
  --ring: #7c3aed;
  --muted: #f4f4f5;
  --muted-foreground: #64748b;
  --radius: 1rem;
}

.dark {
  --theme-color: #8b5cf6;
  --primary-rgb: 139 92 246;        /* violet-500 */
  --primary-dark-rgb: 124 58 237;   /* violet-600 */

  --secondary: #10b981;
  --secondary-foreground: #ffffff;

  --accent-violet: #8b5cf6;
  --accent-emerald: #34d399;

  --background: #090a0f;
  --foreground: #f4f4f5;
  --card: #101117;
  --card-foreground: #ffffff;
  --border: rgba(255, 255, 255, 0.1);
  --input: rgba(255, 255, 255, 0.12);
  --ring: #8b5cf6;
  --muted: #151620;
  --muted-foreground: #94a3b8;
}
```
