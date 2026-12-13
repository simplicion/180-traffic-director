# 180 Image Manipulation — Features, UI Workflows & API Reference

Complete engineering guide covering every production capability in **180 Image Lab**, **180 Image Studio**, **Live Zero-Trust Viewer**, **BitMorph Engine**, and **Edge Image Delivery**.

---

## 1. Feature Capabilities

### A. 180 Image Lab Hub (`/image-manipulation`)
- **Slide-Over Frame Creation Drawer:** Create persistent frames from PNG, JPEG, WebP, or SVG files with configurable **Access Mode**:
  - `token` — Scoped Token (zero-trust per-recipient links)
  - `geo_fenced` — Geo-Fenced Token (country whitelist checked at edge & viewer)
  - `public` — Public Edge Delivery
- **Frame Cards:** Displays `frameCode` (`MF-<16 digits>`), active/revoked status, current version (`vN`), live connected viewer count, pixel dimensions, **Open Studio**, one-click **Open in Live Viewer** (`Eye`), **Delete Frame**, and multi-format **Export**:
  - `PNG`, `JPEG`, `WebP` (client-converted snapshot via `convertPngBlobToFormat`)
  - `SVG` (browser-syncable frame carrying embedded fallback PNG, metadata `<mf:frame>`, and `#mf-live-sync`)

### B. 180 Image Studio (`/image-manipulation/studio`)
Organized into 4 workspaces with live pending preview and approval push:

1. **Remote Recipe & Redact (`recipe`)**
   - Upload raw replacement PNGs (`stage-upload`) or apply non-destructive `TransformRecipe` JSON (`stage-recipe`):
     - `crop` (`x, y, w, h` in `percent` or `px`) & `resize` (`width, height`)
     - `adjustments`: `brightness` (`-100..100`), `contrast` (`-100..100`), `saturation` (`-100..100`), `grayscale`, `invert`
     - `redactRegions`: `blur`, `pixelate`, or `solid` masking boxes with adjustable intensity/color
     - `watermark`: visible text badge (`bottom-right`, `bottom-left`, `top-right`, `top-left`, `center`)
     - `forensicLsb`: invisible `"MFWM"` LSB payload embedding (`bitDepth`: `1` or `2`)
   - **Staged Isolation:** Edits render into `pendingPngBase64` so live viewers remain untouched until **Approve Update** commits `ImageFrameVersion` `vN+1` and triggers real-time push.

2. **BitMorph Pixel & Bit-Plane Lab (`bitmorph`)**
   - **Modes:**
     - `permute` — Rearranges every 24-bit target pixel into the reference layout (brightness rank-matching + iterative swap refinement) so each target pixel is used at most once.
     - `bitplane` — Locks the top `keepBits` (`0..8`) MSBs of the reference image and embeds the target image in the lower `(8 - K)` LSB planes.
     - `both` — Executes `permute` followed by `bitplane`.
   - **Controls:** Reference Layout Image, Target Pixel Source, `Mode`, `Canvas Size` (`maxSide`), `Keep Bits K`, `Blend`, `Swap Rounds`, `Auto-Mask Subject` (`autoSegmentSubject`).
   - **Live Telemetry:** Returns `morphedBase64`, `sideBySideBase64`, optional `maskBase64`, `mseBefore`/`mseAfter`, `psnrBeforeDb`/`psnrAfterDb`, `bitsChangedPct`, `eachTargetPixelUsedAtMostOnce`, and per-pixel region samples. Supports direct **Stage into Frame** or **Create New Frame** from simulation output.

3. **Tokens, Edge & Forensic Decoder (`tokens`)**
   - **Scoped Recipient Tokens:** Issue labeled viewer tokens with optional `allowedCountries[]` and `expiresInHours`. Revoking an individual token closes its active WebSocket sessions with `4403` without affecting other recipients.
   - **Live Share Links:**
     - Live Viewer URL (`/viewer?frame=...&token=...`)
     - Edge Image CDN URL (`/i/:frameCode[.png]?token=...`)
     - WhatsApp / Social OpenGraph URL (`/api/public/frames/:frameCode/share?token=...`)
   - **Forensic LSB Decoder:** Upload a leaked lossless PNG to run `extractForensicLsb` (`decode-watermark`), validating the `"MFWM"` magic header + CRC32 checksum and matching the extracted `watermarkTag` to the exact recipient `ImageFrameToken`.

4. **Versions, Audit & Kill Switch (`versions`)**
   - Inspect immutable version history (`sha256`, dimensions, byte size, recipe, PSNR/MSE) and execute **Rollback** (`rollback/:version`, creating a new highest version snapshot from a historical version so monotonically increasing viewer versions stay valid).
   - **Global Kill Switch:** `revoke` switches frame status to `"revoked"`, closes all open WebSockets with `4403`, and switches `/i/:frameCode` + `#mf-live-sync` responses to a server-rendered blocked status PNG (`renderBlockedStatusPng` with header `X-Frame-Status: blocked`). `restore` reactivates the frame.
   - **Audit Ledger:** Logs `create`, `stage_upload`, `stage_recipe`, `approve`, `revoke`, `token_revoke`, `view`, `manifest`, `edge_serve`, `ws_connect`, and `watermark_decode`.

---

## 2. Backend API Reference

### Protected Management Endpoints (`/api/v1/image-manipulation/*`)
*Requires JWT auth (`protect` middleware); all operations scoped to `req.userId`.*

| Method & Path | Purpose |
|---|---|
| `GET /frames` | List all frames owned by the authenticated user |
| `POST /frames` | Create a new frame (`file` upload or `imageBase64`) -> generates unique `MF-<16-digit>` `frameCode` & `v1` |
| `GET /frames/:frameId` | Fetch full frame metadata, version history, tokens, and recent audit logs |
| `PATCH /frames/:frameId` | Update frame name, description, `accessMode`, `customDomain`, or `safeFallbackVersion` |
| `DELETE /frames/:frameId` | Permanently delete frame and cascade versions, tokens, and audit logs |
| `GET /frames/:frameId/svg` | Download frame SVG (`?mode=live` default includes `#mf-live-sync`, `?mode=passive` omits script) |
| `POST /frames/:frameId/viewer-session` | Mint or retrieve an owner-authorized viewer session token for launching `/viewer` |
| `POST /frames/:frameId/stage-upload` | Stage a raw uploaded image into `pendingPngBase64` (`HTTP 202`) |
| `POST /frames/:frameId/stage-recipe` | Execute a `TransformRecipe` (plus optional `reference` image for BitMorph) into pending (`HTTP 202`) |
| `GET /frames/:frameId/pending` | Stream raw pending PNG (`image/png`, `Cache-Control: no-store`) |
| `DELETE /frames/:frameId/pending` | Discard currently staged pending image/recipe |
| `POST /frames/:frameId/approve` | Promote pending PNG to immutable `vN+1` and push `image_updated` to WS + SSE peers |
| `POST /frames/:frameId/rollback/:version` | Restore historical `version` as a new live version and broadcast update |
| `POST /frames/:frameId/revoke` | Activate global kill-switch (`4403` close on all connected WebSockets) |
| `POST /frames/:frameId/restore` | Restore a revoked frame back to `"active"` |
| `POST /frames/:frameId/tokens` | Create a scoped recipient `ImageFrameToken` with unique `watermarkTag` |
| `POST /frames/:frameId/tokens/:tokenId/revoke` | Revoke one recipient token immediately (`4403` on matching WS peers) |
| `POST /frames/:frameId/decode-watermark` | Inspect lossless PNG for `"MFWM"` LSB payload and attribute recipient token |
| `POST /bitmorph/simulate` | Run standalone BitMorph benchmark (`reference` + `target`) returning preview images, metrics, and samples |

### Public Edge, Real-Time & Viewer Endpoints

| Protocol / Method & Path | Purpose |
|---|---|
| `GET /i/:frameCode` (also `/i/:frameCode.png`, `/api/public/frames/:frameCode/live.png`) | Context-aware dynamic PNG delivery (`Cache-Control: no-store, must-revalidate`, `ETag`, `X-Frame-Version`, `X-Image-SHA256`, optional `?wm=1` LSB watermark, `?w=&h=` scaling, `?live_svg=1`, crawler-safe fallback via `safeFallbackVersion`, geo-fence checks) |
| `GET /api/public/frames/:frameCode/share` | OpenGraph & Twitter meta-tag HTML page pointing `og:image` to live PNG and redirecting browsers to `/viewer` |
| `GET /api/public/frames/:frameCode/manifest` | JSON manifest returning `{ frame_id, version, sha256, image_url, status, timestamp }` |
| `GET /api/public/frames/:frameCode/content/:version` | Immutable binary PNG download (`Cache-Control: public, max-age=31536000, immutable`) verified by `/viewer` via SHA-256 |
| `GET /api/public/frames/:frameCode/stream` | Server-Sent Events (`text/event-stream`) fallback emitting `subscribed`, `image_updated`, `revoked`, and 20s keepalives |
| `POST /api/public/frames/validate-svg` | Server-side helper validating passive MIRRORFRAME SVG structure |
| `WS /ws/frames/:frameCode` | Real-time push channel requiring `{ type: "auth", token }` within 10s (`WS_AUTH_TIMEOUT_MS`); closes with `4401` (unauthorized), `4403` (revoked), or `4429` (rate-limited after 20 fails/60s/IP) |

---

## 3. Automated E2E Verification (`test_image_manipulation_e2e.ts`)

Run the end-to-end HTTP + WebSocket simulation suite against the backend package:

```bash
cd apps/backend
npx tsx scripts/test_image_manipulation_e2e.ts
```

Verified scenarios in `apps/backend/scripts/test_image_manipulation_e2e.ts`:
- Auth rejection (`HTTP 401`) & cross-user tenant isolation (`HTTP 404`)
- Passive + live SVG generation & XML security whitelist validation
- TransformRecipe redaction + BitMorph `bitplane`/`permute` simulation + pending staging -> approval push
- Real-time WebSocket auth (`{ type: "auth", token }`) and live `image_updated` delivery
- Edge delivery with `?wm=1` forensic LSB watermarking & CRC-verified `decode-watermark` attribution
- Per-recipient token revocation closing only the revoked recipient's socket (`4403`) while active recipients stay live
- Version rollback, global frame kill-switch (`blocked` status PNG on `/i/:frameCode`), full delete, and 16-digit non-reused frame ID enforcement
