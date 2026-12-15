/**
 * Live quality checks (in the browser, every edit, < 100 ms): measured on the LIVE banner DOM
 * with the same geometry as the renderer (packages/templates/src/linkedin.ts). The deterministic
 * scorer (/api/score: a real render + art-director criteria) confirms them a moment later.
 */
import {
  BANNER_W, generateColors, hiddenZones, intrusionDepth, contrastRatio, resolveTheme,
  type BannerSpec, type Dir, type Rect,
} from "@banner/templates";
import type { CriterionDTO, PhotoAsset } from "./types";

export type CheckStatus = "pass" | "warn" | "fail";
export type CheckId = "safe-zone" | "contrast" | "headline" | "text-length" | "photo" | "accent";
export type LiveCheck = { id: CheckId; status: CheckStatus; key: string; values?: Record<string, string | number>; fix?: FixKind };
export type FixKind = "safe-zone" | "contrast" | "headline-size" | "headline-length" | "photo" | "subline-length";

type Box = Rect & { role: string; text: string };

/** Measures every [data-qa] element of a rendered banner root, in banner px. */
export function measureBanner(root: HTMLElement): Box[] {
  const r = root.getBoundingClientRect();
  const k = r.width / BANNER_W || 1;
  const out: Box[] = [];
  root.querySelectorAll<HTMLElement>("[data-qa]").forEach((el) => {
    const role = el.dataset.qa!;
    const rects: DOMRect[] = [];
    if (el.dataset.qaKind === "text") {
      const range = document.createRange();
      range.selectNodeContents(el);
      rects.push(...Array.from(range.getClientRects()).filter((x) => x.width > 0.5 && x.height > 0.5));
    } else rects.push(el.getBoundingClientRect());
    for (const b of rects) {
      if (b.width === 0 && b.height === 0) continue;
      out.push({ role, text: el.textContent ?? "", x: (b.left - r.left) / k, y: (b.top - r.top) / k, w: b.width / k, h: b.height / k });
    }
  });
  return out;
}

const ROLE_LABEL: Record<string, string> = {
  headline: "headline", accent: "headline", eyebrow: "eyebrow", subline: "subline", chip: "chips", cta: "cta",
  stats: "stats", proof: "proof", logo: "logos", role: "eyebrow", "brand-logo": "logo",
};

export function liveChecks(spec: BannerSpec, boxes: Box[], headlineSize: number | null, photo: PhotoAsset | null): LiveCheck[] {
  const checks: LiveCheck[] = [];
  const dir: Dir = spec.dir ?? (spec.lang === "ar" ? "rtl" : "ltr");

  // 1. Safe zones (hard rule)
  const hits = new Set<string>();
  for (const b of boxes) for (const z of hiddenZones(dir)) if (intrusionDepth(b, z) > 1) hits.add(ROLE_LABEL[b.role] ?? b.role);
  checks.push(hits.size
    ? { id: "safe-zone", status: "fail", key: "safeZoneFail", values: { what: [...hits].join(", ") }, fix: "safe-zone" }
    : { id: "safe-zone", status: "pass", key: "safeZonePass" });

  // 2. Colour contrast (palette level; the scorer measures the real light behind the text)
  const theme = resolveTheme(spec);
  const base = theme.colors.baseTo;
  const text = contrastRatio(theme.colors.text, base);
  const accent = spec.brand?.palette ? generateColors(spec.brand.palette).contrast : contrastRatio(theme.colors.accent, base);
  const worst = Math.min(text, accent);
  checks.push(worst >= 4.5
    ? { id: "contrast", status: "pass", key: "contrastPass", values: { ratio: worst.toFixed(1) } }
    : { id: "contrast", status: "fail", key: "contrastFail", values: { ratio: worst.toFixed(1) }, fix: "contrast" });

  // 3. Headline size (auto-fitted by the template)
  if (headlineSize != null) {
    checks.push(headlineSize >= 48
      ? { id: "headline", status: "pass", key: "headlinePass", values: { px: headlineSize } }
      : { id: "headline", status: headlineSize >= 40 ? "warn" : "fail", key: "headlineSmall", values: { px: headlineSize }, fix: "headline-size" });
  }

  // 4. Text length
  const words = spec.headline.length;
  const sublineWords = spec.subline ? spec.subline.split(/\s+/).length : 0;
  if (words > 8) checks.push({ id: "text-length", status: "warn", key: "headlineLong", values: { n: words }, fix: "headline-length" });
  else if (sublineWords > 18) checks.push({ id: "text-length", status: "warn", key: "sublineLong", values: { n: sublineWords }, fix: "subline-length" });
  else checks.push({ id: "text-length", status: "pass", key: "lengthPass" });

  // 5. Accent word
  const acc = spec.headline.filter((p) => p.accent).length;
  checks.push(acc === 1 ? { id: "accent", status: "pass", key: "accentPass", values: { word: spec.headline.find((p) => p.accent)!.t } } : { id: "accent", status: "warn", key: "accentMissing" });

  // 6. Photo resolution (blurry photos are blocked at delivery)
  if (photo?.processed) {
    const face = photo.processed.face?.sizePx ?? 0;
    const zoom = spec.photoAdjust?.zoom ?? 1;
    if (face < 200) checks.push({ id: "photo", status: "fail", key: "photoLow", values: { px: face }, fix: "photo" });
    else if (face < 400 && zoom > 1.08) checks.push({ id: "photo", status: "warn", key: "photoZoomed", values: { px: face }, fix: "photo" });
    else checks.push({ id: "photo", status: "pass", key: "photoPass", values: { px: face } });
  }
  return checks;
}

/** Server criteria shown next to the live ones (ids from the renderer + art director). */
export const SERVER_CRITERIA = ["light-contrast", "light-photo-zone", "headline-fit", "hierarchy", "balance", "chips"] as const;
export const serverCriterion = (all: CriterionDTO[] | undefined, id: string) => all?.find((c) => c.id === id);
