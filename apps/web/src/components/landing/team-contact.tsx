"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Callout } from "@/components/ui/surfaces";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/primitives";

const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;
type Errors = Partial<Record<"name" | "email" | "company" | "size" | "form", string>>;

/** "Book a team demo": saves a lead (POST /api/leads). Loading, field errors, server error with retry, success. */
export function TeamContact({ children }: { children: React.ReactNode }) {
  const t = useTranslations("landing.teams.contact");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const errs: Errors = {};
    if (!f.name?.trim()) errs.name = t("errors.name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email?.trim() ?? "")) errs.email = t("errors.email");
    if (!f.company?.trim()) errs.company = t("errors.company");
    if (!f.size) errs.size = t("errors.size");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      if (!r.ok) throw new Error(String(r.status));
      setDone(true);
    } catch {
      setErrors({ form: t("errors.server") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setDone(false); setErrors({}); } }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={done ? t("doneTitle") : t("title")} description={done ? undefined : t("lede")} closeLabel={t("close")}>
        {done ? (
          <div className="flex flex-col items-center py-4 text-center" role="status">
            <CheckCircle2 className="size-10 text-success" strokeWidth={1.6} aria-hidden />
            <p className="mt-4 max-w-sm text-sm text-muted">{t("doneBody")}</p>
            <Button variant="secondary" className="mt-6" onClick={() => setOpen(false)}>{t("close")}</Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="lead-form">
            {errors.form && <Callout tone="danger">{errors.form}</Callout>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("name")} error={errors.name}><Input name="name" autoComplete="name" maxLength={80} /></Field>
              <Field label={t("email")} error={errors.email}><Input name="email" type="email" autoComplete="email" placeholder="you@company.com" maxLength={200} /></Field>
              <Field label={t("company")} error={errors.company}><Input name="company" autoComplete="organization" maxLength={120} /></Field>
              <Field label={t("size")} error={errors.size}>
                <select name="size" defaultValue="" className="h-10 w-full rounded-lg border border-line-strong bg-sunken px-3 text-base text-fg focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 aria-invalid:border-danger sm:text-sm">
                  <option value="" disabled>{t("sizePlaceholder")}</option>
                  {SIZES.map((s) => <option key={s} value={s}>{t("sizeValue", { n: s })}</option>)}
                </select>
              </Field>
            </div>
            <Field label={t("message")} optional optionalLabel={t("optional")}>
              <Textarea name="message" rows={3} maxLength={1000} placeholder={t("messagePlaceholder")} />
            </Field>
            <Button type="submit" variant="primary" loading={busy} className="mt-1">
              {t("submit")}<ArrowRight className="rtl:-scale-x-100" />
            </Button>
            <p className="text-center text-xs text-subtle">{t("privacy")}</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
