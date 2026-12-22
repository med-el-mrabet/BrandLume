import { NextResponse } from "next/server";
import { createProject, listProjects } from "@/server/projects";
import { getViewer, ownerForNewProject } from "@/server/auth";
import { limit, TEST_HOOKS } from "@/server/security";

export const runtime = "nodejs";

/** POST /api/projects → { id } (new empty project). GET → all projects, newest first. */
export async function POST(req: Request) {
  const limited = limit(req, "create");
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const p = await createProject(typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 80) : undefined, await ownerForNewProject());
  return NextResponse.json({ id: p.id, project: p }, { status: 201 });
}

/** GET → the viewer's projects. `?all=1` (every project) only exists on the isolated test server. */
export async function GET(req: Request) {
  const all = TEST_HOOKS && new URL(req.url).searchParams.get("all") === "1";
  return NextResponse.json({ projects: await listProjects(all ? "all" : (await getViewer()).owners) });
}
