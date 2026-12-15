import { NextResponse } from "next/server";
import { duplicateProject } from "@/server/projects";
import { fail } from "@/server/http";

export const runtime = "nodejs";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await duplicateProject((await params).id);
  return p ? NextResponse.json({ id: p.id, project: p }, { status: 201 }) : fail(404, "not_found", "This project doesn't exist any more.");
}
