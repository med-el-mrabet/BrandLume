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

## Use cases

Every banner below was made with BrandLume: same product, different person, different goal. The text,
the call to action and the proof (client logos, numbers, followers) come from the user; the style does the rest.

### Freelancers and consultants: turn profile visits into calls
A clear promise, the services as chips, and a call to action that matches the offer ("Book a call",
"Get the audit", "Free clarity call").

<p>
  <img src="apps/web/public/samples/ember-noir.webp" alt="AI automation freelancer banner, Ember Noir style" width="49%">
  <img src="apps/web/public/samples/crimson-grid.webp" alt="RevOps consultant banner, Crimson Grid style" width="49%">
</p>
<p>
  <img src="apps/web/public/samples/teal-copper.webp" alt="Tax advisor banner with client logos, Teal Copper style" width="49%">
  <img src="apps/web/public/samples/emerald-capital.webp" alt="Fundraising advisor banner, Emerald Capital style" width="49%">
</p>

### Coaches and speakers: a calm, premium presence
Warmer, editorial styles for people who sell trust: sessions, keynotes, programmes.

<p>
  <img src="apps/web/public/samples/gold-prestige.webp" alt="Executive coach banner, Gold Prestige style" width="49%">
  <img src="apps/web/public/samples/editorial-blush.webp" alt="Mindset coach and keynote speaker banner, Editorial Blush style" width="49%">
</p>

### Founders, agencies and creators: show proof at a glance
Client logos in the top-left corner, an audience count or a lead magnet ("Get the playbook").

<p>
  <img src="apps/web/public/samples/deeptech-magenta.webp" alt="Deeptech communications agency banner with client logos, Deeptech Magenta style" width="49%">
  <img src="apps/web/public/samples/violet-pulse.webp" alt="B2B acquisition studio founder banner, Violet Pulse style" width="49%">
</p>
<p>
  <img src="apps/web/public/samples/periwinkle-glass.webp" alt="Creator banner with an avatar stack, Periwinkle Glass style" width="49%">
  <img src="apps/web/public/samples/clean-light.webp" alt="E-commerce ads specialist banner, Clean Light style" width="49%">
</p>

### Experts and job seekers: say what you're great at
A headline about results, not a job title: recruiters and hiring managers read it on desktop and mobile.
Every design is checked against LinkedIn's layouts, so nothing hides behind the profile photo.

<p>
  <img src="apps/web/public/samples/midnight-glow.webp" alt="Senior analytics engineer banner, Midnight Glow style" width="49%">
  <img src="apps/web/public/samples/arctic-teal.webp" alt="Freight growth partner banner, Arctic Teal style" width="49%">
</p>

### Teams: one company look, a personal banner for everyone
The same brand colours and logo across a team, each person with their own role and message
(teams ask for it with "Book a team demo" in the "For teams" section of the landing page).

<p>
  <img src="apps/web/public/samples/team-eng.webp" alt="Staff engineer banner for the fictional company Northwind" width="49%">
  <img src="apps/web/public/samples/team-cs.webp" alt="Customer success lead banner for the fictional company Northwind" width="49%">
</p>

### In English or French
The whole product, the copy suggestions and the exported upload guide work in both languages.

<p>
  <img src="apps/web/public/samples/midnight-glow.webp" alt="English banner" width="49%">
  <img src="apps/web/public/samples/midnight-glow.fr.webp" alt="The same banner in French" width="49%">
</p>

<sub>The people and companies in these examples are fictional profiles illustrated with stock photos.</sub>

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
git clone https://github.com/med-el-mrabet/BrandLume.git && cd BrandLume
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
