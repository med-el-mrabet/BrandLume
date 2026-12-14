"""Service configuration: paths, secrets, pinned model versions."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

SERVICE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = SERVICE_ROOT.parent.parent
load_dotenv(SERVICE_ROOT / ".env")

REPLICATE_API_TOKEN = os.environ.get("REPLICATE_API_TOKEN", "")
#: Where processed outputs are stored and served from (/files/...). Content-addressed.
DATA_DIR = Path(os.environ.get("VISION_DATA_DIR", SERVICE_ROOT / ".data"))
#: Downloaded local model assets (MediaPipe).
ASSETS_DIR = SERVICE_ROOT / ".assets"
#: Public base URL used in responses so the renderer/browser can fetch outputs.
PUBLIC_BASE_URL = os.environ.get("VISION_PUBLIC_URL", "http://localhost:8100").rstrip("/")

#: "replicate" (production) or "local" (dev/offline stand-ins, lower quality).
VISION_BACKEND = os.environ.get("VISION_BACKEND", "replicate")

#: Bump when pipeline changes alter outputs, to invalidate the result cache.
PIPELINE_VERSION = 4

#: Replicate models, pinned to exact versions (checked 2026-12-14 via the Replicate API).
REPLICATE_MODELS = {
    # BiRefNet with matting variants + foreground colour refinement (no halos).
    "birefnet": "sprited/birefnet:21f2c4a9159af128ab9b9126401eebe7f8c5310841ed628b74a4c462df00da67",
    # IC-Light, background-conditioned: relights the subject from an image of the style's light.
    "ic_light_bg": "zsxkib/ic-light-background:60015df78a8a795470da6494822982140d57b150b9ef14354e79302ff89f69e3",
    "real_esrgan": "nightmareai/real-esrgan:b3ef194191d13140337468c916c2c5b96dd0cb06dffc032a022a31807f6a5ea8",
    "codeformer": "sczhou/codeformer:cc4956dd26fa5a7185d5660cc9100fab1b8070a1d1654a8bb5eb6d443b020bb2",
}

#: MediaPipe face landmarker (runs locally).
FACE_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
)
FACE_LANDMARKER_SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"
