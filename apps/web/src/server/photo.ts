import "server-only";
import sharp from "sharp";
import { fileUrl, storage } from "./storage";
import { queue } from "./queue";
import { projectKeyOf } from "./security";
import type { PhotoAsset, ProcessedPhotoResult } from "@/lib/studio/types";

export const VISION_URL = (process.env.VISION_URL ?? "http://localhost:8100").replace(/\/$/, "");
export const PHOTO_STEPS = ["upload", "detect", "enhance", "background", "align", "relight", "profile"] as const;

export async function visionUp(): Promise<boolean> {
  try {
    return (await fetch(`${VISION_URL}/health`, { signal: AbortSignal.timeout(1500) })).ok;
  } catch {
    return false;
  }
}

/** Store the user's original upload (normalised: EXIF-rotated, ≤ 4000 px, JPEG). */
export async function storeOriginal(projectId: string, buf: Buffer): Promise<PhotoAsset> {
  const img = sharp(buf, { failOn: "error" }).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height) throw new Error("unreadable");
  const out = await img.resize(4000, 4000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
  const key = `projects/${projectId}/photo/original-${Date.now()}.jpg`;
  await storage.put(key, out.data);
  return { originalKey: key, originalUrl: fileUrl(key), width: out.info.width, height: out.info.height };
}

type StepEvent = { step: string; state: string };

/**
 * Runs the vision pipeline (streamed), copies every output into project storage so the project
 * doesn't depend on the vision service afterwards, and returns URLs served by this app.
 */
export async function processPhoto(
  projectId: string, asset: PhotoAsset, style: string, onStep: (e: StepEvent) => void, signal?: AbortSignal,
): Promise<ProcessedPhotoResult> {
  return queue("photo").enqueue(async () => {
    if (!asset.originalKey.startsWith(`projects/${projectId}/`)) throw new PhotoError(410, "The uploaded photo is missing. Please upload it again.");
    const original = await storage.get(asset.originalKey);
    if (!original) throw new PhotoError(410, "The uploaded photo is missing. Please upload it again.");
    const form = new FormData();
    form.set("photo", new Blob([new Uint8Array(original)], { type: "image/jpeg" }), "photo.jpg");
    form.set("style", style);
    let res: Response;
    try {
      res = await fetch(`${VISION_URL}/process-photo/stream`, { method: "POST", body: form, signal });
    } catch {
      throw new PhotoError(503, "The photo service isn't available right now. Try again in a moment, or skip the photo for now.");
    }
    if (!res.ok || !res.body) throw new PhotoError(502, "Photo processing failed. Please try again.");
    let result: ProcessedPhotoResult | null = null;
    for await (const ev of readSSE(res.body)) {
      if (ev.event === "step") onStep(ev.data as StepEvent);
      else if (ev.event === "error") {
        const e = ev.data as { status: number; message: string };
        throw new PhotoError(e.status, e.message);
      } else if (ev.event === "result") result = ev.data as ProcessedPhotoResult;
    }
    if (!result) throw new PhotoError(502, "Photo processing stopped early. Please try again.");
    // Copy outputs into the project (content-addressed by the vision id + style).
    const files: Record<string, string> = {};
    for (const [name, url] of Object.entries(result.files)) {
      const r = await fetch(url);
      if (!r.ok) continue;
      const key = `projects/${projectId}/photo/${result.id}/${name}.png`;
      await storage.put(key, Buffer.from(await r.arrayBuffer()));
      files[name] = fileUrl(key);
    }
    return { ...result, files: files as ProcessedPhotoResult["files"] };
  });
}

export class PhotoError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function* readSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<{ event: string; data: unknown }> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const event = /^event: (.*)$/m.exec(chunk)?.[1] ?? "message";
      const data = /^data: (.*)$/m.exec(chunk)?.[1];
      if (data) yield { event, data: JSON.parse(data) };
    }
  }
}

/**
 * Background touch-up: `mask` = the user's edited alpha (PNG, any size → canvas size).
 * Erased areas become transparent; restored areas take their pixels from the aligned photo.
 */
export async function applyTouchUp(projectId: string, p: ProcessedPhotoResult, mask: Buffer): Promise<ProcessedPhotoResult> {
  // Only this project's own files are ever read back.
  const keyOf = (u?: string) => projectKeyOf(projectId, u);
  const load = async (u?: string) => {
    const k = keyOf(u);
    const b = k ? await storage.get(k) : null;
    return b ? sharp(b).ensureAlpha().resize(p.canvas.width, p.canvas.height).raw().toBuffer() : null;
  };
  const [cut, aligned] = await Promise.all([load(p.files.cutout), load(p.files.aligned)]);
  if (!cut) throw new PhotoError(410, "The processed photo is missing. Please process it again.");
  const m = await sharp(mask).resize(p.canvas.width, p.canvas.height, { fit: "fill" }).ensureAlpha().extractChannel(3).raw().toBuffer();
  const compose = (src: Buffer) => {
    const out = Buffer.alloc(src.length);
    for (let i = 0, j = 0; i < src.length; i += 4, j++) {
      const fromCut = cut[i + 3] > 8;
      const s = fromCut || !aligned ? src : aligned;
      out[i] = s[i]; out[i + 1] = s[i + 1]; out[i + 2] = s[i + 2]; out[i + 3] = m[j];
    }
    return out;
  };
  const stamp = Date.now();
  const save = async (name: string, raw: Buffer) => {
    const key = `projects/${projectId}/photo/${p.id}/touch-${stamp}-${name}.png`;
    await storage.put(key, await sharp(raw, { raw: { width: p.canvas.width, height: p.canvas.height, channels: 4 } }).png().toBuffer());
    return fileUrl(key);
  };
  // Old projects may carry relit files (pipeline ≤ v6): drop them, the cutout is the person.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { relit, relit_norim, ...files } = p.files;
  return { ...p, files: { ...files, cutout: await save("cutout", compose(cut)) } };
}
