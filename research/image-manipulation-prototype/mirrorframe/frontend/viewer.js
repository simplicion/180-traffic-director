/* MIRRORFRAME Viewer.
 *
 * - Imports a MIRRORFRAME .svg *as data*: the file is parsed, validated against a strict whitelist and
 *   never inserted into the page, so nothing inside it can execute.
 * - Shows the embedded fallback image immediately, then connects (WebSocket) to the frame's server.
 * - On "image_updated" it downloads the new version over HTTPS, verifies type + SHA-256 + decodability,
 *   and only then swaps the picture. Verified images are cached in IndexedDB for offline use.
 */
(() => {
  "use strict";

  // ---- constants --------------------------------------------------------------------------
  const MF_NS = "https://mirrorframe.example/schema";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const MAX_SVG_CHARS = 30 * 1024 * 1024;
  const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
  const FRAME_ID_RE = /^MF-\d{6,12}$/;
  const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;
  const SHA_RE = /^[0-9a-f]{64}$/;
  const PNG_B64_PREFIX = "data:image/png;base64,";
  const ALLOWED_ELEMENTS = new Set([
    `${SVG_NS}|svg`, `${SVG_NS}|title`, `${SVG_NS}|metadata`, `${SVG_NS}|image`, `${MF_NS}|frame`,
  ]);
  const HEARTBEAT_MS = 20000, HEARTBEAT_TIMEOUT_MS = 8000;
  const BACKOFF_START_MS = 500, BACKOFF_MAX_MS = 8000;
  const TRUST_KEY = "mf_trusted_origins";

  // ---- DOM --------------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);
  const root = $("viewer-root"), imgEl = $("frame-image");

  // ---- state ------------------------------------------------------------------------------
  const S = {
    frameId: null, version: 0, token: null, origin: null,
    objectUrl: null, ws: null, backoff: BACKOFF_START_MS,
    reconnectTimer: null, hbTimer: null, hbDeadline: null, retryTimer: null,
    stopped: false, generation: 0,            // generation guards against callbacks from a previous frame
  };
  let chain = Promise.resolve();               // serialises image updates so they apply in order
  const serial = (fn) => { const run = chain.then(fn); chain = run.catch(() => {}); return run; };

  // ---- UI ---------------------------------------------------------------------------------
  const LABELS = { idle: "Idle", connecting: "Connecting…", live: "Live", reconnecting: "Reconnecting…",
    offline: "Offline", denied: "Access denied", revoked: "Access revoked", untrusted: "Untrusted server" };
  function setConnection(state) {
    root.dataset.connection = state;
    $("status-pill").textContent = LABELS[state] || state;
  }
  function showError(msg) { const e = $("error"); e.textContent = msg || ""; e.className = "msg " + (msg ? "error" : ""); }
  function setMeta() {
    $("frame-label").textContent = S.frameId || "—";
    $("meta-version").textContent = S.version ? String(S.version) : "—";
    $("meta-server").textContent = S.origin || "—";
    root.dataset.frame = S.frameId || ""; root.dataset.version = S.version ? String(S.version) : "";
  }
  const SOURCE_LABEL = { fallback: "embedded fallback image", cache: "cached copy", server: "latest from server" };
  function setSource(src) { root.dataset.source = src; $("meta-source").textContent = SOURCE_LABEL[src] || "—"; }

  // ---- trusted servers --------------------------------------------------------------------
  function readTrusted() {
    try { const v = JSON.parse(localStorage.getItem(TRUST_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; }
    catch (_) { return []; }
  }
  function writeTrusted(list) { try { localStorage.setItem(TRUST_KEY, JSON.stringify([...new Set(list)])); } catch (_) { /* ignore */ } }
  const isTrusted = (origin) => origin === location.origin || readTrusted().includes(origin);
  function normaliseOrigin(text) {
    const u = new URL(text);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (!(u.protocol === "https:" || (u.protocol === "http:" && loopback))) throw new Error("Server must use https (http only for localhost)");
    if (u.username || u.password) throw new Error("Credentials in server URL are not allowed");
    return u.origin;
  }
  function renderTrusted() {
    $("own-origin").textContent = location.origin;
    const ul = $("trusted-list"); ul.replaceChildren();
    for (const o of readTrusted()) {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; b.textContent = `Remove ${o}`;
      b.addEventListener("click", () => { writeTrusted(readTrusted().filter((x) => x !== o)); renderTrusted(); });
      li.append(b); ul.append(li);
    }
  }
  $("trust-add").addEventListener("click", () => {
    try { writeTrusted([...readTrusted(), normaliseOrigin($("trust-input").value.trim())]); $("trust-input").value = ""; renderTrusted(); showError(""); }
    catch (e) { showError("Invalid server: " + e.message); }
  });

  // ---- safe SVG import --------------------------------------------------------------------
  /** Parse + validate a MIRRORFRAME SVG. Returns plain data; throws Error("reason") if anything is off. */
  function parseFrameSvg(text) {
    if (typeof text !== "string" || text.length > MAX_SVG_CHARS) throw new Error("File is too large or not text");
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("DOCTYPE / ENTITY declarations are not allowed");
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("Not valid XML");
    const rootEl = doc.documentElement;
    if (rootEl.namespaceURI !== SVG_NS || rootEl.localName !== "svg") throw new Error("Not an SVG document");

    const frames = [], images = [];
    for (const el of [rootEl, ...rootEl.getElementsByTagName("*")]) {
      const key = `${el.namespaceURI}|${el.localName}`;
      if (!ALLOWED_ELEMENTS.has(key)) throw new Error(`Unexpected <${el.localName}> element — file rejected (only passive MIRRORFRAME content is allowed)`);
      for (const a of el.attributes) {
        const n = a.name.toLowerCase();
        if (n.startsWith("on")) throw new Error("Event-handler attributes are not allowed");
        if (n === "style") throw new Error("Style attributes are not allowed");
        if (/javascript:|vbscript:/i.test(a.value)) throw new Error("Script URLs are not allowed");
        if ((n === "href" || n === "xlink:href") && el.localName !== "image") throw new Error("Unexpected link in file");
      }
      if (key === `${MF_NS}|frame`) frames.push(el);
      if (el.localName === "image") images.push(el);
    }
    if (frames.length !== 1) throw new Error("Expected exactly one MIRRORFRAME metadata element");
    if (images.length !== 1 || images[0].getAttribute("id") !== "fallback-image") throw new Error("Expected exactly one embedded fallback image");

    const f = frames[0];
    const frameId = f.getAttribute("id") || "", token = f.getAttribute("access") || "";
    const version = Number.parseInt(f.getAttribute("version") || "", 10);
    if (!FRAME_ID_RE.test(frameId)) throw new Error("Invalid Frame ID");
    if (!TOKEN_RE.test(token)) throw new Error("Invalid access token");
    if (!Number.isInteger(version) || version < 1) throw new Error("Invalid version");
    const origin = normaliseOrigin(f.getAttribute("viewer") || "");

    const href = images[0].getAttribute("href") || images[0].getAttribute("xlink:href") || "";
    if (!href.startsWith(PNG_B64_PREFIX)) throw new Error("Fallback image must be an embedded PNG (external images are not allowed)");
    const b64 = href.slice(PNG_B64_PREFIX.length);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error("Corrupt fallback image data");
    const head = atob(b64.slice(0, 16));
    if (!head.startsWith("\x89PNG")) throw new Error("Fallback image is not a PNG");
    return { frameId, token, version, origin, fallbackUri: href };
  }

  // ---- crypto / image helpers -------------------------------------------------------------
  async function sha256Hex(buf) {
    if (!(globalThis.crypto && crypto.subtle)) throw new Error("Secure context required to verify images (use https)");
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
    return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  const isPng = (buf) => { const u = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)); return u.length === 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => u[i] === v); };
  async function decodes(src) {
    const probe = new Image(); probe.src = src;
    await probe.decode();                                   // rejects on corrupt data
    if (!probe.naturalWidth) throw new Error("Image has no pixels");
  }

  /** Swap the visible picture (only after it decoded). Old object URLs are released. */
  async function show(src, version, source) {
    await decodes(src);
    const old = S.objectUrl;
    imgEl.src = src;
    S.objectUrl = src.startsWith("blob:") ? src : null;
    imgEl.hidden = false; $("placeholder").hidden = true;
    try { await imgEl.decode(); } catch (_) { /* already validated above */ }
    if (old && old !== S.objectUrl) URL.revokeObjectURL(old);
    S.version = version; setMeta(); setSource(source);
  }

  // ---- IndexedDB cache (latest verified image per frame) ----------------------------------
  const idb = {
    db: null,
    async open() {
      if (this.db) return this.db;
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("mirrorframe-viewer", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("frames", { keyPath: "frameId" });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
      return this.db;
    },
    async get(frameId) {
      try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction("frames").objectStore("frames").get(frameId); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); }
      catch (_) { return null; }
    },
    async put(rec) {
      try { const db = await this.open(); await new Promise((res, rej) => { const t = db.transaction("frames", "readwrite"); t.objectStore("frames").put(rec); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
      catch (_) { /* cache is best-effort */ }
    },
  };

  // ---- fetching & applying versions -------------------------------------------------------
  function resolveImageUrl(imageUrl, version) {
    // Only a same-server relative path for THIS frame and THIS version is accepted.
    if (typeof imageUrl !== "string" || imageUrl !== `/api/frames/${S.frameId}/content/${version}`) throw new Error("Unexpected image URL in update");
    const u = new URL(imageUrl, S.origin);
    if (u.origin !== S.origin) throw new Error("Image URL points to another server");
    return u.href;
  }
  async function authedFetch(url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${S.token}` }, credentials: "omit", referrerPolicy: "no-referrer" });
    if (res.status === 401 || res.status === 403) { accessLost("denied"); throw new Error("Access denied by server"); }
    return res;
  }

  /** Download version `version`, verify it, show it, cache it. No-op if it is not newer. */
  async function applyVersion({ version, imageUrl, sha256 }, generation) {
    if (generation !== S.generation || !Number.isInteger(version) || version <= S.version) return;
    if (!SHA_RE.test(String(sha256).toLowerCase())) throw new Error("Update has an invalid hash");
    const res = await authedFetch(resolveImageUrl(imageUrl, version));
    if (!res.ok) throw new Error("Image download failed (HTTP " + res.status + ")");
    if (!(res.headers.get("content-type") || "").startsWith("image/png")) throw new Error("Server sent an unexpected content type");
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_IMAGE_BYTES) throw new Error("Image is too large");
    if (!isPng(buf)) throw new Error("Download is not a PNG");
    if ((await sha256Hex(buf)) !== String(sha256).toLowerCase()) throw new Error("Hash mismatch — update rejected");
    if (generation !== S.generation || version <= S.version) return;     // superseded while downloading
    const blob = new Blob([buf], { type: "image/png" });
    await show(URL.createObjectURL(blob), version, "server");
    await idb.put({ frameId: S.frameId, version, sha256: String(sha256).toLowerCase(), blob });
    showError("");
  }

  async function fetchManifest(generation) {
    const res = await authedFetch(`${S.origin}/api/frames/${S.frameId}/manifest`);
    if (!res.ok) throw new Error("Manifest request failed (HTTP " + res.status + ")");
    const m = await res.json();
    if (m.frame_id !== S.frameId || !Number.isInteger(m.version) || typeof m.image_url !== "string") throw new Error("Malformed manifest");
    return { version: m.version, imageUrl: m.image_url, sha256: m.sha256 };
  }
  const syncLatest = (generation) => serial(async () => { await applyVersion(await fetchManifest(generation), generation); });

  function scheduleRetry(generation) {
    clearTimeout(S.retryTimer);
    S.retryTimer = setTimeout(() => { if (generation === S.generation && !S.stopped) guarded(syncLatest(generation), generation); }, 2000);
  }
  /** Run an update promise; on failure keep the current picture, report, and retry. */
  function guarded(promise, generation) {
    return promise.catch((e) => {
      if (generation !== S.generation || S.stopped) return;
      showError("Update not applied: " + e.message);
      scheduleRetry(generation);
    });
  }

  // ---- websocket lifecycle ----------------------------------------------------------------
  const wsUrl = () => S.origin.replace(/^http/, "ws") + `/ws/frames/${S.frameId}`;
  function clearTimers() { clearTimeout(S.reconnectTimer); clearInterval(S.hbTimer); clearTimeout(S.hbDeadline); }
  function accessLost(kind) {
    if (S.stopped) return;
    S.stopped = true; clearTimers(); clearTimeout(S.retryTimer);
    try { S.ws && S.ws.close(); } catch (_) { /* ignore */ }
    setConnection(kind);                      // keep showing the last verified picture
  }
  function startHeartbeat(ws) {
    clearInterval(S.hbTimer);
    S.hbTimer = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send('{"type":"ping"}');
      clearTimeout(S.hbDeadline);
      S.hbDeadline = setTimeout(() => { try { ws.close(); } catch (_) { /* ignore */ } }, HEARTBEAT_TIMEOUT_MS);
    }, HEARTBEAT_MS);
  }
  function scheduleReconnect(generation) {
    if (S.stopped || generation !== S.generation) return;
    if (!navigator.onLine) { setConnection("offline"); return; }          // 'online' event will resume
    setConnection("reconnecting");
    clearTimeout(S.reconnectTimer);
    S.reconnectTimer = setTimeout(() => connect(generation), S.backoff);
    S.backoff = Math.min(S.backoff * 2, BACKOFF_MAX_MS);
  }
  function connect(generation) {
    if (S.stopped || generation !== S.generation) return;
    if (!navigator.onLine) { setConnection("offline"); return; }
    setConnection(S.backoff > BACKOFF_START_MS ? "reconnecting" : "connecting");
    let ws;
    try { ws = new WebSocket(wsUrl()); } catch (_) { scheduleReconnect(generation); return; }
    S.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: "auth", token: S.token }));
    ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (!msg || typeof msg !== "object" || generation !== S.generation) return;
      if (msg.event === "pong") { clearTimeout(S.hbDeadline); return; }
      if (msg.event === "subscribed" && msg.frame_id === S.frameId) {
        S.backoff = BACKOFF_START_MS; setConnection("live"); startHeartbeat(ws);
        guarded(syncLatest(generation), generation);                   // catch up on anything missed
      } else if (msg.event === "image_updated") {
        if (msg.frame_id !== S.frameId || !Number.isInteger(msg.version) || msg.version <= S.version) return;
        guarded(serial(() => applyVersion({ version: msg.version, imageUrl: msg.image_url, sha256: msg.sha256 }, generation)), generation);
      } else if (msg.event === "revoked" && msg.frame_id === S.frameId) {
        accessLost("revoked");
      }
    };
    ws.onclose = (ev) => {
      if (S.ws !== ws) return;
      clearInterval(S.hbTimer); clearTimeout(S.hbDeadline);
      if (ev.code === 4401) { accessLost("denied"); return; }
      if (ev.code === 4403) { accessLost("revoked"); return; }
      scheduleReconnect(generation);
    };
    ws.onerror = () => { /* onclose follows */ };
  }
  window.addEventListener("offline", () => {
    if (!S.frameId || S.stopped) return;
    clearTimers(); try { S.ws && S.ws.close(); } catch (_) { /* ignore */ }
    setConnection("offline");
  });
  window.addEventListener("online", () => {
    if (!S.frameId || S.stopped) return;
    S.backoff = BACKOFF_START_MS; clearTimers(); connect(S.generation);
  });

  // ---- opening a frame --------------------------------------------------------------------
  async function openFrame({ frameId, token, origin, version = 0, fallbackUri = null }) {
    // Tear down whatever was open before.
    S.generation++; clearTimers(); clearTimeout(S.retryTimer);
    try { S.ws && (S.ws.onclose = null, S.ws.close()); } catch (_) { /* ignore */ }
    if (S.objectUrl) { URL.revokeObjectURL(S.objectUrl); S.objectUrl = null; }
    Object.assign(S, { frameId, token, origin, version: 0, stopped: false, backoff: BACKOFF_START_MS, ws: null });
    const generation = S.generation;
    imgEl.hidden = true; imgEl.removeAttribute("src"); $("placeholder").hidden = false;
    $("placeholder").textContent = "Loading…"; setMeta(); setSource("");
    $("trust-banner").hidden = true; showError("");

    // 1. Embedded fallback (works with no network at all).
    if (fallbackUri) { try { await show(fallbackUri, version, "fallback"); } catch (_) { showError("Embedded image could not be decoded."); } }
    // 2. A newer verified copy cached from an earlier session beats the fallback.
    const cached = await idb.get(frameId);
    if (generation !== S.generation) return;
    if (cached && cached.version > S.version && cached.blob) {
      try {
        const buf = await cached.blob.arrayBuffer();
        if (isPng(buf) && (await sha256Hex(buf)) === cached.sha256) await show(URL.createObjectURL(cached.blob), cached.version, "cache");
      } catch (_) { /* corrupt cache entry is ignored */ }
    }
    if (!S.version) $("placeholder").textContent = "Waiting for the server…";

    // 3. Only trusted servers may be contacted.
    if (!isTrusted(origin)) {
      S.stopped = true; setConnection("untrusted");
      $("trust-text").textContent = `This file points to ${origin}, which is not in your trusted servers. Showing the embedded image only.`;
      $("trust-banner").hidden = false;
      return;
    }
    connect(generation);
  }
  $("trust-btn").addEventListener("click", () => {
    if (!S.origin) return;
    writeTrusted([...readTrusted(), S.origin]); renderTrusted();
    $("trust-banner").hidden = true; S.stopped = false; connect(S.generation);
  });

  async function importSvgFile(file) {
    showError("");
    try {
      if (file.size > MAX_SVG_CHARS) throw new Error("File is too large");
      const info = parseFrameSvg(await file.text());
      await openFrame({ frameId: info.frameId, token: info.token, origin: info.origin, version: info.version, fallbackUri: info.fallbackUri });
    } catch (e) { showError("Rejected: " + e.message); }
  }
  $("svg-input").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) importSvgFile(f); e.target.value = ""; });
  const dz = $("dropzone");
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("over"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("over"));
  dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) importSvgFile(f); });

  // Hosted link: /viewer#frame=MF-000001&token=...   (fragment never reaches the server or its logs)
  function openFromHash() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ""));
    const frameId = p.get("frame") || "", token = p.get("token") || "";
    if (!frameId && !token) return;
    if (!FRAME_ID_RE.test(frameId) || !TOKEN_RE.test(token)) { showError("Invalid viewer link"); return; }
    openFrame({ frameId, token, origin: location.origin });
  }

  renderTrusted(); setConnection("idle"); openFromHash();
  window.addEventListener("hashchange", openFromHash);
})();
