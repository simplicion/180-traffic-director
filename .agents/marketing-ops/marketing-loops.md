# Always-On Marketing Loops — 180 Traffic Director

Every loop enforces 9 required fields: **Cadence · Acts When · Purpose · Skills · Body · Self-Check · State/Idempotency · Stop/Bail-Out · Output**. Never auto-publish external posts or change live ad spend without human approval.

---

## Loop 1 — Weekly SEO, Schema & AI-Citation Check
- **Check cadence:** Weekly (Mondays, 09:00 IST)
- **Acts when:** A priority page drops >3 positions, `robots.txt`/`llms.txt`/`pricing.md` drifts from live pricing, or a target prompt omits 180 while citing Stape/RedTrack.
- **Purpose:** Maintain indexation, accurate AI answers, and striking-distance rankings.
- **Skills:** `seo-audit`, `ai-seo`, `schema`, `competitors`
- **Body:** (1) Check Search Console / rankings for `/vs/*`, `/for/*`, `/utm-builder`, `/metadata-remover`; (2) Diff live `/pricing` numbers vs `/pricing.md` & `/llms.txt`; (3) Test 10 core buyer prompts across ChatGPT/Perplexity/Google AI Overviews; (4) Draft 1 refresh/internal-link PR.
- **Self-check:** Confirm 301/404 status and valid JSON-LD before flagging a drop as content decay.
- **State/Idempotency:** Store prompt check log in `.agents/seo/ai-visibility-log.csv` with date key.
- **Stop/Bail-Out:** Halt on 5xx crawl error or missing Search Console access — escalate to human.
- **Output:** Weekly 1-screen digest + staged PRs (approval required before deploy).

## Loop 2 — Every-3-Days Meta Ad Fatigue & CPQL Check
- **Check cadence:** Every 3 days
- **Acts when:** Active ad set exceeds 48–72h learning window AND frequency climbs or CPQL crosses target ceiling.
- **Purpose:** Prevent creative fatigue and wasted spend on raw low-intent CPL.
- **Skills:** `ads`, `ad-creative`, `analytics`
- **Body:** Pull spend, CTR, CPM, backend-verified `Leads`/`Purchases`, CPQL, and RPV over matching closed windows; flag fatigued concepts; draft 3 replacement concepts from `.agents/marketing-ops/ad-creative-matrix.md`.
- **Self-check:** Verify pixel/CAPI `event_id` dedup isn't double-counting or dropping before blaming creative.
- **State/Idempotency:** Log each check in `.agents/marketing-ops/ads-check-log.md`.
- **Stop/Bail-Out:** Never change live bids/budgets automatically; label missing data `MISSING`.
- **Output:** `HOLD` / `FIX` / `TEST` / `INVESTIGATE` summary for human approval.

## Loop 3 — Daily Activation & Churn Signal Watch
- **Check cadence:** Daily
- **Acts when:** New signup completes >24h without creating first Smart Link, or active subscriber submits `cancel-feedback` or experiences failed payment.
- **Purpose:** Lift Day-7 activation and recover voluntary/involuntary churn.
- **Skills:** `onboarding`, `churn-prevention`, `emails`
- **Body:** Queue Stage `tag_reminder` (24h) or `capi_setup` (72h) email via `lifecycle-email.service.ts`; escalate `save_accepted` cancel requests to WhatsApp desk (`+91 6205170591`).
- **Self-check:** Respect 7-day cooldown and unsubscribe flags; skip test/internal accounts (`@180trafficdirector.pro`).
- **State/Idempotency:** Track `(userId, stage)` sent keys so no user receives duplicates.
- **Stop/Bail-Out:** Halt email dispatch if SMTP error rate exceeds 5%.
- **Output:** Daily alert count + recovery queue summary.

## Loop 4 — Monthly Competitor Pricing & Backlink Diff
- **Check cadence:** Monthly (1st Monday)
- **Acts when:** Stape, RedTrack, Voluum, ClickMagick, Keitaro, or CloakingHouse changes public tier pricing/limits, OR a new unlinked brand mention appears.
- **Purpose:** Keep `competitor-profiles/` and `/vs/*` comparisons accurate and capture unlinked citations.
- **Skills:** `competitor-profiling`, `competitors`, `link-building`
- **Body:** Re-verify published vendor pricing pages; update `asOfDate` in `comparisons-catalog.ts`; draft polite reclamation outreach for unlinked mentions.
- **Self-check:** Never change a competitor cell to `not supported` from one missing pricing bullet — use `not listed on public pricing page (as of DATE)`.
- **State/Idempotency:** Append dated diffs under `competitor-profiles/`.
- **Stop/Bail-Out:** Stop and log `unchecked` if a vendor page blocks access or requires login.
- **Output:** Monthly diff report + staged outreach drafts (no auto-send).
