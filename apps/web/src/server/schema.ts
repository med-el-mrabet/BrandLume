import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Local v1 schema (no login). JSON columns hold the shared Studio types (lib/studio/types.ts).
 * Swappable for Supabase later: app code only talks to server/projects.ts.
 */
export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** "start" = quick start not finished; "studio" = a variant was chosen. */
  stage: text("stage", { enum: ["start", "studio"] }).notNull().default("start"),
  about: text("about", { mode: "json" }),
  photo: text("photo", { mode: "json" }),
  doc: text("doc", { mode: "json" }),
  variants: text("variants", { mode: "json" }),
  /** Storage key of the latest banner thumbnail (My designs). */
  thumb: text("thumb"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const versions = sqliteTable("versions", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** "manual" (named snapshot) or "auto" (before a restore). */
  kind: text("kind", { enum: ["manual", "auto"] }).notNull().default("manual"),
  doc: text("doc", { mode: "json" }).notNull(),
  createdAt: integer("created_at").notNull(),
});

const DDL = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'start',
  about TEXT, photo TEXT, doc TEXT, variants TEXT, thumb TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS versions (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'manual', doc TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS versions_project ON versions(project_id, created_at);
`;
export const MIGRATION = DDL;
