"""Web UI:  streamlit run app.py   -> upload reference + target, tune, download results."""
import io
import tempfile
import zipfile
from pathlib import Path

import streamlit as st
from PIL import Image

import bitmorph

st.set_page_config(page_title="BitMorph", layout="wide")
st.title("BitMorph - make the target image look like the reference")

c1, c2 = st.columns(2)
ref_f = c1.file_uploader("Reference image (e.g. elephant)", type=["png", "jpg", "jpeg", "webp"])
tgt_f = c2.file_uploader("Target image (e.g. bear)", type=["png", "jpg", "jpeg", "webp"])

with st.sidebar:
    mode = st.selectbox("Mode", ["permute", "bitplane", "both"])
    auto = st.checkbox("Auto-mask reference subject (keep background)", value=True)
    blend = st.slider("Reference colour blend", 0.0, 1.0, 0.4, 0.05) if mode != "bitplane" else 0.0
    k = st.slider("Reference bit-planes kept (K)", 0, 8, 4) if mode != "permute" else 4
    iters = st.slider("Swap refinement rounds", 0, 1000, 300, 50) if mode != "bitplane" else 0

if ref_f and tgt_f and st.button("Morph", type="primary"):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        (d / "ref.png").write_bytes(ref_f.getvalue())
        (d / "tgt.png").write_bytes(tgt_f.getvalue())
        with st.spinner("Rearranging pixels..."):
            _, summary = bitmorph.run(d / "ref.png", d / "tgt.png", d / "out", mode, k, iters,
                                      0, False, auto, blend)
        st.image(str(d / "out" / "side_by_side.png"), caption="target | output | reference")
        st.dataframe(summary, hide_index=True)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            for f in (d / "out").iterdir():
                z.write(f, f.name)
        st.download_button("Download image + CSVs (zip)", buf.getvalue(), "bitmorph_output.zip")
