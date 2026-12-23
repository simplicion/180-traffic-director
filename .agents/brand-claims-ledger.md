# Brand Claims & Evidence Ledger — 180 Traffic Director

**Last audited:** 2026-12-23
**Purpose:** Ensure every headline, stat, comparison row, email, and ad claim survives buyer verification, FTC/ASCI substantiation rules, and ad-platform compliance checks.

---

## Substantiated & Safe Claims (Use Freely)

| Claim | Evidence / Source | Safe Scope |
|-------|-------------------|------------|
| Sub-5ms edge evaluation latency | Architecture design (`apps/frontend/app/capabilities/page.tsx`) + RAM/Bloom screening | State as architectural evaluation target (`sub-5ms edge evaluation`), not a global network SLA |
| `<0.5ms` Bloom gate negative screening | In-memory Bloom filter design (`capabilities/page.tsx`) | OK for architecture descriptions |
| HTTP 200 in-place reverse proxy preserving `fbclid`, `gclid`, `ttclid`, UTMs | Live backend routing engine (`apps/backend/src/controllers/public-routing.controller.ts`) | OK |
| AES-256-GCM encryption at rest for CAPI tokens & secrets | Live backend crypto (`apps/backend/src/config/secrets.ts` & docs) | OK |
| Shared `event_id` deduplication between browser `fbq()` and Server CAPI POST | Live `linked-pixel-bridge.ts` & `/docs/meta-ads` | OK |
| Pricing: $24 (`~₹2,000`), $35 (`~₹3,000`), $119 (`~₹10,000`), $1,199 (`~₹1,00,000` lifetime) | Live `apps/frontend/app/pricing/page.tsx` | Re-verify whenever pricing changes |
| Managed Services: ₹16,000 (Lead Gen) / ₹21,000 (Sales Gen), 50/50 split | Live `apps/frontend/lib/offerings-catalog.ts` | Always note "excl. ad spend" |
| Masterclass: ₹999 ($12) lifetime, 6 hours, 10 modules, English & Hindi | Live `apps/frontend/lib/offerings-catalog.ts` | OK |
| 10–30% browser-side conversion loss to ad blockers / ITP / cross-device | Industry observation noted in `conversion-tracking` skill reference | Label clearly as "typical browser-side loss (varies by audience & device)" |

## Claims Requiring Verification or Rewrite (`[NEED: ...]`)

| Current / Proposed Claim | Location | Status | Safer Copy / Unlock Needed |
|--------------------------|----------|--------|----------------------------|
| `"99.4% Bot Mitigation"` | `apps/frontend/app/capabilities/page.tsx` | `[NEED: telemetry benchmark log]` | Unlock with 30-day aggregated edge log export (`blocked / total flagged probes`), otherwise soften to `"Multi-Layer Bot & Datacenter Screening"`. |
| `"Automated crawlers eat 15–30% of paid ad clicks"` | `apps/frontend/app/pricing/page.tsx` | `[NEED: source citation or first-party cohort study]` | Label as `"illustrative industry range (varies by vertical & geo)"` in calculator & pricing copy. |
| `"99.99% Uptime"` / `"300+ Edge Nodes"` | `.agents/rules/design-system.md` template text | `[NEED: third-party uptime monitor export]` | Do NOT print on live UI unless backed by active Cloudflare/monitoring data. |
| `"EMQ 9.0+"` | Catalog & docs copy | Hypothetical ceiling | Write `"designed to improve Event Match Quality (EMQ) toward 8.0–9.0+ when email, phone, name, and fbclid are supplied"` rather than guaranteeing 9.0+. |
| `"Guaranteed ad approval"` / `"Zero bans"` | BANNED | Policy & legal risk | Never write. State `"policy-aligned disclosures, forensic audits, and compliant routing — final review always stays with the ad platform."` |
| Named client counts / review star averages | Anywhere | `[NEED: CRM customer count & verified review export]` | Leave out invented counts ("trusted by 5,000+"). Cite concrete deliverables & real screenshots in `/proofs/*` instead. |

## Competitor Comparison Evidence Rules (`competitors` skill)
- Date every competitor price & tier table explicitly (`as of Dec 2026`).
- Use `"not listed on public pricing page (as of Dec 2026)"` rather than asserting a hard `"not supported"` unless verified in vendor docs or hands-on trial.
- State what a competitor does *well* (e.g., Stape excels at dedicated server-GTM containers; Voluum/RedTrack excel at enterprise media-buying automation).
- Re-audit all files in `competitor-profiles/` quarterly.
