# Lifecycle Email & WhatsApp Sequences — 180 Traffic Director

**Style Rules:** One email = one job, one clear CTA, 50–150 words, plain human tone. Zero fake `Re:`, zero contrast reveals, zero em dashes in subjects/preview text. All customer quotes/metrics placeholders clearly marked `[NEED: ...]`.

---

## Sequence 1 — SaaS Onboarding (Post-Signup)
1. **Day 0 (Immediate) — `Your 180 workspace is ready`:** Link to `/traffic-director/links`, single task: create first Smart Link.
2. **Day 1 (If 0 links or unverified tag) — `Connect your 1-line async tag`:** 3-bullet install summary + link to `/docs`.
3. **Day 3 — `Send your first deduplicated Meta CAPI test event`:** Walk through `event_id` dedup + `/capi-checker`.
4. **Day 7 — `Check your click risk & attribution logs`:** Highlight forensic ISP/ASN breakdown + CSV export.
5. **Day 12 — `Moving from Starter Edge to Pro Armor`:** Transparent compare: 1 slot vs 3 slots + Server-Side Meta CAPI (`$35/mo`).

## Sequence 2 — Free-Tool Lead Magnet Nurture (`Starter Kit`)
1. **Immediate:** Automated via `lifecycle-email.service.ts` (`Your 180 Tracking & Meta CAPI Starter Kit`).
2. **Day 2 — `Why browser-only pixels miss 10-30% of conversions`:** Link to `/blog/how-to-set-up-meta-conversions-api-capi-2026`.
3. **Day 5 — `302 redirect vs HTTP 200 reverse proxy`:** Link to `/blog/http-200-reverse-proxy-vs-302-redirect-ad-tracking`.
4. **Day 8 — `Comparing your current tracker bill?`:** Link to `/vs` & `/pricing`.
5. **Day 12 — `Learn the full workflow in English & Hindi (₹999)`:** Link to `/courses` (soft next step for operators).

## Sequence 3 — Masterclass Buyer Expansion (`₹999` → SaaS / Service)
1. **Day 0 (Live in `course-checkout.service.ts`):** Welcome + order reference + WhatsApp group invite.
2. **Day 3 — `Try the free tools from Module 1`:** `/utm-builder`, `/metadata-remover`, `/capi-checker`.
3. **Day 7 — `Need Server CAPI ready in 5 days?`:** Introduce `Pro Armor` (`$35/mo`) or `Lead Generation` (`₹16,000` 50/50 split) if they want done-for-you execution.

## Sequence 4 — Win-Back (14 Days Inactive / Post-Cancel)
1. **Day 14:** `Need a hand finishing your CAPI setup?` (reply or WhatsApp `+91 6205170591`).
2. **Day 30:** `What changed inside 180 Traffic Director` (concise changelog notes only).

## WhatsApp Templates (Non-US / India `+91`, Respect Meta 24-Hr Window)
- **Utility Template (Service Inquiry Ack):** *"Hi {{1}}, we received your {{2}} inquiry for 180 Growth Services. Our team will message you during business hours (10 AM–7 PM IST). Reply HELP anytime."*
- **Utility Template (Course Payment Verified):** *"Hi {{1}}, payment of INR {{2}} for the 180 Advertising Masterclass is confirmed (Ref: {{3}}). Your welcome email with the student WhatsApp invite has been sent to {{4}}."*
- **Compliance Rule:** Never send unsolicited marketing templates without opt-in; honor `STOP` immediately.
