import "server-only";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { ADDED_COLUMNS, MIGRATION, leads, projects, sessions, users, versions } from "./schema";
import { STORAGE_ROOT } from "./storage";

/**
 * SQLite via Node's built-in driver (no native build step) behind Drizzle's proxy driver.
 * One file: storage/app.db. Tables are created on first use.
 */
const DB_PATH = process.env.DB_PATH ?? `${STORAGE_ROOT}/app.db`;

function open() {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const raw = new DatabaseSync(DB_PATH);
  raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return raw;
}

/** Idempotent; re-run when the schema changes (the connection outlives dev hot reloads). */
function migrate(raw: DatabaseSync) {
  raw.exec(MIGRATION);
  for (const [table, column, ddl] of ADDED_COLUMNS) {
    const cols = raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === column)) raw.exec(ddl);
  }
  raw.exec("CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner, updated_at)");
}

const g = globalThis as unknown as { __bannerDb?: DatabaseSync; __bannerSchema?: string };
const raw = (g.__bannerDb ??= open());
const schemaKey = MIGRATION + ADDED_COLUMNS.map((c) => c[2]).join(";");
if (g.__bannerSchema !== schemaKey) {
  migrate(raw);
  g.__bannerSchema = schemaKey;
}

export const db = drizzle(async (sql, params, method) => {
  const stmt = raw.prepare(sql);
  if (method === "run") {
    stmt.run(...(params as never[]));
    return { rows: [] };
  }
  stmt.setReturnArrays?.(true);
  const rows = stmt.all(...(params as never[])) as unknown as unknown[][];
  return { rows: method === "get" ? (rows[0] as never) : rows };
}, { schema: { projects, versions, users, sessions, leads } });

export { projects, versions, users, sessions, leads };
