import { Banner, BannerSpec, i18nTestSpecs, LANGS, testSpecs, type Lang } from "@banner/templates";

type Search = { d?: string; sample?: string; lang?: string; debug?: string };

/**
 * Canvas-only route consumed by the renderer.
 *   ?d=<base64url JSON BannerSpec>   (what packages/renderer uses)
 *   ?sample=default|long|short       (quick manual preview)
 *   &lang=en|fr|ar                   sample language (same profile, see i18nTestSpecs)
 *   &debug=1                         shows the avatar safe zone
 * The [style] path segment overrides spec.style.
 */
export default async function RenderPage({
  params,
  searchParams,
}: {
  params: Promise<{ style: string }>;
  searchParams: Promise<Search>;
}) {
  const { style } = await params;
  const sp = await searchParams;
  const raw = sp.d
    ? JSON.parse(Buffer.from(sp.d, "base64url").toString("utf8"))
    : sampleSpec(sp.sample, sp.lang);

  const parsed = BannerSpec.safeParse({ ...raw, style });
  if (!parsed.success) {
    return <pre style={{ color: "#f66", padding: 24 }}>{JSON.stringify(parsed.error.issues, null, 2)}</pre>;
  }

  return (
    <main className="render-root" style={{ width: "fit-content" }}>
      <Banner spec={parsed.data} debug={sp.debug === "1"} />
    </main>
  );
}

function sampleSpec(sample = "default", lang?: string) {
  const l = (LANGS as readonly string[]).includes(lang ?? "") ? (lang as Lang) : "en";
  return i18nTestSpecs[l][sample] ?? testSpecs[sample] ?? testSpecs.default;
}
