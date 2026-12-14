import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipSync, type Zippable } from "fflate";
import sharp from "sharp";
import { ITEM_PASS_SCORE, Renderer, type ItemReview } from "@banner/renderer";
import {
  KIT_ITEMS, KitSpec, applyTokens, emailSignatureHtml, getTheme, kitBannerSpec, kitItemsFor,
  type KitItemId, type KitSpecInput,
} from "@banner/templates";
import { putAsset } from "./assets";
import { overviewHtml, renderOverview } from "./overview";
import { processPhoto } from "./photo";
import { screenshotSite } from "./screenshot";

/** Regenerate steps per item (attempt 0 = as designed; 1–3 progressively simpler, see kit/items.tsx). */
export const MAX_ATTEMPTS = 4;

export type KitItemResult = {
  item: KitItemId;
  file: string;
  width: number;
  height: number;
  score: number;
  pass: boolean;
  attempts: { attempt: number; score: number; review: ItemReview }[];
};

export type KitResult = { dir: string; zip: string; pdf: string; spec: KitSpec; items: KitItemResult[] };

export type BuildOptions = {
  outDir: string;
  /** Local photo file → photo pipeline (services/vision). Overrides spec.photo. */
  photoFile?: string;
  /** Allow website screenshots of private hosts (local test fixtures only). */
  allowPrivateHosts?: boolean;
  /** Test only: map invented hostnames to a local fixture server ("host" → "127.0.0.1:port"). */
  hostMap?: Record<string, string>;
  renderer?: Renderer;
  /** Build only these items (tests). */
  only?: KitItemId[];
  log?: (msg: string) => void;
};

const enc = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8").toString("base64url");

/**
 * One spec → the whole kit. Same style, palette, photo and seed everywhere, so every item is lit,
 * coloured and typeset identically. Every item is scored by the art director (0–10); anything below
 * ITEM_PASS_SCORE is regenerated with the next, simpler attempt.
 */
export async function buildKit(input: KitSpecInput, opts: BuildOptions): Promise<KitResult> {
  const log = opts.log ?? ((m: string) => console.log(m));
  let spec = KitSpec.parse(input);
  const own = !opts.renderer;
  const renderer = opts.renderer ?? new Renderer();
  const dir = opts.outDir;
  mkdirSync(dir, { recursive: true });

  try {
    if (opts.photoFile && !(opts.only && spec.photo)) {
      log(`photo  → vision pipeline (${spec.style}${spec.palette ? ", brand light" : ""})`);
      spec = { ...spec, photo: await processPhoto(opts.photoFile, spec.style, spec.palette) };
    }
    const wanted = (i: KitItemId) => !opts.only || opts.only.includes(i);
    if (spec.website && spec.person.website && !spec.website.screenshot && wanted("featured-website")) {
      log(`site   → screenshot ${spec.person.website}`);
      spec = { ...spec, website: { ...spec.website, screenshot: await screenshotSite(spec.person.website, opts) } };
    }

    const items: KitItemResult[] = [];
    const files: Record<string, string> = {};
    let photoCircle: string | undefined;

    for (const item of kitItemsFor(spec).filter((i) => !opts.only || opts.only.includes(i))) {
      const { w, h } = KIT_ITEMS[item];
      const file = `${item}@2x.png`;
      const attempts: KitItemResult["attempts"] = [];
      let best: { attempt: number; score: number; path: string } | null = null;
      for (let attempt = 0; attempt < (item === "banner" ? 1 : MAX_ATTEMPTS); attempt++) {
        const path = item === "banner"
          ? `/render/${encodeURIComponent(spec.style)}?d=${enc(kitBannerSpec(spec))}`
          : `/kit/${item}?d=${enc(spec)}&attempt=${attempt}${item === "email-signature" && photoCircle ? `&photo=${encodeURIComponent(photoCircle)}` : ""}`;
        const r = await renderer.renderItem({
          path, width: w, height: h, item, transparent: item === "email-signature",
          key: { spec: item === "banner" ? kitBannerSpec(spec) : spec, attempt, photoCircle: item === "email-signature" ? photoCircle : undefined },
        });
        attempts.push({ attempt, score: r.review.score, review: r.review });
        log(`${r.cached ? "cache " : "render"} ${item.padEnd(22)} attempt ${attempt}  score ${r.review.score.toFixed(1)}${r.review.pass ? "" : "  ↻ below " + ITEM_PASS_SCORE}`);
        if (!best || r.review.score > best.score) best = { attempt, score: r.review.score, path: r.path };
        if (r.review.pass) break;
      }
      writeFileSync(join(dir, file), readFileSync(best!.path));
      files[file] = join(dir, file);
      items.push({ item, file, width: w * 2, height: h * 2, score: best!.score, pass: best!.score >= ITEM_PASS_SCORE, attempts });
      // The signature uses the lit profile photo (same light as everything else), cropped by the HTML.
      if (item === "profile-400") {
        const small = await sharp(readFileSync(best!.path)).resize(224, 224).png().toBuffer();
        photoCircle = putAsset(small, "png");
        writeFileSync(join(dir, "email-signature-photo.png"), small);
        files["email-signature-photo.png"] = join(dir, "email-signature-photo.png");
      }
    }

    const theme = applyTokens(getTheme(spec.style), spec.palette);
    const sigHtml = `<!doctype html><meta charset="utf-8"><title>${spec.person.name} — email signature</title>\n` +
      emailSignatureHtml(spec, theme, { photoSrc: photoCircle ? "email-signature-photo.png" : undefined }) + "\n";
    writeFileSync(join(dir, "email-signature.html"), sigHtml);
    files["email-signature.html"] = join(dir, "email-signature.html");

    const review = { pass: items.every((i) => i.pass), threshold: ITEM_PASS_SCORE, items: items.map(({ attempts, ...i }) => ({ ...i, attempts: attempts.map((a) => ({ attempt: a.attempt, score: a.score, criteria: a.review.criteria })) })) };
    writeFileSync(join(dir, "review.json"), JSON.stringify(review, null, 2));
    writeFileSync(join(dir, "kit.json"), JSON.stringify(spec, null, 2));
    files["review.json"] = join(dir, "review.json");
    files["kit.json"] = join(dir, "kit.json");

    const pdf = join(dir, "overview.pdf");
    await renderOverview(await overviewHtml(spec, theme, items, dir), pdf, join(dir, "overview.png"));
    files["overview.pdf"] = pdf;
    log(`pdf    → ${pdf}`);

    const zipName = `${slug(spec.person.name)}-kit.zip`;
    const entries: Zippable = {};
    for (const [name, p] of Object.entries(files)) {
      entries[name] = [new Uint8Array(readFileSync(p)), { level: name.endsWith(".png") || name.endsWith(".pdf") ? 0 : 6, mtime: new Date("2026-01-01") }];
    }
    const zip = join(dir, zipName);
    writeFileSync(zip, zipSync(entries));
    log(`zip    → ${zip} (${Object.keys(files).length} files)`);
    return { dir, zip, pdf, spec, items };
  } finally {
    if (own) await renderer.close();
  }
}

export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
