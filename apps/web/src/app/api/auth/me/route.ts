import { NextResponse } from "next/server";
import { getViewer } from "@/server/auth";

export const runtime = "nodejs";

export async function GET() {
  const { user } = await getViewer();
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}
