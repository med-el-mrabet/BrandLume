import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

/** Largest body any API route accepts (photo upload: 15 MB + form overhead). The proxy should cap too. */
const MAX_BODY = 20 * 1024 * 1024;
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

const json = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status });

/**
 * API guard. Changes (POST/PATCH/DELETE) are refused when a browser sends them from another site:
 * the Origin header must be this app (APP_ORIGIN or the host the request reached). Server-to-server
 * calls carry no Origin and pass. Cookies are SameSite=Lax as well; this is the second lock.
 */
function guardApi(req: NextRequest): NextResponse | undefined {
  if (SAFE.has(req.method)) return;
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) return json(413, "too_large", "That file is too large.");
  const origin = req.headers.get("origin");
  if (!origin) return;
  const allowed = new Set<string>([req.nextUrl.origin]);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) allowed.add(`${req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "")}://${host}`);
  if (process.env.APP_ORIGIN) allowed.add(process.env.APP_ORIGIN.replace(/\/$/, ""));
  if (!allowed.has(origin)) return json(403, "cross_site", "This request came from another website and was blocked.");
}

export default function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) return guardApi(req) ?? NextResponse.next();
  return intl(req);
}

// Pages are localised; the canvas route (/render, used by the renderer) and static files are not.
// API routes only pass through the guard above.
export const config = { matcher: ["/api/:path*", "/((?!render|api|_next|_vercel|.*\\..*).*)"] };
