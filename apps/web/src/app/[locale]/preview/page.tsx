import { setRequestLocale } from "next-intl/server";
import { BannerSpec, i18nTestSpecs, specDir, themes, type Dir, type Lang } from "@banner/templates";
import { isLocale } from "@/i18n/routing";
import { PreviewStudio } from "./PreviewStudio";

type Search = { d?: string; sample?: string; lang?: string; style?: string; mode?: string; zones?: string; viewer?: string };

/**
 * LinkedIn-like profile preview (generic, unbranded).
 *   /preview?sample=default|long|short&lang=en|fr|ar&style=<theme>&mode=desktop|mobile&zones=1&viewer=ltr|rtl
 *   /preview?d=<base64url JSON BannerSpec>   (same encoding as /render)
 * `viewer` = the viewer's LinkedIn interface direction (default: the banner's own direction).
 */
export default async function PreviewPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Search>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const lang: Lang = isLocale(sp.lang) ? sp.lang : isLocale(locale) ? locale : "en";
  const samples = i18nTestSpecs[lang];
  const raw = sp.d
    ? JSON.parse(Buffer.from(sp.d, "base64url").toString("utf8"))
    : (samples[sp.sample ?? "default"] ?? samples.default);
  const parsed = BannerSpec.safeParse(sp.style ? { ...raw, style: sp.style } : raw);
  if (!parsed.success) {
    return <pre style={{ color: "#f66", padding: 24 }}>{JSON.stringify(parsed.error.issues, null, 2)}</pre>;
  }
  const viewer: Dir = sp.viewer === "rtl" || sp.viewer === "ltr" ? sp.viewer : specDir(parsed.data);
  return (
    <PreviewStudio
      spec={parsed.data}
      samples={sp.d ? [] : Object.keys(samples)}
      sample={sp.d ? undefined : (sp.sample ?? "default")}
      styles={Object.keys(themes)}
      initialMode={sp.mode === "mobile" ? "mobile" : "desktop"}
      initialZones={sp.zones === "1"}
      initialViewer={viewer}
    />
  );
}
