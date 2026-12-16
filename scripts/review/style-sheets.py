"""Side-by-side review sheets: reference (top) vs our style grid (bottom).
Usage: python -I scripts/review/style-sheets.py <refs-dir> <out-dir>
References are third-party (gitignored, local review only): never ship the sheets."""
import sys, os, glob
from PIL import Image, ImageDraw

REFS = {  # style id -> reference file index (1-based, `ls references/Banners` order)
    "midnight-glow": 1, "ember-noir": 4, "deeptech-magenta": 6, "crimson-grid": 7,
    "gold-prestige": 13, "emerald-capital": 12, "violet-pulse": 9, "arctic-teal": 16,
    "teal-copper": 8, "periwinkle-glass": 10, "clean-light": 18, "editorial-blush": 2,
}
refs_dir, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
files = sorted(glob.glob(os.path.join(refs_dir, "*.png")))
W = 1600
for sid, n in REFS.items():
    grid_p = os.path.join("out", "styles", sid + ".png")
    if not os.path.exists(grid_p):
        continue
    ref = Image.open(files[n - 1]).convert("RGB")
    ref = ref.resize((W, int(ref.height * W / ref.width)))
    ref = ref.crop((0, 0, W, min(ref.height, 900)))
    grid = Image.open(grid_p).convert("RGB")
    grid = grid.resize((W, int(grid.height * W / grid.width)))
    sheet = Image.new("RGB", (W, ref.height + grid.height + 80), "#0b0c0f")
    d = ImageDraw.Draw(sheet)
    d.text((16, 10), f"REFERENCE (inspiration only) — reference #{n}", fill="#ffffff")
    sheet.paste(ref, (0, 30))
    d.text((16, ref.height + 46), f"OURS — {sid}: palettes (rows) x layouts (columns)", fill="#ffffff")
    sheet.paste(grid, (0, ref.height + 70))
    sheet.save(os.path.join(out, f"{sid}--vs-reference.jpg"), quality=84)
    print("sheet", sid)
