# Research Report: Remote Image Updates on Phone Galleries & Messaging Apps

**Date:** 2026-12-13  
**Scope:** Solving the static-file limitation when `MF-*` images are exported as PNG/JPEG/WebP, saved to iOS Photos / Android Gallery, or forwarded via WhatsApp.

---

## 1. Problem Statement

**180 Image Lab** already supports instant remote updates in two environments:
1. **`/viewer`** (WebSocket + SSE + IndexedDB offline cache + SHA-256 verification)
2. **Downloaded `.svg` opened directly in a web browser** (`#mf-live-sync` polls `/manifest` & connects over WebSocket to swap `#live-image`)

However, when users export or forward standard raster files (**PNG, JPEG, WebP**) or share images on **WhatsApp**:
1. WhatsApp rejects `.svg` files as unsupported attachments.
2. When a PNG/JPEG/WebP file is saved to an **iOS Photos** or **Android Gallery** album—or sent inside a WhatsApp chat—updating the frame in **180 Image Studio** does **not** update the already-saved photo on the phone or inside the existing WhatsApp message bubble.

This document records the technical root causes and the 5 verified architectures capable of solving remote updates/verification on mobile phones.

---

## 2. Verified Platform Constraints (Hard Boundaries)

### A. OS Photo Decoders Cannot Trigger Network Requests
Neither **iOS Photos** nor **Android Gallery** can execute network fetches when opening a standalone `.png`, `.jpg`, or `.webp` file:
* **Data vs. Execution:** Pixel arrays and metadata containers (`EXIF`, `XMP`, `ICC`) are passive structured data—not executable scripts or URI fetch instructions. Modern secure image parsers ignore external schema URIs to prevent SSRF and data leaks.
* **Kernel & Sandbox Isolation:**
  * **iOS (`ImageIO` / `MediaToolbox`):** Media parsing executes inside locked-down daemon/extension sandboxes with outbound network sockets restricted by seatbelt policies.
  * **Android (`mediaserver` / `media.extractor`):** Media codecs execute inside isolated system processes where SELinux policies block unprivileged `inet` socket creation.

### B. WhatsApp Destroys In-Place Updates, Metadata & Spatial LSB Watermarks
* **Immutable Media Assets:** Once an image is sent on WhatsApp, Meta's servers store and serve an independent compressed copy (`mmg.whatsapp.net` / local device cache). Neither the mobile client nor the official **WhatsApp Cloud API** provides any `PUT` / `PATCH` / media-swap endpoint to replace an already-sent image in place—the only supported programmatic action is sending a new follow-up message.
* **Destructive Recompression Pipeline:** WhatsApp applies dimension downscaling, `4:2:0` chroma subsampling, EXIF/C2PA metadata stripping, and lossy JPEG/WebP quantization. Any spatial **LSB (`MFWM`)** watermark bits embedded in a lossless PNG are wiped out as soon as the image passes through WhatsApp compression.

---

## 3. Five Viable Solutions for Mobile & Messaging (Comparative Analysis)

| Architecture | Updates After Share? | Survives Gallery / Offline? | Works Without App Store? | WhatsApp Compatible? | Key OS / Platform Mechanism |
|---|---|---|---|---|---|
| **A. Installable PWA + Web Push** | **Yes** (live sync via SW/WS) | **Yes** (Cache API + IndexedDB) | **Yes** (1-tap Add to Home Screen) | Via `/share` OpenGraph link | Service Worker, Web Push API, IndexedDB |
| **B. Hybrid QR + Robust DWT-DCT-SVD** | **Check/Verify & Jump to Live** | **Yes** (status check on scan/upload) | **Yes** | **Yes** (frequency-domain survives JPEG) | Live Text / Google Lens QR + DWT-DCT-SVD + Sync |
| **C. Telegram Live Media Bot** | **Yes (True In-Chat Swap)** | Uses Telegram cloud cache | **Yes** (uses Telegram client) | N/A (Telegram instead of WhatsApp) | Telegram Bot API `editMessageMedia` |
| **D. Native Companion App + Widgets** | **Yes (Home Screen & Owned Files)** | **Yes** (local file replacement) | **No** (App Store / Play Store APK) | Companion pulls updates directly | iOS `WidgetKit` / `PhotoKit`; Android `AppWidget` / `MediaStore` |
| **E. Apple / Google Wallet Passes** | **Yes (Lock-Screen / Card Update)** | **Yes** (native OS Wallet store) | **Yes** (built into iOS & Android) | Share `.pkpass` / Save link | APNs silent push (`webServiceURL`); Google Wallet REST `PATCH` |

---

## 4. Technical Design Blueprints for 180 Image Lab

### Solution A: Installable **"180 Live Frame"** PWA + Web Push *(Recommended Phase 1)*
Upgrade [`/viewer`](../../apps/frontend/app/viewer/page.tsx) into a full **Progressive Web App (PWA)**:
1. Serve a dynamic per-frame or global Web App Manifest (`manifest.webmanifest`) so iOS Safari and Android Chrome prompt **Install App / Add to Home Screen**.
2. Register a Service Worker paired with the existing `mirrorFrameIdb` IndexedDB store and Cache Storage API:
   - **Android:** Web Push + Background Sync wake up the Service Worker to fetch and cache `vN+1` PNG bytes even before the user opens the frame.
   - **iOS:** Requires explicit "Add to Home Screen" for Web Push delivery; background execution is battery-throttled by WebKit, so the PWA refreshes immediately on tap/open or push activation.
3. **Why it wins:** Zero App Store review, keeps high-trust SHA-256 verification and instant kill-switch (`4403`), and feels identical to a dedicated photo card on the user's phone.

### Solution B: Self-Identifying Static Exports + WhatsApp-Resilient Watermarking
For workflows where recipients still save static `.png`/`.jpg`/`.webp` files or forward images inside WhatsApp chats:
1. **Optional Corner Live-Sync Micro-QR Badge:** Add an export toggle (`"Embed Live Verification QR"`) that stamps a compact, stylized corner QR linking to `https://180trafficdirector.pro/viewer?frame=...&token=...`. Both **iOS Photos (Live Text)** and **Android Gallery (Google Lens)** detect QR codes natively inside static screenshots, giving the user a 1-tap **"Open Latest Live Version / Check Revoked Status"** action directly from their gallery.
2. **Upgrade Fragile LSB to Hybrid DWT-DCT-SVD + Sync Watermarking:**
   - Replace or pair spatial `"MFWM"` LSB embedding (`bitmorph-engine.service.ts`) with a transform-domain **DWT (`LL`/`HL`/`LH`) + DCT mid-frequency + SVD singular-value** watermark combined with spread-spectrum redundancy and geometric resynchronization markers.
   - **Why:** Unlike spatial LSB, DWT-DCT-SVD survives `4:2:0` subsampling, dimension scaling, and lossy JPEG/WebP recompression when photos are shared through WhatsApp or Instagram.
   - **C2PA Optional Sidecar:** Optionally embed Content Credentials metadata alongside cloud manifest lookup for cryptographic version history where metadata isn't stripped.

### Solution C: Telegram `editMessageMedia` Live Channel Webhook
Where recipients receive visuals over Telegram instead of WhatsApp:
- Store `{ chatId, messageId, frameId, tokenId }` bindings when dispatching via a connected Telegram Bot.
- On `ImageFrameService.approvePending()` or `rollbackToVersion()`, trigger `editMessageMedia` with `InputMediaPhoto` pointing to `/i/:frameCode.png?v=N&token=...` (or uploaded PNG bytes).
- **Result:** The photo inside the recipient's existing Telegram chat history mutates live to the new version in place—no duplicate messages.

### Solution D: Native Mobile Companion (`PhotoKit` / `MediaStore`) + Home Screen Widgets
Required only if an enterprise deployment must **physically overwrite gallery binaries or pin live updating imagery on the phone home screen**:
- **Home Screen Widgets:**
  - **iOS (`WidgetKit`):** Cache downloaded PNGs in an App Group container; silent APNs pushes invoke `WidgetCenter.shared.reloadTimelines()` to bypass timeline budget throttling.
  - **Android (`AppWidget`):** `WorkManager` / FCM pushes render resized bitmaps via `RemoteViews` (`setImageViewBitmap`, mindful of IPC `TransactionTooLargeException` sizing limits).
- **Direct Gallery File Replacement:**
  - **Android (`MediaStore` Scoped Storage):** Apps retain silent overwrite capability (`ContentResolver.openOutputStream(uri, "wt")`) **only for files created by that app itself** (modifying foreign files triggers a `RecoverableSecurityException` user prompt).
  - **iOS (`PhotoKit`):** Requires `NSPhotoLibraryUsageDescription` consent (`PHAssetChangeRequest` + `PHContentEditingOutput`); silent background execution is strictly time-limited by iOS, so updates apply reliably only when foregrounded or via local notification prompt.

### Solution E: Apple Wallet (`.pkpass`) & Google Wallet Dynamic Passes
Ideal when **180 Image Lab** frames represent tickets, VIP cards, discount vouchers, verification badges, or offer passes:
- **Apple Wallet:** Server generates a cryptographically signed `.pkpass` bundle with `webServiceURL`. Updating the frame sends a silent APNs push, prompting iOS Wallet to pull a freshly signed `.pkpass` containing the new strip/logo PNG offline.
- **Google Wallet:** Backend invokes Google Wallet REST `UPDATE`/`PATCH` to swap hero/logo image URLs pointing to `/i/:frameCode.png` and optionally fires `TEXT_AND_NOTIFY` lock-screen updates via the Add Message API.

---

## 5. Recommended Next Implementation Order

1. **Immediate (High ROI, Web-Native):** Build **Solution A (PWA Live Frame + Web Push)** + **Solution B Part 1 (Optional Live-Verify Corner QR Badge on PNG/JPEG/WebP exports)**.
2. **Short-Term (Messaging Automation):** Build **Solution C (Telegram `editMessageMedia` Live Channel)** alongside automated **WhatsApp Share OpenGraph cards**.
3. **Advanced Steganography / Mobile:** Upgrade `bitmorph-engine.service.ts` with **DWT-DCT-SVD** WhatsApp-resilient watermarking and/or **Apple/Google Wallet** pass exporters depending on customer use case.
