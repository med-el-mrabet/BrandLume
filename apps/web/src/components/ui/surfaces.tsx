import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Card ─────────────────────────────────────────────── */
export function Card({ className, interactive, ...p }: React.ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div className={cn(
      "rounded-2xl border border-line bg-panel",
      interactive && "transition-[border-color,background-color] duration-150 hover:border-line-strong hover:bg-elevated",
      className,
    )} {...p} />
  );
}

/* ── Badge ────────────────────────────────────────────── */
const badge = cva("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium [&_svg]:size-3", {
  variants: {
    tone: {
      neutral: "border border-line-strong bg-elevated text-muted",
      accent: "bg-accent-soft text-accent-ink",
      success: "bg-[color-mix(in_oklab,var(--success)_14%,transparent)] text-success",
      warning: "bg-[color-mix(in_oklab,var(--warning)_14%,transparent)] text-warning",
      danger: "bg-danger-soft text-danger",
    },
    size: { sm: "h-5 px-2 text-2xs", md: "h-6 px-2.5 text-xs" },
  },
  defaultVariants: { tone: "neutral", size: "md" },
});
export function Badge({ className, tone, size, ...p }: React.ComponentProps<"span"> & VariantProps<typeof badge>) {
  return <span className={cn(badge({ tone, size }), className)} {...p} />;
}

/* ── Kbd ──────────────────────────────────────────────── */
export function Kbd({ className, ...p }: React.ComponentProps<"kbd">) {
  return (
    <kbd className={cn(
      "inline-grid h-5 min-w-5 place-items-center rounded-[5px] border border-line-strong bg-elevated px-1 font-sans text-2xs font-medium text-muted shadow-[0_1px_0_var(--line-strong)]",
      className,
    )} {...p} />
  );
}

/* ── Skeleton (shaped like the real content; never a spinner) ── */
export function Skeleton({ className, ...p }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("skeleton rounded-lg", className)} {...p} />;
}

/* ── Callout (inline status: info, success, warning, error) ── */
const ICONS = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle };
const TONE = {
  info: "text-accent-ink",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};
export function Callout({
  tone = "info", title, children, action, className,
}: { tone?: keyof typeof ICONS; title?: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const Icon = ICONS[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn(
      "flex items-start gap-3 rounded-xl border border-line bg-panel p-3.5 text-sm", className,
    )}>
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", TONE[tone])} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium text-fg">{title}</p>}
        {children && <div className={cn("text-muted", title && "mt-0.5")}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

/* ── Empty state ──────────────────────────────────────── */
export function EmptyState({
  icon, title, description, action, className,
}: { icon: React.ReactNode; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn(
      "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center", className,
    )}>
      <div className="grid size-11 place-items-center rounded-xl border border-line bg-elevated text-muted [&_svg]:size-5">{icon}</div>
      <h3 className="mt-4 text-[15px] font-semibold tracking-tight">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ── Swatch ───────────────────────────────────────────── */
export function Swatch({ color, label, className }: { color: string; label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="size-8 shrink-0 rounded-lg border border-line-strong shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]" style={{ background: color }} />
      {label && (
        <span className="leading-tight">
          <span className="block text-xs font-medium">{label}</span>
          <span className="block font-mono text-2xs uppercase text-subtle">{color}</span>
        </span>
      )}
    </div>
  );
}

/* ── Section heading (eyebrow + title with serif accent + lede) ── */
export function SectionHeading({
  eyebrow, title, lede, align = "center", className, as: H = "h2",
}: { eyebrow?: string; title: React.ReactNode; lede?: React.ReactNode; align?: "center" | "start"; className?: string; as?: "h1" | "h2" }) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl", className)}>
      {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">{eyebrow}</p>}
      <H className={cn("text-title font-semibold tracking-[-0.035em] text-balance", eyebrow && "mt-3")}>{title}</H>
      {lede && <p className={cn("mt-4 text-[17px] leading-relaxed text-muted text-pretty", align === "center" && "mx-auto max-w-2xl")}>{lede}</p>}
    </div>
  );
}
