# 12-Month & 90-Day AARRR Marketing Plan — 180 Traffic Director

**Prepared:** 2026-12-23 | **Framework:** `marketing-plan` (13-section fCMO structure) | **Status:** Operational v1.0

---

## 1. Executive Summary
180 Traffic Director runs a triple-ladder model: **Free Marketer Utilities** (`/utm-builder`, `/metadata-remover`, `/capi-checker`, `/templates`) feeding **SaaS Subscriptions** (`$24 / $35 / $119 / $1,199 lifetime`), **₹16K/₹21K Managed Growth Services** (50/50 split), and the **₹999 English & Hindi Masterclass**.
- **3 Big Bets (Next 12 Months):**
  1. **Search + AI-Answer Compounding:** Own comparison (`/vs/*`, `/alternatives/*`), CAPI/attribution tutorials (`/blog/*`), glossary (`/glossary/*`), and machine-readable files (`/llms.txt`, `/llms-full.txt`, `/pricing.md`).
  2. **Free-Tool Lead Loop + Course Funnel:** Turn zero-signup utilities and ₹999 Masterclass buyers into recurring `Pro Armor` ($35/mo) and `Enterprise Sovereign` ($119/mo) subscribers.
  3. **Agency Outbound + Partner Network:** Win multi-client performance agencies via signal-based cold outreach and up-to-25% recurring `?ref=` partnerships.

## 2. Strategic Frame & Market-Quality Gate
- **Category Claim:** Consolidated edge traffic protection, HTTP 200 reverse proxy, Server-Side Meta CAPI deduplication, and `180 Forms` in one INR/USD-ready workspace.
- **Problem Size × Frequency Gate:** **Large problem × High frequency** (every active ad campaign feels click waste, redirect parameter drops, and missing browser conversion events continuously) — best quadrant for compounding marketing.
- **Positioning Guardrail:** Lead with bot screening, HTTP 200 routing, Server CAPI, and policy alignment — never guaranteed approvals or review evasion.

## 3. Current State (Scored from Materials, 0–5 Scale)
| Area | Score | Note |
|------|-------|------|
| Positioning & Docs | 4/5 | `.agents/product-marketing.md`, `brand.md`, `brand-claims-ledger.md` live |
| Technical SEO & Schema | 4.5/5 | Canonical + `@graph` schema + `og-image.png` + `manifest.ts` + `robots.ts` + `sitemap.xml` |
| AI-SEO Readiness | 4.5/5 | `llms.txt`, `llms-full.txt`, `pricing.md`, `pricing.txt`, AI crawler rules |
| Content / Comparison Depth | 4/5 | 11 `/vs` & `/alternatives`, 6 `/for`, 7 `/blog`, 15 `/glossary`, `/templates`, benchmark hub |
| Free-Tool Acquisition | 4.5/5 | 3 live interactive tools (`/utm-builder`, `/metadata-remover`, `/capi-checker`) + lead modal |
| Analytics & Live Attribution | 2.5/5 | Client `trackEvent()` + self-report wired; awaiting live GA4/GTM ID & cohort dashboard |
| Lifecycle Email / Churn | 3/5 | Backend SMTP route + cancel modal + checklist built; cron trigger pending production deploy |
| Paid Ads Live Scale | 2/5 | Playbook & matrix built; live spend baseline `MISSING` |
| Reviews / Directories / Backlinks | 1.5/5 | Kit + tracker built; submissions & 5–8 screenshots pending |

## 4. Acquisition
- **Owned Organic/GEO:** `/vs/*`, `/alternatives/*`, `/for/*`, `/blog/*`, `/glossary/*`, `/research/*`, `/templates`, `/utm-builder`, `/metadata-remover`, `/capi-checker` (`seo-audit`, `ai-seo`, `programmatic-seo`, `competitors`, `content-strategy`).
- **Paid Acquisition:** Start with ₹3,000/day consolidated Meta test (70% Instant Forms Higher Intent, 30% WhatsApp Leads) + exact-match Google Search RSAs (`ads`, `ad-creative`).
- **Outbound & Borrowed:** 80-lead signal-based agency cohorts (`prospecting`, `cold-email`), creator whitelisting (`influencer-marketing`), and directory foundation (`directory-submissions`).
- **Skipped (For Now):** Expensive trade-show booths (`events`), paid G2 grid plans in Year 1 (`directory-submissions`), and unverified mass-spam cold email blasts.

## 5. Activation (`onboarding`, `signup`, `paywalls`)
- **Aha Moment (Hypothesis to Validate):** User creates 1 Smart Link AND sends 1 deduplicated Meta Test Event within 7 days of signup.
- **Built:** 4-step Endowed-Progress `ActivationChecklist` inside `/traffic-director/links` + contextual `UpgradePaywallModal` at quota limit.

## 6. Retention (`churn-prevention`, `emails`, `sms`)
- **Built:** 5-step `CancelFlowModal` (exit survey + reason-specific save options) + `POST /api/v1/marketing/cancel-feedback` + lifecycle email templates (`email-and-whatsapp-sequences.md`).
- **Next:** Automate 24h/72h stall nudges and failed-payment pre-dunning cron once user DB volume justifies automated runs.

## 7. Referral (`referrals`, `co-marketing`, `community-marketing`)
- **Built:** `/partners` page with `?ref=` link builder, persisted referral attribution in `analytics.ts`, and WhatsApp student community flywheel rituals.

## 8. Revenue (`pricing`, `offers`)
- **Live Tiers (Do Not Drift):** Starter Edge `$24/mo` (~₹2,000), Pro Armor `$35/mo` (~₹3,000), Enterprise Sovereign `$119/mo` (~₹10,000), Lifetime Sovereign `$1,199` (~₹1,00,000). Services: `₹16,000` Lead Gen / `₹21,000` Sales Gen (50/50 split). Course: `₹999` Lifetime.
- **70/20/10 Resource Split:** 70% compounding core (SEO comparisons/tools + Meta lead/course engine), 20% next S-curve (Agency outbound + `/partners` affiliates), 10% experimental (YouTube chapters, creator whitelisting, micro-webinars).

## 9. 90-Day Execution Roadmap
- **Weeks 1–2 (Unblock & Instrument):** Owner: Founder/Eng — Deploy latest code, connect GA4/GTM container, run live SMTP check on `/api/v1/marketing/lead-magnet`, submit sitemap to Google Search Console & Bing Webmaster Tools.
- **Weeks 3–4 (Foundation):** Owner: Founder/Ops — Capture 5–8 clean 1920×1080 dashboard screenshots; begin Batch 1 Directory Submissions (AlternativeTo, SaaSHub, G2 free, Capterra, Fazier); launch 2 Meta test campaigns (`₹21,000/wk`).
- **Weeks 5–8 (Velocity):** Owner: Growth/Sales — Send first 80-lead agency cold-outbound sprint; publish 4 sliced video cuts to YouTube/LinkedIn/Reels; run monthly live CAPI workshop.
- **Weeks 9–12 (Compound):** Owner: Growth — Expand `/blog` with 10 more long-tail pieces from real GSC queries (positions 8–20 push); run 10-in-30 G2 review drive; evaluate annual-billing self-serve checkout demand.

## 10. 12-Month Outlook (Stage Unlocks)
- **Stage 1 (Bootstrapped / Current):** Organic SEO + Free Tools + ₹999 Course + Services cash flow + lean paid test.
- **Stage 2 (Steady MRR):** First π-shaped Growth/Content hire + creator affiliate cohort + dedicated WhatsApp/email automation workers.
- **Stage 3 (Scale):** Expanded paid Search + Meta Andromeda creative engine + co-marketing integration partners.

## 11. Marketing Operations Stack
- **Discovery & SEO:** `seo-audit`, `ai-seo`, `schema`, `programmatic-seo`, `competitors`, `content-strategy` + GSC + Bing Webmaster Tools.
- **CRO & Revenue:** `cro`, `copywriting`, `copy-editing`, `pricing`, `offers`, `free-tools`, `lead-magnets`, `popups`, `ab-testing`.
- **Lifecycle & GTM:** `onboarding`, `paywalls`, `churn-prevention`, `emails`, `sms`, `referrals`, `revops`, `sales-enablement`, `prospecting`, `cold-email`, `ads`, `ad-creative`, `launch`, `directory-submissions`, `public-relations`, `community-marketing`, `influencer-marketing`, `events`, `marketing-loops`.

## 12. Idea Bank Cross-Reference Summary (`marketing-ideas` — 139 Ideas)
- **Now (Shipped/Active):** #1 Easy keyword ranking (`/glossary`, `/blog`), #4 Programmatic SEO (`/for`, `/vs`), #11 Comparison pages (`/vs/*`, `/alternatives/*`), #15 Engineering as marketing (`/utm-builder`, `/metadata-remover`, `/capi-checker`), #17 Templates (`/templates`), #45–#53 Onboarding/nurture/win-back emails, #54 Affiliate program (`/partners`), #65 Monthly webinars, #78 Product Hunt prep, #99 Course (`₹999` Masterclass), #124 Review sites kit (G2/Capterra).
- **Q2–Q3:** #28 LinkedIn thought leadership, #31 Google Search exact-match, #38 Authentic Reddit participation, #41 Short-form video clipping, #57 Agency co-marketing swaps, #107 Podcast guesting, #128 YouTube AI-SEO library.
- **Skip (Rationale):** #72 Expensive conference booths (low ROI pre-enterprise), #81 Steep launch discounting (erodes SaaS retention & anchors price low), #121 Unfocused physical guerrilla stunts (doesn't match lean B2B/agency budget), PBNs / spam link buys (Google spam risk).

## 13. Open Decisions & Measurement (`MISSING` Until Connected)
- **North Star:** Active paying SaaS accounts reaching verified CAPI/tag delivery + Net Managed Service revenue.
- **Open Decisions:** Baseline MRR (`MISSING`), live CAC by offer line (`MISSING`), monthly SaaS churn (`MISSING`), GA4 Measurement ID / GTM Container ID (`MISSING`), Search Console property verification (`Pending`).
