"""Real-server + real-browser fixtures. Starts uvicorn on a free port with a throw-away data dir."""
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Server:
    def __init__(self, base: str):
        self.base = base
        self.http = httpx.Client(base_url=base, timeout=15)

    def owner(self, username="alice", password="correct-horse-battery") -> dict:
        self.http.post("/api/auth/register", json={"username": username, "password": password})
        tok = self.http.post("/api/auth/login", json={"username": username, "password": password}).json()["token"]
        return {"Authorization": f"Bearer {tok}"}

    def create_frame(self, owner: dict, image: bytes, name="bear.jpg") -> str:
        r = self.http.post("/api/frames", files={"file": (name, image)}, headers=owner)
        r.raise_for_status()
        return r.json()["frame_id"]

    def svg(self, owner: dict, frame_id: str) -> bytes:
        return self.http.get(f"/api/frames/{frame_id}/svg", headers=owner).content

    def replace(self, owner: dict, frame_id: str, image: bytes) -> dict:
        self.http.post(f"/api/frames/{frame_id}/upload", files={"file": ("x.png", image)}, headers=owner).raise_for_status()
        r = self.http.post(f"/api/frames/{frame_id}/approve", headers=owner)
        r.raise_for_status()
        return r.json()


@pytest.fixture(scope="session")
def server(tmp_path_factory):
    port = _free_port()
    base = f"http://127.0.0.1:{port}"
    env = {**os.environ, "MF_DATA_DIR": str(tmp_path_factory.mktemp("mf-data")), "MF_PUBLIC_URL": base,
           "MF_RATE_LOGIN": "1000", "MF_RATE_UPLOAD": "1000"}
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(port),
                             "--log-level", "warning"], cwd=ROOT, env=env)
    try:
        for _ in range(100):
            try:
                if httpx.get(base + "/api/health", timeout=1).status_code == 200:
                    break
            except httpx.HTTPError:
                time.sleep(0.1)
        else:
            raise RuntimeError("server did not start")
        yield Server(base)
    finally:
        proc.terminate()
        proc.wait(timeout=10)


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def new_context(browser):
    """Factory for isolated browser sessions (own storage, like separate devices)."""
    made = []

    def make(**kw):
        ctx = browser.new_context(**kw)
        ctx.set_default_timeout(15000)
        made.append(ctx)
        return ctx

    yield make
    for c in made:
        c.close()


@pytest.fixture
def owner(server):
    return server.owner()
