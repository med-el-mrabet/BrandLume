import {
  Alexandria, Anton, Aref_Ruqaa, Big_Shoulders, Bricolage_Grotesque, Cormorant_Garamond, DM_Sans, DM_Serif_Display, Fraunces, Geist,
  IBM_Plex_Sans_Arabic, Instrument_Serif, Inter, Inter_Tight, Manrope, Outfit, Playfair_Display, Plus_Jakarta_Sans,
  Sora, Space_Grotesk,
} from "next/font/google";
import localFont from "next/font/local";

/**
 * Every font a banner or the app may use, exposed as CSS variables. The list mirrors the
 * registry in packages/templates/styles/fonts.ts (same `cssVar`s) — add a font THERE first.
 * Free commercial fonts only: Google Fonts (OFL) + Fontshare (ITF FFL, self-hosted in ./fonts).
 * Shared by both root layouts (app UI under [locale], canvas under /render).
 *
 * Preloading: the faces used by the default voices are preloaded; the rest (Advanced list)
 * load on first use and the Studio warms them in the background (lib/studio/fonts.ts).
 */
// ── Preloaded: default voices of the style packs ──────────────────
const geist = Geist({ variable: "--font-geist", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const instrumentSerif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"] });
const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"] });
const bigShoulders = Big_Shoulders({ variable: "--font-big-shoulders", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700", "800", "900"] });
const generalSans = localFont({ variable: "--font-general-sans", src: "./fonts/GeneralSans-Variable.woff2", weight: "200 700", display: "swap" });
const satoshi = localFont({ variable: "--font-satoshi", src: "./fonts/Satoshi-Variable.woff2", weight: "300 900", display: "swap" });

// ── On demand (Advanced font list) ────────────────────────────────
const anton = Anton({ variable: "--font-anton", subsets: ["latin", "latin-ext"], weight: "400", preload: false });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], preload: false });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-plus-jakarta", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], preload: false });
const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], preload: false });
const sora = Sora({ variable: "--font-sora", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], preload: false });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], preload: false });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], preload: false });
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"], preload: false });
// Self-hosted (OFL, fonts/OFL-Newsreader.txt): Google Fonts sometimes serves Newsreader from extension-less
// URLs that next/font can't parse, which failed production builds at random. Latin subset (EN/FR).
const newsreader = localFont({
  variable: "--font-newsreader", display: "swap", preload: false,
  src: [
    { path: "./fonts/Newsreader-Variable.woff2", weight: "200 800", style: "normal" },
    { path: "./fonts/Newsreader-Variable-Italic.woff2", weight: "200 800", style: "italic" },
  ],
});

/** Arabic display (headlines): geometric, heavy weights, clean joins at large sizes. */
const arDisplay = Alexandria({ variable: "--font-ar-display", subsets: ["arabic", "latin"], weight: ["500", "600", "700", "800"] });
/** Arabic accent word: Ruqaa calligraphy, the counterpart of the Latin italic serif. */
const arAccent = Aref_Ruqaa({ variable: "--font-ar-accent", subsets: ["arabic"], weight: ["400", "700"] });
/** Arabic body/UI. */
const arBody = IBM_Plex_Sans_Arabic({ variable: "--font-ar-body", subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"] });

export const fontVariables = [
  geist, instrumentSerif, inter, playfair, manrope, interTight, fraunces, dmSerif, bigShoulders, generalSans, satoshi,
  anton, dmSans, jakarta, spaceGrotesk, sora, outfit, bricolage, cormorant, newsreader,
  arDisplay, arAccent, arBody,
].map((f) => f.variable).join(" ");
