import { midnightGlow } from "./midnight-glow";
import type { Theme } from "./types";

export const themes: Record<string, Theme> = {
  [midnightGlow.id]: midnightGlow,
};

export function getTheme(id: string): Theme {
  return themes[id] ?? midnightGlow;
}

export type { Theme };
