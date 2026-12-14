import type { Page } from "playwright";
import type { Rect } from "@banner/templates";
import type { LightStats } from "./light";

/** One measured box of a `data-qa` element, in banner px (1584×396 space). */
export type QaBox = Rect & {
  /** Unique per element: "<role>#<n>" (a multi-line text yields several boxes with one id). */
  id: string;
  role: string;
  kind: "text" | "box";
  text: string;
};

export type LayoutReport = {
  width: number;
  height: number;
  boxes: QaBox[];
  /** Fitted headline size (px), read from the template's `data-headline-size`. */
  headlineSize?: number;
  /** What capped the headline size (`data-headline-limit`): column height, line count, or nothing. */
  headlineLimit?: "none" | "width" | "height";
  /** Bare-lighting luminance behind text + inside photo zones (see ./light.ts). */
  light?: LightStats;
};

/**
 * Measures every `[data-qa]` element inside the ready banner.
 *   kind "text" → glyph line boxes (Range.getClientRects), so a wide <h1> block whose words
 *                 stop early isn't blamed for empty space;
 *   kind "box"  → the element's border box (pills: their glass background must stay visible).
 */
export async function measureLayout(page: Page): Promise<LayoutReport> {
  return page.locator('[data-ready="true"]').evaluate((root) => {
    const origin = root.getBoundingClientRect();
    const boxes: QaBox[] = [];
    const counters: Record<string, number> = {};
    root.querySelectorAll<HTMLElement>("[data-qa]").forEach((el) => {
      const role = el.dataset.qa!;
      const kind = el.dataset.qaKind === "text" ? "text" : "box";
      const id = `${role}#${(counters[role] = (counters[role] ?? 0) + 1)}`;
      let rects: DOMRect[];
      if (kind === "text") {
        const range = document.createRange();
        range.selectNodeContents(el);
        rects = Array.from(range.getClientRects());
      } else {
        rects = [el.getBoundingClientRect()];
      }
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      for (const r of rects) {
        if (r.width < 0.5 || r.height < 0.5) continue;
        boxes.push({ id, role, kind, text, x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
      }
    });
    const hs = Number((root as HTMLElement).dataset.headlineSize);
    const hl = (root as HTMLElement).dataset.headlineLimit;
    return {
      width: origin.width, height: origin.height, boxes, headlineSize: Number.isFinite(hs) && hs > 0 ? hs : undefined,
      headlineLimit: hl === "width" || hl === "height" || hl === "none" ? hl : undefined,
    };
  });
}
