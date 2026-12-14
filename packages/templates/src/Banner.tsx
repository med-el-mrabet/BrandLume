import { BannerMidnightGlow } from "./BannerMidnightGlow";
import type { BannerSpec } from "./spec";
import { getTheme } from "./themes";
import { applyTokens } from "./tokens";

/** Picks the template for a spec. All current styles share the Midnight Glow layout engine. */
export function Banner({ spec, debug }: { spec: BannerSpec; debug?: boolean }) {
  return <BannerMidnightGlow data={spec} theme={applyTokens(getTheme(spec.style), spec.palette)} debug={debug} />;
}
