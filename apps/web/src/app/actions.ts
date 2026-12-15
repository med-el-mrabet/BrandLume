"use server";

import { redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { createProject } from "@/server/projects";

/** "Design my banner — free": POST → new project → quick start. Works without JavaScript too. */
export async function startProject(form: FormData) {
  const raw = String(form.get("locale") ?? "en");
  const locale = isLocale(raw) ? raw : "en";
  const p = await createProject();
  redirect({ href: `/studio/${p.id}/start`, locale });
}
