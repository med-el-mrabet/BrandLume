import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db, leads } from "@/server/db";
import { rateLimited, validEmail } from "@/server/auth";
import { fail } from "@/server/http";

export const runtime = "nodejs";

const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];

/** POST { name, email, company, size, message? } → 201. "For teams" enquiries. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(`lead:${ip}`, 5, 60 * 60_000)) return fail(429, "rate_limited", "Too many requests. Please try again later.");
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const lead = { name: s("name", 80), email: s("email", 200), company: s("company", 120), size: s("size", 20), message: s("message", 1000) || null };
  if (!lead.name) return fail(400, "invalid_name", "Please enter your name.");
  if (!validEmail(lead.email)) return fail(400, "invalid_email", "Please enter a valid work email.");
  if (!lead.company) return fail(400, "invalid_company", "Please enter your company.");
  if (!SIZES.includes(lead.size)) return fail(400, "invalid_size", "Please choose your team size.");
  await db.insert(leads).values({ id: randomUUID(), ...lead, createdAt: Date.now() });
  return NextResponse.json({ ok: true }, { status: 201 });
}
