"""Process every test photo for two styles and write before/after sheets to <repo>/out/photo-tests.

    .venv/bin/python -I tests/run_photo_tests.py [name ...]

Sheet columns: original + crop box | cutout on white | cutout on black | hair-edge zoom |
relit Midnight Glow | relit Ember Noir | profile (circle) Midnight | profile (circle) Ember.
White/black backgrounds and the 2× edge zoom make halos and fringes obvious.
"""

from __future__ import annotations

import sys
import time
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFont, ImageOps  # noqa: E402

from app.config import DATA_DIR, REPO_ROOT  # noqa: E402
from app.pipeline import face as F  # noqa: E402
from app.pipeline import light as L  # noqa: E402
from app.pipeline.process import process_photo  # noqa: E402
from app.config import VISION_BACKEND  # noqa: E402
from app.pipeline.interfaces import make_backends  # noqa: E402
from app.styles import resolve_tokens  # noqa: E402

PHOTOS = ROOT / "test_photos"
OUT = REPO_ROOT / "out" / "photo-tests"
STYLES = ["midnight-glow", "ember-noir"]
TILE = 300
HEAD = 64


def font(size: int):
    for p in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()


def fit(img: Image.Image, bg=(240, 240, 240)) -> Image.Image:
    tile = Image.new("RGB", (TILE, int(TILE * 1.25)), bg)
    im = img.copy()
    im.thumbnail(tile.size, Image.LANCZOS)
    pos = ((tile.width - im.width) // 2, (tile.height - im.height) // 2)
    tile.paste(im, pos, im if im.mode == "RGBA" else None)
    return tile


def on(rgba: Image.Image, color) -> Image.Image:
    bg = Image.new("RGB", rgba.size, color)
    bg.paste(rgba, mask=rgba.getchannel("A"))
    return bg


def edge_zoom(rgba: Image.Image) -> Image.Image:
    """2× zoom on the hair/shoulder edge, on mid-grey (shows both light and dark halos)."""
    w, h = rgba.size
    box = (int(w * 0.18), int(h * 0.05), int(w * 0.48), int(h * 0.42))  # top-left of the head
    crop = on(rgba.crop(box), (128, 128, 128))
    return crop.resize((crop.width * 2, crop.height * 2), Image.LANCZOS)


def circle(img: Image.Image) -> Image.Image:
    s = img.width
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, s - 1, s - 1), fill=255)
    out = Image.new("RGB", (s, s), (243, 242, 239))  # LinkedIn page grey
    out.paste(img, mask=mask)
    return out


def original_with_crop(path: Path, corners) -> Image.Image:
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    d = ImageDraw.Draw(im)
    lw = max(3, im.width // 200)
    d.line([tuple(c) for c in corners] + [tuple(corners[0])], fill=(0, 220, 120), width=lw)
    return im


def label_tile(tile: Image.Image, text: str) -> Image.Image:
    out = Image.new("RGB", (tile.width, tile.height + 26), "white")
    out.paste(tile, (0, 26))
    ImageDraw.Draw(out).text((6, 5), text, fill="black", font=font(14))
    return out


def sheet_for(path: Path, backends) -> Image.Image:
    data = path.read_bytes()
    tiles: list[Image.Image] = []
    info = []
    try:
        results = {s: process_photo(data, s, None, backends) for s in STYLES}
        r0 = results[STYLES[0]]
        cutout = Image.open(DATA_DIR / r0.id / "cutout.png")
        tiles.append(label_tile(fit(original_with_crop(path, r0.crop["corners"])), "original + crop"))
        tiles.append(label_tile(fit(on(cutout, (255, 255, 255))), "cutout on white"))
        tiles.append(label_tile(fit(on(cutout, (0, 0, 0))), "cutout on black"))
        tiles.append(label_tile(fit(edge_zoom(cutout)), "hair edge 2x"))
        for s in STYLES:
            rel = Image.open(DATA_DIR / results[s].id / "relit.png")
            plate = L.light_plate(rel.size, resolve_tokens(s, None))
            plate.paste(rel, mask=rel.getchannel("A"))
            tiles.append(label_tile(fit(plate), f"relit {s}"))
        for s in STYLES:
            prof = Image.open(DATA_DIR / results[s].id / "profile_400.png")
            tiles.append(label_tile(fit(circle(prof)), f"profile {s}"))
        info.append(f"face {r0.face['sizePx']}px  roll {r0.crop['rollDeg']:+.1f}°  "
                    f"bottomCut {r0.canvas['bottomCut']}  steps: {'; '.join(r0.steps)}")
        info.append("timings ms: " + ", ".join(f"{s}: {results[s].timings_ms}" for s in STYLES))
    except F.FaceError as e:
        tiles.append(label_tile(fit(ImageOps.exif_transpose(Image.open(path)).convert("RGB")), "original"))
        info.append(f"REJECTED (user message): {e}")
    except Exception as e:  # keep going; show the failure on the sheet
        traceback.print_exc()
        info.append(f"ERROR: {type(e).__name__}: {str(e).splitlines()[0]}")
    if not tiles:
        tiles.append(label_tile(fit(ImageOps.exif_transpose(Image.open(path)).convert("RGB")), "original"))
    w = sum(t.width for t in tiles) + 10 * (len(tiles) + 1)
    h = max(t.height for t in tiles) + HEAD + 20
    sheet = Image.new("RGB", (max(w, 900), h), "white")
    d = ImageDraw.Draw(sheet)
    d.text((10, 8), path.name, fill="black", font=font(20))
    for i, line in enumerate(info):
        d.text((10, 34 + i * 16), line[:230], fill=(60, 60, 60), font=font(12))
    x = 10
    for t in tiles:
        sheet.paste(t, (x, HEAD + 10))
        x += t.width + 10
    return sheet


def main(names: list[str]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    backends = make_backends(VISION_BACKEND)
    out = OUT if backends.name == "replicate" else OUT / "_local"
    out.mkdir(parents=True, exist_ok=True)
    photos = sorted(p for p in PHOTOS.glob("*.jpg") if not names or p.stem in names)
    sheets = []
    for p in photos:
        t = time.perf_counter()
        sh = sheet_for(p, backends)
        sh.save(out / f"{p.stem}.jpg", quality=90)
        sheets.append(sh)
        print(f"{p.name}: {time.perf_counter() - t:.1f}s → {out / (p.stem + '.jpg')}")
    if sheets and not names:
        w = max(s.width for s in sheets)
        allsheet = Image.new("RGB", (w, sum(s.height for s in sheets)), "white")
        y = 0
        for s in sheets:
            allsheet.paste(s, (0, y))
            y += s.height
        allsheet.save(out / "_all.jpg", quality=85)


if __name__ == "__main__":
    main(sys.argv[1:])
