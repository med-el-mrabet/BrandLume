import { BANNER_H, BANNER_W } from "./canvas";
import type { Dir } from "./i18n";

/**
 * How LinkedIn shows a 1584×396 banner — the single source of truth for the preview mockups
 * (apps/web) AND the renderer's safe-zone check. Everything is defined in on-screen CSS px of
 * the mockup and converted to banner px below, so the overlay and the check can never drift apart.
 *
 * LinkedIn publishes no official safe zone. These numbers are best-estimate approximations of
 * the current profile layout (desktop profile card, phone app), consistent with design-guide
 * consensus (side margins ≈ 190–230 px on mobile, photo over the bottom-left). Tweak here only.
 */
export const LINKEDIN = {
  desktop: {
    /** Profile card width; the banner spans it at 4:1 → 804×201. */
    cardWidth: 804,
    cardRadius: 8,
    /** Profile photo incl. its 4 px ring: 152 px photo + 2×4 px ring. Position = ring's box in the card. */
    photo: { size: 160, ring: 4, left: 22, top: 88 },
  },
  mobile: {
    /** Phone viewport width; the banner is shown full-bleed at 3:1, sides cropped. */
    screenWidth: 390,
    bannerHeight: 130,
    photo: { size: 104, ring: 3, left: 16, top: 58 },
  },
} as const;

export type Circle = { cx: number; cy: number; r: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type HiddenZone =
  | ({ id: string; label: string; device: "desktop" | "mobile"; shape: "circle" } & Circle)
  | ({ id: string; label: string; device: "desktop" | "mobile"; shape: "rect" } & Rect);

/** Banner px per desktop CSS px (1584 / 804 ≈ 1.970). */
export const DESKTOP_SCALE = BANNER_W / LINKEDIN.desktop.cardWidth;
/** Banner px per mobile CSS px (396 / 130 ≈ 3.046). */
export const MOBILE_SCALE = BANNER_H / LINKEDIN.mobile.bannerHeight;
/** Banner px visible on mobile, centred (390 × 3.046 ≈ 1188). */
export const MOBILE_VISIBLE_W = LINKEDIN.mobile.screenWidth * MOBILE_SCALE;
/** Banner px cropped off EACH side on mobile (≈ 198). */
export const MOBILE_CROP_X = (BANNER_W - MOBILE_VISIBLE_W) / 2;

const dp = LINKEDIN.desktop.photo;
const mp = LINKEDIN.mobile.photo;

/**
 * Every area of the banner a viewer cannot see, in banner px (1584×396 space), for an LTR
 * profile UI (photo bottom-left). Use `hiddenZones(dir)` for direction-aware code.
 */
export const HIDDEN_ZONES: HiddenZone[] = [
  {
    id: "desktop-photo", label: "Desktop profile photo", device: "desktop", shape: "circle",
    cx: (dp.left + dp.size / 2) * DESKTOP_SCALE,
    cy: (dp.top + dp.size / 2) * DESKTOP_SCALE,
    r: (dp.size / 2) * DESKTOP_SCALE,
  },
  {
    id: "mobile-photo", label: "Mobile profile photo", device: "mobile", shape: "circle",
    cx: MOBILE_CROP_X + (mp.left + mp.size / 2) * MOBILE_SCALE,
    cy: (mp.top + mp.size / 2) * MOBILE_SCALE,
    r: (mp.size / 2) * MOBILE_SCALE,
  },
  {
    id: "mobile-crop-left", label: "Mobile crop (left)", device: "mobile", shape: "rect",
    x: 0, y: 0, w: MOBILE_CROP_X, h: BANNER_H,
  },
  {
    id: "mobile-crop-right", label: "Mobile crop (right)", device: "mobile", shape: "rect",
    x: BANNER_W - MOBILE_CROP_X, y: 0, w: MOBILE_CROP_X, h: BANNER_H,
  },
];

/**
 * Hidden zones for a layout direction. An RTL profile UI (Arabic) mirrors the whole page, so
 * the profile photo sits bottom-RIGHT: every zone is mirrored around the vertical centre line.
 * The mobile side crops are symmetric and stay put.
 */
export function hiddenZones(dir: Dir = "ltr"): HiddenZone[] {
  if (dir === "ltr") return HIDDEN_ZONES;
  return HIDDEN_ZONES.map((z) => z.shape === "circle"
    ? { ...z, cx: BANNER_W - z.cx }
    : { ...z, x: BANNER_W - z.x - z.w, id: z.id.replace(/-left$/, "-tmp").replace(/-right$/, "-left").replace(/-tmp$/, "-right"),
        label: z.label.replace("(left)", "(tmp)").replace("(right)", "(left)").replace("(tmp)", "(right)") });
}

/** Largest axis-aligned rect that's visible everywhere — handy for layout constants. */
export const SAFE_X_MIN = Math.ceil(MOBILE_CROP_X);
export const SAFE_X_MAX = Math.floor(BANNER_W - MOBILE_CROP_X);

/**
 * How deep (px) `box` reaches into `zone`; 0 = no overlap. Depth (not area) so a 1 px
 * anti-aliasing graze can be tolerated while any real intrusion is caught.
 */
export function intrusionDepth(box: Rect, zone: HiddenZone): number {
  if (zone.shape === "rect") {
    const dx = Math.min(box.x + box.w, zone.x + zone.w) - Math.max(box.x, zone.x);
    const dy = Math.min(box.y + box.h, zone.y + zone.h) - Math.max(box.y, zone.y);
    return dx > 0 && dy > 0 ? Math.min(dx, dy) : 0;
  }
  // Circle: distance from the centre to the nearest point of the box.
  const nx = Math.max(box.x, Math.min(zone.cx, box.x + box.w));
  const ny = Math.max(box.y, Math.min(zone.cy, box.y + box.h));
  const d = Math.hypot(nx - zone.cx, ny - zone.cy);
  return Math.max(0, zone.r - d);
}
