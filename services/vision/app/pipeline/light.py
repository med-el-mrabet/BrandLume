"""Style light: light plates, IC-Light detail-preserving transfer, rim light, profile photo.

Identity rule: diffusion relighting can subtly change a face. We only take the LOW-frequency
lighting from IC-Light and add it onto the original photo, so every facial detail (high
frequencies) comes from the real person.
"""

from __future__ import annotations

import cv2
import numpy as np
from PIL import Image

from ..styles import LightTokens

GREY = (128, 128, 128)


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


def on_grey(rgba: Image.Image) -> Image.Image:
    bg = Image.new("RGB", rgba.size, GREY)
    bg.paste(rgba, mask=rgba.getchannel("A"))
    return bg


def ic_light_source(direction: str) -> str:
    return {"left": "Left Light", "right": "Right Light", "top": "Top Light"}.get(direction, "Use Background Image")


def _masked_blur(img: np.ndarray, a: np.ndarray, sigma: float) -> np.ndarray:
    """Gaussian blur that ignores pixels outside the subject (no background bleeding in)."""
    num = cv2.GaussianBlur(img * a[..., None], (0, 0), sigma)
    den = cv2.GaussianBlur(a, (0, 0), sigma)[..., None]
    return num / np.maximum(den, 1e-3)


def transfer_lighting(original: Image.Image, relit: Image.Image, strength: float, sigma: float = 14.0) -> Image.Image:
    """original (RGBA cutout) + strength × (lowpass(relit) − lowpass(original)), within the alpha."""
    o = np.asarray(original.convert("RGBA")).astype(np.float32)
    rgb, a = o[..., :3], o[..., 3] / 255.0
    r = np.asarray(relit.convert("RGB").resize(original.size, Image.LANCZOS)).astype(np.float32)
    solid = (a > 0.5).astype(np.float32)  # lighting is estimated on the solid subject only
    delta = _masked_blur(r, solid, sigma) - _masked_blur(rgb, solid, sigma)
    out = np.clip(rgb + strength * delta, 0, 255)
    return Image.fromarray(np.dstack([out, o[..., 3]]).astype(np.uint8), "RGBA")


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


def profile_photo(relit: Image.Image, t: LightTokens, eyes_y: float, head_top_y: float,
                  bottom_cut: float | None, size: int = 800) -> Image.Image:
    """Square profile photo on the style background, face centred for LinkedIn's circle crop.
    Rules: eyes at 44% of height, head top at 16%, eye midpoint centred horizontally."""
    W, H = relit.size
    s = (0.44 - 0.16) * size / ((eyes_y - head_top_y) * H)
    if bottom_cut is not None:
        # Tight crop: zoom in (max 1.35×) so the cut moves toward/below the circle's edge.
        need = (0.96 - 0.44) * size / ((bottom_cut - eyes_y) * H)
        s = min(max(s, need), s * 1.35)
    sub = relit.resize((round(W * s), round(H * s)), Image.LANCZOS)
    x = round(size / 2 - sub.width / 2)
    y = round(0.44 * size - eyes_y * H * s)
    plate = light_plate((size, size), t, glow_gain=0.9)
    # Gentle vignette keeps the face as the brightest area inside the circle.
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    vig = 1 - 0.35 * np.clip(np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2) / 0.71, 0, 1) ** 2
    plate = Image.fromarray((np.asarray(plate).astype(np.float32) * vig[..., None]).astype(np.uint8))
    plate.paste(sub, (x, y), sub)
    return plate
