import * as React from "react";
import { Label as LabelPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-lg border border-line-strong bg-sunken text-fg placeholder:text-subtle " +
  "transition-[border-color,box-shadow] duration-150 ease-out " +
  "hover:border-[color-mix(in_oklab,var(--fg)_24%,transparent)] " +
  "focus-visible:outline-none focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-ring/40 " +
  "aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/25 " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(control, "h-10 px-3 text-base sm:text-sm", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 resize-y px-3 py-2.5 text-base leading-relaxed sm:text-sm", className)} {...props} />;
}

export function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root className={cn("text-[13px] font-medium text-fg", className)} {...props} />;
}

/**
 * Label + control + hint/error, wired for screen readers (aria-describedby / aria-invalid).
 * Pass the control as the single child; Field injects id + aria props.
 */
export function Field({
  label, hint, error, optional, optionalLabel = "Optional", className, children, counter,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  optionalLabel?: string;
  className?: string;
  counter?: { value: number; max: number };
  children: React.ReactElement<Record<string, unknown>>;
}) {
  const id = React.useId();
  const descId = `${id}-desc`;
  const over = counter && counter.value > counter.max;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {optional && <span className="text-xs text-subtle">{optionalLabel}</span>}
      </div>
      {React.cloneElement(children, {
        id,
        "aria-describedby": hint || error ? descId : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {(hint || error || counter) && (
        <div className="flex items-start justify-between gap-3 text-xs">
          <p id={descId} className={cn(error ? "text-danger" : "text-subtle")}>{error ?? hint}</p>
          {counter && (
            <span className={cn("tabular-nums", over ? "text-danger" : "text-subtle")}>
              {counter.value}/{counter.max}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
