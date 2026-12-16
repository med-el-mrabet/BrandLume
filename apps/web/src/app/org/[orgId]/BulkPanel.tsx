"use client";
import { useState, useTransition } from "react";
import { retry, sendLinks, uploadCsv } from "./actions";

export type JobRow = {
  job_id: string; total: number; created_at: string; queued: number; rendering: number; failed: number;
  pending_approval: number; rejected: number; released: number; done: number;
};

export function BulkPanel({ orgId, jobs }: { orgId: string; jobs: JobRow[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => setMsg(await fn()));

  return (
    <section className="card space-y-5">
      <h2 className="text-lg font-semibold">People &amp; bulk generation</h2>
      <form className="flex flex-wrap items-center gap-3" action={(fd) => run(() => uploadCsv(orgId, fd))}>
        <input type="file" name="csv" accept=".csv,text/csv" className="text-sm" required />
        <button className="btn-primary" disabled={pending}>Upload CSV &amp; generate</button>
        <span className="text-xs text-white/50">Columns: name, email, job title, department, photo URL (optional)</span>
      </form>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-300" : "text-red-400"}`}>{msg.message}</p>}

      <ul className="space-y-3">
        {jobs.map((j) => {
          const pct = j.total ? Math.round(((j.done + j.failed) / j.total) * 100) : 0;
          return (
            <li key={j.job_id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{new Date(j.created_at).toLocaleString()} · {j.total} kits</span>
                <span className="text-white/60">
                  {j.done} done · {j.queued + j.rendering} in progress · <span className={j.failed ? "text-red-400" : ""}>{j.failed} failed</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
              </div>
              {j.failed > 0 && <button className="btn" disabled={pending} onClick={() => run(() => retry(orgId, j.job_id))}>Retry {j.failed} failed</button>}
            </li>
          );
        })}
        {!jobs.length && <li className="text-sm text-white/50">No bulk runs yet.</li>}
      </ul>

      <div className="flex items-center gap-3 border-t border-white/10 pt-4">
        <button className="btn" disabled={pending} onClick={() => run(() => sendLinks(orgId))}>Email magic links to everyone</button>
        <span className="text-xs text-white/50">Employees see their kit once it is released.</span>
      </div>
    </section>
  );
}
