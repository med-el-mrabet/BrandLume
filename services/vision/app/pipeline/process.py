"""The photo pipeline: selfie in → aligned cutout + profile photos out.

PHOTO FIDELITY (hard rule, CLAUDE.md): the person must look exactly like their original photo.
We remove the background, crop, scale (Lanczos, downscale only) and position. We never relight,
grade, restore, beautify, sharpen or AI-upscale the person. Small photos get a friendly warning
instead of an upscale; the canvas then keeps the photo's native resolution."""

from __future__ import annotations

import hashlib
import io
import json
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

from ..config import DATA_DIR, PIPELINE_VERSION, PUBLIC_BASE_URL
from ..styles import LightTokens, resolve_tokens
from . import face as F
from . import light as L
from . import matte as M
from .interfaces import Backends

#: Below this face size (px, landmark bbox) the HD banner/profile export will look soft: warn.
SHARP_FACE_PX = 300
MAX_INPUT_SIDE = 4000


@dataclass
class PhotoResult:
    id: str
    style: str
    files: dict[str, str]  # name → URL
    #: Cutout geometry, normalised to the cutout canvas (CANVAS_W×CANVAS_H).
    canvas: dict
    #: Crop in ORIGINAL photo pixels: the canvas corners (rotated rectangle) + axis-aligned bbox.
    crop: dict
    face: dict
    steps: list[str] = field(default_factory=list)
    #: User-facing hints (photo still processed). Codes are stable; messages are display text.
    warnings: list[dict] = field(default_factory=list)
    timings_ms: dict[str, int] = field(default_factory=dict)
    cached: bool = False


def _sha(*parts: bytes) -> str:
    h = hashlib.sha256()
    for p in parts:
        h.update(p)
        h.update(b"\0")
    return h.hexdigest()


def _png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class _StepCache:
    """Disk cache for expensive model steps, keyed by input content (saves compute
    when the same photo is processed for several styles)."""

    def __init__(self, root: Path, backend: str):
        self.backend = backend
        self.root = root / "_steps"
        self.root.mkdir(parents=True, exist_ok=True)

    def get_or(self, step: str, key_img: Image.Image, fn, extra: str = "") -> Image.Image:
        k = _sha(self.backend.encode(), step.encode(), extra.encode(), _png_bytes(key_img))
        p = self.root / f"{k}.png"
        if p.exists():
            return Image.open(p).copy()
        out = fn()
        out.save(p)
        return out


def process_photo(data: bytes, style: str, tokens_override: dict | None, backends: Backends,
                  progress=None) -> PhotoResult:
    """`progress(step, state)` (optional) is called as each stage starts ("active") and ends
    ("done"); the /process-photo/stream endpoint forwards these as server-sent events."""
    emit = progress or (lambda step, state: None)
    tokens: LightTokens = resolve_tokens(style, tokens_override)
    key = _sha(data, style.encode(), tokens.model_dump_json().encode(),
               f"v{PIPELINE_VERSION}:{backends.name}".encode())[:32]
    out_dir = DATA_DIR / key
    meta_path = out_dir / "meta.json"
    if meta_path.exists():
        res = PhotoResult(**json.loads(meta_path.read_text()))
        res.cached = True
        for st in ("detect", "background", "align", "profile"):
            emit(st, "done")
        return res

    t0 = time.perf_counter()
    timings: dict[str, int] = {}
    steps: list[str] = []

    def lap(name: str):
        nonlocal t0
        now = time.perf_counter()
        timings[name] = round((now - t0) * 1000)
        t0 = now

    cache = _StepCache(DATA_DIR, backends.name)

    # 0. Load (EXIF orientation applied — phone photos are often stored sideways).
    try:
        src = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    except Exception as e:
        raise F.FaceError("That file isn't an image we can read. Upload a JPG or PNG.") from e
    k0 = 1.0
    if max(src.size) > MAX_INPUT_SIDE:
        k0 = MAX_INPUT_SIDE / max(src.size)
        src = src.resize((round(src.width * k0), round(src.height * k0)), Image.LANCZOS)
    original_size = (round(src.width / k0), round(src.height / k0))

    emit("detect", "active")
    # 1. Face on the full photo → working crop around the head and shoulders.
    face0 = F.detect_face(src)
    fs = face0.size
    cx = (face0.bbox[0] + face0.bbox[2]) / 2
    x0 = int(max(0, cx - 2.3 * fs)); x1 = int(min(src.width, cx + 2.3 * fs))
    y0 = int(max(0, face0.bbox[1] - 1.4 * fs)); y1 = int(min(src.height, face0.bbox[3] + 2.6 * fs))
    work = src.crop((x0, y0, x1, y1))
    T = np.array([[k0, 0, -x0], [0, k0, -y0]], dtype=np.float64)  # original px → work px
    lap("detect")
    emit("detect", "done")
    # 2. No upscaling, no face restoration (fidelity rule): small photos are warned about instead.
    face = F.detect_face(work)
    emit("background", "active")

    # 3. Background removal: BiRefNet → closed-form matting refinement on the edge band → subject
    #    only → edge colour decontamination. Opaque pixels keep the photo's exact colours.
    cut = cache.get_or("birefnet", work, lambda: backends.remover.remove(work))
    cut = cache.get_or("matte-cf", cut, lambda: M.refine_matte(cut))
    cut = M.keep_subject(cut, face.eye_mid, grow_px=max(6, int(0.012 * max(cut.size))))
    cut = M.decontaminate(cut)
    steps.append("background removal (birefnet-portrait) + matting refinement + subject-only + edge decontamination")
    lap("background")
    emit("background", "done")
    emit("align", "active")

    # 4. Align: level eyes, head top → 12%, eyes → 38%, centred.
    alpha_work = np.asarray(cut.getchannel("A"))
    al = F.plan_alignment(face, alpha_work)
    # Never upscale: if the photo is smaller than the canvas needs, the canvas shrinks instead
    # (same proportions and eye/head fractions, the photo's native pixels).
    k = min(1.0, 1.0 / al.scale)
    size = (max(1, round(F.CANVAS_W * k)), max(1, round(F.CANVAS_H * k)))
    m_canvas = al.matrix * k
    cutout = F.warp_rgba(cut, m_canvas, size)
    # Where does the source photo end inside the canvas? (selfies are cut at the chest)
    frame = cv2.warpAffine(np.full(alpha_work.shape, 255, np.uint8), m_canvas, size,
                           flags=cv2.INTER_NEAREST, borderValue=0)
    bottom_cut = M.frame_cut(cutout, frame)
    steps.append(f"align (roll {al.roll_deg:+.1f}°, scale {al.scale * k:.3f}, canvas {size[0]}×{size[1]})")
    # Aligned photo WITHOUT the matte (Studio touch-up "restore" brush paints from it).
    aligned = F.warp_rgba(work.convert("RGBA"), m_canvas, size)
    lap("align")
    emit("align", "done")
    emit("profile", "active")

    # 5. Profile photos: the untouched cutout on the style's light (light is behind the person).
    p800 = L.profile_photo(cutout, tokens, F.EYES_Y, F.HEAD_TOP_Y, bottom_cut, 800)
    p400 = p800.resize((400, 400), Image.LANCZOS)
    lap("profile")
    emit("profile", "done")

    out_dir.mkdir(parents=True, exist_ok=True)
    names = {"cutout": cutout, "aligned": aligned, "profile_800": p800, "profile_400": p400}
    for n, img in names.items():
        img.save(out_dir / f"{n}.png", optimize=True)

    m_total = F.compose_affine(T, m_canvas)  # original px → canvas px
    corners = F.canvas_corners_in_source(m_total, size)
    xs, ys = [c[0] for c in corners], [c[1] for c in corners]
    res = PhotoResult(
        id=key, style=style,
        files={n: f"{PUBLIC_BASE_URL}/files/{key}/{n}.png" for n in names},
        canvas={"width": size[0], "height": size[1], "eyesY": F.EYES_Y, "headTopY": F.HEAD_TOP_Y,
                "eyesX": 0.5, "bottomCut": bottom_cut},
        crop={"corners": corners, "bbox": [min(xs), min(ys), max(xs), max(ys)],
              "rollDeg": round(al.roll_deg, 2), "scale": round(float(np.hypot(m_total[0, 0], m_total[1, 0])), 4),
              "originalSize": list(original_size)},
        face={"sizePx": round(fs / k0), "upscaled": False},
        steps=steps, timings_ms=timings, warnings=_warnings(fs / k0, al.roll_deg, bottom_cut),
    )
    meta_path.write_text(json.dumps(asdict(res), indent=2))
    return res


def _warnings(face_px: float, roll: float, bottom_cut: float | None) -> list[dict]:
    w = []
    if bottom_cut is not None and bottom_cut < 0.8:
        w.append({"code": "tight_crop", "message": "Your photo is cropped close to your face. "
                  "A photo that shows your shoulders looks better on a banner."})
    if abs(roll) > 15:
        w.append({"code": "strong_tilt", "message": "Your head is tilted a lot, so we straightened the photo. "
                  "A straighter photo will look more natural."})
    if face_px < SHARP_FACE_PX:
        w.append({"code": "low_resolution", "message": "Your photo is a little small, so it may look soft in the HD "
                  "files. We never retouch or upscale your face: for the sharpest result, upload a larger photo "
                  "where your face fills more of the frame."})
    return w
