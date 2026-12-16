/**
 * Kit export (ported from the `kit` branch's build pipeline onto the Studio artboards):
 * every item is captured at 3× its CSS size and downscaled with sharp (sharper type and smoother
 * light than a 1× screenshot), named clearly, reviewed (the banner by the art director), and
 * packed into one ZIP with a printable upload guide.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { zipSync, type Zippable } from "fflate";
import { BannerSpec, type BannerSpecInput, type FeaturedContent, type PostContent, type ProfileArt } from "@banner/templates";
import type { Renderer } from "@banner/renderer";
import { uploadGuideHtml, type GuideFile } from "./guide";

export const CAPTURE_SCALE = 3;

export type ExportReq = {
  outDir: string;
  lang: "en" | "fr" | "ar";
  /** Used for the ZIP / folder name. */
  slug: string;
  person: { name: string; role: string };
  spec: BannerSpecInput;
  profile?: ProfileArt;
  featured: FeaturedContent[];
  posts: PostContent[];
};

export type ExportFile = GuideFile & { bytes: number };
export type ExportResult = {
  files: ExportFile[];
  zip: { path: string; name: string; bytes: number };
  guide: { path: string; name: string };
  review: { pass: boolean; score: number; criteria: { id: string; label: string; pass: boolean; summary: string; soft?: boolean }[] };
};

const enc = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8").toString("base64url");

const NAMES = {
  en: { banner: "linkedin-banner", bannerHd: "linkedin-banner-HD", profile: "profile-photo", featured: "featured", post: "post", guide: "upload-guide", kit: "linkedin-kit" },
  fr: { banner: "banniere-linkedin", bannerHd: "banniere-linkedin-HD", profile: "photo-de-profil", featured: "featured", post: "post", guide: "guide-d-import", kit: "kit-linkedin" },
} as const;

type Job = { kind: GuideFile["kind"]; name: string; path: string; w: number; h: number; outputs: { suffix: string; w: number; h: number }[]; label: string };

export async function exportKit(req: ExportReq, renderer: Renderer, send: (event: string, data: unknown) => void): Promise<ExportResult> {
  const spec = BannerSpec.parse(req.spec);
  const n = NAMES[req.lang === "fr" ? "fr" : "en"];
  mkdirSync(req.outDir, { recursive: true });

  // 1) Quality gate on the real banner render (same checks as the Studio's quality panel).
  send("stage", { stage: "review" });
  const reviewed = await renderer.render(spec);
  const review = {
    pass: reviewed.review.pass,
    score: Math.round(reviewed.review.criteria.reduce((s, c) => s + c.score, 0) / Math.max(1, reviewed.review.criteria.length)),
    criteria: reviewed.review.criteria.filter((c) => c.id !== "required-elements" || !!spec.brand?.required?.length).map((c) => ({ id: c.id, label: c.label, pass: c.pass, summary: c.summary, soft: c.soft })),
  };

  // 2) Every item at 3×, then downscaled to its delivery sizes.
  const jobs: Job[] = [
    {
      kind: "banner", label: "banner", name: n.banner, w: 1584, h: 396,
      path: `/render/${encodeURIComponent(spec.style)}?d=${enc(spec)}`,
      outputs: [{ suffix: "", w: 1584, h: 396 }, { suffix: "HD", w: 3168, h: 792 }],
    },
  ];
  if (spec.photo && req.profile) {
    jobs.push({
      kind: "profile", label: "profile", name: n.profile, w: 800, h: 800,
      path: `/render/artboard/profile?d=${enc({ spec, person: req.person, art: req.profile })}`,
      outputs: [{ suffix: "", w: 800, h: 800 }],
    });
  }
  req.featured.forEach((card, i) => jobs.push({
    kind: "featured", label: card.kind, name: `${n.featured}-${i + 1}-${card.kind}`, w: 1200, h: 627,
    path: `/render/artboard/featured?d=${enc({ spec, person: req.person, card })}`,
    outputs: [{ suffix: "", w: 1200, h: 627 }],
  }));
  req.posts.forEach((post, i) => jobs.push({
    kind: "post", label: post.kind, name: `${n.post}-${i + 1}-${post.kind}`, w: 1080, h: 1350,
    path: `/render/artboard/post?d=${enc({ spec, person: req.person, post })}`,
    outputs: [{ suffix: "", w: 1080, h: 1350 }],
  }));

  const files: ExportFile[] = [];
  let order = 1;
  for (const [i, job] of jobs.entries()) {
    send("item", { kind: job.kind, label: job.label, done: i, total: jobs.length });
    const cap = await renderer.capture({ path: job.path, width: job.w, height: job.h, scale: CAPTURE_SCALE });
    const src = readFileSync(cap.path);
    for (const o of job.outputs) {
      const base = job.kind === "banner" && o.suffix ? n.bannerHd : job.name;
      const name = `${String(order++).padStart(2, "0")}-${base}-${o.w}x${o.h}.png`;
      const out = join(req.outDir, name);
      // Lanczos downscale from the 3× capture; PNG keeps text edges crisp (LinkedIn recompresses anyway).
      await sharp(src).resize(o.w, o.h, { kernel: "lanczos3", fit: "fill" }).png({ compressionLevel: 9, palette: false }).toFile(out);
      files.push({ kind: job.kind, label: job.label, name, path: out, w: o.w, h: o.h, hd: !!o.suffix, bytes: statSync(out).size });
    }
  }
  send("item", { done: jobs.length, total: jobs.length });

  // 3) Upload guide (printable PDF in the user's language, with thumbnails of their own files).
  send("stage", { stage: "guide" });
  const guideName = `00-${n.guide}.pdf`;
  const guidePath = join(req.outDir, guideName);
  const thumbs = await Promise.all(files.filter((f) => !f.hd).map(async (f) => ({
    ...f, thumb: `data:image/jpeg;base64,${(await sharp(f.path).resize({ width: 720, withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer()).toString("base64")}`,
  })));
  await renderer.pdf(uploadGuideHtml({ lang: req.lang, name: req.person.name, files: thumbs }), guidePath);

  // 4) One ZIP, files in a named folder (clean when unzipped on any OS).
  send("stage", { stage: "zip" });
  const folder = `${req.slug || "my"}-${n.kit}`;
  const entries: Zippable = {};
  const mtime = new Date();
  entries[`${folder}/${guideName}`] = [new Uint8Array(readFileSync(guidePath)), { level: 0, mtime }];
  for (const f of files) entries[`${folder}/${f.name}`] = [new Uint8Array(readFileSync(f.path)), { level: 0, mtime }];
  const zipName = `${folder}.zip`;
  const zipPath = join(req.outDir, zipName);
  writeFileSync(zipPath, zipSync(entries));

  return { files, zip: { path: zipPath, name: zipName, bytes: statSync(zipPath).size }, guide: { path: guidePath, name: guideName }, review };
}
