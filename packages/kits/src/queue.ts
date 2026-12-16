import { Queue, type ConnectionOptions } from "bullmq";

export const KIT_QUEUE = "kit-render";
export type KitJobData = { kitId: string };

/** Automatic retries per kit before it is marked `failed` (admins can retry after that). */
export const KIT_ATTEMPTS = 3;

export function redisConnection(redisUrl: string): ConnectionOptions {
  const u = new URL(redisUrl);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: Number(u.pathname.slice(1)) || 0,
    tls: u.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

let queue: Queue<KitJobData> | null = null;
export function kitQueue(redisUrl: string): Queue<KitJobData> {
  return (queue ??= new Queue<KitJobData>(KIT_QUEUE, { connection: redisConnection(redisUrl) }));
}

export async function enqueueKits(redisUrl: string, kitIds: string[]) {
  if (!kitIds.length) return;
  const now = Date.now();
  await kitQueue(redisUrl).addBulk(
    kitIds.map((kitId) => ({
      name: "render",
      data: { kitId },
      opts: {
        // Unique per enqueue; the worker's atomic claim (status queued → rendering) dedupes.
        jobId: `${kitId}:${now}`,
        attempts: KIT_ATTEMPTS,
        backoff: { type: "exponential", delay: 2_000 },
        removeOnComplete: 1_000,
        removeOnFail: 5_000,
      },
    })),
  );
}

export async function closeQueue() {
  await queue?.close();
  queue = null;
}
