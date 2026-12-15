import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Buttons. `primary` is the ONLY place the UI accent fills a surface — one per view.
 * Loading keeps the width (label stays, invisible) so layouts never jump.
 */
export const buttonVariants = cva(
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium " +
    "transition-[background-color,color,border-color,box-shadow,opacity] duration-150 ease-out " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-on-accent hover:bg-accent-hover shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.3)]",
        secondary: "bg-elevated text-fg border border-line-strong hover:bg-hover hover:border-line-strong",
        outline: "border border-line-strong text-fg hover:bg-hover",
        ghost: "text-muted hover:text-fg hover:bg-hover",
        danger: "bg-danger-soft text-danger hover:bg-danger hover:text-white",
        link: "text-accent-ink underline-offset-4 hover:underline px-0! h-auto!",
      },
      size: {
        sm: "h-8 rounded-md px-3 text-[13px] [&_svg]:size-3.5",
        md: "h-10 rounded-lg px-4 text-sm [&_svg]:size-4",
        lg: "h-12 rounded-xl px-6 text-[15px] [&_svg]:size-4",
        icon: "size-10 rounded-lg [&_svg]:size-4",
        "icon-sm": "size-8 rounded-md [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? children : (
        <>
          <span className={cn("inline-flex items-center gap-[inherit]", loading && "invisible")}>{children}</span>
          {loading && <Dots className="absolute" />}
        </>
      )}
    </Comp>
  );
}

/** Three-dot pulse used inside buttons (never a raw spinner). */
export function Dots({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 rounded-full bg-current opacity-60 motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 160}ms` }} />
      ))}
    </span>
  );
}
