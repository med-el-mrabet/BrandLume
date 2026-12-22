"use server";

import { redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { STYLE_PACKS } from "@banner/templates";
import { createProject, updateProject } from "@/server/projects";
import { demoProfile } from "@/server/demo";
import { ownerForNewProject } from "@/server/auth";
import { headers } from "next/headers";
import { overBudget } from "@/server/security";

/**
 * Every "Design my banner" CTA: POST → new project → quick start. Works without JavaScript too.
 * `style` (a known pack id) preselects the style; `demo=1` opens it filled with a sample profile.
 */
export async function startProject(form: FormData) {
  const raw = String(form.get("locale") ?? "en");
  const locale = isLocale(raw) ? raw : "en";
  const style = String(form.get("style") ?? "");
  const query = new URLSearchParams();
  if (STYLE_PACKS.some((p) => p.id === style)) query.set("style", style);
  const demo = form.get("demo") === "1";
  if (demo) query.set("demo", "1");
  // Same budget as POST /api/projects: past it, back to the start page instead of a new project.
  if (overBudget(await headers(), "create")) {
    redirect({ href: "/?busy=1", locale });
  }
  const p = await createProject(undefined, await ownerForNewProject());
  if (demo) {
    const { about, photo } = demoProfile(locale);
    await updateProject(p.id, { about, photo, name: about.name });
  }
  const qs = query.toString();
  redirect({ href: `/studio/${p.id}/start${qs ? `?${qs}` : ""}`, locale });
}
