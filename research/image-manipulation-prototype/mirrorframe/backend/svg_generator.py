"""Builds the MIRRORFRAME SVG: a passive document (no scripts) holding identity + fallback image.

Built with ElementTree so every attribute is XML-escaped; nothing is string-concatenated.
"""
import base64
import xml.etree.ElementTree as ET

from .config import MF_NAMESPACE

SVG_NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG_NS)
ET.register_namespace("mf", MF_NAMESPACE)


def build_frame_svg(*, frame_id: str, version: int, viewer_url: str, access_token: str,
                    png_bytes: bytes, width: int, height: int) -> bytes:
    root = ET.Element(f"{{{SVG_NS}}}svg", {
        "viewBox": f"0 0 {width} {height}",
        "width": str(width),
        "height": str(height),
    })
    ET.SubElement(root, f"{{{SVG_NS}}}title").text = f"MIRRORFRAME {frame_id}"

    meta = ET.SubElement(root, f"{{{SVG_NS}}}metadata")
    ET.SubElement(meta, f"{{{MF_NAMESPACE}}}frame", {
        "id": frame_id,
        "version": str(version),
        "viewer": viewer_url,
        "access": access_token,
    })

    data_uri = "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")
    ET.SubElement(root, f"{{{SVG_NS}}}image", {
        "id": "fallback-image",
        "x": "0", "y": "0",
        "width": str(width),
        "height": str(height),
        "href": data_uri,
    })
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def read_frame_svg(svg_bytes: bytes) -> dict:
    """Parse one of our own SVGs (used by tests / tooling). Returns the metadata + fallback image."""
    root = ET.fromstring(svg_bytes)
    frame = root.find(f".//{{{MF_NAMESPACE}}}frame")
    image = root.find(f".//{{{SVG_NS}}}image[@id='fallback-image']")
    if frame is None or image is None:
        raise ValueError("Not a MIRRORFRAME SVG")
    href = image.get("href", "")
    prefix = "data:image/png;base64,"
    if not href.startswith(prefix):
        raise ValueError("Fallback image is not an embedded PNG")
    return {**frame.attrib, "png": base64.b64decode(href[len(prefix):]),
            "has_script": any(el.tag.endswith("}script") for el in root.iter())}
