"use client";

import { useFormStatus } from "react-dom";
import { useLocale } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { startProject } from "@/app/actions";

/** Every "Design my banner" CTA: creates a project (server action, POST) and opens its quick start. */
export function StartButton({ children, className, size = "md", variant = "primary", arrow = true }: {
  children: React.ReactNode; className?: string; size?: ButtonProps["size"]; variant?: ButtonProps["variant"]; arrow?: boolean;
}) {
  const locale = useLocale();
  return (
    <form action={startProject} className={className}>
      <input type="hidden" name="locale" value={locale} />
      <Submit size={size} variant={variant}>
        {children}
        {arrow && <ArrowRight className="rtl:-scale-x-100" />}
      </Submit>
    </form>
  );
}

function Submit({ children, size, variant }: { children: React.ReactNode; size: ButtonProps["size"]; variant: ButtonProps["variant"] }) {
  const { pending } = useFormStatus();
  return <Button type="submit" size={size} variant={variant} loading={pending} className="w-full">{children}</Button>;
}
