"""Replicate implementations of the model steps (versions pinned in config)."""

from __future__ import annotations

import io
import time
from typing import Any

import replicate
from PIL import Image

from ..config import REPLICATE_API_TOKEN, REPLICATE_MODELS
from .interfaces import Backends, RelightRequest


class ReplicateError(RuntimeError):
    pass


def _png(img: Image.Image) -> io.BytesIO:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    buf.name = "input.png"  # replicate uses the name for the upload's content type
    return buf


class _Runner:
    def __init__(self, token: str = REPLICATE_API_TOKEN, retries: int = 2):
        if not token:
            raise ReplicateError("REPLICATE_API_TOKEN is not set (services/vision/.env)")
        self.client = replicate.Client(api_token=token)
        self.retries = retries

    def run_image(self, model: str, inputs: dict[str, Any]) -> Image.Image:
        last: Exception | None = None
        for attempt in range(self.retries + 1):
            try:
                out = self.client.run(REPLICATE_MODELS[model], input=inputs)
                if isinstance(out, list):
                    out = out[0]
                data = out.read() if hasattr(out, "read") else _fetch(str(out))
                img = Image.open(io.BytesIO(data))
                img.load()
                return img
            except Exception as e:  # network blips, cold boots, 5xx
                last = e
                status = getattr(e, "status", None)
                if isinstance(status, int) and 400 <= status < 500 and status != 429:
                    break  # bad input, auth or billing: retrying can't help
                for v in inputs.values():
                    if isinstance(v, io.BytesIO):
                        v.seek(0)
                time.sleep(2 * (attempt + 1))
        raise ReplicateError(f"{model} failed: {last}") from last


def _fetch(url: str) -> bytes:
    import httpx

    r = httpx.get(url, timeout=120, follow_redirects=True)
    r.raise_for_status()
    return r.content


class ReplicateBiRefNet:
    def __init__(self, runner: _Runner, variant: str = "matting-hr"):
        self.r, self.variant = runner, variant

    def remove(self, image: Image.Image) -> Image.Image:
        out = self.r.run_image("birefnet", {
            "image": _png(image.convert("RGB")),
            "variant": self.variant,
            "output_format": "cutout",
            "refine_fg": True,  # foreground colour decontamination → no background-coloured halos
        })
        out = out.convert("RGBA")
        return out if out.size == image.size else out.resize(image.size, Image.LANCZOS)


class ReplicateRealESRGAN:
    def __init__(self, runner: _Runner):
        self.r = runner

    def upscale(self, image: Image.Image, scale: int) -> Image.Image:
        return self.r.run_image("real_esrgan", {
            "image": _png(image.convert("RGB")), "scale": scale, "face_enhance": False,
        }).convert("RGB")


class ReplicateCodeFormer:
    def __init__(self, runner: _Runner, fidelity: float = 0.7):
        self.r, self.fidelity = runner, fidelity

    def restore(self, image: Image.Image) -> Image.Image:
        out = self.r.run_image("codeformer", {
            "image": _png(image.convert("RGB")),
            "codeformer_fidelity": self.fidelity,  # higher = closer to the real person
            "upscale": 1, "background_enhance": False, "face_upsample": False,
        }).convert("RGB")
        return out if out.size == image.size else out.resize(image.size, Image.LANCZOS)


class ReplicateICLight:
    def __init__(self, runner: _Runner):
        self.r = runner

    def relight(self, req: RelightRequest) -> Image.Image:
        w, h = req.subject.size
        out = self.r.run_image("ic_light_bg", {
            "subject_image": _png(req.subject),
            "background_image": _png(req.light_plate),
            "prompt": req.prompt,
            "negative_prompt": "lowres, bad anatomy, deformed face, extra fingers, worst quality, watermark",
            "light_source": req.source,
            "width": w, "height": h,
            "highres_scale": 1.0,  # we only take IC-Light's low-frequency lighting
            "steps": 25, "cfg": 2.0, "seed": req.seed,
            "number_of_images": 1, "output_format": "png",
        }).convert("RGB")
        return out if out.size == (w, h) else out.resize((w, h), Image.LANCZOS)


def replicate_backends() -> Backends:
    r = _Runner()
    return Backends(
        name="replicate",
        remover=ReplicateBiRefNet(r),
        upscaler=ReplicateRealESRGAN(r),
        restorer=ReplicateCodeFormer(r),
        relighter=ReplicateICLight(r),
    )
