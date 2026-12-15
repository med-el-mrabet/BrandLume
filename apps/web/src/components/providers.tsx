"use client";

import { ThemeProvider } from "next-themes";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/primitives";

/** App-wide providers: theme (dark-first), reduced-motion aware animation, tooltips, toasts. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
        <TooltipProvider>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              unstyled: true,
              classNames: {
                toast: "flex w-[356px] items-start gap-3 rounded-xl border border-line-strong bg-elevated p-3.5 text-sm text-fg shadow-pop",
                title: "font-medium",
                description: "mt-0.5 text-muted",
                icon: "mt-0.5 [&_svg]:size-4",
                success: "[&_[data-icon]]:text-success",
                error: "[&_[data-icon]]:text-danger",
                actionButton: "ms-auto h-7 shrink-0 rounded-md bg-fg px-2.5 text-xs font-medium text-bg",
                cancelButton: "h-7 shrink-0 rounded-md px-2.5 text-xs text-muted hover:bg-hover",
              },
            }}
          />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
