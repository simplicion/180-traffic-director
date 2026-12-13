"""Load / fan-out simulation with many raw WebSocket clients (no browser).

    python -m tests.simulate_clients --frames 5 --viewers 60 --updates 4

Every simulated viewer authenticates with its frame's read-only token, then must receive every
version 2..N+1 exactly once, in order, and be able to download + hash-verify each one over HTTPS-style
GETs. Also reports delivery latency and checks that viewers never get another frame's events.
"""
import argparse
import asyncio
import hashlib
import json
import os
import re
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
import websockets

from tests import make_images
from tests.e2e.conftest import _free_port

ROOT = Path(__file__).resolve().parent.parent


async def viewer(http, base, frame_id, token, updates, ready, results):
    ws_url = base.replace("http", "ws") + f"/ws/frames/{frame_id}"
    got, latencies = [], []
    async with websockets.connect(ws_url) as ws:
        await ws.send(json.dumps({"type": "auth", "token": token}))
        hello = json.loads(await ws.recv())
        assert hello["event"] == "subscribed" and hello["version"] == 1, hello
        ready.append(1)
        while len(got) < updates:
            ev = json.loads(await asyncio.wait_for(ws.recv(), 20))
            recv_at = time.perf_counter()
            assert ev["event"] == "image_updated" and ev["frame_id"] == frame_id, ev
            body = (await http.get(ev["image_url"], headers={"Authorization": f"Bearer {token}"})).content
            assert hashlib.sha256(body).hexdigest() == ev["sha256"], "hash mismatch"
            got.append(ev["version"])
            latencies.append(recv_at - results["sent_at"][(frame_id, ev["version"])])
    results["viewers"].append((frame_id, got, latencies))


async def main(frames, viewers, updates):
    port = _free_port()
    base = f"http://127.0.0.1:{port}"
    env = {**os.environ, "MF_DATA_DIR": tempfile.mkdtemp(prefix="mf-sim-"), "MF_PUBLIC_URL": base,
           "MF_RATE_LOGIN": "100000", "MF_RATE_UPLOAD": "100000"}
    srv = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(port),
                            "--log-level", os.environ.get("SIM_LOG", "warning")], cwd=ROOT, env=env)
    try:
        async with httpx.AsyncClient(base_url=base, timeout=30, limits=httpx.Limits(max_connections=300)) as http:
            for _ in range(100):
                try:
                    (await http.get("/api/health")).raise_for_status(); break
                except httpx.HTTPError:
                    await asyncio.sleep(0.1)
            await http.post("/api/auth/register", json={"username": "sim_owner", "password": "simulation-pass-1"})
            tok = (await http.post("/api/auth/login", json={"username": "sim_owner", "password": "simulation-pass-1"})).json()["token"]
            owner = {"Authorization": f"Bearer {tok}"}

            frame_tokens = {}
            for _ in range(frames):
                r = await http.post("/api/frames", files={"file": ("b.png", make_images.bear("PNG"))}, headers=owner)
                fid = r.json()["frame_id"]
                svg = (await http.get(f"/api/frames/{fid}/svg", headers=owner)).text
                frame_tokens[fid] = re.search(r'access="([^"]+)"', svg).group(1)

            results = {"viewers": [], "sent_at": {}}
            ready = []
            tasks = [asyncio.create_task(viewer(http, base, fid, t, updates, ready, results))
                     for fid, t in frame_tokens.items() for _ in range(viewers)]
            while len(ready) < len(tasks):
                await asyncio.sleep(0.05)
            print(f"{len(tasks)} viewers connected ({viewers} per frame x {frames} frames)", flush=True)
            T0 = time.perf_counter()

            # Owner updates every frame `updates` times; ids interleave to stress the manager.
            for n in range(updates):
                img = (make_images.panda("PNG", (400 + n, 300)) if n % 2 == 0 else make_images.bear("PNG", (400 + n, 300)))
                for fid in frame_tokens:
                    await http.post(f"/api/frames/{fid}/upload", files={"file": ("u.png", img)}, headers=owner)
                    results["sent_at"][(fid, n + 2)] = time.perf_counter()     # approve = the moment viewers can be told
                    r = await http.post(f"/api/frames/{fid}/approve", headers=owner)
                    print(f"  t+{time.perf_counter()-T0:5.1f}s approved {fid} v{n+2}: notified {r.json()['notified_viewers']}", flush=True)
                    assert r.json()["notified_viewers"] == viewers, r.json()
            await asyncio.wait_for(asyncio.gather(*tasks), 60)

        expected = list(range(2, updates + 2))
        bad = [v for v in results["viewers"] if v[1] != expected]
        lat = [x for v in results["viewers"] for x in v[2]]
        print(f"every viewer received versions {expected} in order: {not bad}")
        print(f"events delivered: {len(lat)}   latency ms: median={statistics.median(lat)*1000:.1f} "
              f"p95={sorted(lat)[int(len(lat)*.95)]*1000:.1f} max={max(lat)*1000:.1f}")
        assert not bad, bad[:3]
        print("PASS")
    finally:
        srv.terminate(); srv.wait(timeout=10)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", type=int, default=5)
    ap.add_argument("--viewers", type=int, default=40)
    ap.add_argument("--updates", type=int, default=4)
    a = ap.parse_args()
    asyncio.run(main(a.frames, a.viewers, a.updates))
