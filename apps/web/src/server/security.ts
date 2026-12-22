import "server-only";
import { NextResponse } from "next/server";
import { APP_ORIGIN } from "./storage";
import type { ApiError } from "./http";
import type { PhotoAsset, ProcessedPhotoResult } from "@/lib/studio/types";

/**
 * Abuse limits and input checks shared by the API routes. Hosting assumption: the app runs behind
 * a reverse proxy (Caddy, nginx, Cloudflare…) that terminates TLS and APPENDS the client address to
 * X-Forwarded-For. Set TRUSTED_IP_HEADER (e.g. "cf-connecting-ip") when the proxy uses another header.
 */

/** Test hooks exist only on the isolated Playwright server (next dev), never in a production build. */
export const TEST_HOOKS = process.env.STUDIO_TEST_HOOKS === "1" && process.env.NODE_ENV !== "production";

/** The caller's address: the trusted header, else the LAST X-Forwarded-For hop (the one our proxy wrote). */
export function clientIp(h: Headers): string {
  const trusted = process.env.TRUSTED_IP_HEADER?.toLowerCase();
  const fromTrusted = trusted ? h.get(trusted)?.split(",")[0]?.trim() : undefined;
  if (fromTrusted) return fromTrusted;
  const hops = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return hops.at(-1) ?? h.get("x-real-ip") ?? "local";
}

/* ── Sliding-window limiter (in memory: enough for one instance) ─────────── */

const hits = new Map<string, number[]>();
let calls = 0;

export function rateLimited(key: string, max = 10, windowMs = 10 * 60_000): boolean {
  const t = Date.now();
  // Forget idle keys now and then so the map can't grow without bound.
  if (++calls % 500 === 0) for (const [k, list] of hits) if (!list.length || t - list[list.length - 1] > 60 * 60_000) hits.delete(k);
  const list = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
  if (list.length <= max) list.push(t);
  hits.set(key, list);
  return list.length > max;
}

/** Budgets per client address. Generous for real use (a live demo, a long editing session). */
export const LIMITS = {
  /** New projects (each "Design my banner" click). */
  create: { max: 60, windowMs: 60 * 60_000 },
  /** Uploads: photo, logo, brand logo, LinkedIn PDF. */
  upload: { max: 60, windowMs: 60 * 60_000 },
  /** Heavy work: designs, photo processing, kit export, copy. */
  heavy: { max: 40, windowMs: 10 * 60_000 },
  /** Live quality check while editing (debounced on every change). */
  score: { max: 300, windowMs: 10 * 60_000 },
  /** Brand colours from a website (outbound fetches). */
  fetch: { max: 20, windowMs: 10 * 60_000 },
} as const;

/** The isolated test server's own browser runs (loopback) aren't budgeted; tests pick other addresses to test limits. */
const exempt = (h: Headers) => TEST_HOOKS && /^(::1|127\.|::ffff:127\.|local$)/.test(clientIp(h));

/** True when this caller is over the budget for `kind` (counts the attempt). */
export function overBudget(h: Headers, kind: keyof typeof LIMITS): boolean {
  const { max, windowMs } = LIMITS[kind];
  return !exempt(h) && rateLimited(`${kind}:${clientIp(h)}`, max, windowMs);
}

/** 429 response when this caller is over the budget for `kind`, else null. */
export function limit(req: Request, kind: keyof typeof LIMITS): NextResponse<ApiError> | null {
  const { windowMs } = LIMITS[kind];
  if (!overBudget(req.headers, kind)) return null;
  return NextResponse.json<ApiError>(
    { error: { code: "rate_limited", message: "You're going a bit fast. Please wait a few minutes and try again." } },
    { status: 429, headers: { "Retry-After": String(Math.ceil(windowMs / 1000 / 4)) } },
  );
}

/** Refuse a body bigger than `max` bytes before reading it (the proxy should cap bodies too). */
export function tooLarge(req: Request, max: number): boolean {
  const n = Number(req.headers.get("content-length") ?? 0);
  return Number.isFinite(n) && n > max;
}

/* ── Project-scoped file references ─────────────────────────────────────── */

const SAMPLE_PREFIX = `${APP_ORIGIN}/samples/people/`;

/** Storage key behind one of this project's file URLs, or null if it points anywhere else. */
export function projectKeyOf(projectId: string, url: unknown): string | null {
  if (typeof url !== "string") return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.origin !== new URL(APP_ORIGIN).origin || !u.pathname.startsWith("/api/files/")) return null;
  const key = decodeURIComponent(u.pathname.slice("/api/files/".length));
  return key.startsWith(`projects/${projectId}/`) && !key.includes("..") ? key : null;
}

const isSample = (url: unknown) => typeof url === "string" && url.startsWith(SAMPLE_PREFIX) && !url.includes("..");
const ownUrl = (projectId: string, url: unknown) => projectKeyOf(projectId, url) !== null || isSample(url);

/**
 * A photo sent by the browser (autosave) may only reference this project's own files or a built-in
 * sample: the server later reads these keys (processing, touch-up) and the engine loads these URLs.
 */
export function photoIsOwn(projectId: string, photo: PhotoAsset | null | undefined): boolean {
  if (photo === null || photo === undefined) return true;
  if (typeof photo !== "object") return false;
  const keyOk = photo.sample ? /^sample:[a-z]+$/.test(String(photo.originalKey)) : String(photo.originalKey ?? "").startsWith(`projects/${projectId}/`) && !String(photo.originalKey).includes("..");
  if (!keyOk || !ownUrl(projectId, photo.originalUrl)) return false;
  const files = (photo.processed as ProcessedPhotoResult | undefined)?.files;
  return !files || Object.values(files).every((u) => u === undefined || ownUrl(projectId, u));
}
