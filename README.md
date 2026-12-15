# Banner Studio

LinkedIn banners and full profile kits that look designer-made. Hand-built templates and a
seeded lighting engine do the design; local AI only fills in your words, your photo and your
colours. 100 % free and local: no paid APIs, no account.

## Run locally

Requirements: Node ≥ 20 (22+ recommended), pnpm 10, Python 3.11+ for the photo service.

```bash
pnpm install
pnpm exec playwright install chromium

# Photo pipeline (optional; without it the quick start lets you skip the photo)
cd services/vision && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && cp .env.example .env && cd ../..

# AI copy (optional; without it, copy is built from your own words)
# install Ollama from https://ollama.com, then:
ollama pull qwen2.5:7b

pnpm dev
```

`pnpm dev` starts everything with one command:

| Service | URL | What it does |
|---|---|---|
| web | http://localhost:3000 | The app: landing, quick start, Studio, My designs |
| engine | http://localhost:4200 | Playwright renders, quality scoring, the art director |
| vision | http://localhost:8100 | Photo cutout, alignment and relighting (if set up) |

Your projects are stored on this computer in `storage/` (SQLite + files). Delete the folder to reset.

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm render:test          # every template × spec, safe-zone + light checks
pnpm test:audit           # dead-button audit: every page, every control does something
pnpm test:e2e:app         # landing → quick start → Studio edits, end to end
```

See `CLAUDE.md` for the architecture, design rules and guardrails.
