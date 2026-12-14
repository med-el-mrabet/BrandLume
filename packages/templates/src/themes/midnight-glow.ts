import type { Theme } from "./types";

export const midnightGlow: Theme = {
  id: "midnight-glow",
  name: "Midnight Glow",
  description: "Navy to electric blue, lit by a single diagonal beam.",
  goodFor: ["Tech", "Data", "SaaS", "Logistics"],

  colors: {
    baseFrom: "#02041a",
    baseTo: "#0a1a6e",
    glow: "#2e55ff",
    glow2: "#1631b8",
    accent: "#5b8cff",
    accentLight: "#c3d6ff",
    streak: "#c3d6ff",
    onAccent: "#050b1f",
    text: "#f3f6ff",
    textMuted: "rgba(226, 234, 255, 0.72)",
    textSubtle: "rgba(206, 220, 255, 0.52)",
  },

  fonts: {
    sans: "var(--font-geist), system-ui, sans-serif",
    serif: "var(--font-instrument-serif), Georgia, serif",
    headlineWeight: 650,
    headlineTracking: -0.042,
  },

  effects: {
    band: { angle: -16, opacity: 0.55, x: 40, width: 360 },
    field: 0.42,
    beam: { angle: -26, opacity: 0.6, x: 33, width: 110 },
    glowPos: { x: 30, y: 112, size: 1000 },
    glow2Pos: { x: 92, y: -30, size: 760 },
    vignette: 0.7,
    grain: 0.045,
    grid: 0.07,
  },

  glass: {
    fill: "rgba(255, 255, 255, 0.055)",
    border: "rgba(255, 255, 255, 0.14)",
    blur: 14,
  },
};
