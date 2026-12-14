import { KIT_ITEMS, KitItem, KitSpec, type KitItemId } from "@banner/templates";

type Search = { d?: string; attempt?: string; photo?: string };

/**
 * Canvas-only route for one kit item (consumed by packages/kit via the renderer).
 *   ?d=<base64url KitSpec>  &attempt=<0-3>  &photo=<URL of the photo circle, email signature only>
 */
export default async function KitItemPage({ params, searchParams }: {
  params: Promise<{ item: string }>; searchParams: Promise<Search>;
}) {
  const { item } = await params;
  const sp = await searchParams;
  if (!(item in KIT_ITEMS)) return <pre style={{ color: "#f66", padding: 24 }}>unknown kit item: {item}</pre>;
  const raw = sp.d ? JSON.parse(Buffer.from(sp.d, "base64url").toString("utf8")) : null;
  const parsed = KitSpec.safeParse(raw);
  if (!parsed.success) {
    return <pre style={{ color: "#f66", padding: 24 }}>{JSON.stringify(parsed.error.issues, null, 2)}</pre>;
  }
  return (
    <main className="render-root" style={{ width: "fit-content" }}>
      <KitItem item={item as KitItemId} spec={parsed.data} attempt={Number(sp.attempt ?? 0)} photoCircleSrc={sp.photo} />
    </main>
  );
}
