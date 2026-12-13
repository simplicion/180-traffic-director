"""Real-browser acceptance tests (Chromium via Playwright) against a real running server.

B  viewer initialisation        C  live replacement (owner dashboard UI -> two viewers)
D  version control (client)     E  offline + reconnect        F  security
"""
import hashlib
import json
import re

import pytest
from playwright.sync_api import expect

from tests import make_images
from tests.e2e.helpers import animal, import_svg, root, wait_connection, wait_version

pytestmark = pytest.mark.e2e


def viewer_page(ctx, server):
    page = ctx.new_page()
    page.on("dialog", lambda d: pytest.fail(f"unexpected dialog: {d.message}"))
    page.goto(server.base + "/viewer")
    return page


def token_of(svg: bytes) -> str:
    return re.search(rb'access="([^"]+)"', svg).group(1).decode()


# ============================================================ Test B: viewer initialisation
def test_b_viewer_shows_bear_immediately_then_connects(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    page = viewer_page(new_context(), server)
    import_svg(page, svg)
    # Fallback image is drawn straight from the file, before/independent of the network.
    expect(root(page)).to_have_attribute("data-frame", fid)
    wait_version(page, 1)
    assert animal(page) == "bear"
    wait_connection(page, "live")
    assert server.http.get(f"/api/frames/{fid}/manifest", headers=owner).json()["version"] == 1


def test_b_hosted_viewer_link_works_without_the_svg_file(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    tok = token_of(server.svg(owner, fid))
    page = new_context().new_page()
    page.goto(f"{server.base}/viewer#frame={fid}&token={tok}")
    wait_connection(page, "live")
    wait_version(page, 1)
    expect(root(page)).to_have_attribute("data-source", "server")
    assert animal(page) == "bear"


# ============================================================ Test C: live replacement via dashboard
def test_c_dashboard_replaces_bear_with_panda_on_two_viewers(server, new_context, tmp_path):
    base = server.base
    owner_page = new_context(accept_downloads=True).new_page()
    owner_page.on("dialog", lambda d: pytest.fail(f"unexpected dialog: {d.message}"))
    owner_page.goto(base + "/dashboard")

    # --- owner logs in, creates the frame, downloads the SVG
    owner_page.fill("#username", "dash_owner")
    owner_page.fill("#password", "dashboard-password-1")
    owner_page.click("#register-btn")
    expect(owner_page.locator("#auth-msg")).to_contain_text("Registered")
    owner_page.click("#login-btn")
    expect(owner_page.locator("#app-view")).to_be_visible()

    owner_page.set_input_files("#create-file", files=[{"name": "bear.jpg", "mimeType": "image/jpeg", "buffer": make_images.bear()}])
    expect(owner_page.locator("#create-preview")).to_be_visible()
    owner_page.click("#create-btn")
    expect(owner_page.locator("#frame-panel")).to_be_visible()
    fid = owner_page.locator("#frame-id").inner_text()
    assert re.fullmatch(r"MF-\d{6}", fid)
    expect(owner_page.locator("#frame-version")).to_have_text("1")

    with owner_page.expect_download() as dl:
        owner_page.click("#download-svg")
    svg_path = tmp_path / f"{fid}.svg"
    dl.value.save_as(svg_path)
    original_svg = svg_path.read_bytes()
    assert dl.value.suggested_filename == f"{fid}.svg"

    # --- two recipients, two separate browser sessions, import the SAME file
    ctx_a, ctx_b = new_context(), new_context()
    a, b = viewer_page(ctx_a, server), viewer_page(ctx_b, server)
    for page in (a, b):
        page.set_input_files("#svg-input", str(svg_path))
        wait_connection(page, "live")
        assert animal(page) == "bear"

    # --- owner picks the panda, previews, uploads, previews the pending copy, approves
    owner_page.set_input_files("#replace-file", files=[{"name": "panda.png", "mimeType": "image/png", "buffer": make_images.panda()}])
    expect(owner_page.locator("#replace-preview")).to_be_visible()
    owner_page.click("#upload-btn")
    expect(owner_page.locator("#pending-block")).to_be_visible()
    expect(owner_page.locator("#pending-image")).to_be_visible()
    # Viewers must NOT change before approval.
    assert animal(a) == "bear" and animal(b) == "bear"
    owner_page.click("#approve-btn")
    expect(owner_page.locator("#message")).to_contain_text("2 connected viewer(s) notified")
    expect(owner_page.locator("#frame-version")).to_have_text("2")

    # --- both viewers swapped to the panda by themselves: no re-import, no new SVG
    for page in (a, b):
        wait_version(page, 2)
        expect(root(page)).to_have_attribute("data-source", "server")
        assert animal(page) == "panda"
        assert page.locator("#frame-image").evaluate("i => i.naturalWidth") > 0
        expect(root(page)).to_have_attribute("data-frame", fid)       # identity unchanged

    # --- and the SVG file is byte-for-byte what it was
    assert svg_path.read_bytes() == original_svg
    assert server.svg(server.owner("dash_owner", "dashboard-password-1"), fid) == original_svg


# ============================================================ Test D: version control (client side)
def test_d_stale_and_duplicate_events_never_overwrite_newer_version(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    page = new_context().new_page()
    sockets = []

    def on_ws(ws):
        ws.connect_to_server()                      # transparent proxy; we keep a handle to inject frames
        sockets.append(ws)

    page.route_web_socket("**/ws/frames/*", on_ws)
    page.goto(server.base + "/viewer")
    import_svg(page, svg)
    wait_connection(page, "live")

    for img in (make_images.panda(), make_images.bear("PNG"), make_images.panda("PNG")):
        server.replace(owner, fid, img)
    wait_version(page, 4)
    assert animal(page) == "panda"

    # Replay an old announcement (v2) and a duplicate (v4) with valid-looking data: must be ignored.
    # Each replayed event carries the CORRECT hash for its own version, so only the version check can stop it
    # (v3 is the bear: if it were applied the picture would visibly regress).
    auth = {"Authorization": f"Bearer {token_of(svg)}"}
    hashes = {v: hashlib.sha256(server.http.get(f"/api/frames/{fid}/content/{v}", headers=auth).content).hexdigest()
              for v in (1, 2, 3, 4)}
    assert hashes[3] != hashes[4]
    for v in (3, 2, 4, 1):
        sockets[0].send(json.dumps({"event": "image_updated", "frame_id": fid, "version": v,
                                    "image_url": f"/api/frames/{fid}/content/{v}", "sha256": hashes[v]}))
    page.wait_for_timeout(800)
    expect(root(page)).to_have_attribute("data-version", "4")
    assert animal(page) == "panda"
    m = {"sha256": hashes[4]}

    # An announcement for a different frame is ignored too.
    sockets[0].send(json.dumps({"event": "image_updated", "frame_id": "MF-999999", "version": 99,
                                "image_url": "/api/frames/MF-999999/content/99", "sha256": m["sha256"]}))
    page.wait_for_timeout(300)
    expect(root(page)).to_have_attribute("data-version", "4")


def test_d_tampered_image_is_rejected_then_good_copy_is_applied(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    page = new_context().new_page()
    page.goto(server.base + "/viewer")
    import_svg(page, svg)
    wait_connection(page, "live")

    evil = make_images.bear("PNG")                  # valid PNG, but not what the manifest hash says
    page.route(f"**/api/frames/{fid}/content/2", lambda r: r.fulfill(status=200, content_type="image/png", body=evil))
    server.replace(owner, fid, make_images.panda())
    expect(page.locator("#error")).to_contain_text("Hash mismatch")
    expect(root(page)).to_have_attribute("data-version", "1")           # not swapped
    assert animal(page) == "bear"

    page.unroute(f"**/api/frames/{fid}/content/2")                        # "network" heals; viewer retries itself
    wait_version(page, 2, timeout=15000)
    assert animal(page) == "panda"


def test_d_non_png_download_is_rejected(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    page = new_context().new_page()
    page.goto(server.base + "/viewer")
    import_svg(page, server.svg(owner, fid))
    wait_connection(page, "live")
    page.route(f"**/api/frames/{fid}/content/2", lambda r: r.fulfill(
        status=200, content_type="image/png", body=b"<html><script>window.__pwned=1</script></html>"))
    server.replace(owner, fid, make_images.panda())
    expect(page.locator("#error")).to_contain_text("not a PNG")
    assert animal(page) == "bear" and page.evaluate("window.__pwned") is None


# ============================================================ Test E: offline + reconnect
def test_e_offline_keeps_cached_image_then_catches_up_on_reconnect(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    ctx = new_context()
    page = viewer_page(ctx, server)
    import_svg(page, svg)
    wait_connection(page, "live")

    server.replace(owner, fid, make_images.panda())                        # v2 arrives live and is cached
    wait_version(page, 2)
    assert animal(page) == "panda"

    ctx.set_offline(True)
    wait_connection(page, "offline")
    assert animal(page) == "panda"                                         # still visible, never a broken image
    assert page.locator("#frame-image").evaluate("i => i.complete && i.naturalWidth > 0")

    server.replace(owner, fid, make_images.bear("PNG"))                    # v3 happens while the viewer is offline
    page.wait_for_timeout(500)
    expect(root(page)).to_have_attribute("data-version", "2")

    ctx.set_offline(False)
    wait_connection(page, "live")                                          # reconnect -> manifest -> download
    wait_version(page, 3)
    assert animal(page) == "bear"


def test_e_cached_version_beats_embedded_fallback_when_reopened_offline(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    ctx = new_context()
    first = viewer_page(ctx, server)
    import_svg(first, svg)
    wait_connection(first, "live")
    server.replace(owner, fid, make_images.panda())
    wait_version(first, 2)
    first.close()

    second = viewer_page(ctx, server)                  # page loaded while online...
    ctx.set_offline(True)                              # ...then the network disappears
    import_svg(second, svg)                            # the SVG still embeds the v1 bear
    wait_version(second, 2)                            # but the cached verified v2 is shown instead
    expect(root(second)).to_have_attribute("data-source", "cache")
    assert animal(second) == "panda"
    wait_connection(second, "offline")

    server.replace(owner, fid, make_images.bear("PNG"))
    ctx.set_offline(False)
    wait_connection(second, "live")
    wait_version(second, 3)
    assert animal(second) == "bear"


def test_e_offline_with_no_cache_shows_embedded_fallback(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid)
    ctx = new_context()
    page = viewer_page(ctx, server)
    ctx.set_offline(True)
    import_svg(page, svg)
    wait_version(page, 1)
    expect(root(page)).to_have_attribute("data-source", "fallback")
    assert animal(page) == "bear"
    wait_connection(page, "offline")


def test_e_server_restart_style_drop_reconnects_automatically(server, owner, new_context):
    """Kill just the socket (as a flaky network would); the viewer must reconnect and catch up."""
    fid = server.create_frame(owner, make_images.bear())
    page = new_context().new_page()
    sockets = []
    page.route_web_socket("**/ws/frames/*", lambda ws: (ws.connect_to_server(), sockets.append(ws)))
    page.goto(server.base + "/viewer")
    import_svg(page, server.svg(owner, fid))
    wait_connection(page, "live")
    server.replace(owner, fid, make_images.panda())
    wait_version(page, 2)

    sockets[0].close(code=1006, reason="simulated drop")
    server.replace(owner, fid, make_images.bear("PNG"))                    # missed while disconnected
    wait_version(page, 3, timeout=20000)
    wait_connection(page, "live")
    assert len(sockets) >= 2                                               # it opened a new connection by itself


# ============================================================ Test F: security
EVIL = {
    "script element": lambda t: t.replace("</metadata>", "</metadata><script>window.__pwned=1</script>"),
    "onload attribute": lambda t: t.replace("<svg ", '<svg onload="window.__pwned=1" ', 1),
    "foreignObject": lambda t: t.replace("</metadata>", "</metadata><foreignObject><div xmlns='http://www.w3.org/1999/xhtml'>x</div></foreignObject>"),
    "external image": lambda t: re.sub(r'href="data:image/png;base64,[^"]+"', 'href="https://evil.example/x.png"', t),
    "javascript href": lambda t: re.sub(r'href="data:image/png;base64,[^"]+"', 'href="javascript:alert(1)"', t),
    "doctype entity": lambda t: t.replace("?>", '?><!DOCTYPE svg [<!ENTITY a "aaaa">]>', 1),
    "second image": lambda t: t.replace("</svg>", '<image href="https://evil.example/y.png"/></svg>'),
    "style attribute": lambda t: t.replace("<svg ", '<svg style="background:url(https://evil.example/z)" ', 1),
    "bad frame id": lambda t: t.replace('id="MF-', 'id="../MF-', 1),
    "bad token": lambda t: re.sub(r'access="[^"]+"', 'access="short"', t),
    "bad server url": lambda t: re.sub(r'viewer="[^"]+"', 'viewer="javascript:alert(1)"', t),
    "plain http remote server": lambda t: re.sub(r'viewer="[^"]+"', 'viewer="http://evil.example/viewer"', t),
    "not xml": lambda t: "<svg><<<",
}


@pytest.mark.parametrize("name", list(EVIL))
def test_f_malicious_svg_is_rejected_and_nothing_executes(server, owner, new_context, name):
    fid = server.create_frame(owner, make_images.bear())
    evil = EVIL[name](server.svg(owner, fid).decode()).encode()
    page = viewer_page(new_context(), server)
    external = []
    page.on("request", lambda r: external.append(r.url) if "evil.example" in r.url else None)
    import_svg(page, evil)
    expect(page.locator("#error")).to_contain_text("Rejected")
    expect(root(page)).to_have_attribute("data-frame", "")               # nothing was opened
    expect(root(page)).to_have_attribute("data-connection", "idle")
    assert page.evaluate("window.__pwned") is None
    assert external == []


def test_f_invalid_viewer_token_is_denied_and_never_shows_server_content(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid).decode()
    forged = re.sub(r'access="[^"]+"', 'access="' + "A" * 43 + '"', svg).encode()   # well-formed but wrong
    page = viewer_page(new_context(), server)
    import_svg(page, forged)
    wait_connection(page, "denied")
    assert animal(page) == "bear"                                         # only the embedded picture


def test_f_untrusted_server_is_not_contacted_until_user_trusts_it(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    svg = server.svg(owner, fid).decode()
    other = re.sub(r'viewer="[^"]+"', 'viewer="http://localhost:9/viewer"', svg).encode()  # loopback, but not trusted
    page = viewer_page(new_context(), server)
    seen = []
    page.on("request", lambda r: seen.append(r.url))
    page.on("websocket", lambda w: seen.append(w.url))
    import_svg(page, other)
    wait_connection(page, "untrusted")
    assert animal(page) == "bear"
    assert not [u for u in seen if "localhost:9" in u]                    # no connection attempt
    expect(page.locator("#trust-banner")).to_be_visible()


def test_f_revoked_frame_disconnects_viewer_but_keeps_last_picture(server, owner, new_context):
    fid = server.create_frame(owner, make_images.bear())
    page = viewer_page(new_context(), server)
    import_svg(page, server.svg(owner, fid))
    wait_connection(page, "live")
    server.http.post(f"/api/frames/{fid}/revoke", headers=owner).raise_for_status()
    wait_connection(page, "revoked")
    assert animal(page) == "bear"


def test_f_dashboard_requires_login(server, new_context):
    page = new_context().new_page()
    page.goto(server.base + "/dashboard")
    expect(page.locator("#auth-view")).to_be_visible()
    expect(page.locator("#app-view")).to_be_hidden()
    page.fill("#username", "nobody_here")
    page.fill("#password", "wrong-password-1")
    page.click("#login-btn")
    expect(page.locator("#auth-msg")).to_contain_text("Invalid")
    expect(page.locator("#app-view")).to_be_hidden()


def test_f_pages_are_served_with_csp_and_no_inline_script(server, new_context):
    for path in ("/viewer", "/dashboard"):
        r = server.http.get(path)
        assert "script-src 'self'" in r.headers["content-security-policy"]
        assert not re.search(r"<script(?![^>]*\bsrc=)[^>]*>", r.text)       # only external scripts
        assert not re.search(r"<[^>]+\son[a-z]+\s*=", r.text, re.I)          # no inline event handlers
        assert not re.search(r"<[^>]+\sstyle\s*=", r.text, re.I)             # no inline styles (CSP)
