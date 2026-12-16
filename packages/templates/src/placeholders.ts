/**
 * Generic placeholder artwork for demos and tests (no real people, no real brands).
 *  - `placeholderLogoSvg`: a neutral wordmark (white, transparent background).
 *  - `placeholderAvatarSvg`: a head-and-shoulders silhouette laid out like a vision-service
 *    cutout (1024×1280, head top at 12 %, eye line at 38 %, centred), so it places exactly
 *    like a real processed photo.
 */

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function placeholderLogoSvg(name: string): string {
  const label = esc(name.toUpperCase().slice(0, 18));
  // Bold 28 px caps + 2 px tracking ≈ 22–23 px per glyph (19 clipped "NORTHWIND" to "NORTHWINI").
  const w = 72 + label.length * 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="60" viewBox="0 0 ${w} 60">` +
    `<g fill="#ffffff"><path d="M8 46 L26 10 L44 46 Z" opacity="0.95"/><circle cx="26" cy="34" r="6" fill-opacity="0.45"/></g>` +
    `<text x="58" y="41" font-family="Helvetica, Arial, sans-serif" font-size="28" font-weight="700" letter-spacing="2" fill="#ffffff">${label}</text></svg>`;
}

/** Deterministic muted tint per seed. */
function tint(seed: number) {
  const hues = [210, 25, 160, 280, 340, 45, 190, 120];
  return hues[Math.abs(seed) % hues.length];
}

export function placeholderAvatarSvg(seed: number): string {
  const h = tint(seed);
  // Head top at y=154 (12 %), eye line ≈ 486 (38 %), centred on x=512.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1280" viewBox="0 0 1024 1280">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${h},18%,78%)"/><stop offset="1" stop-color="hsl(${h},22%,46%)"/></linearGradient></defs>` +
    `<path fill="url(#g)" d="M512 1280 L72 1280 C80 1010 230 900 400 860 L430 760 C360 700 330 620 322 520 ` +
    `C300 300 380 154 512 154 C644 154 724 300 702 520 C694 620 664 700 594 760 L624 860 C794 900 944 1010 952 1280 Z"/>` +
    `</svg>`;
}

/** Works in Node and the browser (SVGs here are ASCII). */
export const svgDataUri = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;
