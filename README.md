<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/brandlume-logo-dark.svg">
    <img src="apps/web/public/brand/brandlume-logo-light.svg" alt="BrandLume" height="40">
  </picture>
</p>

# BrandLume

*Your profile, in its best light.*

Premium LinkedIn banners and complete profile kits for people who aren't designers. 12 designer
styles (each with curated colour palettes, font voices, layouts and lighting) are hand-built in code; the
product only fills in the user's words, photo and colours. Every design is measured against LinkedIn's
desktop and mobile layouts, so nothing ever hides behind the profile photo or the mobile crop.

- **Landing** with a live showcase, before/after, style gallery, FAQ — `/` (EN) and `/fr`
- **Quick start**: about you (form, pasted text or the user's own LinkedIn PDF export) → photo (cut out and
  aligned, never retouched) → the 12 styles previewed with the user's own content → the art director's top 3
- **Studio**: inline editing, Simple / Advanced style controls, colours auto-corrected for contrast, undo,
  versions, live quality tips with one-click fixes, desktop/mobile LinkedIn preview, a skippable tour
- **Kit export**: banner 1584×396 + HD, profile photo 800×800, Featured cards, ZIP + upload guide
- **Demo mode**: "Try with a sample profile" on the landing page
- **Accounts**: free to start without one; sign up to keep designs across devices

## Run locally

Requirements: Node ≥ 22.5 (the database uses `node:sqlite`), pnpm 10, Python 3.13 for the photo service.

```bash
pnpm install
pnpm exec playwright install chromium
cp .env.example .env            # every value has a working local default

# Photo pipeline (optional: without it, users can skip the photo or use the demo profile)
cd services/vision && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cp .env.example .env && cd ../..

# AI copy (optional: without it, copy is built from the user's own words)
# install Ollama (https://ollama.com), then: ollama pull qwen2.5:7b

pnpm dev
```

`pnpm dev` starts everything with one command:

| Service | URL | What it does |
|---|---|---|
| web | http://localhost:3000 | The app: landing, quick start, Studio, My designs, accounts |
| engine | http://localhost:4200 | Playwright renders, quality scoring, the art director |
| vision | http://localhost:8100 | Photo cutout and alignment, never retouched (if set up) |

Data lives in `storage/` (SQLite + files); delete the folder to reset. Open-source models for the photo
service download once into `services/vision/.assets/` (sha256-pinned).

## Deploy

The product is three services. Build them from this repository:

```bash
docker build --target web    -t banner-studio-web .
docker build --target engine -t banner-studio-engine .
docker build -t banner-studio-vision services/vision
```

Or run all three on one machine: `docker compose up --build`, then open http://localhost:3000.

| Service | Port | Needs | Configuration |
|---|---|---|---|
| web | 3000 | a persistent volume at `/data` | `APP_ORIGIN` (public https URL), `STORAGE_DIR=/data`, `ENGINE_URL`, `VISION_URL`, `CONTACT_EMAIL` (shown on the legal pages) |
| engine | 4200 | Chromium (included: Playwright image), ~1 GB RAM, the web app's `/data` volume (same path) | `WEB_URL` (where it can load the web app's `/render` pages) |
| vision | 8100 | ~3 GB RAM, volumes `/data` + `/models`; CPU works, a GPU is faster | `VISION_PUBLIC_URL` (reachable by the web app) |

Notes for a public deployment:
- Put the web app behind HTTPS and set `APP_ORIGIN=https://…`: session cookies become `Secure`.
- The engine must be able to fetch the URLs the web app writes into designs (`APP_ORIGIN/api/files/…`):
  either the public URL, or share the web container's network as `docker-compose.yml` does.
- Keep the engine and vision services private (no public port); only the web app is exposed.
- Back up the `/data` volume (SQLite database + project files). `STORAGE_DIR` and `DB_PATH` move them.
- See `.env.example` for every variable. No third-party API keys are required.

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm --filter web build      # production build (what gets deployed)
pnpm render:test             # every template × spec: safe zones, contrast, light, typography
pnpm test:styles             # the 12 styles × palettes × voices × layouts matrix
pnpm test:audit              # dead-button audit: every page, every control does something
pnpm test:e2e:app            # landing → quick start → Studio → export, end to end
```

Tests run on an isolated server (port 3100, `storage-test/`), never on your own data.
See `CLAUDE.md` for the architecture, design rules and guardrails.
