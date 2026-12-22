# BrandLume — LinkedIn banner & profile-kit generator

Design quality comes from hand-built templates + theme tokens. AI only fills personal content
(words, photo, colours). Never use AI image generation for the banner itself.

## Monorepo (pnpm workspaces)

```
apps/web             Next.js 15 app: landing, quick start, Studio, My designs (EN/FR, next-intl messages/*.json; AR routes exist).
                     Canvas route /render/[style] (not localised). API routes in src/app/api, server modules in src/server.
packages/templates   @banner/templates — zod BannerSpec, theme tokens, script typography, React banner templates, test specs.
packages/renderer    @banner/renderer — Playwright service: spec JSON → PNG at 2× (3168×792), sha256 cache, art director.
packages/art-director @banner/art-director — local Ollama copy, scorer, variant loop + the Studio ENGINE service (src/service.ts, :4200).
packages/copywriter  @banner/copywriter — Claude API copy (paid: NOT used by the app; the app is 100 % free/local) (3 headlines, one accent word) in the banner language + rule checks.
services/vision      Python FastAPI photo pipeline: POST /process-photo (see services/vision/README.md).
references/Banners/  Designer reference artwork (gitignored; inspiration only, never ship/copy).
storage/             Local app data (gitignored): app.db (SQLite) + projects/<id>/… files. Swappable (server/storage.ts, server/projects.ts).
out/                 render:test output (gitignored).   .cache/renders/  content-addressed PNG cache (gitignored).
```

Templates and copywriter are consumed as TypeScript source (`transpilePackages` in `apps/web/next.config.ts`); no build step.

## Commands

| Command | What it does |
|---|---|
| `pnpm install` | Install everything (Node ≥ 20, pnpm 10). First time: `pnpm exec playwright install chromium`. |
| `pnpm dev` | Everything the app needs, one command (`scripts/dev.mjs`, prefixed logs): web :3000 + studio engine :4200 + vision :8100 (if its venv exists). Ollama optional (copy falls back to the user's own words). `pnpm dev:web` = web only. Next.js on http://localhost:3000. UI locales: `/` (en), `/fr`, `/ar` (RTL). Gallery `/[fr\|ar]?lang=en\|fr\|ar` (banner language, defaults to the UI language), canvas `/render/<style>?sample=default&lang=ar`, profile mockups `/preview?sample=default&lang=ar&mode=desktop\|mobile&zones=1&viewer=ltr\|rtl`. |
| `pnpm render:test` | Render every test spec × every style to `out/`, the same profile in EN/FR/AR (`i18nTestSpecs`) to `out/i18n/`, + the broken fixtures (with `<name>.review.json`); exits 1 unless every good spec passes ALL art-director criteria and every broken one fails. `-- --debug` draws the hidden zones. Starts the web app if it isn't running (`BASE_URL=…` to use another one). |
| `pnpm render:backgrounds` | Render 12 light seeds per preset (cycling default/long/short) → `out/backgrounds/<preset>--seed-<n>.png`, `<preset>--grid.png` (labelled contact sheet), `<preset>--seeds.json` (resolved values). `-- --count 36 --start 100` for a wider sample. Exit 1 if any seed fails a hard criterion. |
| `pnpm render <spec.json> [-o file.png]` | Render one spec file. |
| `pnpm samples` | Render the fictional showcase profiles (`templates/src/showcase.ts`) → `apps/web/public/samples/<id>.webp` for the landing page. Exit 1 if any fails the art director. |
| `pnpm test:audit` | Dead-button audit (Playwright, `apps/web/e2e/dead-buttons.spec.ts`): every page + every Studio tab/artboard, clicks every button/link/tab/radio/switch/upload (fresh page per click) and fails on no effect, ≥ 400 navigation, 5xx or console error. Needs `pnpm dev`. |
| `pnpm test:e2e:app` | App end-to-end (`apps/web/e2e/studio-e2e.spec.ts`): landing CTA → quick start → top 3 → inline headline edit → colours → photo drag → autosave verified via the API. |
| `node apps/web/scripts/studio-shots.mts [out/studio]` | Every quick-start + Studio state × desktop 1440 / tablet 1024 / mobile 390 × dark / light. `ONLY=20-,29-` filters, `PROJECT=<id>` reuses a project. Exit 1 on console errors. |
| `pnpm engine:serve` | Studio engine alone (:4200): `POST /score {spec}` (real render → renderer review + art-director criteria + fixes), `POST /variants` (SSE art-director loop). |
| `pnpm ui:shots <out-dir> [route …]` | App UI review screenshots: each route × desktop 1440 / mobile 390 × dark / light, full page. Exit 1 on any console error. Needs `pnpm dev`. |
| `pnpm renderer:serve` | HTTP render service on :4100 — `POST /render` (body = spec JSON) → PNG, headers `X-Spec-Hash`, `X-Cache: HIT\|MISS`, `X-Safe-Zone: pass\|fail`, `X-Art-Director-Score`; `POST /review` → JSON scorecard + measured boxes; `?debug=1`. |
| `pnpm compare <dirA> <dirB>` | Pixel-compare same-named PNGs (exit 1 on any difference). |
| `pnpm typecheck` / `pnpm lint` | All packages / web app. |
| `pnpm --filter @banner/copywriter test` | Offline copy-rule tests (no API call). |
| `pnpm --filter @banner/copywriter write <profile.json> --lang ar` | Live copywriter run (needs `ANTHROPIC_API_KEY` or an `ant auth login` profile). Same as `POST /api/copy {profile, lang}`. |
| `pnpm vision:dev` | Vision service on :8100 (setup: `cd services/vision && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cp .env.example .env`, add `REPLICATE_API_TOKEN`). `VISION_BACKEND=local` = free, lower-quality stand-ins. |
| `services/vision/.venv/bin/python -I services/vision/tests/run_photo_tests.py` | Process the test photos → before/after sheets in `out/photo-tests/` (look at them!). |

## The spec — one JSON per design (`packages/templates/src/spec.ts`)

Every design renders from a single `BannerSpec`, validated with zod. Import the schema and type
from `@banner/templates` (`BannerSpec` = parsed type with defaults, `BannerSpecInput` = authored type).

```jsonc
{
  "style": "midnight-glow",               // theme id (packages/templates/src/themes)
  "lang": "en",                           // "en" (default) | "fr" | "ar" — language of every text field
  "dir": "rtl",                           // optional override; default = the language's direction (ar → rtl)
  "layout": "text-right-photo-left",      // default ("text-left" = QA fixture only, must fail the safe-zone check;
                                          //  "text" = start side, so in RTL it lands on the mirrored photo)
  "eyebrow": "Senior Analytics Engineer", // ≤ 60 chars
  "headline": [                           // ≥ 1 part, AT MOST ONE accent part
    { "t": "Reliable data." }, { "t": "Clear", "accent": true }, { "t": "dashboards." }
  ],
  "subline": "One supporting line",       // optional, ≤ 140
  "chips": ["SQL", "dbt", "Snowflake"],   // ≤ 4, each ≤ 28 chars; default []
  "proof": { "type": "avatars", "count": 50, "label": "teams supported", "initials": ["AL"] },
        // | { "type": "logos", "items": ["Acme", …] }                 (1–4)
        // | { "type": "stats", "items": [{ "value": "14", "label": "countries" }] }  (1–3)
  "cta": "Book 30 min",                   // optional, ≤ 24
  "photo": { …POST /process-photo response… }, // or a plain cutout URL; see Photo rules
  "lightSeed": 1252453030                 // optional uint32; "Shuffle light" = new seed. Omitted → canonical lighting
}
```

`photo.files.relit_rtl` (optional): cutout lit from the left for RTL banners; without it the template mirrors `relit`.

When the schema changes, update `test-specs.ts` (`testSpecs` = must pass, `i18nTestSpecs` = the same profile in every
language, must pass, `brokenTestSpecs` = must be flagged) and this section.

## Rendering & cache
- Renderer validates the spec, then `hash = sha256(canonicalJson(spec) + templates-source fingerprint + RENDERER_VERSION + scale + debug)`.
  Key order never matters; editing any file in `packages/templates/src` invalidates the cache automatically.
  Bump `RENDERER_VERSION` (`packages/renderer/src/hash.ts`) when renderer behaviour changes pixels.
- Cached PNG: `.cache/renders/<hash>.png` + measured layout `<hash>.layout.json` (both written atomically). Identical specs never re-render.
- The page loads `/render/<style>?d=<base64url spec>`; templates set `data-ready="true"` after fonts load and the headline is fitted — the renderer waits for that.
- After `data-ready`, the renderer measures every `[data-qa]` element (`packages/renderer/src/layout.ts`):
  `data-qa-kind="text"` → glyph line boxes, `"box"` → the pill's border box. **Every new text/logo/pill element
  in a template must carry `data-qa`** (use the `qa(role, kind)` helper) or the safe-zone check can't see it.
- Art director (`packages/renderer/src/art-director.ts`): `RenderResult.review` = criteria scored 0–100, `pass` only if
  all pass. Criterion `safe-zone`: any measured box reaching > 1 px into a hidden zone (or off the canvas) → score 0, fail.
- Light criteria: after the real screenshot the renderer hides `[data-layer="content"]` and screenshots the bare
  lighting (`packages/renderer/src/light.ts`, stored as `layout.light`). `light-contrast`: WCAG contrast of the
  headline colour vs the **p95** background luminance behind each headline line ≥ **4.5**, accent word (accent colour)
  ≥ **3**. `light-photo-zone`: p90 luminance inside each profile-photo circle < **75 %** of the canvas peak (p99.5).
- Fonts are loaded once in `apps/web/src/app/fonts.ts` via `next/font` (shared by both root layouts) and exposed as CSS variables (`--font-geist`, `--font-instrument-serif`, `--font-inter`, `--font-playfair`, `--font-ar-*`). New fonts go there AND into `DESIGN_FONTS` (art-director.ts).

## Style packs — 12 styles (`packages/templates/styles/<id>/index.ts`, types in `styles/types.ts`)
Every style is a `StylePack`; `themes` / `PRESET_OPTIONS` are DERIVED from the packs (`packTheme(pack, choices)`):
name + tagline + moods + industries (gallery filters / recommendation), `tokens` (glass, chip, texture + optional
signature: `accentMark` "pill" | "underline", `labelTag` solid tag label, `chipsBar` chips in one glass bar),
5 curated `palettes` (+ "My brand colours" via the generator; `shiftedPalette` = HSL shift of the pack's own
colours), 3 font `voices` (modern / elegant / bold: sans, serif, optional condensed `display`, weight, tracking,
`accent` "serif-italic" | "colour"), 3 `layouts` (Classic `text-right-photo-left`, Spotlight `photo-right`,
Centred `text-center`), `decor` (one signature `special` + default toggles; quote off by default) and `lighting`
ranges. Styles: Midnight Glow, Ember Noir, Deeptech Magenta, Crimson Grid, Gold Prestige, Emerald Capital, Violet
Pulse, Arctic Teal, Teal & Copper, Periwinkle Glass, Clean Light, Editorial Blush (reference map in PROGRESS.md).
Exception to hard rule 1: Editorial Blush is serif-led (Playfair roman + italic), as in its reference.

Adding / changing a style:
1. New folder `styles/<id>/index.ts` (copy a pack), register in `styles/index.ts`; photo light in `themes/photo-light.json`.
2. Build a PRODUCTION snapshot so edits can't recompile the server mid-run:
   `cd apps/web && STORAGE_DIR=$PWD/../../storage-test APP_ORIGIN=http://localhost:3200 NEXT_DIST_DIR=.next-grid pnpm exec next build && … next start -p 3200`.
3. `BASE_URL=http://localhost:3200 pnpm styles:grid -- --only <id> --vision $PWD/services/vision/test_photos/<photo>`
   (every palette × layout, the photo processed by services/vision PER STYLE like the product) → `out/styles/<id>.png`
   + `tiles/`; failing tiles print the failing criteria. `pnpm test:styles` = the full matrix (all specs × styles
   × palettes × voices × layouts), must be all green. `pnpm samples` re-renders the landing showcase.
4. Compare with the reference (`scripts/review/style-sheets.py`), fix, repeat.

## Hard design rules (every template, every style)
1. **Two-font headline**: heavy, tightly tracked sans + exactly ONE word in an italic serif.
2. **One accent colour** only: accent word, chip dots, CTA. Nowhere else.
3. **Lighting, not flat colour**: deep base gradient + soft glow + diagonal light streak + vignette + 2–5% grain.
   Seeded per user from the preset's ranges (see **Seeded lighting**); light never behind the headline or in a photo zone.
4. **Glass pills**: translucent white fill, thin light border, backdrop blur.
5. **Social proof**: avatar stack + "+N", OR white logos at ~60% opacity, OR a stats row.
6. **Photo** (when present): the untouched cutout (see **Photo fidelity**); style light only BEHIND it.
7. **Hierarchy**: eyebrow label → headline → one supporting line → chips/proof/CTA.
8. **LinkedIn crop**: canvas 1584×396; the profile photo covers the bottom-left and mobile crops both sides
   (see **Safe zones** below). Text lives on the right. Enforced by the renderer; check with `--debug` or `/preview`.

### Layout zones (learned from references/Banners)
- **Top-left** (x 214, y 46: inside the mobile crop, above the photo): logo row (`proof.type = "logos"`) or the role as a glass pill
  (when `proof.type = "avatars"`). Never empty space if there's something to put there.
  Client logos = names (24 px type) or uploaded images (`isLogoImage`: http(s)/data:image URL, 32 px tall), one colour at
  ~65 %. The row is FITTED like the chips: it must end 28 px before the text column (270 px max when the head shares the
  zone); trailing logos that don't fit are hidden (never the first; a single too-long name gets an ellipsis), reported as
  `data-logos-shown/total` and explained in the Studio. Guardrails cap names at 24 chars but never cut an image URL.
  Decor keeps clear of a used top-left zone (`topLeft` prop; Editorial's arc frame drops below it).
- **Above the headline**: avatar proof line ("+50 TEAMS SUPPORTED") when present, otherwise the eyebrow.
- **Bottom row**: chips → stats grouped in ONE glass bar → CTA.
- Lighting reads as a wide soft band of light through the gap between avatar and text, not a thin streak;
  the text side stays saturated (not black). Faint dot grid for texture.
- References are full KITS (banner + matching profile photo backdrop + Featured cards: calendar/"book a call",
  website mockup, YouTube, logo card + wide testimonial card with ★ 5.0). The export kit must match that.

Quality rules enforced in code: headline auto-fits (78→34px, max 2 lines, column must fit);
chips drop to 3 when proof + CTA share the row, then trailing chips drop until the bottom row fits the column
width; free commercial fonts only (Google Fonts / Fontshare).

## Safe zones (single source: `packages/templates/src/linkedin.ts`)
LinkedIn publishes no official safe zone. These are best-estimate approximations of the current profile layout,
consistent with design-guide consensus (mobile side margins ≈ 190–230 px). Re-verify against a real profile
screenshot when LinkedIn redesigns. They are defined once as mockup CSS px and converted, so the `/preview` mockups, the
`--debug` overlay and the renderer check always agree. Change them ONLY there.

| | Mockup (CSS px) | In banner px (1584×396) |
|---|---|---|
| Desktop banner | card 804 wide → banner 804×201 (scale 1.970), card radius 8 | full banner visible |
| Desktop photo | 160 incl. 4 px white ring (152 photo), left 22, top 88 in the card | circle **cx 201, cy 331, r 157.6** → x 43–359, y ≥ 173 |
| Mobile banner | 390 wide screen, banner 390×130 full-bleed (3:1, scale 3.046) | visible **x 198–1386** (1188 wide, centred) |
| Mobile crop | — | rects **x 0–198** and **x 1386–1584**, full height |
| Mobile photo | 104 incl. 3 px ring, left 16, top 58 from banner top | circle **cx 405.1, cy 335.1, r 158.4** → x 247–564, y ≥ 177 |

Consequences for templates: content x ∈ [214, 1370] (crop + 16 px), text column right pad 214, nothing below
y ≈ 170 left of x ≈ 565. Tolerance: 1 px.

**RTL**: an Arabic LinkedIn interface mirrors the profile page, so for `dir: "rtl"` every zone is mirrored
(`hiddenZones("rtl")`: photo circles at cx 1383 / 1178.9, i.e. bottom-RIGHT; nothing below y ≈ 170 right of x ≈ 1019).
The mobile side crops are symmetric. Caveat: a banner is ONE image; viewers whose LinkedIn UI is LTR see the photo
bottom-left, over an RTL banner's text. `/preview?viewer=ltr` shows that case; `dir: "ltr"` on an Arabic spec is the
escape hatch (Arabic text, LTR layout).

## Seeded lighting (`packages/templates/src/lighting/`)
Backgrounds are code-generated: each preset's `Theme.lighting` holds an allowed **range** per parameter plus
`defaults` (the canonical look, used when `lightSeed` is absent; must lie inside the ranges). `resolveLighting(ranges,
seed, { columnLeft })` picks values with mulberry32 (same seed → same background everywhere) and rejects picks whose
hero-beam core comes within 24 px of the text column (y 90–300) or meets the bottom edge / centres a glow inside a
photo circle (up to 64 tries, then `defaults`). `Background.tsx` draws it with CSS gradients + blur + screen blending;
grain is seeded SVG `feTurbulence`, always on (min 2 %). Hue shift rotates base + light colours only, never the UI accent.
Only the hero beam is guarded geometrically; the renderer's light criteria judge the real pixels.

**Midnight Glow ranges** (x/y in % of canvas, sizes/widths in px, angles in deg) — narrowed after reviewing seed grids:

| Parameter | Range | Default | Why narrowed |
|---|---|---|---|
| base angle / hueShift / lightness | 105–125 / **−6…+2** / 0.90–1.12 | 115 / 0 / 1 | hue > +2 drifts violet |
| floor glow (`glow`) x / y / size / intensity | **27–37** / **110–122** / 880–1120 / 0.72–0.92 | 30 / 112 / 1000 / 0.85 | x < 27 or y < 110 pools light under the mobile photo; x > 37 lights the headline |
| sky glow (`glow2`) x / y / size / intensity | 84–100 / −42…−18 / 640–880 / 0.45–0.68 | 92 / −30 / 760 / 0.6 | |
| band x / angle / width / intensity | **35–41** / −20…−12 / 300–420 / 0.45–0.62 | 40 / −16 / 360 / 0.55 | x > 41 puts the band behind the headline |
| streaks count / hero x / angle / width | 1–3 / **32–35** / −30…−21 / **90–122** | 2 / 33 / −26 / 110 | x < 32 drops the hotspot into the mobile photo; width > 122 floods the text edge |
| hero softness / intensity / echo spacing | 0.85–1.25 / 0.50–0.68 / 5–9 % | 1 / 0.6 / 7 % | echoes: width 28–52, angle hero −3°·k, intensity hero·0.35/k |
| field / vignette / grain / grid | 0.34–0.48 / 0.62–0.76 / 0.038–0.052 / 0.05–0.085 | 0.42 / 0.7 / 0.045 / 0.07 | |

Measured on 36 seeds after narrowing: headline ≥ 5.8:1, accent ≥ 4.5:1, mobile photo zone ≤ 63 % of peak (canonical 51 %).
New preset = new ranges + defaults; run `pnpm render:backgrounds`, review the grid, narrow any range behind an ugly seed.

## Languages & RTL (EN / FR / AR)
Banner language (`spec.lang`) and app UI language (next-intl locale) are independent; the UI defaults the banner language to its own.
- **One source of truth**: `packages/templates/src/i18n.ts` (LANGS, direction, script) and `typography.ts`
  (`scriptTypography(theme, lang)`). Templates read every type setting from there — never hard-code a font, tracking,
  line-height or text-transform in a component.
- **Mirroring**: the template root carries `dir`/`lang`; place content with logical properties ONLY
  (`insetInlineStart/End`, `marginInline*`, `paddingInline*`), never `left`/`right`. `LightingLayers` is mirrored
  as ONE layer (`scaleX(-1)` wrapper, base gradient angle θ → 360° − θ); grain is not mirrored. So the seeded engine
  keeps reasoning in the logical LTR frame (static `HIDDEN_ZONES`, `columnLeft`), while the renderer's pixel
  measurements (`light.ts`, safe zones) use the physical `hiddenZones(dir)`. Directional glyphs (CTA arrow)
  flip. The photo is mirrored unless `relit_rtl` exists (so the rim light still faces the text).
- **Arabic fonts** (Google Fonts, `apps/web/src/app/fonts.ts`): headline **Alexandria 700** (`--font-ar-display`),
  accent word **Aref Ruqaa 700** (`--font-ar-accent`, the calligraphic counterpart of the italic serif — not italic),
  body/UI **IBM Plex Sans Arabic** (`--font-ar-body`). Latin inside Arabic falls through to Geist. Themes may override via
  `theme.fonts.arabic`. New font → add it to `fonts.ts` AND `DESIGN_FONTS` in `packages/renderer/src/art-director.ts`.
- **Arabic typography rules**: letter-spacing 0 everywhere (tracking breaks the joins); no uppercase/tracking on labels;
  headline line-height 1.5 (dots below + hamza/harakat above), subline 1.65; never break inside a word
  (`overflow-wrap/word-break: normal`); the gradient-clipped accent gets padding on all sides (+ equal negative margin)
  because `background-clip: text` erases ink outside its padding box — this also applies to Latin italics
  (the *p*/*f* descender hangs left of the box).
- **Mixed Arabic + Latin**: short snippets (chips, logos, stat values/labels, initials) are `<bdi dir=…>` isolated by
  script (`isolateDir`); "+N" is forced LTR. Brand/tool names stay in Latin exactly as written; Western digits by default.
- **Micro-typography at render time** (`typeset(text, lang)`): FR narrow no-break space before `; ! ?`, no-break space
  before `:` and inside `« »`; AR `، ؛ ؟` after Arabic words. Copy (human or AI) is written with normal spaces.
- **Art director checks Arabic too**: `safe-zone` uses the layout's direction; `typography` fails on (1) any glyph
  rendered by a non-design font (CDP `CSS.getPlatformFontsForNode` — catches silent system fallback), (2) letter-spacing
  on Arabic, (3) ink of consecutive lines of Arabic text overlapping (word-level ink boxes, canvas `measureText` with
  the real faces), (4) gradient text whose ink leaves its painted box. Verified by mutation (tracking / 1.0 leading /
  no accent padding all fail). After a typography change, review `out/i18n/*--ar.png` zoomed: joins, line gaps,
  dots/shadda/tanwin/hamza intact.
- **UI**: `apps/web/messages/{en,fr,ar}.json` must have identical keys; `<html lang dir>` comes from the locale; use
  logical Tailwind utilities (`ms-/me-/ps-/pe-`, `rtl:` variants). `/render` and `/api` are outside locale routing
  (middleware matcher) and have their own root layout.
- **Copywriter** (`packages/copywriter`, Claude `claude-opus-5-5`, structured output + server-side fallbacks): writes
  every field in `lang` whatever the profile's language; per-language guide in `prompt.ts` (FR: sentence case,
  infinitive/vouvoiement CTA; AR: MSA, ≤ 2 harakat, no tatweel, only the user's own Latin terms, Arabic accent word).
  `rules.ts` re-checks everything in code (3 headlines, ≤ 8 words, one-word accent, script, lengths, clichés per
  language, style id) and sends violations back for up to 2 fix-up rounds.

## Workflow — always use the visual feedback loop
After any template/theme change: `pnpm render:test`, open the PNGs in `out/`, compare against
`references/Banners/`, list the differences, fix, repeat. Work on one style at a time.
A failing safe-zone or light verdict is a bug, never something to waive. After lighting changes also run
`pnpm render:backgrounds` and look at the grid: all 12 must look premium and clearly the same style. Check `/preview` (desktop + mobile, zones on) too.
Refactors that must not change the look: save `out/` first, then `pnpm compare <saved> out` must report IDENTICAL.

## Photo fidelity (HARD RULE — never break it)
The person must look exactly like their original photo: same colours, same skin, same face, same sharpness.
We only remove the background and place them in the design. We NEVER edit the person.

**Forbidden on the person** (the cutout and everything inside its silhouette):
- any opacity < 1, mix-blend-mode, CSS filter, colour grading, tint, colour wash or relighting;
- face restoration or beautification (no GFPGAN/CodeFormer in the pipeline), skin smoothing, sharpening halos,
  AI face changes of any kind;
- AI upscaling (it invents skin texture). A small photo gets a friendly `low_resolution` warning instead;
- feathering, fades or an outer glow on the cutout itself;
- any overlay on top of the person: vignette, grain, gradients, light streaks, glass effects sit BEHIND it.

**Allowed:** background removal, crop, scale (Lanczos; the pipeline never upscales — a small photo keeps its
native resolution and the canvas shrinks), position; a glow/shadow drawn BEHIND the person ("Studio light", a
filtered COPY of the cutout under it: `packages/templates/src/photo.tsx`); the opt-in "Match lighting" toggle
(OFF by default, ≤ 3 % global exposure/white-balance gain, live before/after in the Studio).

**Layer order, every template:** background → light effects/glow → grain/vignette → backdrop (Studio light +
seat shadow) → PERSON (full opacity, no filter) → text and UI. Use `<Person>` from `photo.tsx`, never a raw <img>.

**Proof (must stay green):** `services/vision/.venv/bin/python -I services/vision/tests/photo_fidelity_cutouts.py`
(pipeline: cutout vs original photo) then `BASE_URL=… pnpm test:photo-fidelity` (every style × Classic/Spotlight ×
4 portraits — light skin, dark skin, curly hair, glasses: export vs original cutout inside the alpha mask, SSIM ≥ 0.98,
mean ΔE2000 < 2). Sheets (original / export / difference ×10) in `out/photo-fidelity/`: look at them.

## Photo rules (services/vision + template placement)
- **Cutout canvas** 1024×1280 (4:5), transparent, lossless PNG, STRAIGHT alpha end to end (warps run premultiplied
  and un-premultiply, so edges never darken). Eyes **level**, eye line at **38 %** height, head top (incl. hair)
  at **12 %**, eye midpoint centred. Very tall hair is capped at 0.45× face height above the forehead. A photo
  smaller than the canvas needs keeps its native pixels: the canvas shrinks (same fractions), `canvas.width/height`
  in the response say so.
- **100 % local, free** (no paid APIs): rembg BiRefNet-portrait + pymatting (closed-form matting refinement on a
  thin trimap band, multi-level foreground estimation for edge decontamination). Never use CodeFormer.
- **Edges**: BiRefNet → closed-form refinement (hair strands get true partial alpha) → stray blobs removed →
  edge colours decontaminated (only pixels with 0 < alpha < 0.98 change; opaque pixels keep the photo's exact
  colour). No feathering, no fades: where the photo's own frame cuts the body, the edge stays as it is.
- **photo-light.json** (`packages/templates/src/themes/`) now only supplies the Studio-light colour (`rim`) and the
  profile photo's background light. The old CodeRelighter in services/vision is kept for reference, never called.
- **Banner placement** (template): head top at y=40, eyes at y=150, eyes at x=606 → identical head
  size for everyone; text column moves to x=800 when a photo is present.
- **Profile photo** 800 & 400 px: the untouched cutout over the style light (light and vignette behind it): eyes 44 %, head top 16 %, centred for
  LinkedIn's circle; tight crops zoom in up to 1.35× so the cut leaves the circle.
- Warnings returned to the user (localised in the app: `photo.warnBody.*`): `tight_crop`, `strong_tilt` (>15°),
  `low_resolution` (face < 300 px: may look soft in the HD files; we never upscale).
- Test photos are third-party (Pexels) and never committed; outputs in `.data/` are gitignored.
- Showcase people (`apps/web/public/samples/people/*.webp`) are cutouts of free Pexels portraits, approved by the
  owner on 2026-12-18 (sources + licence in `SOURCES.md` there). Only the cutouts are committed, never the originals.
  The profiles are fictional; the site labels them "fictional sample profiles". New face → process with services/vision,
  add a SOURCES.md row, bump `PEOPLE_V` in showcase.ts, `pnpm samples`.

## Art director (`packages/art-director`) — users never see a weak design
100 % local and free: Ollama `qwen2.5:7b` writes copy; optional `qwen2.5vl:7b` (fallback
`gemma3:4b`) judges "premium feel". No paid API. Providers sit behind interfaces
(`Copywriter`, `PremiumJudge`) so a paid model can plug in later. Run:
`pnpm --filter @banner/art-director test:profiles` → `out/art-director/` (contact-sheet.html/png,
results.json, scores.jsonl = every score + fix, for rubric tuning).

Loop: profile → copy (3 headline options) → 6 variants (2 layouts × 3 headlines) → render →
score → fixes → re-render → re-score ONCE → top 3 by score (best round per variant).

**Copy rules** (`copy/rules.ts`, enforced in code, failures fed back to the model; max 4 attempts,
then the rule-based copywriter): headline 4–8 words, never opening on a bare verb in English ("Speeds up reports"); exactly one accent word, present once,
not a filler, not an acronym/number ("ARR", "AEs", "4x"); 3 different accents; no clichés
(passionate, results-driven, synergy, data-driven…); never a number that isn't in the profile
(CTA exempt: "Book 30 min" is an offer); headline doesn't repeat the role label; every field in
the profile's language; sentence case, never Title Case. Retries run cooler (0.35) than the first draft (0.8). The prompt shows good/bad headline examples (7B models follow
examples, not abstract rules). If no attempt is fully valid, the best draft's valid headlines are kept and completed
from the rule copywriter. The web app gives the model `COPY_MODEL_BUDGET_MS` (45 s) in total, then uses rules.

**Rubric** (0–100 each, shown /10). Hard = failing caps the total at 4.0.
| Criterion | Owner | Weight | Measures | Fix |
|---|---|---|---|---|
| safe-zone (hard) | renderer | 3 | text/logo/pill in a hidden zone | drop chip/CTA, layout |
| light-contrast (hard) | renderer | 3 | WCAG vs real background p95 (headline ≥ 4.5, accent ≥ 3) | `scrim` +0.35 |
| required-elements (hard) | renderer | 1 | brand logo rendered | — |
| light-photo-zone | renderer | 1 | light under the profile photo (theme-level) | — |
| headline-scale | renderer | 1.5 | fitted size 34 px → full marks at 78 px (61 px with a photo: the column is 570 px, not 730) | drop subline only if height-limited |
| hierarchy | art-director | 1.5 | headline/subline ratio; label + supporting line present | `headlineScale` if it can grow |
| headline-fit | art-director | 1.5 | ≤ 2 lines, ≥ 45 % column fill, no orphan | `headlineScale` / subline |
| balance | art-director | 1.5 | block centred, 38–82 % of height, rows not overlapping | `maxChips` / subline |
| accent | art-director | 1 | accent rendered and meaningful | `accentIndex` |
| chips | art-director | 0.5 | nothing silently dropped, short labels | `maxChips` |
| premium (optional) | Ollama vision | 2 | designer's gut score 0–10 | ≤ 2 spec fixes |
Overall = 0.65 × weighted mean + 0.35 × weakest variant-specific design criterion.

Fix vocabulary (zod `Fix`, all spec fields): `headlineScale` 0.7–1.3, `accentIndex`, `maxChips`,
`scrim` 0–1, `subline`/`cta` = null (remove), `layout`. Template knobs: `headlineScale`,
`maxChips`, `scrim` (full-column darkening in lighting/Background.tsx), layout `text-center`.

**Lessons learned (rubric tuning, 2026-12-15)**
- Measure per element, not per line box: line boxes include leading and mixed-font (italic accent)
  fragments, which produced fake "-67 px" overlaps and pointless "remove the subline" fixes.
- Never reward deleting content: the supporting line is part of the hierarchy (rule 7), so dropping
  it costs points; it's only proposed when the template reports the headline is HEIGHT-limited
  (`data-headline-limit`). Width-limited headlines don't grow when the subline goes.
- A fix must be able to work: the first scrim only darkened the right edge, so contrast didn't move
  (2.4 → 2.3:1). It now darkens the whole column from 30 % → 42 % of the width (2.4 → 3.3:1).
- Plain weighted means are too generous (many trivially passing criteria hid a 30 px headline at
  7.8/10). Designers judge by the worst flaw → weakest-link term.
- 7B local copy needs guardrails: it invents numbers ("200 %", "43"), accents acronyms, writes
  English CTAs in French, and makes 2-word fragments. The rules catch all of these.

## Studio app (apps/web) — architecture

```
Landing CTA ──(server action POST)──▶ /studio/[id]/start ──▶ /studio/[id] ──▶ /studio/[id]/deliver
 quick start: About (form | paste | own LinkedIn PDF) → Photo (upload + SSE steps) → Style (live gallery) → top 3
```
- **Accounts** (`src/server/auth.ts`, `api/auth/*`): email + password (scrypt), session cookie `bs_sid` (stored
  hashed), anonymous visitor cookie `bs_vid`. A project's owner is `u:<id>` or `v:<vid>`; signing in claims the
  visitor's projects; someone else's project answers 404 (`ownedProject`). Nobody needs an account to design or
  export. Test-only header `x-test-all-owners: 1` works only with `STUDIO_TEST_HOOKS=1`.
- **Demo mode** ("Try with a sample profile", `demo=1` on the start action): `src/server/demo.ts` fills the project
  with a fictional profile + a ready clay-bust cutout (`photo.sample`) → straight to the 12-style gallery.
- **Style discovery** (`src/lib/studio/styles.ts`): industry → recommended style, mood filter, Surprise me; shared
  by the quick start gallery and the Studio Style panel (Simple / Advanced). First Studio visit = skippable tour
  (`editor/tour.tsx`, never under automation).
- **Storage**: SQLite via Node's built-in `node:sqlite` behind Drizzle's proxy driver
  (`src/server/db.ts`, `schema.ts`: `projects`, `versions`), files under `storage/projects/<id>/…` behind the
  `FileStore` interface (`src/server/storage.ts`), served by `GET /api/files/<key>` (immutable keys).
  Only `src/server/projects.ts` touches the DB → Supabase can replace it.
- **One document per project** (`src/lib/studio/types.ts` `StudioDoc`): `banner` (a BannerSpec input — THE brand
  state: style, `brand.palette/fonts/logo`, `lightSeed`, `light`, photo), `paletteId`, `copy` (3 suggestions),
  `profile`, `featured[3]`, `posts[2]`. Every artboard reads theme + light from `banner`, so one change updates all.
- **Engine** (`packages/art-director/src/service.ts`, :4200): Playwright can't run inside the Next bundle, so
  renders, the deterministic scorer and the variant loop live there; Next API routes proxy to it
  (`src/server/engine.ts`). Vision (:8100) streams `POST /process-photo/stream` (SSE `step` events); the app
  copies every output into project storage so a project never depends on the vision cache.
- **API** (`src/app/api`): `projects` (create/list), `projects/[id]` (GET/PATCH autosave/DELETE), `duplicate`,
  `prefill` (PDF via unpdf or text → Ollama JSON, heuristic fallback), `photo` (upload) + `photo/process` (SSE)
  + `photo/touchup` (mask → new cutout/relit), `copy`, `variants` (SSE), `versions`, `assets` (proof logos),
  `brand` (logo/URL → palette, SSRF-guarded), `score` (→ engine). Errors are always `{error:{code,message}}` with a
  user-facing message; the UI shows it with "Try again". `src/server/queue.ts` serialises heavy jobs.
- **Live preview < 100 ms**: the Studio renders the React templates in the browser (scaled), never screenshots.
  Playwright is only for scoring (debounced 1.2 s, cached by spec hash) and export.
- **Artboards** (`packages/templates/src/artboards.tsx`, same theme + light): profile photo 800², Featured cards
  1200×627 (call / service / testimonial), posts 1080×1350 (quote / tip). Accent markup in free text: `*word*`.

## Studio guardrails — users personalise everything, never break the design
`src/lib/studio/guardrails.ts` runs on EVERY edit and returns the closest good version + a short note (a toast
"Adjusted to keep your design clean", never an error):
- Text limits per field (eyebrow 60, headline ≤ 10 words / 90 chars, subline 140, chip 28 × 4, CTA 24, card/post
  fields); headline = one word per part with EXACTLY one accent (missing → most meaningful word picked).
- Only user layouts (`text-right-photo-left`, `photo-right`, `text-center`), knobs clamped (`headlineScale` 0.7–1.3, `spacing` 0.75–1.3, `scrim`,
  `photoAdjust` dx −90…90 / dy −40…60 / zoom 0.85–1.2, profile zoom 0.8–1.5, x/y ±20 %).
- Light knobs are POSITIONS inside the preset's ranges (`spec.light`, `adjustLighting`): a streak angle that would
  cross the text column walks back until valid ("angle limited…").
- Colours only through the theme generator: any custom colour is deepened / lifted to ≥ 4.5:1 and the UI says
  "Adjusted for readability" with the new ratio. Fonts: 3 named voices per style in Simple mode; Advanced mode
  picks any free font in `FONTS` (headline sans + accent serif), headline size, spacing, max chips, decor intensity.
- The template enforces the rest: auto-fit headline (line-count test with 0.3 × size slack for the taller italic
  accent line), locked hierarchy, bottom row chips → proof → CTA left to right: trailing chips hide first, then the
  row's avatars, then its stats, then the last chip (never squeezed), text column fixed outside every hidden zone. Photo drag/zoom snaps to the ideal head position.
- Quality panel = live DOM checks (`src/lib/studio/checks.ts`: safe zones measured like the renderer, palette
  contrast, headline size, text length, accent, photo resolution) + the engine's scorecard; each issue has a
  one-click "Fix it" (art-director fixes, else a local heuristic). Delivery stays possible but warns below 80.

## App design system (apps/web)
Dark-first studio UI (Linear/Raycast feel): tokens in `src/app/globals.css` (`--bg` Night `#0b0d12` / Paper `#f6f6f3`,
`--fg` Ink `#0e1116` on light, `--line` 8 % white, light theme via `data-theme`), Geist UI + ONE Instrument Serif italic
accent word per title (`.accent-serif`), one UI accent Lume Blue `#2a5bff` (primary action, focus, active state only;
text uses `--accent-ink`: `#7b9bff` dark / `#2150e6` light, ≥ 4.5:1 on every surface), 8 px grid, radii 8–16, 1 px
borders not shadows, motion 150–250 ms ease-out (`MotionConfig reducedMotion="user"`). Every screen has designed
loading (skeletons shaped like the content, pulsing dots: no raw spinners), empty and error (+ retry) states.
Components live in `src/components/ui` (owned shadcn-style code on `radix-ui`); `/design` shows them all. All UI
strings in `messages/en.json` + `fr.json` (same keys). Review loop: `studio-shots.mts`, look, fix, twice.

## Brand — BrandLume logo (exact artwork: NEVER redraw, restyle or "improve" it)
- **Mark "Rise"** (viewBox 0 0 64 64; tight 6 10 52 42): `<circle cx="45.5" cy="20" r="10"/>` +
  `<rect x="6" y="38" width="52" height="14" rx="4"/>`. Light: circle #2A5BFF, bar #0E1116 · dark: circle #4C7BFF,
  bar #FFFFFF · mono-dark: both #0E1116 · mono-white: both #FFFFFF. App icon: Lume Blue tile rx 15, white mark at
  translate(10 10) scale(0.6875); dark icon: Ink tile, #4C7BFF circle, white bar.
- **Wordmark** "BrandLume": Geist SemiBold 600, letter-spacing −0.045em, "Brand" Ink (white on dark), "Lume" Lume Blue
  (#4C7BFF on dark). In every exported file the text is outlined to paths (no `<text>`).
- **Lockup**: tight mark height = 0.86 × font size, gap = 0.23 × font size, vertically centred on the wordmark's ink.
  **Clear space** on every side = the circle's diameter. Never stretched (always the artwork's ratio), never recoloured
  outside the four variants, never effects.
- **Single source**: `apps/web/scripts/brand/build.mjs` (`pnpm --filter web brand:build`, Geist TTFs + OFL in
  `scripts/brand/fonts/`) writes `public/brand/*.svg` (SVGO, viewBox kept, no width/height), favicon.svg/.ico,
  apple-touch-icon, icon-192/512, maskable-512, site.webmanifest, og.png, the React geometry
  (`src/components/brand/logo-geometry.ts`) and the PDF guide's lockup (`packages/art-director/src/brand-logo.ts`).
- In the app always `<Logo variant theme height />` (`src/components/brand/logo.tsx`, inline SVG, `theme="auto"` follows
  light/dark through `--logo-*` tokens, `href` makes it a link). `/design` → Brand shows every file, the rule and do/don't.

## Public app security (apps/web — never weaken; `e2e/security.spec.ts` must stay green)
- Every new API route: ownership via `withProject`/`ownedProject` (someone else's project = 404), a body
  cap (`tooLarge`) before reading uploads, and a budget from `server/security.ts` (`limit(req, kind)`) for
  anything that uploads, renders, processes or fetches. Client IP = `clientIp()` only (proxy-written hop).
- The middleware refuses cross-site API changes (Origin check); don't exclude routes from it.
- Never trust a URL or storage key from the browser: photo/file references must pass `photoIsOwn` /
  `projectKeyOf` (this project's own files or a built-in sample). Server reads only `projects/<id>/…` keys.
- Outbound fetches of user URLs go through `server/brand.ts` `guardedFetch` (public IPs checked at connect
  time, ports 80/443/8080/8443, size + time caps). Error messages shown to users are our own wording only.
- The engine listens on 127.0.0.1; its Chromium uses a dead proxy except for the app's own hosts
  (`renderProxy`), and it writes only inside `STORAGE_DIR`. Don't add `--no-sandbox`-style shortcuts or
  open it to other hosts.
- Test hooks (`STUDIO_TEST_HOOKS`) work only outside production builds (`TEST_HOOKS`). Headers live in
  `next.config.ts`; `/api/files` keeps its own sandbox CSP.

## Product constraints
- Never scrape LinkedIn. Intake = user form or the user's own LinkedIn profile PDF export.
- Users download and upload images to LinkedIn themselves (no API for member banners).

## Roadmap
1. ✅ Midnight Glow template + renderer + monorepo. Next: Ember Noir, Gold Prestige.
2. Intake form → PNG export.
3. ✅ Photo pipeline in services/vision (BiRefNet + matting refinement, MediaPipe alignment; no retouching — see Photo fidelity).
4. ✅ Claude API copywriter (structured output: 3 headlines, one accent word, ≤8 words, no clichés) + style recommendation, in EN/FR/AR.
   ✅ FR/EN/AR: UI (next-intl), RTL mirrored templates, Arabic typography, art-director typography check.
5. ✅ Studio: quick start, live editor (4 artboards, inline editing, guardrails, live + rendered checks, versions,
   compare), presets Ember Noir + Gold Prestige (generator-derived). Next: delivery (full-res QA, kit export, ZIP,
   brand sheet, upload guide), Company mode merge.
