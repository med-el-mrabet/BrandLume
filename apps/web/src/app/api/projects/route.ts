import { NextResponse } from "next/server";
import { createProject, listProjects } from "@/server/projects";

export const runtime = "nodejs";

/** POST /api/projects → { id } (new empty project). GET → all projects, newest first. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const p = await createProject(typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 80) : undefined);
  return NextResponse.json({ id: p.id, project: p }, { status: 201 });
}

export async function GET() {
  return NextResponse.json({ projects: await listProjects() });
}
