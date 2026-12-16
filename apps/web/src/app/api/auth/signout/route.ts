import { NextResponse } from "next/server";
import { signOut } from "@/server/auth";

export const runtime = "nodejs";

export async function POST() {
  await signOut();
  return NextResponse.json({ ok: true });
}
