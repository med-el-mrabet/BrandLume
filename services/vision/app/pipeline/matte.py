"""Matte clean-up applied after ANY background remover (defence in depth against halos).

1. keep_subject: drop stray blobs (people/objects behind) — keep the component with the face.
2. decontaminate: re-estimate edge colours so semi-transparent hair carries no background colour.
3. fade_frame_edges: where the subject is cut by the photo's own frame (tight crops, rotated
   selfies), fade instead of ending in a hard straight line.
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


def decontaminate(rgba: Image.Image, sigma: float | None = None) -> Image.Image:
    """Approximate foreground estimation (blur-fusion style):
    I = a·F + (1−a)·B  →  F = (I − (1−a)·B) / a, with B estimated from nearby background."""
    arr = np.asarray(rgba.convert("RGBA")).astype(np.float32)
    rgb, a = arr[..., :3], arr[..., 3] / 255.0
    sigma = sigma or max(4.0, 0.006 * max(a.shape))

    def mblur(img, w):
        num = cv2.GaussianBlur(img * w[..., None], (0, 0), sigma)
        den = cv2.GaussianBlur(w, (0, 0), sigma)[..., None]
        return num / np.maximum(den, 1e-4), den[..., 0]

    bg_w = (a < 0.05).astype(np.float32)
    fg_w = (a > 0.95).astype(np.float32)
    B, _ = mblur(rgb, bg_w)
    Fs, fg_cov = mblur(rgb, fg_w)
    edge = (a > 0.02) & (a < 0.98)
    am = np.maximum(a, 0.15)[..., None]
    F = (rgb - (1 - a)[..., None] * B) / am
    F = np.clip(F, 0, 255)
    # Very faint pixels: equation is unstable → lean on nearby solid foreground colour.
    t = np.clip((a - 0.02) / 0.3, 0, 1)[..., None]
    F = t * F + (1 - t) * np.where(fg_cov[..., None] > 1e-3, Fs, F)
    out = rgb.copy()
    out[edge] = F[edge]
    return Image.fromarray(np.dstack([out, arr[..., 3]]).astype(np.uint8), "RGBA")


def fade_frame_edges(rgba: Image.Image, frame: np.ndarray, fade_px: int) -> tuple[Image.Image, float | None]:
    """Soft-fade the subject wherever it would otherwise end in a hard line:
      - photo-frame edges inside the canvas (`frame` = 255 where the canvas pixel came from the photo):
        tight crops, rotated selfies;
      - the canvas's left, right and top edges (arms/shoulders/hair running off the cutout).
    The canvas BOTTOM is never faded: the body is meant to continue below the banner.
    Returns the faded image and the normalised y of the highest photo-frame cut below the eyes
    (None if the photo itself doesn't cut the subject) — side contacts don't count as cuts."""
    arr = np.asarray(rgba).copy()
    a = arr[..., 3].astype(np.float32)
    h, w = a.shape
    solid = a > 127
    inside = (frame > 127).astype(np.uint8)
    d_frame = cv2.distanceTransform(inside, cv2.DIST_L2, 5)
    xs = np.arange(w, dtype=np.float32)
    d_side = np.minimum(xs, w - 1 - xs)[None, :].repeat(h, axis=0)
    d_top = np.arange(h, dtype=np.float32)[:, None].repeat(w, axis=1)

    def ramp(d, length):
        t = np.clip(d / max(length, 1), 0, 1)
        return t * t * (3 - 2 * t)  # smoothstep

    # Each edge type gets its own fade length: photo-frame cuts medium, canvas sides long
    # (arms/shoulders should dissolve), canvas top short (don't dim hair).
    f = np.minimum.reduce([ramp(d_frame, fade_px), ramp(d_side, int(0.12 * w)), ramp(d_top, int(0.02 * h))])
    arr[..., 3] = (a * f).astype(np.uint8)
    cut_rows = np.where((solid & (d_frame < 2.5)).sum(axis=1) > 0.02 * w)[0]
    cut_rows = cut_rows[cut_rows > 0.38 * h]
    return Image.fromarray(arr, "RGBA"), (round(float(cut_rows.min()) / h, 4) if cut_rows.size else None)
