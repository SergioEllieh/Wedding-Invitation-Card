import { NextRequest, NextResponse } from "next/server";
import { locales, defaultLocale } from "@/lib/i18n/config";

/**
 * Locale routing proxy (formerly "middleware", renamed in Next.js 16).
 * - Leaves already-prefixed URLs (/en/..., /ar/...) untouched.
 * - Leaves /invite/<slug> untouched — that's the canonical, permanent,
 *   locale-less personalized invitation URL; app/invite/[slug]/page.tsx
 *   derives the locale itself from the guest's preferred_locale.
 * - Redirects any other bare path (e.g. "/", or a legacy "/<slug>" link)
 *   to a locale-prefixed URL, preferring the browser's Accept-Language
 *   header, falling back to `en`.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const pathnameHasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
  if (pathnameHasLocale) return NextResponse.next();

  // Skip Next internals, static assets, and the canonical /invite/<slug> route.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/invite") ||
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
