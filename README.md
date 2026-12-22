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

The product is three services: **web** (Next.js), **engine** (Chromium renders) and **vision** (photo
pipeline). Only web is ever reachable from the internet.

### One server with HTTPS (recommended)

Needs a Linux server with Docker, ~6 GB RAM (vision ~3 GB, engine ~1 GB), ports 80 and 443 open, and a
domain name whose DNS `A` record points at the server.

```bash
git clone https://github.com/med-el-mrabet/banner-studio.git && cd banner-studio
cp .env.example .env            # then edit: APP_ORIGIN=https://your-domain, CONTACT_EMAIL=…
DOMAIN=your-domain APP_ORIGIN=https://your-domain WEB_BIND=127.0.0.1 \
  docker compose --profile https up -d --build
```

Caddy (`deploy/Caddyfile`) gets the HTTPS certificate automatically, caps uploads at 20 MB, streams progress
events unbuffered and writes the real client address into `X-Forwarded-For`. `WEB_BIND=127.0.0.1` keeps
port 3000 closed to the outside. Back up the `studio-data` volume (SQLite database + project files).

Try it on one machine without HTTPS: `docker compose up --build`, then open http://localhost:3000.

### Services

| Service | Port | Needs | Configuration |
|---|---|---|---|
| web | 3000 | a persistent volume at `/data` | `APP_ORIGIN` (public https URL), `STORAGE_DIR=/data`, `ENGINE_URL`, `VISION_URL`, `CONTACT_EMAIL` (shown on the legal pages), `TRUSTED_IP_HEADER` (optional) |
| engine | 4200 (127.0.0.1) | Chromium (included: Playwright image), ~1 GB RAM, the web app's `/data` volume (same path) | `WEB_URL`, `APP_ORIGIN`, `STORAGE_DIR`, `ENGINE_HOST` |
| vision | 8100 | ~3 GB RAM, volumes `/data` + `/models`; CPU works, a GPU is faster | `VISION_PUBLIC_URL` (reachable by the web app) |

### Security checklist (built in, verified by `e2e/security.spec.ts`)

- **HTTPS**: `APP_ORIGIN=https://…` makes session cookies `Secure` and turns on HSTS.
- **Headers** on every answer: `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, a page
  CSP (`frame-ancestors`, `object-src`, `base-uri`, `form-action`); uploaded files are served sandboxed.
- **Cross-site requests**: API changes sent from another website are refused (Origin check), cookies are
  `HttpOnly` + `SameSite=Lax`.
- **Ownership**: a project (and its uploads) answers only its owner; file references the browser sends back
  must point at the project's own files.
- **Abuse limits per client address**: sign-in/sign-up, new projects, uploads, design generation, photo
  processing, export, website colour lookups. The address comes from the proxy (last `X-Forwarded-For` hop,
  or `TRUSTED_IP_HEADER`, e.g. `cf-connecting-ip` behind Cloudflare). **Always run behind a proxy**: exposed
  directly, a client could forge that header. Limits are in memory: run one web instance.
- **Outbound fetches** ("colours from my website"): public addresses only, checked at connect time (no DNS
  rebinding), standard ports, size and time capped.
- **Engine**: listens on 127.0.0.1 only; its browser loads nothing but the app itself (no internal
  services, no cloud metadata); it writes only inside `STORAGE_DIR`.
- **Never set `STUDIO_TEST_HOOKS` in production** (and test hooks are off in production builds anyway).
- Dependencies: `pnpm audit --prod` must report no known vulnerabilities before a release.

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
