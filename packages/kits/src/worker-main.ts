/** `pnpm worker`: render worker process (needs Redis, Supabase and the web app on :3000). */
import { kitsEnv } from "./env";
import { KitWorker } from "./worker";

const worker = await new KitWorker({ env: kitsEnv(), concurrency: Number(process.env.WORKER_CONCURRENCY ?? 2) }).start();
console.log("kit worker ready");
const stop = async () => {
  await worker.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
