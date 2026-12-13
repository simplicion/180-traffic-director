"""Live demo: the owner swaps a bear for a panda and two recipients' viewers change by themselves.

    python -m tests.demo_bear_to_panda            (from the mirrorframe/ folder)

Starts a throw-away server, drives the real dashboard and two real browser sessions (Chromium),
and writes screenshots + a combined proof image to demo_output/.
"""
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright

from tests import make_images
from tests.e2e.conftest import _free_port
from tests.e2e.helpers import animal, wait_connection, wait_version

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "demo_output"


def main():
    OUT.mkdir(exist_ok=True)
    port = _free_port()
    base = f"http://127.0.0.1:{port}"
    env = {**os.environ, "MF_DATA_DIR": tempfile.mkdtemp(prefix="mf-demo-"), "MF_PUBLIC_URL": base}
    server = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.main:app", "--port", str(port),
                               "--log-level", "warning"], cwd=ROOT, env=env)
    try:
        for _ in range(100):
            try:
                httpx.get(base + "/api/health", timeout=1).raise_for_status()
                break
            except httpx.HTTPError:
                time.sleep(0.1)
        run_demo(base)
    finally:
        server.terminate()
        server.wait(timeout=10)


def run_demo(base: str):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        owner_ctx = browser.new_context(accept_downloads=True, viewport={"width": 1000, "height": 1100})
        owner = owner_ctx.new_page()

        print("1. Owner logs in and creates a frame from the bear picture")
        owner.goto(base + "/dashboard")
        owner.fill("#username", "demo_owner"); owner.fill("#password", "demo-password-123")
        owner.click("#register-btn")
        expect(owner.locator("#auth-msg")).to_contain_text("Registered")
        owner.click("#login-btn")
        owner.set_input_files("#create-file", files=[{"name": "bear.jpg", "mimeType": "image/jpeg", "buffer": make_images.bear()}])
        owner.click("#create-btn")
        expect(owner.locator("#frame-panel")).to_be_visible()
        frame_id = owner.locator("#frame-id").inner_text()
        with owner.expect_download() as dl:
            owner.click("#download-svg")
        svg_path = OUT / f"{frame_id}.svg"
        dl.value.save_as(svg_path)
        original = svg_path.read_bytes()
        print(f"   created {frame_id}; SVG saved to {svg_path} ({len(original):,} bytes)")
        owner.screenshot(path=str(OUT / "1_dashboard_v1.png"))

        print("2. Two recipients, in separate browser sessions, import the SAME svg file")
        viewers = []
        for name in ("A", "B"):
            ctx = browser.new_context(viewport={"width": 700, "height": 760})
            page = ctx.new_page()
            page.goto(base + "/viewer")
            page.set_input_files("#svg-input", str(svg_path))
            wait_connection(page, "live"); wait_version(page, 1)
            print(f"   viewer {name}: shows {animal(page)}, version 1, connection live")
            page.screenshot(path=str(OUT / f"2_viewer_{name}_before.png"))
            viewers.append(page)

        print("3. Owner replaces the image with the panda and approves it")
        owner.set_input_files("#replace-file", files=[{"name": "panda.png", "mimeType": "image/png", "buffer": make_images.panda()}])
        owner.click("#upload-btn")
        expect(owner.locator("#pending-block")).to_be_visible()
        owner.screenshot(path=str(OUT / "3_dashboard_pending.png"))
        owner.click("#approve-btn")
        expect(owner.locator("#frame-version")).to_have_text("2")
        print("   dashboard:", owner.locator("#message").inner_text())

        print("4. Recipients' viewers update with no re-import and no new SVG")
        for name, page in zip("AB", viewers):
            wait_version(page, 2)
            print(f"   viewer {name}: now shows {animal(page)}, version 2")
            page.screenshot(path=str(OUT / f"4_viewer_{name}_after.png"))
        owner.screenshot(path=str(OUT / "4_dashboard_v2.png"))

        unchanged = svg_path.read_bytes() == original
        token = {"Authorization": "Bearer " + httpx.post(base + "/api/auth/login", json={"username": "demo_owner", "password": "demo-password-123"}).json()["token"]}
        same_on_server = httpx.get(f"{base}/api/frames/{frame_id}/svg", headers=token).content == original
        print(f"5. Original SVG unchanged: file={unchanged}, server copy={same_on_server}, frame id still {frame_id}")
        browser.close()

    # one proof image: [A before | A after] / [B before | B after]
    tiles = [Image.open(OUT / n).convert("RGB") for n in
             ("2_viewer_A_before.png", "4_viewer_A_after.png", "2_viewer_B_before.png", "4_viewer_B_after.png")]
    w, h = tiles[0].size
    labels = ["Viewer A - before (v1, bear)", "Viewer A - after (v2, panda)",
              "Viewer B - before (v1, bear)", "Viewer B - after (v2, panda)"]
    sheet = Image.new("RGB", (w * 2, (h + 34) * 2), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, (t, lab) in enumerate(zip(tiles, labels)):
        x, y = (i % 2) * w, (i // 2) * (h + 34)
        d.text((x + 10, y + 10), lab, fill=(0, 0, 0))
        sheet.paste(t, (x, y + 34))
    sheet.save(OUT / "bear_to_panda_proof.png")
    assert unchanged and same_on_server
    print(f"\nDone. Proof image: {OUT / 'bear_to_panda_proof.png'}")


if __name__ == "__main__":
    main()
