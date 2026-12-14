import { spawn, type ChildProcess } from "node:child_process";
import { REPO_ROOT } from "./paths";

async function isUp(url: string) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

/** Returns a handle to stop the web app if we had to start it; null if one was already running. */
export async function ensureWebServer(baseUrl: string): Promise<ChildProcess | null> {
  if (await isUp(baseUrl)) return null;
  const proc = spawn("pnpm", ["--filter", "web", "dev"], { cwd: REPO_ROOT, stdio: "ignore", detached: true });
  for (let i = 0; i < 240; i++) {
    if (await isUp(baseUrl)) return proc;
    await new Promise((r) => setTimeout(r, 500));
  }
  stopServer(proc);
  throw new Error(`web app did not start on ${baseUrl}`);
}

export function stopServer(proc: ChildProcess | null) {
  if (!proc?.pid) return;
  try {
    process.kill(-proc.pid, "SIGTERM"); // whole process group (pnpm → next)
  } catch {
    /* already gone */
  }
}
