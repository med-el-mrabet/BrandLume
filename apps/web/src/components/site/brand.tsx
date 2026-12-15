import { cn } from "@/lib/utils";

/** Logo mark: a rounded tile crossed by the diagonal light beam every banner carries. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("size-6", className)}>
      <defs>
        <linearGradient id="bs-beam" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3b6ef5" stopOpacity="0" />
          <stop offset="0.5" stopColor="#7b9cff" />
          <stop offset="1" stopColor="#3b6ef5" stopOpacity="0" />
        </linearGradient>
        <clipPath id="bs-clip"><rect width="24" height="24" rx="7" /></clipPath>
      </defs>
      <g clipPath="url(#bs-clip)">
        <rect width="24" height="24" fill="currentColor" />
        <path d="M6 28 L17 -4 L22 -4 L11 28 Z" fill="url(#bs-beam)" />
        <rect x="11.5" y="9" width="8" height="2.2" rx="1.1" fill="var(--bg)" />
        <rect x="11.5" y="13" width="5" height="2.2" rx="1.1" fill="var(--bg)" opacity="0.6" />
      </g>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight", className)}>
      <LogoMark />
      <span>Banner <span className="accent-serif text-[17px] font-normal">Studio</span></span>
    </span>
  );
}
