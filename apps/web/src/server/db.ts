import "server-only";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { MIGRATION, projects, versions } from "./schema";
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
  raw.exec(MIGRATION);
  return raw;
}

const g = globalThis as unknown as { __bannerDb?: DatabaseSync };
const raw = (g.__bannerDb ??= open());

export const db = drizzle(async (sql, params, method) => {
  const stmt = raw.prepare(sql);
  if (method === "run") {
    stmt.run(...(params as never[]));
    return { rows: [] };
  }
  stmt.setReturnArrays?.(true);
  const rows = stmt.all(...(params as never[])) as unknown as unknown[][];
  return { rows: method === "get" ? (rows[0] as never) : rows };
}, { schema: { projects, versions } });

export { projects, versions };
