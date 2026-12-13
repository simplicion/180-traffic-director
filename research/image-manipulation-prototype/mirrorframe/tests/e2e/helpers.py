"""Small helpers shared by the browser tests."""
from playwright.sync_api import Page, expect

PIXEL_JS = """() => {
  const i = document.getElementById('frame-image');
  if (!i || i.hidden || !i.complete || !i.naturalWidth) return null;       // broken or hidden image
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const x = c.getContext('2d'); x.drawImage(i, 0, 0);
  return Array.from(x.getImageData(5, 5, 1, 1).data).slice(0, 3);
}"""


def corner(page: Page):
    return page.evaluate(PIXEL_JS)


def animal(page: Page):
    """'bear' (green-ish corner) / 'panda' (pale corner) / None when nothing valid is displayed."""
    px = corner(page)
    if px is None:
        return None
    return "bear" if px[0] < 120 else "panda"


def root(page: Page):
    return page.locator("#viewer-root")


def wait_connection(page: Page, state: str, timeout=15000):
    expect(root(page)).to_have_attribute("data-connection", state, timeout=timeout)


def wait_version(page: Page, version: int, timeout=15000):
    expect(root(page)).to_have_attribute("data-version", str(version), timeout=timeout)


def import_svg(page: Page, svg_bytes: bytes, name="frame.svg"):
    page.set_input_files("#svg-input", files=[{"name": name, "mimeType": "image/svg+xml", "buffer": svg_bytes}])
