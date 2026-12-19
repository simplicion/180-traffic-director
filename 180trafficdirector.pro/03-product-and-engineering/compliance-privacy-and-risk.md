# Compliance, Privacy & Platform Risk Guardrails

> **Source:** Structured from `data.txt` & `180-promo/out/ads/CAMPAIGN-NOTES.md`

---

## 1. Advertising Policy & "Cloaking" Boundary

| Capability | Decision | Reason |
|---|---|---|
| Visitor & traffic analytics | **Build & Market** | Core SaaS value |
| UTM generation & attribution | **Build & Market** | Core SaaS value |
| Centralized Pixel management | **Build & Market** | Agency time-saver |
| Server-side Meta CAPI + deduplication | **Build & Market** | Core conversion infrastructure |
| Landing-page split testing & bot filtering | **Build & Market** | Protects budget from fake clicks |
| Compliant geo/device/campaign traffic routing | **Build & Market** | Legitimate UX optimization |
| **Review-evasion cloaking** *(showing reviewers one page and buyers another)* | **DO NOT Build or Market** | Triggers permanent Meta BM bans, payment gateway holds, and legal/brand collapse |

### Non-Negotiable Messaging Rules
- **Never promise** that ads will never be rejected or accounts never disabled.
- **Never claim** `180trafficdirector.pro` or `180 Masterclass` helps bypass ad platform reviews or enforcement.
- **180trafficdirector.pro Payments compliance:** Always frame integrations as using authorized payment providers, subject to merchant category & provider eligibility—never imply bypassing Razorpay/Stripe/gateway rules.

---

## 2. Meta Sensitive Category Restrictions (Sept 2025 Onward)

- Meta actively enforces proactive restrictions on custom conversions, URLs, and audiences suggesting **sensitive health or financial information**.
- Meta's Business Tools Terms place direct legal responsibility on advertisers to secure proper rights, lawful basis, and user notices before transmitting customer data.
- **Product & Funnel Impact:**
  1. Never fire internal scroll/UX events or condition-explicit custom event names (`DiabetesLead`, `DebtRelief`) into Meta Pixel/CAPI.
  2. Sanitize sensitive URL query strings before forwarding page context.
  3. Use clean standard Meta events (`ViewContent`, `Lead`, `CompleteRegistration`, `Purchase`) with explicit user consent.

---

## 3. India DPDP Act & 2025 Rules Compliance

- **Timeline noted in `data.txt`:** Main processing obligations under Sections 3–17 of India's Digital Personal Data Protection (DPDP) framework are scheduled to commence **18 months after the November 13, 2025 notification** (**May 13, 2027**). Build for compliance now rather than retrofitting later.
- **Why it applies directly:** Visitor IP addresses, session identifiers, and browsing journeys linked to identifiable individuals can constitute personal data.
- **Required Platform Controls:**
  - Clear privacy disclosures & purpose-specific data collection notices
  - Consent management & opt-out gating before ad-network pixel dispatch
  - Configurable data retention limits & automated deletion mechanisms
  - User data export & deletion workflows
  - Strict multi-tenant customer data isolation & encrypted credential storage (Pixel/CAPI tokens)
  - Formal legal review of 180's data-processor / service-provider agreements
