"""Matte clean-up applied after ANY background remover (defence in depth against halos).

Photo-fidelity rule (CLAUDE.md): the person is never edited. These steps only decide WHICH pixels
belong to the person (alpha) and remove leftover BACKGROUND colour from semi-transparent edge pixels.
Every fully opaque pixel keeps the original photo's exact colour.

1. keep_subject: drop stray blobs (people/objects behind) — keep the component with the face.
2. refine_matte: closed-form alpha matting on a thin trimap band around BiRefNet's edge (hair).
3. decontaminate: multi-level foreground estimation on edge pixels only (no background halo).
4. frame_cut: where the photo's own frame cuts the subject (used for the tight-crop warning).
   No feathering, no fades: the cutout's alpha is never reduced for looks.
"""

from __future__ import annotations

import cv2
import numpy as np
from PIL import Image


def keep_subject(rgba: Image.Image, face_xy: tuple[float, float], grow_px: int) -> Image.Image:
    arr = np.asarray(rgba.convert("RGBA")).copy()
    a = arr[..., 3]
    solid = (a > 127).astype(np.uint8)
    n, labels = cv2.connectedComponents(solid, connectivity=8)
    if n <= 2:
        return Image.fromarray(arr, "RGBA")
    fx, fy = int(np.clip(face_xy[0], 0, a.shape[1] - 1)), int(np.clip(face_xy[1], 0, a.shape[0] - 1))
    keep = labels[fy, fx]
    if keep == 0:  # face pixel not solid (shouldn't happen): keep the largest component
        keep = 1 + int(np.argmax(np.bincount(labels.ravel())[1:]))
    mask = (labels == keep).astype(np.uint8) * 255
    # Grow so soft hair strands next to the subject survive, then feather.
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow_px + 1, 2 * grow_px + 1))
    zone = cv2.GaussianBlur(cv2.dilate(mask, k), (0, 0), grow_px / 2).astype(np.float32) / 255
    arr[..., 3] = (a.astype(np.float32) * zone).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def refine_matte(rgba: Image.Image) -> Image.Image:
    """BiRefNet alpha → closed-form matting (Levin et al.) inside a thin unknown band, so fine hair
    strands get true partial alpha instead of a blurry edge. Solid inside and clear outside stay fixed."""
    from pymatting import estimate_alpha_cf

    arr = np.asarray(rgba.convert("RGBA"))
    a = arr[..., 3].astype(np.float64) / 255.0
    k = max(3, int(0.006 * max(a.shape)))
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))
    fg = cv2.erode((a > 0.95).astype(np.uint8), ker).astype(bool)
    bg = cv2.erode((a < 0.05).astype(np.uint8), ker).astype(bool)
    if fg.sum() == 0 or bg.sum() == 0:
        return rgba
    trimap = np.full(a.shape, 0.5)
    trimap[fg] = 1.0
    trimap[bg] = 0.0
    refined = estimate_alpha_cf(arr[..., :3].astype(np.float64) / 255.0, trimap)
    out = arr.copy()
    out[..., 3] = np.clip(np.round(refined * 255), 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def decontaminate(rgba: Image.Image) -> Image.Image:
    """Remove leftover background colour from semi-transparent edge pixels: estimate the true
    foreground colour F in I = a·F + (1−a)·B (multi-level estimation, Germer et al.). Only edge
    pixels (0 < a < 0.98) change; opaque pixels keep the photo's exact colour."""
    from pymatting import estimate_foreground_ml

    arr = np.asarray(rgba.convert("RGBA"))
    a = arr[..., 3].astype(np.float64) / 255.0
    edge = (a > 0.0) & (a < 0.98)
    if not edge.any():
        return rgba
    fg = estimate_foreground_ml(arr[..., :3].astype(np.float64) / 255.0, a)
    out = arr.copy()
    out[..., :3][edge] = np.clip(np.round(fg[edge] * 255), 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def frame_cut(rgba: Image.Image, frame: np.ndarray) -> float | None:
    """Normalised y of the highest place below the eyes where the photo's own frame cuts the
    subject (`frame` = 255 where the canvas pixel came from the photo), or None. Side contacts
    don't count. Measurement only: the cutout is not modified."""
    a = np.asarray(rgba)[..., 3]
    h, w = a.shape
    solid = a > 127
    inside = (frame > 127).astype(np.uint8)
    d_frame = cv2.distanceTransform(inside, cv2.DIST_L2, 5)
    cut_rows = np.where((solid & (d_frame < 2.5)).sum(axis=1) > 0.02 * w)[0]
    cut_rows = cut_rows[cut_rows > 0.38 * h]
    return round(float(cut_rows.min()) / h, 4) if cut_rows.size else None
