import { NextResponse } from "next/server";
import { findUserByEmail, rateLimited, signInAs, verifyPassword } from "@/server/auth";
import { fail } from "@/server/http";

export const runtime = "nodejs";

/** POST { email, password } → { user }. Error codes: bad_credentials|rate_limited. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(b.email ?? "").trim();
  if (rateLimited(`signin:${ip}`, 20) || rateLimited(`signin:${email.toLowerCase()}`)) {
    return fail(429, "rate_limited", "Too many attempts. Please wait a few minutes.");
  }
  const row = email ? await findUserByEmail(email) : null;
  // Same answer (and similar time) whether the email exists or not.
  const ok = await verifyPassword(String(b.password ?? ""), row?.passwordHash ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  if (!row || !ok) return fail(401, "bad_credentials", "Email or password is incorrect.");
  const user = { id: row.id, email: row.email, name: row.name };
  await signInAs(user);
  return NextResponse.json({ user });
}
