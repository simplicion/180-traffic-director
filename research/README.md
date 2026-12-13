# 180 Traffic Director — Research & Origin Prototypes

This directory preserves the original research notes, proof-of-concept prototypes, and baseline benchmarks from which production modules in **180 Traffic Director** were engineered.

## Contents

### 1. [Image Manipulation Origin Prototype](./image-manipulation-prototype/README.md)
*Original standalone Python & FastAPI prototypes (**BitMorph** + **MIRRORFRAME**) prior to production unification into [`@workspace/image-manipulation`](../packages/image-manipulation/src/index.ts).*

- **`bitmorph.py` & `app.py`**: Original Python/NumPy/OpenCV pixel permutation (`permute`), bit-plane merging (`bitplane`), hybrid (`both`), GrabCut subject segmentation (`auto_mask`), and Streamlit demo UI.
- **`mirrorframe/`**: Original FastAPI + SQLite + local-disk + WebSocket dynamic SVG frame system, zero-trust client viewer (`frontend/viewer.js`), two-viewer demonstration proof (`demo_output/bear_to_panda_proof.png`), and 77-test pytest/Playwright verification suite.
- **`output/`**: Baseline metric run (`summary.csv` — 293×220 canvas reaching `35.356 dB` PSNR in `both` mode with `each target pixel used at most once = True`).

## Production Documentation

For the production TypeScript, Prisma/PostgreSQL, Express, WebSocket/SSE, Edge CDN, and Next.js **180 Image Lab & Studio** built from this research, see:

- [Overview & System Architecture](../docs/image-manipulation/01-overview-and-architecture.md)
- [Features, Endpoints & Verification Reference](../docs/image-manipulation/02-features-and-api-reference.md)
- [Mobile Gallery, WhatsApp & Messaging Research](../docs/image-manipulation/03-mobile-gallery-and-messaging-research.md)
