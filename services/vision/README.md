# vision — photo pipeline

Turns any user photo (often a selfie) into a studio-quality cutout lit by the banner's own light.

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    cp .env.example .env            # optional; no keys needed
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

## Pipeline (`app/pipeline/process.py`) — 100 % local, free
1. Detect face (MediaPipe landmarks; tiled scan for small faces), crop around head + shoulders.
2. Face < 400 px → Real-ESRGAN x4plus (ncnn-vulkan binary, GPU via MoltenVK) → GFPGAN 1.4
   (ONNX, blended 70 % so the person still looks like themselves).
3. rembg + BiRefNet-portrait → keep only the component with the face → edge decontamination.
4. Align: eyes level, head top 12 %, eyes 38 %, centred; 1024×1280 canvas. Fade frame/side edges.
5. Relight in code (`CodeRelighter`): neutralize cast → split-tone grade → directional key light
   → colour wash → theme-tinted shade → rim light. Intensities per style in
   `packages/templates/src/themes/photo-light.json` (shared with the TS themes).
6. Profile photos 800/400 on the style gradient, face centred for LinkedIn's circle.

Models download once into `.assets/` and are pinned by sha256 (rembg verifies its own):
| Step | Model | Licence |
|---|---|---|
| background | BiRefNet-portrait via rembg | MIT |
| upscale | Real-ESRGAN x4plus, ncnn-vulkan v0.2.5.0 | BSD-3 |
| face restore | GFPGAN v1.4 (ONNX export by facefusion) | Apache-2.0 |
CodeFormer is deliberately NOT used (non-commercial licence).

Every model step is a Protocol (`app/pipeline/interfaces.py`); add a GPU/paid backend there.
Speed on an M1 Pro (CPU): background ≈ 30–40 s/photo, upscale+restore ≈ 30–60 s when needed.

## Tests
    .venv/bin/python -I tests/fetch_test_photos.py     # sources + licences in test_photos/SOURCES.md
    .venv/bin/python -I tests/run_photo_tests.py       # → <repo>/out/photo-tests/*.jpg 
