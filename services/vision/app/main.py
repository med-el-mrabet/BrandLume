"""Vision service — photo pipeline for Banner Studio.

Stub only. Next session: background removal → face-centred crop → colour grade to the
style's tokens → rim light. Endpoints below define the contract the web app will call.
"""

from typing import Literal

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel

app = FastAPI(title="Banner Studio — vision", version="0.1.0")


class Health(BaseModel):
    status: Literal["ok"] = "ok"


class FaceBox(BaseModel):
    x: float
    y: float
    w: float
    h: float


class CutoutResult(BaseModel):
    cutout_url: str
    face: FaceBox | None = None


@app.get("/health", response_model=Health)
def health() -> Health:
    return Health()


@app.post("/v1/cutout", response_model=CutoutResult)
async def cutout(photo: UploadFile = File(...), style: str = "midnight-glow") -> CutoutResult:
    """Remove background, detect face, colour-grade to `style`. Not implemented yet."""
    raise HTTPException(status_code=501, detail="photo pipeline not implemented yet")
