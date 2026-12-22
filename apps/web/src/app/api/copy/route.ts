import { NextResponse } from "next/server";
import { limit, tooLarge } from "@/server/security";
import { ApiErrors, CopyRequest, CopyRuleError, writeCopy } from "@banner/copywriter";

export const runtime = "nodejs";

/**
 * POST /api/copy  { profile, lang: "en"|"fr"|"ar" }
 * → { lang, headlines: HeadlinePart[][] (3 options, one accent each), eyebrow, subline, chips, cta, style, styleReason }
 * Copy is written in `lang` whatever the language of the profile. Not localised (API).
 */
export async function POST(req: Request) {
  if (tooLarge(req, 200_000)) return NextResponse.json({ error: "request too large" }, { status: 413 });
  const limited = limit(req, "heavy");
  if (limited) return limited;
  const parsed = CopyRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  try {
    return NextResponse.json(await writeCopy(parsed.data));
  } catch (err) {
    if (err instanceof CopyRuleError) return NextResponse.json({ error: err.message, violations: err.violations }, { status: 422 });
    if (err instanceof ApiErrors.RateLimitError) return NextResponse.json({ error: "rate limited, retry later" }, { status: 429 });
    if (err instanceof ApiErrors.AuthenticationError || err instanceof ApiErrors.CredentialsError) return NextResponse.json({ error: "copywriter is not configured" }, { status: 503 });
    if (err instanceof ApiErrors.APIError) return NextResponse.json({ error: `upstream error ${err.status}` }, { status: 502 });
    console.error("[api/copy]", err);
    return NextResponse.json({ error: "copy failed" }, { status: 500 });
  }
}
