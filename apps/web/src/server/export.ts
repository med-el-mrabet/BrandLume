import "server-only";
import { createHash } from "node:crypto";
import { relative } from "node:path";
import type { ProjectDTO } from "@/lib/studio/types";
import { engine, EngineDown } from "./engine";
import { readSSE } from "./photo";
import { fileUrl, STORAGE_ROOT, storage } from "./storage";

/** What the Delivery page shows and downloads (URLs are capability links under the project). */
export type KitFileDTO = { kind: "banner" | "profile" | "featured" | "post"; label: string; name: string; url: string; download: string; w: number; h: number; hd: boolean; bytes: number };
export type KitDTO = {
  hash: string;
  createdAt: number;
  files: KitFileDTO[];
  zip: { name: string; url: string; bytes: number };
  guide: { name: string; url: string; download: string };
  review: { pass: boolean; score: number; criteria: { id: string; label: string; pass: boolean; summary: string; soft?: boolean }[] };
};

type EngineResult = {
  files: (Omit<KitFileDTO, "url" | "download"> & { path: string })[];
  zip: { path: string; name: string; bytes: number };
  guide: { path: string; name: string };
  review: KitDTO["review"];
};

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40);
const url = (abs: string) => fileUrl(relative(STORAGE_ROOT, abs));
const dl = (u: string) => `${u}?download=1`;

/** Everything that changes the exported files (same input → the previous kit is reused). */
function exportInput(p: ProjectDTO) {
  const doc = p.doc!;
  const lang = (doc.banner.lang ?? p.about?.language ?? "en") as "en" | "fr" | "ar";
  return {
    lang,
    slug: slug(p.about?.name || p.name || "my") || "my",
    person: { name: p.about?.name || p.name, role: p.about?.role ?? doc.banner.eyebrow ?? "" },
    spec: doc.banner,
    profile: doc.banner.photo ? doc.profile : undefined,
    featured: doc.featured.map((c) => ({ kind: c.kind, kicker: c.kicker, title: c.title, body: c.body, cta: c.cta })),
    posts: doc.posts.map((c) => ({ kind: c.kind, kicker: c.kicker, text: c.text, footer: c.footer })),
  };
}

const latestKey = (id: string) => `projects/${id}/exports/latest.json`;

export async function cachedKit(p: ProjectDTO): Promise<KitDTO | null> {
  if (!p.doc) return null;
  const buf = await storage.get(latestKey(p.id));
  if (!buf) return null;
  const kit = JSON.parse(buf.toString("utf8")) as KitDTO;
  return kit.hash === hashOf(p) ? kit : null;
}

const hashOf = (p: ProjectDTO) => createHash("sha256").update(JSON.stringify(exportInput(p))).digest("hex").slice(0, 24);

/** Builds the kit in the engine (3× captures → downscaled files, guide PDF, ZIP) into project storage. */
export async function buildKit(p: ProjectDTO, onEvent: (event: string, data: unknown) => void, signal?: AbortSignal): Promise<KitDTO> {
  const hash = hashOf(p);
  const outDir = storage.path(`projects/${p.id}/exports/${hash}`);
  const res = await engine("/export", { ...exportInput(p), outDir }, signal);
  if (!res.ok || !res.body) throw new EngineDown(`engine /export answered ${res.status}: ${(await res.text().catch(() => "")).slice(0, 400)}`);
  for await (const ev of readSSE(res.body)) {
    if (ev.event === "result") {
      const r = ev.data as EngineResult;
      const kit: KitDTO = {
        hash, createdAt: Date.now(),
        files: r.files.map(({ path, ...f }) => ({ ...f, url: url(path), download: dl(url(path)) })),
        zip: { name: r.zip.name, url: dl(url(r.zip.path)), bytes: r.zip.bytes },
        guide: { name: r.guide.name, url: url(r.guide.path), download: dl(url(r.guide.path)) },
        review: r.review,
      };
      await storage.put(latestKey(p.id), Buffer.from(JSON.stringify(kit)));
      return kit;
    }
    if (ev.event === "error") throw new EngineDown(String((ev.data as { message?: string }).message ?? "export failed"));
    onEvent(ev.event, ev.data);
  }
  throw new EngineDown("engine stream ended without a result");
}
