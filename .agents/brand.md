# 180 Traffic Director — Brand & Visual Identity Tokens

**Last updated:** 2026-12-23
**Source of Truth:** Live `apps/frontend/` + `.agents/rules/design-system.md` (Section 1.3 Logo Blue standard)

---

## 1. Logo & Brand Assets
- **Primary Mark (SVG):** `/traffic-director-icon.svg` (located at `apps/frontend/public/traffic-director-icon.svg`)
- **Wordmark:** `180 Traffic Director` (bold tracking `-0.02em`, `text-black dark:text-white`)
- **Sub-Brands:**
  - `180 Growth Services` (Managed Lead Generation & Sales Generation — white theme, floating Back pill)
  - `180 Advertising Masterclass` (₹999 English & Hindi course — white theme, floating Back pill)
  - `180 Forms` (Lead capture & qualification engine)
- **Proof Screenshots:** `/proofs/*.jpg` (`11` assets in `apps/frontend/public/proofs/`)
- **Promo Creatives:** `/creatives/promo/service{1..3}_banner{1..3}.png`

## 2. Signature 3-Color Palette (Enforced)
| Role | Light Mode | Dark Mode | Tailwind Class |
|------|------------|-----------|----------------|
| **Primary Accent (Logo Blue)** | `#0060FD` (hover `#004CE0`) | `#2882FF` | `bg-primary-600`, `text-primary-600 dark:text-primary-400` |
| **Canvas Background** | `#FAFAFA` / `#FFFFFF` | `#090A0F` | `bg-[#fafafa] dark:bg-[#090a0f]` |
| **Card Surface** | `#FFFFFF` | `#101117` | `bg-white dark:bg-[#101117]` |
| **Subtle Border** | `rgba(228,228,231,0.8)` | `rgba(255,255,255,0.1)` | `border-zinc-200/80 dark:border-white/10` |
| **Primary Ink** | `#09090B` | `#F4F4F5` | `text-zinc-950 dark:text-white` |
| **Muted Ink** | `#52525B` | `#A1A1AA` | `text-zinc-600 dark:text-zinc-400` |

*Semantic status only (never decorative):* Emerald (`emerald-600/400`) for Verified / Live / Active / Savings; Amber (`amber-600/400`) for Pending / Warning; Red (`red-600/400`) for Blocked / Error.

*Note on Legacy Design Doc:* Older sections of `.agents/rules/design-system.md` reference Royal Violet tokens; live production uses **Logo Blue (`#0060FD`) + Neutral White/Carbon Obsidian**. Always match Logo Blue on new components.

## 3. Typography
- **Display & UI Sans:** `IBM Plex Sans` (`--font-sans`, local WOFF2 in `apps/frontend/app/fonts/`)
- **Telemetry / Metrics / Badges:** `IBM Plex Mono` (`--font-mono`, weights 400–700)
- **Hierarchy:** Single `<h1>` per page (`font-black tracking-tight`), sequential `<h2>` → `<h3>`, tight leading on headings, relaxed leading on body prose.

## 4. UI & Motion Rules
- **Zero emojis** in UI chrome — use `lucide-react` icons exclusively.
- **Architectural Grid:** `bg-grid-pattern dark:bg-grid-pattern-dark` masked subtly behind heroes.
- **Buttons:** Primary pill/rounded-xl solid Logo Blue (`btn-primary`), Secondary hairline outline (`btn-secondary`).
- **Dark-Mode Support:** All SaaS marketing pages (`/`, `/pricing`, `/capabilities`, `/docs`, `/vs`, `/for`, `/glossary`, `/utm-builder`, `/metadata-remover`, `/press`, `/partners`) support crisp Light + Dark themes; `/services` and `/courses` intentionally use crisp Light/White editorial surfaces per user preference.
