"use client";
import { useState, useTransition } from "react";
import { regenerate, review, sendLinks } from "./actions";

export type ReviewKit = {
  id: string; status: string; error: string | null;
  employee: { id: string; name: string; email: string; job_title: string };
  variants: { url: string | null; score: number }[];
};

const STATUS_STYLE: Record<string, string> = {
  queued: "text-white/60", rendering: "text-sky-300", failed: "text-red-400",
  pending_approval: "text-amber-300", rejected: "text-red-300", released: "text-emerald-300",
};

export function ReviewGrid({ orgId, kits, requireApproval }: { orgId: string; kits: ReviewKit[]; requireApproval: boolean }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState(requireApproval ? "pending_approval" : "all");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const shown = kits.filter((k) => filter === "all" || k.status === filter);
  const ids = [...sel].filter((id) => shown.some((k) => k.id === id));
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => { setMsg(await fn()); setSel(new Set()); });
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Review kits</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select className="field" value={filter} onChange={(e) => setFilter(e.target.value)}>
            {["all", "pending_approval", "released", "rejected", "failed", "rendering", "queued"].map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")} ({s === "all" ? kits.length : kits.filter((k) => k.status === s).length})</option>
            ))}
          </select>
          <button className="btn" onClick={() => setSel(new Set(shown.map((k) => k.id)))}>Select all</button>
          <button className="btn-primary" disabled={pending || !ids.length} onClick={() => run(() => review(orgId, ids, "released"))}>Approve &amp; release ({ids.length})</button>
          <button className="btn" disabled={pending || !ids.length} onClick={() => run(() => review(orgId, ids, "rejected"))}>Reject</button>
          <button className="btn" disabled={pending || !ids.length} onClick={() => run(() => regenerate(orgId, ids))}>Regenerate</button>
          <button className="btn" disabled={pending || !ids.length}
            onClick={() => run(() => sendLinks(orgId, kits.filter((k) => ids.includes(k.id)).map((k) => k.employee.id)))}>Send links</button>
        </div>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-300" : "text-red-400"}`}>{msg.message}</p>}
      <ul className="grid gap-4 lg:grid-cols-2">
        {shown.map((k) => (
          <li key={k.id} className={`space-y-2 rounded-lg border p-3 ${sel.has(k.id) ? "border-white/60" : "border-white/10"}`}>
            <label className="flex cursor-pointer items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={sel.has(k.id)} onChange={() => toggle(k.id)} />
                <span className="font-medium">{k.employee.name}</span>
                <span className="text-white/50">{k.employee.job_title}</span>
              </span>
              <span className={STATUS_STYLE[k.status]}>{k.status.replace("_", " ")}</span>
            </label>
            {k.error && <p className="text-xs text-red-400">{k.error}</p>}
            <div className="grid grid-cols-3 gap-1">
              {k.variants.map((v, i) => (
                <figure key={i} className="space-y-0.5">
                  {v.url ? <img src={v.url} alt={`Variant ${i + 1}`} className="w-full rounded" /> : <div className="aspect-[4/1] rounded bg-white/5" />}
                  <figcaption className="text-[10px] text-white/40">#{i + 1} · score {v.score}</figcaption>
                </figure>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="text-sm text-white/50">Nothing here.</p>}
    </section>
  );
}
