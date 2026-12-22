import { NextResponse } from "next/server";
import { duplicateProject } from "@/server/projects";
import { fail, withProject } from "@/server/http";
import { limit } from "@/server/security";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const src = await withProject((await params).id);
  if (src instanceof NextResponse) return src;
  const limited = limit(req, "create");
  if (limited) return limited;
  const p = await duplicateProject(src.id);
  return p ? NextResponse.json({ id: p.id, project: p }, { status: 201 }) : fail(404, "not_found", "This project doesn't exist any more.");
}
