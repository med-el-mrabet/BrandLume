"use client";

import type { CSSProperties } from "react";
import type { Theme } from "../themes/types";
import type { HeadlinePart } from "../spec";
import { Lighting } from "./light";
import { KIT_ITEMS, seeded, type KitSpec } from "./spec";
import {
  Accent, Cta, Cutout, Eyebrow, Headline, KitCanvas, Monogram, PhotoCircle, Pill, Stars,
  domainOf, fit, glassStyle, initialsOf, qa,
} from "./ui";

/**
 * Kit item templates. Every item: the style's tokens + fonts + lighting (kit/light.tsx),
 * the two-font headline with ONE accent part, glass surfaces, the accent only on accent
 * word / dots / CTA / stars.
 *
 * `attempt` (0–3) is the art director's regenerate lever: each step simplifies the item
 * (1: drop secondary copy, 2: smaller type + one more line, 3: smaller still + another line, drop decoration).
 */
export type ItemProps = { spec: KitSpec; theme: Theme; attempt: number };

const size = (id: keyof typeof KIT_ITEMS) => KIT_ITEMS[id];

/* ── Profile photo 400 / 800 ─────────────────────────────────── */

/** Lit backdrop + cutout. Eyes at 44 %, head top at 16 %, centred for LinkedIn's circle. */
export function ProfilePhoto({ spec, theme, attempt, px }: ItemProps & { px: 400 | 800 }) {
  const s = px / 396;
  return (
    <KitCanvas theme={theme} w={px} h={px} attempt={attempt} light={{
      scale: s * 0.9, scrim: "none", vignetteAt: { x: 50, y: 42 }, field: { x: 50, y: 0 },
      fx: { glowPos: { x: 50, y: 30, size: 620 }, glow2Pos: { x: 90, y: 100, size: 500 }, band: { x: 66 }, beam: { x: 78 } },
    }}>
      {spec.photo && <Cutout photo={spec.photo} head={px * 0.28} eyesX={px / 2} eyesY={px * 0.44} fillBottom={px} />}
      <span {...qa("photo", "box")} style={{ position: "absolute", left: px * 0.2, top: px * 0.12, width: px * 0.6, height: px * 0.6 }} />
    </KitCanvas>
  );
}

/* ── Featured: shared left column ────────────────────────────── */

const F = size("featured-book-call");
const FEATURED_LIGHT = (theme: Theme) => ({
  scale: 1.45, scrim: "left" as const, vignetteAt: { x: 60, y: 45 }, field: { x: 70, y: -10 },
  fx: {
    band: { x: theme.effects.lightFrom === "top" ? 60 : 56 }, beam: { x: 54 },
    glowPos: { x: 60, y: theme.effects.glowPos.y < 0 ? -15 : 110 }, glow2Pos: { x: 100, y: theme.effects.glow2Pos.y < 50 ? -20 : 110 },
  },
});

function LeftColumn({ theme, eyebrow, headline, sub, cta, cursor, attempt, width = 500, extra }: {
  theme: Theme; eyebrow: string; headline: HeadlinePart[]; sub?: string; cta?: string; cursor?: boolean;
  attempt: number; width?: number; extra?: React.ReactNode;
}) {
  const more = (attempt >= 2 ? 1 : 0) + (attempt >= 3 ? 1 : 0);
  return (
    <div data-fit-box="" style={{
      position: "absolute", left: 72, top: 64, bottom: 64, width,
      display: "flex", flexDirection: "column", justifyContent: "center", gap: 0,
    }}>
      <Eyebrow text={eyebrow} theme={theme} size={14} />
      <Headline parts={headline} theme={theme} max={62} min={[40, 40, 34, 30][Math.min(attempt, 3)]} lines={3 + more} style={{ marginTop: 18 }} />
      {sub && attempt < 1 && (
        <p {...qa("subline", "text")} {...fit(21, 17, 3, 1.4)} style={{ margin: "18px 0 0", fontSize: 21, lineHeight: 1.4, color: theme.colors.textMuted }}>{sub}</p>
      )}
      {extra}
      {cta && <div style={{ marginTop: 30 }}><Cta label={cta} theme={theme} size={18} cursor={cursor} /></div>}
    </div>
  );
}

/* ── Featured: Book a call ───────────────────────────────────── */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function FeaturedBookCall({ spec, theme, attempt }: ItemProps) {
  const b = spec.bookCall!;
  const c = theme.colors;
  const rnd = seeded(spec.seed, 1);
  const month = Math.floor(rnd() * 12);
  const firstDow = Math.floor(rnd() * 7);
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
  const open = new Set<number>();
  while (open.size < 7) open.add(8 + Math.floor(rnd() * 18));
  const selected = [...open].sort((a, z) => a - z)[2];
  const slots = ["09:30", "11:00", "14:30", "16:00"];
  const slot = Math.floor(rnd() * 3);
  const cell = 46;

  return (
    <KitCanvas theme={theme} w={F.w} h={F.h} attempt={attempt} light={FEATURED_LIGHT(theme)}>
      <LeftColumn theme={theme} attempt={attempt} eyebrow={`1:1 call · ${b.duration}`} headline={b.headline}
        sub={b.subline} cta={b.cta} cursor />

      {/* Glass calendar card */}
      <div {...qa("card", "box")} style={{
        ...glassStyle(theme, 28), position: "absolute", right: 64, top: 56, width: 430, bottom: 56,
        padding: "26px 28px", display: "flex", flexDirection: "column",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <PhotoCircle photo={spec.photo} theme={theme} size={58} initials={initialsOf(spec.person.name)} />
          <div style={{ minWidth: 0 }}>
            <div {...qa("name", "text")} style={{ fontSize: 18, fontWeight: 650, letterSpacing: "-0.02em" }}>{spec.person.name}</div>
            <div {...qa("meta", "text")} style={{ fontSize: 13.5, color: c.textMuted, marginTop: 3 }}>{b.duration} · Video call</div>
          </div>
        </div>
        <div style={{ height: 1, background: theme.glass.border, margin: "20px 0 16px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span {...qa("month", "text")} style={{ fontSize: 16, fontWeight: 600 }}>{MONTHS[month]}</span>
          <span style={{ fontSize: 15, color: c.textSubtle, letterSpacing: "0.3em" }}>‹ ›</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(7, ${cell}px)`, justifyContent: "space-between", marginTop: 10, rowGap: 2 }}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} style={{ textAlign: "center", fontSize: 11.5, fontWeight: 600, color: c.textSubtle, letterSpacing: "0.08em", height: 22 }}>{d}</span>
          ))}
          {Array.from({ length: firstDow }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => i + 1).slice(0, 42 - firstDow - (firstDow + days > 35 ? 0 : 7)).map((d) => {
            const isSel = d === selected, isOpen = open.has(d);
            return (
              <span key={d} style={{
                height: 34, display: "grid", placeItems: "center", fontSize: 14, borderRadius: 999,
                width: 34, justifySelf: "center",
                fontWeight: isSel ? 700 : isOpen ? 600 : 400,
                color: isSel ? c.onAccent : isOpen ? c.text : c.textSubtle,
                opacity: isSel || isOpen ? 1 : 0.55,
                background: isSel ? `linear-gradient(180deg, ${c.accentLight} -40%, ${c.accent} 60%)` : isOpen ? theme.glass.fill : undefined,
                border: isOpen && !isSel ? `1px solid ${theme.glass.border}` : "1px solid transparent",
              }}>{d}</span>
            );
          })}
        </div>
        <div style={{ flex: 1 }} />
        {attempt < 3 && (
          <div style={{ display: "flex", gap: 8 }}>
            {slots.slice(0, 3).map((t, i) => (
              <span key={t} {...qa("slot", "box")} style={{
                flex: 1, height: 38, display: "grid", placeItems: "center", borderRadius: 12, fontSize: 14, fontWeight: 600,
                border: `1px solid ${i === slot ? c.accent : theme.glass.border}`, color: i === slot ? c.accentLight : c.textMuted,
                background: i === slot ? `${c.accent}1f` : theme.glass.fill,
              }}>{t}</span>
            ))}
          </div>
        )}
      </div>
    </KitCanvas>
  );
}

/* ── Featured: Visit my website ──────────────────────────────── */

export function FeaturedWebsite({ spec, theme, attempt }: ItemProps) {
  const w = spec.website!;
  const c = theme.colors;
  const domain = domainOf(spec.person.website);
  const headline = w.headline ?? [{ t: "See how I" }, { t: "work", accent: true }];
  return (
    <KitCanvas theme={theme} w={F.w} h={F.h} attempt={attempt} light={FEATURED_LIGHT(theme)}>
      <LeftColumn theme={theme} attempt={attempt} eyebrow="Visit my website" headline={headline} width={430}
        cta={w.cta} cursor extra={
          <div {...qa("domain", "text")} style={{ marginTop: 16, fontSize: 19, color: c.textMuted, letterSpacing: "-0.01em" }}>{domain}</div>
        } />
      {/* Browser window: bleeds off the right/bottom edge like the references. */}
      <div style={{
        ...glassStyle(theme, 18), position: "absolute", left: 560, top: 74, width: 720, height: 600,
        overflow: "hidden", boxShadow: `0 40px 120px -30px rgba(0,0,0,.75), 0 0 0 1px ${theme.glass.border}`,
        background: `linear-gradient(180deg, ${c.baseTo}ee, ${c.baseFrom}ee)`,
      }}>
        <div style={{ height: 46, display: "flex", alignItems: "center", gap: 8, padding: "0 18px", borderBottom: `1px solid ${theme.glass.border}` }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((col) => <span key={col} style={{ width: 12, height: 12, borderRadius: 99, background: col, opacity: 0.85 }} />)}
          <span {...qa("url", "box")} style={{
            marginLeft: 18, height: 28, flex: "0 1 360px", borderRadius: 8, background: "rgba(255,255,255,.07)",
            display: "flex", alignItems: "center", gap: 8, padding: "0 12px", fontSize: 13.5, color: c.textMuted,
          }}>
            <svg width="11" height="13" viewBox="0 0 11 13"><rect x="1" y="5.5" width="9" height="7" rx="1.5" fill="currentColor" /><path d="M3 5.5V4a2.5 2.5 0 0 1 5 0v1.5" stroke="currentColor" strokeWidth="1.4" fill="none" /></svg>
            {domain}
          </span>
        </div>
        {w.screenshot
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={w.screenshot} alt="" style={{ display: "block", width: "100%", height: "calc(100% - 46px)", objectFit: "cover", objectPosition: "top" }} />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", color: c.textSubtle }}>{domain}</div>}
      </div>
    </KitCanvas>
  );
}

/* ── Featured: Testimonial ───────────────────────────────────── */

export function FeaturedTestimonial({ spec, theme, attempt }: ItemProps) {
  const t = spec.testimonial!;
  const c = theme.colors;
  return (
    <KitCanvas theme={theme} w={F.w} h={F.h} attempt={attempt} light={{
      ...FEATURED_LIGHT(theme), scrim: "none", vignetteAt: { x: 50, y: 50 },
      fx: { ...FEATURED_LIGHT(theme).fx, band: { x: 18 }, beam: { x: 16 } },
    }}>
      <div data-fit-box="" {...qa("card", "box")} style={{
        ...glassStyle(theme, 32), position: "absolute", left: 150, right: 72, top: 64, bottom: 64,
        padding: "44px 56px 40px 64px", display: "flex", flexDirection: "column",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Stars rating={t.rating} theme={theme} size={24} />
          <span {...qa("eyebrow", "text")} style={{ fontSize: 13, fontWeight: 600, letterSpacing: "0.2em", textTransform: "uppercase", color: c.textSubtle }}>Client review</span>
        </div>
        <p {...qa("quote", "text")} {...fit(34, attempt >= 2 ? 20 : 23, attempt >= 2 ? 6 : 5, 1.32)} style={{
          margin: "26px 0 0", fontSize: 34, lineHeight: 1.32, fontWeight: 500, letterSpacing: "-0.02em", color: c.text,
          textWrap: "pretty",
        }}>“{t.quote}”</p>
        <div style={{ flex: 1, minHeight: 18 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {t.authorPhoto
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={t.authorPhoto} alt="" {...qa("photo", "box")} style={{ width: 56, height: 56, borderRadius: 99, objectFit: "cover", boxShadow: `0 0 0 2px ${c.accentLight}55` }} />
            : <PhotoCircle theme={theme} size={56} initials={initialsOf(t.author)} />}
          <div>
            <div {...qa("name", "text")} style={{ fontSize: 19, fontWeight: 650, letterSpacing: "-0.02em" }}>{t.author}</div>
            {t.authorRole && <div {...qa("meta", "text")} style={{ fontSize: 15, color: c.textSubtle, marginTop: 3 }}>{t.authorRole}</div>}
          </div>
        </div>
      </div>
      {/* Huge serif quote mark in the light, left of the card. */}
      <span style={{
        position: "absolute", left: 52, top: 18, fontFamily: theme.fonts.serif, fontStyle: "italic", fontSize: 300, lineHeight: 1,
        background: `linear-gradient(160deg, ${c.accentLight}, ${c.accent})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      }}>“</span>
      {attempt < 3 && (
        <div style={{ position: "absolute", left: 64, bottom: 64, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <Monogram name={spec.person.name} theme={theme} size={52} />
        </div>
      )}
    </KitCanvas>
  );
}

/* ── Featured: Download my guide ─────────────────────────────── */

function titleParts(title: string, accent?: string): HeadlinePart[] {
  if (!accent || !title.includes(accent)) return [{ t: title }];
  const [a, ...rest] = title.split(accent);
  const b = rest.join(accent);
  return [a.trim() && { t: a.trim() }, { t: accent, accent: true }, b.trim() && { t: b.trim() }].filter(Boolean) as HeadlinePart[];
}

export function FeaturedGuide({ spec, theme, attempt }: ItemProps) {
  const g = spec.guide!;
  const c = theme.colors;
  const parts = titleParts(g.title, g.accent);
  const W = 300, H = 410, D = 34;
  return (
    <KitCanvas theme={theme} w={F.w} h={F.h} attempt={attempt} light={FEATURED_LIGHT(theme)}>
      <LeftColumn theme={theme} attempt={attempt} eyebrow={g.kicker} headline={parts} sub={g.subtitle} cta={g.cta} cursor width={540} />
      {/* Book: cover (lit like the banner) + spine + page block, in perspective. */}
      <div style={{ position: "absolute", left: 790, top: 100, width: W, height: H, perspective: 1400 }}>
        <div style={{ position: "absolute", left: 30, right: -40, bottom: -36, height: 50, background: "radial-gradient(closest-side, rgba(0,0,0,.65), transparent)", filter: "blur(8px)" }} />
        <div style={{ position: "relative", width: W, height: H, transformStyle: "preserve-3d", transform: "rotateY(-24deg) rotateX(4deg)" }}>
          {/* pages */}
          <div style={{
            position: "absolute", right: 0, top: 6, width: D, height: H - 12, transformOrigin: "right", transform: "rotateY(-90deg) translateX(100%)",
            background: "repeating-linear-gradient(90deg, #f3efe6 0 2px, #d9d3c6 2px 3px)",
          }} />
          {/* cover */}
          <div {...qa("book", "box")} style={{
            position: "absolute", inset: 0, borderRadius: "4px 10px 10px 4px", overflow: "hidden", isolation: "isolate",
            background: `linear-gradient(115deg, ${c.baseFrom}, ${c.baseTo})`,
            boxShadow: `inset 6px 0 10px -4px rgba(0,0,0,.6), inset -1px 0 0 ${c.accentLight}33, 0 30px 60px -20px rgba(0,0,0,.7)`,
          }}>
            <Lighting theme={theme} scale={0.55} scrim="bottom" vignetteAt={{ x: 50, y: 30 }} field={{ x: 50, y: 0 }}
              fx={{ band: { x: 70 }, beam: { x: 76 }, glowPos: { x: 60, y: theme.effects.lightFrom === "top" ? -10 : 105, size: 500 }, glow2Pos: { x: 10, y: 10, size: 400 } }} />
            <div style={{ position: "absolute", inset: "30px 26px 26px 34px", display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.24em", textTransform: "uppercase", color: c.textSubtle }}>{g.kicker}</span>
              <div style={{ marginTop: 18, fontSize: 36, lineHeight: 1.02, fontWeight: theme.fonts.headlineWeight, letterSpacing: `${theme.fonts.headlineTracking}em`, color: c.text, textWrap: "balance" }}>
                {parts.map((p, i) => <span key={i}>{i > 0 && " "}{p.accent ? <Accent theme={theme} repeat>{p.t}</Accent> : p.t}</span>)}
              </div>
              <div style={{ flex: 1 }} />
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Monogram name={spec.person.name} theme={theme} size={30} />
                <span style={{ fontSize: 12.5, fontWeight: 600, color: c.textMuted }}>{spec.person.name}</span>
              </div>
            </div>
            {/* spine crease + sheen */}
            <div style={{ position: "absolute", left: 12, top: 0, bottom: 0, width: 2, background: "rgba(255,255,255,.08)" }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, rgba(255,255,255,.12) 0%, transparent 30%)" }} />
          </div>
        </div>
      </div>
    </KitCanvas>
  );
}

/* ── Posts 1080×1350 ─────────────────────────────────────────── */

const P = size("post-quote");
const POST_LIGHT = (theme: Theme) => ({
  scale: 2.3, scrim: "none" as const, vignetteAt: { x: 50, y: 40 }, field: { x: 55, y: 20 },
  fx: {
    band: { x: 72 }, beam: { x: 76 },
    glowPos: { x: 70, y: theme.effects.lightFrom === "top" ? -5 : 100 },
    glow2Pos: { x: 10, y: theme.effects.lightFrom === "top" ? 100 : 0 },
  },
});

function PostHeader({ spec, theme }: { spec: KitSpec; theme: Theme }) {
  return (
    <div style={{ position: "absolute", left: 88, right: 88, top: 84, display: "flex", alignItems: "center", gap: 18 }}>
      <PhotoCircle photo={spec.photo} theme={theme} size={76} initials={initialsOf(spec.person.name)} />
      <div>
        <div {...qa("name", "text")} style={{ fontSize: 28, fontWeight: 650, letterSpacing: "-0.02em" }}>{spec.person.name}</div>
        <div {...qa("meta", "text")} style={{ fontSize: 21, color: theme.colors.textSubtle, marginTop: 4 }}>{spec.person.role}</div>
      </div>
    </div>
  );
}

export function PostQuote({ spec, theme, attempt }: ItemProps) {
  const q = spec.posts.quote!;
  const c = theme.colors;
  return (
    <KitCanvas theme={theme} w={P.w} h={P.h} attempt={attempt} light={POST_LIGHT(theme)}>
      <PostHeader spec={spec} theme={theme} />
      <div data-fit-box="" style={{ position: "absolute", left: 88, right: 88, top: 230, bottom: 200, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <span style={{
          display: "block", fontFamily: theme.fonts.serif, fontStyle: "italic", fontSize: 260, lineHeight: 1, height: 150, marginTop: -20,
          background: `linear-gradient(160deg, ${c.accentLight}, ${c.accent})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
        }}>“</span>
        <Headline parts={q.text} theme={theme} max={104} min={attempt >= 2 ? 48 : 56} lines={6 + (attempt >= 2 ? 1 : 0)} lh={1.06} role="quote" style={{ marginTop: 18 }} />
        {q.attribution && attempt < 1 && (
          <div {...qa("attribution", "text")} style={{ marginTop: 40, fontSize: 26, color: c.textMuted, display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ width: 40, height: 2, background: c.accent }} />{q.attribution}
          </div>
        )}
      </div>
      <Footer spec={spec} theme={theme} />
    </KitCanvas>
  );
}

function Footer({ spec, theme }: { spec: KitSpec; theme: Theme }) {
  const c = theme.colors;
  const domain = domainOf(spec.person.website);
  return (
    <div style={{ position: "absolute", left: 88, right: 88, bottom: 84, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <Monogram name={spec.person.name} theme={theme} size={60} />
      {domain && <Pill label={domain} theme={theme} size={20} role="domain" />}
    </div>
  );
}

export function PostAnnouncement({ spec, theme, attempt }: ItemProps) {
  const a = spec.posts.announcement!;
  const c = theme.colors;
  const photo = spec.photo;
  return (
    <KitCanvas theme={theme} w={P.w} h={P.h} attempt={attempt} light={{ ...POST_LIGHT(theme), scrim: "none" }}>
      {/* The person stands in the light, bottom right; text keeps to the upper left. */}
      {photo && <Cutout photo={photo} head={250} eyesX={790} eyesY={930} fillBottom={P.h} />}
      <div style={{ position: "absolute", left: 88, right: 88, top: 84, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Pill label={a.kicker} theme={theme} size={22} role="kicker" />
        {a.date && <Pill label={a.date} theme={theme} size={20} role="date" />}
      </div>
      <div data-fit-box="" style={{ position: "absolute", left: 88, right: photo ? 300 : 88, top: 200, bottom: photo ? 560 : 300, display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
        <Headline parts={a.headline} theme={theme} max={104} min={attempt >= 2 ? 54 : 62} lines={4 + (attempt >= 2 ? 1 : 0)} lh={1.02} />
        {a.body && attempt < 1 && (
          <p {...qa("subline", "text")} {...fit(30, 24, 5, 1.4)} style={{ margin: "32px 0 0", fontSize: 30, lineHeight: 1.4, color: c.textMuted }}>{a.body}</p>
        )}
      </div>
      <div style={{ position: "absolute", left: 88, bottom: 88, display: "flex", flexDirection: "column", gap: 26, alignItems: "flex-start" }}>
        {a.cta && <Cta label={a.cta} theme={theme} size={28} />}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Monogram name={spec.person.name} theme={theme} size={52} />
          <div>
            <div {...qa("name", "text")} style={{ fontSize: 24, fontWeight: 650, letterSpacing: "-0.02em" }}>{spec.person.name}</div>
            <div {...qa("meta", "text")} style={{ fontSize: 19, color: c.textSubtle, marginTop: 2 }}>{spec.person.role}</div>
          </div>
        </div>
      </div>
    </KitCanvas>
  );
}

/* ── Video-call background 1920×1080 ─────────────────────────── */

/** The person sits in the middle: keep x 28–72 %, y > 18 % free of anything readable. */
export const VIDEO_CLEAR_ZONE = { x: 0.28 * 1920, y: 0.18 * 1080, w: 0.44 * 1920, h: 0.82 * 1080 };

export function VideoBackground({ spec, theme, attempt }: ItemProps) {
  const c = theme.colors;
  const V = size("video-background");
  const domain = domainOf(spec.person.website);
  return (
    <KitCanvas theme={theme} w={V.w} h={V.h} attempt={attempt} light={{
      scale: 2.6, scrim: "none", vignetteAt: { x: 50, y: 45 }, field: { x: 50, y: 5 },
      fx: { band: { x: 50 }, beam: { x: 62 }, glowPos: { x: 50, y: theme.effects.lightFrom === "top" ? -10 : 105 }, glow2Pos: { x: 95, y: 0 } },
    }}>
      <div style={{ position: "absolute", left: 96, top: 88, display: "flex", alignItems: "center", gap: 22 }}>
        <Monogram name={spec.person.name} theme={theme} size={76} />
        <div>
          <div {...qa("name", "text")} style={{ fontSize: 34, fontWeight: 650, letterSpacing: "-0.025em" }}>{spec.person.name}</div>
          <div {...qa("meta", "text")} style={{ fontSize: 23, color: c.textSubtle, marginTop: 4 }}>{spec.person.role}{spec.person.company ? ` · ${spec.person.company}` : ""}</div>
        </div>
      </div>
      {domain && attempt < 3 && (
        <div style={{ position: "absolute", right: 96, top: 100 }}><Pill label={domain} theme={theme} size={22} role="domain" /></div>
      )}
      {/* One line of the banner's promise, bottom-right (outside the person zone). */}
      {attempt < 1 && (
        <div style={{ position: "absolute", right: 96, bottom: 92, width: 430, textAlign: "right" }}>
          <Headline parts={spec.banner.headline} theme={theme} max={40} min={28} lines={3} style={{ textWrap: "balance" }} />
        </div>
      )}
    </KitCanvas>
  );
}

export function ItemNotAvailable({ style }: { style?: CSSProperties }) {
  return <div style={{ padding: 24, color: "#f66", ...style }}>This item needs content the spec does not provide.</div>;
}
