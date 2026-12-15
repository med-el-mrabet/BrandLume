"use client";

import * as React from "react";
import type { BannerSpecInput } from "@banner/templates";
import type { CriterionDTO } from "@/lib/studio/types";
import type { FixDTO } from "@/lib/studio/guardrails";

export type ScoreCard = { overall: number; hardFail: boolean; criteria: CriterionDTO[]; fixes: FixDTO[] };
export type ScoreState = { card: ScoreCard | null; checking: boolean; error: string | null; at: number | null };

/**
 * The deterministic scorer (/api/score → real render + art-director criteria), debounced so it
 * runs once the user pauses. The previous card stays visible (marked "checking") meanwhile.
 */
export function useScore(spec: BannerSpecInput, delay = 1200): ScoreState & { recheck: () => void } {
  const [state, setState] = React.useState<ScoreState>({ card: null, checking: true, error: null, at: null });
  const key = JSON.stringify(spec);
  const [nonce, setNonce] = React.useState(0);
  React.useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, checking: true }));
    const id = setTimeout(async () => {
      try {
        const res = await fetch("/api/score", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ spec: JSON.parse(key) }), signal: ctrl.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message ?? "check failed");
        setState({ card: data, checking: false, error: null, at: Date.now() });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setState((s) => ({ ...s, checking: false, error: (e as Error).message }));
      }
    }, delay);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [key, delay, nonce]);
  return { ...state, recheck: () => setNonce((n) => n + 1) };
}
