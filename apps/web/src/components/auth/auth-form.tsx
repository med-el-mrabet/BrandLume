"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Callout } from "@/components/ui/surfaces";

type Mode = "signin" | "signup";
type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>;

/** Sign in / create account. Errors come back as codes and are shown in the UI language. */
export function AuthForm({ mode, next = "/studio" }: { mode: Mode; next?: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { name: String(f.get("name") ?? ""), email: String(f.get("email") ?? ""), password: String(f.get("password") ?? "") };
    const errs: Errors = {};
    if (mode === "signup" && !body.name.trim()) errs.name = t("errors.invalid_name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email.trim())) errs.email = t("errors.invalid_email");
    if (mode === "signup" ? body.password.length < 8 : !body.password) errs.password = t(mode === "signup" ? "errors.weak_password" : "errors.missing_password");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) {
        const code = ((await r.json().catch(() => ({}))) as { error?: { code?: string } }).error?.code ?? "unknown";
        const field = code === "invalid_name" ? "name" : code === "invalid_email" || code === "email_taken" ? "email" : code === "weak_password" ? "password" : "form";
        setErrors({ [field]: t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.unknown") });
        setBusy(false);
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setErrors({ form: t("errors.network") });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5" data-testid={`${mode}-form`}>
      {errors.form && <Callout tone="danger">{errors.form}</Callout>}
      {mode === "signup" && (
        <Field label={t("name")} error={errors.name}>
          <Input name="name" autoComplete="name" placeholder={t("namePlaceholder")} maxLength={80} />
        </Field>
      )}
      <Field label={t("email")} error={errors.email}>
        <Input name="email" type="email" autoComplete="email" placeholder="you@company.com" maxLength={200} />
      </Field>
      <Field label={t("password")} error={errors.password} hint={mode === "signup" ? t("passwordHint") : undefined}>
        <Input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} maxLength={200} />
      </Field>
      <Button type="submit" variant="primary" size="lg" loading={busy} className="mt-1 w-full">
        {t(mode === "signup" ? "createCta" : "signinCta")}
        <ArrowRight className="rtl:-scale-x-100" />
      </Button>
      <p className="text-center text-sm text-muted">
        {mode === "signup" ? t("haveAccount") : t("noAccount")}{" "}
        <Link href={mode === "signup" ? `/signin?next=${encodeURIComponent(next)}` : `/signup?next=${encodeURIComponent(next)}`} className="font-medium text-fg underline-offset-4 hover:underline">
          {mode === "signup" ? t("signinLink") : t("signupLink")}
        </Link>
      </p>
    </form>
  );
}
