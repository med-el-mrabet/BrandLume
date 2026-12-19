"""Style light, done in code (no diffusion model): light plates and profile photos.

The CodeRelighter below is NOT used by the default pipeline any more (photo-fidelity rule: the
person is never relit or graded). It is kept for reference only.

CodeRelighter steps (intensities per style in packages/templates/src/themes/photo-light.json):
  1. neutralize — pull the photo's own colour cast (tungsten, green foliage…) toward neutral
  2. grade      — split-tone: shadows toward the theme background, highlights toward the glow
  3. key        — directional key light across the subject (light side up, far side down)
  4. wash       — coloured light spill from the glow on the light side (soft-light)
  5. shadow     — theme-tinted shade on the far side
  6. rim        — thin light along the alpha edge facing the light
Only colour/brightness change; every pixel keeps its position, so identity is preserved.
"""

from __future__ import annotations

import cv2
import numpy as np
from PIL import Image

from ..styles import LightTokens


def hex_rgb(h: str) -> np.ndarray:
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)


def _light_vec(direction: str) -> tuple[float, float]:
    return {"left": (-1.0, 0.0), "right": (1.0, 0.0), "top": (0.0, -1.0), "front": (0.0, 0.0)}[direction]


def light_plate(size: tuple[int, int], t: LightTokens, glow_gain: float = 1.0) -> Image.Image:
    """The style's light as an image: base gradient + a glow on the light's side."""
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = xx / w, yy / h
    a, b = hex_rgb(t.bg_from), hex_rgb(t.bg_to)
    k = np.clip(0.55 * u + 0.45 * v, 0, 1)[..., None]
    img = a * (1 - k) + b * k
    lx, ly = _light_vec(t.direction)
    gx, gy = 0.5 + 0.55 * lx, 0.42 + 0.5 * ly
    d = np.sqrt(((u - gx) * w / max(w, h)) ** 2 + ((v - gy) * h / max(w, h)) ** 2)
    glow = np.exp(-(d / 0.42) ** 2)[..., None] * glow_gain
    img = img + (hex_rgb(t.glow) - img) * np.clip(glow * 0.85, 0, 1)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")


def _luma(rgb: np.ndarray) -> np.ndarray:
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def _soft_light(base: np.ndarray, blend: np.ndarray) -> np.ndarray:
    """Pegtop soft-light, both in 0–1."""
    return (1 - 2 * blend) * base * base + 2 * blend * base


def _directional_ramp(a: np.ndarray, direction: str) -> np.ndarray:
    """0 on the far side of the subject → 1 on the side facing the light (subject bbox-relative)."""
    h, w = a.shape
    ys, xs = np.where(a > 0.5)
    if xs.size == 0:
        return np.zeros_like(a)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    lx, ly = _light_vec(direction)
    if lx:
        t = (xx - x0) / max(x1 - x0, 1)
        t = t if lx > 0 else 1 - t
    elif ly:
        t = 1 - (yy - y0) / max(y1 - y0, 1)
    else:
        return np.full_like(a, 0.5)
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


class CodeRelighter:
    def relight(self, cutout: Image.Image, t: LightTokens) -> Image.Image:
        arr = np.asarray(cutout.convert("RGBA")).astype(np.float32)
        rgb, a = arr[..., :3] / 255.0, arr[..., 3] / 255.0
        w = (a > 0.5).astype(np.float32)
        glow, bg_to, bg_from = hex_rgb(t.glow) / 255, hex_rgb(t.bg_to) / 255, hex_rgb(t.bg_from) / 255

        # 1. Neutralize the original colour cast (gray-world on the subject, partial).
        mean = (rgb * w[..., None]).sum((0, 1)) / max(w.sum(), 1)
        gain = mean.mean() / np.maximum(mean, 1e-3)
        rgb = rgb * (1 + t.neutralize * (gain - 1))

        # 2. Split-tone toward the theme.
        L = np.clip(_luma(rgb), 0, 1)[..., None]
        shadow_tint = np.clip(bg_to * 1.6 + 0.04, 0, 1)
        high_tint = 0.8 + 0.2 * glow
        rgb = rgb + t.grade * ((1 - L) ** 2 * (shadow_tint - rgb) * 0.45 + L ** 2 * (high_tint - rgb) * 0.12)

        # 3–5. Directional key light, coloured wash on the light side, tinted shade on the far side.
        ramp = cv2.GaussianBlur(_directional_ramp(a, t.direction), (0, 0), 25)[..., None]
        rgb = rgb * (1 + t.key * (ramp - 0.5) * 0.9)
        rgb = np.clip(rgb, 0, 1)
        washed = _soft_light(rgb, np.broadcast_to(glow, rgb.shape))
        rgb = rgb + (washed - rgb) * (t.wash * ramp * 1.6)
        rgb = rgb * (1 - t.shadow * (1 - ramp) * 0.35) + bg_from * (t.shadow * (1 - ramp) * 0.12)

        out = np.dstack([np.clip(rgb, 0, 1) * 255, arr[..., 3]]).astype(np.uint8)
        return add_rim_light(Image.fromarray(out, "RGBA"), t)


def add_rim_light(rgba: Image.Image, t: LightTokens, width_px: float = 7.0) -> Image.Image:
    """Thin light along the subject edge on the side facing the light (screen blend)."""
    arr = np.asarray(rgba.convert("RGBA")).astype(np.float32)
    a = arr[..., 3] / 255.0
    solid = (a > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(solid, cv2.DIST_L2, 5)
    band = np.exp(-dist / width_px) * a
    soft = cv2.GaussianBlur(a, (0, 0), 6)
    gx, gy = cv2.Sobel(soft, cv2.CV_32F, 1, 0), cv2.Sobel(soft, cv2.CV_32F, 0, 1)
    n = np.sqrt(gx ** 2 + gy ** 2) + 1e-6
    ox, oy = -gx / n, -gy / n  # outward normal
    lx, ly = _light_vec(t.direction)
    facing = np.clip(ox * lx + oy * ly, 0, 1) ** 1.4 if (lx or ly) else np.full_like(a, 0.35)
    k = (band * facing * t.rim_strength)[..., None]
    c = hex_rgb(t.rim) / 255.0
    rgb = arr[..., :3] / 255.0
    rgb = 1 - (1 - rgb) * (1 - k * c)  # screen
    return Image.fromarray(np.dstack([np.clip(rgb * 255, 0, 255), arr[..., 3]]).astype(np.uint8), "RGBA")


def profile_photo(cutout: Image.Image, t: LightTokens, eyes_y: float, head_top_y: float,
                  bottom_cut: float | None, size: int = 800) -> Image.Image:
    """Square profile photo: the UNTOUCHED cutout (fidelity rule) over the style's light plate,
    face centred for LinkedIn's circle crop. Light and vignette are on the plate, behind the person.
    Rules: eyes at 44% of height, head top at 16%, eye midpoint centred horizontally. Lanczos
    resampling; a small photo is enlarged only by plain interpolation (and the user is warned)."""
    W, H = cutout.size
    s = (0.44 - 0.16) * size / ((eyes_y - head_top_y) * H)
    if bottom_cut is not None:
        # Tight crop: zoom in (max 1.35×) so the cut moves toward/below the circle's edge.
        need = (0.96 - 0.44) * size / ((bottom_cut - eyes_y) * H)
        s = min(max(s, need), s * 1.35)
    sub = cutout.resize((round(W * s), round(H * s)), Image.LANCZOS)
    x = round(size / 2 - sub.width / 2)
    y = round(0.44 * size - eyes_y * H * s)
    plate = light_plate((size, size), t, glow_gain=0.9)
    # Gentle vignette keeps the face as the brightest area inside the circle.
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    vig = 1 - 0.35 * np.clip(np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2) / 0.71, 0, 1) ** 2
    plate = Image.fromarray((np.asarray(plate).astype(np.float32) * vig[..., None]).astype(np.uint8))
    plate.paste(sub, (x, y), sub)
    return plate
