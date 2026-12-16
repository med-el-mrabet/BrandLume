"""Free, on-device backends (no paid APIs).

  background  rembg + BiRefNet-portrait (ONNX, CPU/CoreML)              MIT
  upscale     Real-ESRGAN x4plus, ncnn-vulkan binary (GPU via MoltenVK)  BSD-3
  restore     GFPGAN v1.4 ONNX (onnxruntime, CoreML when available)      Apache-2.0
  relight     code: grade + key light + colour wash + rim (light.py)     —
"""

from __future__ import annotations

import hashlib
import logging
import subprocess
import tempfile
import threading
import zipfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

from ..config import (
    ASSETS_DIR, GFPGAN_ONNX, GFPGAN_SHA256, GFPGAN_URL, REALESRGAN_BIN, REALESRGAN_ZIP_SHA256,
    REALESRGAN_ZIP_URL, REMBG_MODEL,
)
from . import face as F
from .interfaces import Backends
from .light import CodeRelighter

log = logging.getLogger(__name__)

_lock = threading.Lock()


def _download(url: str, dest: Path, sha256: str) -> None:
    import httpx

    dest.parent.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha256()
    tmp = dest.with_suffix(dest.suffix + ".part")
    with httpx.stream("GET", url, follow_redirects=True, timeout=600) as r, open(tmp, "wb") as f:
        r.raise_for_status()
        for chunk in r.iter_bytes(1 << 20):
            h.update(chunk)
            f.write(chunk)
    if h.hexdigest() != sha256:
        tmp.unlink()
        raise RuntimeError(f"checksum mismatch for {url}")
    tmp.rename(dest)


class RembgBiRefNet:
    """rembg's birefnet-portrait session + alpha matting refinement on the soft edge band."""

    def __init__(self, model: str = REMBG_MODEL):
        self.model = model
        self._session = None

    def _get(self):
        with _lock:
            if self._session is None:
                from rembg import new_session

                self._session = new_session(self.model)
            return self._session

    def remove(self, image: Image.Image) -> Image.Image:
        from rembg import remove

        rgb = image.convert("RGB")
        mask = remove(rgb, session=self._get(), only_mask=True, post_process_mask=False)
        mask = mask.convert("L").resize(rgb.size, Image.LANCZOS)
        return Image.merge("RGBA", (*rgb.split(), mask))


class NcnnRealESRGAN:
    def __init__(self, binary: Path = REALESRGAN_BIN):
        self.bin = binary

    def _ensure(self) -> None:
        if self.bin.exists():
            return
        with _lock:
            if self.bin.exists():
                return
            z = ASSETS_DIR / "realesrgan" / "release.zip"
            _download(REALESRGAN_ZIP_URL, z, REALESRGAN_ZIP_SHA256)
            with zipfile.ZipFile(z) as zf:
                for name in zf.namelist():
                    base = Path(name).name
                    if base == "realesrgan-ncnn-vulkan" or base.startswith("realesrgan-x4plus."):
                        target = self.bin if base == "realesrgan-ncnn-vulkan" else self.bin.parent / "models" / base
                        target.parent.mkdir(parents=True, exist_ok=True)
                        target.write_bytes(zf.read(name))
            self.bin.chmod(0o755)
            z.unlink()

    def upscale(self, image: Image.Image, scale: int) -> Image.Image:
        try:
            return self._upscale(image, scale)
        except (OSError, subprocess.SubprocessError) as e:
            # No Vulkan device / binary unavailable on this host: never fail the photo — a sharpened
            # Lanczos upscale keeps the pipeline going (GFPGAN still restores the face afterwards).
            log.warning("Real-ESRGAN unavailable (%s); using Lanczos upscale", e)
            out = image.convert("RGB").resize((image.width * scale, image.height * scale), Image.LANCZOS)
            return out.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))

    def _upscale(self, image: Image.Image, scale: int) -> Image.Image:
        self._ensure()
        with tempfile.TemporaryDirectory() as d:
            src, dst = Path(d) / "in.png", Path(d) / "out.png"
            image.convert("RGB").save(src)
            # x4plus is the quality model; for ×2 we run ×4 and downscale (sharper than a ×2 model).
            subprocess.run(
                [str(self.bin), "-i", str(src), "-o", str(dst), "-n", "realesrgan-x4plus",
                 "-m", str(self.bin.parent / "models"), "-s", "4"],
                check=True, capture_output=True, timeout=300,
            )
            out = Image.open(dst).convert("RGB")
            out.load()
        if scale != 4:
            out = out.resize((image.width * scale, image.height * scale), Image.LANCZOS)
        return out


# FFHQ 5-point template for 512×512 crops (GFPGAN / facexlib convention):
# viewer-left eye, viewer-right eye, nose tip, mouth viewer-left corner, mouth viewer-right corner.
_FFHQ_512 = np.array([[192.98138, 239.94708], [318.90277, 240.1936], [256.63416, 314.01935],
                      [201.26117, 371.41043], [313.08905, 371.15118]], dtype=np.float32)


class GfpganOnnx:
    """GFPGAN v1.4 on the aligned face, pasted back with a feathered mask and blended with the
    original (`weight`) so the person still looks like themselves."""

    def __init__(self, weight: float = 0.7, path: Path = GFPGAN_ONNX):
        self.weight, self.path = weight, path
        self._sess = None

    def _get(self):
        with _lock:
            if self._sess is None:
                import onnxruntime as ort

                if not self.path.exists():
                    _download(GFPGAN_URL, self.path, GFPGAN_SHA256)
                opts = ort.SessionOptions()
                opts.log_severity_level = 3
                self._sess = ort.InferenceSession(
                    str(self.path), opts, providers=["CoreMLExecutionProvider", "CPUExecutionProvider"])
            return self._sess

    def restore(self, image: Image.Image) -> Image.Image:
        rgb = np.asarray(image.convert("RGB"))
        pts = F.five_points(F.detect_face(image))
        m, _ = cv2.estimateAffinePartial2D(pts, _FFHQ_512, method=cv2.LMEDS)
        face = cv2.warpAffine(rgb, m, (512, 512), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        x = (face.astype(np.float32) / 255.0 - 0.5) / 0.5
        out = self._get().run(None, {"input": x.transpose(2, 0, 1)[None]})[0][0]
        restored = np.clip((out.transpose(1, 2, 0) * 0.5 + 0.5) * 255, 0, 255).astype(np.float32)
        inv = cv2.invertAffineTransform(m)
        h, w = rgb.shape[:2]
        back = cv2.warpAffine(restored, inv, (w, h), flags=cv2.INTER_LANCZOS4)
        # Feathered elliptical mask: restore the face, leave hair/background edges untouched.
        mask = np.zeros((512, 512), np.float32)
        cv2.ellipse(mask, (256, 280), (190, 230), 0, 0, 360, 1.0, -1)
        mask = cv2.GaussianBlur(mask, (0, 0), 24)
        mask = cv2.warpAffine(mask, inv, (w, h))[..., None] * self.weight
        out_img = rgb.astype(np.float32) * (1 - mask) + back * mask
        return Image.fromarray(np.clip(out_img, 0, 255).astype(np.uint8))


def local_backends() -> Backends:
    return Backends(name="local", remover=RembgBiRefNet(), upscaler=NcnnRealESRGAN(),
                    restorer=GfpganOnnx(), relighter=CodeRelighter())
