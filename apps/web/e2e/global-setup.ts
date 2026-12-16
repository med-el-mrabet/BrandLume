import type { FullConfig } from "@playwright/test";

/**
 * Every run starts from an empty TEST database (storage-test/, never the developer's storage/).
 * `?all=1` (only honoured with STUDIO_TEST_HOOKS=1) lists every owner's projects; DELETE of a
 * `x-test-all-owners` lets the wipe delete them (same STUDIO_TEST_HOOKS guard).
 */
export default async function globalSetup(config: FullConfig) {
  const base = config.projects[0]?.use.baseURL ?? "http://localhost:3100";
  if (!base.includes(":3100")) throw new Error(`refusing to wipe projects on ${base}: tests only run against the isolated :3100 server`);
  const { projects } = await (await fetch(`${base}/api/projects?all=1`)).json() as { projects: { id: string }[] };
  await Promise.all(projects.map((p) => fetch(`${base}/api/projects/${p.id}`, { method: "DELETE", headers: { "x-test-all-owners": "1" } })));
}
