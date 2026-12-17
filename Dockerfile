# syntax=docker/dockerfile:1.7
# Banner Studio — two images from one build context:
#   docker build --target web    -t banner-studio-web .      Next.js app (:3000)
#   docker build --target engine -t banner-studio-engine .   Playwright renders + art director (:4200)
# The photo service has its own image: services/vision/Dockerfile. All three: docker compose up.

ARG NODE_VERSION=22
ARG PLAYWRIGHT_VERSION=1.66.0

# ── Workspace install (shared) ────────────────────────────────────────────────
FROM node:${NODE_VERSION}-bookworm-slim AS deps
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm install -g pnpm@10.34.10 --no-fund --no-audit
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/templates/package.json packages/templates/
COPY packages/renderer/package.json packages/renderer/
COPY packages/copywriter/package.json packages/copywriter/
COPY packages/art-director/package.json packages/art-director/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

# ── Web app ───────────────────────────────────────────────────────────────────
FROM deps AS web-build
COPY . .
# Page-data collection opens the database: keep that throwaway file out of the image.
RUN STORAGE_DIR=/tmp/build-storage pnpm --filter web build

FROM node:${NODE_VERSION}-bookworm-slim AS web
ENV NODE_ENV=production PNPM_HOME=/pnpm PATH=/pnpm:$PATH STORAGE_DIR=/data PORT=3000 HOSTNAME=0.0.0.0
RUN npm install -g pnpm@10.34.10 --no-fund --no-audit && mkdir -p /data && chown node:node /data
WORKDIR /app
COPY --from=web-build --chown=node:node /app /app
USER node
WORKDIR /app/apps/web
VOLUME ["/data"]
EXPOSE 3000
CMD ["pnpm", "exec", "next", "start", "-p", "3000", "-H", "0.0.0.0"]

# ── Studio engine (needs Chromium: official Playwright image, same version as the lockfile) ──
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble AS engine
ENV NODE_ENV=production PNPM_HOME=/pnpm PATH=/pnpm:$PATH PLAYWRIGHT_BROWSERS_PATH=/ms-playwright ENGINE_PORT=4200
RUN npm install -g pnpm@10.34.10 --no-fund --no-audit
WORKDIR /app
COPY --from=deps /app /app
COPY packages ./packages
COPY apps/web/package.json apps/web/
USER pwuser
EXPOSE 4200
CMD ["pnpm", "--filter", "@banner/art-director", "serve"]
