import "server-only";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getProject, projectOwner } from "./projects";
import { canAccess, getViewer } from "./auth";
import type { ProjectDTO } from "@/lib/studio/types";
import { TEST_HOOKS } from "./security";

/** Every API error has the same shape; `message` is user-facing (shown with "Try again"). */
export type ApiError = { error: { code: string; message: string } };

export const fail = (status: number, code: string, message: string) =>
  NextResponse.json<ApiError>({ error: { code, message } }, { status });

/** The project if the viewer owns it; someone else's project answers exactly like a missing one. */
export async function ownedProject(id: string): Promise<ProjectDTO | null> {
  const p = await getProject(id);
  if (!p) return null;
  // Test hook (isolated Playwright server only): global setup wipes every owner's projects.
  if (TEST_HOOKS && (await headers()).get("x-test-all-owners") === "1") return p;
  return canAccess((await projectOwner(id)) ?? null, await getViewer()) ? p : null;
}

export async function withProject(id: string): Promise<ProjectDTO | NextResponse> {
  const p = await ownedProject(id);
  return p ?? fail(404, "not_found", "This project doesn't exist any more.");
}

/** Server-sent events over a POST response (fetch + ReadableStream on the client). */
export function sse(run: (send: (event: string, data: unknown) => void, signal: AbortSignal) => Promise<void>, req: Request) {
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try { controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { closed = true; }
      };
      try {
        await run(send, req.signal);
      } catch (e) {
        console.error("[sse]", e);
        send("error", { code: "internal", message: "Something went wrong on our side. Please try again." });
      } finally {
        closed = true;
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
