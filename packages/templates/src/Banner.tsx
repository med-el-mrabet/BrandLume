import { BannerTemplate } from "./BannerTemplate";
import type { BannerSpec } from "./spec";
import { BRAND_PALETTE_ID, getPack, packTheme } from "../styles";

/**
 * Spec → the ONE resolved Theme: style pack + palette (curated id, or the brand colours through
 * the generator) + voice + Advanced fonts (or the brand lock's fonts) + special decor.
 * Brand colours apply when no curated palette is picked (Company mode) or palette = "brand".
 */
export function resolveTheme(spec: BannerSpec) {
  const pack = getPack(spec.style);
  const useBrand = !!spec.brand?.palette && (spec.palette === undefined || spec.palette === BRAND_PALETTE_ID);
  return packTheme(pack, {
    palette: spec.palette,
    brandPalette: useBrand ? spec.brand!.palette : undefined,
    voice: spec.voice,
    fonts: {
      sans: spec.fonts?.sans ?? spec.brand?.fonts?.sans,
      serif: spec.fonts?.serif ?? spec.brand?.fonts?.serif,
    },
    special: spec.decor?.special,
    specialIntensity: spec.decor?.intensity,
  });
}

/** Every style renders through the same template; the theme carries the look. */
export function Banner({ spec, debug }: { spec: BannerSpec; debug?: boolean }) {
  return <BannerTemplate data={spec} theme={resolveTheme(spec)} debug={debug} />;
}
