# `180trafficdirector.pro` — Product & Engineering Architecture

> **Source:** Structured from `data.txt` | **Positioning:** Advertising Intelligence & Conversion Infrastructure Platform (*"One Tag. One Dashboard. One Advertising Intelligence System."*)

---

## 1. Five Core Platform Capabilities

1. **Visitor Intelligence**
   - Traffic source, landing page & navigation path
   - Page views, sessions, scroll depth, clicks & interactions
   - Browser/device metadata + lawful IP-derived coarse network/location signals
2. **Pixel Management**
   - One asynchronous tracking tag (`<script async>`) in `<head>`
   - Centralized pixel configuration, event mapping & live monitoring
3. **Conversion API (CAPI) Infrastructure**
   - Meta Pixel + server-side CAPI delivery
   - `event_id`-based browser/server deduplication
   - Event match quality (EMQ) diagnostics, delivery logs & failed-event retry queue
4. **Advertising Attribution**
   - Built-in dynamic UTM generator
   - Campaign-level & creative-level attribution
   - Source/medium comparisons & conversion reporting
5. **Compliant Traffic Management**
   - Campaign traffic routing & landing-page split testing
   - Performance-based routing & bot/fraud filtering
   - Policy-compliant destination management *(no review-evasion cloaking)*

---

## 2. One-Tag Technical Data Flow

```text
Customer's Website (<head> async tag)
        │
        ▼
180 Tracking SDK (consent-aware collection & session ID)
        ├──► Analytics Engine (sessions, scrolls, clicks, journeys, UTMs)
        ├──► Pixel Manager (browser event configuration & monitoring)
        ├──► CAPI Engine (server-side delivery, event_id dedup, retries)
        └──► Traffic Engine (rule-based routing & destination testing)
        │
        ▼
180trafficdirector.pro Dashboard (multi-client agency workspace & diagnostics)
```

---

## 3. Five Technical Realities (Engineering Non-Negotiables)

1. **"Tracks every event" ≠ "Tracks every visitor":** Ad blockers, script blocks, consent rejection, device switching, and early tab close happen. Separate *collected events*, *processed events*, *identified sessions*, *anonymous sessions*, and *attributed conversions*.
2. **IP addresses are NOT user identity:** Mobile carrier CGNAT shares IPs across thousands of users; Wi-Fi ↔ 5G switches change IPs mid-session. Use **first-party session IDs** + consented identifiers; reserve IP for geo/ASN bot defense.
3. **CAPI does not magically guarantee ROAS:** A `200 OK` API response does not prove high Event Match Quality or deduplication. Must implement `event_id` deduplication, accurate timestamps, `action_source`, hashed customer parameters (where permitted), retry queues, and delivery logs. *(Meta has reported an average 17.8% lower cost per result in a specific CAPI comparison—treat as context, not a universal guarantee.)*
4. **Do NOT send every internal analytics event to Meta:** Separate *internal UX/scroll events* from *ad conversion events* (`Lead`, `InitiateCheckout`, `Purchase`)—especially critical in sensitive health/finance verticals.
5. **Browser tag alone cannot see everything:** Payment gateways, UPI redirects, Shopify/WordPress checkouts, and external webhooks require **server-side/webhook integrations**. Never claim "paste one tag and zero testing is ever needed"—pair auto-setup with an **Integration Health Validator**.

---

## 4. Prioritized Engineering Roadmap (`P0` / `P1` `P2`)

| Priority | Feature | Why |
|---|---|---|
| **P0** | Reliable async tracking SDK | Foundation of all telemetry |
| **P0** | Event ingestion & processing pipeline | Core product reliability & margin control |
| **P0** | Pixel + Server CAPI integration | Primary commercial value driver |
| **P0** | `event_id` deduplication & delivery diagnostics | Customer trust & data accuracy |
| **P0** | Consent & DPDP privacy controls | Legal & platform survival |
| **P1** | Campaign & creative attribution | Agency differentiation |
| **P1** | Multi-client agency workspace & permissions | Core ICP moat (manage 20–50 clients seamlessly) |
| **P1** | Creative-level reporting & visitor journeys | Actionable CRO & media-buying insights |
| **P2** | Rule-based traffic routing & split testing | Advanced conversion optimization |
| **P2** | Advanced reporting & AI insights | Retention & higher-tier upsells |

---

## 5. Production Readiness Audit Checklist *(Verify Against Real Codebase)*

Before marketing `180trafficdirector.pro` publicly, verify in real production websites (not just UI mockups):
- [ ] Async tag installation & real-time visitor event ingestion under load
- [ ] Individual session tracking, navigation, clicks, and scroll-depth accuracy
- [ ] Pixel config + automatic browser event firing without duplicate hits
- [ ] Real server-side Meta CAPI delivery with `event_id` deduplication & retry logs
- [ ] Accurate campaign & creative UTM attribution across external checkouts/webhooks
- [ ] Multi-client workspace isolation, event metering & rate/cost controls
