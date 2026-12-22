# Demo-ready build — progress log

Read this first after a restart / compaction. Work happens in the worktree
`.claude/worktrees/style-packs` (branch `style-packs`). Main checkout has another session's
uncommitted Company-mode files: never touch it until the final merge.

## Owner decisions (2026-12-16)
1. Backup first ✅ — `wip/backup-dec16` (Company mode + main checkout, 62fd284) and
   `wip/backup-dec16-style-packs` (265ab43). Two branches because the snapshots have different
   bases (main vs app-v1); both made from a temporary index, no working tree touched.
2. Merge style packs, keep the 4 finished styles, build the other 8 with the same structure.
3. Merge the `kit` branch for export (don't rebuild).
4. Landing rewritten for a hosted SaaS (accounts, "free to start"); showcase = real styles,
   one style per banner, sample profiles + placeholder photos.
5. Company mode stays on its own branch (`wip/backup-dec16`), out of this version.
- Work autonomously; reviewer subagent per phase (≥ 8/10 per screen, ≤ 3 rounds);
  e2e + dead-button audit + style matrix must pass before moving on; commit per phase.

## Isolated test stack (never the owner's :3000)
- web :3100 (`STORAGE_DIR=storage-test NEXT_DIST_DIR=.next-test STUDIO_TEST_HOOKS=1`, from apps/web)
- engine :4200 `WEB_URL=http://localhost:3100 pnpm --filter @banner/art-director serve`
- vision :8100 from this worktree's services/vision with the MAIN checkout's venv + .env;
  `services/vision/.assets` is a symlink to the main checkout's models (else it re-downloads 1.3 GB).
- test photos copied into services/vision/test_photos (gitignored).

## Audit (Step 0) — baseline = app-v1 + style-packs WIP
Works: monorepo, renderer + art director + safe zones + light checks, seeded lighting, theme
generator, photo pipeline (local), i18n EN/FR/AR, landing, /design, quick start (form/paste/PDF,
photo SSE, live gallery, top 3), Studio editor (4 artboards, inline edits, guardrails, checks,
versions), dead-button audit + e2e specs, style-pack structure with 4 styles.
Missing / broken: 8 styles; delivery page is a "next step" stub; kit branch (export, ZIP, PDF)
unmerged; landing copy says "runs on your machine / no account", showcase = Midnight Glow
recolours without photos; no accounts; no demo mode; no simple/advanced mode, undo, tour,
filters by mood, "Surprise me"; no Dockerfile / deploy docs.

## Phases
1. Landing (SaaS rewrite, real-style showcase with photos) + design system + accounts.
2. The 12 style packs (8 new + polish), review grid per style vs reference.
3. Gallery + Studio customisation UX (simple/advanced, undo, tips, tour, filters, preview).
4. Delivery (kit merge, 3× export, ZIP, guide) + demo mode + polish + Docker/README.

Reference → style map (references/Banners in the MAIN checkout, gitignored):
Midnight Glow #1/#5 · Ember Noir #4 · Deeptech Magenta #6 · Crimson Grid #7 · Gold Prestige #11/#13 ·
Emerald Capital #12 · Violet Pulse #9 · Arctic Teal #16 · Teal & Copper #8 · Periwinkle Glass #10 ·
Clean Light #18 · Editorial Blush #2 (file order = `ls references/Banners`).

## Status
- [ ] Phase 1  - [ ] Phase 2  - [ ] Phase 3  - [ ] Phase 4

## Decisions log
- Phase order: the 12 styles are built FIRST (landing showcase, gallery and Studio all need them);
  then landing + design system + accounts, then Studio UX, then delivery. Same 4 phases otherwise.
- Placeholder photos (landing showcase): faceless sculpted "clay" busts drawn in SVG (several hair /
  clothing variants), NOT stock photos — a real person's face next to an invented name and job title
  would be misleading (and test photos are third-party, never committed). Real, model-released photos
  can replace them later: same file names in apps/web/public/samples/people/, then `pnpm samples`.
- Review grids use a real local cutout (gitignored test asset), only for internal review.
- Baseline tests (before any change): 12 failures, mostly dev-server compile timeouts while templates
  were being edited mid-run + "My designs" click with no visible effect. Re-run on a quiet server per phase.
- Accounts: email + password (scrypt, SQLite, httpOnly session cookie), no third-party keys needed.
  Anyone can start without an account ("free to start"); projects belong to an anonymous visitor
  cookie until sign-up/sign-in claims them. Export is NOT gated behind an account (a soft "save your
  work" prompt only): a demo must never stall on a sign-up wall. Someone else's project answers 404.
- Phase 1 review round 1 (independent reviewer, out/demo/phase-1/review-round-1.md): avg 6.3, no style ≥ 8.
  Fixes applied (round 2 pending):
  · Readable at LinkedIn scale: chips/CTA 21 px, labels 17 px caps, stats 24/17, subline 21, avatars 38 px
    light discs; fewer chips rather than smaller ones (max 3, 2 when proof + CTA share the row).
  · Quote line off by default (decor toggle stays), headline grows; bottom row = chips | proof · stats · CTA.
  · Classic + photo: the head fills the top-left zone → no role pill there; role leads the column and the
    avatar proof joins the bottom row; at most 2 logos (≤ 270 px) beside the head.
  · Signatures (Theme tokens): Crimson = chips in ONE glass bar; Gold = solid gold label tag + olive-gold
    base; Emerald = drawn underline under the accent; Periwinkle = glass highlight pill on the accent;
    Editorial = serif-led headline (Playfair roman + italic) — a deliberate exception to hard rule 1 for
    this one style, as in its reference; Deeptech = condensed caps headline with a readable Sora body;
    Violet = violet light rising from the bottom-right + stronger grid.
  · Decors rebuilt: Ember flame ribbons (no hairlines), Gold large soft bokeh, Crimson faint perspective
    grid (no laser lines), Arctic diagonal sheen (was a synthwave floor: decor id "sheen"), Teal & Copper
    filled copper/teal colour blocks (was empty frames: "color-blocks"), Periwinkle = the user's own
    screenshots as glass tiles, else glass orbs (never skeleton UI), Clean Light card shows only the
    user's own words/stat, Editorial without orphan dots; Deeptech planet + Emerald curve + Ember floor
    ribbon moved out of the mobile photo circle.
  · ~20 off-identity palettes replaced by in-family ones; Periwinkle variants derived by HSL shift of its
    own colours (shiftedPalette) so they stay bright mid-tones.
  · Brand generator: yellow/olive/lime brand bases keep the style's own background (no "swamp"), brand
    hue goes to the accent.
  · Headline parts: no space inserted before closing punctuation ("data ." bug); italic accent paint box
    widened (Newsreader "f" was clipped); last-resort headline floor 30 px for very long copy.
  · Review grids now process the test photo through services/vision PER STYLE (`styles:grid -- --vision
    <photo>`), exactly like the product: style grade + rim light; Editorial photo grade high-key.
- Round-1 follow-ups (Dec 16 evening):
  · Bottom row fitting keeps ≥ 1 chip: drop trailing chips, then the row's avatar proof, then its stats,
    and only then the last chip (fixed Classic + photo "CTA in the mobile crop" on every Midnight/Ember tile).
  · Bottom row reads left → right (chips · stats · CTA), no flex spacer: a dropped chip never leaves a hole.
  · Periwinkle: no-photo orbs float above the profile-photo circles (light-photo-zone in Centred);
    floor glow softened; Ocean glass deepened (h −26, l −20) to pass headline contrast.
  · Grid/matrix runs use a PRODUCTION snapshot (`NEXT_DIST_DIR=.next-grid next build && next start -p 3200`)
    so editing code during a run can't recompile the server mid-render (the cause of every timeout so far).
  · `next build` was broken (useSearchParams without Suspense in the locale toggle → prerender error):
    fixed; a production build is now part of every phase check (it is what gets deployed).
- Phase 3 (UX) decisions:
  · Style discovery logic lives in one module (apps/web/src/lib/studio/styles.ts): intake industry →
    pack industries ranking, "Recommended" = top-ranked pack, mood filter, "Surprise me" = random other
    style + palette + voice + light seed. Used by both the quick start and the Studio Style panel.
  · Quick start style step: all 12 packs with the user's words + photo, mood chips, Surprise me,
    colourway row for the selected style, Recommended badge. `?style=` (landing "Use this style") wins
    over the recommendation.
  · Demo mode ("Try with a sample profile"): the server action fills the new project with a fictional
    profile (EN: Alex Laurent, analytics; FR: Camille Roy, communication) + the matching clay-bust cutout
    as a ready "processed" photo (sample: true) → opens directly on the 12-style gallery with a demo bar
    ("Use my details" / "Use my photo"). Touch-up is disabled for the sample; uploading replaces it.
  · Studio Style panel = Simple / Advanced (remembered per browser). Simple: 12 style thumbnails with mood
    filter + Recommended, 3 layouts (Classic / Spotlight / Centred), 3 named font voices, detail toggles
    (logos, avatars, stats, chips, quote, CTA, the style's signature decor) — toggles for content the user
    hasn't entered are disabled with "Add it in Content". Advanced adds: headline + accent font pickers
    (every free font in FONTS), headline size, spacing (new spec knob `spacing` 0.75–1.3 scaling the column
    gaps), max chips, decor intensity. Colours (curated swatches, brand, auto-corrected picker) and Light
    (Shuffle light, glow/angle) panels were already there.
  · Art director variants: with a photo = Classic + Spotlight × 3 headlines (Centred hides the person);
    without = Classic + Centred.
  · Studio tour: 5 steps (canvas, style panel, tips, preview, deliver), spotlight + card, skippable (×,
    Skip, Esc), keyboard arrows, replay from the "?" button; auto-starts once per browser, never under
    automation (navigator.webdriver) so tests aren't blocked.
  · Copy for a hosted SaaS: removed every "on this computer / on your machine" string.
  · Sign-in `next` hardened: same-site paths only, no `/\` or control characters.

## Phase 4 — export (in progress, 2026-12-16)
Done:
- Renderer `capture()` (3× element screenshot, cached) + `pdf()`.
- Engine `POST /export` (`packages/art-director/src/export.ts`, `guide.ts`). It runs the art-director review, captures banner/profile/featured/posts at 3× and downscales them with sharp (lanczos3). It then builds an EN/FR upload-guide PDF and a ZIP (fflate) in a named folder, with clear file names (01-linkedin-banner-1584x396.png …).
- Web `GET/POST /api/projects/[id]/export` (SSE). It reuses the kit when the design is unchanged (hash of the input, `exports/latest.json`). Files support `?download=1`.
- Real Delivery page (`components/studio/delivery.tsx`): a building state with steps and progress, a QA card, per-file downloads, ZIP, guide, upload steps, "save your kit" for visitors, and error + retry. EN/FR messages.
- docker-compose: the engine shares the `studio-data:/data` volume.
- Verified on :3100: the demo project exports in 52 s with 8 files at exact sizes, a 6.6 MB ZIP, the guide PDF and a QA score of 96.
- Samples 15/15 and the full grid of 12 styles pass on the :3200 snapshot.

Done since (2026-12-17):
- Upload guide is 2 clean A4 pages (page margins via @page, portrait thumbs side by side, no orphan footer).
- "Rebuild now" really rebuilds (`POST {force: true}` skips the cached kit).
- Delivery page polish: QA card layout, compact file cards, user-facing check names (EN/FR), brand check hidden
  without a brand lock. Shots: out/demo/phase-4/deliver-*.png.
- Bugs found by the tests and fixed:
  - Style radios in the quick start had the whole banner preview text as accessible name → short aria-label.
  - "Deliver" warning opened while the score was still computing and said "scores 99/100, below 80…" → only
    warns on a finished score < 80 or a failing live check, and then names the failing checks.
  - Canvas "Add a photo" did nothing when the Photo tab was already open → opens the upload dialog.
- Tests: style matrix 648/648 ✓ · samples 15/15 ✓ · grid 12/12 ✓ · `test:e2e:app` ✓ (now ends with Delivery:
  exact file sizes, ZIP "PK" + attachment name, guide "%PDF") · dead-button audit: all 17 scenarios ✓
  (landing ×2 51 controls each, quick start ×3, Studio ×8, deliver 17, preview 11, design 45).
- Audit fixes: test-only owner header (`x-test-all-owners`, STUDIO_TEST_HOOKS only) because seeding and the
  page use different cookie jars since visitor ownership; `aria-current="true"` = already active.
- Decision: one "quick start · about" hydration mismatch (useId shift) seen once after the dev server
  restarted itself at its memory threshold; 3/3 clean re-runs, not reproducible on a fresh load → dev-only.
  Long audits: restart the :3100 dev server first. Audits wipe storage-test (global setup): don't run
  screenshot jobs on the same storage at the same time.

Final review round 1 (independent reviewer, out/demo/review-final-round-1.md): average 6.6/10.
Fixes (commit b6e1710 + following):
- Banners: small text bigger (subline 23, label 19, chips/CTA 22, stats 26/19); long eyebrows tighten instead of
  wrapping; rim light drawn in the template too (drop-shadow in the style's rim colour, from photo-light.json);
  Plus Jakarta's loose "." / "," kerned in; Crimson horizon = soft gradient line; Clean Light dashboard card only
  when it fits and has a stat; Periwinkle spheres fully on canvas; Editorial marker at the end of the arc.
- Every showcase sample exists in EN and FR (`localizedSample`, `/samples/<id>.fr.webp`); the landing, auth pages
  and before/after use the page's language. Samples 30/30 ✓, grid 12/12 ✓, matrix 648/648 ✓.
- Quick-start results: best design full width, two alternatives below, the live banner shows while the PNG loads
  (never an empty card), labels "Quality 92/100 · Classic layout", button "Edit this design".
- Delivery: one banner card (HD = main download, standard size secondary), descriptive names ("Testimonial card",
  "Quote post"), profile photo + posts share one row.
- Site: nav collapses below 1024 px; hero badge wraps on mobile (FR overflowed); tablet auth pages show a banner;
  "Design system" removed from the public footer (/design still exists); About placeholders prefixed "e.g." / "ex.".
- Tour step 1 spotlights the headline itself. History button labelled from 1400 px.
- Decision: legal pages no longer show a "draft" callout. **Before a public launch the privacy policy and terms
  must be reviewed by a lawyer** (flagged in the final report). Contact address = `CONTACT_EMAIL` env (README,
  .env.example, compose); unset → no contact section (never a made-up address).
- Decision: a project's banner/kit copy stays in the profile's language whatever the UI language (a French UI on an
  English profile shows English banners, by design). Demo screenshots use the demo profile of the UI language.

Review round 2 (out/demo/review-final-round-2.md): average 7.1 (round 1: 6.6). Screens 7.2, styles 6.5.
Blockers it found, fixed after the round:
- Live canvas skipped the headline fit: the fit measured getBoundingClientRect() inside a CSS-scaled preview, so a
  long headline "fitted" at 78 px and overflowed. It now divides by the preview scale (renderer output unchanged).
- Mobile quick start overflowed (grid items sized to the banner preview): grids are minmax(0,1fr); the
  "Recommended" badge sits on the thumbnail so descriptions don't truncate.
- Profile photo: the style colour was a disc inside a dark square; it now fills the square (LinkedIn's circle).
- Export failed when STORAGE_DIR was relative (engine requires absolute outDir) → resolved at startup.
- Copy step could stall up to 16 min (4 × 240 s Ollama attempts under memory pressure): 45 s budget then rules,
  prompt with good/bad examples, valid model headlines kept and completed from rules.
- Capture script: the long-headline state runs on a duplicated project; polling pages no longer hang it.
- Design page and My designs copy without implementation details / "— free".
Decision (user asked to go quick): no third review round; fixes verified on re-captured key states.
Not done: vision Docker image build (Dockerfile untested); style composition signatures for Violet / Arctic /
Teal-copper / Editorial and stronger rim light (styles stay ≈ 6.5 in review).
Tests: test:e2e:app ✓ · dead-button audit ✓ (rule: aria-pressed="true" = already active) · matrix 648/648 ✓ ·
samples 30/30 ✓ · grid 12/12 ✓.

Next:
- Re-capture phase-2/3/4 screenshots; reviewer round 2 (target ≥ 8 everywhere, max 3 rounds).
- test:audit + test:e2e:app; delete packages/renderer/*-tmp.mts; build the vision Docker image.
- Merge to main; stop servers :3100/:3200/:4200; write the final report.

## Landing redesign — night hero (2026-12-18)
User asked for a landing "like this" (reference: dark SaaS hero, electric-blue light, big light headline, pill CTAs,
glowing product window fading into a logo strip). Built in our own brand and content:
- Landing is always "night" (`.landing-night` tokens in globals.css, scoped; the app keeps the user's theme). Header `night`
  variant: pill CTAs "Try a sample" (white) + "Start free" (ink), no theme switch on the landing.
- Hero: "New" pill badge, 92 px headline, white + glass-blue pill CTAs (both real: start / sample profile), and
  `HeroStudio` — the Studio in a glowing window cycling through 7 real style renders (pauses on hover/focus/click,
  static with reduced motion), with LinkedIn photo geometry and live-check chips. No invented quality score.
- The "logo strip" is the 12 real style names (no fake customer logos). Showcase marquee moved below; final CTA in the same light.
- Checks: dead-button audit landing EN + FR 57 controls, 0 dead; studio e2e passed; screenshots 1440/1280 FR/768/390.

## Real people in the samples (2026-12-18)
User asked for real, diverse people instead of the faceless mannequins, everywhere on the site. Source chosen by the
user: free Pexels photos (no model release; profiles stay labelled fictional). 15 portraits (French, Black, Asian,
Russian, North African, Latina, older executives), each cut out by services/vision (local, free), committed as
1024×1280 WebP cutouts only; SOURCES.md lists every Pexels photo. Names adjusted to the faces (Karim Benali,
Nour El Amrani, Kai Chen, Elena Volkova, Mina Lee, Nils Andersen); team samples no longer reuse another sample's face.
Placeholder SVGs + generator removed. All 30 sample banners (EN + FR) re-rendered with `pnpm samples`.

## Landing tweaks + light mode (2026-12-18)
- Before/after shows Camille Roy on her Deeptech Magenta banner; the matching profile photo takes the style's colours
  (`tone` prop) and the profile line comes from her title.
- The hero window opens on Deeptech Magenta.
- Light mode (user's choice: dark by default + the sun/moon switch, now in the landing header). All landing colours
  are tokens in `.landing-night` (globals.css) with a `[data-theme="light"]` set: "morning sky" hero, pills via
  `--pill-*` (landing/pills.ts: primary / glass / quiet). The product window and the final CTA are `data-theme="dark"`
  islands and stay dark in both themes. Light hero contrast measured on the render: lede 8.4:1, note 5.3:1.
- Checks: tsc + eslint clean; dead-button audit (all 17 pages) and studio-e2e pass. With 4 workers on a loaded machine
  the audit times out (server answers > 10–30 s); `--workers=2` or 1 is reliable.
- Hero title shows the LinkedIn logo in place of the word (owner's decision on 2026-12-19, after being told LinkedIn's
  brand rules forbid the logo in a headline; remove before a commercial launch if LinkedIn objects). Inline SVG traced
  from the official logo (`landing/linkedin-logo.tsx`), sized to the cap height and baseline; dark = white "Linked" +
  blue box, light = all LinkedIn blue (`--li-word`). Accessible name stays "LinkedIn"; the comma never wraps alone.

## BrandLume logo (2026-12-19)
- Exact "Rise" mark + Geist SemiBold wordmark, outlined with opentype.js; single generator
  `apps/web/scripts/brand/build.mjs` → public/brand/*.svg (4 lockups, 3 marks, 2 wordmarks, 2 app icons, SVGO),
  favicon.svg/.ico (16/32/48), apple-touch 180, icon-192/512, maskable-512, site.webmanifest, og.png (1200×630),
  React geometry + the PDF guide's lockup. `<Logo>` (inline SVG, theme auto/light/dark/mono) in header, mobile menu,
  footer, auth, studio bar, hero window, splash (`[locale]/loading.tsx`), empty state, upload guide (top + "Made with").
- Tokens: Lume Blue #2A5BFF (accent; #4C7BFF on dark), Ink #0E1116, Paper #F6F6F3, Night #0B0D12; old #3B6EF5 gone.
  WCAG re-checked: all text ≥ 4.5:1, white on Lume Blue 5.2:1, focus ring ≥ 3:1.
- /design → Brand: every file (download), clear-space diagram, colours, do/don't. README logo, CLAUDE.md logo rules.
- Review shots: out/brand (header, footer, hero, mobile menu, auth, studio, /design, favicon tab 1×/2×, OG card; light + dark).
- Email templates: none on this branch (Supabase mail lives in main's uncommitted Company-mode work).

## Photo fidelity — the person is never edited (2026-12-19)
- Bug: banners showed people washed out, purple-cast, haloed, smoothed. Causes: relight/grade (CodeRelighter), GFPGAN +
  Real-ESRGAN on small faces, CSS filters/opacity/blends on the photo, grain + overlays above it, edge fades, JPEG-ish
  steps. All removed. New HARD RULE in CLAUDE.md.
- Pipeline (PIPELINE_VERSION 7): BiRefNet → closed-form alpha matting on a thin trimap → ML foreground decontamination
  (edge pixels only) → Lanczos downscale + premultiplied warp, never upscaled (canvas shrinks) → lossless PNG.
  Small photos get a friendly low_resolution warning instead of AI upscaling.
- Templates: `<Person>` = filtered COPY behind (seat shadow + Studio light glow) + untouched cutout on top; grain moved
  behind the person. Studio: "Studio light" (glow behind, on by default) + "Match lighting" (off by default, ≤ 3 % global
  exposure/WB, live before/after). "Brighten" removed.
- Proof: `photo_fidelity_cutouts.py` (4 portraits: light skin, dark skin, curly hair, glasses; cutout vs original
  SSIM ≥ 0.999, ΔE ≤ 0.09) + `pnpm test:photo-fidelity` (12 styles × 2 layouts × 4 portraits = 96 renders vs the cutout:
  all pass, lowest SSIM 0.9978, max ΔE2000 0.01). Sheets in out/photo-fidelity.
- Showcase people rebuilt with the faithful pipeline (lossless WebP, PEOPLE_V 5); 30 landing samples re-rendered at
  WebP q92 (all pass the art director).
- Open question for the owner: hard straight edges where a photo ends (frame/canvas cut) — fades are now forbidden.

## Client logos fix (2026-12-20)
- Bug (reported): uploaded logos never showed. The Studio guardrails cut every logo entry to 24 chars, so an uploaded
  logo's URL became `http://localhost:3300/ap` → 404 → empty row in the panel, nothing in the banner. Image URLs now
  stay whole (`isLogoImage` shared by template, panel and guardrails); a broken image says so in the panel.
- Found while testing all 12 styles: long names ran into the eyebrow/headline (4 logos) or behind the head (Classic +
  photo); Editorial Blush's arc marker sat on the logo row. Now the row is fitted (trailing logos hidden, Studio message),
  the arc drops below a used top-left zone, logos are a little larger (24 px type / 32 px images, ~65 %).
- Proof: e2e/studio-logos.spec.ts (upload → visible, loaded, URL whole, survives reload, no 404; long names never reach
  the text column + message), 84-render logo matrix (12 styles × 7 cases) all pass and reviewed, render:test 228/228,
  landing samples re-rendered (30/30).



## Security hardening for public hosting (2026-12-22)
Audit of every route, the engine and the Docker setup before hosting. Fixed:
- **Cross-site requests**: middleware now guards `/api/*` (Origin check, 20 MB body cap).
- **Ownership holes**: `/api/brand` logo upload wrote into ANY project id → now owner-only. PATCH accepted a
  forged `photo` (any storage key/URL, later read by processing/touch-up) → only the project's own files.
- **SSRF**: website colour lookup now checks IPs at connect time (DNS rebinding), blocks CGNAT/IPv4-mapped/
  reserved ranges and odd ports, caps size/time, hides network errors. Engine Chromium can't reach anything
  but the app (dead proxy); engine binds 127.0.0.1 and writes only inside `STORAGE_DIR`.
- **Abuse limits** per client address (proxy hop, not the spoofable first X-Forwarded-For entry) on project
  creation, uploads, generation, photo, export, score, website lookups; limiter map can't grow unbounded.
- **Headers**: nosniff, frame options, referrer, permissions, COOP, page CSP, HSTS on https, no X-Powered-By.
- Test hooks off in production builds; ownerless legacy projects hidden in production; error texts no
  longer mention `pnpm dev` or internal details.
- Dependencies: PostCSS override, fflate 0.8.3 → `pnpm audit --prod`: no known vulnerabilities.
- Hosting: `docker compose --profile https` adds Caddy (auto HTTPS, 20 MB cap, SSE unbuffered); README guide.
- Bonus: website colours try raster icons, then og:image (Stripe used to fail on its SVG favicon).
- Tests: `e2e/security.spec.ts` (7 tests) in the e2e project; render:test 228/228; LAN-address block
  verified by a hit counter (loopback served, LAN never contacted).
