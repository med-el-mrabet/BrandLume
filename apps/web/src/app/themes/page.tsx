import { BannerSpec, testSpecs, themes, type BannerSpecInput } from "@banner/templates";
import { generateTheme, sampleBrands } from "@banner/theme-generator";

/**
 * Theme generator preview: every invented sample brand regenerated into each preset.
 * The originals come first for reference. Screenshot: `pnpm themes:preview` → out/themes/.
 */
const PRESETS = ["midnight-glow", "gold-prestige"] as const;
const SCALE = 0.5;

function src(spec: BannerSpecInput) {
  const parsed = BannerSpec.parse(spec);
  return `/render/${parsed.style}?d=${Buffer.from(JSON.stringify(parsed), "utf8").toString("base64url")}`;
}

function Frame({ spec, label }: { spec: BannerSpecInput; label: string }) {
  return (
    <figure className="m-0">
      <div className="overflow-hidden rounded-md border border-white/10" style={{ width: 1584 * SCALE, height: 396 * SCALE }}>
        <iframe src={src(spec)} width={1584} height={396} title={label}
          style={{ transform: `scale(${SCALE})`, transformOrigin: "0 0", border: 0 }} />
      </div>
      <figcaption className="mt-1.5 text-xs text-white/45">{label}</figcaption>
    </figure>
  );
}

function Swatch({ hex, ring }: { hex: string; ring?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-white/60">
      <span className="inline-block h-4 w-4 rounded-sm" style={{ background: hex, outline: ring ? "2px solid white" : "1px solid rgba(255,255,255,.2)", outlineOffset: ring ? 1 : 0 }} />
      {hex}
    </span>
  );
}

export default function ThemesPage() {
  const base = testSpecs.default;
  return (
    <main className="mx-auto max-w-[1680px] px-6 py-10" data-ready="true">
      <h1 className="text-2xl font-semibold tracking-tight">Theme generator</h1>
      <p className="mt-1 text-sm text-white/55">
        Invented brand palettes → tokens for each preset. Lighting and structure are the preset&apos;s; only hues change.
        All text is WCAG AA (lightness-only fixes).
      </p>

      <section className="mt-8">
        <h2 className="text-sm font-medium uppercase tracking-widest text-white/50">Original presets</h2>
        <div className="mt-3 flex gap-5">
          {PRESETS.map((id) => <Frame key={id} spec={{ ...base, style: id }} label={themes[id].name} />)}
        </div>
      </section>

      {sampleBrands.map((b) => {
        const gens = PRESETS.map((id) => generateTheme(themes[id], b.colors));
        const g0 = gens[0];
        return (
          <section key={b.id} className="mt-10 border-t border-white/10 pt-6">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <h2 className="text-lg font-medium">{b.name}</h2>
              <span className="text-xs text-white/45">{b.edgeCase}</span>
              <span className="flex gap-3">
                {b.colors.map((c) => <Swatch key={c.hex} hex={c.hex} ring={c.hex === g0.brand.primary?.hex} />)}
              </span>
              <span className="text-xs text-white/60">
                → {g0.mode === "neutral" ? "neutral fallback" : `primary ${g0.brand.primary!.hex} (${g0.brand.family}${g0.brand.neon ? ", neon" : ""})`}
              </span>
            </div>
            <div className="mt-3 flex gap-5">
              {gens.map((g) => {
                const min = Math.min(...g.checks.map((c) => c.ratio / c.required));
                return (
                  <div key={g.preset}>
                    <Frame spec={{ ...base, style: g.preset, palette: g.tokens }}
                      label={`${themes[g.preset].name} · AA ${g.checks.every((c) => c.pass) ? "✓" : "✗"} (min ${min.toFixed(2)}× required)`} />
                    <div className="mt-1 flex flex-wrap gap-2">
                      {(["bgDeep", "bgMid", "glow", "streak", "accent", "accentLight", "onAccent", "textSubtle"] as const)
                        .map((k) => <Swatch key={k} hex={g.tokens[k]} />)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </main>
  );
}
