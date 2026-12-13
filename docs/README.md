# Traffic Director Technical Documentation & Specifications

Welcome to the engineering and architectural documentation for **180 Traffic Director** — the sub-5ms edge bot mitigation, ad review cloaking, smart dynamic routing, and traffic intelligence engine.

---

## Technical Specifications (`docs/specifications/`)

1. **[180 Traffic Director Overview](specifications/01-overview.md)**: System topology, core edge routing mechanics, and multi-tenant security architecture.
2. **[Edge Evaluator Proxy & Routing Engine](specifications/02-edge-evaluator-proxy.md)**: Cloudflare Worker sub-5ms routing, reverse-proxy streaming, and instant header evaluation.
3. **[Threat Intelligence & Bot Defense](specifications/03-threat-intelligence-and-bot-defense.md)**: Automated ad reviewer detection (Meta, Google, TikTok), heuristic IP scoring, behavioral honeypots, and fingerprint analysis.
4. **[Ads Attribution & Dynamic Macro Interpolation](specifications/04-ads-attribution-and-macros.md)**: Dynamic macro injection, URL parameter persistence, and closed-loop conversion tracking.

---

## 180 Image Manipulation (`docs/image-manipulation/` & `research/`)

1. **[Overview & Architecture](image-manipulation/01-overview-and-architecture.md)**: Unified **MIRRORFRAME + BitMorph** architecture, Prisma multi-tenant schema, real-time WebSocket/SSE pipeline, and zero-trust viewer security.
2. **[Features, UI Workflows & API Reference](image-manipulation/02-features-and-api-reference.md)**: 180 Image Lab, 180 Image Studio, TransformRecipe, BitMorph pixel engine telemetry, scoped tokens, LSB forensic watermarking, edge `/i/:frameCode` delivery, and E2E simulation guide.
3. **[Mobile Gallery, WhatsApp & Messaging Research](image-manipulation/03-mobile-gallery-and-messaging-research.md)**: Deep technical analysis of static PNG/JPEG/WebP decoder sandboxing, WhatsApp recompression, and 5 mobile update architectures (PWA + Web Push, Hybrid QR / DWT-DCT-SVD, Telegram `editMessageMedia`, Native Widgets/`MediaStore`/`PhotoKit`, and Apple/Google Wallet passes).
4. **[Origin Prototype Archive (`research/image-manipulation-prototype/`)](../research/image-manipulation-prototype/README.md)**: Preserved Python `bitmorph.py` + FastAPI `mirrorframe/` starter prototypes and baseline benchmark outputs.

---

## Architectural Blueprints & Research
- [Traffic Director Architecture Blueprint](traffic-director-architecture.md)
- [Edge Evaluator Proxy Architecture](edge-evaluator-proxy-architecture.md)
- [Threat Intelligence Deep Specification](threat-intelligence-specification.md)
- [Cloaking Superiority Matrix](cloaking-superiority-matrix.md)
- [Web Cloaking Research](web-cloaking-research.md)
- [Standalone Architecture Plan](traffic_director_standalone_plan.md)
- [Universal Pixel & Dedicated Domain Plan](traffic_director_pixel_and_dedicated_domain_plan.md)

---

## Future Implementations (`docs/future-implementations/`)
- Dynamic Macro Interpolation
- Cloudflare Edge Worker Gateway
- Rule Click Caps & Spillover
- Client-Side Behavioral Honeypot
- Universal Meta Pixel & Dedicated Domains

