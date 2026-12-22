import "server-only";
import { randomUUID } from "node:crypto";
import { desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db, projects, versions } from "./db";
import { storage } from "./storage";
import type { About, PhotoAsset, ProjectDTO, StudioDoc, VariantDTO, VersionDTO } from "@/lib/studio/types";

/** Project repository: the only module that touches the DB (swap for Supabase later). */

const now = () => Date.now();
/** 20 hex chars = 80 random bits: project ids double as capability URLs for files. */
const newId = () => randomUUID().replace(/-/g, "").slice(0, 20);

function toDTO(r: typeof projects.$inferSelect): ProjectDTO {
  return {
    id: r.id, name: r.name, stage: r.stage as ProjectDTO["stage"],
    about: (r.about as About) ?? null, photo: (r.photo as PhotoAsset) ?? null, doc: (r.doc as StudioDoc) ?? null,
    variants: (r.variants as VariantDTO[]) ?? null, thumb: r.thumb, createdAt: r.createdAt, updatedAt: r.updatedAt,
  };
}

export async function createProject(name = "Untitled banner", owner: string | null = null): Promise<ProjectDTO> {
  const t = now();
  const row = { id: newId(), name, stage: "start" as const, owner, createdAt: t, updatedAt: t };
  await db.insert(projects).values(row);
  return (await getProject(row.id))!;
}

export async function getProject(id: string): Promise<ProjectDTO | null> {
  if (!/^[a-z0-9]{6,32}$/.test(id)) return null;
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ? toDTO(rows[0]) : null;
}

/** Owner of a project (never sent to the client: the visitor id is an httpOnly cookie value). */
export async function projectOwner(id: string): Promise<string | null | undefined> {
  const rows = await db.select({ owner: projects.owner }).from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] ? rows[0].owner : undefined;
}

/** Ownerless rows (local data from before accounts) are listed in development only. */
const LEGACY_VISIBLE = process.env.NODE_ENV !== "production";

/** Projects of these owners (+ legacy ownerless rows in dev); `owners = "all"` only for test hooks. */
export async function listProjects(owners: string[] | "all"): Promise<ProjectDTO[]> {
  const q = db.select().from(projects);
  const rows = owners === "all"
    ? await q.orderBy(desc(projects.updatedAt))
    : await q.where(LEGACY_VISIBLE
      ? (owners.length ? or(inArray(projects.owner, owners), isNull(projects.owner)) : isNull(projects.owner))
      : inArray(projects.owner, owners.length ? owners : ["-"])).orderBy(desc(projects.updatedAt));
  return rows.map(toDTO);
}

export type ProjectPatch = Partial<Pick<ProjectDTO, "name" | "stage" | "about" | "photo" | "doc" | "variants" | "thumb">>;

export async function updateProject(id: string, patch: ProjectPatch): Promise<ProjectDTO | null> {
  const set: Record<string, unknown> = { updatedAt: now() };
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) set[k] = v;
  await db.update(projects).set(set).where(eq(projects.id, id));
  return getProject(id);
}

export async function deleteProject(id: string) {
  await db.delete(versions).where(eq(versions.projectId, id));
  await db.delete(projects).where(eq(projects.id, id));
  await storage.remove(`projects/${id}`);
}

export async function duplicateProject(id: string): Promise<ProjectDTO | null> {
  const p = await getProject(id);
  if (!p) return null;
  const t = now();
  const copy = { ...p, id: newId(), name: `${p.name} (copy)`, createdAt: t, updatedAt: t };
  await db.insert(projects).values({
    id: copy.id, name: copy.name, stage: copy.stage, about: copy.about, photo: copy.photo, doc: copy.doc,
    variants: copy.variants, thumb: copy.thumb, owner: (await projectOwner(id)) ?? null, createdAt: t, updatedAt: t,
  });
  return getProject(copy.id);
}

export async function listVersions(projectId: string): Promise<VersionDTO[]> {
  const rows = await db.select().from(versions).where(eq(versions.projectId, projectId)).orderBy(desc(versions.createdAt));
  return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind as VersionDTO["kind"], createdAt: r.createdAt, doc: r.doc as StudioDoc }));
}

export async function addVersion(projectId: string, name: string, doc: StudioDoc, kind: VersionDTO["kind"] = "manual"): Promise<VersionDTO> {
  const v = { id: newId(), projectId, name: name.slice(0, 60) || "Snapshot", kind, doc, createdAt: now() };
  await db.insert(versions).values(v);
  return { id: v.id, name: v.name, kind, createdAt: v.createdAt, doc };
}

export async function getVersion(projectId: string, versionId: string): Promise<VersionDTO | null> {
  const all = await listVersions(projectId);
  return all.find((v) => v.id === versionId) ?? null;
}
