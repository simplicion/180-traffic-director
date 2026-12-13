"""WebSocket tests (Phase 5 / Test C server side / Test D event ordering / Test F subscriptions).
Several simulated viewers connect to one server and receive pushed updates."""
import json

import pytest
from starlette.websockets import WebSocketDisconnect

from tests import make_images
from tests.conftest import files
from tests.test_api import create, replace, viewer_token


def subscribe(client, frame_id, token):
    """Open a socket and send the auth handshake; returns (context manager, websocket)."""
    cm = client.websocket_connect(f"/ws/frames/{frame_id}")
    ws = cm.__enter__()
    ws.send_text(json.dumps({"type": "auth", "token": token}))
    return cm, ws


def expect_close(ws, code):
    with pytest.raises(WebSocketDisconnect) as exc:
        ws.receive_text()
    assert exc.value.code == code


def close(*cms):
    for cm in cms:
        cm.__exit__(None, None, None)


@pytest.fixture
def frame(client, owner):
    create(client, owner)
    return "MF-000001", viewer_token(client, owner, "MF-000001")


def test_valid_viewer_subscribes_and_learns_current_version(client, owner, frame):
    fid, tok = frame
    cm, ws = subscribe(client, fid, tok)
    try:
        assert ws.receive_json() == {"event": "subscribed", "frame_id": fid, "version": 1}
        assert client.app.state.manager.count(fid) == 1
    finally:
        close(cm)
    assert client.app.state.manager.count(fid) == 0          # cleaned up on disconnect


def test_two_viewers_both_receive_update_when_owner_approves(client, owner, frame):
    fid, tok = frame
    a_cm, a = subscribe(client, fid, tok)
    b_cm, b = subscribe(client, fid, tok)
    try:
        a.receive_json(), b.receive_json()                   # subscribed
        client.post(f"/api/frames/{fid}/upload", files=files(make_images.panda()), headers=owner)
        resp = client.post(f"/api/frames/{fid}/approve", headers=owner).json()
        assert resp["notified_viewers"] == 2
        for ws in (a, b):
            assert ws.receive_json() == {"event": "image_updated", "frame_id": fid, "version": 2,
                                         "image_url": f"/api/frames/{fid}/content/2", "sha256": resp["sha256"]}
    finally:
        close(a_cm, b_cm)


def test_event_contains_no_secrets_or_image_bytes(client, owner, frame):
    fid, tok = frame
    cm, ws = subscribe(client, fid, tok)
    try:
        ws.receive_json()
        replace(client, owner, fid, make_images.panda())
        raw = json.dumps(ws.receive_json())
        assert tok not in raw and "password" not in raw.lower() and len(raw) < 300
        assert set(json.loads(raw)) == {"event", "frame_id", "version", "image_url", "sha256"}
    finally:
        close(cm)


def test_updates_only_reach_subscribers_of_that_frame(client, owner):
    create(client, owner)
    create(client, owner, make_images.panda())
    t1, t2 = viewer_token(client, owner, "MF-000001"), viewer_token(client, owner, "MF-000002")
    cm1, w1 = subscribe(client, "MF-000001", t1)
    cm2, w2 = subscribe(client, "MF-000002", t2)
    try:
        w1.receive_json(), w2.receive_json()
        replace(client, owner, "MF-000001", make_images.panda())
        assert w1.receive_json()["version"] == 2
        w2.send_text('{"type":"ping"}')
        assert w2.receive_json() == {"event": "pong"}        # nothing was queued ahead of the pong
    finally:
        close(cm1, cm2)


def test_event_versions_arrive_in_order_for_several_updates(client, owner, frame):
    fid, tok = frame
    cm, ws = subscribe(client, fid, tok)
    try:
        ws.receive_json()
        for img in (make_images.panda(), make_images.bear("PNG"), make_images.panda("PNG")):
            replace(client, owner, fid, img)
        assert [ws.receive_json()["version"] for _ in range(3)] == [2, 3, 4]
    finally:
        close(cm)


def test_reconnect_after_missed_updates_reports_latest_version(client, owner, frame):
    fid, tok = frame
    cm, ws = subscribe(client, fid, tok)
    ws.receive_json()
    close(cm)                                                # viewer goes offline
    replace(client, owner, fid, make_images.panda())
    replace(client, owner, fid, make_images.bear("PNG"))
    cm, ws = subscribe(client, fid, tok)                     # reconnects
    try:
        assert ws.receive_json()["version"] == 3             # viewer compares and fetches v3
    finally:
        close(cm)


# ---------------------------------------------------------------- Test F: invalid subscriptions
@pytest.mark.parametrize("token", ["garbage", "A" * 43, "", None, 12345])
def test_invalid_token_is_rejected(client, owner, frame, token):
    fid, _ = frame
    cm, ws = subscribe(client, fid, token)
    try:
        expect_close(ws, 4401)
    finally:
        close(cm)
    assert client.app.state.manager.count(fid) == 0


def test_token_for_another_frame_is_rejected(client, owner):
    create(client, owner)
    create(client, owner, make_images.panda())
    other = viewer_token(client, owner, "MF-000002")
    cm, ws = subscribe(client, "MF-000001", other)
    try:
        expect_close(ws, 4401)
    finally:
        close(cm)


def test_unknown_frame_is_rejected(client, owner, frame):
    _, tok = frame
    cm, ws = subscribe(client, "MF-999999", tok)
    try:
        expect_close(ws, 4401)
    finally:
        close(cm)


def test_owner_session_token_cannot_subscribe_as_viewer(client, owner, frame):
    fid, _ = frame
    cm, ws = subscribe(client, fid, owner["Authorization"].split()[1])
    try:
        expect_close(ws, 4401)
    finally:
        close(cm)


def test_malformed_first_message_is_rejected(client, owner, frame):
    fid, tok = frame
    for first in ("not json", json.dumps({"type": "hello", "token": tok}), json.dumps([tok])):
        with client.websocket_connect(f"/ws/frames/{fid}") as ws:
            ws.send_text(first)
            expect_close(ws, 4401)


def test_token_in_url_is_not_accepted(client, owner, frame):
    fid, tok = frame
    with client.websocket_connect(f"/ws/frames/{fid}?token={tok}") as ws:
        ws.send_text("{}")
        expect_close(ws, 4401)


def test_revoke_disconnects_live_viewers_and_blocks_reconnect(client, owner, frame):
    fid, tok = frame
    cm, ws = subscribe(client, fid, tok)
    try:
        ws.receive_json()
        client.post(f"/api/frames/{fid}/revoke", headers=owner)
        assert ws.receive_json() == {"event": "revoked", "frame_id": fid}
        expect_close(ws, 4403)
    finally:
        close(cm)
    cm, ws = subscribe(client, fid, tok)
    try:
        expect_close(ws, 4401)
    finally:
        close(cm)


def test_ws_bruteforce_is_rate_limited(client, owner, frame):
    fid, _ = frame
    codes = []
    for _ in range(32):
        with client.websocket_connect(f"/ws/frames/{fid}") as ws:
            ws.send_text(json.dumps({"type": "auth", "token": "wrong"}))
            with pytest.raises(WebSocketDisconnect) as exc:
                ws.receive_text()
            codes.append(exc.value.code)
    assert codes[0] == 4401 and codes[-1] == 4429
