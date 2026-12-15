"use client";

/**
 * Small Radix-backed primitives, styled with the app tokens (shadcn-style, owned code).
 * Tabs · Switch · Slider · Tooltip · Segmented · Accordion · Progress · Separator · Dialog
 */
import * as React from "react";
import {
  Accordion as A, Dialog as D, Progress as P, Separator as S, Slider as Sl, Switch as Sw,
  Tabs as T, ToggleGroup as TG, Tooltip as Tt,
} from "radix-ui";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Tabs ──────────────────────────────────────────────── */
export const Tabs = T.Root;
export function TabsList({ className, ...p }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("inline-flex h-10 w-fit items-center gap-1 rounded-xl border border-line bg-sunken p-1", className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-muted transition-colors duration-150",
        "hover:text-fg data-[state=active]:bg-elevated data-[state=active]:text-fg data-[state=active]:shadow-[0_0_0_1px_var(--line-strong)]",
        "[&_svg]:size-3.5",
        className,
      )}
      {...p}
    />
  );
}
export function TabsContent({ className, ...p }: React.ComponentProps<typeof T.Content>) {
  return <T.Content className={cn("outline-none data-[state=active]:animate-fade-up", className)} {...p} />;
}

/* ── Segmented control (single choice, e.g. Desktop / Mobile) ── */
export function Segmented<V extends string>({
  value, onValueChange, options, label, size = "md", className,
}: {
  value: V;
  onValueChange: (v: V) => void;
  options: { value: V; label: React.ReactNode; icon?: React.ReactNode }[];
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <TG.Root
      type="single" value={value} aria-label={label}
      onValueChange={(v) => v && onValueChange(v as V)}
      className={cn("inline-flex w-fit items-center gap-0.5 rounded-lg border border-line bg-sunken p-0.5", className)}
    >
      {options.map((o) => (
        <TG.Item key={o.value} value={o.value} className={cn(
          "inline-flex items-center gap-1.5 rounded-md font-medium text-muted transition-colors duration-150 hover:text-fg",
          "data-[state=on]:bg-elevated data-[state=on]:text-fg data-[state=on]:shadow-[0_0_0_1px_var(--line-strong)]",
          size === "sm" ? "h-7 px-2.5 text-xs [&_svg]:size-3.5" : "h-8 px-3 text-[13px] [&_svg]:size-4",
        )}>
          {o.icon}{o.label}
        </TG.Item>
      ))}
    </TG.Root>
  );
}

/* ── Switch ───────────────────────────────────────────── */
export function Switch({ className, ...p }: React.ComponentProps<typeof Sw.Root>) {
  return (
    <Sw.Root className={cn(
      "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line-strong bg-press p-0.5 transition-colors duration-150",
      "data-[state=checked]:border-transparent data-[state=checked]:bg-accent disabled:opacity-50",
      className,
    )} {...p}>
      <Sw.Thumb className="block size-3.5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4" />
    </Sw.Root>
  );
}

/* ── Slider ───────────────────────────────────────────── */
export function Slider({ className, ...p }: React.ComponentProps<typeof Sl.Root>) {
  const count = (p.value ?? p.defaultValue ?? [0]).length;
  return (
    <Sl.Root className={cn("relative flex h-5 w-full touch-none select-none items-center", className)} {...p}>
      <Sl.Track className="relative h-1 grow overflow-hidden rounded-full bg-press">
        <Sl.Range className="absolute h-full bg-fg" />
      </Sl.Track>
      {Array.from({ length: count }, (_, i) => (
        <Sl.Thumb key={i} className="block size-4 rounded-full border border-line-strong bg-fg shadow-[0_1px_3px_rgb(0_0_0/0.4)] transition-[box-shadow] duration-150 hover:ring-4 hover:ring-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring" />
      ))}
    </Sl.Root>
  );
}

/* ── Tooltip ──────────────────────────────────────────── */
export const TooltipProvider = Tt.Provider;
export function Tooltip({ content, children, side = "top" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <Tt.Root delayDuration={300}>
      <Tt.Trigger asChild>{children}</Tt.Trigger>
      <Tt.Portal>
        <Tt.Content side={side} sideOffset={6} className="z-50 rounded-md border border-line-strong bg-elevated px-2 py-1 text-xs text-fg shadow-pop data-[state=delayed-open]:animate-fade-up">
          {content}
        </Tt.Content>
      </Tt.Portal>
    </Tt.Root>
  );
}

/* ── Accordion ────────────────────────────────────────── */
export const Accordion = A.Root;
export function AccordionItem({ className, ...p }: React.ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("border-b border-line", className)} {...p} />;
}
export function AccordionTrigger({ className, children, ...p }: React.ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header className="flex">
      <A.Trigger className={cn(
        "group flex flex-1 items-center justify-between gap-6 py-5 text-start text-[15px] font-medium text-fg transition-colors hover:text-fg/80",
        className,
      )} {...p}>
        {children}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-subtle transition-transform duration-200 ease-out group-data-[state=open]:rotate-180" />
      </A.Trigger>
    </A.Header>
  );
}
export function AccordionContent({ className, children, ...p }: React.ComponentProps<typeof A.Content>) {
  return (
    <A.Content className="overflow-hidden data-[state=closed]:animate-[collapse_200ms_var(--ease-out)] data-[state=open]:animate-[expand_200ms_var(--ease-out)]" {...p}>
      <div className={cn("pb-5 pe-10 text-sm leading-relaxed text-muted", className)}>{children}</div>
    </A.Content>
  );
}

/* ── Progress ─────────────────────────────────────────── */
export function Progress({ value, className, label }: { value: number; className?: string; label: string }) {
  return (
    <P.Root value={value} aria-label={label} className={cn("relative h-1 w-full overflow-hidden rounded-full bg-press", className)}>
      <P.Indicator className="h-full bg-accent transition-[width] duration-250 ease-out" style={{ width: `${value}%` }} />
    </P.Root>
  );
}

/* ── Separator ────────────────────────────────────────── */
export function Separator({ className, ...p }: React.ComponentProps<typeof S.Root>) {
  return <S.Root className={cn("shrink-0 bg-line data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch", className)} {...p} />;
}

/* ── Dialog / Sheet ───────────────────────────────────── */
export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
export function DialogContent({
  className, children, title, description, closeLabel = "Close", variant = "center", ...p
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string; closeLabel?: string; variant?: "center" | "sheet" }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_200ms_var(--ease-out)]" />
      <D.Content
        className={cn(
          "fixed z-50 border border-line-strong bg-panel shadow-pop outline-none",
          variant === "center"
            ? "left-1/2 top-1/2 w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6 data-[state=open]:animate-[dialog-in_200ms_var(--ease-out)]"
            : "inset-y-0 end-0 w-[min(360px,100vw)] p-6 data-[state=open]:animate-[sheet-in_250ms_var(--ease-out)]",
          className,
        )}
        {...p}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <D.Title className="text-base font-semibold tracking-tight">{title}</D.Title>
            {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
          </div>
          <D.Close className="-m-1 grid size-8 place-items-center rounded-md text-subtle transition-colors hover:bg-hover hover:text-fg" aria-label={closeLabel}>
            <X className="size-4" />
          </D.Close>
        </div>
        {children}
      </D.Content>
    </D.Portal>
  );
}
