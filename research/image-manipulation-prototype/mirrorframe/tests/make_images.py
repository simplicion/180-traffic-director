"""Generates the test pictures (a bear and a panda) so tests need no external files."""
import io

from PIL import Image, ImageDraw


def _png(img: Image.Image, fmt="PNG") -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def bear(fmt="JPEG", size=(400, 300)) -> bytes:
    w, h = size
    img = Image.new("RGB", size, (70, 110, 60))                       # green forest
    d = ImageDraw.Draw(img)
    cx, cy = w // 2, h // 2
    d.ellipse((cx - 60, cy - 100, cx - 20, cy - 60), fill=(110, 70, 30))    # ears
    d.ellipse((cx + 20, cy - 100, cx + 60, cy - 60), fill=(110, 70, 30))
    d.ellipse((cx - 80, cy - 80, cx + 80, cy + 70), fill=(130, 85, 40))     # head
    d.ellipse((cx - 30, cy - 5, cx + 30, cy + 45), fill=(200, 160, 110))    # muzzle
    d.ellipse((cx - 8, cy + 2, cx + 8, cy + 14), fill=(20, 15, 10))         # nose
    d.ellipse((cx - 45, cy - 40, cx - 33, cy - 28), fill=(10, 10, 10))      # eyes
    d.ellipse((cx + 33, cy - 40, cx + 45, cy - 28), fill=(10, 10, 10))
    return _png(img, fmt)


def panda(fmt="PNG", size=(400, 300)) -> bytes:
    w, h = size
    img = Image.new("RGB", size, (225, 235, 245))                     # pale sky
    d = ImageDraw.Draw(img)
    cx, cy = w // 2, h // 2
    d.ellipse((cx - 85, cy - 105, cx - 35, cy - 55), fill=(15, 15, 15))     # ears
    d.ellipse((cx + 35, cy - 105, cx + 85, cy - 55), fill=(15, 15, 15))
    d.ellipse((cx - 80, cy - 80, cx + 80, cy + 70), fill=(250, 250, 250))   # head
    d.ellipse((cx - 55, cy - 40, cx - 20, cy), fill=(15, 15, 15))           # eye patches
    d.ellipse((cx + 20, cy - 40, cx + 55, cy), fill=(15, 15, 15))
    d.ellipse((cx - 10, cy + 5, cx + 10, cy + 20), fill=(15, 15, 15))       # nose
    return _png(img, fmt)


def dominant_rgb(png_bytes: bytes, point=(5, 5)) -> tuple:
    """Colour at a point; handy to tell bear (green corner) from panda (pale corner)."""
    return Image.open(io.BytesIO(png_bytes)).convert("RGB").getpixel(point)


if __name__ == "__main__":  # python -m tests.make_images  -> writes samples next to this file
    import pathlib
    here = pathlib.Path(__file__).parent
    (here / "bear.jpg").write_bytes(bear("JPEG"))
    (here / "panda.png").write_bytes(panda("PNG"))
    print("wrote bear.jpg and panda.png")
