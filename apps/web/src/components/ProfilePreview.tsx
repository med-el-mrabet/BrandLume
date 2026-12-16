"use client";

/**
 * Generic profile-page mockups that show a banner + profile photo the way LinkedIn displays
 * them — same geometry, no LinkedIn logo, colours or branding. All dimensions come from
 * LINKEDIN / HIDDEN_ZONES in @banner/templates, the same numbers the renderer's safe-zone
 * check uses, so what the overlay shows is exactly what the check enforces.
 */
import * as React from "react";
import type { CSSProperties, ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  BANNER_H, BANNER_W, hiddenZones, LINKEDIN, MOBILE_CROP_X, MOBILE_SCALE, type Dir, type HiddenZone,
} from "@banner/templates";

export type PreviewMode = "desktop" | "mobile";

export type ProfilePreviewProps = {
  /** Any 1584×396 node: the live <Banner/> or an <img> of a rendered PNG. */
  banner: ReactNode;
  /** Profile photo (square). Falls back to an initials placeholder. */
  photoSrc?: string;
  /** Live profile-photo artboard instead of an image: called with the circle's inner size (px). */
  photoArt?: (px: number) => ReactNode;
  name?: string;
  headline?: string;
  location?: string;
  mode: PreviewMode;
  /** Draw every area LinkedIn hides (profile photos + mobile crop) in red. */
  showSafeZones?: boolean;
  /**
   * Direction of the VIEWER's profile interface. RTL (e.g. Arabic UI) mirrors the page: the
   * profile photo sits on the right. Default "ltr".
   */
  viewerDir?: Dir;
};

type Resolved = ProfilePreviewProps & { name: string; headline: string; location: string; zones: HiddenZone[]; viewerDir: Dir };

const INK = "#1d2226";
const MUTED = "#5e6670";
const LINE = "#dfe2e6";
const SKELETON = "#e9ecef";
const PRIMARY = "#2f3b4c"; // neutral slate, deliberately not any network's brand colour

/** Scales a 1584×396 node to `scale` without affecting its internal layout/fitting. */
function ScaledBanner({ children, scale, style }: { children: ReactNode; scale: number; style?: CSSProperties }) {
  return (
    // dir="ltr": banner geometry is physical (the banner sets its own dir inside).
    <div dir="ltr" style={{ width: BANNER_W * scale, height: BANNER_H * scale, position: "relative", ...style }}>
      <div style={{ width: BANNER_W, height: BANNER_H, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", left: 0, top: 0 }}>
        {children}
      </div>
    </div>
  );
}

/** Red hidden-zone shapes in banner px; place inside a ScaledBanner. */
function ZonesOverlay({ zones, labels = true }: { zones: HiddenZone[]; labels?: boolean }) {
  return (
    <div style={{ position: "absolute", inset: 0, width: BANNER_W, height: BANNER_H, overflow: "hidden", pointerEvents: "none" }}>
      {zones.map((z) => {
        const box: CSSProperties = z.shape === "circle"
          ? { left: z.cx - z.r, top: z.cy - z.r, width: z.r * 2, height: z.r * 2, borderRadius: "50%" }
          : { left: z.x, top: z.y, width: z.w, height: z.h };
        return (
          <div key={z.id} title={z.label} style={{
            position: "absolute", ...box, background: "rgba(239,35,35,.28)",
            border: "4px dashed rgba(239,35,35,.95)", boxSizing: "border-box",
          }}>
            {/* Circles are self-evident (the avatar sits there) and their labels collide when scaled down. */}
            {labels && z.shape === "rect" && (
              <span style={{
                position: "absolute", left: "50%", top: "50%",
                transform: "translate(-50%,-50%)", whiteSpace: "nowrap", font: "600 22px/1 var(--font-geist), sans-serif",
                color: "#fff", background: "rgba(200,20,20,.85)", padding: "6px 10px", borderRadius: 6,
                writingMode: "vertical-rl",
              }}>{z.label}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Avatar({ src, name, size, ring, art }: { src?: string; name: string; size: number; ring: number; art?: (px: number) => ReactNode }) {
  if (art) {
    return (
      <div style={{ width: size, height: size, borderRadius: "50%", background: "#fff", padding: ring, boxSizing: "border-box", boxShadow: "0 1px 2px rgba(0,0,0,.08)" }}>
        <div style={{ width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", position: "relative" }}>{art(size - ring * 2)}</div>
      </div>
    );
  }
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: "#fff", padding: ring, boxSizing: "border-box",
      boxShadow: "0 1px 2px rgba(0,0,0,.08)",
    }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover", display: "block" }} />
      ) : (
        <div style={{
          width: "100%", height: "100%", borderRadius: "50%", display: "grid", placeItems: "center",
          background: "linear-gradient(140deg, #c9d1db, #9aa6b4)", color: "#fff",
          font: `600 ${size * 0.3}px/1 var(--font-geist), sans-serif`,
        }}>{initials}</div>
      )}
    </div>
  );
}

function Bar({ w, h = 10, style }: { w: number | string; h?: number; style?: CSSProperties }) {
  return <div style={{ width: w, height: h, borderRadius: h, background: SKELETON, ...style }} />;
}

function Button({ children, primary, small }: { children: ReactNode; primary?: boolean; small?: boolean }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", height: small ? 30 : 32, padding: small ? "0 14px" : "0 16px",
      borderRadius: 999, fontSize: small ? 14 : 15, fontWeight: 600,
      background: primary ? PRIMARY : "transparent", color: primary ? "#fff" : PRIMARY,
      border: `1px solid ${PRIMARY}`,
    }}>{children}</span>
  );
}

/* ── Desktop ─────────────────────────────────────────────────── */

function DesktopProfile(p: Resolved) {
  const t = useTranslations("profile");
  const d = LINKEDIN.desktop;
  const scale = d.cardWidth / BANNER_W;
  return (
    <div dir={p.viewerDir} style={{ background: "#eef0f3", padding: 24, borderRadius: 12, display: "flex", gap: 24, alignItems: "flex-start", width: "fit-content" }}>
      <div style={{ width: d.cardWidth, display: "flex", flexDirection: "column", gap: 8 }}>
        <section style={{
          position: "relative", background: "#fff", borderRadius: d.cardRadius, overflow: "hidden",
          boxShadow: `0 0 0 1px ${LINE}`,
        }}>
          <ScaledBanner scale={scale}>{p.banner}</ScaledBanner>
          <div style={{ position: "absolute", insetInlineStart: d.photo.left, top: d.photo.top, zIndex: 1 }}>
            <Avatar src={p.photoSrc} art={p.photoArt} name={p.name} size={d.photo.size} ring={d.photo.ring} />
          </div>
          {/* Above the photo, so the covered area stays visible. */}
          {p.showSafeZones && (
            <ScaledBanner scale={scale} style={{ position: "absolute", left: 0, top: 0, zIndex: 2 }}><ZonesOverlay zones={p.zones} /></ScaledBanner>
          )}
          <div style={{ padding: "0 24px 20px", marginTop: d.photo.top + d.photo.size - BANNER_H * scale + 12, color: INK }}>
            <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.25 }}>{p.name}</div>
            <div style={{ fontSize: 16, lineHeight: 1.4, marginTop: 2 }}>{p.headline}</div>
            <div style={{ fontSize: 14, color: MUTED, marginTop: 6 }}>{p.location} · <span style={{ color: PRIMARY, fontWeight: 600 }}>{t("contactInfo")}</span></div>
            <div style={{ fontSize: 14, color: PRIMARY, fontWeight: 600, marginTop: 6 }}>{t("connections")}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <Button primary>{t("connect")}</Button><Button>{t("message")}</Button><Button>{t("more")}</Button>
            </div>
          </div>
        </section>
        <section style={{ background: "#fff", borderRadius: d.cardRadius, boxShadow: `0 0 0 1px ${LINE}`, padding: 24 }}>
          <Bar w={80} h={14} />
          <Bar w="92%" style={{ marginTop: 16 }} /><Bar w="86%" style={{ marginTop: 10 }} /><Bar w="60%" style={{ marginTop: 10 }} />
        </section>
      </div>
      <aside style={{ width: 300, display: "flex", flexDirection: "column", gap: 8 }}>
        {[0, 1].map((i) => (
          <div key={i} style={{ background: "#fff", borderRadius: d.cardRadius, boxShadow: `0 0 0 1px ${LINE}`, padding: 16 }}>
            <Bar w={120} h={12} />
            {[0, 1, 2].map((j) => (
              <div key={j} style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14 }}>
                <div style={{ width: 40, height: 40, borderRadius: "50%", background: SKELETON }} />
                <div style={{ flex: 1 }}><Bar w="70%" /><Bar w="45%" h={8} style={{ marginTop: 6 }} /></div>
              </div>
            ))}
          </div>
        ))}
      </aside>
    </div>
  );
}

/* ── Mobile ──────────────────────────────────────────────────── */

const STATUS_H = 50;
/** Status bar + app bar: where the banner starts on the phone screen. */
const APP_BAR_H = STATUS_H + 48;

function MobileProfile(p: Resolved) {
  const t = useTranslations("profile");
  const m = LINKEDIN.mobile;
  const scale = 1 / MOBILE_SCALE; // banner px → phone px
  return (
    <div dir={p.viewerDir} style={{ display: "flex", gap: 40, alignItems: "flex-start", flexWrap: "wrap" }}>
      <FitWidth width={m.screenWidth + 24} height={780 + 24}>
      <div style={{
        width: m.screenWidth + 24, padding: 12, borderRadius: 52, background: "#14171b",
        boxShadow: "0 30px 60px -20px rgba(0,0,0,.5)",
      }}>
        <div style={{ width: m.screenWidth, height: 780, borderRadius: 40, overflow: "hidden", background: "#fff", color: INK, position: "relative" }}>
          {/* status + app bar (generic) */}
          <div style={{ height: STATUS_H, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", fontSize: 15, fontWeight: 600 }}>
            <span>9:41</span><span style={{ width: 120, height: 30, borderRadius: 20, background: "#14171b" }} /><span>●●●</span>
          </div>
          <div style={{ height: APP_BAR_H - STATUS_H, display: "flex", alignItems: "center", gap: 12, padding: "0 16px", borderBottom: `1px solid ${LINE}` }}>
            <span style={{ fontSize: 20 }}>{p.viewerDir === "rtl" ? "→" : "←"}</span><Bar w="100%" h={32} style={{ borderRadius: 6 }} />
          </div>
          {/* banner: full-bleed, centred, sides cropped */}
          <div style={{ position: "relative", width: m.screenWidth, height: m.bannerHeight, overflow: "hidden" }}>
            <ScaledBanner scale={scale} style={{ position: "absolute", left: -MOBILE_CROP_X * scale, top: 0 }}>
              {p.banner}
            </ScaledBanner>
          </div>
          <div style={{ position: "absolute", insetInlineStart: m.photo.left, top: APP_BAR_H + m.photo.top, zIndex: 1 }}>
            <Avatar src={p.photoSrc} art={p.photoArt} name={p.name} size={m.photo.size} ring={m.photo.ring} />
          </div>
          {p.showSafeZones && (
            <div style={{ position: "absolute", left: 0, top: APP_BAR_H, width: m.screenWidth, height: m.bannerHeight, overflow: "hidden", zIndex: 2 }}>
              <ScaledBanner scale={scale} style={{ position: "absolute", left: -MOBILE_CROP_X * scale, top: 0 }}>
                <ZonesOverlay zones={p.zones} labels={false} />
              </ScaledBanner>
            </div>
          )}
          <div style={{ padding: "0 16px", marginTop: m.photo.top + m.photo.size - m.bannerHeight + 12 }}>
            <div style={{ fontSize: 22, fontWeight: 600 }}>{p.name}</div>
            <div style={{ fontSize: 15, lineHeight: 1.4, marginTop: 2 }}>{p.headline}</div>
            <div style={{ fontSize: 13, color: MUTED, marginTop: 6 }}>{p.location}</div>
            <div style={{ fontSize: 13, color: PRIMARY, fontWeight: 600, marginTop: 4 }}>{t("connections")}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <Button primary small>{t("connect")}</Button><Button small>{t("message")}</Button>
            </div>
          </div>
          <div style={{ height: 8, background: "#eef0f3", marginTop: 20 }} />
          <div style={{ padding: 16 }}>
            <Bar w={80} h={14} /><Bar w="94%" style={{ marginTop: 14 }} /><Bar w="80%" style={{ marginTop: 10 }} /><Bar w="55%" style={{ marginTop: 10 }} />
          </div>
        </div>
      </div>
      </FitWidth>
      {p.showSafeZones && (
        <figure style={{ margin: 0, width: 520, maxWidth: "100%" }}>
          <figcaption style={{ fontSize: 13, color: "#c4cad3", marginBottom: 8 }}>
            {t("fullBanner")}
          </figcaption>
          <FitWidth width={520} height={520 / 4}>
            <ScaledBanner scale={520 / BANNER_W} style={{ borderRadius: 6, overflow: "hidden" }}>
              {p.banner}
              <ZonesOverlay zones={p.zones} />
            </ScaledBanner>
          </FitWidth>
        </figure>
      )}
    </div>
  );
}

export function ProfilePreview(props: ProfilePreviewProps) {
  const t = useTranslations("profile");
  const viewerDir = props.viewerDir ?? "ltr";
  const p: Resolved = {
    ...props,
    viewerDir,
    zones: hiddenZones(viewerDir),
    name: props.name ?? t("name"),
    headline: props.headline ?? t("headline"),
    location: props.location ?? t("location"),
  };
  return p.mode === "desktop" ? <DesktopProfile {...p} /> : <MobileProfile {...p} />;
}

/** Scales a fixed-size mock down (never up) to fit narrow screens, keeping its box size right. */
function FitWidth({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [k, setK] = React.useState(1);
  React.useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const fit = () => setK(Math.min(1, el.clientWidth / width));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} style={{ width: width * k, height: height * k, flex: "none" }}>
      <div style={{ width, transform: k < 1 ? `scale(${k})` : undefined, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
}
