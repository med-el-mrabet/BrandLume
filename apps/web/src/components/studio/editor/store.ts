"use client";

import * as React from "react";
import { api, ApiError } from "@/lib/studio/client";
import { guard, type GuardNote } from "@/lib/studio/guardrails";
import type { StudioDoc } from "@/lib/studio/types";

export type SaveState = "saved" | "dirty" | "saving" | "error" | "gone";

type State = { doc: StudioDoc; past: StudioDoc[]; future: StudioDoc[]; lastKey: string | null; lastAt: number };
type Action =
  | { type: "update"; doc: StudioDoc; key?: string }
  | { type: "undo" } | { type: "redo" }
  | { type: "replace"; doc: StudioDoc };

const HISTORY = 100;
/** Edits with the same key within this window merge into one undo step (typing, dragging). */
const COALESCE_MS = 900;

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "update": {
      const now = Date.now();
      const merge = a.key && a.key === s.lastKey && now - s.lastAt < COALESCE_MS;
      return {
        doc: a.doc,
        past: merge ? s.past : [...s.past, s.doc].slice(-HISTORY),
        future: [],
        lastKey: a.key ?? null,
        lastAt: now,
      };
    }
    case "undo": {
      if (!s.past.length) return s;
      return { doc: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.doc, ...s.future], lastKey: null, lastAt: 0 };
    }
    case "redo": {
      if (!s.future.length) return s;
      return { doc: s.future[0], past: [...s.past, s.doc], future: s.future.slice(1), lastKey: null, lastAt: 0 };
    }
    case "replace":
      return { doc: a.doc, past: [...s.past, s.doc].slice(-HISTORY), future: [], lastKey: null, lastAt: 0 };
  }
}

/**
 * The Studio document store: ONE brand state for every artboard, undo/redo with coalescing,
 * guardrails on every edit (closest good version + notes), and debounced autosave.
 */
export function useStudioDoc(projectId: string, initial: StudioDoc) {
  const [state, dispatch] = React.useReducer(reducer, null, () => ({ doc: guard(initial).doc, past: [], future: [], lastKey: null, lastAt: 0 }));
  const [notes, setNotes] = React.useState<{ id: number; notes: GuardNote[] } | null>(null);
  const [save, setSave] = React.useState<SaveState>("saved");
  const [savedAt, setSavedAt] = React.useState<number>(Date.now());
  const docRef = React.useRef(state.doc);
  docRef.current = state.doc;

  const update = React.useCallback((fn: (d: StudioDoc) => StudioDoc, key?: string) => {
    const { doc, notes: n } = guard(fn(docRef.current));
    dispatch({ type: "update", doc, key });
    if (n.length) setNotes({ id: Date.now(), notes: n });
  }, []);
  const replace = React.useCallback((doc: StudioDoc) => dispatch({ type: "replace", doc: guard(doc).doc }), []);
  const undo = React.useCallback(() => dispatch({ type: "undo" }), []);
  const redo = React.useCallback(() => dispatch({ type: "redo" }), []);

  // Autosave: 700 ms after the last change; retries on the next change if it failed.
  const first = React.useRef(true);
  const flush = React.useCallback(async () => {
    setSave("saving");
    try {
      await api(`/api/projects/${projectId}`, { method: "PATCH", json: { doc: docRef.current } });
      setSave("saved");
      setSavedAt(Date.now());
    } catch (e) {
      // Deleted elsewhere: stop retrying; the Studio shows the "no longer exists" page.
      setSave(e instanceof ApiError && e.status === 404 ? "gone" : "error");
    }
  }, [projectId]);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSave("dirty");
    const id = setTimeout(flush, 700);
    return () => clearTimeout(id);
  }, [state.doc, flush]);
  // Don't lose the last edit when the tab closes.
  React.useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => { if (save === "dirty" || save === "saving") e.preventDefault(); };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [save]);

  return {
    doc: state.doc, update, replace, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0,
    notes, clearNotes: () => setNotes(null), save, savedAt, retrySave: flush,
  };
}
export type StudioStore = ReturnType<typeof useStudioDoc>;
