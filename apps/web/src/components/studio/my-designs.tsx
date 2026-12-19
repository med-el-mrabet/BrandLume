"use client";

import * as React from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy, PencilLine, Trash2 } from "lucide-react";
import { BannerSpec } from "@banner/templates";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Skeleton } from "@/components/ui/surfaces";
import { Dialog, DialogContent } from "@/components/ui/primitives";
import { StartButton } from "@/components/site/start-button";
import { api, ApiError } from "@/lib/studio/client";
import type { ProjectDTO } from "@/lib/studio/types";
import { FitBanner } from "./shared";
import { StudioTopBar } from "./topbar";
import { Logo } from "@/components/brand/logo";

export function MyDesigns({ initial, serverNow }: { initial: ProjectDTO[]; serverNow: number }) {
  const t = useTranslations("designs");
  const f = useFormatter();
  // Same "now" on the server and the first client render (no hydration mismatch), then ticks.
  const [now, setNow] = React.useState(serverNow);
  React.useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const router = useRouter();
  const [projects, setProjects] = React.useState(initial);
  const [confirm, setConfirm] = React.useState<ProjectDTO | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);

  const duplicate = async (p: ProjectDTO) => {
    setBusy(`dup-${p.id}`);
    try {
      const { project } = await api<{ project: ProjectDTO }>(`/api/projects/${p.id}/duplicate`, { method: "POST" });
      setProjects((x) => [project, ...x]);
      toast.success(t("duplicated"));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  };
  const remove = async (p: ProjectDTO) => {
    setBusy(`del-${p.id}`);
    try {
      await api(`/api/projects/${p.id}`, { method: "DELETE" });
      setProjects((x) => x.filter((y) => y.id !== p.id));
      setConfirm(null);
      toast.success(t("deleted", { name: p.name }));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-dvh bg-bg">
      <StudioTopBar hideDesigns projectName={t("title")} right={<StartButton size="sm">{t("new")}</StartButton>} />
      <main id="main" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)] font-semibold tracking-[-0.03em]">{t.rich("heading", { em: (c) => <em className="accent-serif not-italic">{c}</em> })}</h1>
            <p className="mt-2 text-[15px] text-muted">{t("lede")}</p>
          </div>
        </div>
        {projects.length === 0 ? (
          <EmptyState className="mt-10" icon={<Logo variant="mark" decorative />} title={t("emptyTitle")} description={t("emptyBody")} action={<StartButton>{t("emptyCta")}</StartButton>} />
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => {
              const spec = p.doc ? BannerSpec.safeParse(p.doc.banner) : null;
              const href = p.stage === "studio" && p.doc ? `/studio/${p.id}` : `/studio/${p.id}/start`;
              return (
                <li key={p.id}>
                  <Card interactive className="group overflow-hidden p-2" data-testid="design-card">
                    <Link href={href} className="block rounded-lg" aria-label={t("open", { name: p.name })}>
                      {spec?.success ? <LazyMount><FitBanner spec={spec.data} /></LazyMount> : (
                        <div className="grid aspect-[4/1] place-items-center rounded-lg border border-dashed border-line-strong bg-sunken text-xs text-subtle">{t("unfinished")}</div>
                      )}
                    </Link>
                    <div className="flex items-center gap-2 px-1.5 pt-3 pb-1">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-subtle">{t("edited", { when: f.relativeTime(p.updatedAt, now) })}</p>
                      </div>
                      {p.stage !== "studio" && <Badge size="sm">{t("draft")}</Badge>}
                      <Button size="sm" variant="secondary" onClick={() => router.push(href)}><PencilLine />{p.stage === "studio" ? t("edit") : t("continue")}</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={t("duplicate", { name: p.name })} loading={busy === `dup-${p.id}`} onClick={() => duplicate(p)}><Copy /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label={t("delete", { name: p.name })} onClick={() => setConfirm(p)}><Trash2 /></Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent title={t("confirmTitle", { name: confirm?.name ?? "" })} description={t("confirmBody")}>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(null)}>{t("cancel")}</Button>
            <Button variant="danger" loading={busy === `del-${confirm?.id}`} onClick={() => confirm && remove(confirm)}><Trash2 />{t("confirm")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


/** Mounts a live (heavy) banner only once its card scrolls near the viewport. */
function LazyMount({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShow(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className="aspect-[4/1] w-full">{show ? children : <Skeleton className="size-full" />}</div>;
}
