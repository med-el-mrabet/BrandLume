import "server-only";
import { relative } from "node:path";
import { generateVariants, type Copy } from "@banner/art-director";
import type { BannerSpecInput, BrandInput } from "@banner/templates";
import { engine, EngineDown } from "./engine";
import { readSSE } from "./photo";
import { fileUrl, storage, STORAGE_ROOT } from "./storage";
import { toProfile } from "./copy";
import type { About, ProcessedPhotoResult, VariantDTO } from "@/lib/studio/types";

/** Photo fields the template reads (extra vision fields are dropped). */
export function specPhoto(p?: ProcessedPhotoResult): BannerSpecInput["photo"] {
  if (!p) return undefined;
  const { cutout, aligned, profile_400, profile_800 } = p.files;
  return {
    id: p.id,
    files: { cutout, ...(aligned ? { aligned } : {}), ...(profile_800 ? { profile_800 } : {}), ...(profile_400 ? { profile_400 } : {}) },
    canvas: { width: p.canvas.width, height: p.canvas.height, eyesY: p.canvas.eyesY, headTopY: p.canvas.headTopY, eyesX: p.canvas.eyesX ?? 0.5 },
  };
}

/**
 * Art director (in the studio engine): 6 variants (2 layouts × 3 headlines) in the chosen
 * style/colours, each rendered, scored, fixed once and re-scored → the 3 best.
 */
export async function generateTop3(
  projectId: string,
  input: { about: About; copy: Copy; style: string; brand?: BrandInput; photo?: ProcessedPhotoResult; lightSeed?: number },
  onEvent: (event: string, data: unknown) => void,
  signal?: AbortSignal,
  engineBase?: string,
): Promise<VariantDTO[]> {
  const outDir = storage.path(`projects/${projectId}/variants/run-${Date.now()}`);
  const res = await engine("/variants", {
    profile: toProfile(input.about, input.style), copy: input.copy, style: input.style, brand: input.brand,
    photo: specPhoto(input.photo), lightSeed: input.lightSeed, lang: input.about.language, outDir,
  }, signal, engineBase);
  if (!res.ok || !res.body) throw new EngineDown(`engine /variants answered ${res.status}`);
  for await (const ev of readSSE(res.body)) {
    if (ev.event === "result") {
      const vs = (ev.data as { variants: (VariantDTO & { png: string })[] }).variants;
      return vs.map((v) => ({ ...v, png: fileUrl(relative(STORAGE_ROOT, v.png)) }));
    }
    if (ev.event === "error") throw new EngineDown(String((ev.data as { message?: string }).message ?? "render failed"));
    onEvent(ev.event, ev.data);
  }
  throw new EngineDown("engine stream ended without a result");
}

/**
 * No engine (not running, or a render failed): the same art-director variants, chosen by rule
 * instead of by score: R1 (text right), C1 (centred), R2. They follow every layout rule; they're
 * shown live in the browser and scored in the Studio once the engine is back.
 */
export function fallbackVariants(input: { about: About; copy: Copy; style: string; brand?: BrandInput; photo?: ProcessedPhotoResult; lightSeed?: number }): VariantDTO[] {
  const all = generateVariants(toProfile(input.about, input.style), input.copy, { hasPhoto: !!input.photo });
  // Two layouts × the first headlines: with a photo the second layout is "photo-right" (S), not "text-center" (C).
  return ["R1", input.photo ? "S1" : "C1", "R2"].flatMap((id) => {
    const v = all.find((x) => x.id === id);
    if (!v) return [];
    const spec = {
      ...v.spec, lang: input.about.language, photo: specPhoto(input.photo),
      ...(input.brand ? { brand: input.brand } : {}), ...(input.lightSeed !== undefined ? { lightSeed: input.lightSeed } : {}),
    } as BannerSpecInput;
    return [{ id: v.id, spec, score: null, hardFail: false, png: null, criteria: [] }];
  });
}
