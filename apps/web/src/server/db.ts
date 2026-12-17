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
  // busy_timeout FIRST: several processes (next build workers, a second server) may open a fresh
  // database at once; without it the loser fails with "database is locked" instead of waiting.
  raw.exec("PRAGMA busy_timeout = 15000;");
  raw.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return raw;
}

/** Idempotent; re-run when the schema changes (the connection outlives dev hot reloads). */
function migrate(raw: DatabaseSync) {
  // One writer at a time: concurrent first starts apply the schema one after the other.
  raw.exec("BEGIN IMMEDIATE");
  try {
    raw.exec(MIGRATION);
    for (const [table, column, ddl] of ADDED_COLUMNS) {
      const cols = raw.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
      if (!cols.some((c) => c.name === column)) raw.exec(ddl);
    }
    raw.exec("CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner, updated_at)");
    raw.exec("COMMIT");
  } catch (e) {
    raw.exec("ROLLBACK");
    throw e;
  }
}

/** SQLite answers "busy" without waiting while another connection sets up WAL: retry briefly. */
function retryBusy<T>(fn: () => T): T {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if ((e as { errcode?: number }).errcode !== 5 || i >= 60) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 + Math.random() * 100);
    }
  }
}

const g = globalThis as unknown as { __bannerDb?: DatabaseSync; __bannerSchema?: string };
const schemaKey = MIGRATION + ADDED_COLUMNS.map((c) => c[2]).join(";");

/**
 * Opened on the first query, not on import: `next build` imports every route in parallel workers
 * and must never touch (or create) the database.
 */
function conn(): DatabaseSync {
  const raw = (g.__bannerDb ??= retryBusy(open));
  if (g.__bannerSchema !== schemaKey) {
    retryBusy(() => migrate(raw));
    g.__bannerSchema = schemaKey;
  }
  return raw;
}

export const db = drizzle(async (sql, params, method) => {
  const stmt = conn().prepare(sql);
  if (method === "run") {
    stmt.run(...(params as never[]));
    return { rows: [] };
  }
  stmt.setReturnArrays?.(true);
  const rows = stmt.all(...(params as never[])) as unknown as unknown[][];
  return { rows: method === "get" ? (rows[0] as never) : rows };
}, { schema: { projects, versions, users, sessions, leads } });

export { projects, versions, users, sessions, leads };
