#!/usr/bin/env python3
"""bitmorph - rewrite the pixels/bits of a TARGET image so it looks like a REFERENCE image.

Modes
-----
permute  : (the "chat" method) every target pixel (its 24 bits) is reused at most once,
           only its POSITION changes.  Target pixels are rank-matched by brightness to
           the reference layout, then improved by swap rounds that lower colour error.
           --auto-mask restricts this to the reference subject (e.g. the elephant);
           the background keeps the reference.  --blend mixes reference colour in.
bitplane : keep the top K bit-planes of each channel from the reference and the low
           (8-K) bit-planes from the target.  K=8 -> reference, K=0 -> target.
both     : permute, then bit-plane blend on top.

Outputs (in --out-dir): morphed.png, side_by_side.png, comparison.csv (per pixel),
summary.csv, mask.png (if a mask is used) and comparison.xlsx (--xlsx).
"""
import argparse
import os
import sys

import numpy as np
import pandas as pd
from PIL import Image

LUMA = np.array([0.299, 0.587, 0.114], dtype=np.float32)


# ----------------------------------------------------------------- core ops
def load_rgb(path, size=None):
    im = Image.open(path).convert("RGB")
    if size and im.size != size:
        im = im.resize(size, Image.Resampling.LANCZOS)
    return np.asarray(im, dtype=np.uint8)


def bitplane_merge(ref, tgt, keep_bits):
    """Top `keep_bits` bits from ref, the rest from tgt."""
    if not 0 <= keep_bits <= 8:
        raise ValueError("keep_bits must be 0..8")
    hi = np.uint8((0xFF << (8 - keep_bits)) & 0xFF)
    return (ref & hi) | (tgt & np.uint8(~hi & 0xFF))


def auto_mask(ref, margin=0.02):
    """Segment the main subject of the reference with GrabCut -> bool (h, w)."""
    import cv2
    h, w, _ = ref.shape
    mx, my = max(2, int(w * margin)), max(2, int(h * margin))
    m = np.zeros((h, w), np.uint8)
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(ref, cv2.COLOR_RGB2BGR), m, (mx, my, w - 2 * mx, h - 2 * my),
                bgd, fgd, 8, cv2.GC_INIT_WITH_RECT)
    fg = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return fg.astype(bool)


def permute_pixels(ref, tgt, iters=200, seed=0, mask=None):
    """Rearrange tgt's pixels onto ref's layout.

    Returns (out, src): src[dest] = flat index of the target pixel placed at dest,
    or -1 where the reference pixel was left untouched (outside the mask).
    With a mask, only as many target pixels as the mask holds are used, picked
    evenly by brightness rank so the target's full tonal range is kept.
    """
    h, w, _ = ref.shape
    n = h * w
    r_all = ref.reshape(n, 3).astype(np.float32)
    t_all = tgt.reshape(n, 3).astype(np.float32)
    dest = np.arange(n) if mask is None else np.flatnonzero(mask.reshape(-1))
    m = len(dest)
    if m < 2:
        raise ValueError("mask is empty")
    r = r_all[dest]

    t_rank = np.argsort(t_all @ LUMA, kind="stable")
    pick = t_rank if m == n else t_rank[np.linspace(0, n - 1, m).round().astype(np.int64)]
    ref_order = np.argsort(r @ LUMA, kind="stable")
    src_local = np.empty(m, dtype=np.int64)       # target index for each destination slot
    src_local[ref_order] = pick                   # darkest <-> darkest

    rng = np.random.default_rng(seed)
    for _ in range(iters):
        p = rng.permutation(m)
        a, b = p[: m // 2], p[m // 2: 2 * (m // 2)]
        ta, tb = t_all[src_local[a]], t_all[src_local[b]]
        cur = ((ta - r[a]) ** 2).sum(1) + ((tb - r[b]) ** 2).sum(1)
        new = ((tb - r[a]) ** 2).sum(1) + ((ta - r[b]) ** 2).sum(1)
        sw = new < cur
        sa, sb = a[sw], b[sw]
        src_local[sa], src_local[sb] = src_local[sb].copy(), src_local[sa].copy()

    out = ref.reshape(n, 3).copy()
    out[dest] = tgt.reshape(n, 3)[src_local]
    src = np.full(n, -1, dtype=np.int64)
    src[dest] = src_local
    return out.reshape(h, w, 3), src


def blend(a, b, weight_b):
    """(1-w)*a + w*b -> uint8."""
    return np.clip((1 - weight_b) * a.astype(np.float32) + weight_b * b.astype(np.float32),
                   0, 255).round().astype(np.uint8)


# ------------------------------------------------------------------ metrics
def popcount8(x):
    return np.unpackbits(x.astype(np.uint8)[..., None], axis=-1).sum(-1)


def psnr(a, b):
    mse = np.mean((a.astype(np.float64) - b.astype(np.float64)) ** 2)
    return mse, (float("inf") if mse == 0 else 10 * np.log10(255 ** 2 / mse))


def hexs(a):
    return [f"#{r:02X}{g:02X}{b:02X}" for r, g, b in a]


def bins(a):
    return [" ".join(f"{v:08b}" for v in p) for p in a]


# ------------------------------------------------------------------- report
def build_reports(ref, tgt, out, src, mode, keep_bits, out_dir, xlsx, orig_tgt_size,
                  mask_flat=None, blend_w=0.0):
    h, w, _ = ref.shape
    n = h * w
    ys, xs = np.divmod(np.arange(n), w)
    R, T, O = (a.reshape(n, 3) for a in (ref, tgt, out))
    flipped = popcount8(T ^ O).sum(1)                       # bits changed vs target
    region = (np.where(mask_flat, "subject (target pixels placed)", "background (reference kept)")
              if mask_flat is not None else np.full(n, "whole image"))

    df = pd.DataFrame({
        "X": xs, "Y": ys, "Region": region,
        "Target_source_X": np.where(src >= 0, src % w, -1) if src is not None else xs,
        "Target_source_Y": np.where(src >= 0, src // w, -1) if src is not None else ys,
        "Target_R": T[:, 0], "Target_G": T[:, 1], "Target_B": T[:, 2], "Target_hex": hexs(T),
        "Reference_R": R[:, 0], "Reference_G": R[:, 1], "Reference_B": R[:, 2],
        "Reference_hex": hexs(R),
        "Output_R": O[:, 0], "Output_G": O[:, 1], "Output_B": O[:, 2], "Output_hex": hexs(O),
        "Target_binary": bins(T), "Reference_binary": bins(R), "Output_binary": bins(O),
        "Bits_changed_vs_target": flipped,
        "Abs_error_before": np.abs(T.astype(int) - R.astype(int)).sum(1),
        "Abs_error_after": np.abs(O.astype(int) - R.astype(int)).sum(1),
    })
    df.to_csv(os.path.join(out_dir, "comparison.csv"), index=False)

    mse0, p0 = psnr(tgt, ref)
    mse1, p1 = psnr(out, ref)
    used_once = ("n/a" if src is None else
                 bool(len(np.unique(src[src >= 0])) == int((src >= 0).sum())))
    summary = pd.DataFrame([
        ("mode", mode),
        ("keep_bits (K)", keep_bits if mode != "permute" else "n/a"),
        ("reference blend weight", blend_w),
        ("canvas", f"{w} x {h}"),
        ("target original size", f"{orig_tgt_size[0]} x {orig_tgt_size[1]}"),
        ("total pixels", n),
        ("subject mask pixels", int(mask_flat.sum()) if mask_flat is not None else "full image"),
        ("total bits", n * 24),
        ("bits changed vs target", int(flipped.sum())),
        ("bits changed %", round(100 * flipped.sum() / (n * 24), 3)),
        ("MSE target vs reference (before)", round(mse0, 3)),
        ("MSE output vs reference (after)", round(mse1, 3)),
        ("PSNR before (dB)", round(p0, 3)),
        ("PSNR after (dB)", round(p1, 3) if np.isfinite(p1) else "inf"),
        ("each target pixel used at most once", used_once),
    ], columns=["Metric", "Value"])
    summary.to_csv(os.path.join(out_dir, "summary.csv"), index=False)

    if xlsx:
        with pd.ExcelWriter(os.path.join(out_dir, "comparison.xlsx")) as xw:
            summary.to_excel(xw, sheet_name="Summary", index=False)
            df.to_excel(xw, sheet_name="Pixels", index=False)
    return summary


# --------------------------------------------------------------------- main
def run(ref_path, tgt_path, out_dir, mode="permute", keep_bits=4, iters=200, seed=0,
        xlsx=False, use_mask=False, blend_w=0.0, mask_path=None):
    os.makedirs(out_dir, exist_ok=True)
    ref_img = Image.open(ref_path).convert("RGB")
    size = ref_img.size                       # output canvas = reference size
    orig_tgt_size = Image.open(tgt_path).size
    ref = np.asarray(ref_img, dtype=np.uint8)
    tgt = load_rgb(tgt_path, size)

    mask = None
    if mask_path:                             # user mask: white = subject
        mask = np.asarray(Image.open(mask_path).convert("L").resize(size)) > 127
    elif use_mask:
        mask = auto_mask(ref)
    if mask is not None:
        Image.fromarray((mask * 255).astype(np.uint8)).save(os.path.join(out_dir, "mask.png"))

    src = None
    if mode == "bitplane":
        out = bitplane_merge(ref, tgt, keep_bits)
        if mask is not None:
            out = np.where(mask[..., None], out, ref)
    else:
        out, src = permute_pixels(ref, tgt, iters, seed, mask)
        if blend_w > 0:
            sel = np.ones(ref.shape[:2], bool) if mask is None else mask
            out = np.where(sel[..., None], blend(out, ref, blend_w), out)
        if mode == "both":
            out = bitplane_merge(ref, out, keep_bits)

    Image.fromarray(out).save(os.path.join(out_dir, "morphed.png"))
    Image.fromarray(np.concatenate([tgt, out, ref], axis=1)).save(
        os.path.join(out_dir, "side_by_side.png"))            # target | output | reference
    summary = build_reports(ref, tgt, out, src, mode, keep_bits, out_dir, xlsx, orig_tgt_size,
                            None if mask is None else mask.reshape(-1),
                            0.0 if mode == "bitplane" else blend_w)
    return out, summary


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--reference", "-r", required=True, help="image to imitate (sets output size)")
    ap.add_argument("--target", "-t", required=True, help="image whose pixels/bits get rewritten")
    ap.add_argument("--out-dir", "-o", default="output")
    ap.add_argument("--mode", "-m", choices=["bitplane", "permute", "both"], default="permute")
    ap.add_argument("--keep-bits", "-k", type=int, default=4, help="reference bit-planes kept (0-8)")
    ap.add_argument("--iters", type=int, default=200, help="swap-refinement rounds")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--auto-mask", action="store_true",
                    help="GrabCut the reference subject; only it is rewritten, background stays")
    ap.add_argument("--mask", help="mask image (white = subject) instead of --auto-mask")
    ap.add_argument("--blend", type=float, default=0.0,
                    help="0-1 weight of reference colour mixed into rearranged pixels")
    ap.add_argument("--xlsx", action="store_true", help="also write comparison.xlsx")
    a = ap.parse_args(argv)
    _, s = run(a.reference, a.target, a.out_dir, a.mode, a.keep_bits, a.iters, a.seed,
               a.xlsx, a.auto_mask, a.blend, a.mask)
    print(s.to_string(index=False))
    print(f"\nWrote files to {os.path.abspath(a.out_dir)}")


if __name__ == "__main__":
    sys.exit(main())
