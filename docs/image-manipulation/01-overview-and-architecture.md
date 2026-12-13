# 180 Image Manipulation — Architecture & System Overview

**180 Image Lab & Studio** unifies **MIRRORFRAME** (persistent frame identity, cryptographic integrity verification, live WebSocket/SSE push, and remote kill-switch) with **BitMorph** (1-to-1 pixel permutation, bit-plane merging, subject auto-masking, and forensic LSB watermarking) inside the **180 Traffic Director** platform.

---

## 1. Origin & Evolution

The architecture originated from two standalone Python research prototypes preserved in [`research/image-manipulation-prototype/`](../../research/image-manipulation-prototype/README.md):
- **BitMorph** (`bitmorph.py`, `app.py`) — Pixel/bit-plane manipulation & telemetry engine
- **MIRRORFRAME** (`mirrorframe/`) — FastAPI + WebSocket dynamic `.svg` frame system

Those isolated prototypes were re-engineered into a unified, multi-tenant TypeScript/Prisma/Express/Next.js architecture backed by PostgreSQL (`@workspace/db`).

---

## 2. Repository Package & Application Map

| Layer | Location | Responsibility |
|---|---|---|
| **Core Domain Engine** | `packages/image-manipulation/src/` | Pure TypeScript codecs, transforms, real-time sockets, and frame state machine |
| └─ Codec & SVG Security | `png-codec.service.ts` | PNG parser/encoder (`IHDR`/`IDAT`/`IEND`/CRC32 stripping metadata), `fitContainPng`, `renderBlockedStatusPng`, `buildFrameSvg`, `parseAndValidateFrameSvg` |
| └─ BitMorph & Recipes | `bitmorph-engine.service.ts` | `permute`, `bitplane`, `both`, `autoSegmentSubject`, PSNR/MSE telemetry, `applyTransformRecipe`, `"MFWM"` LSB watermark embed/extract |
| └─ Real-Time Manager | `frame-realtime.service.ts` | RFC 6455 WebSocket upgrade server (`/ws/frames/:frameCode`), SSE stream registry, IP auth rate-limiting, `4401`/`4403`/`4429` close codes |
| └─ Frame Service | `frame.service.ts` | Transactional CRUD (`withFrameLock`), 16-digit ID generator, staged upload/recipe workflow, token scoping, audit logging, edge serving |
| └─ Shared Contracts | `types.ts` | `TransformRecipe`, `RedactRegion`, `BitMorphMetrics`, `ParsedMirrorFrameSvg`, WS event contracts |
| **Database Schema** | `packages/db/prisma/schema.prisma` | `ImageFrame`, `ImageFrameVersion`, `ImageFrameToken`, `ImageFrameAuditLog` (`@@index([userId])`) |
| **Backend API & Edge** | `apps/backend/server.ts` + `apps/backend/src/image-manipulation/` | Protected management routes (`/api/v1/image-manipulation/*`), public manifest/content/SSE/share routes (`/api/public/frames/*`), edge image CDN (`/i/:frameCode`) |
| **Frontend UI** | `apps/frontend/app/(platform)/(traffic-director-app)/image-manipulation/` | **180 Image Lab** hub (`page.tsx`), **180 Image Studio** (`studio/page.tsx`) |
| **Public Viewer** | `apps/frontend/app/viewer/page.tsx` + `apps/frontend/lib/image-manipulation.ts` | Standalone Zero-Trust live viewer with XML whitelist parser, Web Crypto SHA-256 verification, IndexedDB offline cache, and WebSocket auto-reconnect |
| **E2E Verification** | `apps/backend/scripts/test_image_manipulation_e2e.ts` | Automated HTTP + WebSocket simulation suite covering isolation, transforms, BitMorph, LSB decode, revocations, rollback, and delete ID non-reuse |

---

## 3. Data Model (`packages/db/prisma/schema.prisma`)

```
User (1) ───────< ImageFrame (N)
                     ├── frameCode: String @unique   // "MF-" + 16 digits (never reused after delete)
                     ├── userId: String              // Strictly scoped on all owner queries
                     ├── status: "active" | "revoked"
                     ├── currentVersion: Int
                     ├── accessMode: "token" | "public" | "geo_fenced"
                     ├── safeFallbackVersion: Int
                     ├── pendingPngBase64 / pendingSha256 / pendingRecipe / pendingMetrics
                     │
                     ├──< ImageFrameVersion (immutable snapshots v1, v2, ...)
                     │      ├── version, sha256, width, height, byteSize
                     │      ├── pngBase64, recipeJson, psnrDb, mse, bitsChangedPct
                     │
                     ├──< ImageFrameToken (per-recipient scoped credentials)
                     │      ├── tokenHash @unique, tokenPreview, watermarkTag
                     │      ├── allowedCountries[], expiresAt, isRevoked, viewCount
                     │
                     └──< ImageFrameAuditLog (telemetry & forensic ledger)
                            └── eventType, ipAddress, country, userAgent, versionServed, watermarkTag
```

---

## 4. End-to-End Lifecycle Architecture

```
  OWNER (180 Image Studio)
     │
     ├─► 1. Create Frame (PNG/JPEG/WebP/SVG normalized -> clean PNG v1 + MF-16-digit ID)
     ├─► 2. Stage Change (Raw Upload, TransformRecipe, Redactions, or BitMorph transform)
     │        └─► Stored isolated in ImageFrame.pendingPngBase64 (recipients still see live vN)
     ├─► 3. Approve Update
     │        ├─► Creates immutable ImageFrameVersion (vN+1) + SHA-256 digest
     │        └─► Broadcasts { event: "image_updated", version, sha256 } via WS + SSE
     │
  RECIPIENTS & EDGE DELIVERY
     ├─► Web Viewer (/viewer?frame=...&token=...)
     │        └─► Verifies manifest + PNG signature + SHA-256 + Image.decode() -> updates live & caches in IndexedDB
     ├─► Live Browser SVG (<frameCode>.svg)
     │        └─► Displays embedded fallback PNG immediately; #mf-live-sync upgrades #live-image via manifest/WS
     └─► Edge Endpoint (/i/:frameCode[.png]) & WhatsApp OpenGraph (/api/public/frames/:frameCode/share)
              └─► Evaluates token/geo/crawler status, embeds per-recipient LSB watermark if ?wm=1, serves no-store PNG
```

---

## 5. Security & Isolation Guarantees

1. **Tenant (`userId`) Isolation:** All management endpoints extract `userId` from verified JWT auth (`protect` middleware) and reject cross-tenant or unauthenticated requests (`401`/`403`/`404`).
2. **Decompression-Bomb & Payload Sanitization:** Every uploaded image is decoded and re-encoded into canonical 8-bit RGBA PNG (`encodePng`), stripping arbitrary EXIF/XMP/tEXt/ancillary chunks and trailing payloads.
3. **Zero-Trust Viewer Parsing (`viewer.js` / `parseMirrorFrameSvgClient`):** Imported SVGs are validated in-browser with `DOMParser` against a strict element/attribute whitelist (rejecting `<!DOCTYPE>`, `<!ENTITY>`, `on*` handlers, inline `style`, `javascript:` URIs, external scripts, and untrusted origins).
4. **Immutable Content Addressing & Tamper Detection:** Downloads verify `\x89PNG` magic bytes and `crypto.subtle.digest('SHA-256', buf)` against the manifest digest before decoding.
5. **Collision-Free Frame Identifiers:** Frame codes use `MF-` followed by 16 digits (`/^MF-\d{16}$/`) and deleted IDs are never reassigned.
