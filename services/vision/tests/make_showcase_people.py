"""Rebuild the showcase cutouts (apps/web/public/samples/people/*.webp) with the CURRENT pipeline.

    .venv/bin/python -I tests/make_showcase_people.py

Originals are free Pexels portraits listed in apps/web/public/samples/people/SOURCES.md; they are
downloaded to test_photos/showcase/ (gitignored, never committed). Output: LOSSLESS WebP (pixel-identical
to the pipeline's PNG, straight alpha), so the people on the site are exactly the photo-fidelity cutouts.
Then bump PEOPLE_V in packages/templates/src/showcase.ts and run `pnpm samples`.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import httpx  # noqa: E402
from PIL import Image  # noqa: E402

from app.config import DATA_DIR  # noqa: E402
from app.pipeline.interfaces import make_backends  # noqa: E402
from app.pipeline.process import process_photo  # noqa: E402

PEOPLE = ROOT.parent.parent / "apps" / "web" / "public" / "samples" / "people"
SRC = ROOT / "test_photos" / "showcase"
PX = "https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?cs=srgb&fm=jpg&w=2000"


def main() -> int:
    rows = re.findall(r"\| (\w+)\.webp \| [^|]+\| https://www\.pexels\.com/photo/(\d+)/ \|", (PEOPLE / "SOURCES.md").read_text())
    if only := sys.argv[1:]:
        rows = [r for r in rows if r[0] in only]
    SRC.mkdir(parents=True, exist_ok=True)
    backends = make_backends("local")
    with httpx.Client(headers={"User-Agent": "Mozilla/5.0"}, follow_redirects=True, timeout=120) as c:
        for name, pid in rows:
            p = SRC / f"{name}.jpg"
            if not p.exists():
                r = c.get(PX.format(id=pid))
                r.raise_for_status()
                p.write_bytes(r.content)
            res = process_photo(p.read_bytes(), "midnight-glow", None, backends)
            cut = Image.open(DATA_DIR / res.id / "cutout.png").convert("RGBA")
            cut.save(PEOPLE / f"{name}.webp", lossless=True, quality=100, method=6, exact=True)
            print(f"ok {name:8s} canvas {cut.size} face {res.face['sizePx']} px  warnings {[w['code'] for w in res.warnings]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
