import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

// The canvas route (/render, used by the renderer) and API routes are never localised.
export const config = { matcher: ["/((?!render|api|_next|_vercel|.*\\..*).*)"] };
