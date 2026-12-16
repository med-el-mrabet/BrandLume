import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * App schema: accounts (users + sessions), projects owned by a user ("u:<id>") or, before sign-up,
 * by an anonymous visitor cookie ("v:<id>"), team enquiries. JSON columns hold the shared Studio types (lib/studio/types.ts).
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
  /** "u:<userId>" | "v:<visitorId>"; null = legacy local row (pre-accounts), readable by anyone. */
  owner: text("owner"),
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

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: integer("created_at").notNull(),
});

/** Session ids are stored hashed (sha256): a leaked DB can't be replayed as cookies. */
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

/** "For teams" enquiries (Company mode is sold by conversation in this version). */
export const leads = sqliteTable("leads", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company").notNull(),
  size: text("size").notNull(),
  message: text("message"),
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
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, company TEXT NOT NULL, size TEXT NOT NULL,
  message TEXT, created_at INTEGER NOT NULL
);
`;

/** Columns added after a table first shipped (SQLite has no ADD COLUMN IF NOT EXISTS). */
export const ADDED_COLUMNS: [table: string, column: string, ddl: string][] = [
  ["projects", "owner", "ALTER TABLE projects ADD COLUMN owner TEXT"],
];
export const MIGRATION = DDL;
