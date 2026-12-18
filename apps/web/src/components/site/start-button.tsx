"use client";

import { useFormStatus } from "react-dom";
import { useLocale } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { startProject } from "@/app/actions";
import { cn } from "@/lib/utils";

/**
 * Every "Design my banner" CTA: creates a project (server action, POST) and opens its quick start.
 * `style` preselects a style pack; `demo` fills a fictional sample profile. Works without JavaScript.
 */
export function StartButton({ children, className, buttonClassName, size = "md", variant = "primary", arrow = true, style, demo, label }: {
  children: React.ReactNode; className?: string; buttonClassName?: string; size?: ButtonProps["size"]; variant?: ButtonProps["variant"]; arrow?: boolean;
  style?: string; demo?: boolean; label?: string;
}) {
  const locale = useLocale();
  return (
    <form action={startProject} className={className}>
      <input type="hidden" name="locale" value={locale} />
      {style && <input type="hidden" name="style" value={style} />}
      {demo && <input type="hidden" name="demo" value="1" />}
      <Submit size={size} variant={variant} label={label} className={buttonClassName}>
        {children}
        {arrow && <ArrowRight className="rtl:-scale-x-100" />}
      </Submit>
    </form>
  );
}

function Submit({ children, size, variant, label, className }: { children: React.ReactNode; size: ButtonProps["size"]; variant: ButtonProps["variant"]; label?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" size={size} variant={variant} loading={pending} aria-label={label} className={cn("w-full", className)}>{children}</Button>;
}
