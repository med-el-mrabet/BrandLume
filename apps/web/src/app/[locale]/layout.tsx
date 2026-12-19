import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Providers } from "@/components/providers";
import { isLocale, localeDir, routing } from "@/i18n/routing";
import { fontVariables } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: isLocale(locale) ? locale : "en", namespace: "meta" });
  const og = locale === "fr" ? "fr_FR" : "en_US";
  return {
    metadataBase: ORIGIN,
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
    applicationName: "BrandLume",
    manifest: "/site.webmanifest",
    // Generated from the brand SVGs by scripts/brand/build.mjs.
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: {
      type: "website",
      siteName: "BrandLume",
      title: t("title"),
      description: t("description"),
      locale: og,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: t("ogAlt") }],
    },
    twitter: { card: "summary_large_image", title: t("title"), description: t("description"), images: ["/og.png"] },
  };
}

/** Absolute base for OG/Twitter image URLs (APP_ORIGIN in production). */
const ORIGIN = new URL(process.env.APP_ORIGIN ?? "http://localhost:3000");

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
    { media: "(prefers-color-scheme: light)", color: "#f6f6f3" },
  ],
};

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  return (
    // suppressHydrationWarning: next-themes sets data-theme before hydration, and browser
    // extensions inject attributes into <html>/<body>. Only attribute diffs on these two tags.
    <html lang={locale} dir={localeDir(locale)} data-theme="dark" className={fontVariables} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <NextIntlClientProvider>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
