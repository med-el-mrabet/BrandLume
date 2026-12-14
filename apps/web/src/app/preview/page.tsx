import { BannerSpec, testSpecs, themes } from "@banner/templates";
import { PreviewStudio } from "./PreviewStudio";

type Search = { d?: string; sample?: string; style?: string; mode?: string; zones?: string };

/**
 * LinkedIn-like profile preview (generic, unbranded).
 *   /preview?sample=default|long|short&style=<theme>&mode=desktop|mobile&zones=1
 *   /preview?d=<base64url JSON BannerSpec>   (same encoding as /render)
 */
export default async function PreviewPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const raw = sp.d
    ? JSON.parse(Buffer.from(sp.d, "base64url").toString("utf8"))
    : (testSpecs[sp.sample ?? "default"] ?? testSpecs.default);
  const parsed = BannerSpec.safeParse(sp.style ? { ...raw, style: sp.style } : raw);
  if (!parsed.success) {
    return <pre style={{ color: "#f66", padding: 24 }}>{JSON.stringify(parsed.error.issues, null, 2)}</pre>;
  }
  return (
    <PreviewStudio
      spec={parsed.data}
      samples={sp.d ? [] : Object.keys(testSpecs)}
      sample={sp.d ? undefined : (sp.sample ?? "default")}
      styles={Object.keys(themes)}
      initialMode={sp.mode === "mobile" ? "mobile" : "desktop"}
      initialZones={sp.zones === "1"}
    />
  );
}
