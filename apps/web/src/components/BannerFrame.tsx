"use client";
import { useEffect, useRef, useState } from "react";

/** The real /render canvas (1584×396) scaled to the container width. */
export function BannerFrame({ src }: { src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1584));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-lg border border-white/10" style={{ aspectRatio: "1584 / 396" }}>
      <iframe title="Banner preview" src={src} className="absolute left-0 top-0 origin-top-left border-0"
        style={{ width: 1584, height: 396, transform: `scale(${scale})` }} />
    </div>
  );
}
