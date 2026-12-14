# Banner Studio — LinkedIn banner & profile-kit generator

Design quality comes from hand-built templates + theme tokens. AI only fills personal content
(words, photo, colours). Never use AI image generation for the banner itself.

## Monorepo (pnpm workspaces)

```
apps/web             Next.js 15 app (UI, editor later). Hosts the canvas route /render/[style].
packages/templates   @banner/templates — zod BannerSpec, theme tokens, React banner templates, test specs.
packages/renderer    @banner/renderer — Playwright service: spec JSON → PNG at 2× (3168×792), sha256 cache.
packages/theme-generator  @banner/theme-generator — brand colours (logo / website) → spec.palette tokens per style.
packages/kit         @banner/kit — KitSpec → the whole profile kit at 2×, art-director scored, ZIP + one-page PDF.
services/vision      Python FastAPI photo pipeline: POST /process-photo (see services/vision/README.md).
references/Banners/  Designer reference artwork (gitignored; inspiration only, never ship/copy).
out/                 render:test output (gitignored).   .cache/renders/  content-addressed PNG cache (gitignored).
```

Templates are consumed as TypeScript source (`transpilePackages` in `apps/web/next.config.ts`); no build step.

## Commands

| Command | What it does |
|---|---|
| `pnpm install` | Install everything (Node ≥ 20, pnpm 10). First time: `pnpm exec playwright install chromium`. |
| `pnpm dev` | Next.js on http://localhost:3000 (gallery at `/`, canvas at `/render/<style>?sample=default`, profile mockups at `/preview?sample=default&mode=desktop\|mobile&zones=1`). |
| `pnpm render:test` | Render every test spec × every style + the broken fixtures to `out/` (with `<name>.review.json`); exits 1 unless good specs pass the safe-zone check and broken ones fail. `-- --debug` draws the hidden zones. Starts the web app if it isn't running. |
| `pnpm render <spec.json> [-o file.png]` | Render one spec file. |
| `pnpm renderer:serve` | HTTP render service on :4100 — `POST /render` (body = spec JSON) → PNG, headers `X-Spec-Hash`, `X-Cache: HIT\|MISS`, `X-Safe-Zone: pass\|fail`, `X-Art-Director-Score`; `POST /review` → JSON scorecard + measured boxes; `?debug=1`. |
| `pnpm compare <dirA> <dirB>` | Pixel-compare same-named PNGs (exit 1 on any difference). |
| `pnpm theme <logo.png\|https://site> [--style gold-prestige] [--json]` | Brand colours → `palette` tokens + AA report. |
| `pnpm themes:test` | Theme-generator checks (AA, hue kept, edge cases, logo + website extraction, SSRF guard). |
| `pnpm kit <kit.json> [--photo face.jpg] [-o dir]` | Build one kit → `out/kits/<name>/` (PNGs, signature HTML, review.json, overview.pdf, ZIP). Exit 1 if an item stays < 7. |
| `pnpm kit:samples` | Two invented sample kits + regenerate check → `out/kits/` and `out/kits/side-by-side.png`. Needs vision (`VISION_URL`, `PHOTO_DIR`). Look at them! |
| `pnpm themes:preview` | Sample brands × Midnight Glow / Gold Prestige → `out/themes/*.png` + `_overview.png` (page: `/themes`). Look at them! |
| `pnpm typecheck` / `pnpm lint` | All packages / web app. |
| `pnpm vision:dev` | Vision service on :8100 (setup: `cd services/vision && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cp .env.example .env`, add `REPLICATE_API_TOKEN`). `VISION_BACKEND=local` = free, lower-quality stand-ins. |
| `services/vision/.venv/bin/python -I services/vision/tests/run_photo_tests.py` | Process the test photos → before/after sheets in `out/photo-tests/` (look at them!). |

## The spec — one JSON per design (`packages/templates/src/spec.ts`)

Every design renders from a single `BannerSpec`, validated with zod. Import the schema and type
from `@banner/templates` (`BannerSpec` = parsed type with defaults, `BannerSpecInput` = authored type).

```jsonc
{
  "style": "midnight-glow",               // theme id (packages/templates/src/themes)
  "layout": "text-right-photo-left",      // default ("text-left" = QA fixture only, must fail the safe-zone check)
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
  "palette": { "bgDeep": "#…", "accent": "#…", … } // optional brand colours from @banner/theme-generator;
                                         // replaces the style's colours only (see Brand colours)
}
```

When the schema changes, update `test-specs.ts` (`testSpecs` = must pass, `brokenTestSpecs` = must be flagged) and this section.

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
- Fonts (Geist, Instrument Serif) are loaded by `apps/web/src/app/layout.tsx` via `next/font` and exposed as `--font-geist` / `--font-instrument-serif`. New fonts go there too.

## Adding a style
1. `packages/templates/src/themes/<id>.ts` implementing `Theme`; register in `themes/index.ts`.
2. If it needs a new layout, add a template component and route it in `Banner.tsx`.
3. `pnpm render:test`, look at `out/`, compare with `references/Banners/`, fix, repeat.

## Hard design rules (every template, every style)
1. **Two-font headline**: heavy, tightly tracked sans + exactly ONE word in an italic serif.
2. **One accent colour** only: accent word, chip dots, CTA. Nowhere else.
3. **Lighting, not flat colour**: deep base gradient + soft glow + diagonal light streak + vignette + 2–5% grain.
4. **Glass pills**: translucent white fill, thin light border, backdrop blur.
5. **Social proof**: avatar stack + "+N", OR white logos at ~60% opacity, OR a stats row.
6. **Photo** (when present): cutout, colour-graded to the style, with a rim light.
7. **Hierarchy**: eyebrow label → headline → one supporting line → chips/proof/CTA.
8. **LinkedIn crop**: canvas 1584×396; the profile photo covers the bottom-left and mobile crops both sides
   (see **Safe zones** below). Text lives on the right. Enforced by the renderer; check with `--debug` or `/preview`.

### Layout zones (learned from references/Banners)
- **Top-left** (x 214, y 46: inside the mobile crop, above the photo): logo row (`proof.type = "logos"`) or the role as a glass pill
  (when `proof.type = "avatars"`). Never empty space if there's something to put there.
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

## Workflow — always use the visual feedback loop
After any template/theme change: `pnpm render:test`, open the PNGs in `out/`, compare against
`references/Banners/`, list the differences, fix, repeat. Work on one style at a time.
A failing safe-zone verdict is a bug, never something to waive. Check `/preview` (desktop + mobile, zones on) too.
Refactors that must not change the look: save `out/` first, then `pnpm compare <saved> out` must report IDENTICAL.

## Brand colours (`packages/theme-generator`)
Any company gets its own colours while keeping the chosen style's lighting. Pipeline:
`paletteFromImage(logo)` / `paletteFromUrl(site)` (node entry `@banner/theme-generator/node`) → `analyzePalette` →
`generateTheme(preset, swatches)` → `tokens` go in `spec.palette`; `applyTokens()` maps them onto the theme in `Banner.tsx`.
- **Tokens** (`packages/templates/src/tokens.ts`): `bgDeep bgMid glow glow2 streak accent accentLight onAccent
  textPrimary textMuted textSubtle chipBg chipBorder`. Colour tokens are `#rrggbb` (templates append alpha), text/chip
  tokens hex or `rgba()` — nothing else is accepted into a style attribute. A new theme colour = a new token here.
- **Sources** (URL): `theme-color` / `msapplication-TileColor` / mask-icon (weight 3) → logo: inline `<svg>` or `<img>`
  with "logo", else apple-touch-icon/icon (weight 3, by pixel share) → CSS colours, `--brand/--primary/--accent…`
  custom properties ×8 (weight 2). Fetches block private/loopback/metadata IPs on every redirect hop, 8 s timeout, size caps.
- **Primary** = chromatic swatch (OKLCH C ≥ 0.045, not near-black/white, ≥ 1.5 % share) maximising
  `share^0.6 × chroma`: a small saturated mark beats a big pale tint. Quantisation is deterministic (cache keys!).
- **Structure, not colours, comes from the preset**: every structural token keeps the preset's OKLCH lightness,
  its chroma scaled by brand colourfulness (`C_brand / 0.13`, clamped 0.4–1, never above the preset), and its hue
  offset from the preset accent (±30°). Only the hue becomes the brand's. Bases keep the preset's *relative* chroma
  (share of what the hue can hold at that lightness). Light sources may get up to +0.18 L if the hue can't hold its
  chroma (dark yellow = olive → brighter gold instead). Accent leans 40 % toward the brand's own lightness.
- **Hue comfort**: saturated darks only look rich for blue/violet/cyan. Base chroma ×0.6 orange & green, ×0.55 yellow,
  ×0.85 red, ×0.8 magenta; light-source chroma ≤ 0.2 (≤ 0.16 green/yellow) outside blue/violet.
- **Contrast = WCAG AA, lightness only, hue never changes**: text (primary/muted/subtle) 4.5:1 against the worst-case
  backdrop (bgMid lit 40 % by glow) and against a chip; accent word 3:1 (large text); accentLight 4.5:1 ("+50");
  CTA label onAccent 4.5:1 on accent and accentLight (if the label can't get dark enough the pill gets lighter).
  `generateTheme().checks` reports every ratio; `notes` lists every rule that fired.
- **Edge cases**: no chromatic swatch (black/white/grey logo) → neutral variant of the preset (graphite + platinum
  accent for Midnight, warm black + champagne for Gold). Neon (C > 0.24, or L > 0.8 & C > 0.17) → chroma ×0.8 on top
  of the preset cap. Red/green primaries → accent needs 4.5:1 (lightness is all a colour-blind viewer gets), text
  tint ≤ 0.006 chroma (no "error red" body text), and red is never paired with green as a secondary.
- QA brands are invented (`samples.ts`), never real company logos. After changing the generator or a preset:
  `pnpm themes:test`, `pnpm themes:preview`, look at `out/themes/` — every banner must still look premium.

## Profile kit (`packages/kit`, templates in `packages/templates/src/kit`)
One `KitSpec` (`kit/spec.ts`: style, palette, seed, photo, person, banner copy, optional bookCall / website /
testimonial / guide / posts) → every item, rendered by the same tokens, fonts and lighting (`kit/light.tsx`,
the banner's light generalised with `scale` + per-composition positions) → one brand.

| Item | CSS size (file = 2×) | Needs |
|---|---|---|
| `banner` | 1584×396 | always (BannerSpec from `spec.banner`) |
| `profile-400` / `profile-800` | 400×400 / 800×800 | photo |
| `featured-book-call` · `-website` · `-testimonial` · `-guide` | 1200×627 | bookCall · website + person.website · testimonial · guide |
| `post-quote` / `post-announcement` | 1080×1350 | posts.quote / posts.announcement |
| `video-background` | 1920×1080 | always |
| `email-signature` | 600×180 PNG + `email-signature.html` | always |

Rules:
- **Never invent copy.** Items whose content is missing are skipped (`kitItemsFor`); testimonials only ever use the
  user's own quote + author. Sample profiles (`packages/kit/src/samples.ts`) are fictional and labelled so.
- **Seed** (`seeded(seed, salt)`) drives every variation (calendar month/days/slot). Same spec ⇒ same pixels ⇒ cache hit.
- **Photo** everywhere = the pipeline's relit cutout, placed by eye line (profile: eyes 44 %, head 28 % of the side,
  zoom ≤ 1.35× when the cutout ends early). The kit relights it with the brand palette (`bg_from/bg_to/glow/rim=streak`).
  The email signature uses the rendered profile-400, cropped round by the HTML.
- **Website card**: Playwright screenshot (1440×900, above the fold) of `person.website`; every request to a
  private/loopback/unresolvable host is aborted (tests: `allowPrivateHosts` + `hostMap` for `.example` fixtures).
- **Local files** (photos, screenshots) go to `.cache/kit-assets/<sha>` and are served to the page as
  `https://assets.kit.local/<sha>` by the renderer (request interception) — specs never hold machine paths.
- **Video background**: nothing readable inside `VIDEO_CLEAR_ZONE` (x 28–72 %, y > 18 %) — the person sits there.
- **Email signature HTML**: one 600 px table, inline styles, solid `bgcolor` under the gradient, no rgba/blur,
  web-safe font fallbacks. The PNG is the same HTML rendered.
- **Art director** (`packages/renderer/src/kit-review.ts`): every item scored 0–10 from measured `data-qa` boxes and
  real pixels — fit (no `data-overflow`), margins/off-canvas, overlapping text, min type size per family (featured
  13, post 19, video 20, email 12 px) + measured contrast ≥ 3:1 per text element, hierarchy ≥ 1.5×, one accent
  (`data-accent`; a mockup repeating it uses `data-accent-repeat`), plus banner safe zone / video person zone.
  A failed hard rule (fit, bounds, safe-zone, person-zone) caps the item at 6. **Below 7 → regenerate** with the
  next `attempt` (1 drop secondary copy · 2 smaller type + 1 line · 3 smaller still + 1 line, drop decoration).
  `pnpm kit:samples` asserts an overfull spec fails attempt 0 and is rescued.
- Every new kit text/pill must carry `qa(role, kind)`; every auto-fitting text `fit(max, min, lines, lh)` inside a
  `data-fit-box` container (without one only the line budget is checked).
- Export: `<item>@2x.png`, `email-signature.html` + `email-signature-photo.png`, `kit.json`, `review.json`,
  `overview.pdf` (one A4-landscape page: all items + scores + palette + fonts), `<name>-kit.zip` with all of them.

## Photo rules (services/vision + template placement)
- **Cutout canvas** 1024×1280 (4:5), transparent. Eyes **level**, eye line at **38 %** height,
  head top (incl. hair) at **12 %**, eye midpoint centred. Very tall hair is capped at
  0.45× face height above the forehead so the face never gets tiny.
- **Small faces** (< 400 px) → Real-ESRGAN, then CodeFormer at fidelity 0.7 (likeness over smoothness).
- **Edges**: BiRefNet matting + our own decontamination (no background-coloured halos), stray blobs
  removed. Wherever the subject would end in a hard line (photo frame, canvas sides/top) it fades.
  The canvas bottom never fades — bodies continue off the banner.
- **Relight never changes the face**: only IC-Light's low-frequency light is transferred onto the
  original pixels, then a rim light on the side facing the light.
- **Light per style** (`services/vision/app/styles.py`, keep in sync with theme colours):
  Midnight Glow = cool blue (#8fb0ff rim) from the right · Ember Noir = warm orange (#ffa25a) from
  the right · Gold Prestige = golden (#f3d08a) from the top.
- **Banner placement** (template): head top at y=40, eyes at y=150, eyes at x=606 → identical head
  size for everyone; text column moves to x=800 when a photo is present.
- **Profile photo** 800 & 400 px on the style gradient: eyes 44 %, head top 16 %, centred for
  LinkedIn's circle; tight crops zoom in up to 1.35× so the cut leaves the circle.
- Warnings returned to the user: `tight_crop`, `strong_tilt` (>15°), `low_resolution` (face < 200 px).
- Test photos are third-party (Pexels) and never committed; outputs in `.data/` are gitignored.

## Product constraints
- Never scrape LinkedIn. Intake = user form or the user's own LinkedIn profile PDF export.
- Users download and upload images to LinkedIn themselves (no API for member banners).

## Roadmap
1. ✅ Midnight Glow template + renderer + monorepo. ✅ Gold Prestige (shares the layout; light from the top). Next: Ember Noir.
   ✅ Brand theme generator (logo/URL → palette tokens for any style).
2. Intake form → PNG export.
3. ✅ Photo pipeline in services/vision (BiRefNet, MediaPipe, Real-ESRGAN/CodeFormer, IC-Light on Replicate).
4. Claude API copywriter (strict JSON: 3 headlines, one accent word, ≤8 words, no clichés) + style recommendation.
5. ✅ Full kit (profile photos, 4 Featured cards, 2 posts, signature, video background, ZIP + PDF, art director).
   Next: live editor, remaining presets, Company mode; kit lighting → shared seeded lighting engine once merged.
