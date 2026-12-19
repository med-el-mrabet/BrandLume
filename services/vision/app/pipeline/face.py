"""Face landmarks (MediaPipe, local) and portrait alignment geometry.

Alignment rules (see CLAUDE.md "Photo rules"):
  - eyes level (roll removed)
  - eye line at EYES_Y of the canvas height, head top at HEAD_TOP_Y
  - face centred horizontally
"""

from __future__ import annotations

import hashlib
import math
import threading

from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image

from ..config import ASSETS_DIR, FACE_LANDMARKER_SHA256, FACE_LANDMARKER_URL

#: Output canvas for the cutout (4:5 portrait).
CANVAS_W, CANVAS_H = 1024, 1280
HEAD_TOP_Y = 0.12
EYES_Y = 0.38
#: Hair taller than this × face height above the forehead landmark doesn't shrink the head further.
MAX_HAIR_ABOVE_FOREHEAD = 0.45

# MediaPipe face-mesh landmark indices.
_RIGHT_EYE = (33, 133)  # subject's right eye (viewer's left): outer, inner corner
_LEFT_EYE = (362, 263)
_FOREHEAD, _CHIN = 10, 152
_NOSE_TIP, _MOUTH_VL, _MOUTH_VR = 1, 61, 291  # mouth corners, viewer-left / viewer-right

_lock = threading.Lock()
_landmarker = None


class FaceError(ValueError):
    """User-facing problem with the photo (no face, face cut off, …)."""


def _model_path() -> str:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    p = ASSETS_DIR / "face_landmarker.task"
    if not p.exists():
        import httpx  # bundles certifi; urllib fails on python.org builds without CA certs

        r = httpx.get(FACE_LANDMARKER_URL, timeout=120, follow_redirects=True)
        r.raise_for_status()
        if hashlib.sha256(r.content).hexdigest() != FACE_LANDMARKER_SHA256:
            raise RuntimeError("face_landmarker.task checksum mismatch; refusing to load it")
        tmp = p.with_suffix(".part")
        tmp.write_bytes(r.content)
        tmp.rename(p)
    return str(p)


def _get_landmarker():
    global _landmarker
    with _lock:
        if _landmarker is None:
            from mediapipe.tasks.python import BaseOptions, vision

            _landmarker = vision.FaceLandmarker.create_from_options(
                vision.FaceLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=_model_path()),
                    num_faces=4,
                    min_face_detection_confidence=0.4,
                )
            )
        return _landmarker


@dataclass(frozen=True)
class Face:
    """Key points in pixel coordinates of the image they were detected on."""

    right_eye: tuple[float, float]  # subject's right (viewer's left)
    left_eye: tuple[float, float]
    forehead: tuple[float, float]
    chin: tuple[float, float]
    bbox: tuple[float, float, float, float]  # x0, y0, x1, y1 of all landmarks
    nose: tuple[float, float] = (0.0, 0.0)
    mouth_l: tuple[float, float] = (0.0, 0.0)  # viewer-left corner
    mouth_r: tuple[float, float] = (0.0, 0.0)

    @property
    def eye_mid(self) -> tuple[float, float]:
        return ((self.right_eye[0] + self.left_eye[0]) / 2, (self.right_eye[1] + self.left_eye[1]) / 2)

    @property
    def roll_deg(self) -> float:
        dx = self.left_eye[0] - self.right_eye[0]
        dy = self.left_eye[1] - self.right_eye[1]
        return math.degrees(math.atan2(dy, dx))

    @property
    def size(self) -> float:
        """Face region size in px (max of landmark bbox width/height)."""
        x0, y0, x1, y1 = self.bbox
        return max(x1 - x0, y1 - y0)

    @property
    def height(self) -> float:
        return math.dist(self.forehead, self.chin)


def _detect_in(rgb: np.ndarray, ox: float = 0, oy: float = 0) -> list[Face]:
    """All faces in `rgb`, largest first, in coordinates offset by (ox, oy)."""
    import mediapipe as mp

    h, w = rgb.shape[:2]
    res = _get_landmarker().detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    faces = []
    for lms in res.face_landmarks:
        pts = np.array([(p.x * w + ox, p.y * h + oy) for p in lms])
        mean = lambda ids: tuple(pts[list(ids)].mean(axis=0))  # noqa: E731
        faces.append(Face(
            right_eye=mean(_RIGHT_EYE), left_eye=mean(_LEFT_EYE),
            forehead=tuple(pts[_FOREHEAD]), chin=tuple(pts[_CHIN]),
            bbox=(pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max()),
            nose=tuple(pts[_NOSE_TIP]), mouth_l=tuple(pts[_MOUTH_VL]), mouth_r=tuple(pts[_MOUTH_VR]),
        ))
    return sorted(faces, key=lambda f: f.size, reverse=True)


def _crop(rgb: np.ndarray, cx: float, cy: float, side: float) -> tuple[np.ndarray, int, int]:
    h, w = rgb.shape[:2]
    x0, y0 = int(max(0, cx - side / 2)), int(max(0, cy - side / 2))
    x1, y1 = int(min(w, cx + side / 2)), int(min(h, cy + side / 2))
    return rgb[y0:y1, x0:x1], x0, y0


def detect_face(image: Image.Image) -> Face:
    rgb = np.asarray(image.convert("RGB"))
    h, w = rgb.shape[:2]
    faces = _detect_in(rgb)
    if not faces:
        # MediaPipe's detector is short-range: small faces in wide shots (busy backgrounds)
        # are missed. Scan overlapping tiles, keep the largest hit.
        tile = max(int(min(w, h) * 0.5), 384)
        step = tile // 2
        for ty in range(0, max(h - tile, 0) + 1, step):
            for tx in range(0, max(w - tile, 0) + 1, step):
                faces += _detect_in(rgb[ty:ty + tile, tx:tx + tile], tx, ty)
        faces.sort(key=lambda f: f.size, reverse=True)
    if not faces:
        raise FaceError("No face found. Use a photo where your face is clearly visible and facing the camera.")

    # Refine on a crop centred on the face so landmarks are never computed at a tile edge.
    cx = (faces[0].bbox[0] + faces[0].bbox[2]) / 2
    cy = (faces[0].bbox[1] + faces[0].bbox[3]) / 2
    crop, ox, oy = _crop(rgb, cx, cy, faces[0].size * 3.0)
    refined = _detect_in(crop, ox, oy)
    face = refined[0] if refined else faces[0]
    # Landmarks are extrapolated when the face leaves the frame; reject clearly cut faces.
    x0, y0, x1, y1 = face.bbox
    margin = 0.02 * face.size
    if x0 < -margin or y0 < -margin or x1 > w + margin or y1 > h + margin:
        raise FaceError("Your face is cut off at the edge of the photo. Use a photo with your whole face in frame.")
    return face


def five_points(face: Face) -> np.ndarray:
    """Eyes (viewer-left, viewer-right), nose tip, mouth corners — the FFHQ alignment points."""
    return np.array([face.right_eye, face.left_eye, face.nose, face.mouth_l, face.mouth_r], dtype=np.float32)


@dataclass(frozen=True)
class Alignment:
    matrix: np.ndarray  # 2×3 affine: working-image px → canvas px
    head_top_src: float  # y of head top in the rotated working image (for diagnostics)
    scale: float
    roll_deg: float


def head_top_y(alpha: np.ndarray, face: Face) -> float:
    """Topmost opaque row above the face (hair included), in the image's own coordinates
    after the roll has been removed. `alpha` must already be roll-corrected."""
    cx = face.eye_mid[0]
    half = 0.55 * face.size
    x0, x1 = int(max(0, cx - half)), int(min(alpha.shape[1], cx + half))
    rows = np.where((alpha[:, x0:x1] > 127).any(axis=1))[0]
    forehead_y = face.forehead[1]
    if rows.size == 0:
        return forehead_y - 0.25 * face.height
    top = float(rows[0])
    # Very tall hair shouldn't make the face tiny.
    return max(top, forehead_y - MAX_HAIR_ABOVE_FOREHEAD * face.height)


def rotation_about(point: tuple[float, float], deg: float) -> np.ndarray:
    return cv2.getRotationMatrix2D(point, deg, 1.0)


def compose_affine(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Returns the 2×3 affine equivalent to applying `a` then `b`."""
    A = np.vstack([a, [0, 0, 1]])
    B = np.vstack([b, [0, 0, 1]])
    return (B @ A)[:2]


def apply(m: np.ndarray, pt: tuple[float, float]) -> tuple[float, float]:
    x, y = pt
    return (m[0, 0] * x + m[0, 1] * y + m[0, 2], m[1, 0] * x + m[1, 1] * y + m[1, 2])


def plan_alignment(face: Face, alpha: np.ndarray) -> Alignment:
    """Level the eyes, then scale/translate so head top → HEAD_TOP_Y and eyes → EYES_Y."""
    roll = face.roll_deg
    rot = rotation_about(face.eye_mid, roll)  # rotating by +roll levels the eye line
    h, w = alpha.shape
    rotated_alpha = cv2.warpAffine(alpha, rot, (w, h), flags=cv2.INTER_LINEAR, borderValue=0)
    rf = Face(
        right_eye=apply(rot, face.right_eye), left_eye=apply(rot, face.left_eye),
        forehead=apply(rot, face.forehead), chin=apply(rot, face.chin), bbox=face.bbox,
    )
    top = head_top_y(rotated_alpha, rf)
    eye_y = rf.eye_mid[1]
    span = max(eye_y - top, 1.0)
    s = (EYES_Y - HEAD_TOP_Y) * CANVAS_H / span
    tx = CANVAS_W / 2 - s * rf.eye_mid[0]
    ty = EYES_Y * CANVAS_H - s * eye_y
    m = compose_affine(rot, np.array([[s, 0, tx], [0, s, ty]], dtype=np.float64))
    return Alignment(matrix=m, head_top_src=top, scale=s, roll_deg=roll)


def warp_rgba(img: Image.Image, m: np.ndarray, size=(CANVAS_W, CANVAS_H)) -> Image.Image:
    """Place the photo on the canvas with affine `m` (rotation + scale + shift), straight alpha out.

    Fidelity: a downscale is done FIRST with Lanczos (PIL, premultiplied so edges never darken or
    pick up transparent colour); the remaining rotation/shift is resampled at 1:1 with Lanczos-4.
    `m` should never upscale (process.py shrinks the canvas instead), but if it does, Lanczos-4 too."""
    arr = np.asarray(img.convert("RGBA")).astype(np.float32)
    a = arr[..., 3:4] / 255.0
    arr[..., :3] *= a  # premultiply
    sc = float(np.hypot(m[0, 0], m[1, 0]))
    if sc < 0.999:
        w2, h2 = max(1, round(arr.shape[1] * sc)), max(1, round(arr.shape[0] * sc))
        fx, fy = w2 / arr.shape[1], h2 / arr.shape[0]
        arr = np.dstack([np.asarray(Image.fromarray(arr[..., c], "F").resize((w2, h2), Image.LANCZOS)) for c in range(4)])
        m = m.copy()
        m[:, 0] /= fx
        m[:, 1] /= fy
    out = cv2.warpAffine(arr, m, size, flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    out = np.clip(out, 0, 255)
    a2 = out[..., 3:4] / 255.0
    rgb = np.where(a2 > 1e-4, out[..., :3] / np.maximum(a2, 1e-4), 0)
    return Image.fromarray(np.dstack([np.clip(np.round(rgb), 0, 255), np.round(out[..., 3])]).astype(np.uint8), "RGBA")


def canvas_corners_in_source(m_src_to_canvas: np.ndarray, size=(CANVAS_W, CANVAS_H)) -> list[tuple[float, float]]:
    inv = cv2.invertAffineTransform(m_src_to_canvas)
    w, h = size
    corners = [(0, 0), (w, 0), (w, h), (0, h)]
    return [tuple(round(v, 1) for v in apply(inv, c)) for c in corners]


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()
