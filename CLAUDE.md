# Banner Studio — LinkedIn banner & profile-kit generator

Design quality comes from hand-built templates + theme tokens. AI only fills personal content
(words, photo, colours). Never use AI image generation for the banner itself.

## Monorepo (pnpm workspaces)

```
apps/web             Next.js 15 app (UI, editor later). Hosts the canvas route /render/[style].
packages/templates   @banner/templates — zod BannerSpec, theme tokens, React banner templates, test specs.
packages/renderer    @banner/renderer — Playwright service: spec JSON → PNG at 2× (3168×792), sha256 cache.
packages/kits        @banner/kits — Company mode: brand lock, CSV intake, variant picker, BullMQ queue + render worker, tests.
supabase/            Supabase project: config.toml, migrations/ (schema + RLS), templates/ (magic-link email).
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
| `pnpm render:backgrounds` | Render 12 light seeds per preset (cycling default/long/short) → `out/backgrounds/<preset>--seed-<n>.png`, `<preset>--grid.png` (labelled contact sheet), `<preset>--seeds.json` (resolved values). `-- --count 36 --start 100` for a wider sample. Exit 1 if any seed fails a hard criterion. |
| `pnpm render <spec.json> [-o file.png]` | Render one spec file. |
| `pnpm renderer:serve` | HTTP render service on :4100 — `POST /render` (body = spec JSON) → PNG, headers `X-Spec-Hash`, `X-Cache: HIT\|MISS`, `X-Safe-Zone: pass\|fail`, `X-Art-Director-Score`; `POST /review` → JSON scorecard + measured boxes; `?debug=1`. |
| `pnpm compare <dirA> <dirB>` | Pixel-compare same-named PNGs (exit 1 on any difference). |
| `pnpm typecheck` / `pnpm lint` | All packages / web app. |
| `pnpm db:start` | Local Supabase (Docker) + applies `supabase/migrations`, then `pnpm kits:env` writes `.env.local` + `apps/web/.env.local`. `pnpm db:reset` re-applies migrations (wipes data). Mail: Mailpit on http://127.0.0.1:54324. |
| `pnpm redis:up` | Redis for BullMQ (`docker-compose.yml`, :6379). |
| `pnpm worker` | Kit render worker (BullMQ `kit-render`). Needs Supabase, Redis and the web app (started on demand). |
| `pnpm seed:demo` | Demo org "Northwind Demo" + brand lock + 20 fake employees with placeholder avatars; prints the owner login, writes `out/demo-employees.csv`. Admin UI: `/org`, employee UI: `/kit`. |
| `pnpm test:rls` | Tenant-isolation suite against the local stack (must stay green; see Company mode). |
| `pnpm test:e2e` | Full bulk generation: seed 20 employees → CSV → worker → progress → failure + retry → approval → magic link → employee picks, downloads, edits, re-render. Saves sample PNGs to `out/e2e-bulk/`. |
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
  "lightSeed": 1252453030,                // optional uint32; "Shuffle light" = new seed. Omitted → canonical lighting
  "brand": {                              // optional: Company mode brand lock
    "name": "Northwind", "logo": "<url>", // logo shown top-left (data-qa "brand-logo", measured only once it loads)
    "palette": { "base": "#0b6e4f", "accent": "#f2c14e" }, // → generateTheme (themes/generator.ts)
    "fonts": { "sans": "inter", "serif": "playfair" },     // geist|inter · instrument-serif|playfair
    "required": ["logo"]                  // checked by the art director ("required-elements")
  }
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
- Light criteria: after the real screenshot the renderer hides `[data-layer="content"]` and screenshots the bare
  lighting (`packages/renderer/src/light.ts`, stored as `layout.light`). `light-contrast`: WCAG contrast of the
  headline colour vs the **p95** background luminance behind each headline line ≥ **4.5**, accent word (accent colour)
  ≥ **3**. `light-photo-zone`: p90 luminance inside each profile-photo circle < **75 %** of the canvas peak (p99.5).
- `required-elements` (hard): every `spec.brand.required` element was rendered (logo → a measured `brand-logo` box).
  `headline-scale` (soft, `soft: true`, never fails): 78 px headline = 100, 34 px floor = 0, used to rank variants.
- Theme generator (`themes/generator.ts`): brand palette → full `Theme`. Lit colours are capped by LUMINANCE at
  Midnight Glow's levels (glow ≤ 0.14, glow2 ≤ 0.045, baseTo ≤ 0.016) and the accent is lifted to ≥ 4.5:1 on the base,
  so any brand colour passes `light-contrast`. `resolveTheme(spec)` = preset recoloured by `spec.brand`.
- Fonts (Geist, Instrument Serif + brand pairs Inter, Playfair Display) are loaded by `apps/web/src/app/layout.tsx` via `next/font` and exposed as `--font-geist` / `--font-instrument-serif` / `--font-inter` / `--font-playfair`. New fonts go there too (and into `FONT_STACKS`).

## Adding a style
1. `packages/templates/src/themes/<id>.ts` implementing `Theme` (incl. `lighting` ranges + `defaults`); register in `themes/index.ts`.
2. If it needs a new layout, add a template component and route it in `Banner.tsx`.
3. `pnpm render:test`, look at `out/`, compare with `references/Banners/`, fix, repeat.

## Hard design rules (every template, every style)
1. **Two-font headline**: heavy, tightly tracked sans + exactly ONE word in an italic serif.
2. **One accent colour** only: accent word, chip dots, CTA. Nowhere else.
3. **Lighting, not flat colour**: deep base gradient + soft glow + diagonal light streak + vignette + 2–5% grain.
   Seeded per user from the preset's ranges (see **Seeded lighting**); light never behind the headline or in a photo zone.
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

## Workflow — always use the visual feedback loop
After any template/theme change: `pnpm render:test`, open the PNGs in `out/`, compare against
`references/Banners/`, list the differences, fix, repeat. Work on one style at a time.
A failing safe-zone or light verdict is a bug, never something to waive. After lighting changes also run
`pnpm render:backgrounds` and look at the grid: all 12 must look premium and clearly the same style. Check `/preview` (desktop + mobile, zones on) too.
Refactors that must not change the look: save `out/` first, then `pnpm compare <saved> out` must report IDENTICAL.

## Photo rules (services/vision + template placement)
- **Cutout canvas** 1024×1280 (4:5), transparent. Eyes **level**, eye line at **38 %** height,
  head top (incl. hair) at **12 %**, eye midpoint centred. Very tall hair is capped at
  0.45× face height above the forehead so the face never gets tiny.
- **100 % local, free** (no paid APIs): rembg BiRefNet-portrait, Real-ESRGAN ncnn, GFPGAN ONNX, relight in code.
  Never use CodeFormer (non-commercial licence).
- **Small faces** (< 400 px) → Real-ESRGAN x4plus, then GFPGAN 1.4 blended at 70 % (likeness over smoothness).
- **Edges**: BiRefNet-portrait + our own decontamination (no background-coloured halos), stray blobs
  removed. Wherever the subject would end in a hard line (photo frame, canvas sides/top) it fades.
  The canvas bottom never fades — bodies continue off the banner.
- **Relight never changes the face**: colour/brightness only (neutralize → grade → key light → wash
  → shade → rim). Intensities per style live in `packages/templates/src/themes/photo-light.json`,
  the single source shared by the TS themes and services/vision.
- **Light per style** (`packages/templates/src/themes/photo-light.json`):
  Midnight Glow = cool blue (#8fb0ff rim) from the right · Ember Noir = warm orange (#ffa25a) from
  the right · Gold Prestige = golden (#f3d08a) from the top. Tune `grade`/`key`/`wash`/`rimStrength`
  per preset in photo-light.json.
- **Banner placement** (template): head top at y=40, eyes at y=150, eyes at x=606 → identical head
  size for everyone; text column moves to x=800 when a photo is present.
- **Profile photo** 800 & 400 px on the style gradient: eyes 44 %, head top 16 %, centred for
  LinkedIn's circle; tight crops zoom in up to 1.35× so the cut leaves the circle.
- Warnings returned to the user: `tight_crop`, `strong_tilt` (>15°), `low_resolution` (face < 200 px).
- Test photos are third-party (Pexels) and never committed; outputs in `.data/` are gitignored.

## Company mode — data model & security (`supabase/migrations`, `packages/kits`)

A company sets its brand once (brand lock); every employee gets an on-brand kit.

| Table | Rows | Who reads | Who writes |
|---|---|---|---|
| `organisations` | one per company; `require_approval` | members | owner/admin update; owner delete; create via RPC `create_organisation(name)` (caller → owner, brand lock created) |
| `memberships` | (org, user, role `owner\|admin\|employee`) | own row; admins all of the org | owner: any role · admin: employees only · never your own row · last owner can't leave |
| `brand_locks` | 1:1 org: logo_path, palette (theme-generator input), fonts, allowed_presets, taglines (headline parts, exactly 1 accent), claims, chips, cta, required_elements, `unlocked` | members | admins |
| `employees` | CSV rows; `user_id` linked automatically when a CONFIRMED auth user has the email | admins; the employee (own row) | admins; the employee may change only `photo_path`, and only if `photo` is unlocked |
| `bulk_jobs` | one per CSV upload | admins | admins (`created_by = auth.uid()`) |
| `kits` | one per employee: status `queued→rendering→pending_approval\|released\|failed\|rejected`, `variants` (3 best, worker output), `selected_variant`, `overrides` (employee choices) | admins; the employee once `released_at` is set | worker (service role): everything · admin: queue / release / reject · employee: `selected_variant`, unlocked `overrides`, re-render request |
| view `bulk_job_progress` | counts per job from `kits` (no counters to race) | `security_invoker` → same as kits/jobs | — |

Storage (private buckets, first path segment = org id): `brand-assets/<org>/…` (members read, admins write),
`photos/<org>/<employee>/…` (admins + that employee; employee folder must belong to the org),
`kits/<org>/<employee>/<kit>/…` (admins; the employee only while the kit is `released`; written by the worker only).

**Security rules (never break these):**
1. RLS is enabled on EVERY table; policies are `to authenticated` only; views are `security_invoker`. A new table
   ships with RLS + policies in the same migration, and `pnpm test:rls` must cover it (the catalog tests fail otherwise).
2. Every tenant row carries `org_id`; references between tenant tables use COMPOSITE foreign keys `(id, org_id)` so
   a row can't point at another org's row even with a guessed UUID. `org_id` is immutable (trigger).
3. Role checks live in `SECURITY DEFINER` helpers in the unexposed `private` schema (`is_member`, `is_admin`,
   `has_role`, `is_my_employee`, storage helpers), all `set search_path = ''`, not executable by anon.
4. What policies can't express is enforced by guard triggers, not app code: `kits_guard` (transitions, worker-owned
   columns, unlocked overrides with approved values), `employees_guard`, `memberships_keep_owner`, `freeze_org_id`.
5. App code (server actions, `@banner/kits` bulk functions) always uses the CALLER's Supabase session, never the
   service key. Only the render worker and test/seed scaffolding use the service role.
6. Account linking happens only on a confirmed email (magic link), never on sign-up alone.
7. Worker asset fetching: CSV photo URLs go through the SSRF guard (`packages/kits/src/assets.ts`: http(s), public
   IPs only, image type, 15 MB, no redirects). Assets reach the renderer via an in-memory content-addressed server,
   so identical inputs keep hitting the render cache.

**Flow:** admin uploads CSV → `startBulkJob` (employees upsert by email, one kit each, BullMQ job each; 3 automatic
attempts with backoff, then `failed`; "Retry failed" re-queues) → worker renders ≤ 6 candidates (allowed presets ×
approved taglines × claims × CTA on/off, employee overrides pinned), keeps the 3 best passing the art director
(distinct taglines preferred) → `pending_approval` (or `released` if approval is off) → admin approves in the review
grid → "Email magic links" (`supabase/templates/magic_link.html` → `/auth/confirm?token_hash…&next=/kit`) → employee
uploads/confirms photo, picks a variant, edits unlocked fields (re-render → re-approval), downloads.

## Art director (`packages/art-director`) — users never see a weak design
100 % local and free: Ollama `qwen2.5:7b` writes copy; optional `qwen2.5vl:7b` (fallback
`gemma3:4b`) judges "premium feel". No paid API. Providers sit behind interfaces
(`Copywriter`, `PremiumJudge`) so a paid model can plug in later. Run:
`pnpm --filter @banner/art-director test:profiles` → `out/art-director/` (contact-sheet.html/png,
results.json, scores.jsonl = every score + fix, for rubric tuning).

Loop: profile → copy (3 headline options) → 6 variants (2 layouts × 3 headlines) → render →
score → fixes → re-render → re-score ONCE → top 3 by score (best round per variant).

**Copy rules** (`copy/rules.ts`, enforced in code, failures fed back to the model; max 4 attempts,
then the rule-based copywriter): headline 3–8 words; exactly one accent word, present once,
not a filler, not an acronym/number ("ARR", "AEs", "4x"); 3 different accents; no clichés
(passionate, results-driven, synergy, data-driven…); never a number that isn't in the profile
(CTA exempt: "Book 30 min" is an offer); headline doesn't repeat the role label; every field in
the profile's language. Retries run cooler (0.35) than the first draft (0.8).

**Rubric** (0–100 each, shown /10). Hard = failing caps the total at 4.0.
| Criterion | Owner | Weight | Measures | Fix |
|---|---|---|---|---|
| safe-zone (hard) | renderer | 3 | text/logo/pill in a hidden zone | drop chip/CTA, layout |
| light-contrast (hard) | renderer | 3 | WCAG vs real background p95 (headline ≥ 4.5, accent ≥ 3) | `scrim` +0.35 |
| required-elements (hard) | renderer | 1 | brand logo rendered | — |
| light-photo-zone | renderer | 1 | light under the profile photo (theme-level) | — |
| headline-scale | renderer | 1.5 | fitted size 34 → 78 px | drop subline only if height-limited |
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

## Product constraints
- Never scrape LinkedIn. Intake = user form or the user's own LinkedIn profile PDF export.
- Users download and upload images to LinkedIn themselves (no API for member banners).

## Roadmap
1. ✅ Midnight Glow template + renderer + monorepo. Next: Ember Noir, Gold Prestige.
2. Intake form → PNG export.
3. ✅ Photo pipeline in services/vision (BiRefNet, MediaPipe, Real-ESRGAN/CodeFormer, IC-Light on Replicate).
4. Claude API copywriter (strict JSON: 3 headlines, one accent word, ≤8 words, no clichés) + style recommendation.
5. Full kit (profile photo, Featured images, testimonial card, ZIP), live editor, remaining presets.
6. ✅ Company mode: Supabase orgs/roles + RLS, brand lock + theme generator, CSV bulk generation (BullMQ), approval, magic links.
   Next: route employee photo uploads through services/vision (cutout + relight) before rendering; kits are banner-only for now.
