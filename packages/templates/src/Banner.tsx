import { BannerMidnightGlow } from "./BannerMidnightGlow";
import type { BannerSpec } from "./spec";
import { getTheme } from "./themes";

/** Picks the template for a spec. All current styles share the Midnight Glow layout engine. */
export function Banner({ spec, debug }: { spec: BannerSpec; debug?: boolean }) {
  return <BannerMidnightGlow data={spec} theme={getTheme(spec.style)} debug={debug} />;
}
