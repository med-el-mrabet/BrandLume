import { notFound } from "next/navigation";
import { z } from "zod";
import { BannerSpec, FeaturedCardArt, PostArt, ProfilePhotoArt } from "@banner/templates";

/**
 * Canvas-only route for the rest of the kit (consumed by the engine's export, like /render/[style]):
 *   /render/artboard/profile|featured|post?d=<base64url JSON { spec, art | card | post, person }>
 * Renders one artboard at its native CSS size; it sets data-ready="true" once fonts, images and
 * auto-fitting are done.
 */
const Person = z.object({ name: z.string().max(80), role: z.string().max(120) });
const Payload = z.object({
  spec: BannerSpec,
  person: Person,
  art: z.object({ background: z.enum(["gradient", "solid", "blur"]), zoom: z.number(), x: z.number(), y: z.number(), ring: z.boolean() }).optional(),
  card: z.object({ kind: z.enum(["call", "service", "testimonial"]), kicker: z.string(), title: z.string(), body: z.string(), cta: z.string() }).optional(),
  post: z.object({ kind: z.enum(["quote", "tip"]), kicker: z.string(), text: z.string(), footer: z.string() }).optional(),
});

export default async function ArtboardPage({ params, searchParams }: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ d?: string }>;
}) {
  const { kind } = await params;
  const { d } = await searchParams;
  if (!d) notFound();
  let raw: unknown;
  try { raw = JSON.parse(Buffer.from(d, "base64url").toString("utf8")); } catch { notFound(); }
  const parsed = Payload.safeParse(raw);
  if (!parsed.success) return <pre style={{ color: "#f66", padding: 24 }}>{JSON.stringify(parsed.error.issues, null, 2)}</pre>;
  const { spec, person, art, card, post } = parsed.data;

  const body = kind === "profile" && art ? <ProfilePhotoArt spec={spec} art={art} name={person.name} />
    : kind === "featured" && card ? <FeaturedCardArt spec={spec} card={card} person={person} />
    : kind === "post" && post ? <PostArt spec={spec} post={post} person={person} />
    : null;
  if (!body) notFound();
  return <main className="render-root" style={{ width: "fit-content" }}>{body}</main>;
}
