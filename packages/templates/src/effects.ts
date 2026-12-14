/** Tileable film grain (SVG fractal noise). Overlay at 2–5% to stop gradient banding. */
const grainSvg = (seed: number | null) => `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'>
<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'${seed == null ? "" : ` seed='${seed % 10000}'`}/>
<feColorMatrix type='saturate' values='0'/></filter>
<rect width='100%' height='100%' filter='url(#n)'/></svg>`;

/** Grain tile; a seed gives each banner its own (deterministic) noise pattern. */
export const grainDataUri = (seed: number | null = null) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(grainSvg(seed))}`;
