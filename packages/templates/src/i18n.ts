/**
 * Languages a banner can be written in, and what each one implies for layout.
 * The banner language is independent from the app's UI language (apps/web, next-intl).
 */
export const LANGS = ["en", "fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export type Dir = "ltr" | "rtl";

export const LANG_META: Record<Lang, { dir: Dir; script: "latin" | "arabic"; label: string; nativeLabel: string }> = {
  en: { dir: "ltr", script: "latin", label: "English", nativeLabel: "English" },
  fr: { dir: "ltr", script: "latin", label: "French", nativeLabel: "Français" },
  ar: { dir: "rtl", script: "arabic", label: "Arabic", nativeLabel: "العربية" },
};

export const langDir = (lang: Lang): Dir => LANG_META[lang].dir;

/** Arabic letters, presentation forms and Arabic-Indic digits. */
export const ARABIC_RE = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
export const hasArabic = (s: string) => ARABIC_RE.test(s);
/** Arabic harakat (short vowels, shadda, sukun, tanwin) and superscript alef — the marks that clip first. */
export const ARABIC_MARKS_RE = /[ً-ٰٟ]/;
