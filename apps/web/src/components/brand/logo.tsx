import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LOCKUP, LOGO_THEMES, MARK, WORDMARK } from "./logo-geometry";

export type LogoVariant = "lockup" | "mark" | "wordmark";
export type LogoTheme = "light" | "dark" | "mono-dark" | "mono-white" | "auto";

/** "auto" follows the app's light/dark theme through CSS variables (globals.css, --logo-*). */
const AUTO = { circle: "var(--logo-circle)", bar: "var(--logo-bar)", brand: "var(--logo-brand)", lume: "var(--logo-lume)" };

const BOX = {
  lockup: { x: 0, y: 0, w: LOCKUP.w, h: LOCKUP.h },
  mark: { x: MARK.tight.x, y: MARK.tight.y, w: MARK.tight.w, h: MARK.tight.h },
  wordmark: { x: 0, y: 0, w: WORDMARK.w, h: WORDMARK.h },
} as const;

/** Width ÷ height of each variant: lets callers reserve the exact space (no layout shift). */
export const LOGO_RATIO = { lockup: LOCKUP.w / LOCKUP.h, mark: MARK.tight.w / MARK.tight.h, wordmark: WORDMARK.w / WORDMARK.h } as const;

/**
 * Clear space around the lockup = the circle's diameter. For a lockup `height` px tall that is
 * this many px (the same ratio applies to the other variants).
 */
export const logoClearSpace = (height: number) => (height * LOCKUP.clear) / LOCKUP.h;

type Props = {
  variant?: LogoVariant;
  theme?: LogoTheme;
  /** Rendered height in px; the width follows the artwork's ratio. Never stretch the logo. */
  height?: number;
  className?: string;
  /** Wrap the logo in a locale-aware link (the header uses "/"). */
  href?: string;
  /** Accessible name of the link when `href` is set (the logo itself is always "BrandLume"). */
  linkLabel?: string;
  /** Hide from assistive tech when the name is already spoken next to it. */
  decorative?: boolean;
};

/**
 * The BrandLume logo, inline SVG (crisp at every size, themeable). Exact artwork from
 * scripts/brand/build.mjs: never redraw it, never stretch it, keep its clear space.
 */
export function Logo({ variant = "lockup", theme = "auto", height = 24, className, href, linkLabel, decorative = false }: Props) {
  const c = theme === "auto" ? AUTO : LOGO_THEMES[theme];
  const box = BOX[variant];
  const width = Math.round(height * LOGO_RATIO[variant] * 100) / 100;
  const mark = (
    <>
      <circle cx={MARK.circle.cx} cy={MARK.circle.cy} r={MARK.circle.r} fill={c.circle} />
      <rect x={MARK.bar.x} y={MARK.bar.y} width={MARK.bar.width} height={MARK.bar.height} rx={MARK.bar.rx} fill={c.bar} />
    </>
  );
  const svg = (
    <svg
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      width={width}
      height={height}
      className={cn("block shrink-0", className)}
      {...(decorative ? { "aria-hidden": true, focusable: false } : { role: "img", "aria-label": "BrandLume" })}
    >
      {variant === "mark" && mark}
      {variant === "wordmark" && (
        <>
          <path fill={c.brand} d={WORDMARK.brand} />
          <path fill={c.lume} d={WORDMARK.lume} />
        </>
      )}
      {variant === "lockup" && (
        <>
          <g transform={LOCKUP.markTransform}>{mark}</g>
          <path fill={c.brand} d={LOCKUP.brand} />
          <path fill={c.lume} d={LOCKUP.lume} />
        </>
      )}
    </svg>
  );
  if (!href) return svg;
  return (
    <Link href={href} aria-label={linkLabel} className="inline-flex rounded-md">
      {svg}
    </Link>
  );
}
