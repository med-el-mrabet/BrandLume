"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { DropdownMenu as M } from "radix-ui";
import { FolderOpen, LogOut } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type User = { id: string; email: string; name: string };

/** Shared by the site header and the Studio top bar: "Sign in" or the account menu. */
export function useAccount() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).then((d) => live && setUser(d.user ?? null)).catch(() => live && setUser(null));
    return () => { live = false; };
  }, []);
  return user;
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

export function AccountControl({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const user = useAccount();
  const router = useRouter();
  // Reserve the slot while loading: no layout jump when the answer arrives.
  if (user === undefined) return <span aria-hidden className={cn("inline-block h-8 w-[72px]", className)} />;
  if (!user) {
    return (
      <Button asChild variant="ghost" size="sm" className={className}>
        <Link href="/signin">{t("signin")}</Link>
      </Button>
    );
  }
  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" }).catch(() => undefined);
    router.push("/");
    router.refresh();
    window.location.reload();
  }
  return (
    <M.Root>
      <M.Trigger asChild>
        <button type="button" aria-label={t("account")} className={cn(
          "grid size-8 place-items-center rounded-full border border-line-strong bg-elevated text-[12px] font-semibold text-fg",
          "transition-colors hover:border-[color-mix(in_oklab,var(--fg)_30%,transparent)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40",
          className,
        )}>{initials(user.name) || "·"}</button>
      </M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={8} className="z-50 min-w-56 rounded-xl border border-line bg-elevated p-1.5 shadow-pop data-[state=open]:animate-fade-up">
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="truncate text-sm font-medium text-fg">{user.name}</p>
            <p className="truncate text-xs text-subtle">{user.email}</p>
          </div>
          <M.Separator className="my-1 h-px bg-line" />
          <M.Item asChild>
            <Link href="/studio" className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg outline-none data-[highlighted]:bg-panel">
              <FolderOpen className="size-4 text-muted" />{t("myDesigns")}
            </Link>
          </M.Item>
          <M.Item onSelect={signOut} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg outline-none data-[highlighted]:bg-panel">
            <LogOut className="size-4 text-muted" />{t("signout")}
          </M.Item>
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
