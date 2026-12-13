# Image Manipulation Origin Prototype (`BitMorph` + `MIRRORFRAME`)

> **Preserved Research Baseline:** These two standalone Python prototypes are the exact starting codebase from which **180 Image Lab & Studio** (`@workspace/image-manipulation`) was designed and built.

---

## 1. Origin Components

### A. BitMorph — Pixel Permutation & Bit-Plane Engine
- **Files:**
  - `bitmorph.py`: CLI + core NumPy/OpenCV/Pillow manipulation algorithms
  - `app.py`: Streamlit interactive UI (`streamlit run app.py`)
  - `requirements.txt`: Python dependencies (`numpy`, `pillow`, `pandas`, `openpyxl`, `opencv-python-headless`, `streamlit`)
  - `test_bear.png`, `test_elephant.png`: Reference/target visual test fixtures
  - `output/`: Sample benchmark outputs (`summary.csv`, `morphed.png`, `side_by_side.png`, `mask.png`)
- **Supported Modes:**
  - `permute`: Rank-matches target brightness to the reference layout and runs randomized pair-swap refinement (`permute_pixels`) so every 24-bit target pixel is reused at most once (`--auto-mask` restricts edits via OpenCV GrabCut `auto_mask`).
  - `bitplane`: Merges top `K` MSB bit-planes of the reference with the low `(8 - K)` LSB bit-planes of the target (`bitplane_merge`).
  - `both`: Runs `permute_pixels` followed by `bitplane_merge`.
- **Recorded Baseline Benchmark (`output/summary.csv`):**
  - Mode: `both` (`keep_bits = 4`, `reference blend weight = 0.0`)
  - Canvas: `293 x 220` (`64,460` total pixels; `26,090` subject mask pixels)
  - PSNR progression: `4.698 dB` (before) -> `35.356 dB` (after)
  - MSE progression: `22044.84` (before) -> `18.944` (after)
  - Strict 1-to-1 pixel conservation: `each target pixel used at most once = True`

*Note: Multi-MB per-pixel telemetry files (`comparison.csv` / `comparison.xlsx`) are excluded from Git tracking and can be regenerated anytime via `python bitmorph.py ... --xlsx`.*

---

### B. MIRRORFRAME — Remote Dynamic SVG Frame Prototype (`./mirrorframe/`)
- **Files:**
  - [`mirrorframe/README.md`](./mirrorframe/README.md): Full prototype quick-start, API table, and verification summary
  - `mirrorframe/backend/`: FastAPI (`main.py`), SQLite persistence (`database.py`), frame lifecycle (`frame_service.py`), PNG normalization (`image_service.py`), passive SVG packaging (`svg_generator.py`), WebSocket manager (`websocket_manager.py`), scrypt/token auth (`authentication.py`)
  - `mirrorframe/frontend/`: Owner dashboard (`dashboard.html`/`dashboard.js`) and Zero-Trust viewer (`viewer.html`/`viewer.js` using strict XML element/attribute whitelist, SHA-256 hash verification, `Image.decode()`, and IndexedDB caching)
  - `mirrorframe/tests/`: 77 automated API, WebSocket, and Playwright Chromium E2E tests plus `demo_bear_to_panda.py` and `simulate_clients.py`
  - `mirrorframe/demo_output/`: Captured E2E proof screenshots and sample `MF-000001.svg`

---

## 2. How This Evolved Into Production (`180 Image Lab & Studio`)

The production system inside **180 Traffic Director** merged and hardened both prototypes:

1. **Unified Engine (`@workspace/image-manipulation`)**: Ported pure-TypeScript BitMorph (`bitmorph-engine.service.ts`), PNG IHDR/IDAT/CRC32 codec & SVG validator (`png-codec.service.ts`), real-time WebSocket/SSE fan-out (`frame-realtime.service.ts`), and transactional Prisma service (`frame.service.ts`).
2. **Multi-Tenant PostgreSQL + Isolation**: Replaced SQLite & local files with Prisma models (`ImageFrame`, `ImageFrameVersion`, `ImageFrameToken`, `ImageFrameAuditLog`) strictly isolated by `userId`.
3. **Production Upgrades Beyond the Prototype**:
   - Collision-free **16-digit monotonic/non-reused `MF-<16-digit>` frame IDs** (deleted IDs are never reassigned)
   - Staged **Non-Destructive Transform Recipes** (crop, resize, adjustments, privacy blur/pixelate/solid redaction, visible badges) + immutable version rollback
   - Per-recipient **scoped & geo-fenced tokens** + **invisible `"MFWM"` LSB forensic watermarking** (`decode-watermark`)
   - Live browser `.svg` sync (`#mf-live-sync`), multi-format static exports (`PNG`, `JPEG`, `WebP`, `SVG`), crawler-safe `/i/:frameCode` edge delivery, and WhatsApp OpenGraph share pages (`/api/public/frames/:frameCode/share`).

See [`../../docs/image-manipulation/01-overview-and-architecture.md`](../../docs/image-manipulation/01-overview-and-architecture.md) for complete production documentation.
