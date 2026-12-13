"""Image validation and normalisation.

Every accepted upload is *decoded and re-encoded* as a fresh PNG. That strips metadata and any
payload hidden in the original container, and guarantees browsers get a format they can show.
"""
import hashlib
import io

from PIL import Image, ImageOps, UnidentifiedImageError

from .config import Settings


class ImageRejected(ValueError):
    pass


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def normalise_to_png(raw: bytes, settings: Settings) -> tuple[bytes, int, int]:
    """Validate `raw` and return (png_bytes, width, height). Raises ImageRejected."""
    if not raw:
        raise ImageRejected("Empty file")
    if len(raw) > settings.max_upload_bytes:
        raise ImageRejected(f"File too large (limit {settings.max_upload_bytes // (1024 * 1024)} MB)")

    # Decompression-bomb guard: Pillow raises if pixel count is absurd.
    Image.MAX_IMAGE_PIXELS = settings.max_image_pixels
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            fmt = probe.format
            if fmt not in settings.allowed_formats:
                raise ImageRejected(f"Unsupported format {fmt!r}; allowed: {', '.join(settings.allowed_formats)}")
            if probe.width * probe.height > settings.max_image_pixels:
                raise ImageRejected("Image has too many pixels")
            probe.verify()                      # structural check (invalidates the object)
        with Image.open(io.BytesIO(raw)) as img:
            img.load()                          # full decode: truncated/corrupt files fail here
            img = ImageOps.exif_transpose(img)  # honour camera rotation before metadata is dropped
            img = img.convert("RGBA" if "A" in img.getbands() or img.mode == "P" else "RGB")
            if max(img.size) > settings.max_image_side:
                img.thumbnail((settings.max_image_side, settings.max_image_side), Image.Resampling.LANCZOS)
            out = io.BytesIO()
            img.save(out, format="PNG", optimize=True)
            return out.getvalue(), img.width, img.height
    except ImageRejected:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError) as exc:
        raise ImageRejected(f"Not a valid image: {exc.__class__.__name__}") from exc
