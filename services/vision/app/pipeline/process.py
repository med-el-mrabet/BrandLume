"""The photo pipeline: selfie in → aligned cutout, relit cutout, profile photos out."""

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
from .interfaces import Backends, RelightRequest

#: Faces smaller than this (px, landmark bbox) are upscaled + restored first.
MIN_FACE_PX = 400
MAX_INPUT_SIDE = 4000
#: IC-Light works at ≤1024; 4:5 like the canvas.
RELIGHT_SIZE = (768, 960)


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
    """Disk cache for expensive model steps, keyed by input content (saves Replicate spend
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


def process_photo(data: bytes, style: str, tokens_override: dict | None, backends: Backends) -> PhotoResult:
    tokens: LightTokens = resolve_tokens(style, tokens_override)
    key = _sha(data, style.encode(), tokens.model_dump_json().encode(),
               f"v{PIPELINE_VERSION}:{backends.name}".encode())[:32]
    out_dir = DATA_DIR / key
    meta_path = out_dir / "meta.json"
    if meta_path.exists():
        res = PhotoResult(**json.loads(meta_path.read_text()))
        res.cached = True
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

    # 1. Face on the full photo → working crop around the head and shoulders.
    face0 = F.detect_face(src)
    fs = face0.size
    cx = (face0.bbox[0] + face0.bbox[2]) / 2
    x0 = int(max(0, cx - 2.3 * fs)); x1 = int(min(src.width, cx + 2.3 * fs))
    y0 = int(max(0, face0.bbox[1] - 1.4 * fs)); y1 = int(min(src.height, face0.bbox[3] + 2.6 * fs))
    work = src.crop((x0, y0, x1, y1))
    T = np.array([[k0, 0, -x0], [0, k0, -y0]], dtype=np.float64)  # original px → work px
    lap("detect")

    # 2. Small face → Real-ESRGAN upscale, then CodeFormer face restoration.
    upscaled = False
    if fs < MIN_FACE_PX:
        scale = 2 if fs * 2 >= MIN_FACE_PX else 4
        work = cache.get_or("esrgan", work, lambda: backends.upscaler.upscale(work, scale), str(scale))
        work = cache.get_or("codeformer", work, lambda: backends.restorer.restore(work))
        T = F.compose_affine(T, np.array([[scale, 0, 0], [0, scale, 0]], dtype=np.float64))
        upscaled = True
        steps += [f"upscale x{scale} ({backends.name})", f"face restore ({backends.name})"]
        lap("upscale_restore")
    face = F.detect_face(work)

    # 3. Background removal (BiRefNet matting).
    cut = cache.get_or("birefnet", work, lambda: backends.remover.remove(work))
    cut = M.keep_subject(cut, face.eye_mid, grow_px=max(6, int(0.012 * max(cut.size))))
    cut = M.decontaminate(cut)
    steps.append(f"background removal ({backends.name}) + subject-only + edge decontamination")
    lap("background")

    # 4. Align: level eyes, head top → 12%, eyes → 38%, centred.
    alpha_work = np.asarray(cut.getchannel("A"))
    al = F.plan_alignment(face, alpha_work)
    cutout = F.warp_rgba(cut, al.matrix)
    # Where does the source photo end inside the canvas? (selfies are cut at the chest)
    frame = cv2.warpAffine(np.full(alpha_work.shape, 255, np.uint8), al.matrix, (F.CANVAS_W, F.CANVAS_H),
                           flags=cv2.INTER_NEAREST, borderValue=0)
    cutout, bottom_cut = M.fade_frame_edges(cutout, frame, fade_px=int(0.045 * F.CANVAS_H))
    steps.append(f"align (roll {al.roll_deg:+.1f}°)")
    lap("align")

    # 5. Relight with the style's light, keep identity via low-frequency transfer, add rim.
    plate = L.light_plate(RELIGHT_SIZE, tokens)
    subject = L.on_grey(cutout).resize(RELIGHT_SIZE, Image.LANCZOS)
    relit_img = backends.relighter.relight(RelightRequest(
        subject=subject, light_plate=plate,
        prompt=f"professional headshot portrait, {tokens.mood}, sharp focus, natural skin texture",
        source=L.ic_light_source(tokens.direction),  # type: ignore[arg-type]
    ))
    relit = L.transfer_lighting(cutout, relit_img, tokens.relight_strength)
    relit = L.add_rim_light(relit, tokens)
    steps.append(f"relight ({backends.name}, {tokens.direction}) + rim")
    lap("relight")

    # 6. Profile photos.
    p800 = L.profile_photo(relit, tokens, F.EYES_Y, F.HEAD_TOP_Y, bottom_cut, 800)
    p400 = p800.resize((400, 400), Image.LANCZOS)
    lap("profile")

    out_dir.mkdir(parents=True, exist_ok=True)
    names = {"cutout": cutout, "relit": relit, "profile_800": p800, "profile_400": p400}
    for n, img in names.items():
        img.save(out_dir / f"{n}.png", optimize=True)

    m_total = F.compose_affine(T, al.matrix)  # original px → canvas px
    corners = F.canvas_corners_in_source(m_total)
    xs, ys = [c[0] for c in corners], [c[1] for c in corners]
    res = PhotoResult(
        id=key, style=style,
        files={n: f"{PUBLIC_BASE_URL}/files/{key}/{n}.png" for n in names},
        canvas={"width": F.CANVAS_W, "height": F.CANVAS_H, "eyesY": F.EYES_Y, "headTopY": F.HEAD_TOP_Y,
                "eyesX": 0.5, "bottomCut": bottom_cut},
        crop={"corners": corners, "bbox": [min(xs), min(ys), max(xs), max(ys)],
              "rollDeg": round(al.roll_deg, 2), "scale": round(float(np.hypot(m_total[0, 0], m_total[1, 0])), 4),
              "originalSize": list(original_size)},
        face={"sizePx": round(fs / k0), "upscaled": upscaled},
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
    if face_px < 200:
        w.append({"code": "low_resolution", "message": "Your photo is small, so we enhanced it. "
                  "A larger original will look sharper."})
    return w
