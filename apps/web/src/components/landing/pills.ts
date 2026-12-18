/**
 * Landing pill buttons. Colours come from the landing tokens (globals.css, `.landing-night`), so they
 * follow the light/dark switch: primary = white on dark / ink on light, glass = the blue second
 * action, quiet = the header's secondary button.
 */
export const PILL = {
  primary: "rounded-full! border-0 bg-(--pill-primary-bg) text-(--pill-primary-fg) shadow-(--pill-primary-shadow) hover:bg-(--pill-primary-hover)",
  glass: "rounded-full! border border-(--pill-glass-line) bg-(--pill-glass-bg) text-(--pill-glass-fg) backdrop-blur-md hover:border-(--pill-glass-line-hover) hover:bg-(--pill-glass-hover)",
  quiet: "rounded-full! border border-(--pill-quiet-line) bg-(--pill-quiet-bg) text-(--pill-quiet-fg) hover:bg-(--pill-quiet-hover)",
} as const;
