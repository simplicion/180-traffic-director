# Meta Ads Campaign Architecture, Instant Form & CRM Funnel

> **Source:** Structured from `data.txt`

---

## 1. Week-1 Launch Plan (₹21,000 Test Budget)

**Decision:** Launch **2 campaigns** (not 3) for the first 7 days so data isn't spread too thin across objectives.

| Campaign | Daily Spend | 7-Day Spend | Share | Status |
|---|---|---|---|---|
| **Campaign 1 — Meta Instant Forms** *(Higher Intent)* | ₹2,100 / day | ₹14,700 | 70% | **Launch Day 1** |
| **Campaign 2 — WhatsApp Leads** | ₹900 / day | ₹6,300 | 30% | **Launch Day 1** |
| **Campaign 3 — Website Conversion Leads** | — | — | — | **Wait** *(until landing page speed, trust signals & CAPI are verified)* |
| **Total 7-Day Test** | **₹3,000 / day** | **₹21,000** | **100%** | *(Alternatives: Min ₹1,500/day = ₹10.5K; Aggressive ₹5,000/day = ₹35K)* |

### Ad Set Structure (Keep Consolidated)
- **Campaign 01 (Instant Forms):** 1 Broad Business Ad Set (or 3 service-specific Ad Sets once budget scales: `01 Managed Services`, `02 180trafficdirector.pro`, `03 Masterclass` at **50% / 25% / 25%** initial split).
- **Campaign 02 (WhatsApp):** 1 Broad Business Ad Set with prefilled opening WhatsApp messages.
- **7-Day Execution Discipline:**
  - **Day 1:** Launch & verify CRM/WhatsApp tracking *(Note: Meta form submission does NOT auto-redirect to WhatsApp unless user clicks post-submit CTA—test manually)*.
  - **Days 2–3:** Check lead contact rate & response speed; **do NOT touch budgets/audiences for 48–72 hours** unless broken.
  - **Days 4–5:** Review creative CTR & qualified conversations.
  - **Days 6–7:** Reallocate spend toward **Cost Per Qualified Lead & actual sales**—never judge by cheap raw CPL.

---

## 2. Four-Creative Matrix (Inside Each Campaign)

| Priority | Format | Primary Job | Language |
|---|---|---|---|
| **1** | **Founder Face Video** | Highest trust; situation-based problem → tool/service intro | **Hinglish** *(EN subtitles)* |
| **2** | **Multi-Card Carousel** | Clearly separates all 3 offers (Card 1: Services, Card 2: 180trafficdirector.pro, Card 3: Masterclass, Card 4: CTA) | **English** |
| **3** | **2D Motion Explainer** | Demonstrates proprietary tech (`180trafficdirector.pro` & `180trafficdirector.pro Payments`) | **English** |
| **4** | **Static Banner** | Fast visual pattern interrupt & direct offer awareness | **English** |

### Language Budget Split (for ₹3,000/day)
- **English creatives:** ₹1,800 / day *(agency owners, media buyers, SaaS, international)*
- **Hinglish founder videos:** ₹1,200 / day *(Indian SMBs, D2C founders, relatable pain)*
- *(Future test: regional founder cuts such as Telugu for Hyderabad market once baseline converts.)*

---

## 3. Meta Instant Form Architecture (`Higher Intent`)

Use **Higher Intent** (slide-to-submit review screen) rather than *More Volume* to eliminate accidental taps.

### Section A: Contact Info
- Full Name *(prefilled, required)*
- Phone Number *(prefilled, required)*
- Email Address *(prefilled, required)*
- Business Name *(short answer, recommended)*

### Section B: Conditional Service Selector
*"What service are you interested in?"*
1. `End-to-End Advertising Services`
2. `180trafficdirector.pro – Platform Access`
3. `180 Advertising Masterclass – Training`

### Section C: Conditional Follow-Up Questions
- **If `End-to-End Advertising Services`:**
  - Industry checkboxes: `Ayurvedic & Herbal`, `Beauty & Glamour`, `Sexual Wellness`, `Stock Market & Financial Education`, `Crypto & Blockchain`, `Gaming & Gambling`, `Other`
  - Business/Product *(short answer)*
  - Goal *(Generate qualified leads / Product sales / Website conversions / New launch / Scale existing)*
  - Currently running Meta Ads? *(Yes / No)*
  - Monthly Ad Budget *(Below ₹25k / ₹25k–₹50k / ₹50k–₹1L / ₹1L–₹5L / Above ₹5L / Not decided)*
- **If `180trafficdirector.pro`:**
  - Website URL *(optional)*
  - Primary need *(UTM Tracking / Creative Tracking / Attribution / Traffic Analytics / Traffic Routing / Other)*
- **If `180 Advertising Masterclass`:**
  - Experience *(Beginner / Intermediate / Advanced)*
  - Learning focus *(Basics / Advanced Campaigns / Creative Strategy / Tracking & Analytics / Industry-Specific / Complete Training)*

---

## 4. `180trafficdirector.pro` 12-Stage CRM Lead Pipeline

Every lead pushed via Meta webhook must carry: **Lead Source, Campaign ID, Ad Set ID, Ad ID, Selected Service, Industry, Customer Budget, Assigned Sales Rep**.

| Stage | Status |
|---|---|
| 01–04 | `New Lead` → `Service Classified` → `Assigned to Sales` → `Contact Attempted` |
| 05–08 | `Connected` → `Qualified` → `Consultation Scheduled` → `Proposal Sent` |
| 09–12 | `Negotiation` → `Won` / `Lost` / `Follow-up & Nurturing` |

### Core KPIs to Track (Beyond CPL)
`Cost Per Lead` → `Contact Rate` → `Qualified Lead Rate` → **`Cost Per Qualified Lead (CPQL)`** → `Consultation Bookings` → `Conversion Rate` → `Revenue per Campaign & Ad ID` → `Cross-Sell Revenue`
