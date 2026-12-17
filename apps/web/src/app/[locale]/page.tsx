import type { ReactNode } from "react";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, Contrast, Eye, ShieldCheck, PenLine, Palette, Download, Sparkles } from "lucide-react";
import { INDUSTRIES, STYLE_PACKS, localizedSample, sampleImage, showcaseSamples, teamSamples } from "@banner/templates";
import { StartButton } from "@/components/site/start-button";
import { Button } from "@/components/ui/button";
import { Badge, SectionHeading } from "@/components/ui/surfaces";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/primitives";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { BannerMarquee } from "@/components/landing/marquee";
import { BeforeAfter } from "@/components/landing/before-after";
import { StyleGallery } from "@/components/landing/style-gallery";
import { TeamContact } from "@/components/landing/team-contact";

const em = (chunks: ReactNode) => <em className="accent-serif">{chunks}</em>;
const initials = (name: string) => name.split(" ").map((p) => p[0]).join("").slice(0, 2);
const FAQ = ["free", "ai", "hidden", "need", "data", "linkedin", "kit"] as const;

export default async function Landing({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");

  const lang = locale === "fr" ? "fr" : "en";
  const alt = (s: (typeof showcaseSamples)[number]) =>
    `${s.person.title} — ${s.spec.headline.map((h) => h.t).join(" ")}`;
  // One sample per style: the marquee and the gallery never show the same style twice in a row.
  // Every sample in the page's language (never a French banner on the English landing).
  const byStyle = new Map(showcaseSamples.map((s) => [s.id, localizedSample(s, lang)]));
  const teams = teamSamples.map((s) => localizedSample(s, lang));
  const cards = STYLE_PACKS.map((p) => ({ id: p.id, src: sampleImage(p.id, lang), alt: alt(byStyle.get(p.id)!) }));
  const rows = [cards.filter((_, i) => i % 2 === 0), cards.filter((_, i) => i % 2 === 1)].map((r) => r.concat(r));
  const hero = byStyle.get("midnight-glow")!;
  const gallery = STYLE_PACKS.map((p) => ({
    id: p.id, src: sampleImage(p.id, lang), name: p.name, tagline: p.tagline[lang], idealFor: p.idealFor[lang], alt: alt(byStyle.get(p.id)!),
    moods: [...p.moods], industries: [...p.industries], light: p.polarity === "light",
    swatches: p.palettes.map((pl) => pl.colors.accent),
  }));
  const industries = INDUSTRIES.filter((i) => STYLE_PACKS.some((p) => (p.industries as readonly string[]).includes(i)));

  return (
    <>
      <SiteHeader />
      <main id="main">
        {/* ── Hero ───────────────────────────────────────── */}
        <section className="relative overflow-hidden pb-24 pt-14 sm:pt-20">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(60%_50%_at_50%_0%,var(--glow),transparent_70%)]" />
          <div aria-hidden className="dot-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] opacity-40 [mask-image:radial-gradient(50%_60%_at_50%_0%,#000,transparent)]" />
          <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
            <Badge className="h-auto min-h-6 max-w-full animate-fade-up whitespace-normal py-1 text-center leading-snug text-balance">{t("hero.badge")}</Badge>
            <h1 className="mx-auto mt-6 max-w-4xl animate-fade-up text-display font-semibold tracking-[-0.045em] text-balance [animation-delay:60ms]">
              {t.rich("hero.title", { em })}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-[17px] leading-relaxed text-muted text-pretty [animation-delay:120ms] sm:text-lg">
              {t("hero.lede")}
            </p>
            <div className="mt-9 flex animate-fade-up flex-col items-center justify-center gap-3 [animation-delay:180ms] sm:flex-row">
              <StartButton size="lg" className="w-full sm:w-auto">{t("hero.cta")}</StartButton>
              <StartButton demo variant="secondary" size="lg" arrow={false} className="w-full sm:w-auto">
                <Sparkles />{t("hero.demo")}
              </StartButton>
            </div>
            <p className="mt-5 animate-fade-up text-xs text-subtle [animation-delay:240ms]">{t("hero.note")}</p>
            <a href="#styles" className="mt-2 inline-flex animate-fade-up items-center gap-1 text-[13px] font-medium text-muted underline-offset-4 transition-colors [animation-delay:240ms] hover:text-fg hover:underline">{t("hero.secondary")}<ArrowRight className="size-3.5 rtl:-scale-x-100" /></a>
          </div>
          <div className="mt-16 animate-[fade-in_600ms_var(--ease-out)_200ms_both] sm:mt-20">
            <BannerMarquee rows={rows} />
          </div>
        </section>

        {/* ── Quality promises ───────────────────────────── */}
        <section className="border-y border-line bg-panel/40">
          <ul className="mx-auto grid max-w-6xl divide-y divide-line px-4 sm:px-6 md:grid-cols-3 md:divide-y-0">
            {([["safe", Eye], ["contrast", Contrast], ["private", ShieldCheck]] as const).map(([k, Icon]) => (
              <li key={k} className="flex gap-4 py-6 md:px-6 md:py-8 md:first:ps-0 md:last:pe-0">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.6} />
                <div>
                  <p className="text-[15px] font-medium">{t(`proof.${k}.title`)}</p>
                  <p className="mt-1 text-sm text-muted">{t(`proof.${k}.body`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Before / after ─────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <SectionHeading eyebrow={t("compare.eyebrow")} title={t.rich("compare.title", { em })} lede={t("compare.lede")} />
          <div className="mt-14">
            <BeforeAfter src={sampleImage(hero.id, lang)} person={{ name: hero.person.name, location: hero.person.location, initials: initials(hero.person.name), company: "Northwind", school: t("compare.school"), photo: hero.person.photo }} />
          </div>
        </section>

        {/* ── Styles ─────────────────────────────────────── */}
        <section id="styles" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <SectionHeading eyebrow={t("styles.eyebrow")} title={t.rich("styles.title", { em })} lede={t("styles.lede")} />
          <div className="mt-12"><StyleGallery items={gallery} industries={industries} /></div>
          <div className="mt-12 flex justify-center">
            <StartButton variant="secondary" size="lg">{t("styles.cta")}</StartButton>
          </div>
        </section>

        {/* ── How it works ───────────────────────────────── */}
        <section id="how" className="border-y border-line bg-panel/40">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <SectionHeading eyebrow={t("how.eyebrow")} title={t.rich("how.title", { em })} />
            <ol className="mt-14 grid gap-4 md:grid-cols-3 md:gap-5">
              {([["one", PenLine], ["two", Palette], ["three", Download]] as const).map(([k, Icon], i) => (
                <li key={k} className="relative rounded-2xl border border-line bg-panel p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-xl border border-line bg-elevated text-fg">
                      <Icon aria-hidden className="size-[18px]" strokeWidth={1.7} />
                    </span>
                    <span className="font-serif text-3xl italic text-subtle" aria-hidden>0{i + 1}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight">{t(`how.steps.${k}.title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t(`how.steps.${k}.body`)}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-center text-sm text-subtle">{t("how.minutes")}</p>
          </div>
        </section>

        {/* ── Teams ──────────────────────────────────────── */}
        <section id="teams" className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeading align="start" eyebrow={t("teams.eyebrow")} title={t.rich("teams.title", { em })} lede={t("teams.lede")} />
            <ul className="mt-8 flex flex-col gap-3.5">
              {(["lock", "bulk", "approve"] as const).map((k) => (
                <li key={k} className="flex items-start gap-3 text-[15px]">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Check className="size-3" strokeWidth={2.5} aria-hidden /></span>
                  {t(`teams.points.${k}`)}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <TeamContact>
                <Button variant="primary" size="lg" data-testid="team-contact">{t("teams.cta")}<ArrowRight className="rtl:-scale-x-100" /></Button>
              </TeamContact>
              <p className="text-sm text-subtle">{t("teams.ctaNote")}</p>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-panel p-3 shadow-pop sm:p-4" aria-hidden>
            <div className="flex items-center justify-between px-1 pb-3 pt-1 text-[13px]">
              <span className="font-medium">{t("teams.reviewTitle")}</span>
              <span className="text-subtle">{t("teams.reviewMeta")}</span>
            </div>
            <ul className="flex flex-col gap-2.5">
              {teams.map((s, i) => (
                <li key={s.id} className="rounded-xl border border-line bg-sunken p-2">
                  <Image src={sampleImage(s.id, lang)} alt="" width={1584} height={396} sizes="(min-width: 1024px) 560px, 100vw" className="aspect-[4/1] w-full rounded-lg object-cover" />
                  <div className="flex items-center justify-between gap-3 px-1 pb-0.5 pt-2 text-xs">
                    <span className="truncate"><span className="font-medium text-fg">{s.person.name}</span> <span className="text-subtle">· {s.person.title}</span></span>
                    {i === 1
                      ? <Badge size="sm" tone="warning">{t("teams.pending")}</Badge>
                      : <Badge size="sm" tone="success">{t("teams.approved")}</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── FAQ ────────────────────────────────────────── */}
        <section id="faq" className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.6fr]">
            <SectionHeading align="start" eyebrow={t("faq.eyebrow")} title={t.rich("faq.title", { em })} />
            <Accordion type="single" collapsible className="border-t border-line">
              {FAQ.map((k) => (
                <AccordionItem key={k} value={k}>
                  <AccordionTrigger>{t(`faq.items.${k}.q`)}</AccordionTrigger>
                  <AccordionContent>{t(`faq.items.${k}.a`)}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* ── Final CTA ──────────────────────────────────── */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-panel px-6 py-16 text-center sm:py-20">
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_120%,var(--glow),transparent_70%)]" />
            <h2 className="relative mx-auto max-w-2xl text-title font-semibold tracking-[-0.035em] text-balance">{t.rich("final.title", { em })}</h2>
            <p className="relative mt-4 text-muted">{t("final.lede")}</p>
            <StartButton size="lg" className="relative mt-8 inline-block">{t("hero.cta")}</StartButton>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
