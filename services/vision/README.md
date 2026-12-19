# vision — photo pipeline

Turns any user photo (often a selfie) into a clean cutout placed for the banner — and NEVER edits
the person (photo-fidelity rule, CLAUDE.md): same colours, skin, face and sharpness as the original.

    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
    cp .env.example .env            # optional; no keys needed
    .venv/bin/uvicorn app.main:app --reload --port 8100      # or: pnpm vision:dev (repo root)

## API
`POST /process-photo` (multipart): `photo` (≤15 MB), `style` (e.g. `midnight-glow`, only used for the
profile photo's background light), optional `tokens` (JSON overriding that light).
Returns JSON: `files` (cutout, aligned, profile_800, profile_400 URLs; lossless PNG, straight alpha),
`canvas` (pixel size + eye/head geometry, `bottomCut`), `crop` (canvas corners + bbox in ORIGINAL photo
pixels, roll, scale), `face`, `warnings` (`tight_crop`, `strong_tilt`, `low_resolution`), `steps`,
`timings_ms`. Pass the whole JSON as the banner spec's `photo` field. Errors: 422 (no face / face cut
off / unreadable file, message is user-facing), 400 (bad tokens), 413 (too large), 502 (model failure).

## Pipeline (`app/pipeline/process.py`) — 100 % local, free, no retouching
1. Detect face (MediaPipe landmarks; tiled scan for small faces), crop around head + shoulders.
2. rembg + BiRefNet-portrait → closed-form alpha matting (pymatting) on a thin trimap band around the
   edge (clean hair strands) → keep only the component with the face → edge colour decontamination
   (multi-level foreground estimation, only on 0 < alpha < 0.98: opaque pixels keep the photo's colour).
3. Align: eyes level, head top 12 %, eyes 38 %, centred; 1024×1280 canvas (Lanczos downscale, premultiplied
   warp). Never upscaled: a smaller photo keeps its native pixels and the canvas shrinks. No fades.
4. Profile photos 800/400: the untouched cutout over the style's light plate.
No relighting, no colour grading, no face restoration, no AI upscaling (small photos get the friendly
`low_resolution` warning). The old Real-ESRGAN/GFPGAN/CodeRelighter code is not called by the pipeline.

Models download once into `.assets/` and are pinned by sha256 (rembg verifies its own):
| Step | Model | Licence |
|---|---|---|
| background | BiRefNet-portrait via rembg | MIT |
| matting refinement | pymatting (closed-form matting, ML foreground estimation) | MIT |
CodeFormer is deliberately NOT used (non-commercial licence).

Every model step is a Protocol (`app/pipeline/interfaces.py`).
Speed on an M1 Pro (CPU): background ≈ 20–40 s/photo, matting refinement ≈ 5 s.

## Tests
    .venv/bin/python -I tests/fetch_test_photos.py     # sources + licences in test_photos/SOURCES.md
    .venv/bin/python -I tests/run_photo_tests.py       # → <repo>/out/photo-tests/*.jpg 
    .venv/bin/python -I tests/photo_fidelity_cutouts.py # fidelity step 1 → <repo>/out/photo-fidelity/
    # then from the repo root: BASE_URL=http://localhost:3000 pnpm test:photo-fidelity   (step 2, every style)
