"""Local, no-cost backends for development and offline tests.

Quality is NOT production: the segmenter runs at 256×256 (soft, approximate hair), and
upscale/restore/relight are simple stand-ins. Use them to test geometry, crops, rim light,
profile photos and renderer wiring without spending Replicate credit.
Select with VISION_BACKEND=local.
"""

from __future__ import annotations

import hashlib
import threading

import cv2
import numpy as np
from PIL import Image

from ..config import ASSETS_DIR
from .interfaces import Backends, RelightRequest

SEGMENTER_URL = (
    "https://storage.googleapis.com/mediapipe-models/image_segmenter/"
    "selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite"
)
SEGMENTER_SHA256 = "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"

_lock = threading.Lock()
_segmenter = None


def _get_segmenter():
    global _segmenter
    with _lock:
        if _segmenter is None:
            import httpx
            from mediapipe.tasks.python import BaseOptions, vision

            p = ASSETS_DIR / "selfie_multiclass_256x256.tflite"
            if not p.exists():
                ASSETS_DIR.mkdir(parents=True, exist_ok=True)
                r = httpx.get(SEGMENTER_URL, timeout=120, follow_redirects=True)
                r.raise_for_status()
                if hashlib.sha256(r.content).hexdigest() != SEGMENTER_SHA256:
                    raise RuntimeError("segmenter checksum mismatch")
                p.write_bytes(r.content)
            _segmenter = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
                base_options=BaseOptions(model_asset_path=str(p)), output_confidence_masks=True,
            ))
        return _segmenter


class LocalSegmenter:
    def remove(self, image: Image.Image) -> Image.Image:
        import mediapipe as mp

        rgb = np.ascontiguousarray(np.asarray(image.convert("RGB")))
        res = _get_segmenter().segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        bg = res.confidence_masks[0].numpy_view().astype(np.float32)  # category 0 = background
        alpha = np.clip(1.0 - bg, 0, 1)
        alpha = cv2.resize(alpha, image.size, interpolation=cv2.INTER_LINEAR)
        # Edge-aware refinement guided by the photo (sharper than the raw 256px mask).
        if hasattr(cv2, "ximgproc"):
            alpha = cv2.ximgproc.guidedFilter(rgb.astype(np.float32) / 255, alpha, 8, 1e-4)
        alpha = np.clip((alpha - 0.1) / 0.8, 0, 1)
        return Image.fromarray(np.dstack([rgb, (alpha * 255).astype(np.uint8)]), "RGBA")


class LanczosUpscaler:
    def upscale(self, image: Image.Image, scale: int) -> Image.Image:
        return image.resize((image.width * scale, image.height * scale), Image.LANCZOS)


class IdentityRestorer:
    def restore(self, image: Image.Image) -> Image.Image:
        return image


class PlateTintRelighter:
    """Stand-in for IC-Light: tints the subject toward the light plate (low-frequency only)."""

    def relight(self, req: RelightRequest) -> Image.Image:
        s = np.asarray(req.subject).astype(np.float32)
        p = cv2.GaussianBlur(np.asarray(req.light_plate).astype(np.float32), (0, 0), 25)
        return Image.fromarray(np.clip(s * 0.8 + p * 0.35, 0, 255).astype(np.uint8))


def local_backends() -> Backends:
    return Backends(name="local", remover=LocalSegmenter(), upscaler=LanczosUpscaler(),
                    restorer=IdentityRestorer(), relighter=PlateTintRelighter())
