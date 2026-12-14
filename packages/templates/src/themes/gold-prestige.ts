import type { Theme } from "./types";

export const goldPrestige: Theme = {
  id: "gold-prestige",
  name: "Gold Prestige",
  description: "Warm near-black lit by soft golden light from above; champagne accent.",
  goodFor: ["Finance", "Consulting", "Real estate", "Executive"],

  colors: {
    baseFrom: "#070503",
    baseTo: "#2a1c0a",
    glow: "#a8761f",
    glow2: "#5e3f0f",
    accent: "#e0b45e",
    accentLight: "#f7e4b8",
    streak: "#fbe9c2",
    onAccent: "#1a1206",
    text: "#fbf6ec",
    textMuted: "rgba(246, 234, 212, 0.74)",
    textSubtle: "rgba(236, 220, 190, 0.56)",
  },

  fonts: {
    sans: "var(--font-geist), system-ui, sans-serif",
    serif: "var(--font-instrument-serif), Georgia, serif",
    headlineWeight: 640,
    headlineTracking: -0.04,
  },

  effects: {
    // Light pours in from the top, between the avatar zone and the text column.
    band: { angle: 14, opacity: 0.42, x: 42, width: 340 },
    field: 0.34,
    beam: { angle: 22, opacity: 0.5, x: 37, width: 100 },
    glowPos: { x: 36, y: -18, size: 1000 },
    glow2Pos: { x: 90, y: 115, size: 760 },
    vignette: 0.74,
    grain: 0.045,
    grid: 0.05,
    lightFrom: "top",
  },

  glass: {
    fill: "rgba(255, 246, 228, 0.055)",
    border: "rgba(255, 236, 200, 0.16)",
    blur: 14,
  },
};
