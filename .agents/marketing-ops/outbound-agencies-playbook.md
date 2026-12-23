# Agency Cold Outbound & Demand-Signal Playbook — 180 Traffic Director

**Compliance Rules:** Send from warmed secondary domains only (SPF/DKIM/DMARC aligned, 3–4 weeks warmup). Verify lists right before upload (<2% bounce). Turn off open/click tracking. Plain-text opt-out + corporate postal address (`SIMPLICION PRIVATE LIMITED, DPT 808B, F-79 & 80, DLF Prime Tower, Okhla Industrial Area Phase-I, New Delhi 110020`). Stop all channels immediately when a prospect replies.

## Target Segment (Gap Play)
- **ICP:** Small/mid digital & performance agencies (5–30 clients) actively running Meta Ads in the Ad Library without visible UTM/first-party CNAME conventions or hiring media buyers/tracking specialists.
- **Cohort Size:** ~80 verified leads per campaign wave (1 signal per campaign).
- **Line-1 Rule:** Quote ≥3 verbatim words from their public ad, job post, or site (`signal_quote` + `signal_url`).

## 2–3 Step Sequence (Target 35–50 Words, Hard Cap 75)

### Step 1 — Day 1 (Numbered Menu Variant)
**Subject:** `client capi tracking at {{companyName}}`
> Saw your post mentioning "{{signal_quote}}".
>
> Most agencies running 5+ Meta accounts end up stitching Stape, redirect trackers, and Google Sheets just to stop fbclid drops and bot skew. We put all of it (including 180 Forms) in one INR/USD workspace from $24/mo.
>
> Easiest to reply with a number:
> 1. Send a 2-minute walkthrough video
> 2. Run a quick test on one landing URL
> 3. Not a priority right now
>
> — {{senderName}}, 180 Traffic Director
> Reply stop to opt out. Simplicion Pvt Ltd, DLF Prime Tower, Okhla Phase-I, New Delhi 110020.

### Step 2 — Day 4 (New Angle: Cost Consolidation)
**Subject:** *(same thread)*
> Quick follow-up — if you already pay $118+ per month for RedTrack or separate CAPI gateways per client, Enterprise Sovereign covers 11 Smart Links, 11 domains, and 11 CAPI-linked forms at $119/mo. Worth comparing?

### Step 3 — Day 9 (Clean Breakup)
> Closing the loop here so I don't clutter your inbox. If tracking or bot filtering ever hits your roadmap, our free UTM Builder and EXIF/C2PA Metadata Remover at 180trafficdirector.pro stay open with zero signup.

## Standard Ledger Columns
`campaign, source_signal, variant_slot (V1..V4), sent, bounced, total_replies, positive_replies, calls_booked, pcpl`
