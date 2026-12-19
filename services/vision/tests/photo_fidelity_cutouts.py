"""Photo-fidelity, step 1: make the 4 test cutouts and prove the PIPELINE never edits the person.

    .venv/bin/python -I tests/photo_fidelity_cutouts.py

For each test portrait (light skin, dark skin, curly hair, glasses) the real pipeline runs, then the
cutout is compared with the ORIGINAL photo placed by the same transform (Lanczos, same canvas):
inside the subject (alpha = 255, 3 px away from the edge) SSIM ≥ 0.98 and mean ΔE2000 < 2.

Writes out/photo-fidelity/cutouts/<name>.png (lossless, straight alpha) + <name>.json (canvas), and
out/photo-fidelity/pipeline-<name>.png (original | cutout | difference ×10). Exit 1 on failure.
Step 2 (every style renders the person untouched) is `pnpm --filter @banner/renderer test:photo-fidelity`.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageOps  # noqa: E402

from app.pipeline import face as F  # noqa: E402
from app.pipeline.interfaces import make_backends  # noqa: E402
from app.pipeline.process import process_photo  # noqa: E402
from app.config import DATA_DIR  # noqa: E402
from fidelity_metrics import delta_e2000, masked_ssim  # noqa: E402

PORTRAITS = {
    "light-skin": "selfie.jpg",
    "dark-skin": "dark_skin.jpg",
    "curly-hair": "curly_red.jpg",
    "glasses": "glasses.jpg",
}
OUT = ROOT.parent.parent / "out" / "photo-fidelity"
SSIM_MIN, DE_MAX = 0.98, 2.0


def interior(alpha: np.ndarray, px: int = 3) -> np.ndarray:
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * px + 1, 2 * px + 1))
    return cv2.erode((alpha >= 255).astype(np.uint8), k).astype(bool)


def main() -> int:
    (OUT / "cutouts").mkdir(parents=True, exist_ok=True)
    backends = make_backends("local")
    failures = 0
    for name, file in PORTRAITS.items():
        src_path = ROOT / "test_photos" / file
        if not src_path.exists():
            print(f"missing {src_path}: run tests/fetch_test_photos.py")
            return 1
        res = process_photo(src_path.read_bytes(), "midnight-glow", None, backends)
        cut = Image.open(DATA_DIR / res.id / "cutout.png").convert("RGBA")
        cut.save(OUT / "cutouts" / f"{name}.png")
        (OUT / "cutouts" / f"{name}.json").write_text(json.dumps({"canvas": res.canvas, "warnings": res.warnings}, indent=2))

        # The original photo, placed by the SAME transform (from the crop corners), no matte, no clean-up.
        src = ImageOps.exif_transpose(Image.open(src_path)).convert("RGB")
        w, h = cut.size
        corners = np.array(res.crop["corners"], dtype=np.float64)  # canvas (0,0),(w,0),(w,h),(0,h) in source px
        m = cv2.getAffineTransform(corners[:3].astype(np.float32), np.float32([[0, 0], [w, 0], [w, h]])).astype(np.float64)
        ref = np.asarray(F.warp_rgba(src.convert("RGBA"), m, (w, h)))[..., :3]
        got = np.asarray(cut)
        mask = interior(got[..., 3])
        ssim = masked_ssim(ref, got[..., :3], mask)
        de = float(delta_e2000(ref, got[..., :3])[mask].mean())
        ok = ssim >= SSIM_MIN and de < DE_MAX
        failures += not ok
        print(f"{'ok  ' if ok else 'FAIL'} pipeline {name:11s} canvas {w}×{h}  SSIM {ssim:.4f}  ΔE2000 {de:.2f}  "
              f"warnings {[x['code'] for x in res.warnings]}")

        diff = np.abs(ref.astype(np.int16) - got[..., :3].astype(np.int16)).max(axis=2)
        heat = cv2.applyColorMap(np.clip(diff * 10, 0, 255).astype(np.uint8), cv2.COLORMAP_INFERNO)[..., ::-1]
        heat[~mask] = (heat[~mask] * 0.25).astype(np.uint8)
        grey = np.full_like(ref, 128)
        a = got[..., 3:4] / 255.0
        shown = (got[..., :3] * a + grey * (1 - a)).astype(np.uint8)
        tiles = [Image.fromarray(ref), Image.fromarray(shown), Image.fromarray(heat)]
        sheet = Image.new("RGB", (w * 3 + 40, h + 60), "white")
        d = ImageDraw.Draw(sheet)
        for i, (t, label) in enumerate(zip(tiles, ["original photo (same placement)", "cutout", f"|diff| x10  SSIM {ssim:.4f}  dE {de:.2f}"])):
            sheet.paste(t, (i * (w + 20), 50))
            d.text((i * (w + 20) + 6, 18), label, fill="black")
        sheet.thumbnail((2400, 2400))
        sheet.save(OUT / f"pipeline-{name}.png")
    print("✓ pipeline keeps the person untouched" if not failures else f"✗ {failures} portrait(s) changed by the pipeline")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
