"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Polls the server component while kits are rendering (progress bar + grid update live). */
export function AutoRefresh({ active, everyMs = 2000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [active, everyMs, router]);
  return null;
}
