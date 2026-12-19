# 180 Revenue, Cross-Sell & Unit Economics Model

> **Source:** Structured from `data.txt`

---

## 1. Commercial Priority by Business Line

| Business Line | Revenue Model | Strategic Role | Priority Assessment (from `data.txt`) |
|---|---|---|---|
| **180 Growth Services** | Monthly retainers + setup fees | **Immediate cash flow** (easier to sell; clients already understand leads/sales) | **7.5 / 10** — Best near-term cash-flow engine |
| **180trafficdirector.pro** | Monthly SaaS subscriptions + usage tiers | **Long-term recurring revenue** (higher valuation, agency lock-in) | **8.0 / 10** — Best long-term product opportunity |
| **180 Advertising Masterclass** | Course fee + advanced training | **Complementary revenue** & top-of-funnel SaaS feeder | **6.0 / 10** — Useful secondary revenue stream |

> **Strategic Warning:** Do not treat all three leads as equally valuable just because they share one Meta Instant Form. Measure CAC, sales cycle length, conversion rate, and LTV **separately** for agency retainers, SaaS subscriptions, and course buyers.

---

## 2. Natural Cross-Sell & Upsell Matrix

One centralized acquisition funnel feeds all three revenue lines based on genuine customer need:

| Initial Purchase | Natural Next Offer | Sales Positioning |
|---|---|---|
| **End-to-End Services** | `180trafficdirector.pro` subscription | Integrated into workflow for tracking, CAPI & attribution transparency |
| **End-to-End Services** | `180 Advertising Masterclass` | For founders/in-house teams wanting to learn internal ad literacy |
| **180trafficdirector.pro** | Managed campaign services | For SaaS users who later want creative production or execution |
| **Advertising Masterclass** | `180trafficdirector.pro` subscription | Students adopt the tracking/UTM/CAPI platform to run their own campaigns |
| **Advertising Masterclass** | Campaign consultation / Managed services | Graduates needing hands-on help or done-for-you scaling |

---

## 3. Illustrative SaaS MRR Scenarios (`180trafficdirector.pro` Only)

> **Caveat:** These are illustrative arithmetic scenarios (not revenue forecasts) assuming blended monthly SaaS subscriptions only.

| Scenario | Paying Customers | Illustrative Blended ARPU | Illustrative Monthly Revenue |
|---|---|---|---|
| Early Validation | 50 | ₹1,499 | ₹74,950 |
| Growing SaaS | 100 | ₹2,999 | ₹2,99,900 |
| Established Niche Product | 300 | ₹3,999 | ₹11,99,700 |

### Mandatory Cost & Margin Deductions
Before treating MRR as profit, deduct:
- Cloud compute, event ingestion pipelines & database writes
- Data retention storage & backups
- Support & technical onboarding
- Payment gateway fees, refunds & taxes
- Sales & customer acquisition cost
- Engineering & ongoing maintenance

> **Unit-Economics Risk:** High-volume tracking (clicks, scrolls, page changes, custom events) can generate far more events than raw visitor counts (e.g., 100,000 visitors → significantly >100,000 events). **Never sell "unlimited events."** Enforce transparent event meters, filtering, sampling where appropriate, retention tiers, and overage add-ons.
