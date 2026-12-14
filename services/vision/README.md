# vision — photo pipeline

Turns any user photo (often a selfie) into a studio-quality cutout lit by the banner's own light.

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    cp .env.example .env            # add REPLICATE_API_TOKEN
    .venv/bin/uvicorn app.main:app --reload --port 8100      # or: pnpm vision:dev (repo root)

## API
`POST /process-photo` (multipart): `photo` (≤15 MB), `style` (e.g. `midnight-glow`), optional `tokens`
(JSON overriding the style's light: `glow`, `direction` left|right|top|front, `rim`, `rim_strength`,
`relight_strength`, `bg_from`, `bg_to`, `mood`).
Returns JSON: `files` (cutout, relit, profile_800, profile_400 URLs), `canvas` (eye/head geometry,
`bottomCut`), `crop` (canvas corners + bbox in ORIGINAL photo pixels, roll, scale), `face`,
`warnings` (`tight_crop`, `strong_tilt`, `low_resolution`), `steps`, `timings_ms`.
Pass the whole JSON as the banner spec's `photo` field. Errors: 422 (no face / face cut off /
unreadable file, message is user-facing), 400 (bad tokens), 413 (too large), 502 (model failure).

## Pipeline (`app/pipeline/process.py`)
1. Detect face (MediaPipe landmarks, local; tiled scan for small faces), crop around head+shoulders.
2. Face < 400 px → Real-ESRGAN ×2/×4 → CodeFormer (fidelity 0.7).
3. BiRefNet (`matting-hr`, `refine_fg`) → keep only the component with the face → edge decontamination.
4. Align: eyes level, head top 12 %, eyes 38 %, centred; 1024×1280 canvas. Fade frame/side edges.
5. IC-Light (background-conditioned, the style's light plate) → only low frequencies transferred
   onto the original (identity preserved) → rim light on the side facing the light.
6. Profile photos 800/400 on the style gradient, face centred for LinkedIn's circle.

Every model step is a Protocol (`app/pipeline/interfaces.py`). Backends: `replicate_backends.py`
(pinned versions in `app/config.py`), `local_backends.py` (free stand-ins; `VISION_BACKEND=local`).
Results are cached by input+style+tokens+pipeline version (`.data/`), model steps by input content.

## Tests
    .venv/bin/python -I tests/fetch_test_photos.py     # sources + licences in test_photos/SOURCES.md
    .venv/bin/python -I tests/run_photo_tests.py       # → <repo>/out/photo-tests/*.jpg (local backend → _local/)
