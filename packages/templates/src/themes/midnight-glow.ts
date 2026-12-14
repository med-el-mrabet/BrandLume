import type { Theme } from "./types";

export const midnightGlow: Theme = {
  id: "midnight-glow",
  name: "Midnight Glow",
  description: "Navy to electric blue, lit by a single diagonal beam.",
  goodFor: ["Tech", "Data", "SaaS", "Logistics"],

  colors: {
    baseFrom: "#03060f",
    baseTo: "#071330",
    glow: "#1f5bff",
    glow2: "#0a2a8a",
    accent: "#4d8dff",
    accentLight: "#a9c8ff",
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
    beam: { angle: -26, opacity: 0.8, x: 33, width: 110 },
    glowPos: { x: 30, y: 112, size: 1000 },
    glow2Pos: { x: 92, y: -30, size: 760 },
    vignette: 0.7,
    grain: 0.045,
    grid: 0,
  },

  glass: {
    fill: "rgba(255, 255, 255, 0.055)",
    border: "rgba(255, 255, 255, 0.14)",
    blur: 14,
  },
};
