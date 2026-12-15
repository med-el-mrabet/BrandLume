import "server-only";

/**
 * Tiny in-process job queue: heavy work (photo processing, Playwright renders) runs with a
 * fixed concurrency so a burst of clicks can't start 10 Chromium renders at once.
 * Local v1 only; a BullMQ queue can replace it behind the same `enqueue` call.
 */
class Queue {
  private running = 0;
  private waiting: (() => void)[] = [];
  constructor(private concurrency: number) {}
  get pending() { return this.waiting.length; }
  async enqueue<T>(job: () => Promise<T>): Promise<T> {
    if (this.running >= this.concurrency) await new Promise<void>((r) => this.waiting.push(r));
    this.running++;
    try {
      return await job();
    } finally {
      this.running--;
      this.waiting.shift()?.();
    }
  }
}

const g = globalThis as unknown as { __queues?: Record<string, Queue> };
g.__queues ??= {};
export const queue = (name: "photo" | "render", concurrency = 1) => (g.__queues![name] ??= new Queue(concurrency));
