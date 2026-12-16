import type { Page } from "playwright";
import type { Dir, Lang, Rect } from "@banner/templates";
import type { LightStats } from "./light";

/** One measured box of a `data-qa` element, in banner px (1584×396 space). */
export type QaBox = Rect & {
  /** Unique per element: "<role>#<n>" (a multi-line text yields several boxes with one id). */
  id: string;
  role: string;
  kind: "text" | "box";
  text: string;
};

/**
 * Typography of one "text run": an element inside a `data-qa` element that has its own text
 * (e.g. the headline, its accent span, a chip label). Measured with the page's real fonts.
 */
export type TextRun = {
  /** Owning `data-qa` element id ("headline#1"). */
  owner: string;
  text: string;
  /** Contains Arabic letters. */
  arabic: boolean;
  /** Contains Arabic harakat (the marks that clip/collide first). */
  marks: boolean;
  fontSize: number;
  /** Computed letter-spacing in px (0 for "normal"). */
  letterSpacing: number;
  /** Line pitch of the owning element in px, and how many lines it wraps to. */
  ownerLinePitch: number;
  ownerLines: number;
  /** Ink extents of the glyphs vs the font's own ascent/descent (px). */
  inkAscent: number;
  inkDescent: number;
  fontAscent: number;
  fontDescent: number;
  /** For gradient text (background-clip: text): padding box vs ink, px it would be cut off. */
  clipOverflow: { top: number; bottom: number; inline: number } | null;
  /** Fonts that actually rendered the glyphs (from the browser's font matching). */
  fonts: { family: string; glyphs: number }[];
};

/**
 * Ink extent of each rendered line of a multi-line `data-qa` text element (banner px), measured
 * word by word with each word's own font. Consecutive lines collide when line n's ink bottom
 * (descenders, dots below, kasra) passes line n+1's ink top (ascenders, hamza, harakat).
 */
export type TextLines = {
  owner: string;
  arabic: boolean;
  lines: { inkTop: number; inkBottom: number; text: string; words: { x0: number; x1: number; top: number; bottom: number }[] }[];
};

export type LayoutReport = {
  width: number;
  height: number;
  dir: Dir;
  lang: Lang;
  boxes: QaBox[];
  runs: TextRun[];
  lines: TextLines[];
  /** Fitted headline size (px), read from the template's `data-headline-size`. */
  headlineSize?: number;
  /** What capped the headline size (`data-headline-limit`): column height, line count, or nothing. */
  headlineLimit?: "none" | "width" | "height";
  /** Template's own fit verdict (`data-fit`), headline line count and the optional lines it hid. */
  fit?: { ok: boolean; headlineLines: number; dropped: string[]; chipsShown?: number };
  /** Bare-lighting luminance behind text + inside photo zones (see ./light.ts). */
  light?: LightStats;
};

/**
 * Measures every `[data-qa]` element inside the ready banner.
 *   kind "text" → glyph line boxes (Range.getClientRects), so a wide <h1> block whose words
 *                 stop early isn't blamed for empty space;
 *   kind "box"  → the element's border box (pills: their glass background must stay visible).
 * Plus the typography of every text run (see TextRun) for the art director's typography check.
 */
export async function measureLayout(page: Page): Promise<LayoutReport> {
  // tsx (esbuild keepNames) wraps named inner functions in `__name(...)`; the serialized
  // function below runs in the page, where that helper doesn't exist. Passed as a string so
  // it isn't transformed itself.
  await page.evaluate("globalThis.__name ??= (f) => f");
  const measured = await page.locator('[data-ready="true"]').evaluate((root) => {
    const origin = root.getBoundingClientRect();
    const boxes: QaBox[] = [];
    const counters: Record<string, number> = {};
    const runs: Omit<TextRun, "fonts">[] = [];
    const lines: TextLines[] = [];
    const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
    const MARKS = /[ً-ٰٟ]/;
    const ctx = document.createElement("canvas").getContext("2d")!;
    const px = (v: string) => (v === "normal" ? 0 : parseFloat(v) || 0);
    let runIndex = 0;
    const setFont = (cs: CSSStyleDeclaration) => {
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.direction = cs.direction === "rtl" ? "rtl" : "ltr";
      ctx.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
    };

    root.querySelectorAll<HTMLElement>("[data-qa]").forEach((el) => {
      const role = el.dataset.qa!;
      const kind = el.dataset.qaKind === "text" ? "text" : "box";
      const id = `${role}#${(counters[role] = (counters[role] ?? 0) + 1)}`;
      const range = document.createRange();
      range.selectNodeContents(el);
      const lineRects = Array.from(range.getClientRects()).filter((r) => r.width >= 0.5 && r.height >= 0.5);
      const rects = kind === "text" ? lineRects : [el.getBoundingClientRect()];
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
      for (const r of rects) {
        if (r.width < 0.5 || r.height < 0.5) continue;
        boxes.push({ id, role, kind, text, x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height });
      }

      const ownerCs = getComputedStyle(el);
      const ownerFont = px(ownerCs.fontSize);
      const ownerLinePitch = ownerCs.lineHeight === "normal" ? ownerFont * 1.2 : px(ownerCs.lineHeight);
      const lineTops = new Set(lineRects.map((r) => Math.round(r.bottom / 4)));
      const ownerLines = kind === "text" ? Math.max(1, lineTops.size) : 1;

      // Per-line ink of multi-line text: measure each word with its own font, place it on its
      // baseline (content-area top + font ascent), group words into lines by baseline.
      if (kind === "text" && ownerLines > 1) {
        const words: { base: number; top: number; bottom: number; x0: number; x1: number; text: string }[] = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
          const parent = t.parentElement!;
          const cs = getComputedStyle(parent);
          setFont(cs);
          for (const match of (t.textContent ?? "").matchAll(/\S+/g)) {
            const wr = document.createRange();
            wr.setStart(t, match.index!);
            wr.setEnd(t, match.index! + match[0].length);
            const rect = wr.getClientRects()[0];
            if (!rect) continue;
            const wm = ctx.measureText(match[0]);
            const base = rect.top - origin.top + wm.fontBoundingBoxAscent;
            words.push({
              base, top: base - wm.actualBoundingBoxAscent, bottom: base + wm.actualBoundingBoxDescent,
              x0: rect.left - origin.left, x1: rect.right - origin.left, text: match[0],
            });
          }
        }
        words.sort((a, b) => a.base - b.base);
        type Word = (typeof words)[number];
        const grouped: { base: number; inkTop: number; inkBottom: number; text: string; words: Word[] }[] = [];
        for (const w of words) {
          const last = grouped[grouped.length - 1];
          if (last && w.base - last.base < ownerFont * 0.5) {
            last.inkTop = Math.min(last.inkTop, w.top);
            last.inkBottom = Math.max(last.inkBottom, w.bottom);
            last.text += ` ${w.text}`;
            last.words.push(w);
          } else grouped.push({ base: w.base, inkTop: w.top, inkBottom: w.bottom, text: w.text, words: [w] });
        }
        lines.push({
          owner: id, arabic: ARABIC.test(el.textContent ?? ""),
          lines: grouped.map((g) => ({
            inkTop: g.inkTop, inkBottom: g.inkBottom, text: g.text.slice(0, 60),
            words: g.words.map(({ x0, x1, top, bottom }) => ({ x0, x1, top, bottom })),
          })),
        });
      }

      // Text runs: this element and every descendant with its own non-empty text.
      for (const node of [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))]) {
        const own = Array.from(node.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").trim();
        if (!own) continue;
        const cs = getComputedStyle(node);
        if (cs.display === "none") continue;
        node.setAttribute("data-qa-run", String(runIndex++));
        setFont(cs);
        const m = ctx.measureText(own);
        let clipOverflow: TextRun["clipOverflow"] = null;
        const clip = cs.backgroundClip === "text" || (cs as unknown as Record<string, string>).webkitBackgroundClip === "text";
        if (clip) {
          const r = node.getBoundingClientRect(); // inline box = content area + padding
          const padT = px(cs.paddingTop), padB = px(cs.paddingBottom);
          const padL = px(cs.paddingLeft), padR = px(cs.paddingRight);
          // Canvas origin = the inline start of the text (left in LTR, right in RTL); the painted
          // box starts padL (LTR) / padR (RTL) before it. Ink beyond either side is clipped.
          const rtlRun = cs.direction === "rtl";
          const startPad = rtlRun ? padR : padL;
          const endRoom = r.width - startPad;
          const behind = rtlRun ? m.actualBoundingBoxRight : m.actualBoundingBoxLeft; // ink before the origin
          const ahead = rtlRun ? m.actualBoundingBoxLeft : m.actualBoundingBoxRight; // ink after it
          const singleLine = node.getClientRects().length <= 1;
          clipOverflow = {
            top: Math.max(0, m.actualBoundingBoxAscent - (m.fontBoundingBoxAscent + padT)),
            bottom: Math.max(0, m.actualBoundingBoxDescent - (m.fontBoundingBoxDescent + padB)),
            inline: singleLine ? Math.max(0, behind - startPad, ahead - endRoom) : 0,
          };
        }
        runs.push({
          owner: id, text: own.slice(0, 80), arabic: ARABIC.test(own), marks: MARKS.test(own),
          fontSize: px(cs.fontSize), letterSpacing: px(cs.letterSpacing),
          ownerLinePitch, ownerLines,
          inkAscent: m.actualBoundingBoxAscent, inkDescent: m.actualBoundingBoxDescent,
          fontAscent: m.fontBoundingBoxAscent, fontDescent: m.fontBoundingBoxDescent,
          clipOverflow,
        });
      }
    });
    const ds = (root as HTMLElement).dataset;
    const hs = Number(ds.headlineSize);
    const hl = ds.headlineLimit;
    return {
      width: origin.width, height: origin.height, boxes, runs, lines,
      headlineSize: Number.isFinite(hs) && hs > 0 ? hs : undefined,
      headlineLimit: hl === "width" || hl === "height" || hl === "none" ? (hl as "width" | "height" | "none") : undefined,
      fit: ds.fit ? {
        ok: ds.fit === "ok", headlineLines: Number(ds.headlineLines) || 0,
        dropped: (ds.dropped ?? "").split(",").filter(Boolean),
        chipsShown: ds.chipsShown !== undefined ? Number(ds.chipsShown) : undefined,
      } : undefined,
      dir: (ds.dir === "rtl" ? "rtl" : "ltr") as Dir, lang: (ds.lang ?? "en") as Lang,
    };
  });

  // Which font files really rendered each run (catches silent fallback to a system font).
  const cdp = await page.context().newCDPSession(page);
  const fonts: TextRun["fonts"][] = measured.runs.map(() => []);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "[data-qa-run]" });
    for (const nodeId of nodeIds) {
      const { attributes } = await cdp.send("DOM.getAttributes", { nodeId });
      const i = Number(attributes[attributes.indexOf("data-qa-run") + 1]);
      const { fonts: used } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      fonts[i] = used.map((f) => ({ family: f.familyName, glyphs: f.glyphCount }));
    }
  } finally {
    await cdp.detach().catch(() => undefined);
  }
  return { ...measured, runs: measured.runs.map((r, i) => ({ ...r, fonts: fonts[i] ?? [] })) };
}
