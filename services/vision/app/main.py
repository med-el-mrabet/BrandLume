"""Vision service — turns a user photo into a clean, faithful cutout placed for the banner.

All models run locally (no paid APIs). POST /process-photo  (multipart)
  photo:  image file (JPG/PNG/WebP/HEIC-as-JPEG), ≤ 15 MB
  style:  style id, e.g. "midnight-glow"
  tokens: optional JSON overriding the style's LightTokens (glow colour, direction, …)
→ JSON PhotoResult with URLs to cutout.png, aligned.png, profile_800.png, profile_400.png
(the person is never relit, restored or upscaled: see the photo-fidelity rule in CLAUDE.md)
  plus the crop box (in original-photo pixels) and canvas geometry.
"""

from __future__ import annotations

import asyncio
import json
import threading
from functools import lru_cache

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ValidationError

from .config import DATA_DIR, VISION_BACKEND
from .pipeline.face import FaceError
from .pipeline.interfaces import Backends, make_backends
from .pipeline.process import process_photo
from .styles import style_lights

MAX_UPLOAD = 15 * 1024 * 1024

app = FastAPI(title="BrandLume — vision", version="0.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])
DATA_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/files", StaticFiles(directory=DATA_DIR), name="files")


@lru_cache(maxsize=1)
def get_backends() -> Backends:
    return make_backends(VISION_BACKEND)


class Health(BaseModel):
    status: str = "ok"
    backend: str = VISION_BACKEND
    styles: list[str] = sorted(style_lights())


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
    return result.__dict__


@app.post("/process-photo/stream")
async def process_stream(
    photo: UploadFile = File(...),
    style: str = Form("midnight-glow"),
    tokens: str | None = Form(None),
) -> StreamingResponse:
    """Same as /process-photo, streamed as server-sent events:
    `event: step` {step, state} as each stage runs, then `event: result` (the PhotoResult) or
    `event: error` {status, message}. Stages: detect, background, align, profile."""
    data = await photo.read(MAX_UPLOAD + 1)
    loop = asyncio.get_running_loop()
    q: asyncio.Queue = asyncio.Queue()

    def put(event: str, payload: dict):
        loop.call_soon_threadsafe(q.put_nowait, (event, payload))

    def work():
        try:
            if len(data) > MAX_UPLOAD:
                raise HTTPException(413, "Photo is larger than 15 MB.")
            if not data:
                raise HTTPException(400, "Empty upload.")
            override = json.loads(tokens) if tokens else None
            res = process_photo(data, style, override, get_backends(),
                                progress=lambda st, state: put("step", {"step": st, "state": state}))
            put("result", res.__dict__)
        except FaceError as e:
            put("error", {"status": 422, "message": str(e)})
        except HTTPException as e:
            put("error", {"status": e.status_code, "message": e.detail})
        except Exception as e:  # model failure: user-facing message, details in the log
            print("process-photo/stream failed:", repr(e))
            put("error", {"status": 502, "message": "Photo processing failed. Please try again."})
        finally:
            put("end", {})

    threading.Thread(target=work, daemon=True).start()

    async def events():
        while True:
            event, payload = await q.get()
            if event == "end":
                return
            yield f"event: {event}\ndata: {json.dumps(payload)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})
