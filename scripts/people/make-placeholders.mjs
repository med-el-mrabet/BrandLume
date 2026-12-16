/**
 * Placeholder "photos" for fictional sample profiles: faceless sculpted clay busts (SVG cutouts).
 * They follow the cutout rules (1024×1280, head top 12 %, eyes 38 %, eye midpoint centred) so the
 * templates place them exactly like a real processed photo. Real model-released photos can replace
 * them later with the same file names. Run: node scripts/people/make-placeholders.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = "apps/web/public/samples/people";
mkdirSync(OUT, { recursive: true });

const SKIN = {
  porcelain: ["#e6dcd3", "#b9aca1", "#7d7068"],
  sand: ["#d7c4b0", "#a58f7a", "#6e5c4d"],
  olive: ["#c7ad8f", "#94795f", "#5e4b3a"],
  umber: ["#a07a5c", "#74533b", "#45301f"],
  ebony: ["#7d5a45", "#553a29", "#2e1e14"],
};
const HAIR = { dark: ["#4a403a", "#231d1a"], brown: ["#6e5442", "#3a2a20"], fair: ["#b59b78", "#7a6348"], grey: ["#9b9895", "#5f5c59"], black: ["#2d2724", "#100d0c"] };
const CLOTH = { charcoal: ["#3f434b", "#1b1d22"], navy: ["#2f3a55", "#141a2a"], cream: ["#e8e1d6", "#b8ad9e"], camel: ["#a88a68", "#6b5440"], black: ["#2a2a2d", "#0e0e10"] };

const head = "M 512 214 C 642 214, 700 334, 698 474 C 696 604, 640 700, 562 738 C 536 750, 488 750, 462 738 C 384 700, 328 604, 326 474 C 324 334, 382 214, 512 214 Z";
const neck = "M 432 650 C 436 760, 426 830, 404 900 L 620 900 C 598 830, 588 760, 592 650 Z";
const body = "M 410 840 C 270 856, 120 900, 70 1000 C 36 1068, 22 1170, 14 1280 L 1010 1280 C 1002 1170, 988 1068, 954 1000 C 904 900, 754 856, 614 840 Z";

const hairShapes = {
  short: "M 318 492 C 300 300, 380 160, 512 156 C 650 156, 728 290, 706 488 C 690 420, 676 352, 640 318 C 590 280, 470 270, 404 300 C 360 324, 336 400, 318 492 Z",
  crop: "M 326 440 C 320 280, 400 170, 512 166 C 628 166, 706 276, 698 440 C 680 360, 650 300, 600 286 C 540 270, 470 272, 420 290 C 372 310, 342 370, 326 440 Z",
  bob: "M 300 720 C 270 520, 290 230, 512 156 C 736 230, 756 520, 724 720 C 712 740, 690 744, 676 730 C 690 600, 688 420, 640 330 C 600 290, 430 286, 388 330 C 336 420, 334 600, 348 730 C 334 744, 312 740, 300 720 Z",
  long: "M 290 960 C 236 760, 250 260, 512 156 C 774 260, 788 760, 734 960 C 712 990, 660 980, 650 940 C 690 760, 690 440, 640 334 C 600 290, 424 290, 384 334 C 334 440, 334 760, 374 940 C 364 980, 312 990, 290 960 Z",
  bun: "M 322 470 C 308 300, 392 196, 512 190 C 632 196, 716 300, 702 470 C 684 400, 662 340, 620 312 C 570 290, 454 290, 404 312 C 362 340, 340 400, 322 470 Z",
};

function collar(kind, c) {
  if (kind === "blazer") return `
    <path d="M 452 852 L 512 1010 L 572 852 Z" fill="url(#shirt)"/>
    <path d="M 420 846 L 512 1060 L 470 1280 L 300 1280 C 330 1100, 360 960, 420 846 Z" fill="url(#lapel)" opacity="0.9"/>
    <path d="M 604 846 L 512 1060 L 554 1280 L 724 1280 C 694 1100, 664 960, 604 846 Z" fill="url(#lapel)" opacity="0.9"/>`;
  if (kind === "turtleneck") return `<path d="M 432 800 C 470 830, 554 830, 592 800 L 606 900 C 560 928, 464 928, 418 900 Z" fill="url(#cloth)"/>`;
  if (kind === "shirt") return `
    <path d="M 440 846 L 512 960 L 584 846 L 604 846 L 640 900 L 512 1000 L 384 900 L 420 846 Z" fill="url(#shirt)"/>
    <path d="M 512 960 L 512 1280" stroke="#00000022" stroke-width="3"/>`;
  return `<path d="M 430 852 C 470 900, 554 900, 594 852" fill="none" stroke="${c[1]}" stroke-width="18" stroke-linecap="round"/>`;
}

function svg({ skin, hair, hairShape, cloth, wear }) {
  const s = SKIN[skin], h = HAIR[hair], c = CLOTH[cloth];
  const back = hairShape === "long" || hairShape === "bob";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1280" viewBox="0 0 1024 1280">
<!-- Fictional placeholder (no real person): sculpted clay bust, follows the cutout canvas rules. -->
<defs>
  <radialGradient id="skin" cx="0.62" cy="0.36" r="0.75"><stop offset="0" stop-color="${s[0]}"/><stop offset="0.55" stop-color="${s[1]}"/><stop offset="1" stop-color="${s[2]}"/></radialGradient>
  <linearGradient id="neckg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${s[2]}"/><stop offset="0.7" stop-color="${s[1]}"/><stop offset="1" stop-color="${s[2]}"/></linearGradient>
  <linearGradient id="hairg" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${h[0]}"/><stop offset="1" stop-color="${h[1]}"/></linearGradient>
  <radialGradient id="cloth" cx="0.65" cy="0.1" r="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></radialGradient>
  <linearGradient id="lapel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>
  <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1eee9"/><stop offset="1" stop-color="#c9c3ba"/></linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="softer" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>
  <clipPath id="headclip"><path d="${head}"/></clipPath>
</defs>
${back ? `<path d="${hairShapes[hairShape]}" fill="url(#hairg)"/>` : ""}
<path d="${body}" fill="url(#cloth)"/>
<path d="${neck}" fill="url(#neckg)"/>
<ellipse cx="512" cy="716" rx="96" ry="30" fill="#000" opacity="0.28" filter="url(#soft)"/>
${collar(wear, c)}
<ellipse cx="330" cy="500" rx="26" ry="50" fill="${s[2]}"/>
<ellipse cx="694" cy="500" rx="26" ry="50" fill="${s[1]}"/>
<path d="${head}" fill="url(#skin)"/>
<g clip-path="url(#headclip)">
  <ellipse cx="640" cy="430" rx="90" ry="170" fill="#fff" opacity="0.16" filter="url(#softer)"/>
  <ellipse cx="560" cy="660" rx="120" ry="60" fill="#fff" opacity="0.06" filter="url(#softer)"/>
  <ellipse cx="350" cy="520" rx="80" ry="240" fill="#000" opacity="0.24" filter="url(#softer)"/>
  <ellipse cx="512" cy="760" rx="200" ry="50" fill="#000" opacity="0.18" filter="url(#softer)"/>
</g>
${hairShape === "bun" ? `<ellipse cx="512" cy="214" rx="78" ry="60" fill="url(#hairg)"/>` : ""}
${back ? `<path d="M 512 156 C 380 200, 330 300, 330 400 C 360 320, 420 280, 512 276 C 604 280, 664 320, 694 400 C 694 300, 644 200, 512 156 Z" fill="url(#hairg)"/>` : `<path d="${hairShapes[hairShape]}" fill="url(#hairg)"/>`}
</svg>`;
}

export const PEOPLE = {
  "alex": { skin: "sand", hair: "brown", hairShape: "short", cloth: "navy", wear: "blazer" },
  "sam": { skin: "umber", hair: "black", hairShape: "crop", cloth: "charcoal", wear: "turtleneck" },
  "jordan": { skin: "porcelain", hair: "fair", hairShape: "bob", cloth: "cream", wear: "crew" },
  "camille": { skin: "olive", hair: "dark", hairShape: "long", cloth: "black", wear: "blazer" },
  "noor": { skin: "olive", hair: "black", hairShape: "bun", cloth: "camel", wear: "crew" },
  "theo": { skin: "porcelain", hair: "grey", hairShape: "short", cloth: "charcoal", wear: "shirt" },
  "amara": { skin: "ebony", hair: "black", hairShape: "bob", cloth: "navy", wear: "crew" },
  "lucas": { skin: "sand", hair: "dark", hairShape: "crop", cloth: "black", wear: "turtleneck" },
  "maria": { skin: "umber", hair: "black", hairShape: "long", cloth: "cream", wear: "blazer" },
  "ines": { skin: "sand", hair: "brown", hairShape: "bun", cloth: "navy", wear: "shirt" },
  "kai": { skin: "ebony", hair: "black", hairShape: "crop", cloth: "camel", wear: "shirt" },
  "elena": { skin: "porcelain", hair: "brown", hairShape: "long", cloth: "charcoal", wear: "turtleneck" },
};
for (const [id, p] of Object.entries(PEOPLE)) {
  writeFileSync(`${OUT}/${id}.svg`, svg(p));
  console.log("wrote", `${OUT}/${id}.svg`);
}
