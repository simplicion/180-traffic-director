# Experiment Backlog & Ledger — 180 Traffic Director

**ICE Formula:** `(Impact + Confidence + Ease) / 3` (each 1–10)
**Protocol:** Fixed-horizon test; never peek and stop early. Track Primary + Guardrail metrics on closed windows only (`ab-testing` skill).

| ID | Surface | Hypothesis | Primary Metric | Guardrail | I | C | E | ICE | Status |
|----|---------|------------|----------------|-----------|---|---|---|-----|--------|
| EXP-01 | `/utm-builder` | Because media buyers copy finished UTMs and immediately launch ads, adding a post-copy `Free CAPI Checklist` banner will raise email captures by +20% relative vs static footer only. | `lead_magnet_submitted / tool_used` | Bounce rate, tool copy completion | 8 | 8 | 9 | 8.3 | Ready |
| EXP-02 | `/pricing` | Because Indian agencies compare upfront cash outlay, defaulting to the `Annual (-20%)` toggle vs `Monthly` toggle will raise annual plan share without reducing total checkout starts. | `checkout_initiated` & RPV | Refund rate, monthly starts | 8 | 6 | 9 | 7.7 | Ready |
| EXP-03 | `/` Hero | Comparing current H1 (*Protect Your Ad Spend. Scale Every Winning Campaign.*) vs stack-consolidation H1 (*Replace 5 Ad-Tracking Tools With One Async Tag.*) will test click-through to signup. | `signup_started / unique visitors` | Pricing view rate | 8 | 6 | 8 | 7.3 | Backlog |
| EXP-04 | `/services` | Adding explicit `50% Now / 50% After 15 Days` badge above the fold on mobile vs below pricing card will raise qualified `#dashw592sn` inquiry rate. | Qualified inquiries (`CPQL`) | Inquiry spam rate | 7 | 7 | 8 | 7.3 | Backlog |
| EXP-05 | `/traffic-director/links` | Comparing the 4-step Endowed-Progress `ActivationChecklist` vs blank dashboard empty state will lift Day-7 first-test-event activation. | `% signups firing 1st CAPI test event in 7d` | Checklist dismiss rate | 9 | 8 | 7 | 8.0 | Shipped (Baseline) |
| EXP-06 | `/metadata-remover` | Contextual link `"Need Creative Cloaking Frames + Server CAPI?"` vs generic pricing link will lift free-tool-to-pricing click-through. | `pricing_viewed` from `/metadata-remover` | Downloads/session | 7 | 6 | 9 | 7.3 | Ready |
