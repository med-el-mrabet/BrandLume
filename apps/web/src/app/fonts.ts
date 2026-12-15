import { Alexandria, Aref_Ruqaa, Geist, IBM_Plex_Sans_Arabic, Instrument_Serif, Inter, Playfair_Display } from "next/font/google";

/**
 * Every font a banner or the app may use, exposed as CSS variables (consumed by
 * packages/templates: themes + typography.ts). Free commercial fonts only (Google Fonts).
 * Shared by both root layouts (app UI under [locale], canvas under /render).
 */
const geist = Geist({ variable: "--font-geist", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif", subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"],
});

/** Company-mode brand fonts (themes/generator.ts FONT_STACKS). */
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({
  variable: "--font-playfair", subsets: ["latin", "latin-ext"], weight: ["400", "500"], style: ["normal", "italic"],
});

/** Arabic display (headlines): geometric, heavy weights, clean joins at large sizes. */
const arDisplay = Alexandria({ variable: "--font-ar-display", subsets: ["arabic", "latin"], weight: ["500", "600", "700", "800"] });

/** Arabic accent word: Ruqaa calligraphy, the counterpart of the Latin italic serif. */
const arAccent = Aref_Ruqaa({ variable: "--font-ar-accent", subsets: ["arabic"], weight: ["400", "700"] });

/** Arabic body/UI. */
const arBody = IBM_Plex_Sans_Arabic({ variable: "--font-ar-body", subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"] });

export const fontVariables = [geist, instrumentSerif, inter, playfair, arDisplay, arAccent, arBody].map((f) => f.variable).join(" ");
