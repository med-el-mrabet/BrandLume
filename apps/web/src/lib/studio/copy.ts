import type { HeadlinePart } from "@banner/templates";

/** Copywriter options → headline parts (one word per part so the accent can move to any word). */
export function headlineParts(copy: { options: { headline: string; accentIndex: number }[] }): HeadlinePart[][] {
  return copy.options.map((o) => o.headline.split(/\s+/).filter(Boolean).map((t, i) => (i === o.accentIndex ? { t, accent: true } : { t })));
}
