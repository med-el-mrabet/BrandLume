"""Service configuration: paths, secrets, pinned model versions."""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent.parent
load_dotenv(SERVICE_ROOT / ".env")

#: Where processed outputs are stored and served from (/files/...). Content-addressed.
DATA_DIR = Path(os.environ.get("VISION_DATA_DIR", SERVICE_ROOT / ".data"))
#: Downloaded local model assets (MediaPipe).
ASSETS_DIR = SERVICE_ROOT / ".assets"
#: Public base URL used in responses so the renderer/browser can fetch outputs.
PUBLIC_BASE_URL = os.environ.get("VISION_PUBLIC_URL", "http://localhost:8100").rstrip("/")

#: Backend set for the model steps. "local" = free on-device models (default). Paid/GPU
#: backends can be added behind the same interfaces (app/pipeline/interfaces.py).
VISION_BACKEND = os.environ.get("VISION_BACKEND", "local")

#: Bump when pipeline changes alter outputs, to invalidate the result cache.
PIPELINE_VERSION = 7  # 7: photo fidelity (no relight/restore/upscale, matting refinement)


#: MediaPipe face landmarker (runs locally).
FACE_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
)
FACE_LANDMARKER_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"

#: Local model assets (downloaded once, pinned by sha256).
REMBG_MODEL = "birefnet-portrait"  # MIT; rembg downloads it to U2NET_HOME
REALESRGAN_BIN = ASSETS_DIR / "realesrgan" / "realesrgan-ncnn-vulkan"  # BSD-3, release v0.2.5.0
# Same release for each OS (the Docker image runs the Linux build on Mesa's CPU Vulkan driver).
_REALESRGAN_BUILDS = {
    "darwin": ("macos", "e0ad05580abfeb25f8d8fb55aaf7bedf552c375b5b4d9bd3c8d59764d2cc333a"),
    "linux": ("ubuntu", "e5aa6eb131234b87c0c51f82b89390f5e3e642b7b70f2b9bbe95b6a285a40c96"),
}
_esr_os, REALESRGAN_ZIP_SHA256 = _REALESRGAN_BUILDS["darwin" if sys.platform == "darwin" else "linux"]
REALESRGAN_ZIP_URL = (
    f"https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-{_esr_os}.zip"
)
GFPGAN_ONNX = ASSETS_DIR / "gfpgan" / "gfpgan_1.4.onnx"  # GFPGAN v1.4 (Apache-2.0), ONNX export by facefusion
GFPGAN_URL = "https://github.com/facefusion/facefusion-assets/releases/download/models-3.0.0/gfpgan_1.4.onnx"
GFPGAN_SHA256 = "accc4757b26bdb89b32b4d3500d4f79c9dff97c1dd7c7104bf9dcb95e3311385"
os.environ.setdefault("U2NET_HOME", str(ASSETS_DIR / "rembg"))
