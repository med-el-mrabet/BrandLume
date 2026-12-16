import { NextResponse } from "next/server";
import { createUser, findUserByEmail, rateLimited, signInAs, validEmail } from "@/server/auth";
import { fail } from "@/server/http";

export const runtime = "nodejs";

/** POST { name, email, password } → 201 { user }. Error codes: invalid_name|invalid_email|weak_password|email_taken|rate_limited. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(`signup:${ip}`)) return fail(429, "rate_limited", "Too many attempts. Please wait a few minutes.");
  const b = (await req.json().catch(() => ({}))) as { name?: string; email?: string; password?: string };
  const name = String(b.name ?? "").trim(), email = String(b.email ?? "").trim(), password = String(b.password ?? "");
  if (name.length < 1 || name.length > 80) return fail(400, "invalid_name", "Please enter your name.");
  if (!validEmail(email)) return fail(400, "invalid_email", "Please enter a valid email address.");
  if (password.length < 8 || password.length > 200) return fail(400, "weak_password", "Use at least 8 characters.");
  if (await findUserByEmail(email)) return fail(409, "email_taken", "An account already exists with this email. Sign in instead.");
  const user = await createUser(email, name, password);
  await signInAs(user);
  return NextResponse.json({ user }, { status: 201 });
}
