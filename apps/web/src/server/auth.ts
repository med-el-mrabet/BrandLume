import "server-only";
import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, projects, sessions, users } from "./db";

/**
 * Accounts without third-party services: email + password (scrypt), opaque session cookie
 * (stored hashed), and an anonymous visitor cookie so anyone can start free without signing up.
 * Ownership: a project belongs to "u:<userId>" or, before sign-up, "v:<visitorId>"; signing up or
 * in claims the visitor's projects.
 */
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "bs_sid";
export const VISITOR_COOKIE = "bs_vid";
const SESSION_DAYS = 30;
const SECURE = (process.env.APP_ORIGIN ?? "").startsWith("https://");
const cookieOpts = (maxAgeDays: number) => ({
  httpOnly: true, sameSite: "lax" as const, secure: SECURE, path: "/", maxAge: maxAgeDays * 86400,
});

export type User = { id: string; email: string; name: string };
export type Viewer = { user: User | null; visitorId: string | null; owners: string[] };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const VISITOR_RE = /^[a-f0-9]{32}$/;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw.normalize("NFKC"), salt, 32);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, s, k] = stored.split("$");
  if (alg !== "scrypt" || !s || !k) return false;
  const expected = Buffer.from(k, "base64");
  const got = await scrypt(pw.normalize("NFKC"), Buffer.from(s, "base64"), expected.length);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200;

/** Who is looking: signed-in user (if any) + anonymous visitor id (if any). */
export async function getViewer(): Promise<Viewer> {
  const jar = await cookies();
  const vid = jar.get(VISITOR_COOKIE)?.value;
  const visitorId = vid && VISITOR_RE.test(vid) ? vid : null;
  let user: User | null = null;
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const rows = await db.select({ id: users.id, email: users.email, name: users.name })
      .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, sha(token)), gt(sessions.expiresAt, Date.now()))).limit(1);
    user = rows[0] ?? null;
  }
  const owners = [user && `u:${user.id}`, visitorId && `v:${visitorId}`].filter(Boolean) as string[];
  return { user, visitorId, owners };
}

/** The owner a NEW project gets; creates the visitor cookie on first use (route handlers / actions only). */
export async function ownerForNewProject(): Promise<string> {
  const v = await getViewer();
  if (v.user) return `u:${v.user.id}`;
  if (v.visitorId) return `v:${v.visitorId}`;
  const id = randomUUID().replace(/-/g, "");
  (await cookies()).set(VISITOR_COOKIE, id, cookieOpts(365));
  return `v:${id}`;
}

export function canAccess(owner: string | null, viewer: Viewer): boolean {
  if (owner === null) return true; // legacy local rows (before accounts)
  return viewer.owners.includes(owner);
}

export async function createUser(email: string, name: string, password: string): Promise<User> {
  const u = { id: randomUUID().replace(/-/g, "").slice(0, 16), email: normalizeEmail(email), name: name.trim().slice(0, 80), passwordHash: await hashPassword(password), createdAt: Date.now() };
  await db.insert(users).values(u);
  return { id: u.id, email: u.email, name: u.name };
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, normalizeEmail(email))).limit(1);
  return rows[0] ?? null;
}

/** Start a session for `user`, then move the visitor's projects into the account. */
export async function signInAs(user: User) {
  const token = randomBytes(32).toString("base64url");
  const t = Date.now();
  await db.delete(sessions).where(lt(sessions.expiresAt, t));
  await db.insert(sessions).values({ id: sha(token), userId: user.id, createdAt: t, expiresAt: t + SESSION_DAYS * 86400_000 });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOpts(SESSION_DAYS));
  const vid = jar.get(VISITOR_COOKIE)?.value;
  if (vid && VISITOR_RE.test(vid)) {
    await db.update(projects).set({ owner: `u:${user.id}` }).where(eq(projects.owner, `v:${vid}`));
  }
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha(token)));
  jar.delete(SESSION_COOKIE);
  // A fresh anonymous identity: the next visitor on this device doesn't see the account's projects.
  jar.delete(VISITOR_COOKIE);
}

/** Tiny in-memory limiter for auth attempts (per key, sliding window). Enough for one instance. */
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max = 10, windowMs = 10 * 60_000): boolean {
  const t = Date.now();
  const list = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
  list.push(t);
  hits.set(key, list);
  return list.length > max;
}

