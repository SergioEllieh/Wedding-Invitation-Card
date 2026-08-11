import { NextRequest, NextResponse } from "next/server";
import { locales, defaultLocale } from "@/lib/i18n/config";

/**
 * Locale routing middleware.
 * - Redirects "/" and "/<slug>" (no locale prefix) to a locale-prefixed URL,
 *   preferring the browser's Accept-Language header, falling back to `en`.
 * - Leaves already-prefixed URLs (/en/..., /ar/...) untouched.
 * This keeps invitation links shareable as plain `/<slug>` (easy to put in
 * WhatsApp) while the app internally always runs under /[locale].
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const pathnameHasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
  if (pathnameHasLocale) return NextResponse.next();

  // Skip Next internals and static assets.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const acceptLanguage = request.headers.get("accept-language") ?? "";
  const preferred = acceptLanguage.toLowerCase().includes("ar")
    ? "ar"
    : defaultLocale;

  const url = request.nextUrl.clone();
  url.pathname = `/${preferred}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
