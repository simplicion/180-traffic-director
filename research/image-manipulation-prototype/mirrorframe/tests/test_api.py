"""Backend tests: Test A (frame creation), Test D (versions), and the API side of Test F (security)."""
import base64
import hashlib
import io

import pytest
from PIL import Image

from backend.svg_generator import read_frame_svg
from tests import make_images
from tests.conftest import files, make_owner


def create(client, owner, data=None):
    r = client.post("/api/frames", files=files(data or make_images.bear(), "bear.jpg", "image/jpeg"), headers=owner)
    assert r.status_code == 201, r.text
    return r.json()


def viewer_token(client, owner, frame_id):
    svg = client.get(f"/api/frames/{frame_id}/svg", headers=owner).content
    return read_frame_svg(svg)["access"]


def replace(client, owner, frame_id, data):
    assert client.post(f"/api/frames/{frame_id}/upload", files=files(data), headers=owner).status_code == 202
    r = client.post(f"/api/frames/{frame_id}/approve", headers=owner)
    assert r.status_code == 200, r.text
    return r.json()


# ---------------------------------------------------------------- Test A: frame creation
def test_create_frame_returns_id_and_svg_url(client, owner):
    body = create(client, owner)
    assert body == {"frame_id": "MF-000001", "version": 1, "svg_download_url": "/api/frames/MF-000001/svg"}


def test_svg_contains_fallback_image_metadata_and_no_scripts(client, owner):
    bear = make_images.bear()
    create(client, owner, bear)
    r = client.get("/api/frames/MF-000001/svg", headers=owner)
    assert r.status_code == 200 and r.headers["content-type"].startswith("image/svg+xml")
    info = read_frame_svg(r.content)
    assert info["id"] == "MF-000001" and info["version"] == "1"
    assert info["viewer"] == "http://testserver/viewer"
    assert len(info["access"]) >= 40                     # random, high entropy token
    assert not info["has_script"]
    embedded = Image.open(io.BytesIO(info["png"]))
    assert embedded.format == "PNG" and embedded.size == (400, 300)
    got, want = make_images.dominant_rgb(info["png"]), make_images.dominant_rgb(bear)
    assert all(abs(a - b) <= 2 for a, b in zip(got, want))      # same picture, just re-encoded
    assert b"<script" not in r.content and b"javascript:" not in r.content.lower()


def test_frame_ids_are_unique_and_sequential(client, owner):
    ids = [create(client, owner)["frame_id"] for _ in range(3)]
    assert ids == ["MF-000001", "MF-000002", "MF-000003"]


def test_viewer_token_is_stored_hashed_only(client, owner):
    import sqlite3
    create(client, owner)
    token = viewer_token(client, owner, "MF-000001")
    rows = sqlite3.connect(client.app_settings.db_path).execute("SELECT token_hash FROM viewer_tokens").fetchall()
    assert rows and all(token not in r[0] for r in rows)
    assert rows[0][0] == hashlib.sha256(token.encode()).hexdigest()


def test_passwords_not_stored_in_plaintext(client, owner):
    import sqlite3
    h = sqlite3.connect(client.app_settings.db_path).execute("SELECT password_hash FROM users").fetchone()[0]
    assert "correct-horse" not in h and h.startswith("scrypt$")


def test_svg_is_never_regenerated_by_updates(client, owner):
    create(client, owner)
    before = client.get("/api/frames/MF-000001/svg", headers=owner).content
    replace(client, owner, "MF-000001", make_images.panda())
    after = client.get("/api/frames/MF-000001/svg", headers=owner).content
    assert before == after


# ---------------------------------------------------------------- manifest / content
def test_manifest_and_content_with_viewer_token(client, owner):
    create(client, owner)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    m = client.get("/api/frames/MF-000001/manifest", headers=tok).json()
    assert m["version"] == 1 and m["image_url"] == "/api/frames/MF-000001/content/1"
    img = client.get(m["image_url"], headers=tok)
    assert img.status_code == 200 and img.headers["content-type"] == "image/png"
    assert hashlib.sha256(img.content).hexdigest() == m["sha256"]


# ---------------------------------------------------------------- Test D: versions
def test_versions_increment_and_old_versions_stay_immutable(client, owner):
    create(client, owner)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    v1 = client.get("/api/frames/MF-000001/content/1", headers=tok).content
    images = [make_images.panda(), make_images.bear("PNG"), make_images.panda("PNG", (200, 200))]
    for expected, img in enumerate(images, start=2):
        ev = replace(client, owner, "MF-000001", img)
        assert ev["version"] == expected and ev["event"] == "image_updated"
        assert client.get("/api/frames/MF-000001/manifest", headers=tok).json()["version"] == expected
    assert client.get("/api/frames/MF-000001/content/1", headers=tok).content == v1     # untouched
    assert client.get("/api/frames/MF-000001/content/4", headers=tok).status_code == 200
    assert client.get("/api/frames/MF-000001/content/5", headers=tok).status_code == 404  # future version


def test_pending_upload_is_not_visible_to_viewers_until_approved(client, owner):
    create(client, owner)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    client.post("/api/frames/MF-000001/upload", files=files(make_images.panda()), headers=owner)
    assert client.get("/api/frames/MF-000001/manifest", headers=tok).json()["version"] == 1
    assert client.get("/api/frames/MF-000001/content/2", headers=tok).status_code == 404
    assert client.get("/api/frames/MF-000001/pending", headers=tok).status_code == 401   # owner only
    assert client.get("/api/frames/MF-000001/pending", headers=owner).status_code == 200
    assert client.get("/api/frames", headers=owner).json()[0]["has_pending"] is True


def test_approve_without_pending_is_rejected(client, owner):
    create(client, owner)
    assert client.post("/api/frames/MF-000001/approve", headers=owner).status_code == 409


def test_discarded_pending_cannot_be_approved(client, owner):
    create(client, owner)
    client.post("/api/frames/MF-000001/upload", files=files(make_images.panda()), headers=owner)
    assert client.delete("/api/frames/MF-000001/pending", headers=owner).status_code == 200
    assert client.post("/api/frames/MF-000001/approve", headers=owner).status_code == 409


# ---------------------------------------------------------------- Test F: security (API)
def test_unauthenticated_cannot_create_upload_approve_revoke_or_download_svg(client, owner):
    create(client, owner)
    assert client.post("/api/frames", files=files(make_images.bear())).status_code == 401
    for path in ("upload",):
        assert client.post(f"/api/frames/MF-000001/{path}", files=files(make_images.panda())).status_code == 401
    assert client.post("/api/frames/MF-000001/approve").status_code == 401
    assert client.post("/api/frames/MF-000001/revoke").status_code == 401
    assert client.get("/api/frames/MF-000001/svg").status_code == 401
    assert client.get("/api/frames/MF-000001/manifest").status_code == 401


def test_viewer_token_is_read_only(client, owner):
    create(client, owner)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    assert client.post("/api/frames/MF-000001/upload", files=files(make_images.panda()), headers=tok).status_code == 401
    assert client.post("/api/frames/MF-000001/approve", headers=tok).status_code == 401
    assert client.post("/api/frames/MF-000001/revoke", headers=tok).status_code == 401
    assert client.get("/api/frames/MF-000001/svg", headers=tok).status_code == 401
    assert client.get("/api/frames", headers=tok).status_code == 401


def test_viewer_token_only_works_for_its_own_frame(client, owner):
    create(client, owner)
    create(client, owner, make_images.panda())
    tok1 = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    assert client.get("/api/frames/MF-000001/manifest", headers=tok1).status_code == 200
    assert client.get("/api/frames/MF-000002/manifest", headers=tok1).status_code == 401


def test_other_owner_cannot_touch_my_frame(client, owner):
    create(client, owner)
    mallory = make_owner(client, "mallory", "mallory-password-1")
    assert client.post("/api/frames/MF-000001/upload", files=files(make_images.panda()), headers=mallory).status_code == 404
    assert client.post("/api/frames/MF-000001/approve", headers=mallory).status_code == 404
    assert client.post("/api/frames/MF-000001/revoke", headers=mallory).status_code == 404
    assert client.get("/api/frames/MF-000001/svg", headers=mallory).status_code == 404
    assert client.get("/api/frames", headers=mallory).json() == []


def test_garbage_and_forged_tokens_rejected(client, owner):
    create(client, owner)
    for bad in ("nope", "A" * 43, ""):
        r = client.get("/api/frames/MF-000001/manifest", headers={"Authorization": f"Bearer {bad}"})
        assert r.status_code == 401


def test_revoke_blocks_viewers_and_further_changes(client, owner):
    create(client, owner)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    assert client.post("/api/frames/MF-000001/revoke", headers=owner).json()["status"] == "revoked"
    assert client.get("/api/frames/MF-000001/manifest", headers=tok).status_code == 401
    assert client.get("/api/frames/MF-000001/content/1", headers=tok).status_code == 401
    assert client.post("/api/frames/MF-000001/upload", files=files(make_images.panda()), headers=owner).status_code == 409


def test_login_wrong_password_and_logout(client, owner):
    assert client.post("/api/auth/login", json={"username": "alice", "password": "wrong-password"}).status_code == 401
    assert client.post("/api/auth/login", json={"username": "ghost", "password": "wrong-password"}).status_code == 401
    assert client.get("/api/auth/me", headers=owner).status_code == 200
    client.post("/api/auth/logout", headers=owner)
    assert client.get("/api/auth/me", headers=owner).status_code == 401


# ---------------------------------------------------------------- input validation
@pytest.mark.parametrize("payload,why", [
    (b"", "empty"),
    (b"not an image at all", "garbage"),
    (b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "svg upload"),
    (b"GIF89a" + b"\x00" * 10, "truncated gif"),
    (b"%PDF-1.4 fake", "pdf"),
])
def test_invalid_uploads_rejected(client, owner, payload, why):
    r = client.post("/api/frames", files=files(payload), headers=owner)
    assert r.status_code == 400, why
    assert client.get("/api/frames", headers=owner).json() == []     # nothing half-created


def test_oversize_upload_rejected(client, owner):
    client.app_settings.max_upload_bytes = 2000
    r = client.post("/api/frames", files=files(make_images.bear("PNG")), headers=owner)
    assert r.status_code in (400, 413)


def test_reencoding_strips_metadata_and_polyglot_payload(client, owner):
    img = Image.new("RGB", (50, 50), (1, 2, 3))
    buf = io.BytesIO()
    img.save(buf, format="PNG", pnginfo=_text_chunk("secret", "SECRET-METADATA"))
    raw = buf.getvalue() + b"<script>alert(1)</script>"          # trailing junk after IEND
    create(client, owner, raw)
    tok = {"Authorization": f"Bearer {viewer_token(client, owner, 'MF-000001')}"}
    served = client.get("/api/frames/MF-000001/content/1", headers=tok).content
    assert b"SECRET-METADATA" not in served and b"<script" not in served


def _text_chunk(k, v):
    from PIL.PngImagePlugin import PngInfo
    info = PngInfo()
    info.add_text(k, v)
    return info


def test_huge_dimension_image_is_downscaled(client, owner):
    client.app_settings.max_image_side = 256
    create(client, owner, make_images.bear("PNG", (1000, 500)))
    svg = read_frame_svg(client.get("/api/frames/MF-000001/svg", headers=owner).content)
    assert Image.open(io.BytesIO(svg["png"])).size == (256, 128)


def test_svg_metadata_is_xml_escaped(client, owner):
    client.app_settings.public_url = 'http://x"><script>alert(1)</script>'
    create(client, owner)
    raw = client.get("/api/frames/MF-000001/svg", headers=owner).content
    assert b"<script" not in raw                       # injected markup was escaped
    assert read_frame_svg(raw)["viewer"].startswith('http://x"><script>')   # still round-trips as data


# ---------------------------------------------------------------- rate limiting
def test_login_rate_limit(settings):
    from fastapi.testclient import TestClient
    from backend.main import create_app
    settings.rate_login = (3, 60)
    with TestClient(create_app(settings)) as c:
        codes = [c.post("/api/auth/login", json={"username": "x" * 4, "password": "y" * 8}).status_code for _ in range(5)]
    assert codes[:3] == [401, 401, 401] and codes[3:] == [429, 429]


def test_upload_rate_limit(settings):
    from fastapi.testclient import TestClient
    from backend.main import create_app
    settings.rate_upload = (2, 60)
    with TestClient(create_app(settings)) as c:
        h = make_owner(c)
        codes = [c.post("/api/frames", files=files(make_images.bear()), headers=h).status_code for _ in range(3)]
    assert codes == [201, 201, 429]


def test_registration_can_be_disabled(settings):
    from fastapi.testclient import TestClient
    from backend.main import create_app
    settings.allow_registration = False
    with TestClient(create_app(settings)) as c:
        assert c.post("/api/auth/register", json={"username": "bob_1", "password": "password-123"}).status_code == 403


def test_security_headers_on_pages(client):
    r = client.get("/viewer")
    assert "script-src 'self'" in r.headers["content-security-policy"]
    assert r.headers["x-content-type-options"] == "nosniff"
