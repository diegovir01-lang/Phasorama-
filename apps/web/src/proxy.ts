import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// /admin (the owner's panel, ADR-026) is outside the localized site.
// Sends "/" to /en or /es (Accept-Language on the first visit, then the NEXT_LOCALE cookie).
export default createMiddleware(routing);

export const config = {
  matcher: "/((?!api|_next|_vercel|admin|.*\\..*).*)",
};
