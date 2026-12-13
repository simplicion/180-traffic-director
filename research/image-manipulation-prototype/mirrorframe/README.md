# MIRRORFRAME — Remote Dynamic Image System

A MIRRORFRAME **SVG** is a persistent, uniquely identified image frame. It carries a Frame ID, the original
picture (as an offline fallback) and a read-only access token. The **MIRRORFRAME Viewer** connects that frame to
server-side image state, so the owner can change the picture remotely while recipients keep using the *same,
unchanged SVG file*.

```
 OWNER ──► DASHBOARD ──upload/approve──► FASTAPI ──► SQLite + versioned images on disk
                                            │
                                   WebSocket "image_updated" (version + hash only)
                                            ▼
                         RECIPIENT VIEWERS ── HTTPS GET new version ─► verify SHA-256 ─► swap image
```

## Quick start (Windows / Linux / macOS, Python 3.11+)

```bash
cd mirrorframe
pip install -r requirements.txt
python -m playwright install chromium        # only needed for the browser tests / demo

uvicorn backend.main:app --port 8000         # then open http://127.0.0.1:8000/dashboard
```

1. Open `/dashboard`, **Register**, **Log in**.
2. Choose an image → **Create MIRRORFRAME & generate SVG** → **Download SVG** (`MF-000001.svg`).
3. Send the SVG to someone. They open `/viewer` and drop the file in (or you give them the **Viewer link**).
4. Pick a replacement image → **Upload replacement** → check the preview → **Approve update**.
   Every connected viewer switches to the new image by itself; the SVG file never changes.

## Configuration (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `MF_PUBLIC_URL` | `http://127.0.0.1:8000` | Public base URL; written into each new SVG as the viewer reference. **Set to your `https://` URL in production.** |
| `MF_DATA_DIR` | `./storage` | SQLite file + image versions |
| `MF_ALLOW_REGISTRATION` | `true` | Set `false` after creating your owner account(s) |
| `MF_MAX_UPLOAD_BYTES` | 10 MB | Upload size limit |
| `MF_MAX_IMAGE_PIXELS` / `MF_MAX_IMAGE_SIDE` | 40 M / 4096 | Decompression-bomb guard / auto-downscale |
| `MF_SESSION_TTL` | 12 h | Owner session lifetime |
| `MF_RATE_LOGIN` / `MF_RATE_UPLOAD` | 10 / 30 per min per IP | Rate limits |
| `MF_CORS_ORIGINS` | none | Comma-separated origins allowed to call the API from a viewer hosted elsewhere |

## Project layout

```
mirrorframe/
├── backend/
│   ├── main.py              FastAPI app, routes, WebSocket endpoint, security headers
│   ├── config.py            settings
│   ├── database.py          SQLite schema + transactions
│   ├── models.py            request/response schemas
│   ├── authentication.py    owner accounts/sessions (scrypt), viewer tokens (hashed), rate limiter
│   ├── frame_service.py     create / stage / approve / revoke, versioned storage
│   ├── image_service.py     validation + decode & re-encode to PNG
│   ├── svg_generator.py     builds the passive SVG (ElementTree, escaped)
│   └── websocket_manager.py per-frame fan-out (Redis seam documented inside)
├── frontend/                dashboard.html/js, viewer.html/js, styles.css  (no inline JS/CSS — CSP)
├── storage/frames/          MF-xxxxxx/{v1.png, v2.png, ..., MF-xxxxxx.svg, pending.png}
└── tests/
    ├── test_api.py          Test A, D, F (API)            31 tests
    ├── test_ws.py           Test C/D/F (WebSocket)        18 tests
    ├── e2e/test_browser.py  Test B, C, D, E, F in Chromium 28 tests
    ├── demo_bear_to_panda.py   live two-viewer demo + screenshots
    └── simulate_clients.py     N-viewer fan-out simulation
```

## Tests and simulations

```bash
python -m pytest                       # everything: 77 tests (~35 s)
python -m pytest --ignore=tests/e2e    # no browser needed
python -m pytest tests/e2e             # real server + real Chromium sessions

python -m tests.demo_bear_to_panda     # bear -> panda with two viewers, writes demo_output/
python -m tests.simulate_clients --frames 5 --viewers 40 --updates 4   # 200 viewers
```

| Spec test | Where | What it proves |
|---|---|---|
| A Frame creation | `test_api.py` | SVG generated, fallback PNG embedded, unique sequential IDs, no scripts, metadata escaped |
| B Viewer init | `e2e` `test_b_*` | Bear shows from the file immediately, viewer goes `live`; hosted link works too |
| C Live replacement | `e2e` `test_c_*` | Dashboard UI → two separate browser sessions switch bear→panda, SVG byte-identical afterwards |
| D Versions | `test_api.py`, `e2e` `test_d_*` | Versions increment, old versions immutable; replayed/stale/duplicate/foreign events ignored; tampered or non-PNG downloads rejected, then the good copy is applied |
| E Offline | `e2e` `test_e_*` | Offline keeps the cached image, reconnect catches up; cached v2 beats the SVG's v1; fallback with no cache; dropped socket auto-reconnects |
| F Security | all three | Unauthenticated/foreign/viewer-token writes rejected; bad WebSocket auth; 13 malicious SVG variants rejected with nothing executed; revoke; rate limits; CSP |

I checked that the key client tests actually bite by temporarily breaking the viewer (skipping the hash check,
dropping the version check, disabling the SVG whitelist): each mutation made the matching tests fail.

## API

Auth header: `Authorization: Bearer <token>` (owner session token or per-frame viewer token).

| Method & path | Who | Notes |
|---|---|---|
| `POST /api/auth/register` `{username,password}` | public (can be disabled) | 8+ char password, scrypt-hashed |
| `POST /api/auth/login` → `{token}` · `POST /api/auth/logout` · `GET /api/auth/me` | owner | |
| `POST /api/frames` (multipart `file`) | owner | → `{frame_id, version:1, svg_download_url}` |
| `GET /api/frames` | owner | own frames + `has_pending` |
| `GET /api/frames/{id}/svg` | owner | the original SVG, never regenerated |
| `GET /api/frames/{id}/manifest` | viewer or owner | `{frame_id, version, image_url, sha256}` |
| `GET /api/frames/{id}/content/{version}` | viewer or owner | approved versions only; immutable, cacheable |
| `POST /api/frames/{id}/upload` (multipart `file`) | owner | stages a *pending* replacement (202) |
| `GET/DELETE /api/frames/{id}/pending` | owner | preview / discard pending |
| `POST /api/frames/{id}/approve` | owner | validates, writes new immutable version, bumps version, notifies viewers |
| `POST /api/frames/{id}/revoke` | owner | revokes all viewer tokens, disconnects viewers |
| `WS /ws/frames/{id}` | viewer | first message `{"type":"auth","token":"…"}`; server replies `{"event":"subscribed","version":N}`; then `{"event":"image_updated","frame_id","version","image_url","sha256"}` or `{"event":"revoked"}`. Close codes: 4401 bad auth, 4403 revoked, 4429 too many bad attempts |

Interactive docs: `/docs`.

## Security model

* **Roles:** owner (session token) can create/replace/approve/revoke. A viewer token is read-only and scoped to one frame.
  Anyone holding the SVG (and so its token) can view that frame — by design for the MVP.
* Viewer tokens are 256-bit random values stored **hashed**; passwords are salted scrypt; nothing secret except the
  read-only token is ever placed in an SVG. The WebSocket token is sent in the first message, not the URL.
* Uploads are size-limited, decoded fully, **re-encoded to PNG** (metadata and trailing payloads dropped), dimension-capped.
  SVG/PDF/HTML uploads are rejected.
* The generated SVG contains no scripts. The viewer parses imported SVGs as data with a strict element whitelist
  (`svg,title,metadata,mf:frame,image`), rejects `on*`/`style`/external or `javascript:` links, DOCTYPE/ENTITY,
  multiple images and malformed IDs/tokens — and never inserts the file into the page.
* The viewer only contacts **trusted servers** (its own origin, plus origins you add). Update URLs must be the exact
  same-server path for that frame/version. New images are applied only after content-type, PNG signature, **SHA-256**
  and decode checks.
* CSP (`script-src 'self'`, no inline script/style), `nosniff`, `no-referrer`. Rate limits on login/register/upload and
  failed WebSocket handshakes.

## Deployment (Linux, HTTPS/WSS)

```bash
# 1. app
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
export MF_PUBLIC_URL=https://frames.example.com MF_DATA_DIR=/var/lib/mirrorframe MF_ALLOW_REGISTRATION=false
# create the owner once (before disabling registration):  MF_ALLOW_REGISTRATION=true ... then POST /api/auth/register
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1
```

Caddy (automatic TLS, WebSockets work out of the box):

```
frames.example.com {
    reverse_proxy 127.0.0.1:8000
}
```

nginx needs `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_http_version 1.1;`
on the `/ws/` location. Run uvicorn under systemd (`Restart=always`) and back up `MF_DATA_DIR`
(SQLite file + `frames/`). Keep a **single** worker until Redis is added (see below).
`--proxy-headers` matters: the rate limiter keys on the client IP.

**Scaling later:** every notification goes through `ConnectionManager.publish()`. To run several instances, publish
to Redis channel `mf:<frame_id>` there and have each instance subscribe and call `deliver()`; swap the in-memory
rate limiter for Redis at the same time. Nothing else changes.

## Known limits (MVP)

* One server process (in-memory connections and rate limiter); Redis is a documented seam, not implemented.
* Revocation is per frame (all viewers), not per recipient; there is one token per frame.
* A `.svg` opened directly in a normal browser/image app shows the static fallback only — live updates need the Viewer.
* Image hash verification needs a secure context (HTTPS, or `localhost`).
* Tested on Windows with Chromium; deployment with two devices on different networks has to be done on your server.
