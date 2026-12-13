/* MIRRORFRAME owner dashboard. Plain JS, no inline handlers (the server's CSP forbids them). */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const TOKEN_KEY = "mf_owner_token";
  let token = null;
  let selected = null;          // frame summary currently open
  const urls = {};              // object URLs by slot, revoked when replaced

  try { token = sessionStorage.getItem(TOKEN_KEY); } catch (_) { /* storage unavailable */ }

  // ---- helpers ----------------------------------------------------------------------------
  function say(text, kind = "") {
    const el = $("message");
    el.textContent = text;
    el.className = "msg " + kind;
  }
  function setImg(slot, el, blobOrUrl) {
    if (urls[slot]) URL.revokeObjectURL(urls[slot]);
    urls[slot] = blobOrUrl ? URL.createObjectURL(blobOrUrl) : null;
    if (urls[slot]) { el.src = urls[slot]; el.hidden = false; } else { el.removeAttribute("src"); el.hidden = true; }
  }
  async function api(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(path, { ...opts, headers, credentials: "omit" });
    if (res.status === 401 && token && !path.startsWith("/api/auth/login")) { showLoggedOut("Session expired — please log in."); }
    if (!res.ok) {
      let detail = res.statusText;
      try { const j = await res.json(); detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail); } catch (_) { /* not JSON */ }
      const err = new Error(detail || ("HTTP " + res.status)); err.status = res.status; throw err;
    }
    return res;
  }
  const upload = (file) => { const f = new FormData(); f.append("file", file); return f; };

  // ---- auth -------------------------------------------------------------------------------
  function showLoggedOut(msg = "") {
    token = null;
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (_) { /* ignore */ }
    $("auth-view").hidden = false; $("app-view").hidden = true; $("user-bar").hidden = true;
    $("auth-msg").textContent = msg;
  }
  async function showLoggedIn() {
    const me = await (await api("/api/auth/me")).json();
    $("user-name").textContent = me.username;
    $("auth-view").hidden = true; $("app-view").hidden = false; $("user-bar").hidden = false;
    await refreshFrames();
  }
  async function authenticate(path) {
    const body = JSON.stringify({ username: $("username").value.trim(), password: $("password").value });
    const headers = { "Content-Type": "application/json" };
    try {
      if (path === "register") {
        await api("/api/auth/register", { method: "POST", headers, body });
        $("auth-msg").className = "msg ok"; $("auth-msg").textContent = "Registered. You can log in now.";
        return;
      }
      const res = await (await api("/api/auth/login", { method: "POST", headers, body })).json();
      token = res.token;
      try { sessionStorage.setItem(TOKEN_KEY, token); } catch (_) { /* ignore */ }
      $("password").value = "";
      await showLoggedIn();
    } catch (e) { $("auth-msg").className = "msg error"; $("auth-msg").textContent = e.message; }
  }
  $("auth-form").addEventListener("submit", (e) => { e.preventDefault(); authenticate("login"); });
  $("register-btn").addEventListener("click", () => authenticate("register"));
  $("logout-btn").addEventListener("click", async () => { try { await api("/api/auth/logout", { method: "POST" }); } catch (_) {} showLoggedOut(); });

  // ---- create -----------------------------------------------------------------------------
  $("create-file").addEventListener("change", () => {
    const f = $("create-file").files[0];
    setImg("create", $("create-preview"), f || null);
    $("create-btn").disabled = !f;
  });
  $("create-btn").addEventListener("click", async () => {
    const f = $("create-file").files[0];
    if (!f) return;
    $("create-btn").disabled = true;
    try {
      const out = await (await api("/api/frames", { method: "POST", body: upload(f) })).json();
      say(`Created ${out.frame_id} (version ${out.version}). Download its SVG below.`, "ok");
      $("create-file").value = ""; setImg("create", $("create-preview"), null);
      await refreshFrames(out.frame_id);
    } catch (e) { say("Create failed: " + e.message, "error"); $("create-btn").disabled = false; }
  });

  // ---- frames list / panel ----------------------------------------------------------------
  async function refreshFrames(selectId) {
    const list = await (await api("/api/frames")).json();
    const ul = $("frame-list");
    ul.replaceChildren();
    $("frames-empty").hidden = list.length > 0;
    for (const f of list) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button"; b.dataset.frameId = f.frame_id;
      b.textContent = `${f.frame_id} · v${f.version}${f.status === "revoked" ? " · revoked" : ""}`;
      b.addEventListener("click", () => openFrame(f.frame_id));
      li.append(b); ul.append(li);
    }
    const id = selectId || (selected && selected.frame_id);
    if (id && list.some((f) => f.frame_id === id)) await openFrame(id, list);
    else if (!list.length) $("frame-panel").hidden = true;
  }

  async function openFrame(id, list) {
    list = list || await (await api("/api/frames")).json();
    const f = list.find((x) => x.frame_id === id);
    if (!f) return;
    selected = f;
    for (const b of $("frame-list").querySelectorAll("button")) b.setAttribute("aria-current", String(b.dataset.frameId === id));
    $("frame-panel").hidden = false;
    $("frame-id").textContent = f.frame_id;
    $("frame-version").textContent = String(f.version);
    $("frame-updated").textContent = new Date(f.updated_at).toLocaleString();
    const badge = $("frame-status"); badge.textContent = f.status; badge.className = "badge " + f.status;
    const active = f.status === "active";
    for (const bid of ["download-svg", "copy-link", "revoke-btn", "replace-file"]) $(bid).disabled = !active && bid !== "download-svg";
    $("upload-btn").disabled = !active || !$("replace-file").files[0];
    $("revoke-confirm").hidden = true;
    $("pending-block").hidden = !f.has_pending;
    if (f.has_pending) {
      setImg("pending", $("pending-image"), await (await api(`/api/frames/${id}/pending`)).blob());
    } else setImg("pending", $("pending-image"), null);
    if (active) {
      const m = await (await api(`/api/frames/${id}/manifest`)).json();
      setImg("current", $("current-image"), await (await api(m.image_url)).blob());
    } else setImg("current", $("current-image"), null);
  }

  // ---- SVG download + hosted link ---------------------------------------------------------
  async function fetchSvgText() {
    return (await api(`/api/frames/${selected.frame_id}/svg`)).text();
  }
  $("download-svg").addEventListener("click", async () => {
    try {
      const blob = await (await api(`/api/frames/${selected.frame_id}/svg`)).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${selected.frame_id}.svg`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      say(`Downloaded ${selected.frame_id}.svg — this one file keeps working after every image update.`, "ok");
    } catch (e) { say("Download failed: " + e.message, "error"); }
  });
  $("copy-link").addEventListener("click", async () => {
    try {
      const doc = new DOMParser().parseFromString(await fetchSvgText(), "image/svg+xml");
      const el = doc.getElementsByTagNameNS("https://mirrorframe.example/schema", "frame")[0];
      const link = `${location.origin}/viewer#frame=${encodeURIComponent(el.getAttribute("id"))}&token=${encodeURIComponent(el.getAttribute("access"))}`;
      $("share-link").value = link;
      try { await navigator.clipboard.writeText(link); say("Viewer link copied.", "ok"); }
      catch (_) { say("Copy the link from the box below.", "warn"); }
    } catch (e) { say("Could not build link: " + e.message, "error"); }
  });

  // ---- replace / approve ------------------------------------------------------------------
  $("replace-file").addEventListener("change", () => {
    const f = $("replace-file").files[0];
    setImg("replace", $("replace-preview"), f || null);
    $("upload-btn").disabled = !f;
  });
  $("upload-btn").addEventListener("click", async () => {
    const f = $("replace-file").files[0];
    if (!f || !selected) return;
    $("upload-btn").disabled = true;
    try {
      await api(`/api/frames/${selected.frame_id}/upload`, { method: "POST", body: upload(f) });
      say("Replacement uploaded and waiting for your approval.", "ok");
      $("replace-file").value = ""; setImg("replace", $("replace-preview"), null);
      await refreshFrames(selected.frame_id);
    } catch (e) { say("Upload failed: " + e.message, "error"); $("upload-btn").disabled = false; }
  });
  $("approve-btn").addEventListener("click", async () => {
    $("approve-btn").disabled = true;
    try {
      const r = await (await api(`/api/frames/${selected.frame_id}/approve`, { method: "POST" })).json();
      say(`Approved: version ${r.version} is live. ${r.notified_viewers} connected viewer(s) notified.`, "ok");
      await refreshFrames(selected.frame_id);
    } catch (e) { say("Approve failed: " + e.message, "error"); }
    $("approve-btn").disabled = false;
  });
  $("discard-btn").addEventListener("click", async () => {
    try { await api(`/api/frames/${selected.frame_id}/pending`, { method: "DELETE" }); say("Pending image discarded.", "ok"); await refreshFrames(selected.frame_id); }
    catch (e) { say("Discard failed: " + e.message, "error"); }
  });

  // ---- revoke (two-step, no browser dialogs) ----------------------------------------------
  $("revoke-btn").addEventListener("click", () => { $("revoke-confirm").hidden = false; });
  $("revoke-no").addEventListener("click", () => { $("revoke-confirm").hidden = true; });
  $("revoke-yes").addEventListener("click", async () => {
    try { await api(`/api/frames/${selected.frame_id}/revoke`, { method: "POST" }); say(`${selected.frame_id} revoked.`, "ok"); await refreshFrames(selected.frame_id); }
    catch (e) { say("Revoke failed: " + e.message, "error"); }
  });

  // ---- boot -------------------------------------------------------------------------------
  if (token) showLoggedIn().catch(() => showLoggedOut());
})();
