"""Vision service — turns a user photo into a studio-quality cutout lit by the banner's light.

POST /process-photo  (multipart)
  photo:  image file (JPG/PNG/WebP/HEIC-as-JPEG), ≤ 15 MB
  style:  style id, e.g. "midnight-glow"
  tokens: optional JSON overriding the style's LightTokens (glow colour, direction, …)
→ JSON PhotoResult with URLs to cutout.png, relit.png, profile_800.png, profile_400.png
  plus the crop box (in original-photo pixels) and canvas geometry.
"""

from __future__ import annotations

import json
from functools import lru_cache

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ValidationError

from .config import DATA_DIR, VISION_BACKEND
from .pipeline.face import FaceError
from .pipeline.interfaces import Backends, make_backends
from .pipeline.process import process_photo
from .pipeline.replicate_backends import ReplicateError
from .styles import STYLE_LIGHTS

MAX_UPLOAD = 15 * 1024 * 1024

app = FastAPI(title="Banner Studio — vision", version="0.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])
DATA_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/files", StaticFiles(directory=DATA_DIR), name="files")


@lru_cache(maxsize=1)
def get_backends() -> Backends:
    return make_backends(VISION_BACKEND)


class Health(BaseModel):
    status: str = "ok"
    backend: str = VISION_BACKEND
    styles: list[str] = sorted(STYLE_LIGHTS)


@app.get("/health", response_model=Health)
def health() -> Health:
    return Health()


@app.post("/process-photo")
async def process(
    photo: UploadFile = File(...),
    style: str = Form("midnight-glow"),
    tokens: str | None = Form(None),
) -> dict:
    data = await photo.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Photo is larger than 15 MB.")
    if not data:
        raise HTTPException(400, "Empty upload.")
    try:
        override = json.loads(tokens) if tokens else None
        if override is not None and not isinstance(override, dict):
            raise ValueError("tokens must be a JSON object")
    except ValueError as e:
        raise HTTPException(400, f"Invalid tokens: {e}") from e
    try:
        result = await run_in_threadpool(process_photo, data, style, override, get_backends())
    except FaceError as e:
        raise HTTPException(422, str(e)) from e
    except ValidationError as e:
        raise HTTPException(400, f"Invalid tokens: {e.errors()}") from e
    except ReplicateError as e:
        raise HTTPException(502, f"Image model failed: {e}") from e
    return result.__dict__
