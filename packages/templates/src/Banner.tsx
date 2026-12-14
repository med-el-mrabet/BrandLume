import { BannerMidnightGlow } from "./BannerMidnightGlow";
import type { BannerSpec } from "./spec";
import { getTheme } from "./themes";
import { generateTheme } from "./themes/generator";

/** Resolves the theme (preset, recoloured by the brand lock if any) and picks the template. */
export function resolveTheme(spec: BannerSpec) {
  const preset = getTheme(spec.style);
  if (!spec.brand?.palette && !spec.brand?.fonts) return preset;
  return generateTheme(preset, { palette: spec.brand.palette, fonts: spec.brand.fonts });
}

/** All current styles share the Midnight Glow layout engine. */
export function Banner({ spec, debug }: { spec: BannerSpec; debug?: boolean }) {
  return <BannerMidnightGlow data={spec} theme={resolveTheme(spec)} debug={debug} />;
}
