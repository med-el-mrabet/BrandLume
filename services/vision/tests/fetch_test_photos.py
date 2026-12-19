"""Download the test photos listed in test_photos/SOURCES.md (run: python -I tests/fetch_test_photos.py)."""

from pathlib import Path

import httpx
from PIL import Image, ImageOps

DIR = Path(__file__).resolve().parent.parent / "test_photos"
PX = "https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?cs=srgb&fm=jpg&w=2000"
PHOTOS = {
    "selfie.jpg": PX.format(id=4378880),
    "busy_street.jpg": PX.format(id=27352991),
    "curly_red.jpg": PX.format(id=15037754),
    "curly_street.jpg": PX.format(id=8721970),
    "glasses.jpg": PX.format(id=17151925),
    "dark_skin.jpg": PX.format(id=32303054),
    "lowres_src.jpg": PX.format(id=8499301),
}


def main() -> None:
    DIR.mkdir(exist_ok=True)
    with httpx.Client(headers={"User-Agent": "Mozilla/5.0"}, follow_redirects=True, timeout=120) as c:
        for name, url in PHOTOS.items():
            p = DIR / name
            if not p.exists():
                r = c.get(url)
                r.raise_for_status()
                p.write_bytes(r.content)
            print("ok", name)
    # Low-res case: a typical tiny upload (280 px), JPEG-compressed.
    src = ImageOps.exif_transpose(Image.open(DIR / "lowres_src.jpg")).convert("RGB")
    src.thumbnail((280, 280), Image.LANCZOS)
    src.save(DIR / "lowres.jpg", quality=72)
    (DIR / "lowres_src.jpg").unlink()
    print("ok lowres.jpg", src.size)


if __name__ == "__main__":
    main()
