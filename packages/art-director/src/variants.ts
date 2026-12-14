import type { BannerSpecInput } from "@banner/templates";
import type { Copy } from "./copy/copywriter";
import { words } from "./copy/rules";
import type { Tunable } from "./fixes";
import type { Profile } from "./profile";

export const LAYOUTS = ["text-right-photo-left", "text-center"] as const;

export type Variant = { id: string; layout: (typeof LAYOUTS)[number]; option: number; spec: Tunable };

/** Style from the industry when the person didn't pick one (only Midnight Glow is built so far). */
export function pickStyle(p: Profile): string {
  return p.style ?? "midnight-glow";
}

function proofFor(p: Profile): BannerSpecInput["proof"] {
  if (p.stats?.length) return { type: "stats", items: p.stats.slice(0, 3) };
  if (p.clients?.length) return { type: "logos", items: p.clients.slice(0, 4) };
  if (p.clientsCount) return { type: "avatars", count: p.clientsCount, label: p.language.startsWith("fr") ? "clients accompagnés" : "clients served" };
  return undefined;
}

/** 2 layouts × 3 headline options = 6 specs. Each headline word is its own part, so the accent
 *  is exactly one word and the "accentIndex" fix can move it. */
export function generateVariants(p: Profile, copy: Copy): Variant[] {
  const out: Variant[] = [];
  for (const layout of LAYOUTS) {
    copy.options.forEach((o, option) => {
      const ws = words(o.headline);
      out.push({
        id: `${layout === "text-center" ? "C" : "R"}${option + 1}`,
        layout, option,
        spec: {
          style: pickStyle(p),
          layout,
          eyebrow: copy.eyebrow,
          headline: ws.map((t, i) => (i === o.accentIndex ? { t, accent: true } : { t })),
          subline: copy.subline,
          chips: copy.chips.slice(0, 4),
          proof: proofFor(p),
          cta: copy.cta,
        },
      });
    });
  }
  return out;
}
