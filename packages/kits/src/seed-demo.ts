/**
 * Demo organisation: "Northwind Demo" with a brand lock and 20 fake employees (placeholder
 * silhouettes, .example emails). Everything except creating the owner account goes through the
 * owner's OWN session, so seeding exercises the same RLS paths as the app.
 *
 *   pnpm seed:demo        → prints the owner login and writes out/demo-employees.csv
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { placeholderAvatarSvg, placeholderLogoSvg } from "@banner/templates";
import { parseTagline } from "./brand";
import type { KitsEnv } from "./env";

const FIRST = ["Alex", "Sam", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Jamie", "Avery", "Quinn",
  "Robin", "Drew", "Kai", "Noor", "Lee", "Sasha", "Rowan", "Elliot", "Remy", "Skyler"];
const LAST = ["Rivera", "Okafor", "Lindqvist", "Tanaka", "Moreau", "Haddad", "Novak", "Singh", "Costa", "Fischer",
  "Mensah", "Kowalski", "Duarte", "Iyer", "Berg", "Nakamura", "Petrov", "Ahmed", "Walsh", "Romano"];
const ROLES: [string, string][] = [
  ["Account Executive", "Sales"], ["Solutions Engineer", "Sales"], ["Customer Success Lead", "Customer Success"],
  ["Data Engineer", "Engineering"], ["Senior Backend Engineer", "Engineering"], ["Product Designer", "Design"],
  ["Product Manager", "Product"], ["Head of Logistics", "Operations"], ["Recruiter", "People"], ["Marketing Manager", "Marketing"],
];

export type DemoEmployee = { name: string; email: string; job_title: string; department: string };

export function demoEmployees(n = 20, domain = "northwind.example"): DemoEmployee[] {
  return Array.from({ length: n }, (_, i) => {
    const [job_title, department] = ROLES[i % ROLES.length];
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    return { name: `${first} ${last}`, email: `${first}.${last}.${i + 1}@${domain}`.toLowerCase(), job_title, department };
  });
}

export function toCsv(rows: DemoEmployee[]): string {
  const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return ["name,email,job title,department,photo url", ...rows.map((r) => [r.name, r.email, r.job_title, r.department, ""].map(q).join(","))].join("\n");
}

export type DemoOrg = {
  orgId: string;
  owner: { email: string; password: string; client: SupabaseClient };
  employees: DemoEmployee[];
  csv: string;
};

const anonClient = (env: KitsEnv) =>
  createClient(env.supabaseUrl, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

export async function createConfirmedUser(env: KitsEnv, email: string, password: string) {
  const admin = createClient(env.supabaseUrl, env.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error && !/already/i.test(error.message)) throw new Error(`createUser ${email}: ${error.message}`);
  const client = anonClient(env);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw new Error(`sign in ${email}: ${s.error.message}`);
  return client;
}

export async function seedDemo(env: KitsEnv, opts: { suffix?: string; employees?: number; requireApproval?: boolean } = {}): Promise<DemoOrg> {
  const suffix = opts.suffix ?? "";
  const email = `demo-owner${suffix}@northwind.example`;
  const password = "demo-password-123";
  const owner = await createConfirmedUser(env, email, password);

  const org = await owner.rpc("create_organisation", { p_name: `Northwind Demo${suffix ? ` ${suffix}` : ""}` });
  if (org.error) throw new Error(`create_organisation: ${org.error.message}`);
  const orgId = org.data as string;
  if (opts.requireApproval === false) {
    const r = await owner.from("organisations").update({ require_approval: false }).eq("id", orgId);
    if (r.error) throw new Error(r.error.message);
  }

  // Brand lock: logo + generated theme + approved copy; employees may change photo, tagline and chips.
  const logoPath = `${orgId}/logo.svg`;
  const up = await owner.storage.from("brand-assets").upload(logoPath, new Blob([placeholderLogoSvg("Northwind")], { type: "image/svg+xml" }), { upsert: true });
  if (up.error) throw new Error(`logo upload: ${up.error.message}`);
  const brand = await owner.from("brand_locks").update({
    name: "Northwind",
    logo_path: logoPath,
    palette: { base: "#0b6e4f", accent: "#f2c14e" },
    fonts: { sans: "inter", serif: "playfair" },
    allowed_presets: ["midnight-glow"],
    taglines: [
      parseTagline("Moving freight *faster* across Europe."),
      parseTagline("Logistics that simply *works*."),
      parseTagline("Building the *calmest* supply chains."),
    ],
    claims: ["Trusted by 400+ shippers in 14 countries.", "On-time delivery 98.7% in 2026."],
    chips: ["Freight", "Warehousing", "Customs"],
    cta: "Let's talk",
    required_elements: ["logo"],
    unlocked: ["photo", "tagline", "chips"],
  }).eq("org_id", orgId);
  if (brand.error) throw new Error(`brand lock: ${brand.error.message}`);

  // Employees with placeholder avatars (uploaded to photos/<org>/<employee>/avatar.svg).
  const employees = demoEmployees(opts.employees ?? 20, `northwind${suffix}.example`.toLowerCase());
  const ins = await owner.from("employees")
    .insert(employees.map((e) => ({ org_id: orgId, ...e })))
    .select("id, email");
  if (ins.error) throw new Error(`employees: ${ins.error.message}`);
  for (const [i, row] of (ins.data as { id: string; email: string }[]).entries()) {
    const path = `${orgId}/${row.id}/avatar.svg`;
    const u = await owner.storage.from("photos").upload(path, new Blob([placeholderAvatarSvg(i)], { type: "image/svg+xml" }), { upsert: true });
    if (u.error) throw new Error(`avatar upload: ${u.error.message}`);
    const p = await owner.from("employees").update({ photo_path: path }).eq("id", row.id);
    if (p.error) throw new Error(`photo_path: ${p.error.message}`);
  }
  return { orgId, owner: { email, password, client: owner }, employees, csv: toCsv(employees) };
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const { kitsEnv } = await import("./env");
  const { REPO_ROOT } = await import("./supabase-status");
  const env = kitsEnv();
  const demo = await seedDemo(env, { suffix: process.argv[2] ?? "" });
  mkdirSync(join(REPO_ROOT, "out"), { recursive: true });
  const csvPath = join(REPO_ROOT, "out/demo-employees.csv");
  writeFileSync(csvPath, demo.csv);
  console.log(`Seeded org ${demo.orgId}\n  owner: ${demo.owner.email} / ${demo.owner.password}\n  CSV:   ${csvPath} (upload it on the admin page)`);
}
